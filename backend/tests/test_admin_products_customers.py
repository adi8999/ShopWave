"""
test_admin_products_customers.py – Step 5 tests for:
- GET /api/admin/products (units_sold, revenue_generated, search, category, low_stock)
- PATCH /api/admin/products/{id}/stock (inline stock update + AuditLog)
- GET /api/admin/customers & GET /api/admin/customers/{id} (LTV, New/Repeat/VIP/Inactive segments)
"""
from datetime import datetime, timedelta
from decimal import Decimal

from app import models
from app.auth import hash_password
from tests.conftest import auth_headers, get_token


class TestAdminProductsManagement:
    def test_products_metrics_filters_and_stock_adjustment(
        self, client, admin, user, db_session
    ):
        p1 = models.Product(
            name="Studio Speaker",
            price=Decimal("4000.00"),
            category="Electronics",
            stock=3,
            low_stock_threshold=5,
            is_active=True,
        )
        p2 = models.Product(
            name="Linen Shirt",
            price=Decimal("1200.00"),
            category="Fashion",
            stock=25,
            low_stock_threshold=5,
            is_active=True,
        )
        db_session.add_all([p1, p2])
        db_session.flush()

        # Paid order -> counts toward units_sold & revenue_generated
        o_paid = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("8000.00"),
            total_amount=Decimal("8000.00"),
            status="delivered",
            payment_status="paid",
            payment_method="razorpay",
        )
        # Cancelled order -> excluded from units_sold & revenue_generated
        o_cancel = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("1200.00"),
            total_amount=Decimal("1200.00"),
            status="cancelled",
            payment_status="paid",
            payment_method="razorpay",
        )
        db_session.add_all([o_paid, o_cancel])
        db_session.flush()

        db_session.add_all(
            [
                models.OrderItem(
                    order_id=o_paid.id,
                    product_id=p1.id,
                    quantity=2,
                    unit_price=Decimal("4000.00"),
                    product_name=p1.name,
                ),
                models.OrderItem(
                    order_id=o_cancel.id,
                    product_id=p2.id,
                    quantity=1,
                    unit_price=Decimal("1200.00"),
                    product_name=p2.name,
                ),
            ]
        )
        db_session.commit()

        token = get_token(client, admin.email, "AdminPass123!")
        headers = auth_headers(token)

        r_all = client.get("/api/admin/products", headers=headers)
        assert r_all.status_code == 200
        body = r_all.json()
        assert body["total"] == 2
        assert body["categories"] == ["Electronics", "Fashion"]

        by_id = {row["id"]: row for row in body["items"]}
        assert by_id[p1.id]["units_sold"] == 2
        assert Decimal(str(by_id[p1.id]["revenue_generated"])) == Decimal("8000.00")
        assert by_id[p2.id]["units_sold"] == 0
        assert Decimal(str(by_id[p2.id]["revenue_generated"])) == Decimal("0.00")

        # Low-stock filter
        r_low = client.get("/api/admin/products?low_stock=true", headers=headers)
        assert [row["id"] for row in r_low.json()["items"]] == [p1.id]

        # Inline stock adjustment + AuditLog
        r_stock = client.patch(
            f"/api/admin/products/{p1.id}/stock",
            json={"stock": 14},
            headers=headers,
        )
        assert r_stock.status_code == 200
        assert r_stock.json()["stock"] == 14
        audit = (
            db_session.query(models.AuditLog)
            .filter(
                models.AuditLog.action == "update_product_stock",
                models.AuditLog.target_id == str(p1.id),
            )
            .first()
        )
        assert audit is not None
        assert "3 -> 14" in audit.details


class TestAdminCustomersAndSegments:
    def test_customer_segments_ltv_and_detail(self, client, admin, db_session):
        now = datetime.utcnow()

        c_vip = models.User(
            name="VIP Repeat Buyer",
            email="vip@example.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
            created_at=now - timedelta(days=45),
        )
        c_new = models.User(
            name="New Buyer",
            email="new@example.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
            created_at=now - timedelta(days=5),
        )
        c_inactive = models.User(
            name="Inactive Buyer",
            email="inactive@example.com",
            hashed_password=hash_password("Password123!"),
            role="customer",
            created_at=now - timedelta(days=150),
        )
        db_session.add_all([c_vip, c_new, c_inactive])
        db_session.flush()

        db_session.add_all(
            [
                models.Order(
                    user_id=c_vip.id,
                    subtotal_amount=Decimal("10000.00"),
                    total_amount=Decimal("10000.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=now - timedelta(days=40),
                ),
                models.Order(
                    user_id=c_vip.id,
                    subtotal_amount=Decimal("5000.00"),
                    total_amount=Decimal("5000.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=now - timedelta(days=2),
                ),
                models.Order(
                    user_id=c_new.id,
                    subtotal_amount=Decimal("1000.00"),
                    total_amount=Decimal("1000.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="razorpay",
                    created_at=now - timedelta(days=3),
                ),
                models.Order(
                    user_id=c_inactive.id,
                    subtotal_amount=Decimal("500.00"),
                    total_amount=Decimal("500.00"),
                    status="delivered",
                    payment_status="paid",
                    payment_method="cod",
                    created_at=now - timedelta(days=120),
                ),
            ]
        )
        db_session.commit()

        token = get_token(client, admin.email, "AdminPass123!")
        headers = auth_headers(token)

        r_list = client.get("/api/admin/customers", headers=headers)
        assert r_list.status_code == 200
        rows = {row["email"]: row for row in r_list.json()["items"]}

        assert Decimal(str(rows["vip@example.com"]["lifetime_value"])) == Decimal("15000.00")
        assert rows["vip@example.com"]["order_count"] == 2
        assert "VIP" in rows["vip@example.com"]["segments"]
        assert "Repeat" in rows["vip@example.com"]["segments"]
        assert "New" in rows["new@example.com"]["segments"]
        assert "Inactive" in rows["inactive@example.com"]["segments"]

        # Filter by VIP segment
        r_vip = client.get("/api/admin/customers?segment=vip", headers=headers)
        assert [row["email"] for row in r_vip.json()["items"]] == ["vip@example.com"]

        # Customer detail order history
        r_detail = client.get(f"/api/admin/customers/{c_vip.id}", headers=headers)
        assert r_detail.status_code == 200
        assert len(r_detail.json()["orders"]) == 2
