"""
razorpay_payment.py – Razorpay order creation and HMAC-SHA256 payment verification.

Key security & reliability guarantees
-------------------------------------
1. Totals are recalculated server-side from live DB prices via app.pricing.build_quote.
   Amounts are converted to paise (INR × 100) only at the Razorpay API boundary.
2. RAZORPAY_KEY_SECRET is read exclusively from environment variables on the server and
   is never exposed to the client or logged.
3. Pending orders are created with status='awaiting_payment', payment_status='pending'
   WITHOUT clearing the cart or deducting stock; stock & cart clearing happen atomically
   inside finalize_razorpay_payment() ONLY after HMAC verification succeeds.
4. Client-supplied idempotency_key deduplicates double-clicks cleanly.
"""
from __future__ import annotations

import asyncio
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import hmac
import json
import logging
import os
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models, schemas, payment_config as pay_cfg, pricing
from app.auth import get_current_user
from app.database import get_db
from app.email_service import send_order_confirmation_email
from app.lib.analytics import invalidate_overview_cache
from app.security.rate_limit import checkout_limiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/payment", tags=["payment"])

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"


def _get_razorpay_credentials() -> tuple[str, str]:
    """Read Razorpay API credentials dynamically from environment variables."""
    if not pay_cfg.RAZORPAY_ENABLED:
        raise HTTPException(
            status_code=503,
            detail="Razorpay payment gateway is currently disabled.",
        )
    key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if not key_id or not key_secret:
        raise HTTPException(
            status_code=503,
            detail="Razorpay payment gateway is not configured.",
        )
    return key_id, key_secret


def _create_gateway_order(
    key_id: str,
    key_secret: str,
    amount_paise: int,
    receipt: str,
    notes: dict[str, str],
) -> dict:
    """Create a Razorpay Order over HTTPS with Basic Auth."""
    try:
        resp = httpx.post(
            RAZORPAY_ORDERS_URL,
            auth=(key_id, key_secret),
            json={
                "amount": amount_paise,
                "currency": pay_cfg.CURRENCY,
                "receipt": receipt,
                "notes": notes,
            },
            timeout=15.0,
        )
    except Exception as exc:
        logger.error("Razorpay order API request failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=502,
            detail="Failed to create Razorpay order. Please try again.",
        ) from exc

    if resp.status_code not in (200, 201):
        logger.error("Razorpay order API returned status=%s", resp.status_code)
        raise HTTPException(
            status_code=502,
            detail="Failed to create Razorpay order. Please try again.",
        )

    data = resp.json()
    if not isinstance(data, dict) or not data.get("id"):
        logger.error("Razorpay order API returned malformed payload")
        raise HTTPException(
            status_code=502,
            detail="Failed to create Razorpay order. Please try again.",
        )
    return data


def verify_razorpay_signature(
    razorpay_order_id: str,
    razorpay_payment_id: str,
    signature: str,
    key_secret: str,
) -> bool:
    """Constant-time HMAC-SHA256 verification of Razorpay Checkout response."""
    message = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    expected = hmac.new(key_secret.encode("utf-8"), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_razorpay_webhook_signature(
    raw_body: bytes,
    signature: str,
    webhook_secret: str,
) -> bool:
    """Constant-time HMAC-SHA256 verification of raw Razorpay webhook body."""
    expected = hmac.new(
        webhook_secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def finalize_razorpay_payment(
    db: Session,
    order_id: int,
    razorpay_payment_id: str,
    razorpay_signature: Optional[str] = None,
) -> models.Order:
    """
    Atomically mark a Razorpay order paid, decrement stock once, advance to
    processing, and clear the customer's server cart. Idempotent on retries.
    """
    from app.routers.orders import apply_transition, manager

    try:
        order = (
            db.execute(
                select(models.Order)
                .where(models.Order.id == order_id)
                .with_for_update()
            )
            .scalars()
            .first()
        )
    except Exception:
        order = db.query(models.Order).filter(models.Order.id == order_id).first()

    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if order.payment_status == "paid":
        changed = False
        if not order.razorpay_payment_id and razorpay_payment_id:
            order.razorpay_payment_id = razorpay_payment_id
            changed = True
        if razorpay_signature and not order.razorpay_signature:
            order.razorpay_signature = razorpay_signature
            changed = True
        if changed:
            db.commit()
            db.refresh(order)
        return order

    if order.status not in ("awaiting_payment", "draft"):
        raise HTTPException(
            status_code=409,
            detail=f"Order cannot be paid in '{order.status}' state.",
        )

    items = sorted(order.items, key=lambda it: it.product_id)
    if items:
        product_ids = [it.product_id for it in items]
        try:
            db.execute(
                select(models.Product)
                .where(models.Product.id.in_(product_ids))
                .order_by(models.Product.id.asc())
                .with_for_update()
            ).scalars().all()
        except Exception:
            pass

        for item in items:
            updated = (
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
            if updated == 0:
                db.rollback()
                label = item.product_name or f"Product #{item.product_id}"
                raise HTTPException(
                    status_code=409,
                    detail=f"Insufficient stock for '{label}'. Your cart was not cleared.",
                )

    apply_transition(order, "paid")
    apply_transition(order, "processing")
    order.payment_status = "paid"
    order.paid_at = datetime.utcnow()
    order.razorpay_payment_id = razorpay_payment_id
    if razorpay_signature:
        order.razorpay_signature = razorpay_signature

    db.query(models.CartItem).filter(models.CartItem.user_id == order.user_id).delete()
    from app.lib.analytics import record_analytics_event
    record_analytics_event(
        db,
        "payment_success",
        user_id=order.user_id,
        order_id=order.id,
        metadata={"payment_method": "razorpay"},
    )
    db.commit()
    db.refresh(order)

    invalidate_overview_cache()
    send_order_confirmation_email(order)

    try:
        loop = asyncio.get_running_loop()
        loop.create_task(
            manager.broadcast(order.id, {"status": order.status, "payment_status": "paid"})
        )
    except RuntimeError:
        pass

    return order


def _to_paise(amount: Decimal) -> int:
    return int((amount * Decimal("100")).to_integral_value(rounding=ROUND_HALF_UP))


def _format_quote_issues(issues: list[pricing.QuoteIssue]) -> str:
    parts = [
        f"Insufficient stock for '{iss.name}' (available: {iss.available}, requested: {iss.requested})"
        for iss in issues
    ]
    return "; ".join(parts)


@router.post(
    "/create-order",
    response_model=schemas.RazorpayCreateOrderResponse,
    status_code=201,
)
def create_razorpay_order(
    payload: schemas.RazorpayCreateOrderRequest,
    request: Request,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = Depends(checkout_limiter),
):
    """
    Validate cart stock, recalculate totals from DB, create a Razorpay order in paise,
    and persist a pending local Order (keeping cart intact until verification succeeds).
    """
    key_id, key_secret = _get_razorpay_credentials()
    addr = payload.shipping_address

    quote = pricing.build_quote(db, current_user.id, payment_method="razorpay", lock_rows=False)
    if quote.is_empty:
        raise HTTPException(status_code=400, detail="Cart is empty")
    if quote.issues:
        raise HTTPException(status_code=409, detail=_format_quote_issues(quote.issues))
    if quote.total < pay_cfg.MIN_ONLINE_ORDER_VALUE:
        raise HTTPException(
            status_code=400,
            detail="Order total must be at least ₹1.00 for online payment",
        )

    amount_paise = _to_paise(quote.total)

    if payload.idempotency_key:
        existing_by_key = (
            db.query(models.Order)
            .filter(models.Order.idempotency_key == payload.idempotency_key)
            .first()
        )
        if existing_by_key:
            if existing_by_key.user_id != current_user.id:
                raise HTTPException(status_code=409, detail="Duplicate idempotency key")
            if existing_by_key.payment_status == "paid":
                raise HTTPException(status_code=409, detail="This order has already been paid.")
            if (
                existing_by_key.status == "awaiting_payment"
                and existing_by_key.razorpay_order_id
                and Decimal(str(existing_by_key.total_amount)) == quote.total
            ):
                return schemas.RazorpayCreateOrderResponse(
                    order_id=existing_by_key.id,
                    razorpay_order_id=existing_by_key.razorpay_order_id,
                    amount=_to_paise(Decimal(str(existing_by_key.total_amount))),
                    currency=pay_cfg.CURRENCY,
                    key_id=key_id,
                    subtotal=Decimal(str(existing_by_key.subtotal_amount)),
                    shipping=Decimal(str(existing_by_key.shipping_amount)),
                    tax=Decimal(str(existing_by_key.tax_amount)),
                    total=Decimal(str(existing_by_key.total_amount)),
                    customer_name=existing_by_key.shipping_name or addr.name,
                    customer_email=existing_by_key.customer_email or current_user.email,
                    customer_phone=existing_by_key.shipping_phone or addr.phone,
                )

    order = models.Order(
        user_id=current_user.id,
        subtotal_amount=quote.subtotal,
        shipping_amount=quote.shipping,
        tax_amount=quote.tax,
        cod_fee=Decimal("0.00"),
        total_amount=quote.total,
        status="awaiting_payment",
        payment_status="pending",
        payment_method="razorpay",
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

    try:
        rp_order = _create_gateway_order(
            key_id,
            key_secret,
            amount_paise=amount_paise,
            receipt=f"sw_order_{order.id}",
            notes={"order_id": str(order.id), "user_id": str(current_user.id)},
        )
    except Exception:
        db.rollback()
        raise

    order.razorpay_order_id = rp_order["id"]
    from app.lib.analytics import record_analytics_event
    record_analytics_event(
        db,
        "checkout_started",
        user_id=current_user.id,
        order_id=order.id,
        metadata={"payment_method": "razorpay"},
    )
    record_analytics_event(
        db,
        "payment_initiated",
        user_id=current_user.id,
        order_id=order.id,
        metadata={"razorpay_order_id": order.razorpay_order_id},
    )
    db.commit()
    db.refresh(order)
    invalidate_overview_cache()

    return schemas.RazorpayCreateOrderResponse(
        order_id=order.id,
        razorpay_order_id=order.razorpay_order_id,
        amount=amount_paise,
        currency=pay_cfg.CURRENCY,
        key_id=key_id,
        subtotal=quote.subtotal,
        shipping=quote.shipping,
        tax=quote.tax,
        total=quote.total,
        customer_name=addr.name,
        customer_email=current_user.email,
        customer_phone=addr.phone,
    )


@router.post("/verify", response_model=schemas.RazorpayVerifyPaymentResponse)
def verify_razorpay_payment(
    payload: schemas.RazorpayVerifyPaymentRequest,
    request: Request,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = Depends(checkout_limiter),
):
    """
    Verify Razorpay HMAC-SHA256 signature on server, mark the order paid, reduce
    product stock atomically, and clear the customer's cart.
    """
    _, key_secret = _get_razorpay_credentials()

    order = (
        db.query(models.Order)
        .filter(models.Order.id == payload.order_id, models.Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if (
        order.payment_method != "razorpay"
        or not order.razorpay_order_id
        or order.razorpay_order_id != payload.razorpay_order_id
    ):
        raise HTTPException(status_code=400, detail="Razorpay order ID does not match this order")

    if not verify_razorpay_signature(
        order.razorpay_order_id,
        payload.razorpay_payment_id,
        payload.razorpay_signature,
        key_secret,
    ):
        logger.warning(
            "Invalid Razorpay signature for order=%s user=%s",
            order.id,
            current_user.id,
        )
        raise HTTPException(status_code=400, detail="Invalid Razorpay payment signature")

    paid_order = finalize_razorpay_payment(
        db,
        order.id,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
    )

    return schemas.RazorpayVerifyPaymentResponse(
        verified=True,
        order_id=paid_order.id,
        order_status=paid_order.order_status,
        payment_status=paid_order.payment_status,
        razorpay_order_id=paid_order.razorpay_order_id,
        razorpay_payment_id=paid_order.razorpay_payment_id,
        total_amount=paid_order.total_amount,
    )


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Server-to-server Razorpay webhook endpoint.

    • Verifies X-Razorpay-Signature against the exact raw request body using RAZORPAY_WEBHOOK_SECRET.
    • Records every event_id in razorpay_webhook_events for strict idempotency.
    • Handles payment.captured / order.paid (tab-closed fallback) and payment.failed cleanly.
    """
    from app.routers.orders import manager

    raw_body = await request.body()

    webhook_secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    if not webhook_secret:
        logger.error("RAZORPAY_WEBHOOK_SECRET is not configured — rejecting webhook")
        raise HTTPException(
            status_code=503,
            detail="Razorpay webhook secret is not configured.",
        )

    signature = (request.headers.get("x-razorpay-signature") or "").strip()
    if not signature:
        raise HTTPException(status_code=400, detail="Missing X-Razorpay-Signature header")

    if not verify_razorpay_webhook_signature(raw_body, signature, webhook_secret):
        logger.warning("Invalid Razorpay webhook signature")
        raise HTTPException(status_code=400, detail="Invalid Razorpay webhook signature")

    try:
        event_data = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise HTTPException(status_code=400, detail="Invalid webhook JSON payload")

    if not isinstance(event_data, dict):
        raise HTTPException(status_code=400, detail="Invalid webhook JSON payload")

    event_type = str(event_data.get("event") or "").strip()
    if not event_type:
        raise HTTPException(status_code=400, detail="Missing webhook event type")

    raw_header_event_id = (request.headers.get("x-razorpay-event-id") or "").strip()
    raw_body_event_id = (
        event_data["id"].strip()
        if isinstance(event_data.get("id"), str) and event_data["id"].strip()
        else ""
    )
    event_id = (
        raw_header_event_id
        or raw_body_event_id
        or f"sha256:{hashlib.sha256(raw_body).hexdigest()}"
    )

    payload_obj = event_data.get("payload") or {}
    payment_entity = ((payload_obj.get("payment") or {}).get("entity")) or {}
    order_entity = ((payload_obj.get("order") or {}).get("entity")) or {}
    rzp_payment_id = (str(payment_entity.get("id") or "")).strip() or None
    rzp_order_id = (
        str(payment_entity.get("order_id") or order_entity.get("id") or "")
    ).strip() or None

    existing_event = (
        db.query(models.RazorpayWebhookEvent)
        .filter(models.RazorpayWebhookEvent.event_id == event_id)
        .first()
    )
    if existing_event:
        return {"received": True, "skipped": True, "event_id": event_id}

    webhook_record = models.RazorpayWebhookEvent(
        event_id=event_id,
        event_type=event_type,
        razorpay_order_id=rzp_order_id,
        razorpay_payment_id=rzp_payment_id,
    )
    db.add(webhook_record)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        return {"received": True, "skipped": True, "event_id": event_id}

    order = (
        db.query(models.Order)
        .filter(models.Order.razorpay_order_id == rzp_order_id)
        .first()
        if rzp_order_id
        else None
    )

    if event_type in ("payment.captured", "order.paid"):
        if not order or not rzp_payment_id:
            db.commit()
            return {"received": True, "event_id": event_id, "ignored": True}

        expected_paise = _to_paise(Decimal(str(order.total_amount)))
        paid_paise = payment_entity.get("amount")
        if paid_paise is not None:
            try:
                if int(paid_paise) != expected_paise:
                    logger.critical(
                        "Webhook amount mismatch for order #%s: expected %s paise, got %s",
                        order.id,
                        expected_paise,
                        paid_paise,
                    )
                    db.commit()
                    return {"received": True, "event_id": event_id, "ignored": "amount_mismatch"}
            except (TypeError, ValueError):
                logger.critical(
                    "Invalid webhook amount for order #%s: %r",
                    order.id,
                    paid_paise,
                )
                db.commit()
                return {"received": True, "event_id": event_id, "ignored": "amount_mismatch"}

        notes = payment_entity.get("notes") or {}
        if isinstance(notes, dict) and notes.get("order_id") and str(notes.get("order_id")) != str(order.id):
            logger.critical(
                "Webhook notes order_id mismatch for order #%s: got %s",
                order.id,
                notes.get("order_id"),
            )
            db.commit()
            return {"received": True, "event_id": event_id, "ignored": "order_mismatch"}

        try:
            finalize_razorpay_payment(db, order.id, razorpay_payment_id=rzp_payment_id)
        except HTTPException as exc:
            if exc.status_code == 409:
                # finalize_razorpay_payment called db.rollback(); record event & payment ref
                db.add(
                    models.RazorpayWebhookEvent(
                        event_id=event_id,
                        event_type=event_type,
                        razorpay_order_id=rzp_order_id,
                        razorpay_payment_id=rzp_payment_id,
                    )
                )
                refreshed_order = (
                    db.query(models.Order)
                    .filter(models.Order.id == order.id)
                    .first()
                )
                if refreshed_order and not refreshed_order.razorpay_payment_id:
                    refreshed_order.razorpay_payment_id = rzp_payment_id
                logger.critical(
                    "CRITICAL: Razorpay webhook captured payment %s for order #%s but stock was unavailable; manual fulfillment or refund required.",
                    rzp_payment_id,
                    order.id,
                )
                db.commit()
                return {
                    "received": True,
                    "event_id": event_id,
                    "order_id": order.id,
                    "stock_conflict": True,
                }
            raise

        db.commit()
        return {
            "received": True,
            "event_id": event_id,
            "event": event_type,
            "order_id": order.id,
            "payment_status": "paid",
        }

    if event_type == "payment.failed":
        if not order:
            db.commit()
            return {"received": True, "event_id": event_id, "ignored": True}

        if order.payment_status == "paid" or order.status not in ("awaiting_payment", "draft"):
            logger.info(
                "Ignoring payment.failed for order #%s in state status=%s payment_status=%s",
                order.id,
                order.status,
                order.payment_status,
            )
            db.commit()
            return {
                "received": True,
                "event_id": event_id,
                "order_id": order.id,
                "ignored": "already_processed",
            }

        order.payment_status = "failed"
        db.commit()
        invalidate_overview_cache()

        try:
            loop = asyncio.get_running_loop()
            loop.create_task(
                manager.broadcast(
                    order.id,
                    {"status": order.status, "payment_status": "failed"},
                )
            )
        except RuntimeError:
            pass

        return {
            "received": True,
            "event_id": event_id,
            "event": event_type,
            "order_id": order.id,
            "payment_status": "failed",
        }

    db.commit()
    return {
        "received": True,
        "event_id": event_id,
        "event": event_type,
        "ignored": True,
    }
