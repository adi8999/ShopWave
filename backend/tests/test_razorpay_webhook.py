"""
test_razorpay_webhook.py – Step 5 tests for POST /api/payment/webhook
(raw-body HMAC-SHA256 verification, payment.captured tab-closed fallback,
payment.failed retry safety, duplicate event idempotency, late payment.failed
guard, and tampered amount rejection).
"""
from decimal import Decimal
import hashlib
import hmac
import json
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


def _sign_body(raw_body: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()


def _sign_checkout(order_id: str, payment_id: str, secret: str) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


@pytest.fixture
def razorpay_env(monkeypatch):
    key_id = "rzp_test_shopwave123"
    key_secret = "razorpay_test_secret_never_expose_in_client"
    webhook_secret = "rzp_whsec_test_secret_123456"
    monkeypatch.setenv("RAZORPAY_KEY_ID", key_id)
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", key_secret)
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", webhook_secret)
    return key_id, key_secret, webhook_secret


@pytest.fixture
def webhook_product(db_session) -> models.Product:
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


def _create_pending_razorpay_order(client, user, product, monkeypatch, rzp_order_id="order_RzpWh001"):
    captured = {}

    class _FakeResp:
        status_code = 200

        def json(self):
            return {"id": rzp_order_id, "amount": captured["json"]["amount"], "currency": "INR"}

    def fake_post(url, auth=None, json=None, timeout=None):
        captured["json"] = json
        return _FakeResp()

    monkeypatch.setattr(rzp_router.httpx, "post", fake_post)
    token = get_token(client, user.email, "Password123!")
    client.post(
        "/api/cart",
        json={"product_id": product.id, "quantity": 2},
        headers=auth_headers(token),
    )
    resp = client.post(
        "/api/payment/create-order",
        json={"shipping_address": SHIPPING_ADDRESS, "idempotency_key": "idem_wh_test_001"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 201, resp.text
    return token, resp.json()


def _webhook_payload(event: str, rzp_order_id: str, rzp_payment_id: str, amount_paise: int, order_id: int):
    return {
        "entity": "event",
        "event": event,
        "payload": {
            "payment": {
                "entity": {
                    "id": rzp_payment_id,
                    "entity": "payment",
                    "amount": amount_paise,
                    "currency": "INR",
                    "order_id": rzp_order_id,
                    "notes": {"order_id": str(order_id)},
                }
            }
        },
    }


class TestRazorpayWebhook:
    def test_payment_captured_tab_closed_marks_paid_reduces_stock_once_and_clears_cart(
        self, client, user, webhook_product, db_session, monkeypatch, razorpay_env
    ):
        _, _, webhook_secret = razorpay_env
        _, order_data = _create_pending_razorpay_order(client, user, webhook_product, monkeypatch)

        # Before webhook: stock is untouched (10) and cart still has 1 item
        db_session.refresh(webhook_product)
        assert webhook_product.stock == 10
        assert db_session.query(models.CartItem).filter(models.CartItem.user_id == user.id).count() == 1

        body = json.dumps(
            _webhook_payload(
                "payment.captured",
                order_data["razorpay_order_id"],
                "pay_RzpWhCap001",
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")

        resp = client.post(
            "/api/payment/webhook",
            content=body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(body, webhook_secret),
                "X-Razorpay-Event-Id": "evt_rzp_captured_001",
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["received"] is True
        assert data["order_id"] == order_data["order_id"]
        assert data["payment_status"] == "paid"

        order = db_session.query(models.Order).filter(models.Order.id == order_data["order_id"]).first()
        db_session.refresh(order)
        db_session.refresh(webhook_product)
        assert order.payment_status == "paid"
        assert order.status == "processing"
        assert order.order_status == "confirmed"
        assert order.razorpay_payment_id == "pay_RzpWhCap001"
        assert order.paid_at is not None
        assert webhook_product.stock == 8
        assert db_session.query(models.CartItem).filter(models.CartItem.user_id == user.id).count() == 0

    def test_webhook_after_verify_is_idempotent_and_does_not_double_deduct_stock(
        self, client, user, webhook_product, db_session, monkeypatch, razorpay_env
    ):
        _, key_secret, webhook_secret = razorpay_env
        token, order_data = _create_pending_razorpay_order(client, user, webhook_product, monkeypatch)

        rzp_payment_id = "pay_RzpVerifiedFirst"
        sig = _sign_checkout(order_data["razorpay_order_id"], rzp_payment_id, key_secret)
        verify_resp = client.post(
            "/api/payment/verify",
            json={
                "order_id": order_data["order_id"],
                "razorpay_order_id": order_data["razorpay_order_id"],
                "razorpay_payment_id": rzp_payment_id,
                "razorpay_signature": sig,
            },
            headers=auth_headers(token),
        )
        assert verify_resp.status_code == 200

        body = json.dumps(
            _webhook_payload(
                "payment.captured",
                order_data["razorpay_order_id"],
                rzp_payment_id,
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")
        wh_resp = client.post(
            "/api/payment/webhook",
            content=body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(body, webhook_secret),
                "X-Razorpay-Event-Id": "evt_after_verify_001",
            },
        )
        assert wh_resp.status_code == 200
        db_session.refresh(webhook_product)
        assert webhook_product.stock == 8
        assert (
            db_session.query(models.RazorpayWebhookEvent)
            .filter(models.RazorpayWebhookEvent.event_id == "evt_after_verify_001")
            .count()
            == 1
        )

    def test_duplicate_webhook_delivery_with_and_without_event_id_is_skipped(
        self, client, user, webhook_product, db_session, monkeypatch, razorpay_env
    ):
        _, _, webhook_secret = razorpay_env
        _, order_data = _create_pending_razorpay_order(client, user, webhook_product, monkeypatch)

        body = json.dumps(
            _webhook_payload(
                "payment.captured",
                order_data["razorpay_order_id"],
                "pay_RzpDup001",
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")
        sig = _sign_body(body, webhook_secret)

        # First delivery with explicit X-Razorpay-Event-Id
        r1 = client.post(
            "/api/payment/webhook",
            content=body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": sig,
                "X-Razorpay-Event-Id": "evt_dup_explicit_001",
            },
        )
        assert r1.status_code == 200
        assert r1.json().get("skipped") is not True

        # Second delivery with same X-Razorpay-Event-Id -> skipped
        r2 = client.post(
            "/api/payment/webhook",
            content=body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": sig,
                "X-Razorpay-Event-Id": "evt_dup_explicit_001",
            },
        )
        assert r2.status_code == 200
        assert r2.json()["skipped"] is True

        # Delivery without X-Razorpay-Event-Id uses deterministic raw-body SHA-256 fallback
        r3 = client.post(
            "/api/payment/webhook",
            content=body,
            headers={"Content-Type": "application/json", "X-Razorpay-Signature": sig},
        )
        assert r3.status_code == 200
        r4 = client.post(
            "/api/payment/webhook",
            content=body,
            headers={"Content-Type": "application/json", "X-Razorpay-Signature": sig},
        )
        assert r4.status_code == 200
        assert r4.json()["skipped"] is True

        db_session.refresh(webhook_product)
        assert webhook_product.stock == 8

    def test_payment_failed_keeps_stock_and_cart_intact_and_allows_retry(
        self, client, user, webhook_product, db_session, monkeypatch, razorpay_env
    ):
        _, _, webhook_secret = razorpay_env
        _, order_data = _create_pending_razorpay_order(client, user, webhook_product, monkeypatch)

        fail_body = json.dumps(
            _webhook_payload(
                "payment.failed",
                order_data["razorpay_order_id"],
                "pay_RzpFailed001",
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")

        fail_resp = client.post(
            "/api/payment/webhook",
            content=fail_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(fail_body, webhook_secret),
                "X-Razorpay-Event-Id": "evt_failed_001",
            },
        )
        assert fail_resp.status_code == 200
        assert fail_resp.json()["payment_status"] == "failed"

        order = db_session.query(models.Order).filter(models.Order.id == order_data["order_id"]).first()
        db_session.refresh(order)
        db_session.refresh(webhook_product)
        assert order.payment_status == "failed"
        assert order.status == "awaiting_payment"
        assert webhook_product.stock == 10
        assert db_session.query(models.CartItem).filter(models.CartItem.user_id == user.id).count() == 1

        # Retry succeeds via subsequent payment.captured webhook
        cap_body = json.dumps(
            _webhook_payload(
                "payment.captured",
                order_data["razorpay_order_id"],
                "pay_RzpRetryOk002",
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")
        cap_resp = client.post(
            "/api/payment/webhook",
            content=cap_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(cap_body, webhook_secret),
                "X-Razorpay-Event-Id": "evt_retry_captured_002",
            },
        )
        assert cap_resp.status_code == 200
        db_session.refresh(order)
        db_session.refresh(webhook_product)
        assert order.payment_status == "paid"
        assert order.status == "processing"
        assert webhook_product.stock == 8

    def test_late_payment_failed_cannot_downgrade_paid_order(
        self, client, user, webhook_product, db_session, monkeypatch, razorpay_env
    ):
        _, _, webhook_secret = razorpay_env
        _, order_data = _create_pending_razorpay_order(client, user, webhook_product, monkeypatch)

        cap_body = json.dumps(
            _webhook_payload(
                "payment.captured",
                order_data["razorpay_order_id"],
                "pay_RzpCapFirst",
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")
        assert (
            client.post(
                "/api/payment/webhook",
                content=cap_body,
                headers={
                    "Content-Type": "application/json",
                    "X-Razorpay-Signature": _sign_body(cap_body, webhook_secret),
                    "X-Razorpay-Event-Id": "evt_cap_first",
                },
            ).status_code
            == 200
        )

        late_fail_body = json.dumps(
            _webhook_payload(
                "payment.failed",
                order_data["razorpay_order_id"],
                "pay_RzpLateFail",
                order_data["amount"],
                order_data["order_id"],
            )
        ).encode("utf-8")
        late_resp = client.post(
            "/api/payment/webhook",
            content=late_fail_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(late_fail_body, webhook_secret),
                "X-Razorpay-Event-Id": "evt_late_fail",
            },
        )
        assert late_resp.status_code == 200
        assert late_resp.json()["ignored"] == "already_processed"

        order = db_session.query(models.Order).filter(models.Order.id == order_data["order_id"]).first()
        db_session.refresh(order)
        assert order.payment_status == "paid"
        assert order.status == "processing"

    def test_webhook_security_signatures_raw_body_and_amount_mismatch(
        self, client, user, webhook_product, db_session, monkeypatch, razorpay_env
    ):
        _, _, webhook_secret = razorpay_env
        _, order_data = _create_pending_razorpay_order(client, user, webhook_product, monkeypatch)

        payload_dict = _webhook_payload(
            "payment.captured",
            order_data["razorpay_order_id"],
            "pay_RzpSec001",
            order_data["amount"],
            order_data["order_id"],
        )
        compact_body = json.dumps(payload_dict, separators=(",", ":")).encode("utf-8")
        pretty_body = json.dumps(payload_dict, indent=2).encode("utf-8")

        # Missing signature -> 400
        r_missing_sig = client.post(
            "/api/payment/webhook",
            content=compact_body,
            headers={"Content-Type": "application/json"},
        )
        assert r_missing_sig.status_code == 400

        # Bad signature -> 400
        r_bad_sig = client.post(
            "/api/payment/webhook",
            content=compact_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": "deadbeef" * 8,
            },
        )
        assert r_bad_sig.status_code == 400

        # Signed on compact_body but sent as pretty_body -> 400 (proves raw-body HMAC verification)
        r_reformatted = client.post(
            "/api/payment/webhook",
            content=pretty_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(compact_body, webhook_secret),
            },
        )
        assert r_reformatted.status_code == 400

        # Mismatched paise amount -> ignored and order stays pending
        tampered_payload = _webhook_payload(
            "payment.captured",
            order_data["razorpay_order_id"],
            "pay_RzpUnderpaid",
            100,  # ₹1 instead of ₹2160
            order_data["order_id"],
        )
        tampered_body = json.dumps(tampered_payload).encode("utf-8")
        r_tampered = client.post(
            "/api/payment/webhook",
            content=tampered_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(tampered_body, webhook_secret),
                "X-Razorpay-Event-Id": "evt_tampered_amount",
            },
        )
        assert r_tampered.status_code == 200
        assert r_tampered.json()["ignored"] == "amount_mismatch"

        order = db_session.query(models.Order).filter(models.Order.id == order_data["order_id"]).first()
        db_session.refresh(order)
        db_session.refresh(webhook_product)
        assert order.payment_status == "pending"
        assert webhook_product.stock == 10

        # Missing webhook secret -> 503
        monkeypatch.delenv("RAZORPAY_WEBHOOK_SECRET", raising=False)
        r_no_secret = client.post(
            "/api/payment/webhook",
            content=compact_body,
            headers={
                "Content-Type": "application/json",
                "X-Razorpay-Signature": _sign_body(compact_body, webhook_secret),
            },
        )
        assert r_no_secret.status_code == 503
