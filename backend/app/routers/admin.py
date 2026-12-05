import os
import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
import math
from typing import List, Optional

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, Request, Response, UploadFile
import httpx
from pydantic import ValidationError
from sqlalchemy import and_, case, func, or_
from sqlalchemy.orm import Session

from app import models, payment_config as pay_cfg, schemas
from app.auth import get_admin_user, log_admin_action
from app.database import get_db, cache_invalidate_pattern
from app.lib import analytics
from app.routers.orders import apply_transition, restore_stock_for_order

router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(get_admin_user)],
)


# ─── Admin Identity & Store Settings ──────────────────────────────────────────

@router.get("/me", response_model=schemas.UserOut)
def admin_me(
    admin: models.User = Depends(get_admin_user),
):
    """Verify live server-side admin role for /admin route guard."""
    return admin


@router.get("/settings", response_model=schemas.AdminSettingsOut)
def admin_get_settings(
    admin: models.User = Depends(get_admin_user),
):
    """Return active server-side pricing, COD, and inventory thresholds."""
    return schemas.AdminSettingsOut(
        currency=pay_cfg.CURRENCY,
        free_shipping_threshold=pay_cfg.FREE_SHIPPING_THRESHOLD,
        flat_shipping_fee=pay_cfg.FLAT_SHIPPING_FEE,
        tax_rate=pay_cfg.TAX_RATE,
        cod_enabled=pay_cfg.COD_ENABLED,
        cod_fee=pay_cfg.COD_FEE,
        cod_max_order_value=pay_cfg.COD_MAX_ORDER_VALUE,
        razorpay_enabled=pay_cfg.RAZORPAY_ENABLED,
        low_stock_default_threshold=5,
        environment=os.getenv("ENVIRONMENT", os.getenv("ENV", "development")),
    )


@router.get("/overview")
def admin_get_overview(
    response: Response,
    preset: str = Query("30d"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    low_stock_threshold: int = Query(5),
    refresh: bool = Query(False),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    """
    Single Overview KPI endpoint (`/api/admin/overview`).
    Validates query params strictly, computes live SQL KPIs + previous-period %
    comparisons from the database, and caches results for 5 minutes (300s).
    """
    try:
        params = schemas.OverviewQueryParams(
            preset=preset.strip().lower(),  # type: ignore[arg-type]
            start_date=start_date,
            end_date=end_date,
            low_stock_threshold=low_stock_threshold,
            refresh=refresh,
        )
        window = analytics.resolve_date_window(
            preset=params.preset,
            start_date=params.start_date,
            end_date=params.end_date,
        )
    except (ValidationError, ValueError) as exc:
        detail = exc.errors()[0]["msg"] if isinstance(exc, ValidationError) else str(exc)
        raise HTTPException(status_code=400, detail=detail) from exc

    if params.refresh:
        analytics.invalidate_overview_cache()

    data = analytics.get_overview_kpis(
        db=db,
        window=window,
        low_stock_threshold=params.low_stock_threshold,
        use_cache=not params.refresh,
    )
    response.headers["Cache-Control"] = f"private, max-age={analytics.OVERVIEW_CACHE_TTL_SECONDS}"
    return data


@router.get("/analytics")
def admin_analytics_report(
    preset: str = Query("30d"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    """
    Step 6 Analytics report: cohort retention matrix, 4-stage checkout funnel,
    average delivery time, and cancellation/refund rates.
    """
    try:
        params = schemas.OverviewQueryParams(
            preset=preset,
            start_date=start_date,
            end_date=end_date,
        )
        window = analytics.resolve_date_window(
            preset=params.preset,
            start_date=params.start_date,
            end_date=params.end_date,
        )
    except (ValidationError, ValueError) as exc:
        detail = exc.errors()[0]["msg"] if isinstance(exc, ValidationError) else str(exc)
        raise HTTPException(status_code=400, detail=detail) from exc

    return analytics.get_analytics_report(db=db, window=window)


# ─── Product CRUD ─────────────────────────────────────────────────────────────

@router.get("/products", response_model=schemas.AdminProductsPageOut)
def admin_list_products(
    search: Optional[str] = Query(None),
    category: str = Query("all"),
    low_stock: bool = Query(False),
    low_stock_threshold: Optional[int] = Query(None),
    include_inactive: bool = Query(True),
    sort_by: str = Query("id"),
    sort_dir: str = Query("asc"),
    page: int = Query(1),
    limit: int = Query(20),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    try:
        params = schemas.AdminProductsQueryParams(
            search=search,
            category=category,
            low_stock=low_stock,
            low_stock_threshold=low_stock_threshold,
            include_inactive=include_inactive,
            sort_by=sort_by,
            sort_dir=sort_dir,
            page=page,
            limit=limit,
        )
    except (ValidationError, ValueError) as exc:
        detail = exc.errors()[0]["msg"] if isinstance(exc, ValidationError) else str(exc)
        raise HTTPException(status_code=400, detail=detail) from exc

    sales_subq = (
        db.query(
            models.OrderItem.product_id.label("product_id"),
            func.coalesce(func.sum(models.OrderItem.quantity), 0).label("units_sold"),
            func.coalesce(
                func.sum(models.OrderItem.quantity * models.OrderItem.unit_price),
                Decimal("0.00"),
            ).label("revenue_generated"),
        )
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .filter(
            models.Order.payment_status == "paid",
            ~models.Order.status.in_(("cancelled", "refunded")),
        )
        .group_by(models.OrderItem.product_id)
        .subquery()
    )

    units_col = func.coalesce(sales_subq.c.units_sold, 0)
    rev_col = func.coalesce(sales_subq.c.revenue_generated, Decimal("0.00"))

    q = db.query(
        models.Product,
        units_col.label("units_sold"),
        rev_col.label("revenue_generated"),
    ).outerjoin(sales_subq, sales_subq.c.product_id == models.Product.id)

    if not params.include_inactive:
        q = q.filter(models.Product.is_active == True)

    if params.category and params.category.lower() != "all":
        q = q.filter(models.Product.category == params.category)

    if params.low_stock:
        if params.low_stock_threshold is not None:
            q = q.filter(models.Product.stock < params.low_stock_threshold)
        else:
            q = q.filter(models.Product.stock < models.Product.low_stock_threshold)

    if params.search and params.search.strip():
        like_term = f"%{params.search.strip()}%"
        q = q.filter(
            or_(
                models.Product.name.ilike(like_term),
                models.Product.category.ilike(like_term),
                models.Product.brand.ilike(like_term),
            )
        )

    total = q.count()
    pages = max(1, math.ceil(total / params.limit)) if total > 0 else 1

    sort_map = {
        "id": models.Product.id,
        "name": models.Product.name,
        "price": models.Product.price,
        "stock": models.Product.stock,
        "units_sold": units_col,
        "revenue": rev_col,
    }
    sort_col = sort_map.get(params.sort_by, models.Product.id)
    order_clause = sort_col.desc() if params.sort_dir == "desc" else sort_col.asc()

    raw = (
        q.order_by(order_clause, models.Product.id.asc())
        .offset((params.page - 1) * params.limit)
        .limit(params.limit)
        .all()
    )

    categories_raw = (
        db.query(models.Product.category)
        .distinct()
        .order_by(models.Product.category.asc())
        .all()
    )
    categories = [c[0] for c in categories_raw if c[0]]

    items = [
        schemas.AdminProductSummaryOut(
            id=prod.id,
            name=prod.name,
            description=prod.description,
            price=prod.price,
            discount_price=prod.discount_price,
            category=prod.category,
            brand=prod.brand,
            image_url=prod.image_url,
            stock=prod.stock,
            low_stock_threshold=prod.low_stock_threshold,
            is_active=prod.is_active,
            units_sold=int(units_sold or 0),
            revenue_generated=round(Decimal(str(revenue_generated or 0)), 2),
            created_at=prod.created_at,
        )
        for prod, units_sold, revenue_generated in raw
    ]

    return schemas.AdminProductsPageOut(
        items=items,
        categories=categories,
        total=total,
        page=params.page,
        pages=pages,
        limit=params.limit,
    )


@router.patch("/products/{product_id}/stock", response_model=schemas.ProductOut)
def admin_update_product_stock(
    product_id: int,
    payload: schemas.AdminProductStockUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    prev_stock = product.stock
    product.stock = payload.stock
    log_admin_action(
        db,
        admin.id,
        "update_product_stock",
        "product",
        str(product.id),
        f"stock {prev_stock} -> {payload.stock}",
        request,
    )
    db.commit()
    db.refresh(product)
    cache_invalidate_pattern("products:*")
    analytics.invalidate_overview_cache()
    return product


@router.post("/products", response_model=schemas.ProductOut, status_code=201)
def admin_create_product(
    product_data: schemas.ProductCreate,
    request: Request,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    product = models.Product(**product_data.model_dump())
    db.add(product)
    db.flush()
    log_admin_action(db, admin.id, "create_product", "product", str(product.id), product.name, request)
    db.commit()
    db.refresh(product)
    cache_invalidate_pattern("products:*")
    analytics.invalidate_overview_cache()
    return product


@router.put("/products/{product_id}", response_model=schemas.ProductOut)
def admin_update_product(
    product_id: int,
    product_data: schemas.ProductUpdate,
    request: Request,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = product_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)

    log_admin_action(
        db, admin.id, "update_product", "product", str(product.id),
        f"fields={list(update_data.keys())}", request,
    )
    db.commit()
    db.refresh(product)
    cache_invalidate_pattern("products:*")
    analytics.invalidate_overview_cache()
    return product


@router.delete("/products/{product_id}", status_code=204)
def admin_delete_product(
    product_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    """Soft-delete a product by setting is_active=False."""
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.is_active = False
    log_admin_action(db, admin.id, "soft_delete_product", "product", str(product.id), product.name, request)
    db.commit()
    cache_invalidate_pattern("products:*")
    analytics.invalidate_overview_cache()


@router.post("/products/{product_id}/variants", response_model=schemas.ProductVariantOut, status_code=201)
def admin_create_variant(
    product_id: int,
    payload: schemas.ProductVariantCreate,
    request: Request,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    variant = models.ProductVariant(product_id=product_id, **payload.model_dump())
    db.add(variant)
    db.flush()
    log_admin_action(db, admin.id, "create_variant", "product_variant", str(variant.id), payload.name, request)
    db.commit()
    db.refresh(variant)
    return variant


@router.post("/products/upload-image")
async def admin_upload_product_image(
    request: Request,
    file: UploadFile = File(...),
    admin: models.User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    """Upload a product image to S3 / Cloudflare R2 (when S3_BUCKET is configured)."""
    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are allowed")

    contents = await file.read()
    if len(contents) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 5 MB limit")

    bucket = os.getenv("S3_BUCKET")
    if not bucket:
        raise HTTPException(
            status_code=503,
            detail="Object storage (S3_BUCKET) is not configured.",
        )

    import boto3
    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[file.content_type]
    key = f"products/{uuid.uuid4().hex}.{ext}"
    s3_client = boto3.client(
        "s3",
        endpoint_url=os.getenv("S3_ENDPOINT_URL"),
        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
    )
    s3_client.put_object(Bucket=bucket, Key=key, Body=contents, ContentType=file.content_type)
    public_base = os.getenv("S3_PUBLIC_URL", f"https://{bucket}.s3.amazonaws.com")
    url = f"{public_base.rstrip('/')}/{key}"
    log_admin_action(db, admin.id, "upload_image", "product_image", key, url, request)
    db.commit()
    return {"image_url": url, "key": key}


@router.get("/low-stock", response_model=List[schemas.ProductOut])
def admin_low_stock_products(
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    return (
        db.query(models.Product)
        .filter(
            models.Product.is_active == True,
            models.Product.stock <= models.Product.low_stock_threshold,
        )
        .order_by(models.Product.stock.asc())
        .all()
    )


# ─── Sales / Analytics ────────────────────────────────────────────────────────

def _resolve_date_window(range_key: str, start_date: Optional[str], end_date: Optional[str]):
    now = datetime.utcnow()
    if range_key == "today":
        return now.replace(hour=0, minute=0, second=0, microsecond=0), now
    if range_key == "7d":
        return now - timedelta(days=7), now
    if range_key == "30d":
        return now - timedelta(days=30), now
    if range_key == "custom":
        if not start_date or not end_date:
            raise HTTPException(status_code=400, detail="start_date and end_date are required for custom range")
        try:
            s = datetime.fromisoformat(start_date)
            e = datetime.fromisoformat(end_date)
            if e < s:
                raise HTTPException(status_code=400, detail="end_date must be >= start_date")
            return s, e
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid ISO date format")
    return None, None


@router.get("/sales", response_model=schemas.SalesSummary)
def admin_sales_summary(
    range: str = Query("all", description="today | 7d | 30d | custom | all"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    """
    Sales analytics:
    - Revenue is calculated ONLY from paid orders excluding cancelled/refunded.
    - Supports today, 7d, 30d, custom, and all-time ranges.
    """
    dt_start, dt_end = _resolve_date_window(range, start_date, end_date)

    paid_filter = [
        models.Order.payment_status == "paid",
        models.Order.status.notin_(["cancelled", "refunded"]),
    ]
    all_orders_q = db.query(models.Order)
    paid_orders_q = db.query(models.Order).filter(*paid_filter)

    if dt_start and dt_end:
        all_orders_q = all_orders_q.filter(models.Order.created_at >= dt_start, models.Order.created_at <= dt_end)
        paid_orders_q = paid_orders_q.filter(models.Order.created_at >= dt_start, models.Order.created_at <= dt_end)

    paid_orders = paid_orders_q.all()
    total_revenue = sum((Decimal(str(o.total_amount)) for o in paid_orders), Decimal("0.00"))
    paid_count = len(paid_orders)
    total_orders = all_orders_q.count()
    aov = round(total_revenue / paid_count, 2) if paid_count > 0 else Decimal("0.00")
    conversion_rate = round((paid_count / total_orders) * 100, 2) if total_orders > 0 else 0.0

    total_products = db.query(func.count(models.Product.id)).filter(models.Product.is_active == True).scalar() or 0
    total_users = db.query(func.count(models.User.id)).scalar() or 0
    low_stock_count = (
        db.query(func.count(models.Product.id))
        .filter(
            models.Product.is_active == True,
            models.Product.stock <= models.Product.low_stock_threshold,
        )
        .scalar() or 0
    )

    # Daily revenue breakdown
    daily_map: dict[str, dict] = {}
    for o in paid_orders:
        day_str = o.created_at.strftime("%Y-%m-%d")
        bucket = daily_map.setdefault(day_str, {"revenue": Decimal("0.00"), "orders": 0})
        bucket["revenue"] += Decimal(str(o.total_amount))
        bucket["orders"] += 1
    daily_revenue = [
        schemas.DailyRevenue(date=d, revenue=round(v["revenue"], 2), orders=v["orders"])
        for d, v in sorted(daily_map.items())
    ]

    # Recent 10 orders
    recent_raw = (
        db.query(
            models.Order,
            func.count(models.OrderItem.id).label("item_count"),
        )
        .outerjoin(models.OrderItem, models.OrderItem.order_id == models.Order.id)
        .group_by(models.Order.id)
        .order_by(models.Order.created_at.desc())
        .limit(10)
        .all()
    )
    recent_orders = [
        schemas.AllOrderOut(
            id=order.id,
            total_amount=order.total_amount,
            status=order.status,
            shipping_name=order.shipping_name,
            shipping_city=order.shipping_city,
            created_at=order.created_at,
            user_id=order.user_id,
            item_count=item_count or 0,
        )
        for order, item_count in recent_raw
    ]

    # Top 5 products by paid units sold
    top_q = (
        db.query(
            models.OrderItem.product_id,
            models.Product.name,
            func.sum(models.OrderItem.quantity).label("total_sold"),
            func.sum(models.OrderItem.quantity * models.OrderItem.unit_price).label("total_revenue"),
        )
        .join(models.Product, models.Product.id == models.OrderItem.product_id)
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .filter(*paid_filter)
    )
    if dt_start and dt_end:
        top_q = top_q.filter(models.Order.created_at >= dt_start, models.Order.created_at <= dt_end)

    top_raw = (
        top_q.group_by(models.OrderItem.product_id, models.Product.name)
        .order_by(func.sum(models.OrderItem.quantity).desc())
        .limit(5)
        .all()
    )
    top_products = [
        schemas.TopProduct(
            product_id=row.product_id,
            product_name=row.name,
            total_sold=int(row.total_sold or 0),
            total_revenue=round(Decimal(str(row.total_revenue or 0)), 2),
        )
        for row in top_raw
    ]

    return schemas.SalesSummary(
        total_revenue=round(total_revenue, 2),
        total_orders=total_orders,
        total_products=total_products,
        total_users=total_users,
        recent_orders=recent_orders,
        top_products=top_products,
        paid_orders_count=paid_count,
        average_order_value=aov,
        conversion_rate=conversion_rate,
        low_stock_count=low_stock_count,
        daily_revenue=daily_revenue,
    )


# ─── Order management ─────────────────────────────────────────────────────────

_CUSTOMER_ALLOWED_NEXT: dict[str, list[str]] = {
    "placed": ["confirmed", "cancelled"],
    "confirmed": ["shipped", "cancelled"],
    "shipped": ["delivered"],
    "delivered": [],
    "cancelled": [],
}

_STATUS_FILTER_MAP: dict[str, tuple[str, ...]] = {
    "placed": ("draft", "awaiting_payment"),
    "confirmed": ("paid", "processing"),
    "shipped": ("shipped",),
    "delivered": ("delivered",),
    "cancelled": ("cancelled", "refunded"),
}


def _allowed_next_for_order(order: models.Order) -> list[str]:
    return list(_CUSTOMER_ALLOWED_NEXT.get(order.order_status, []))


def _build_order_activity_log(db: Session, order_id: int) -> list[schemas.AdminOrderActivityOut]:
    rows = (
        db.query(models.AuditLog, models.User.name, models.User.email)
        .outerjoin(models.User, models.User.id == models.AuditLog.admin_id)
        .filter(
            models.AuditLog.target_type == "order",
            models.AuditLog.target_id == str(order_id),
        )
        .order_by(models.AuditLog.created_at.desc(), models.AuditLog.id.desc())
        .all()
    )
    return [
        schemas.AdminOrderActivityOut(
            id=log.id,
            admin_id=log.admin_id,
            admin_name=u_name or u_email or f"Admin #{log.admin_id}",
            action=log.action,
            details=log.details,
            ip_address=log.ip_address,
            created_at=log.created_at,
        )
        for log, u_name, u_email in rows
    ]


def _serialize_admin_order_detail(order: models.Order, db: Session) -> schemas.AdminOrderDetailOut:
    customer_name = order.shipping_name or (order.user.name if order.user else None)
    customer_email = order.customer_email or (order.user.email if order.user else None)
    can_refund = (
        (order.payment_method or "").lower() == "razorpay"
        and order.payment_status == "paid"
        and bool(order.razorpay_payment_id)
    )
    return schemas.AdminOrderDetailOut(
        id=order.id,
        subtotal_amount=order.subtotal_amount,
        shipping_amount=order.shipping_amount,
        tax_amount=order.tax_amount,
        cod_fee=order.cod_fee,
        total_amount=order.total_amount,
        discount_amount=order.discount_amount,
        coupon_code=order.coupon_code,
        status=order.status,
        order_status=order.order_status,
        payment_status=order.payment_status,
        payment_method=order.payment_method,
        paid_at=order.paid_at,
        stripe_payment_intent_id=order.stripe_payment_intent_id,
        razorpay_order_id=order.razorpay_order_id,
        razorpay_payment_id=order.razorpay_payment_id,
        customer_email=customer_email,
        customer_name=customer_name,
        shipping_name=order.shipping_name,
        shipping_phone=order.shipping_phone,
        shipping_address=order.shipping_address,
        shipping_city=order.shipping_city,
        shipping_state=order.shipping_state,
        shipping_zip=order.shipping_zip,
        created_at=order.created_at,
        items=order.items,
        allowed_next_statuses=_allowed_next_for_order(order),
        can_refund=can_refund,
        activity_log=_build_order_activity_log(db, order.id),
    )


@router.get("/orders", response_model=schemas.AdminOrdersPageOut)
def admin_list_orders(
    preset: str = Query("all"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    status: str = Query("all"),
    payment_method: str = Query("all"),
    payment_status: str = Query("all"),
    search: Optional[str] = Query(None),
    sort_by: str = Query("date"),
    sort_dir: str = Query("desc"),
    page: int = Query(1),
    limit: int = Query(20),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    """Server-paginated, filtered, and sorted admin orders list."""
    try:
        params = schemas.AdminOrdersQueryParams(
            preset=preset.strip().lower(),  # type: ignore[arg-type]
            start_date=start_date,
            end_date=end_date,
            status=status,
            payment_method=payment_method.strip().lower(),  # type: ignore[arg-type]
            payment_status=payment_status.strip().lower(),  # type: ignore[arg-type]
            search=search,
            sort_by=sort_by.strip().lower(),  # type: ignore[arg-type]
            sort_dir=sort_dir.strip().lower(),  # type: ignore[arg-type]
            page=page,
            limit=limit,
        )
    except ValidationError as exc:
        raise HTTPException(status_code=400, detail=exc.errors()[0]["msg"]) from exc

    q = (
        db.query(
            models.Order,
            func.count(models.OrderItem.id).label("item_count"),
            models.User.name.label("user_name"),
            models.User.email.label("user_email"),
        )
        .outerjoin(models.OrderItem, models.OrderItem.order_id == models.Order.id)
        .outerjoin(models.User, models.User.id == models.Order.user_id)
    )

    if params.preset and params.preset != "all":
        try:
            window = analytics.resolve_date_window(
                preset=params.preset,
                start_date=params.start_date,
                end_date=params.end_date,
            )
            q = q.filter(
                models.Order.created_at >= window.start_dt,
                models.Order.created_at <= window.end_dt,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    elif params.start_date or params.end_date:
        window = analytics.resolve_date_window(
            preset="custom",
            start_date=params.start_date,
            end_date=params.end_date,
        )
        q = q.filter(
            models.Order.created_at >= window.start_dt,
            models.Order.created_at <= window.end_dt,
        )

    if params.status != "all":
        mapped = _STATUS_FILTER_MAP.get(params.status)
        if mapped:
            q = q.filter(models.Order.status.in_(mapped))
        else:
            q = q.filter(models.Order.status == params.status)

    if params.payment_method != "all":
        q = q.filter(models.Order.payment_method == params.payment_method)

    if params.payment_status != "all":
        q = q.filter(models.Order.payment_status == params.payment_status)

    if params.search and params.search.strip():
        term = params.search.strip()
        like_term = f"%{term}%"
        search_filters = [
            models.Order.customer_email.ilike(like_term),
            models.User.email.ilike(like_term),
            models.User.name.ilike(like_term),
            models.Order.shipping_name.ilike(like_term),
            models.Order.shipping_phone.ilike(like_term),
        ]
        cleaned_id = term.lstrip("#")
        if cleaned_id.isdigit():
            search_filters.append(models.Order.id == int(cleaned_id))
        q = q.filter(or_(*search_filters))

    grouped = q.group_by(models.Order.id, models.User.name, models.User.email)

    total = grouped.count()
    pages = max(1, math.ceil(total / params.limit)) if total > 0 else 1

    sort_col = models.Order.total_amount if params.sort_by == "total" else models.Order.created_at
    order_clause = sort_col.asc() if params.sort_dir == "asc" else sort_col.desc()

    raw = (
        grouped.order_by(order_clause, models.Order.id.desc())
        .offset((params.page - 1) * params.limit)
        .limit(params.limit)
        .all()
    )

    items = [
        schemas.AdminOrderSummaryOut(
            id=order.id,
            user_id=order.user_id,
            customer_name=order.shipping_name or u_name,
            customer_email=order.customer_email or u_email,
            shipping_phone=order.shipping_phone,
            shipping_city=order.shipping_city,
            shipping_state=order.shipping_state,
            item_count=int(item_count or 0),
            total_amount=order.total_amount,
            payment_method=order.payment_method or "razorpay",
            payment_status=order.payment_status or "pending",
            status=order.status,
            order_status=order.order_status,
            allowed_next_statuses=_allowed_next_for_order(order),
            created_at=order.created_at,
        )
        for order, item_count, u_name, u_email in raw
    ]
    return schemas.AdminOrdersPageOut(
        items=items,
        total=total,
        page=params.page,
        pages=pages,
        limit=params.limit,
    )


@router.get("/orders/{order_id}", response_model=schemas.AdminOrderDetailOut)
def admin_get_order_detail(
    order_id: int,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return _serialize_admin_order_detail(order, db)


@router.patch("/orders/{order_id}/status")
async def admin_update_order_status(
    order_id: int,
    request: Request,
    status: Optional[str] = Query(None),
    payload: Optional[schemas.AdminOrderStatusUpdateRequest] = Body(None),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    raw_target = (payload.status if payload else None) or status
    if not raw_target:
        raise HTTPException(status_code=400, detail="Target status is required")
    target = raw_target.strip().lower()

    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    prev_status = order.status
    prev_customer_status = order.order_status

    if target == "confirmed":
        if prev_customer_status != "placed":
            raise HTTPException(
                status_code=409,
                detail=f"Cannot transition order from '{prev_customer_status}' to 'confirmed'.",
            )
        if order.status == "draft":
            apply_transition(order, "awaiting_payment")
        if order.payment_method == "cod":
            # COD orders stay payment_status='pending' until cash is collected
            order.status = "processing"
        else:
            apply_transition(order, "paid")
            apply_transition(order, "processing")
            order.payment_status = "paid"
            order.paid_at = order.paid_at or datetime.utcnow()
    elif target == "cancelled" and order.status == "paid":
        order.status = "cancelled"
        restore_stock_for_order(order, db)
    else:
        apply_transition(order, target)
        if target == "cancelled" and prev_status not in ("cancelled", "refunded"):
            restore_stock_for_order(order, db)
        elif target == "delivered" and order.payment_method == "cod" and order.payment_status == "pending":
            order.payment_status = "paid"
            order.paid_at = datetime.utcnow()

    log_admin_action(
        db,
        admin.id,
        "update_order_status",
        "order",
        str(order.id),
        f"{prev_customer_status} ({prev_status}) -> {order.order_status} ({order.status})",
        request,
    )
    db.commit()
    db.refresh(order)
    analytics.invalidate_overview_cache()

    try:
        from app.routers.orders import manager
        await manager.broadcast(
            order_id,
            {"order_id": order_id, "status": order.status, "payment_status": order.payment_status},
        )
    except Exception:
        pass
    return {
        "id": order.id,
        "status": order.status,
        "order_status": order.order_status,
        "payment_status": order.payment_status,
        "allowed_next_statuses": _allowed_next_for_order(order),
    }


@router.post("/orders/{order_id}/refund", response_model=schemas.AdminOrderDetailOut)
def admin_refund_razorpay_order(
    order_id: int,
    request: Request,
    payload: Optional[schemas.AdminOrderRefundRequest] = Body(None),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    """
    Issue a full refund via Razorpay's Refunds API for a paid Razorpay order,
    update payment_status='refunded', restore inventory if needed, and write an AuditLog.
    """
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if (order.payment_method or "").lower() != "razorpay":
        raise HTTPException(status_code=400, detail="Only Razorpay orders can be refunded online.")
    if order.payment_status == "refunded":
        raise HTTPException(status_code=409, detail="This order has already been refunded.")
    if order.payment_status != "paid" or not order.razorpay_payment_id:
        raise HTTPException(status_code=400, detail="Only paid Razorpay orders with a payment ID can be refunded.")

    key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if not key_id or not key_secret:
        raise HTTPException(status_code=503, detail="Razorpay credentials are not configured.")

    amount_paise = int((Decimal(str(order.total_amount)) * Decimal("100")).quantize(Decimal("1")))
    reason = ((payload.reason if payload else None) or "Refunded by store admin").strip()[:200]

    refund_url = f"https://api.razorpay.com/v1/payments/{order.razorpay_payment_id}/refund"
    try:
        resp = httpx.post(
            refund_url,
            auth=(key_id, key_secret),
            json={
                "amount": amount_paise,
                "notes": {
                    "order_id": str(order.id),
                    "admin_id": str(admin.id),
                    "reason": reason,
                },
            },
            timeout=15.0,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Failed to reach Razorpay refund API.") from exc

    if resp.status_code not in (200, 201):
        detail = "Razorpay rejected the refund request."
        try:
            err_json = resp.json()
            msg = ((err_json.get("error") or {}).get("description")) if isinstance(err_json, dict) else None
            if msg:
                detail = msg
        except Exception:
            pass
        raise HTTPException(status_code=502, detail=detail)

    refund_data = resp.json() if resp.content else {}
    refund_id = refund_data.get("id", "unknown")

    prev_status = order.status
    if prev_status not in ("cancelled", "refunded"):
        restore_stock_for_order(order, db)

    if order.status in ("paid", "processing", "shipped"):
        apply_transition(order, "refunded")
    else:
        order.status = "refunded"
    order.payment_status = "refunded"

    log_admin_action(
        db,
        admin.id,
        "refund_order",
        "order",
        str(order.id),
        f"Razorpay refund {refund_id} (₹{order.total_amount}) · {reason}",
        request,
    )
    db.commit()
    db.refresh(order)
    analytics.invalidate_overview_cache()
    return _serialize_admin_order_detail(order, db)


# ─── Customers & Segments ─────────────────────────────────────────────────────

def _compute_customer_rows(db: Session) -> list[dict]:
    now = datetime.utcnow()
    cutoff_30d = now - timedelta(days=30)
    cutoff_90d = now - timedelta(days=90)

    paid_case = case(
        (
            and_(
                models.Order.payment_status == "paid",
                ~models.Order.status.in_(("cancelled", "refunded")),
            ),
            models.Order.total_amount,
        ),
        else_=Decimal("0.00"),
    )
    valid_order_case = case(
        (~models.Order.status.in_(("draft", "cancelled", "refunded")), 1),
        else_=0,
    )

    rows = (
        db.query(
            models.User.id,
            models.User.name,
            models.User.email,
            models.User.created_at,
            func.coalesce(func.sum(valid_order_case), 0).label("order_count"),
            func.coalesce(func.sum(paid_case), Decimal("0.00")).label("lifetime_value"),
            func.min(
                case((models.Order.status != "draft", models.Order.created_at), else_=None)
            ).label("first_order_at"),
            func.max(
                case((models.Order.status != "draft", models.Order.created_at), else_=None)
            ).label("last_order_at"),
        )
        .outerjoin(models.Order, models.Order.user_id == models.User.id)
        .filter(models.User.role == "customer")
        .group_by(models.User.id, models.User.name, models.User.email, models.User.created_at)
        .all()
    )

    positive_ltvs = sorted(
        [Decimal(str(r.lifetime_value or 0)) for r in rows if Decimal(str(r.lifetime_value or 0)) > 0],
        reverse=True,
    )
    vip_threshold = None
    if positive_ltvs:
        vip_count = max(1, math.ceil(len(positive_ltvs) * 0.10))
        vip_threshold = positive_ltvs[vip_count - 1]

    results = []
    for r in rows:
        ltv = round(Decimal(str(r.lifetime_value or 0)), 2)
        order_count = int(r.order_count or 0)
        segments: list[str] = []
        if r.first_order_at and r.first_order_at >= cutoff_30d:
            segments.append("New")
        if order_count >= 2:
            segments.append("Repeat")
        if vip_threshold is not None and ltv >= vip_threshold and ltv > 0:
            segments.append("VIP")
        if (r.last_order_at and r.last_order_at < cutoff_90d) or (
            r.last_order_at is None and r.created_at < cutoff_90d
        ):
            segments.append("Inactive")

        results.append(
            {
                "id": r.id,
                "name": r.name,
                "email": r.email,
                "joined_at": r.created_at,
                "order_count": order_count,
                "lifetime_value": ltv,
                "last_order_at": r.last_order_at,
                "segments": segments,
            }
        )
    return results


@router.get("/customers", response_model=schemas.AdminCustomersPageOut)
def admin_list_customers(
    search: Optional[str] = Query(None),
    segment: str = Query("all"),
    sort_by: str = Query("ltv"),
    sort_dir: str = Query("desc"),
    page: int = Query(1),
    limit: int = Query(20),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    try:
        params = schemas.AdminCustomersQueryParams(
            search=search,
            segment=segment,
            sort_by=sort_by,
            sort_dir=sort_dir,
            page=page,
            limit=limit,
        )
    except (ValidationError, ValueError) as exc:
        detail = exc.errors()[0]["msg"] if isinstance(exc, ValidationError) else str(exc)
        raise HTTPException(status_code=400, detail=detail) from exc

    rows = _compute_customer_rows(db)

    if params.segment != "all":
        seg_label = {"new": "New", "repeat": "Repeat", "vip": "VIP", "inactive": "Inactive"}[
            params.segment
        ]
        rows = [row for row in rows if seg_label in row["segments"]]

    if params.search and params.search.strip():
        q_str = params.search.strip().lower()
        rows = [
            row
            for row in rows
            if q_str in (row["name"] or "").lower() or q_str in (row["email"] or "").lower()
        ]

    reverse = params.sort_dir == "desc"
    if params.sort_by == "joined":
        rows.sort(key=lambda r: r["joined_at"], reverse=reverse)
    elif params.sort_by == "orders":
        rows.sort(key=lambda r: r["order_count"], reverse=reverse)
    elif params.sort_by == "last_order":
        rows.sort(
            key=lambda r: r["last_order_at"] or datetime.min,
            reverse=reverse,
        )
    else:
        rows.sort(key=lambda r: r["lifetime_value"], reverse=reverse)

    total = len(rows)
    pages = max(1, math.ceil(total / params.limit)) if total > 0 else 1
    offset = (params.page - 1) * params.limit
    paged = rows[offset : offset + params.limit]

    return schemas.AdminCustomersPageOut(
        items=[schemas.AdminCustomerSummaryOut(**row) for row in paged],
        total=total,
        page=params.page,
        pages=pages,
        limit=params.limit,
    )


@router.get("/customers/{user_id}", response_model=schemas.AdminCustomerDetailOut)
def admin_get_customer_detail(
    user_id: int,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    rows = _compute_customer_rows(db)
    match = next((r for r in rows if r["id"] == user_id), None)
    if not match:
        raise HTTPException(status_code=404, detail="Customer not found")

    orders_raw = (
        db.query(
            models.Order,
            func.count(models.OrderItem.id).label("item_count"),
        )
        .outerjoin(models.OrderItem, models.OrderItem.order_id == models.Order.id)
        .filter(models.Order.user_id == user_id)
        .group_by(models.Order.id)
        .order_by(models.Order.created_at.desc())
        .all()
    )

    orders = [
        schemas.AdminCustomerOrderItemOut(
            id=o.id,
            total_amount=o.total_amount,
            status=o.status,
            order_status=o.order_status,
            payment_status=o.payment_status or "pending",
            payment_method=o.payment_method or "razorpay",
            item_count=int(item_count or 0),
            created_at=o.created_at,
        )
        for o, item_count in orders_raw
    ]

    return schemas.AdminCustomerDetailOut(**match, orders=orders)


@router.get("/audit-logs", response_model=List[schemas.AuditLogOut])
def admin_list_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
):
    return (
        db.query(models.AuditLog)
        .order_by(models.AuditLog.created_at.desc())
        .limit(limit)
        .all()
    )
