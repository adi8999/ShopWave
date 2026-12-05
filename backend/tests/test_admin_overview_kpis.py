"""
test_admin_overview_kpis.py – Step 2 tests for app/lib/analytics.py and
GET /api/admin/overview (exact SQL KPI figures, previous-period % deltas,
query-parameter validation, 5-minute caching, and immediate cache invalidation
on order/product mutations).
"""
from datetime import datetime, timedelta
from decimal import Decimal

from app import models
from app.auth import hash_password
from tests.conftest import auth_headers, get_token


class TestAdminOverviewKPIsAndCache:
    def test_overview_kpis_match_database_and_previous_period_deltas(
        self, client, admin, user, db_session
    ):
        now = datetime.utcnow().replace(hour=12, minute=0, second=0, microsecond=0)
        cur_start = (now - timedelta(days=6)).date()
        cur_end = now.date()

        # Products: 1 out of stock (0), 1 low stock (3), 1 healthy stock (25)
        p_out = models.Product(
            name="Out of Stock Cable",
            price=Decimal("499.00"),
            category="Electronics",
            stock=0,
            is_active=True,
        )
        p_low = models.Product(
            name="Low Stock Earbuds",
            price=Decimal("2500.00"),
            category="Electronics",
            stock=3,
            is_active=True,
        )
        p_ok = models.Product(
            name="Healthy Stock Watch",
            price=Decimal("5000.00"),
            category="Fashion",
            stock=25,
            is_active=True,
        )
        db_session.add_all([p_out, p_low, p_ok])

        # New customer in current 7d window + 1 customer in previous 7d window
        c_cur = models.User(
            name="Current Week Buyer",
            email="cur.buyer@test.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
            created_at=now - timedelta(days=2),
        )
        c_prev = models.User(
            name="Prev Week Buyer",
            email="prev.buyer@test.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
            created_at=now - timedelta(days=10),
        )
        # Ensure fixture `user` falls before both windows so counts are deterministic
        user.created_at = now - timedelta(days=60)
        admin.created_at = now - timedelta(days=90)
        db_session.add_all([c_cur, c_prev])
        db_session.flush()

        # Previous 7d window (days -13..-7): 1 paid delivered order of ₹2,000
        o_prev = models.Order(
            user_id=c_prev.id,
            subtotal_amount=Decimal("2000.00"),
            total_amount=Decimal("2000.00"),
            status="delivered",
            payment_status="paid",
            payment_method="razorpay",
            created_at=now - timedelta(days=9),
        )

        # Current 7d window (days -6..0):
        #  1) Paid processing (confirmed) order: ₹3,000
        #  2) Paid delivered order: ₹1,000  -> Paid revenue = ₹4,000 (+100% vs ₹2,000), AOV = ₹2,000 (0% vs ₹2,000)
        #  3) Pending COD processing (confirmed) order: ₹1,500
        #  4) Cancelled order: ₹800
        #  5) Refunded order: ₹1,200 (payment_status='refunded', status='refunded')
        o_cur_paid_proc = models.Order(
            user_id=c_cur.id,
            subtotal_amount=Decimal("3000.00"),
            total_amount=Decimal("3000.00"),
            status="processing",
            payment_status="paid",
            payment_method="razorpay",
            created_at=now - timedelta(days=1),
        )
        o_cur_paid_deliv = models.Order(
            user_id=c_cur.id,
            subtotal_amount=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
            status="delivered",
            payment_status="paid",
            payment_method="razorpay",
            created_at=now - timedelta(days=2),
        )
        o_cur_cod_pending = models.Order(
            user_id=c_cur.id,
            subtotal_amount=Decimal("1451.00"),
            cod_fee=Decimal("49.00"),
            total_amount=Decimal("1500.00"),
            status="processing",
            payment_status="pending",
            payment_method="cod",
            created_at=now - timedelta(days=1),
        )
        o_cur_cancelled = models.Order(
            user_id=c_cur.id,
            subtotal_amount=Decimal("800.00"),
            total_amount=Decimal("800.00"),
            status="cancelled",
            payment_status="failed",
            payment_method="razorpay",
            created_at=now - timedelta(days=3),
        )
        o_cur_refunded = models.Order(
            user_id=c_cur.id,
            subtotal_amount=Decimal("1200.00"),
            total_amount=Decimal("1200.00"),
            status="refunded",
            payment_status="refunded",
            payment_method="razorpay",
            created_at=now - timedelta(days=4),
        )
        db_session.add_all([
            o_prev,
            o_cur_paid_proc,
            o_cur_paid_deliv,
            o_cur_cod_pending,
            o_cur_cancelled,
            o_cur_refunded,
        ])
        db_session.commit()

        token = get_token(client, admin.email, "AdminPass123!")
        resp = client.get(
            "/api/admin/overview",
            params={
                "preset": "custom",
                "start_date": cur_start.isoformat(),
                "end_date": cur_end.isoformat(),
                "low_stock_threshold": 5,
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 200, resp.text
        assert resp.headers.get("cache-control") == "private, max-age=300"

        body = resp.json()
        assert body["cached"] is False
        kpis = body["kpis"]

        assert Decimal(kpis["total_revenue"]["value"]) == Decimal("4000.00")
        assert Decimal(kpis["total_revenue"]["previous"]) == Decimal("2000.00")
        assert kpis["total_revenue"]["change_pct"] == 100.0

        assert kpis["total_orders"]["value"] == 5
        assert kpis["total_orders"]["previous"] == 1
        assert kpis["total_orders"]["change_pct"] == 400.0

        assert Decimal(kpis["average_order_value"]["value"]) == Decimal("2000.00")
        assert Decimal(kpis["average_order_value"]["previous"]) == Decimal("2000.00")
        assert kpis["average_order_value"]["change_pct"] == 0.0

        assert kpis["new_customers"]["value"] == 1
        assert kpis["new_customers"]["previous"] == 1

        # 2 paid orders out of 5 total orders = 40.0%
        assert kpis["paid_conversion_rate"]["value"] == 40.0
        assert kpis["paid_conversion_rate"]["paid_orders"] == 2
        assert kpis["paid_conversion_rate"]["total_orders"] == 5

        # 2 processing ('confirmed') orders needing action
        assert kpis["pending_orders"]["value"] == 2
        assert kpis["pending_orders"]["confirmed_count"] == 2
        assert kpis["pending_orders"]["placed_count"] == 0

        # Low stock (< 5): p_out (0) + p_low (3) = 2
        assert kpis["low_stock_products"]["value"] == 2
        assert kpis["low_stock_products"]["out_of_stock_count"] == 1
        assert len(body["low_stock_items"]) == 2
        assert body["low_stock_items"][0]["stock"] == 0

        # Cancelled & refunded: 1 cancelled (800) + 1 refunded (1200) = 2 orders, ₹2000.00
        assert kpis["cancelled_refunded"]["count"] == 2
        assert kpis["cancelled_refunded"]["cancelled_count"] == 1
        assert kpis["cancelled_refunded"]["refunded_count"] == 1
        assert Decimal(kpis["cancelled_refunded"]["value"]) == Decimal("2000.00")

        # Second identical request hits 5-minute cache
        resp_cached = client.get(
            "/api/admin/overview",
            params={
                "preset": "custom",
                "start_date": cur_start.isoformat(),
                "end_date": cur_end.isoformat(),
                "low_stock_threshold": 5,
            },
            headers=auth_headers(token),
        )
        assert resp_cached.status_code == 200
        assert resp_cached.json()["cached"] is True

        # Order status mutation (`processing -> shipped`) immediately busts cache
        mut = client.patch(
            f"/api/admin/orders/{o_cur_paid_proc.id}/status",
            params={"status": "shipped"},
            headers=auth_headers(token),
        )
        assert mut.status_code == 200

        resp_after_mut = client.get(
            "/api/admin/overview",
            params={
                "preset": "custom",
                "start_date": cur_start.isoformat(),
                "end_date": cur_end.isoformat(),
                "low_stock_threshold": 5,
            },
            headers=auth_headers(token),
        )
        assert resp_after_mut.status_code == 200
        assert resp_after_mut.json()["cached"] is False
        assert resp_after_mut.json()["kpis"]["pending_orders"]["value"] == 1

    def test_overview_query_validation_and_rbac(self, client, admin, user):
        # Logged out -> 401
        assert client.get("/api/admin/overview").status_code == 401

        # Customer -> 403
        cust_tok = get_token(client, user.email, "Password123!")
        assert client.get("/api/admin/overview", headers=auth_headers(cust_tok)).status_code == 403

        admin_tok = get_token(client, admin.email, "AdminPass123!")
        # Invalid preset -> 400
        r_bad_preset = client.get(
            "/api/admin/overview",
            params={"preset": "10years"},
            headers=auth_headers(admin_tok),
        )
        assert r_bad_preset.status_code == 400

        # Inverted dates -> 400
        r_bad_dates = client.get(
            "/api/admin/overview",
            params={"preset": "custom", "start_date": "2026-12-10", "end_date": "2026-12-01"},
            headers=auth_headers(admin_tok),
        )
        assert r_bad_dates.status_code == 400

        # Invalid threshold -> 400
        r_bad_thresh = client.get(
            "/api/admin/overview",
            params={"low_stock_threshold": 0},
            headers=auth_headers(admin_tok),
        )
        assert r_bad_thresh.status_code == 400

    def test_overview_charts_datasets_granularity_and_cod_share(
        self, client, admin, user, db_session
    ):
        now = datetime.utcnow().replace(hour=14, minute=30, second=0, microsecond=0)
        p_elec = models.Product(
            name="Studio ANC Headset",
            price=Decimal("2000.00"),
            category="Electronics",
            stock=20,
            is_active=True,
        )
        p_fash = models.Product(
            name="Linen Overshirt",
            price=Decimal("1000.00"),
            category="Fashion",
            stock=15,
            is_active=True,
        )
        db_session.add_all([p_elec, p_fash])
        db_session.flush()

        # 2 Razorpay paid orders (Mumbai, Bengaluru) + 1 COD order (Delhi) -> COD share = 33.3%
        o1 = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("4000.00"),
            total_amount=Decimal("4000.00"),
            status="delivered",
            payment_status="paid",
            payment_method="razorpay",
            shipping_city="Mumbai",
            shipping_state="Maharashtra",
            created_at=now - timedelta(days=1),
        )
        o2 = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
            status="processing",
            payment_status="paid",
            payment_method="razorpay",
            shipping_city="Bengaluru",
            shipping_state="Karnataka",
            created_at=now - timedelta(days=2),
        )
        o3 = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("1000.00"),
            cod_fee=Decimal("49.00"),
            total_amount=Decimal("1049.00"),
            status="processing",
            payment_status="pending",
            payment_method="cod",
            shipping_city="Delhi",
            shipping_state="Delhi",
            created_at=now - timedelta(days=1),
        )
        db_session.add_all([o1, o2, o3])
        db_session.flush()

        db_session.add_all([
            models.OrderItem(
                order_id=o1.id,
                product_id=p_elec.id,
                quantity=2,
                unit_price=Decimal("2000.00"),
                product_name=p_elec.name,
            ),
            models.OrderItem(
                order_id=o2.id,
                product_id=p_fash.id,
                quantity=1,
                unit_price=Decimal("1000.00"),
                product_name=p_fash.name,
            ),
            models.OrderItem(
                order_id=o3.id,
                product_id=p_fash.id,
                quantity=1,
                unit_price=Decimal("1000.00"),
                product_name=p_fash.name,
            ),
        ])
        db_session.commit()

        token = get_token(client, admin.email, "AdminPass123!")

        # 30d -> grouped by day
        r_30d = client.get(
            "/api/admin/overview",
            params={"preset": "30d"},
            headers=auth_headers(token),
        )
        assert r_30d.status_code == 200
        charts = r_30d.json()["charts"]
        assert charts["granularity"] == "day"
        assert len(charts["revenue_series"]) == 30
        assert charts["payment_split"]["cod_share_pct"] == 33.3
        assert charts["revenue_by_category"][0]["category"] == "Electronics"
        assert charts["revenue_by_category"][0]["revenue"] == 4000.0
        assert charts["top_products"][0]["name"] == "Studio ANC Headset"
        assert charts["top_products"][0]["units_sold"] == 2
        assert len(charts["sales_by_hour"]) == 24
        assert charts["sales_by_hour"][14]["orders"] == 3
        assert len(charts["sales_by_day"]) == 7
        assert charts["revenue_by_location"][0]["city"] == "Mumbai"
        assert charts["revenue_by_location"][0]["revenue"] == 4000.0

        # 90d -> grouped by week
        r_90d = client.get(
            "/api/admin/overview",
            params={"preset": "90d"},
            headers=auth_headers(token),
        )
        assert r_90d.status_code == 200
        assert r_90d.json()["charts"]["granularity"] == "week"

