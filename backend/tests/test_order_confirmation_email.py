"""
test_order_confirmation_email.py – Step 6 tests for order confirmation emails
(Resend HTTPS provider, plain-text + HTML templates, single-send guarantee across
verify + webhook and COD idempotent retries, and non-blocking failure resilience).
"""
from decimal import Decimal
import hashlib
import hmac
import json
import pytest

from app import email_service, models
from app.email_service import get_memory_provider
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


def _sign_checkout(order_id: str, payment_id: str, secret: str) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def _sign_body(raw_body: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()


@pytest.fixture
def sample_product(db_session) -> models.Product:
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


class TestOrderConfirmationEmail:
    def test_razorpay_verify_sends_confirmation_once_and_webhook_does_not_duplicate(
        self, client, user, sample_product, monkeypatch
    ):
        monkeypatch.setenv("EMAIL_PROVIDER", "memory")
        monkeypatch.setenv("FRONTEND_URL", "https://shop-wave-rouge.vercel.app")
        monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_123")
        monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_secret_123")
        monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "rzp_wh_secret_123")

        outbox = get_memory_provider()
        outbox.clear()

        class _FakeOrderResp:
            status_code = 200

            def json(self):
                return {"id": "order_RzpEmail001", "amount": 216000, "currency": "INR"}

        monkeypatch.setattr(rzp_router.httpx, "post", lambda *a, **kw: _FakeOrderResp())

        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": sample_product.id, "quantity": 2},
            headers=auth_headers(token),
        )
        create_resp = client.post(
            "/api/payment/create-order",
            json={"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_email_rzp_001"},
            headers=auth_headers(token),
        )
        assert create_resp.status_code == 201
        # Pending unpaid order must NOT send confirmation email yet
        assert len(outbox.outbox) == 0

        order_id = create_resp.json()["order_id"]
        sig = _sign_checkout("order_RzpEmail001", "pay_RzpEmail001", "rzp_secret_123")
        verify_resp = client.post(
            "/api/payment/verify",
            json={
                "order_id": order_id,
                "razorpay_order_id": "order_RzpEmail001",
                "razorpay_payment_id": "pay_RzpEmail001",
                "razorpay_signature": sig,
            },
            headers=auth_headers(token),
        )
        assert verify_resp.status_code == 200
        assert len(outbox.outbox) == 1

        mail = outbox.outbox[0]
        assert mail["to"] == user.email
        assert f"Order #{order_id} Confirmed" in mail["subject"]
        assert "ANC Wireless Headphones" in mail["body_text"]
        assert "₹2,160.00" in mail["body_text"]
        assert "Online (Razorpay)" in mail["body_text"]
        assert f"https://shop-wave-rouge.vercel.app/orders/{order_id}" in mail["body_text"]
        assert mail["body_html"] is not None
        assert "ANC Wireless Headphones" in mail["body_html"]

        # Subsequent webhook delivery for the already-paid order must NOT send a 2nd email
        wh_body = json.dumps(
            {
                "entity": "event",
                "event": "payment.captured",
                "payload": {
                    "payment": {
                        "entity": {
                            "id": "pay_RzpEmail001",
                            "amount": 216000,
                            "currency": "INR",
                            "order_id": "order_RzpEmail001",
                            "notes": {"order_id": str(order_id)},
                        }
                    }
                },
            }
        ).encode("utf-8")
        wh_resp = client.post(
            "/api/payment/webhook",
            content=wh_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(wh_body, "rzp_wh_secret_123"),
                "X-Razorpay-Event-Id": "evt_email_no_dup_001",
            },
        )
        assert wh_resp.status_code == 200
        assert len(outbox.outbox) == 1

    def test_cod_sends_confirmation_once_and_resend_provider_is_non_blocking_on_failure(
        self, client, user, other_user, sample_product, monkeypatch
    ):
        monkeypatch.setenv("EMAIL_PROVIDER", "resend")
        monkeypatch.setenv("RESEND_API_KEY", "re_test_key_123456")
        monkeypatch.setenv("EMAIL_FROM", "ShopWave <orders@shopwave.test>")

        sent_calls = []

        class _FakeResendResp:
            status_code = 200

            def json(self):
                return {"id": "re_msg_001"}

        def fake_resend_post(url, headers=None, json=None, timeout=None):
            sent_calls.append({"url": url, "headers": headers, "json": json})
            return _FakeResendResp()

        monkeypatch.setattr(email_service.httpx, "post", fake_resend_post)

        token = get_token(client, user.email, "Password123!")
        client.post(
            "/api/cart",
            json={"product_id": sample_product.id, "quantity": 1},
            headers=auth_headers(token),
        )
        r1 = client.post(
            "/api/orders/cod",
            json={"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_cod_email_001"},
            headers=auth_headers(token),
        )
        assert r1.status_code == 201
        order_id = r1.json()["id"]
        assert len(sent_calls) == 1
        assert sent_calls[0]["url"] == "https://api.resend.com/emails"
        assert sent_calls[0]["headers"]["Authorization"] == "Bearer re_test_key_123456"
        assert sent_calls[0]["json"]["to"] == [user.email]
        assert "Cash on Delivery" in sent_calls[0]["json"]["text"]
        assert "₹49.00" in sent_calls[0]["json"]["text"]

        # Duplicate idempotent COD request does NOT re-send email
        r2 = client.post(
            "/api/orders/cod",
            json={"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_cod_email_001"},
            headers=auth_headers(token),
        )
        assert r2.status_code == 201
        assert len(sent_calls) == 1

        # Owner can read GET /api/orders/{id}; another user gets 404
        own_get = client.get(f"/api/orders/{order_id}", headers=auth_headers(token))
        assert own_get.status_code == 200
        other_token = get_token(client, other_user.email, "Password123!")
        other_get = client.get(f"/api/orders/{order_id}", headers=auth_headers(other_token))
        assert other_get.status_code == 404

        # Simulated Resend outage MUST NOT roll back or fail a valid COD order
        def failing_resend(*a, **kw):
            raise RuntimeError("Resend network timeout")

        monkeypatch.setattr(email_service.httpx, "post", failing_resend)
        client.post(
            "/api/cart",
            json={"product_id": sample_product.id, "quantity": 1},
            headers=auth_headers(token),
        )
        r3 = client.post(
            "/api/orders/cod",
            json={"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_cod_email_outage"},
            headers=auth_headers(token),
        )
        assert r3.status_code == 201
