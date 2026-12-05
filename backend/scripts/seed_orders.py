"""
backend/scripts/seed_orders.py
──────────────────────────────
Generates 300 realistic demo orders over the last 120 days (with weekday/weekend
variation, rising trend, Indian cities/pincodes, status distribution ~70% delivered /
~10% cancelled / ~20% in-progress, Razorpay & COD split, real DB product IDs and
prices), or deletes all demo orders when `--delete` is passed.

All seeded orders are marked with `is_demo = True` (`isDemo: true`).
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
import os
import random
import sys
import uuid

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(CURRENT_DIR)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import models, payment_config as cfg, pricing  # noqa: E402
from app.auth import hash_password  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.lib.analytics import invalidate_overview_cache  # noqa: E402


INDIAN_LOCATIONS = [
    ("Mumbai", "Maharashtra", "400001", "14 Marine Drive, Fort"),
    ("Bengaluru", "Karnataka", "560001", "22 MG Road, Indiranagar"),
    ("New Delhi", "Delhi", "110001", "48 Connaught Place"),
    ("Hyderabad", "Telangana", "500001", "9 Banjara Hills Road No 12"),
    ("Chennai", "Tamil Nadu", "600002", "88 Anna Salai, T. Nagar"),
    ("Pune", "Maharashtra", "411001", "19 Koregaon Park Lane 5"),
    ("Kolkata", "West Bengal", "700016", "45 Park Street"),
    ("Ahmedabad", "Gujarat", "380001", "31 CG Road, Navrangpura"),
    ("Jaipur", "Rajasthan", "302001", "7 MI Road, C-Scheme"),
    ("Kochi", "Kerala", "682001", "16 MG Road, Ernakulam"),
]

DEMO_CUSTOMER_NAMES = [
    "Aarav Mehta", "Ananya Sharma", "Vivaan Nair", "Diya Patel", "Aditya Verma",
    "Isha Kulkarni", "Kabir Singh", "Meera Iyer", "Rohan Gupta", "Sanya Kapoor",
    "Arjun Reddy", "Neha Joshi", "Vikram Malhotra", "Pooja Deshmukh", "Siddharth Rao",
    "Kavya Menon", "Nikhil Bansal", "Riya Chatterjee", "Karan Khanna", "Tanvi Agarwal",
    "Devansh Mishra", "Shruti Saxena", "Pranav Kulkarni", "Aditi Tiwari", "Rahul Bose",
    "Sneha Pillai", "Manish Chauhan", "Nandini Hegde", "Harsh Vardhan", "Zoya Sheikh",
    "Yashwant Kulkarni", "kritika Sinha", "Gaurav Jain", "Pallavi Ghosh", "Varun Bhat",
    "Simran Kaur", "Ritesh Pandey", "Aishwarya Nambiar", "Abhishek Dubey", "Swati Kulkarni",
]

HOUR_WEIGHTS = [
    1, 1, 1, 1, 1, 2, 3, 5, 7, 10, 12, 13,
    12, 11, 10, 11, 13, 15, 18, 20, 22, 19, 12, 6,
]


def _pick_day_offset(rng: random.Random, days: int = 120) -> int:
    """
    Pick a day offset in [0, days-1] where 0 is today and (days-1) is 120 days ago,
    with a rising trend over time and higher volume on Fri/Sat/Sun.
    """
    now = datetime.utcnow()
    weights = []
    for d in range(days):
        dt = now - timedelta(days=d)
        # Rising trend: d=119 -> 0.45, d=0 -> 1.85
        trend_weight = 0.45 + 1.40 * ((days - 1 - d) / max(1, days - 1))
        # Weekend boost (Friday=4, Saturday=5, Sunday=6)
        weekend_boost = 1.45 if dt.weekday() in (4, 5, 6) else 1.0
        weights.append(trend_weight * weekend_boost)
    return rng.choices(range(days), weights=weights, k=1)[0]


def _ensure_demo_customers(db, rng: random.Random) -> list[models.User]:
    now = datetime.utcnow()
    pw_hash = hash_password("DemoUser123!")
    customers: list[models.User] = []

    for idx, full_name in enumerate(DEMO_CUSTOMER_NAMES):
        email = f"demo.customer.{idx + 1}@demo.shopwave.local"
        existing = db.query(models.User).filter(models.User.email == email).first()
        if existing:
            customers.append(existing)
            continue

        joined_days_ago = rng.randint(15, 135)
        u = models.User(
            name=full_name.title(),
            email=email,
            hashed_password=pw_hash,
            role="customer",
            is_admin=False,
            is_verified=True,
            created_at=now - timedelta(days=joined_days_ago),
        )
        db.add(u)
        customers.append(u)

    db.flush()
    return customers


def delete_demo_orders(db) -> dict:
    demo_order_ids = [
        row[0]
        for row in db.query(models.Order.id).filter(models.Order.is_demo == True).all()
    ]
    deleted_events = 0
    deleted_items = 0
    deleted_orders = 0

    if demo_order_ids:
        deleted_events = (
            db.query(models.AnalyticsEvent)
            .filter(models.AnalyticsEvent.order_id.in_(demo_order_ids))
            .delete(synchronize_session=False)
        )
        deleted_items = (
            db.query(models.OrderItem)
            .filter(models.OrderItem.order_id.in_(demo_order_ids))
            .delete(synchronize_session=False)
        )
        deleted_orders = (
            db.query(models.Order)
            .filter(models.Order.id.in_(demo_order_ids))
            .delete(synchronize_session=False)
        )

    # Remove demo-only customer accounts that have no remaining real orders
    demo_users = (
        db.query(models.User)
        .filter(models.User.email.like("%@demo.shopwave.local"))
        .all()
    )
    deleted_users = 0
    for u in demo_users:
        remaining_orders = (
            db.query(models.Order.id).filter(models.Order.user_id == u.id).count()
        )
        if remaining_orders == 0:
            db.query(models.AnalyticsEvent).filter(
                models.AnalyticsEvent.user_id == u.id
            ).delete(synchronize_session=False)
            db.delete(u)
            deleted_users += 1

    db.commit()
    invalidate_overview_cache()
    return {
        "deleted_orders": deleted_orders,
        "deleted_items": deleted_items,
        "deleted_events": deleted_events,
        "deleted_users": deleted_users,
    }


def seed_demo_orders(db, count: int = 300, seed: int = 42, replace: bool = False) -> dict:
    if replace:
        delete_demo_orders(db)

    products = (
        db.query(models.Product)
        .filter(models.Product.is_active == True)
        .order_by(models.Product.id.asc())
        .all()
    )
    if not products:
        raise RuntimeError(
            "No active products found in the database. Seed products first (`npm run seed`)."
        )

    rng = random.Random(seed)
    customers = _ensure_demo_customers(db, rng)
    now = datetime.utcnow()
    tax_rate = getattr(cfg, "TAX_RATE", Decimal("0.08"))
    cod_fee_val = getattr(cfg, "COD_FEE", Decimal("40"))

    status_choices = [
        ("delivered", 70),
        ("cancelled", 10),
        ("processing", 8),
        ("shipped", 7),
        ("paid", 3),
        ("awaiting_payment", 2),
    ]
    statuses, status_weights = zip(*status_choices)

    created_count = 0
    for _ in range(count):
        day_offset = _pick_day_offset(rng, days=120)
        hour = rng.choices(range(24), weights=HOUR_WEIGHTS, k=1)[0]
        minute = rng.randint(0, 59)
        created_at = (now - timedelta(days=day_offset)).replace(
            hour=hour, minute=minute, second=rng.randint(0, 59), microsecond=0
        )

        customer = rng.choice(customers)
        if customer.created_at > created_at:
            customer.created_at = created_at - timedelta(days=rng.randint(1, 10))

        city, state, pincode, street = rng.choice(INDIAN_LOCATIONS)
        payment_method = "razorpay" if rng.random() < 0.72 else "cod"
        status = rng.choices(statuses, weights=status_weights, k=1)[0]

        if status == "awaiting_payment":
            payment_status = "pending"
        elif status == "cancelled":
            payment_status = "pending" if payment_method == "cod" else rng.choice(["failed", "refunded"])
        elif status == "delivered":
            payment_status = "paid"
        elif payment_method == "cod":
            payment_status = "pending"
        else:
            payment_status = "paid"

        if status == "delivered":
            delivery_hours = rng.randint(36, 120)
            updated_at = min(now, created_at + timedelta(hours=delivery_hours))
        else:
            updated_at = created_at + timedelta(hours=rng.randint(1, 12))

        paid_at = (
            (updated_at if payment_method == "cod" else created_at + timedelta(minutes=2))
            if payment_status == "paid"
            else None
        )

        # Pick 1 to 3 real products from DB and recalculate totals from real prices
        num_items = rng.choices([1, 2, 3], weights=[55, 32, 13], k=1)[0]
        chosen_products = rng.sample(products, k=min(num_items, len(products)))
        subtotal = Decimal("0.00")
        order_items_spec = []
        for prod in chosen_products:
            qty = rng.choices([1, 2, 3], weights=[75, 20, 5], k=1)[0]
            unit_price = pricing.effective_unit_price(prod)
            subtotal += unit_price * qty
            order_items_spec.append((prod, qty, unit_price))

        subtotal = pricing.money(subtotal)
        shipping = (
            Decimal("0.00")
            if subtotal >= cfg.FREE_SHIPPING_THRESHOLD
            else pricing.money(cfg.FLAT_SHIPPING_FEE)
        )
        tax = (subtotal * tax_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        cod_fee = pricing.money(cod_fee_val) if payment_method == "cod" else Decimal("0.00")
        total_amount = pricing.money(subtotal + shipping + tax + cod_fee)

        rzp_order_id = f"order_demo_{uuid.uuid4().hex[:14]}" if payment_method == "razorpay" else None
        rzp_pay_id = (
            f"pay_demo_{uuid.uuid4().hex[:14]}"
            if payment_method == "razorpay" and payment_status in ("paid", "refunded")
            else None
        )

        order = models.Order(
            user_id=customer.id,
            subtotal_amount=subtotal,
            shipping_amount=shipping,
            tax_amount=tax,
            cod_fee=cod_fee,
            total_amount=total_amount,
            discount_amount=Decimal("0.00"),
            status=status,
            payment_status=payment_status,
            payment_method=payment_method,
            paid_at=paid_at,
            razorpay_order_id=rzp_order_id,
            razorpay_payment_id=rzp_pay_id,
            customer_email=customer.email,
            shipping_name=customer.name,
            shipping_phone=f"9{rng.randint(100000000, 999999999)}",
            shipping_address=street,
            shipping_city=city,
            shipping_state=state,
            shipping_zip=pincode,
            is_demo=True,
            created_at=created_at,
            updated_at=updated_at,
        )
        db.add(order)
        db.flush()

        for prod, qty, unit_price in order_items_spec:
            db.add(
                models.OrderItem(
                    order_id=order.id,
                    product_id=prod.id,
                    quantity=qty,
                    unit_price=unit_price,
                    product_name=prod.name,
                    product_image=prod.image_url,
                )
            )

        # Record matching checkout funnel events for analytics
        db.add(
            models.AnalyticsEvent(
                user_id=customer.id,
                order_id=order.id,
                event_type="cart_created",
                event_metadata={"is_demo": True},
                created_at=created_at - timedelta(minutes=8),
            )
        )
        db.add(
            models.AnalyticsEvent(
                user_id=customer.id,
                order_id=order.id,
                event_type="checkout_started",
                event_metadata={"is_demo": True},
                created_at=created_at - timedelta(minutes=3),
            )
        )
        db.add(
            models.AnalyticsEvent(
                user_id=customer.id,
                order_id=order.id,
                event_type="payment_initiated",
                event_metadata={"is_demo": True, "method": payment_method},
                created_at=created_at,
            )
        )
        if payment_status == "paid":
            db.add(
                models.AnalyticsEvent(
                    user_id=customer.id,
                    order_id=order.id,
                    event_type="payment_success",
                    event_metadata={"is_demo": True},
                    created_at=paid_at or created_at,
                )
            )

        created_count += 1

    db.commit()
    invalidate_overview_cache()
    return {"created_orders": created_count, "customers_pool": len(customers)}


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed or remove ShopWave demo orders.")
    parser.add_argument("--count", type=int, default=300, help="Number of demo orders to create")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    parser.add_argument("--replace", action="store_true", help="Delete existing demo orders first")
    parser.add_argument("--delete", action="store_true", help="Delete all demo orders (is_demo=true)")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.delete:
            res = delete_demo_orders(db)
            print(
                f"Removed {res['deleted_orders']} demo orders, "
                f"{res['deleted_items']} items, {res['deleted_events']} funnel events, "
                f"{res['deleted_users']} demo customers."
            )
        else:
            res = seed_demo_orders(db, count=args.count, seed=args.seed, replace=args.replace)
            print(
                f"Seeded {res['created_orders']} demo orders (is_demo=True) across "
                f"{res['customers_pool']} demo customers over the last 120 days."
            )
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
