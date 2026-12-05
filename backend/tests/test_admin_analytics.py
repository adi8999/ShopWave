"""
test_admin_analytics.py – Step 6 tests for GET /api/admin/analytics:
- Cohort retention (months 1, 2, 3)
- 4-stage checkout funnel (analytics_events + orders)
- Average delivery time & cancellation rate
"""
from datetime import datetime, timedelta
from decimal import Decimal

from app import models
from app.auth import hash_password
from tests.conftest import auth_headers, get_token


def _month_anchor(months_ago: int) -> datetime:
    now = datetime.utcnow().replace(day=15, hour=12, minute=0, second=0, microsecond=0)
    total = now.year * 12 + (now.month - 1) - months_ago
    return now.replace(year=total // 12, month=(total % 12) + 1)


class TestAdminAnalytics:
    def test_requires_admin(self, client, user):
        assert client.get("/api/admin/analytics").status_code == 401
        token = get_token(client, user.email, "Password123!")
        assert (
            client.get("/api/admin/analytics", headers=auth_headers(token)).status_code
            == 403
        )

    def test_cohort_retention_funnel_and_delivery_metrics(
        self, client, admin, db_session
    ):
        m3_ago = _month_anchor(3)
        m2_ago = _month_anchor(2)
        m1_ago = _month_anchor(1)
        now = datetime.utcnow()

        u1 = models.User(
            name="Cohort Buyer 1",
            email="cohort1@example.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
        )
        u2 = models.User(
            name="Cohort Buyer 2",
            email="cohort2@example.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
        )
        db_session.add_all([u1, u2])
        db_session.flush()

        # Both u1 & u2 first order 3 months ago; u1 orders again in +1 and +2
        db_session.add_all(
            [
                models.Order(
                    user_id=u1.id,
                    subtotal_amount=Decimal("1000.00"),
                    total_amount=Decimal("1000.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=m3_ago,
                    updated_at=m3_ago + timedelta(days=2),
                ),
                models.Order(
                    user_id=u2.id,
                    subtotal_amount=Decimal("1000.00"),
                    total_amount=Decimal("1000.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=m3_ago,
                    updated_at=m3_ago + timedelta(days=3),
                ),
                models.Order(
                    user_id=u1.id,
                    subtotal_amount=Decimal("1200.00"),
                    total_amount=Decimal("1200.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=m2_ago,
                    updated_at=m2_ago + timedelta(days=2),
                ),
                models.Order(
                    user_id=u1.id,
                    subtotal_amount=Decimal("1500.00"),
                    total_amount=Decimal("1500.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=m1_ago,
                    updated_at=m1_ago + timedelta(days=2),
                ),
            ]
        )

        # Recent 30d orders: 1 delivered in 48 hours, 1 cancelled
        o_deliv = models.Order(
            user_id=u1.id,
            subtotal_amount=Decimal("2000.00"),
            total_amount=Decimal("2000.00"),
            status="delivered",
            payment_status="paid",
            payment_method="razorpay",
            razorpay_order_id="order_funnel_1",
            created_at=now - timedelta(days=4),
            updated_at=now - timedelta(days=2),  # 48 hours = 2.0 days
        )
        o_cancel = models.Order(
            user_id=u2.id,
            subtotal_amount=Decimal("500.00"),
            total_amount=Decimal("500.00"),
            status="cancelled",
            payment_status="pending",
            payment_method="cod",
            created_at=now - timedelta(days=1),
            updated_at=now - timedelta(days=1),
        )
        db_session.add_all([o_deliv, o_cancel])
        db_session.flush()

        # Funnel events in current 30d window
        for idx in range(5):
            db_session.add(
                models.AnalyticsEvent(
                    user_id=u1.id,
                    event_type="cart_created",
                    created_at=now - timedelta(days=2, hours=idx),
                )
            )
        for idx in range(3):
            db_session.add(
                models.AnalyticsEvent(
                    user_id=u1.id,
                    event_type="checkout_started",
                    created_at=now - timedelta(days=2, hours=idx),
                )
            )
        db_session.commit()

        token = get_token(client, admin.email, "AdminPass123!")
        resp = client.get("/api/admin/analytics?preset=7d", headers=auth_headers(token))
        assert resp.status_code == 200
        body = resp.json()

        # Cohort retention check for m3_ago
        cohort_key = f"{m3_ago.year:04d}-{m3_ago.month:02d}"
        cohort = next(c for c in body["cohort_retention"] if c["cohort_month"] == cohort_key)
        assert cohort["cohort_size"] == 2
        assert cohort["month_1_pct"] == 50.0
        assert cohort["month_2_pct"] == 50.0

        # Funnel check
        funnel = {s["stage"]: s["count"] for s in body["funnel"]}
        assert funnel["cart_created"] >= 5
        assert funnel["checkout_started"] >= 3
        assert funnel["payment_initiated"] >= 2
        assert funnel["payment_success"] >= 1

        # Delivery & cancellation check (within 30d window)
        dm = body["delivery_metrics"]
        assert dm["delivered_count"] == 1
        assert dm["avg_delivery_days"] == 2.0
        assert dm["cancelled_count"] == 1
        assert dm["cancellation_rate_pct"] == 50.0
