"""
test_cod_api.py – Step 4 tests for POST /api/orders/cod (server-side totals
+ configurable COD fee, COD order value limit, COD_ENABLED toggle,
idempotency on double-click, atomic stock reduction, and cart clearing).
"""
from decimal import Decimal
import pytest

from app import models, payment_config as pay_cfg
from tests.conftest import get_token, auth_headers


SHIPPING_ADDRESS = {
    "name": "Aarav Sharma",
    "phone": "+91 9876543210",
    "address": "Flat 402, Green Park Residency",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
}


@pytest.fixture
def cod_product(db_session) -> models.Product:
    p = models.Product(
        name="ANC Wireless Headphones",
        slug="anc-wireless-headphones",
        price=Decimal("1200.00"),
        discount_price=Decimal("1000.00"),
        category="Electronics",
        image_url="https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp",
        stock=10,
    )
    db_session.add(p)
    db_session.commit()
    db_session.refresh(p)
    return p


class TestCodOrderEndpoint:
    def test_create_cod_order_success_recalculates_totals_and_reduces_stock_once(
        self, client, user, cod_product, db_session
    ):
        token = get_token(client, user.email, "Password123!")
        cart_resp = client.post(
            "/api/cart",
            json={"product_id": cod_product.id, "quantity": 2},
            headers=auth_headers(token),
        )
        assert cart_resp.status_code == 201

        resp = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_order_001",
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()

        # Effective price 1000 * 2 = 2000 (>= 999 free shipping), 8% tax = 160, COD fee = 49 -> total 2209
        assert data["id"] == data["order_id"]
        assert Decimal(data["subtotal_amount"]) == Decimal("2000.00")
        assert Decimal(data["shipping_amount"]) == Decimal("0.00")
        assert Decimal(data["tax_amount"]) == Decimal("160.00")
        assert Decimal(data["cod_fee"]) == Decimal("49.00")
        assert Decimal(data["total_amount"]) == Decimal("2209.00")
        assert data["payment_method"] == "cod"
        assert data["payment_status"] == "pending"
        assert data["status"] == "processing"
        assert data["order_status"] == "confirmed"
        assert data["shipping_phone"] == "9876543210"
        assert data["shipping_zip"] == "400001"
        assert len(data["items"]) == 1
        assert data["items"][0]["quantity"] == 2
        assert data["items"][0]["product_name"] == "ANC Wireless Headphones"

        # Stock reduced once and cart cleared
        db_session.refresh(cod_product)
        assert cod_product.stock == 8
        remaining_cart = (
            db_session.query(models.CartItem)
            .filter(models.CartItem.user_id == user.id)
            .count()
        )
        assert remaining_cart == 0

    def test_custom_cod_fee_zero_from_config(
        self, client, user, cod_product, db_session, monkeypatch
    ):
        monkeypatch.setattr(pay_cfg, "COD_FEE", Decimal("0.00"))
        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": cod_product.id, "quantity": 1},
            headers=auth_headers(token),
        )

        resp = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_free_fee_001",
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 201
        data = resp.json()
        # 1000 (>=999 free shipping) + 80 tax + 0 cod fee = 1080
        assert Decimal(data["cod_fee"]) == Decimal("0.00")
        assert Decimal(data["total_amount"]) == Decimal("1080.00")

    def test_rejects_above_cod_max_order_value_keeping_stock_and_cart_intact(
        self, client, user, cod_product, db_session, monkeypatch
    ):
        monkeypatch.setattr(pay_cfg, "COD_MAX_ORDER_VALUE", Decimal("1500.00"))
        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": cod_product.id, "quantity": 2},
            headers=auth_headers(token),
        )

        resp = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_limit_exceeded",
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 400
        assert "1,500" in resp.json()["detail"]

        db_session.refresh(cod_product)
        assert cod_product.stock == 10
        assert (
            db_session.query(models.CartItem)
            .filter(models.CartItem.user_id == user.id)
            .count()
            == 1
        )

    def test_rejects_when_cod_disabled(
        self, client, user, cod_product, db_session, monkeypatch
    ):
        monkeypatch.setattr(pay_cfg, "COD_ENABLED", False)
        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": cod_product.id, "quantity": 1},
            headers=auth_headers(token),
        )

        resp = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_disabled_001",
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 400
        assert "disabled" in resp.json()["detail"].lower()
        db_session.refresh(cod_product)
        assert cod_product.stock == 10

    def test_idempotency_key_prevents_duplicate_order_and_double_stock_deduction(
        self, client, user, other_user, cod_product, db_session
    ):
        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": cod_product.id, "quantity": 3},
            headers=auth_headers(token),
        )

        r1 = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_double_click",
            },
            headers=auth_headers(token),
        )
        assert r1.status_code == 201
        order_id = r1.json()["id"]

        # Duplicate click even after cart was cleared returns the same order cleanly
        r2 = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_double_click",
            },
            headers=auth_headers(token),
        )
        assert r2.status_code == 201
        assert r2.json()["id"] == order_id

        db_session.refresh(cod_product)
        assert cod_product.stock == 7
        assert (
            db_session.query(models.Order)
            .filter(models.Order.user_id == user.id)
            .count()
            == 1
        )

        # Another user cannot reuse the same idempotency_key
        other_token = get_token(client, other_user.email, "Password123!")
        r3 = client.post(
            "/api/orders/cod",
            json={
                "shipping_address": SHIPPING_ADDRESS,
                "idempotency_key": "idem_cod_double_click",
            },
            headers=auth_headers(other_token),
        )
        assert r3.status_code == 409

    def test_insufficient_stock_empty_cart_validation_and_auth(
        self, client, user, cod_product, db_session
    ):
        # Unauthenticated
        unauth = client.post(
            "/api/orders/cod",
            json={"shipping_address": SHIPPING_ADDRESS},
        )
        assert unauth.status_code == 401

        token = get_token(client, user.email, "Password123!")

        # Empty cart
        empty_resp = client.post(
            "/api/orders/cod",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert empty_resp.status_code == 400

        # Invalid phone / pincode
        bad_addr = {**SHIPPING_ADDRESS, "phone": "12345", "pincode": "000123"}
        invalid_resp = client.post(
            "/api/orders/cod",
            json={"shipping_address": bad_addr},
            headers=auth_headers(token),
        )
        assert invalid_resp.status_code == 422

        # Add qty=1 then exhaust stock concurrently before /orders/cod
        client.post(
            "/api/cart",
            json={"product_id": cod_product.id, "quantity": 2},
            headers=auth_headers(token),
        )
        cod_product.stock = 1
        db_session.commit()

        stock_resp = client.post(
            "/api/orders/cod",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert stock_resp.status_code == 409
        assert "Insufficient stock" in stock_resp.json()["detail"]
        db_session.refresh(cod_product)
        assert cod_product.stock == 1
