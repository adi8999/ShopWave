"""
test_order_model_and_quote.py – Step 1 tests for Order schema extensions,
ShippingAddressInput validation, server-side /api/orders/quote calculations,
and /api/orders/saved-address isolation.
"""
from decimal import Decimal
import pytest
from pydantic import ValidationError

from app import models, schemas
from tests.conftest import get_token, auth_headers


class TestShippingAddressValidation:
    def test_valid_and_normalized_indian_phone_and_pincode(self):
        addr = schemas.ShippingAddressInput(
            name="  Aarav Sharma ",
            phone="+91 98765-43210",
            address="Flat 402, Green Park, MG Road",
            city="Mumbai",
            state="Maharashtra",
            pincode=" 400001 ",
        )
        assert addr.name == "Aarav Sharma"
        assert addr.phone == "9876543210"
        assert addr.pincode == "400001"

    @pytest.mark.parametrize("bad_phone", ["1234567890", "98765", "abcdefghij", "0000000000"])
    def test_invalid_phone_rejected(self, bad_phone):
        with pytest.raises(ValidationError):
            schemas.ShippingAddressInput(
                name="Aarav Sharma",
                phone=bad_phone,
                address="Flat 402, Green Park",
                city="Mumbai",
                state="Maharashtra",
                pincode="400001",
            )

    @pytest.mark.parametrize("bad_pin", ["000001", "40001", "4000012", "40000A"])
    def test_invalid_pincode_rejected(self, bad_pin):
        with pytest.raises(ValidationError):
            schemas.ShippingAddressInput(
                name="Aarav Sharma",
                phone="9876543210",
                address="Flat 402, Green Park",
                city="Mumbai",
                state="Maharashtra",
                pincode=bad_pin,
            )


class TestCheckoutQuoteAPI:
    def test_quote_uses_discount_price_shipping_tax_and_cod_fee(self, client, user, db_session):
        p = models.Product(
            name="Discounted Earbuds",
            slug="discounted-earbuds",
            price=Decimal("1000.00"),
            discount_price=Decimal("500.00"),
            category="Electronics",
            stock=5,
        )
        db_session.add(p)
        db_session.commit()
        db_session.refresh(p)

        token = get_token(client, user.email, "Password123!")
        client.post("/api/cart", json={"product_id": p.id, "quantity": 1}, headers=auth_headers(token))

        # Razorpay quote: subtotal 500 < 999 -> shipping 99, tax 8% of 500 = 40 -> total = 639.00
        r_rp = client.get("/api/orders/quote?payment_method=razorpay", headers=auth_headers(token))
        assert r_rp.status_code == 200, r_rp.text
        q_rp = r_rp.json()
        assert Decimal(q_rp["subtotal"]) == Decimal("500.00")
        assert Decimal(q_rp["shipping"]) == Decimal("99.00")
        assert Decimal(q_rp["tax"]) == Decimal("40.00")
        assert Decimal(q_rp["cod_fee"]) == Decimal("0.00")
        assert Decimal(q_rp["total"]) == Decimal("639.00")
        assert q_rp["cod_available"] is True
        assert q_rp["can_checkout"] is True

        # COD quote adds ₹49 handling fee -> 688.00
        r_cod = client.get("/api/orders/quote?payment_method=cod", headers=auth_headers(token))
        assert r_cod.status_code == 200
        q_cod = r_cod.json()
        assert Decimal(q_cod["cod_fee"]) == Decimal("49.00")
        assert Decimal(q_cod["total"]) == Decimal("688.00")

    def test_quote_disables_cod_above_limit_and_flags_free_shipping(self, client, user, db_session):
        p = models.Product(
            name="Studio Laptop",
            slug="studio-laptop",
            price=Decimal("60000.00"),
            category="Electronics",
            stock=3,
        )
        db_session.add(p)
        db_session.commit()
        db_session.refresh(p)

        token = get_token(client, user.email, "Password123!")
        client.post("/api/cart", json={"product_id": p.id, "quantity": 1}, headers=auth_headers(token))

        r = client.get("/api/orders/quote?payment_method=cod", headers=auth_headers(token))
        assert r.status_code == 200
        q = r.json()
        assert Decimal(q["shipping"]) == Decimal("0.00")
        assert q["cod_available"] is False
        assert "up to" in (q["cod_message"] or "")
        assert q["can_checkout"] is False

    def test_quote_reports_out_of_stock_issues(self, client, user, db_session):
        p = models.Product(
            name="Scarce Item",
            slug="scarce-item",
            price=Decimal("1200.00"),
            category="Electronics",
            stock=2,
        )
        db_session.add(p)
        db_session.commit()
        db_session.refresh(p)

        token = get_token(client, user.email, "Password123!")
        client.post("/api/cart", json={"product_id": p.id, "quantity": 2}, headers=auth_headers(token))

        # Stock drops after adding to cart
        p.stock = 0
        db_session.commit()

        r = client.get("/api/orders/quote?payment_method=razorpay", headers=auth_headers(token))
        assert r.status_code == 200
        q = r.json()
        assert q["can_checkout"] is False
        assert len(q["issues"]) == 1
        assert q["issues"][0]["reason"] == "out_of_stock"
        assert q["issues"][0]["requested"] == 2
        assert q["issues"][0]["available"] == 0


class TestSavedAddressAndOrderStatus:
    def test_saved_address_prefill_and_user_isolation(self, client, user, other_user, db_session):
        o = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("500.00"),
            total_amount=Decimal("500.00"),
            status="paid",
            payment_status="paid",
            payment_method="razorpay",
            shipping_name="Alice Primary",
            shipping_phone="9876543210",
            shipping_address="42 Residency Road",
            shipping_city="Bengaluru",
            shipping_state="Karnataka",
            shipping_zip="560001",
        )
        db_session.add(o)
        db_session.commit()

        tok_user = get_token(client, user.email, "Password123!")
        r1 = client.get("/api/orders/saved-address", headers=auth_headers(tok_user))
        assert r1.status_code == 200
        assert r1.json() == {
            "name": "Alice Primary",
            "phone": "9876543210",
            "address": "42 Residency Road",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": "560001",
        }

        tok_other = get_token(client, other_user.email, "Password123!")
        r2 = client.get("/api/orders/saved-address", headers=auth_headers(tok_other))
        assert r2.status_code == 200
        assert r2.json()["address"] is None
        assert r2.json()["phone"] is None
        assert r2.json()["name"] == other_user.name

    def test_order_status_property_mappings(self):
        cases = {
            "draft": "placed",
            "awaiting_payment": "placed",
            "paid": "confirmed",
            "processing": "confirmed",
            "shipped": "shipped",
            "delivered": "delivered",
            "cancelled": "cancelled",
            "refunded": "cancelled",
        }
        for internal, expected_customer in cases.items():
            order = models.Order(user_id=1, total_amount=Decimal("100.00"), status=internal)
            assert order.order_status == expected_customer
