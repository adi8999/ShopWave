"""
app/lib/analytics.py
────────────────────
Single source of SQL aggregation queries for ShopWave's Admin Dashboard.
Every KPI is calculated directly from PostgreSQL / SQLite via SQLAlchemy `func`
aggregations (never hardcoded). Each KPI function accepts a `(start_dt, end_dt)`
date range so current-period and previous-period comparisons use identical logic.

Overview KPI payloads are cached for 5 minutes (`OVERVIEW_CACHE_TTL_SECONDS = 300`)
in Redis (with an in-process thread-safe fallback for serverless environments
without Redis). Order and product mutations never use caching and immediately
call `invalidate_overview_cache()`.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time as dt_time, timedelta
from decimal import Decimal, ROUND_HALF_UP
import threading
import time
from typing import Any, Optional

from sqlalchemy import case, func, or_
from sqlalchemy.orm import Session

from app import models
from app.database import cache_get, cache_invalidate_pattern, cache_set

TWO_PLACES = Decimal("0.01")
OVERVIEW_CACHE_TTL_SECONDS = 300  # 5 minutes

VALID_PRESETS = ("today", "7d", "30d", "90d", "custom")

# Status sets matching models.CUSTOMER_ORDER_STATUS_MAP:
#   "placed"    -> draft, awaiting_payment
#   "confirmed" -> paid, processing
PLACED_INTERNAL_STATUSES = ("draft", "awaiting_payment")
CONFIRMED_INTERNAL_STATUSES = ("paid", "processing")
ACTION_NEEDED_STATUSES = PLACED_INTERNAL_STATUSES + CONFIRMED_INTERNAL_STATUSES
CANCELLED_OR_REFUNDED_STATUSES = ("cancelled", "refunded")

_mem_cache_lock = threading.Lock()
_mem_overview_cache: dict[str, tuple[float, dict[str, Any]]] = {}


def _money(val: Any) -> Decimal:
    return Decimal(str(val or 0)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def pct_change(current: Decimal | int | float, previous: Decimal | int | float) -> float:
    """Compute percentage delta vs previous period, handling zero baselines cleanly."""
    cur = float(current or 0)
    prev = float(previous or 0)
    if prev == 0.0:
        if cur > 0.0:
            return 100.0
        if cur < 0.0:
            return -100.0
        return 0.0
    return round(((cur - prev) / abs(prev)) * 100.0, 2)


@dataclass(frozen=True)
class DateWindow:
    preset: str
    start_date: date
    end_date: date
    start_dt: datetime
    end_dt: datetime
    prev_start_date: date
    prev_end_date: date
    prev_start_dt: datetime
    prev_end_dt: datetime
    span_days: int


def resolve_date_window(
    preset: Optional[str] = "30d",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    now: Optional[datetime] = None,
) -> DateWindow:
    """
    Validate and resolve `(preset, start_date, end_date)` into inclusive UTC
    datetime bounds `[start_dt, end_dt]` plus the equal-length preceding period
    `[prev_start_dt, prev_end_dt]` for period-over-period KPI comparisons.
    """
    ref_now = now or datetime.utcnow()
    today = ref_now.date()
    norm_preset = (preset or "30d").strip().lower()
    if norm_preset not in VALID_PRESETS:
        raise ValueError(f"Invalid preset '{preset}'. Allowed: {', '.join(VALID_PRESETS)}")

    if start_date is not None and end_date is not None and norm_preset == "custom":
        s_date, e_date = start_date, end_date
    elif norm_preset == "today":
        s_date = e_date = today
    elif norm_preset in ("7d", "30d", "90d"):
        days = {"7d": 7, "30d": 30, "90d": 90}[norm_preset]
        e_date = end_date or today
        s_date = start_date or (e_date - timedelta(days=days - 1))
    else:
        # "custom" with missing bound(s): fall back to 30-day window or supplied bound
        e_date = end_date or today
        s_date = start_date or (e_date - timedelta(days=29))

    if s_date > e_date:
        raise ValueError("start_date cannot be after end_date")

    span_days = (e_date - s_date).days + 1
    if span_days > 366:
        raise ValueError("Date range cannot exceed 366 days")

    start_dt = datetime.combine(s_date, dt_time.min)
    end_dt = datetime.combine(e_date, dt_time.max)

    prev_e_date = s_date - timedelta(days=1)
    prev_s_date = prev_e_date - timedelta(days=span_days - 1)
    prev_start_dt = datetime.combine(prev_s_date, dt_time.min)
    prev_end_dt = datetime.combine(prev_e_date, dt_time.max)

    return DateWindow(
        preset=norm_preset,
        start_date=s_date,
        end_date=e_date,
        start_dt=start_dt,
        end_dt=end_dt,
        prev_start_date=prev_s_date,
        prev_end_date=prev_e_date,
        prev_start_dt=prev_start_dt,
        prev_end_dt=prev_end_dt,
        span_days=span_days,
    )


# ─── Cache Helpers (5-Minute Overview KPI Cache) ──────────────────────────────

def _overview_cache_key(window: DateWindow, low_stock_threshold: int) -> str:
    return (
        f"admin:overview:v2:{window.preset}:"
        f"{window.start_date.isoformat()}:{window.end_date.isoformat()}:"
        f"ls{low_stock_threshold}"
    )


def _cache_read_overview(key: str) -> Optional[dict[str, Any]]:
    redis_hit = cache_get(key)
    if redis_hit is not None:
        return redis_hit
    with _mem_cache_lock:
        entry = _mem_overview_cache.get(key)
        if not entry:
            return None
        expires_at, payload = entry
        if time.time() > expires_at:
            del _mem_overview_cache[key]
            return None
        return payload


def _cache_write_overview(key: str, payload: dict[str, Any], ttl: int = OVERVIEW_CACHE_TTL_SECONDS) -> None:
    cache_set(key, payload, ttl=ttl)
    with _mem_cache_lock:
        _mem_overview_cache[key] = (time.time() + ttl, payload)


def invalidate_overview_cache() -> None:
    """Immediately bust cached Overview KPIs after any order or stock mutation."""
    cache_invalidate_pattern("admin:overview:*")
    with _mem_cache_lock:
        _mem_overview_cache.clear()


# ─── Individual SQL KPI Functions (One Function per KPI) ──────────────────────

def get_total_revenue(db: Session, start_dt: datetime, end_dt: datetime) -> Decimal:
    """Net paid revenue (INR) in `[start_dt, end_dt]`, excluding cancelled/refunded orders."""
    raw = (
        db.query(func.coalesce(func.sum(models.Order.total_amount), 0))
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            models.Order.payment_status == "paid",
            models.Order.status.notin_(CANCELLED_OR_REFUNDED_STATUSES),
        )
        .scalar()
    )
    return _money(raw)


def get_total_orders(db: Session, start_dt: datetime, end_dt: datetime) -> int:
    """Total orders placed in `[start_dt, end_dt]`."""
    count = (
        db.query(func.count(models.Order.id))
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
        )
        .scalar()
    )
    return int(count or 0)


def get_average_order_value(db: Session, start_dt: datetime, end_dt: datetime) -> Decimal:
    """Average Order Value (AOV in INR) across paid non-cancelled orders in `[start_dt, end_dt]`."""
    row = (
        db.query(
            func.coalesce(func.sum(models.Order.total_amount), 0),
            func.count(models.Order.id),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            models.Order.payment_status == "paid",
            models.Order.status.notin_(CANCELLED_OR_REFUNDED_STATUSES),
        )
        .one()
    )
    revenue = _money(row[0])
    paid_count = int(row[1] or 0)
    if paid_count == 0:
        return Decimal("0.00")
    return _money(revenue / Decimal(paid_count))


def get_new_customers(db: Session, start_dt: datetime, end_dt: datetime) -> int:
    """Count of non-admin customer accounts created in `[start_dt, end_dt]`."""
    count = (
        db.query(func.count(models.User.id))
        .filter(
            models.User.created_at >= start_dt,
            models.User.created_at <= end_dt,
            models.User.role == "customer",
            models.User.is_admin == False,  # noqa: E712
        )
        .scalar()
    )
    return int(count or 0)


def get_paid_conversion_rate(db: Session, start_dt: datetime, end_dt: datetime) -> dict[str, Any]:
    """Share of orders with `payment_status == 'paid'` out of total orders in `[start_dt, end_dt]`."""
    row = (
        db.query(
            func.count(models.Order.id),
            func.coalesce(
                func.sum(case((models.Order.payment_status == "paid", 1), else_=0)),
                0,
            ),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
        )
        .one()
    )
    total = int(row[0] or 0)
    paid = int(row[1] or 0)
    rate = round((paid / total) * 100.0, 2) if total > 0 else 0.0
    return {
        "rate": rate,
        "paid_orders": paid,
        "total_orders": total,
    }


def get_pending_action_orders(db: Session, start_dt: datetime, end_dt: datetime) -> dict[str, Any]:
    """
    Orders needing store-owner attention (customer status 'placed' or 'confirmed',
    mapped from internal `draft` / `awaiting_payment` / `paid` / `processing`).
    Returns period counts (for period comparison) plus `live_backlog_count` across all dates.
    """
    row = (
        db.query(
            func.coalesce(
                func.sum(case((models.Order.status.in_(PLACED_INTERNAL_STATUSES), 1), else_=0)),
                0,
            ),
            func.coalesce(
                func.sum(case((models.Order.status.in_(CONFIRMED_INTERNAL_STATUSES), 1), else_=0)),
                0,
            ),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            models.Order.status.in_(ACTION_NEEDED_STATUSES),
        )
        .one()
    )
    placed_cnt = int(row[0] or 0)
    confirmed_cnt = int(row[1] or 0)

    live_backlog = (
        db.query(func.count(models.Order.id))
        .filter(models.Order.status.in_(ACTION_NEEDED_STATUSES))
        .scalar()
    )
    return {
        "count": placed_cnt + confirmed_cnt,
        "placed_count": placed_cnt,
        "confirmed_count": confirmed_cnt,
        "live_backlog_count": int(live_backlog or 0),
    }


def get_low_stock_metrics(
    db: Session,
    threshold: int = 5,
    limit: int = 10,
) -> dict[str, Any]:
    """Active products with `stock < threshold` (default 5), ordered by lowest stock first."""
    safe_threshold = max(1, min(int(threshold), 500))
    counts_row = (
        db.query(
            func.count(models.Product.id),
            func.coalesce(
                func.sum(case((models.Product.stock <= 0, 1), else_=0)),
                0,
            ),
        )
        .filter(
            models.Product.is_active == True,  # noqa: E712
            models.Product.stock < safe_threshold,
        )
        .one()
    )
    low_count = int(counts_row[0] or 0)
    out_count = int(counts_row[1] or 0)

    products = (
        db.query(models.Product)
        .filter(
            models.Product.is_active == True,  # noqa: E712
            models.Product.stock < safe_threshold,
        )
        .order_by(models.Product.stock.asc(), models.Product.id.asc())
        .limit(limit)
        .all()
    )
    return {
        "count": low_count,
        "out_of_stock_count": out_count,
        "threshold": safe_threshold,
        "items": [
            {
                "id": p.id,
                "name": p.name,
                "category": p.category,
                "stock": int(p.stock),
                "price": str(_money(p.discount_price if (p.discount_price and p.discount_price < p.price) else p.price)),
                "image_url": p.image_url,
            }
            for p in products
        ],
    }


def get_cancelled_refunded_metrics(
    db: Session,
    start_dt: datetime,
    end_dt: datetime,
) -> dict[str, Any]:
    """Count and INR value of cancelled or refunded orders in `[start_dt, end_dt]`."""
    cond = or_(
        models.Order.status.in_(CANCELLED_OR_REFUNDED_STATUSES),
        models.Order.payment_status == "refunded",
    )
    row = (
        db.query(
            func.count(models.Order.id),
            func.coalesce(
                func.sum(case((models.Order.status == "cancelled", 1), else_=0)),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            or_(
                                models.Order.status == "refunded",
                                models.Order.payment_status == "refunded",
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(func.sum(models.Order.total_amount), 0),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            cond,
        )
        .one()
    )
    return {
        "count": int(row[0] or 0),
        "cancelled_count": int(row[1] or 0),
        "refunded_count": int(row[2] or 0),
        "value": _money(row[3]),
    }


# ─── Overview Chart Aggregations (Step 3) ─────────────────────────────────────

def _is_paid_non_cancelled(order: models.Order) -> bool:
    return (
        order.payment_status == "paid"
        and order.status not in CANCELLED_OR_REFUNDED_STATUSES
    )


def get_revenue_timeseries(db: Session, window: DateWindow) -> dict[str, Any]:
    """
    Revenue (paid non-cancelled INR) and total order count over `[start_dt, end_dt]`.
    Grouped by day when `span_days <= 45` (Today, 7d, 30d), or by week (Monday-start)
    when `span_days > 45` (90d+ ranges). Zero-fills empty buckets for continuous charts.
    """
    granularity = "week" if window.span_days > 45 else "day"
    rows = (
        db.query(
            models.Order.created_at,
            models.Order.total_amount,
            models.Order.payment_status,
            models.Order.status,
        )
        .filter(
            models.Order.created_at >= window.start_dt,
            models.Order.created_at <= window.end_dt,
        )
        .all()
    )

    buckets: dict[date, dict[str, Any]] = {}
    if granularity == "day":
        cursor = window.start_date
        while cursor <= window.end_date:
            buckets[cursor] = {
                "date": cursor.isoformat(),
                "label": cursor.strftime("%d %b"),
                "revenue": Decimal("0.00"),
                "orders": 0,
            }
            cursor += timedelta(days=1)
    else:
        cursor = window.start_date - timedelta(days=window.start_date.weekday())
        while cursor <= window.end_date:
            buckets[cursor] = {
                "date": cursor.isoformat(),
                "label": f"Wk {cursor.strftime('%d %b')}",
                "revenue": Decimal("0.00"),
                "orders": 0,
            }
            cursor += timedelta(days=7)

    for created_at, total_amount, payment_status, status in rows:
        if not created_at:
            continue
        d = created_at.date()
        bucket_key = d if granularity == "day" else (d - timedelta(days=d.weekday()))
        if bucket_key not in buckets:
            continue
        buckets[bucket_key]["orders"] += 1
        if payment_status == "paid" and status not in CANCELLED_OR_REFUNDED_STATUSES:
            buckets[bucket_key]["revenue"] += _money(total_amount)

    series = [
        {
            "date": entry["date"],
            "label": entry["label"],
            "revenue": float(_money(entry["revenue"])),
            "orders": entry["orders"],
        }
        for _, entry in sorted(buckets.items(), key=lambda kv: kv[0])
    ]
    return {"granularity": granularity, "series": series}


def get_orders_by_status(db: Session, start_dt: datetime, end_dt: datetime) -> list[dict[str, Any]]:
    """Order counts & INR value grouped by customer-facing status for the Donut chart."""
    rows = (
        db.query(
            models.Order.status,
            func.count(models.Order.id),
            func.coalesce(func.sum(models.Order.total_amount), 0),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
        )
        .group_by(models.Order.status)
        .all()
    )
    grouped: dict[str, dict[str, Any]] = {}
    for internal_status, cnt, val in rows:
        customer_status = models.CUSTOMER_ORDER_STATUS_MAP.get(internal_status, "placed")
        entry = grouped.setdefault(
            customer_status,
            {"status": customer_status, "label": customer_status.title(), "count": 0, "value": Decimal("0.00")},
        )
        entry["count"] += int(cnt or 0)
        entry["value"] += _money(val)

    order_priority = ("placed", "confirmed", "shipped", "delivered", "cancelled")
    result = []
    for key in order_priority:
        if key in grouped:
            item = grouped[key]
            result.append({
                "status": item["status"],
                "label": item["label"],
                "count": item["count"],
                "value": float(_money(item["value"])),
            })
    return result


def get_revenue_by_category(db: Session, start_dt: datetime, end_dt: datetime) -> list[dict[str, Any]]:
    """Paid item revenue & units sold grouped by `Product.category`."""
    rows = (
        db.query(
            models.Product.category,
            func.coalesce(func.sum(models.OrderItem.quantity * models.OrderItem.unit_price), 0),
            func.coalesce(func.sum(models.OrderItem.quantity), 0),
        )
        .join(models.OrderItem, models.OrderItem.product_id == models.Product.id)
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            models.Order.payment_status == "paid",
            models.Order.status.notin_(CANCELLED_OR_REFUNDED_STATUSES),
        )
        .group_by(models.Product.category)
        .order_by(func.sum(models.OrderItem.quantity * models.OrderItem.unit_price).desc())
        .all()
    )
    return [
        {
            "category": cat or "Uncategorized",
            "revenue": float(_money(rev)),
            "units": int(units or 0),
        }
        for cat, rev, units in rows
    ]


def get_top_products(
    db: Session,
    start_dt: datetime,
    end_dt: datetime,
    limit: int = 10,
) -> list[dict[str, Any]]:
    """Top 10 selling products by paid units sold and item revenue."""
    rows = (
        db.query(
            models.OrderItem.product_id,
            func.coalesce(models.OrderItem.product_name, models.Product.name),
            func.coalesce(func.sum(models.OrderItem.quantity), 0),
            func.coalesce(func.sum(models.OrderItem.quantity * models.OrderItem.unit_price), 0),
        )
        .join(models.Order, models.Order.id == models.OrderItem.order_id)
        .outerjoin(models.Product, models.Product.id == models.OrderItem.product_id)
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            models.Order.payment_status == "paid",
            models.Order.status.notin_(CANCELLED_OR_REFUNDED_STATUSES),
        )
        .group_by(
            models.OrderItem.product_id,
            func.coalesce(models.OrderItem.product_name, models.Product.name),
        )
        .order_by(
            func.sum(models.OrderItem.quantity).desc(),
            func.sum(models.OrderItem.quantity * models.OrderItem.unit_price).desc(),
        )
        .limit(limit)
        .all()
    )
    return [
        {
            "product_id": int(pid),
            "name": str(name or f"Product #{pid}"),
            "units_sold": int(units or 0),
            "revenue": float(_money(rev)),
        }
        for pid, name, units, rev in rows
    ]


def get_payment_method_split(db: Session, start_dt: datetime, end_dt: datetime) -> dict[str, Any]:
    """Order count & INR volume split by payment method (Razorpay vs COD), plus COD share %."""
    rows = (
        db.query(
            models.Order.payment_method,
            func.count(models.Order.id),
            func.coalesce(func.sum(models.Order.total_amount), 0),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
        )
        .group_by(models.Order.payment_method)
        .all()
    )
    total_orders = sum(int(cnt or 0) for _, cnt, _ in rows)
    cod_orders = 0
    items: list[dict[str, Any]] = []
    label_map = {"razorpay": "Razorpay", "cod": "COD", "stripe": "Card (Stripe)"}
    for method, cnt, val in rows:
        m = str(method or "razorpay").lower()
        c = int(cnt or 0)
        if m == "cod":
            cod_orders += c
        pct = round((c / total_orders) * 100.0, 1) if total_orders > 0 else 0.0
        items.append({
            "method": m,
            "label": label_map.get(m, m.upper()),
            "count": c,
            "value": float(_money(val)),
            "share_pct": pct,
        })
    items.sort(key=lambda x: x["count"], reverse=True)
    cod_share_pct = round((cod_orders / total_orders) * 100.0, 1) if total_orders > 0 else 0.0
    return {
        "cod_share_pct": cod_share_pct,
        "total_orders": total_orders,
        "items": items,
    }


def get_sales_by_hour_and_day(db: Session, start_dt: datetime, end_dt: datetime) -> dict[str, Any]:
    """Order counts and paid revenue by hour of day (0..23) and day of week (Mon..Sun)."""
    rows = (
        db.query(
            models.Order.created_at,
            models.Order.total_amount,
            models.Order.payment_status,
            models.Order.status,
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
        )
        .all()
    )
    hour_buckets = [
        {"hour": h, "label": f"{h:02d}:00", "orders": 0, "revenue": Decimal("0.00")}
        for h in range(24)
    ]
    day_names = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
    day_buckets = [
        {"day_index": idx, "label": name, "orders": 0, "revenue": Decimal("0.00")}
        for idx, name in enumerate(day_names)
    ]

    for created_at, total_amount, payment_status, status in rows:
        if not created_at:
            continue
        is_paid = payment_status == "paid" and status not in CANCELLED_OR_REFUNDED_STATUSES
        amt = _money(total_amount) if is_paid else Decimal("0.00")

        h_entry = hour_buckets[created_at.hour]
        h_entry["orders"] += 1
        h_entry["revenue"] += amt

        d_entry = day_buckets[created_at.weekday()]
        d_entry["orders"] += 1
        d_entry["revenue"] += amt

    return {
        "by_hour": [
            {
                "hour": h["hour"],
                "label": h["label"],
                "orders": h["orders"],
                "revenue": float(_money(h["revenue"])),
            }
            for h in hour_buckets
        ],
        "by_day": [
            {
                "day_index": d["day_index"],
                "label": d["label"],
                "orders": d["orders"],
                "revenue": float(_money(d["revenue"])),
            }
            for d in day_buckets
        ],
    }


def get_revenue_by_location(
    db: Session,
    start_dt: datetime,
    end_dt: datetime,
    limit: int = 10,
) -> list[dict[str, Any]]:
    """Top cities/states by paid revenue from shipping addresses."""
    rows = (
        db.query(
            func.coalesce(models.Order.shipping_city, "Unknown"),
            func.coalesce(models.Order.shipping_state, ""),
            func.count(models.Order.id),
            func.coalesce(func.sum(models.Order.total_amount), 0),
        )
        .filter(
            models.Order.created_at >= start_dt,
            models.Order.created_at <= end_dt,
            models.Order.payment_status == "paid",
            models.Order.status.notin_(CANCELLED_OR_REFUNDED_STATUSES),
        )
        .group_by(
            func.coalesce(models.Order.shipping_city, "Unknown"),
            func.coalesce(models.Order.shipping_state, ""),
        )
        .order_by(func.sum(models.Order.total_amount).desc())
        .limit(limit)
        .all()
    )
    total_loc_rev = sum((_money(rev) for _, _, _, rev in rows), Decimal("0.00"))
    result: list[dict[str, Any]] = []
    for city, state, cnt, rev in rows:
        rev_dec = _money(rev)
        share = round((float(rev_dec) / float(total_loc_rev)) * 100.0, 1) if total_loc_rev > 0 else 0.0
        result.append({
            "city": str(city or "Unknown"),
            "state": str(state or ""),
            "orders": int(cnt or 0),
            "revenue": float(rev_dec),
            "share_pct": share,
        })
    return result


# ─── Unified Overview KPI Aggregator (Cached 5 Minutes) ───────────────────────

def get_overview_kpis(
    db: Session,
    window: DateWindow,
    low_stock_threshold: int = 5,
    use_cache: bool = True,
) -> dict[str, Any]:
    """
    Compute all Overview KPIs + previous-period % deltas for `window`.
    Results are cached for 5 minutes (`300s`) and invalidated on order/product mutations.
    """
    cache_key = _overview_cache_key(window, low_stock_threshold)
    if use_cache:
        cached = _cache_read_overview(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

    s_dt, e_dt = window.start_dt, window.end_dt
    ps_dt, pe_dt = window.prev_start_dt, window.prev_end_dt

    cur_rev = get_total_revenue(db, s_dt, e_dt)
    prev_rev = get_total_revenue(db, ps_dt, pe_dt)

    cur_orders = get_total_orders(db, s_dt, e_dt)
    prev_orders = get_total_orders(db, ps_dt, pe_dt)

    cur_aov = get_average_order_value(db, s_dt, e_dt)
    prev_aov = get_average_order_value(db, ps_dt, pe_dt)

    cur_customers = get_new_customers(db, s_dt, e_dt)
    prev_customers = get_new_customers(db, ps_dt, pe_dt)

    cur_conv = get_paid_conversion_rate(db, s_dt, e_dt)
    prev_conv = get_paid_conversion_rate(db, ps_dt, pe_dt)

    cur_pending = get_pending_action_orders(db, s_dt, e_dt)
    prev_pending = get_pending_action_orders(db, ps_dt, pe_dt)

    low_stock = get_low_stock_metrics(db, threshold=low_stock_threshold, limit=10)

    cur_canc = get_cancelled_refunded_metrics(db, s_dt, e_dt)
    prev_canc = get_cancelled_refunded_metrics(db, ps_dt, pe_dt)

    timeseries = get_revenue_timeseries(db, window)
    orders_by_status = get_orders_by_status(db, s_dt, e_dt)
    revenue_by_category = get_revenue_by_category(db, s_dt, e_dt)
    top_products = get_top_products(db, s_dt, e_dt, limit=10)
    payment_split = get_payment_method_split(db, s_dt, e_dt)
    peak_times = get_sales_by_hour_and_day(db, s_dt, e_dt)
    revenue_by_location = get_revenue_by_location(db, s_dt, e_dt, limit=10)

    payload: dict[str, Any] = {
        "period": {
            "preset": window.preset,
            "start_date": window.start_date.isoformat(),
            "end_date": window.end_date.isoformat(),
            "prev_start_date": window.prev_start_date.isoformat(),
            "prev_end_date": window.prev_end_date.isoformat(),
            "span_days": window.span_days,
        },
        "kpis": {
            "total_revenue": {
                "value": str(cur_rev),
                "previous": str(prev_rev),
                "change_pct": pct_change(cur_rev, prev_rev),
            },
            "total_orders": {
                "value": cur_orders,
                "previous": prev_orders,
                "change_pct": pct_change(cur_orders, prev_orders),
            },
            "average_order_value": {
                "value": str(cur_aov),
                "previous": str(prev_aov),
                "change_pct": pct_change(cur_aov, prev_aov),
            },
            "new_customers": {
                "value": cur_customers,
                "previous": prev_customers,
                "change_pct": pct_change(cur_customers, prev_customers),
            },
            "paid_conversion_rate": {
                "value": cur_conv["rate"],
                "previous": prev_conv["rate"],
                "change_pct": pct_change(cur_conv["rate"], prev_conv["rate"]),
                "paid_orders": cur_conv["paid_orders"],
                "total_orders": cur_conv["total_orders"],
            },
            "pending_orders": {
                "value": cur_pending["count"],
                "previous": prev_pending["count"],
                "change_pct": pct_change(cur_pending["count"], prev_pending["count"]),
                "placed_count": cur_pending["placed_count"],
                "confirmed_count": cur_pending["confirmed_count"],
                "live_backlog_count": cur_pending["live_backlog_count"],
            },
            "low_stock_products": {
                "value": low_stock["count"],
                "out_of_stock_count": low_stock["out_of_stock_count"],
                "threshold": low_stock["threshold"],
            },
            "cancelled_refunded": {
                "count": cur_canc["count"],
                "previous_count": prev_canc["count"],
                "count_change_pct": pct_change(cur_canc["count"], prev_canc["count"]),
                "cancelled_count": cur_canc["cancelled_count"],
                "refunded_count": cur_canc["refunded_count"],
                "value": str(cur_canc["value"]),
                "previous_value": str(prev_canc["value"]),
                "value_change_pct": pct_change(cur_canc["value"], prev_canc["value"]),
            },
        },
        "low_stock_items": low_stock["items"],
        "charts": {
            "granularity": timeseries["granularity"],
            "revenue_series": timeseries["series"],
            "orders_by_status": orders_by_status,
            "revenue_by_category": revenue_by_category,
            "top_products": top_products,
            "payment_split": payment_split,
            "sales_by_hour": peak_times["by_hour"],
            "sales_by_day": peak_times["by_day"],
            "revenue_by_location": revenue_by_location,
        },
        "cache_ttl_seconds": OVERVIEW_CACHE_TTL_SECONDS,
        "generated_at": datetime.utcnow().isoformat() + "Z",
    }

    if use_cache:
        _cache_write_overview(cache_key, payload, ttl=OVERVIEW_CACHE_TTL_SECONDS)

    return {**payload, "cached": False}


# ─── Step 6: Cohort Retention, Checkout Funnel & Delivery Metrics ─────────────

def record_analytics_event(
    db: Session,
    event_type: str,
    user_id: Optional[int] = None,
    order_id: Optional[int] = None,
    metadata: Optional[dict] = None,
) -> Optional[models.AnalyticsEvent]:
    """
    Persist a lightweight storefront funnel event without breaking the caller
    if analytics logging fails.
    """
    if event_type not in models.ANALYTICS_EVENT_TYPES:
        return None
    try:
        with db.begin_nested():
            ev = models.AnalyticsEvent(
                user_id=user_id,
                order_id=order_id,
                event_type=event_type,
                event_metadata=metadata,
                created_at=datetime.utcnow(),
            )
            db.add(ev)
            db.flush()
        return ev
    except Exception:
        return None


def _add_months(year: int, month: int, offset: int) -> tuple[int, int]:
    total_months = year * 12 + (month - 1) + offset
    return total_months // 12, (total_months % 12) + 1


def get_cohort_retention(db: Session, max_cohorts: int = 8) -> list[dict]:
    """
    Group customers by their first-order month (YYYY-MM) and compute the
    percentage of each cohort who placed at least one additional order in
    months +1, +2, and +3.
    """
    orders = (
        db.query(models.Order.user_id, models.Order.created_at)
        .filter(
            models.Order.status != "draft",
            models.Order.created_at.isnot(None),
        )
        .order_by(models.Order.created_at.asc())
        .all()
    )
    if not orders:
        return []

    first_month_by_user: dict[int, tuple[int, int]] = {}
    months_by_user: dict[int, set[tuple[int, int]]] = {}
    for user_id, created_at in orders:
        ym = (created_at.year, created_at.month)
        if user_id not in first_month_by_user or ym < first_month_by_user[user_id]:
            first_month_by_user[user_id] = ym
        months_by_user.setdefault(user_id, set()).add(ym)

    cohorts: dict[tuple[int, int], list[int]] = {}
    for user_id, first_ym in first_month_by_user.items():
        cohorts.setdefault(first_ym, []).append(user_id)

    now = datetime.utcnow()
    cur_ym = (now.year, now.month)
    sorted_yms = sorted(cohorts.keys(), reverse=True)[:max_cohorts]
    sorted_yms.reverse()

    rows: list[dict] = []
    for y, m in sorted_yms:
        users_in_cohort = cohorts[(y, m)]
        size = len(users_in_cohort)
        row: dict = {
            "cohort_month": f"{y:04d}-{m:02d}",
            "cohort_size": size,
        }
        for offset in (1, 2, 3):
            target_ym = _add_months(y, m, offset)
            if target_ym > cur_ym:
                row[f"month_{offset}_pct"] = None
                row[f"month_{offset}_count"] = None
            else:
                retained = sum(
                    1 for uid in users_in_cohort if target_ym in months_by_user.get(uid, set())
                )
                row[f"month_{offset}_count"] = retained
                row[f"month_{offset}_pct"] = round((retained / size) * 100, 1) if size > 0 else 0.0
        rows.append(row)

    return rows


def get_checkout_funnel(db: Session, window: DateWindow) -> list[dict]:
    """
    Compute the 4-stage checkout funnel:
      1. cart_created
      2. checkout_started
      3. payment_initiated
      4. payment_success
    Combines recorded analytics_events with order/cart database counts so both
    live traffic and historical/seeded orders produce accurate funnel metrics.
    """
    event_counts_raw = (
        db.query(
            models.AnalyticsEvent.event_type,
            func.count(models.AnalyticsEvent.id),
        )
        .filter(
            models.AnalyticsEvent.created_at >= window.start_dt,
            models.AnalyticsEvent.created_at <= window.end_dt,
        )
        .group_by(models.AnalyticsEvent.event_type)
        .all()
    )
    ev_counts = {ev_type: int(cnt or 0) for ev_type, cnt in event_counts_raw}

    orders_total = int(
        db.query(func.count(models.Order.id))
        .filter(
            models.Order.created_at >= window.start_dt,
            models.Order.created_at <= window.end_dt,
            models.Order.status != "draft",
        )
        .scalar()
        or 0
    )
    orders_payment_init = int(
        db.query(func.count(models.Order.id))
        .filter(
            models.Order.created_at >= window.start_dt,
            models.Order.created_at <= window.end_dt,
            models.Order.status != "draft",
            or_(
                models.Order.razorpay_order_id.isnot(None),
                models.Order.payment_method == "cod",
                models.Order.payment_status.in_(("paid", "failed", "refunded")),
            ),
        )
        .scalar()
        or 0
    )
    orders_paid = int(
        db.query(func.count(models.Order.id))
        .filter(
            models.Order.created_at >= window.start_dt,
            models.Order.created_at <= window.end_dt,
            models.Order.payment_status == "paid",
        )
        .scalar()
        or 0
    )
    active_cart_users = int(
        db.query(func.count(func.distinct(models.CartItem.user_id)))
        .filter(
            models.CartItem.created_at >= window.start_dt,
            models.CartItem.created_at <= window.end_dt,
        )
        .scalar()
        or 0
    )

    payment_success = max(ev_counts.get("payment_success", 0), orders_paid)
    payment_initiated = max(
        ev_counts.get("payment_initiated", 0), orders_payment_init, payment_success
    )
    checkout_started = max(
        ev_counts.get("checkout_started", 0), orders_total, payment_initiated
    )
    cart_created = max(
        ev_counts.get("cart_created", 0),
        active_cart_users + checkout_started,
        checkout_started,
    )

    stages = [
        ("cart_created", "Cart Created", cart_created),
        ("checkout_started", "Checkout Started", checkout_started),
        ("payment_initiated", "Payment Initiated", payment_initiated),
        ("payment_success", "Payment Success", payment_success),
    ]

    top_count = stages[0][2]
    result: list[dict] = []
    prev_count: Optional[int] = None
    for key, label, count in stages:
        of_top_pct = round((count / top_count) * 100, 1) if top_count > 0 else 0.0
        step_conv_pct = (
            round((count / prev_count) * 100, 1)
            if prev_count is not None and prev_count > 0
            else (100.0 if count > 0 and prev_count is None else 0.0)
        )
        result.append(
            {
                "stage": key,
                "label": label,
                "count": count,
                "conversion_from_top_pct": of_top_pct,
                "step_conversion_pct": step_conv_pct,
            }
        )
        prev_count = count
    return result


def get_delivery_and_cancellation_metrics(db: Session, window: DateWindow) -> dict:
    """
    Calculate average delivery time (placed/created_at -> delivered/updated_at)
    and cancellation / refund rates within the selected date window.
    """
    orders_in_window = (
        db.query(models.Order)
        .filter(
            models.Order.created_at >= window.start_dt,
            models.Order.created_at <= window.end_dt,
            models.Order.status != "draft",
        )
        .all()
    )

    total_orders = len(orders_in_window)
    delivered_hours: list[float] = []
    cancelled_count = 0
    refunded_count = 0

    for o in orders_in_window:
        if o.status == "cancelled":
            cancelled_count += 1
        elif o.status == "refunded" or o.payment_status == "refunded":
            refunded_count += 1
        if o.status == "delivered" and o.created_at and o.updated_at:
            diff_sec = max(0.0, (o.updated_at - o.created_at).total_seconds())
            delivered_hours.append(diff_sec / 3600.0)

    delivered_count = len(delivered_hours)
    avg_hours = round(sum(delivered_hours) / delivered_count, 1) if delivered_count > 0 else 0.0
    avg_days = round(avg_hours / 24.0, 2) if delivered_count > 0 else 0.0

    cancellation_rate_pct = (
        round((cancelled_count / total_orders) * 100, 2) if total_orders > 0 else 0.0
    )
    refund_rate_pct = (
        round((refunded_count / total_orders) * 100, 2) if total_orders > 0 else 0.0
    )

    return {
        "total_orders": total_orders,
        "delivered_count": delivered_count,
        "avg_delivery_hours": avg_hours,
        "avg_delivery_days": avg_days,
        "cancelled_count": cancelled_count,
        "cancellation_rate_pct": cancellation_rate_pct,
        "refunded_count": refunded_count,
        "refund_rate_pct": refund_rate_pct,
    }


def get_analytics_report(db: Session, window: DateWindow) -> dict:
    return {
        "period": {
            "preset": window.preset,
            "start_date": window.start_date.isoformat(),
            "end_date": window.end_date.isoformat(),
            "span_days": window.span_days,
        },
        "cohort_retention": get_cohort_retention(db),
        "funnel": get_checkout_funnel(db, window),
        "delivery_metrics": get_delivery_and_cancellation_metrics(db, window),
        "generated_at": datetime.utcnow().isoformat() + "Z",
    }
