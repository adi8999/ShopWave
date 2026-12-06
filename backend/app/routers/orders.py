"""
orders.py – checkout, order retrieval, public tracking tokens, and real-time WebSocket tracking.

Key correctness & security guarantees
-------------------------------------
1. Row-level locking (SELECT … FOR UPDATE) prevents concurrent overselling.
2. Stock is decremented atomically and restored if the transaction rolls back.
3. The backend recalculates totals from live product prices; never trusts client totals.
4. An order is NEVER marked 'paid' solely because the frontend supplied a payment_intent_id.
5. A user's existing 'awaiting_payment' order is reused to prevent duplicate orders.
6. WebSocket authentication uses short-lived single-use tickets (never JWTs in URLs).
7. Public order tracking uses a signed, short-lived, order-specific tracking token and
   omits personal/shipping PII.
"""
import json
import logging
import os
import secrets
import threading
import time
from datetime import datetime, timedelta
from decimal import Decimal
from typing import List, Dict, Set, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket, WebSocketDisconnect, Query
from jose import JWTError, jwt as jose_jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models, schemas, payment_config as pay_cfg, pricing
from app.auth import get_current_user, SECRET_KEY, ALGORITHM
from app.database import get_db, get_redis
from app.email_service import send_order_confirmation_email
from app.lib.analytics import invalidate_overview_cache
from app.security.rate_limit import checkout_limiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/orders", tags=["orders"])


# ─── Short-lived Single-Use WebSocket Ticket Store ────────────────────────────

_WS_TICKET_TTL_SECONDS = 60
_ws_ticket_lock = threading.Lock()
_ws_ticket_mem: dict[str, tuple[int, int, float]] = {}  # ticket -> (user_id, order_id, expires_at)


def _issue_ws_ticket(user_id: int, order_id: int) -> str:
    ticket = secrets.token_urlsafe(32)
    r = get_redis()
    if r is not None:
        try:
            r.setex(
                f"ws_ticket:{ticket}",
                _WS_TICKET_TTL_SECONDS,
                json.dumps({"user_id": user_id, "order_id": order_id}),
            )
            return ticket
        except Exception:
            pass

    with _ws_ticket_lock:
        now = time.time()
        # Opportunistically clean expired tickets
        expired = [k for k, (_, _, exp) in _ws_ticket_mem.items() if exp < now]
        for k in expired:
            del _ws_ticket_mem[k]
        _ws_ticket_mem[ticket] = (user_id, order_id, now + _WS_TICKET_TTL_SECONDS)
    return ticket


def _consume_ws_ticket(ticket: str, order_id: int) -> Optional[int]:
    """Validate and consume a single-use WS ticket. Returns user_id or None."""
    if not ticket:
        return None
    r = get_redis()
    if r is not None:
        try:
            key = f"ws_ticket:{ticket}"
            raw = r.getdel(key) if hasattr(r, "getdel") else r.get(key)
            if raw:
                if not hasattr(r, "getdel"):
                    r.delete(key)
                data = json.loads(raw)
                if int(data.get("order_id", -1)) == order_id:
                    return int(data["user_id"])
            return None
        except Exception:
            pass

    with _ws_ticket_lock:
        entry = _ws_ticket_mem.pop(ticket, None)
        if not entry:
            return None
        uid, oid, exp = entry
        if time.time() > exp or oid != order_id:
            return None
        return uid


# ─── Signed Public Order Tracking Token ───────────────────────────────────────

def create_tracking_token(order_id: int, expires_hours: int = 24) -> str:
    expire = datetime.utcnow() + timedelta(hours=expires_hours)
    payload = {
        "order_id": order_id,
        "purpose": "order_track",
        "exp": expire,
    }
    return jose_jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def verify_tracking_token(token: str) -> int:
    try:
        payload = jose_jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("purpose") != "order_track":
            raise HTTPException(status_code=401, detail="Invalid tracking token")
        order_id = payload.get("order_id")
        if order_id is None:
            raise HTTPException(status_code=401, detail="Invalid tracking token")
        return int(order_id)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired tracking token")


# ─── Order state machine ──────────────────────────────────────────────────────

VALID_TRANSITIONS: dict[str, set[str]] = {
    "draft":             {"awaiting_payment", "cancelled"},
    "awaiting_payment":  {"paid", "cancelled"},
    "paid":              {"processing", "refunded"},
    "processing":        {"shipped", "cancelled", "refunded"},
    "shipped":           {"delivered", "refunded"},
    "delivered":         set(),
    "cancelled":         set(),
    "refunded":          set(),
}


def apply_transition(order: models.Order, new_status: str) -> None:
    """Advance order status, raising 409 if the transition is invalid."""
    allowed = VALID_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot transition order from '{order.status}' to '{new_status}'. "
                f"Allowed next states: {sorted(allowed) or 'none'}"
            ),
        )
    order.status = new_status


# ─── WebSocket Connection Manager ─────────────────────────────────────────────

class ConnectionManager:
    """Manages active WebSocket connections per order_id."""

    def __init__(self):
        self.active: Dict[int, Set[WebSocket]] = {}

    async def connect(self, order_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active.setdefault(order_id, set()).add(websocket)

    def disconnect(self, order_id: int, websocket: WebSocket):
        if order_id in self.active:
            self.active[order_id].discard(websocket)
            if not self.active[order_id]:
                del self.active[order_id]

    async def broadcast(self, order_id: int, data: dict):
        sockets = list(self.active.get(order_id, set()))
        for ws in sockets:
            try:
                await ws.send_text(json.dumps(data))
            except Exception:
                self.active[order_id].discard(ws)


manager = ConnectionManager()


# ─── WebSocket Ticket & Endpoint ──────────────────────────────────────────────

@router.post("/{order_id}/ws-ticket")
def create_ws_ticket(
    order_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Issue a short-lived (60s) single-use ticket for WebSocket order tracking."""
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order or (order.user_id != current_user.id and not current_user.is_admin):
        raise HTTPException(status_code=404, detail="Order not found")
    ticket = _issue_ws_ticket(current_user.id, order_id)
    return {"ticket": ticket, "expires_in": _WS_TICKET_TTL_SECONDS}


@router.websocket("/ws/{order_id}")
async def order_tracking_ws(
    order_id: int,
    websocket: WebSocket,
    ticket: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """
    WebSocket for real-time order status updates.
    Authenticate using a short-lived single-use ticket from POST /api/orders/{order_id}/ws-ticket.
    JWTs in query parameters are rejected.
    """
    if not ticket:
        await websocket.close(code=4001)
        return

    user_id = _consume_ws_ticket(ticket, order_id)
    if user_id is None:
        await websocket.close(code=4001)
        return

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        await websocket.close(code=4001)
        return

    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order or (order.user_id != user.id and not user.is_admin):
        await websocket.close(code=4003)
        return

    await manager.connect(order_id, websocket)
    try:
        await websocket.send_text(json.dumps({
            "order_id": order_id,
            "status": order.status,
            "payment_status": order.payment_status,
        }))
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(order_id, websocket)


# ─── Public Order Tracking (Signed Token, No PII) ─────────────────────────────

@router.post("/{order_id}/tracking-token")
def generate_tracking_token(
    order_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a short-lived, order-specific tracking token for public status checks."""
    order = (
        db.query(models.Order)
        .filter(models.Order.id == order_id, models.Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    token = create_tracking_token(order.id)
    return {"tracking_token": token, "order_id": order.id, "expires_in_hours": 24}


@router.get("/track")
def track_order_public(
    token: str = Query(..., description="Signed order-specific tracking token"),
    db: Session = Depends(get_db),
):
    """
    Public order tracking endpoint using a signed, short-lived, order-specific token.
    Returns status and item summary ONLY (no personal or shipping PII).
    """
    order_id = verify_tracking_token(token)
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return {
        "order_id": order.id,
        "status": order.status,
        "payment_status": order.payment_status,
        "created_at": order.created_at,
        "item_count": sum(it.quantity for it in order.items),
        "items": [
            {
                "product_name": it.product.name if it.product else "Item",
                "quantity": it.quantity,
            }
            for it in order.items
        ],
    }


# ─── Checkout ─────────────────────────────────────────────────────────────────

@router.post("/checkout", response_model=schemas.OrderOut, status_code=201)
def checkout(
    checkout_data: schemas.CheckoutWithPayment,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cart_items = (
        db.query(models.CartItem)
        .filter(models.CartItem.user_id == current_user.id)
        .all()
    )
    if not cart_items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    product_ids = [item.product_id for item in cart_items]
    try:
        locked_products = (
            db.execute(
                select(models.Product)
                .where(models.Product.id.in_(product_ids))
                .with_for_update()
            ).scalars().all()
        )
    except Exception:
        locked_products = (
            db.query(models.Product)
            .filter(models.Product.id.in_(product_ids))
            .all()
        )

    product_map: dict[int, models.Product] = {p.id: p for p in locked_products}

    total = Decimal("0.00")
    effective_prices: dict[int, Decimal] = {}
    for item in cart_items:
        product = product_map.get(item.product_id)
        if not product:
            raise HTTPException(
                status_code=400,
                detail=f"Product #{item.product_id} no longer exists",
            )
        if product.stock < item.quantity:
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient stock for '{product.name}' "
                       f"(available: {product.stock}, requested: {item.quantity}). "
                       "Please refresh your cart.",
            )
        unit_price = (
            product.discount_price
            if (product.discount_price is not None and product.discount_price > 0 and product.discount_price < product.price)
            else product.price
        )
        effective_prices[item.product_id] = unit_price
        total += unit_price * item.quantity

    existing_order = (
        db.query(models.Order)
        .filter(
            models.Order.user_id == current_user.id,
            models.Order.status == "awaiting_payment",
            models.Order.stripe_payment_intent_id.is_(None),
        )
        .order_by(models.Order.created_at.desc())
        .first()
    )
    if existing_order:
        existing_order.shipping_name = checkout_data.shipping_name
        existing_order.shipping_phone = checkout_data.shipping_phone
        existing_order.shipping_address = checkout_data.shipping_address
        existing_order.shipping_city = checkout_data.shipping_city
        existing_order.shipping_state = checkout_data.shipping_state
        existing_order.shipping_zip = checkout_data.shipping_zip
        existing_order.customer_email = current_user.email
        existing_order.subtotal_amount = round(total, 2)
        existing_order.total_amount = round(total, 2)
        db.commit()
        db.refresh(existing_order)
        return existing_order

    order = models.Order(
        user_id=current_user.id,
        subtotal_amount=round(total, 2),
        total_amount=round(total, 2),
        status="awaiting_payment",
        payment_status="pending",
        payment_method="stripe",
        stripe_payment_intent_id=checkout_data.payment_intent_id,
        customer_email=current_user.email,
        shipping_name=checkout_data.shipping_name,
        shipping_phone=checkout_data.shipping_phone,
        shipping_address=checkout_data.shipping_address,
        shipping_city=checkout_data.shipping_city,
        shipping_state=checkout_data.shipping_state,
        shipping_zip=checkout_data.shipping_zip,
    )
    db.add(order)
    db.flush()

    for item in cart_items:
        product = product_map[item.product_id]
        order_item = models.OrderItem(
            order_id=order.id,
            product_id=item.product_id,
            quantity=item.quantity,
            unit_price=effective_prices[item.product_id],
            product_name=product.name,
            product_image=product.image_url,
        )
        db.add(order_item)

        rows_updated = (
            db.query(models.Product)
            .filter(
                models.Product.id == item.product_id,
                models.Product.stock >= item.quantity,
            )
            .update(
                {models.Product.stock: models.Product.stock - item.quantity},
                synchronize_session="fetch",
            )
        )
        if rows_updated == 0:
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient stock for product #{item.product_id}. "
                       "Please refresh your cart.",
            )

    db.query(models.CartItem).filter(models.CartItem.user_id == current_user.id).delete()
    db.commit()
    db.refresh(order)
    invalidate_overview_cache()
    return order


def _format_cod_quote_issues(issues: list[pricing.QuoteIssue]) -> str:
    parts = [
        f"Insufficient stock for '{iss.name}' (available: {iss.available}, requested: {iss.requested})"
        for iss in issues
    ]
    return "; ".join(parts)


@router.post("/cod", response_model=schemas.CodOrderResponse, status_code=201)
def create_cod_order(
    payload: schemas.CodOrderCreateRequest,
    request: Request,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = Depends(checkout_limiter),
):
    """
    Place a Cash on Delivery order: checks COD availability and order limit,
    recalculates totals + COD fee from live DB prices, atomically decrements
    stock, sets paymentStatus='pending' and paymentMethod='cod', and clears the cart.
    """
    if not pay_cfg.COD_ENABLED:
        raise HTTPException(
            status_code=400,
            detail="Cash on Delivery is currently disabled.",
        )

    if payload.idempotency_key:
        existing = (
            db.query(models.Order)
            .filter(models.Order.idempotency_key == payload.idempotency_key)
            .first()
        )
        if existing:
            if existing.user_id != current_user.id or existing.payment_method != "cod":
                raise HTTPException(status_code=409, detail="Duplicate idempotency key")
            return existing

    quote = pricing.build_quote(db, current_user.id, payment_method="cod", lock_rows=True)
    if quote.is_empty:
        raise HTTPException(status_code=400, detail="Cart is empty")
    if quote.issues:
        raise HTTPException(status_code=409, detail=_format_cod_quote_issues(quote.issues))
    if not quote.cod_available:
        raise HTTPException(
            status_code=400,
            detail=quote.cod_message or "Cash on Delivery is not available for this order.",
        )

    addr = payload.shipping_address
    order = models.Order(
        user_id=current_user.id,
        subtotal_amount=quote.subtotal,
        shipping_amount=quote.shipping,
        tax_amount=quote.tax,
        cod_fee=quote.cod_fee,
        total_amount=quote.total,
        status="processing",
        payment_status="pending",
        payment_method="cod",
        idempotency_key=payload.idempotency_key,
        customer_email=current_user.email,
        shipping_name=addr.name,
        shipping_phone=addr.phone,
        shipping_address=addr.address,
        shipping_city=addr.city,
        shipping_state=addr.state,
        shipping_zip=addr.pincode,
    )
    db.add(order)
    db.flush()

    for line in quote.lines:
        db.add(
            models.OrderItem(
                order_id=order.id,
                product_id=line.product.id,
                quantity=line.quantity,
                unit_price=line.unit_price,
                product_name=line.product.name,
                product_image=line.product.image_url,
            )
        )

        rows_updated = (
            db.query(models.Product)
            .filter(
                models.Product.id == line.product.id,
                models.Product.stock >= line.quantity,
            )
            .update(
                {models.Product.stock: models.Product.stock - line.quantity},
                synchronize_session="fetch",
            )
        )
        if rows_updated == 0:
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient stock for '{line.product.name}'. Please refresh your cart.",
            )

    db.query(models.CartItem).filter(models.CartItem.user_id == current_user.id).delete()
    db.commit()
    db.refresh(order)
    invalidate_overview_cache()
    send_order_confirmation_email(order)
    return order


# ─── Stock restoration helper ─────────────────────────────────────────────────

def restore_stock_for_order(order: models.Order, db: Session) -> None:
    for item in order.items:
        db.query(models.Product).filter(
            models.Product.id == item.product_id
        ).update(
            {models.Product.stock: models.Product.stock + item.quantity},
            synchronize_session="fetch",
        )
        logger.info(
            "Restored %d units of product #%d for order #%d",
            item.quantity, item.product_id, order.id,
        )


# ─── REST endpoints ───────────────────────────────────────────────────────────

@router.get("/quote", response_model=schemas.CheckoutQuoteOut)
def get_checkout_quote(
    payment_method: str = Query("razorpay"),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Server-recalculated cart subtotal, shipping, tax, COD fee, and stock issues."""
    pm = payment_method.strip().lower()
    if pm not in pay_cfg.PAYMENT_METHODS:
        raise HTTPException(status_code=400, detail="Invalid payment method")

    q = pricing.build_quote(db, current_user.id, payment_method=pm, lock_rows=False)
    return schemas.CheckoutQuoteOut(
        payment_method=q.payment_method,
        subtotal=q.subtotal,
        shipping=q.shipping,
        tax=q.tax,
        cod_fee=q.cod_fee,
        total=q.total,
        cod_available=q.cod_available,
        cod_message=q.cod_message,
        razorpay_enabled=pay_cfg.RAZORPAY_ENABLED,
        can_checkout=q.can_checkout,
        lines=[
            schemas.QuoteLineOut(
                product_id=line.product.id,
                name=line.product.name,
                slug=line.product.slug,
                image_url=line.product.image_url,
                quantity=line.quantity,
                unit_price=line.unit_price,
                line_total=line.line_total,
                stock=line.product.stock,
            )
            for line in q.lines
        ],
        issues=[
            schemas.QuoteIssueOut(
                product_id=iss.product_id,
                name=iss.name,
                reason=iss.reason,
                requested=iss.requested,
                available=iss.available,
            )
            for iss in q.issues
        ],
    )


@router.get("/saved-address", response_model=schemas.SavedShippingAddressOut)
def get_saved_shipping_address(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the user's most recent shipping address to pre-fill checkout."""
    last = (
        db.query(models.Order)
        .filter(
            models.Order.user_id == current_user.id,
            models.Order.shipping_address.isnot(None),
        )
        .order_by(models.Order.created_at.desc())
        .first()
    )
    if last:
        return schemas.SavedShippingAddressOut(
            name=last.shipping_name or current_user.name,
            phone=last.shipping_phone,
            address=last.shipping_address,
            city=last.shipping_city,
            state=last.shipping_state,
            pincode=last.shipping_zip,
        )
    return schemas.SavedShippingAddressOut(name=current_user.name)


@router.get("/me", response_model=List[schemas.OrderOut])
def get_my_orders(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(models.Order)
        .filter(models.Order.user_id == current_user.id)
        .order_by(models.Order.created_at.desc())
        .all()
    )


@router.get("/{order_id}/tracking", response_model=schemas.OrderTrackingOut)
def get_order_tracking(
    order_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Return the persisted 6-stage order tracking timeline derived from the
    order's actual status, timestamps, and admin AuditLog transitions.
    Never fabricates delivery or status updates.
    """
    order = (
        db.query(models.Order)
        .filter(models.Order.id == order_id, models.Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    logs = (
        db.query(models.AuditLog)
        .filter(
            models.AuditLog.target_type == "order",
            models.AuditLog.target_id == str(order.id),
            models.AuditLog.action.in_(("update_order_status", "refund_order")),
        )
        .order_by(models.AuditLog.created_at.asc())
        .all()
    )

    stage_timestamps: dict[str, datetime] = {}
    for entry in logs:
        details = (entry.details or "").lower()
        for target_key in ("confirmed", "processing", "shipped", "delivered"):
            if f"-> {target_key}" in details or f"({target_key})" in details.split("->")[-1]:
                stage_timestamps.setdefault(target_key, entry.created_at)

    status = (order.status or "awaiting_payment").lower()
    is_cancelled = status in ("cancelled", "refunded")

    confirmed_done = status in ("paid", "processing", "shipped", "delivered")
    processing_done = status in ("processing", "shipped", "delivered")
    shipped_done = status in ("shipped", "delivered")
    delivered_done = status == "delivered"

    confirmed_ts = (
        stage_timestamps.get("confirmed")
        or order.paid_at
        or (order.created_at if confirmed_done else None)
    )
    processing_ts = (
        stage_timestamps.get("processing")
        or stage_timestamps.get("confirmed")
        or order.paid_at
        or (order.updated_at if processing_done else None)
    )
    shipped_ts = stage_timestamps.get("shipped") or (order.updated_at if shipped_done else None)
    delivered_ts = stage_timestamps.get("delivered") or (order.updated_at if delivered_done else None)

    raw_steps = [
        ("order_placed", "Order Placed", "Your order has been recorded.", True, order.created_at),
        ("order_confirmed", "Order Confirmed", "Order verified and accepted.", confirmed_done, confirmed_ts),
        ("processing", "Processing", "Items are being prepared and packed.", processing_done, processing_ts),
        ("shipped", "Shipped", "Handed over to our courier partner.", shipped_done, shipped_ts),
        (
            "out_for_delivery",
            "Out for Delivery",
            "Courier is en route to your shipping address.",
            delivered_done,
            delivered_ts if delivered_done else None,
        ),
        ("delivered", "Delivered", "Order delivered and confirmed.", delivered_done, delivered_ts),
    ]

    milestones: list[schemas.OrderTrackingMilestoneOut] = []
    if is_cancelled:
        for key, label, desc, done, ts in raw_steps:
            milestones.append(
                schemas.OrderTrackingMilestoneOut(
                    key=key,
                    label=label,
                    description=desc,
                    state="completed" if done else "cancelled",
                    timestamp=ts if done else None,
                )
            )
        current_stage_label = status.title()
    else:
        found_current = False
        current_stage_label = "Order Placed"
        for key, label, desc, done, ts in raw_steps:
            if done:
                state = "completed"
                current_stage_label = label
            elif not found_current:
                state = "current"
                found_current = True
            else:
                state = "pending"
            milestones.append(
                schemas.OrderTrackingMilestoneOut(
                    key=key,
                    label=label,
                    description=desc,
                    state=state,
                    timestamp=ts if done else None,
                )
            )

    return schemas.OrderTrackingOut(
        order=order,
        current_status=order.order_status,
        current_stage_label=current_stage_label,
        is_cancelled=is_cancelled,
        milestones=milestones,
    )


@router.get("/{order_id}", response_model=schemas.OrderOut)
def get_order(
    order_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = (
        db.query(models.Order)
        .filter(models.Order.id == order_id, models.Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order
