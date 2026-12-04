"""
test_razorpay_api.py – Step 2 tests for POST /api/payment/create-order and
POST /api/payment/verify (server-side paise calculation, Basic Auth gateway call,
idempotency, HMAC-SHA256 verification, atomic stock reduction, and security).
"""
from decimal import Decimal
import hashlib
import hmac
import pytest

from app import models
from app.routers import razorpay_payment as rzp_router
from tests.conftest import get_token, auth_headers


SHIPPING_ADDRESS = {
    "name": "Aarav Sharma",
    "phone": "+91 9876543210",
    "address": "Flat 402, Green Park Residency",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
}


def _sign(order_id: str, payment_id: str, secret: str) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


@pytest.fixture
def razorpay_env(monkeypatch):
    key_id = "rzp_test_shopwave123"
    key_secret = "razorpay_test_secret_never_expose_in_client"
    monkeypatch.setenv("RAZORPAY_KEY_ID", key_id)
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", key_secret)
    return key_id, key_secret


@pytest.fixture
def priced_product(db_session) -> models.Product:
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


class TestRazorpayCreateOrder:
    def test_create_order_recalculates_paise_keeps_stock_and_cart_intact(
        self, client, user, priced_product, db_session, monkeypatch, razorpay_env
    ):
        key_id, key_secret = razorpay_env
        captured = {}

        class _FakeResp:
            status_code = 200

            def json(self):
                return {"id": "order_RzpTest001", "amount": captured["json"]["amount"], "currency": "INR"}

        def fake_httpx_post(url, auth=None, json=None, timeout=None):
            captured["url"] = url
            captured["auth"] = auth
            captured["json"] = json
            return _FakeResp()

        monkeypatch.setattr(rzp_router.httpx, "post", fake_httpx_post)

        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": priced_product.id, "quantity": 2},
            headers=auth_headers(token),
        )

        # Effective price 1000 * 2 = 2000 (>= 999 free shipping), 8% tax = 160 -> total 2160.00 -> 216000 paise
        resp = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_order_0001"},
            headers=auth_headers(token),
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()

        assert captured["url"] == rzp_router.RAZORPAY_ORDERS_URL
        assert captured["auth"] == (key_id, key_secret)
        assert captured["json"]["amount"] == 216000
        assert captured["json"]["currency"] == "INR"

        assert data["amount"] == 216000
        assert data["currency"] == "INR"
        assert data["key_id"] == key_id
        assert key_secret not in resp.text
        assert data["razorpay_order_id"] == "order_RzpTest001"
        assert Decimal(data["subtotal"]) == Decimal("2000.00")
        assert Decimal(data["shipping"]) == Decimal("0.00")
        assert Decimal(data["tax"]) == Decimal("160.00")
        assert Decimal(data["total"]) == Decimal("2160.00")
        assert data["customer_phone"] == "9876543210"

        order = db_session.query(models.Order).filter(models.Order.id == data["order_id"]).first()
        assert order.status == "awaiting_payment"
        assert order.payment_status == "pending"
        assert order.payment_method == "razorpay"

        # Stock and cart MUST remain untouched until signature verification succeeds
        db_session.refresh(priced_product)
        assert priced_product.stock == 10
        cart_resp = client.get("/api/cart", headers=auth_headers(token))
        assert len(cart_resp.json()) == 1

    def test_create_order_idempotency_key_prevents_duplicate_orders(
        self, client, user, priced_product, monkeypatch, razorpay_env
    ):
        calls = {"count": 0}

        def fake_gateway(key_id, key_secret, amount_paise, receipt, notes):
            calls["count"] += 1
            return {"id": f"order_RzpIdem_{calls['count']}", "amount": amount_paise}

        monkeypatch.setattr(rzp_router, "_create_gateway_order", fake_gateway)

        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": priced_product.id, "quantity": 1},
            headers=auth_headers(token),
        )

        payload = {"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_double_click_99"}
        r1 = client.post("/api/payment/create-order", json=payload, headers=auth_headers(token))
        r2 = client.post("/api/payment/create-order", json=payload, headers=auth_headers(token))
        assert r1.status_code == 201
        assert r2.status_code == 201
        assert calls["count"] == 1
        assert r1.json()["order_id"] == r2.json()["order_id"]
        assert r1.json()["razorpay_order_id"] == r2.json()["razorpay_order_id"]

    def test_create_order_rejects_empty_cart_out_of_stock_and_unconfigured_keys(
        self, client, user, priced_product, db_session, monkeypatch, razorpay_env
    ):
        token = get_token(client, user.email, "Password123!")

        # 1. Empty cart -> 400
        r_empty = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert r_empty.status_code == 400

        # 2. Out of stock -> 409
        client.post(
            "/api/cart",
            json={"product_id": priced_product.id, "quantity": 2},
            headers=auth_headers(token),
        )
        priced_product.stock = 0
        db_session.commit()

        r_oos = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert r_oos.status_code == 409

        # 3. Missing RAZORPAY_KEY_SECRET -> 503
        monkeypatch.delenv("RAZORPAY_KEY_SECRET", raising=False)
        r_unconf = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert r_unconf.status_code == 503


class TestRazorpayVerifyPayment:
    def _create_pending(self, client, user, product, monkeypatch, rzp_order_id="order_RzpVerify01"):
        monkeypatch.setattr(
            rzp_router,
            "_create_gateway_order",
            lambda *args, **kwargs: {"id": rzp_order_id, "amount": kwargs["amount_paise"]},
        )
        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": product.id, "quantity": 2},
            headers=auth_headers(token),
        )
        r = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert r.status_code == 201
        return token, r.json()

    def test_verify_valid_signature_marks_paid_reduces_stock_once_and_clears_cart(
        self, client, user, priced_product, db_session, monkeypatch, razorpay_env
    ):
        _, key_secret = razorpay_env
        token, created = self._create_pending(client, user, priced_product, monkeypatch)

        pay_id = "pay_RzpSuccess01"
        sig = _sign(created["razorpay_order_id"], pay_id, key_secret)
        verify_resp = client.post(
            "/api/payment/verify",
            json={
                "order_id": created["order_id"],
                "razorpay_order_id": created["razorpay_order_id"],
                "razorpay_payment_id": pay_id,
                "razorpay_signature": sig,
            },
            headers=auth_headers(token),
        )
        assert verify_resp.status_code == 200, verify_resp.text
        v = verify_resp.json()
        assert v["verified"] is True
        assert v["payment_status"] == "paid"
        assert v["order_status"] == "confirmed"
        assert v["razorpay_payment_id"] == pay_id

        db_session.refresh(priced_product)
        assert priced_product.stock == 8  # 10 - 2

        assert client.get("/api/cart", headers=auth_headers(token)).json() == []

        order_detail = client.get(f"/api/orders/{created['order_id']}", headers=auth_headers(token))
        assert order_detail.status_code == 200
        assert "razorpay_signature" not in order_detail.json()

    def test_verify_is_idempotent_on_duplicate_submission(
        self, client, user, priced_product, db_session, monkeypatch, razorpay_env
    ):
        _, key_secret = razorpay_env
        token, created = self._create_pending(client, user, priced_product, monkeypatch)

        pay_id = "pay_RzpRepeat01"
        sig = _sign(created["razorpay_order_id"], pay_id, key_secret)
        body = {
            "order_id": created["order_id"],
            "razorpay_order_id": created["razorpay_order_id"],
            "razorpay_payment_id": pay_id,
            "razorpay_signature": sig,
        }

        r1 = client.post("/api/payment/verify", json=body, headers=auth_headers(token))
        r2 = client.post("/api/payment/verify", json=body, headers=auth_headers(token))
        assert r1.status_code == 200
        assert r2.status_code == 200

        db_session.refresh(priced_product)
        assert priced_product.stock == 8  # Decremented ONCE, not twice

    def test_verify_invalid_signature_rejected_leaves_order_unpaid_and_cart_intact(
        self, client, user, priced_product, db_session, monkeypatch, razorpay_env
    ):
        token, created = self._create_pending(client, user, priced_product, monkeypatch)

        resp = client.post(
            "/api/payment/verify",
            json={
                "order_id": created["order_id"],
                "razorpay_order_id": created["razorpay_order_id"],
                "razorpay_payment_id": "pay_Fake01",
                "razorpay_signature": "tampered_invalid_signature",
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 400

        order = db_session.query(models.Order).filter(models.Order.id == created["order_id"]).first()
        assert order.payment_status == "pending"
        assert order.status == "awaiting_payment"

        db_session.refresh(priced_product)
        assert priced_product.stock == 10
        assert len(client.get("/api/cart", headers=auth_headers(token)).json()) == 1

    def test_verify_prevents_cross_order_signature_swap(
        self, client, user, priced_product, monkeypatch, razorpay_env
    ):
        _, key_secret = razorpay_env
        token, order_a = self._create_pending(client, user, priced_product, monkeypatch, "order_RzpSwapA")

        monkeypatch.setattr(
            rzp_router,
            "_create_gateway_order",
            lambda *args, **kwargs: {"id": "order_RzpSwapB", "amount": kwargs["amount_paise"]},
        )
        r_b = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=auth_headers(token),
        )
        assert r_b.status_code == 201
        order_b = r_b.json()

        pay_id = "pay_RzpSwap123"
        sig_a = _sign(order_a["razorpay_order_id"], pay_id, key_secret)
        resp = client.post(
            "/api/payment/verify",
            json={
                "order_id": order_b["order_id"],
                "razorpay_order_id": order_a["razorpay_order_id"],
                "razorpay_payment_id": pay_id,
                "razorpay_signature": sig_a,
            },
            headers=auth_headers(token),
        )
        assert resp.status_code == 400

    def test_verify_prevents_cross_user_access(
        self, client, user, other_user, priced_product, monkeypatch, razorpay_env
    ):
        _, key_secret = razorpay_env
        _, created = self._create_pending(client, user, priced_product, monkeypatch, "order_RzpCrossUser")

        other_token = get_token(client, other_user.email, "Password123!")
        pay_id = "pay_RzpCross1"
        sig = _sign(created["razorpay_order_id"], pay_id, key_secret)
        resp = client.post(
            "/api/payment/verify",
            json={
                "order_id": created["order_id"],
                "razorpay_order_id": created["razorpay_order_id"],
                "razorpay_payment_id": pay_id,
                "razorpay_signature": sig,
            },
            headers=auth_headers(other_token),
        )
        assert resp.status_code == 404
