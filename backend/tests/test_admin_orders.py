"""
test_admin_orders.py – Step 4 tests for Admin Orders Management:
- GET /api/admin/orders (RBAC, filters, search by ID/email/phone, sorting, pagination)
- GET /api/admin/orders/{id} (items, shipping address, Razorpay IDs, activity_log)
- PATCH /api/admin/orders/{id}/status (allowed transitions, 409 on invalid transition,
  stock restore on cancel, COD paid on delivery, AuditLog entry)
- POST /api/admin/orders/{id}/refund (mocked Razorpay refund API -> payment_status='refunded',
  stock restore, AuditLog entry, rejects COD/unpaid/double-refund)
"""
from datetime import datetime, timedelta
from decimal import Decimal
from unittest.mock import MagicMock, patch

from app import models
from tests.conftest import auth_headers, get_token


def _seed_orders(db_session, user):
    now = datetime.utcnow()
    p1 = models.Product(
        name="Wireless Headphones",
        price=Decimal("2000.00"),
        category="Electronics",
        stock=10,
        is_active=True,
    )
    p2 = models.Product(
        name="Cotton Jacket",
        price=Decimal("1500.00"),
        category="Fashion",
        stock=8,
        is_active=True,
    )
    db_session.add_all([p1, p2])
    db_session.flush()

    o1 = models.Order(
        user_id=user.id,
        total_amount=Decimal("2000.00"),
        subtotal_amount=Decimal("2000.00"),
        status="paid",
        payment_status="paid",
        payment_method="razorpay",
        razorpay_order_id="order_rzp_001",
        razorpay_payment_id="pay_rzp_001",
        customer_email="ananya@example.com",
        shipping_name="Ananya Sharma",
        shipping_phone="9876543210",
        shipping_address="12 MG Road",
        shipping_city="Bengaluru",
        shipping_state="Karnataka",
        shipping_zip="560001",
        created_at=now - timedelta(days=1),
    )
    o2 = models.Order(
        user_id=user.id,
        total_amount=Decimal("3000.00"),
        subtotal_amount=Decimal("3000.00"),
        status="shipped",
        payment_status="pending",
        payment_method="cod",
        customer_email="rohan@example.com",
        shipping_name="Rohan Verma",
        shipping_phone="9123456780",
        shipping_address="45 Park Street",
        shipping_city="Kolkata",
        shipping_state="West Bengal",
        shipping_zip="700016",
        created_at=now - timedelta(days=3),
    )
    o3 = models.Order(
        user_id=user.id,
        total_amount=Decimal("1500.00"),
        subtotal_amount=Decimal("1500.00"),
        status="processing",
        payment_status="paid",
        payment_method="razorpay",
        razorpay_order_id="order_rzp_003",
        razorpay_payment_id="pay_rzp_003",
        customer_email="meera@example.com",
        shipping_name="Meera Iyer",
        shipping_phone="9988776655",
        shipping_address="88 Anna Salai",
        shipping_city="Chennai",
        shipping_state="Tamil Nadu",
        shipping_zip="600002",
        created_at=now - timedelta(days=10),
    )
    db_session.add_all([o1, o2, o3])
    db_session.flush()

    db_session.add_all(
        [
            models.OrderItem(
                order_id=o1.id,
                product_id=p1.id,
                quantity=1,
                unit_price=Decimal("2000.00"),
                product_name=p1.name,
            ),
            models.OrderItem(
                order_id=o2.id,
                product_id=p2.id,
                quantity=2,
                unit_price=Decimal("1500.00"),
                product_name=p2.name,
            ),
            models.OrderItem(
                order_id=o3.id,
                product_id=p2.id,
                quantity=1,
                unit_price=Decimal("1500.00"),
                product_name=p2.name,
            ),
        ]
    )
    db_session.commit()
    return p1, p2, o1, o2, o3


class TestAdminOrdersListAndRBAC:
    def test_requires_admin(self, client, user):
        assert client.get("/api/admin/orders").status_code == 401
        token = get_token(client, user.email, "Password123!")
        assert (
            client.get("/api/admin/orders", headers=auth_headers(token)).status_code
            == 403
        )

    def test_filters_search_sort_and_pagination(self, client, admin, user, db_session):
        _, _, o1, o2, o3 = _seed_orders(db_session, user)
        token = get_token(client, admin.email, "AdminPass123!")
        headers = auth_headers(token)

        # Pagination: limit=2, page=1 & page=2
        r_page1 = client.get(
            "/api/admin/orders?preset=all&limit=2&page=1", headers=headers
        )
        assert r_page1.status_code == 200
        d1 = r_page1.json()
        assert d1["total"] == 3
        assert d1["pages"] == 2
        assert len(d1["items"]) == 2
        assert d1["items"][0]["id"] == o1.id  # newest first

        r_page2 = client.get(
            "/api/admin/orders?preset=all&limit=2&page=2", headers=headers
        )
        assert r_page2.status_code == 200
        assert len(r_page2.json()["items"]) == 1
        assert r_page2.json()["items"][0]["id"] == o3.id

        # Search by order ID (#ID)
        r_id = client.get(
            f"/api/admin/orders?preset=all&search=%23{o2.id}", headers=headers
        )
        assert r_id.status_code == 200
        assert [row["id"] for row in r_id.json()["items"]] == [o2.id]

        # Search by email and phone
        r_email = client.get(
            "/api/admin/orders?preset=all&search=meera@example.com", headers=headers
        )
        assert [row["id"] for row in r_email.json()["items"]] == [o3.id]

        r_phone = client.get(
            "/api/admin/orders?preset=all&search=9123456780", headers=headers
        )
        assert [row["id"] for row in r_phone.json()["items"]] == [o2.id]

        # Filter by payment_method & status
        r_cod = client.get(
            "/api/admin/orders?preset=all&payment_method=cod&status=shipped",
            headers=headers,
        )
        assert [row["id"] for row in r_cod.json()["items"]] == [o2.id]

        # Sort by total desc
        r_sort = client.get(
            "/api/admin/orders?preset=all&sort_by=total&sort_dir=desc",
            headers=headers,
        )
        totals = [Decimal(str(row["total_amount"])) for row in r_sort.json()["items"]]
        assert totals == [Decimal("3000.00"), Decimal("2000.00"), Decimal("1500.00")]


class TestAdminOrderDetailAndStatusTransitions:
    def test_status_transitions_audit_log_and_stock_restore(
        self, client, admin, user, db_session
    ):
        p1, p2, o1, o2, _ = _seed_orders(db_session, user)
        token = get_token(client, admin.email, "AdminPass123!")
        headers = auth_headers(token)

        # Cannot cancel after shipped (o2 is shipped)
        r_invalid = client.patch(
            f"/api/admin/orders/{o2.id}/status",
            json={"status": "cancelled"},
            headers=headers,
        )
        assert r_invalid.status_code == 409

        # COD shipped -> delivered marks payment_status='paid' and logs AuditLog
        r_deliver = client.patch(
            f"/api/admin/orders/{o2.id}/status",
            json={"status": "delivered"},
            headers=headers,
        )
        assert r_deliver.status_code == 200
        assert r_deliver.json()["order_status"] == "delivered"
        assert r_deliver.json()["payment_status"] == "paid"

        # Cancel placed order o1 -> restores p1 stock from 10 to 11
        r_cancel = client.patch(
            f"/api/admin/orders/{o1.id}/status",
            json={"status": "cancelled"},
            headers=headers,
        )
        assert r_cancel.status_code == 200
        assert r_cancel.json()["order_status"] == "cancelled"
        db_session.refresh(p1)
        assert p1.stock == 11

        # Detail endpoint includes activity_log with admin_id and details
        r_detail = client.get(f"/api/admin/orders/{o1.id}", headers=headers)
        assert r_detail.status_code == 200
        detail = r_detail.json()
        assert detail["razorpay_payment_id"] == "pay_rzp_001"
        assert len(detail["items"]) == 1
        assert len(detail["activity_log"]) == 1
        assert detail["activity_log"][0]["admin_id"] == admin.id
        assert "cancelled" in detail["activity_log"][0]["details"]


class TestAdminOrderRefund:
    def test_razorpay_refund_flow_and_guards(
        self, client, admin, user, db_session, monkeypatch
    ):
        _, p2, _, o2, o3 = _seed_orders(db_session, user)
        token = get_token(client, admin.email, "AdminPass123!")
        headers = auth_headers(token)

        monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_key")
        monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_test_secret")

        # COD order cannot be refunded via Razorpay
        r_cod = client.post(
            f"/api/admin/orders/{o2.id}/refund",
            json={"reason": "Customer requested"},
            headers=headers,
        )
        assert r_cod.status_code == 400

        # Mock httpx.post for Razorpay refund API
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.content = b'{"id": "rfnd_test_123", "status": "processed"}'
        mock_response.json.return_value = {"id": "rfnd_test_123", "status": "processed"}

        with patch("app.routers.admin.httpx.post", return_value=mock_response):
            r_refund = client.post(
                f"/api/admin/orders/{o3.id}/refund",
                json={"reason": "Damaged item"},
                headers=headers,
            )

        assert r_refund.status_code == 200
        data = r_refund.json()
        assert data["payment_status"] == "refunded"
        assert data["status"] == "refunded"
        assert data["can_refund"] is False
        assert any(log["action"] == "refund_order" for log in data["activity_log"])

        # Stock restored for p2 (8 -> 9)
        db_session.refresh(p2)
        assert p2.stock == 9

        # Double refund rejected
        r_double = client.post(
            f"/api/admin/orders/{o3.id}/refund",
            json={},
            headers=headers,
        )
        assert r_double.status_code == 409
