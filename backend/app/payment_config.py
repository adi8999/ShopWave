"""
app/payment_config.py
─────────────────────
Single source of truth for checkout pricing, Cash-on-Delivery rules, and
payment method availability. Every value can be overridden with an
environment variable so production can be tuned from the Vercel dashboard
without a code change.

All amounts are INR (rupees) as Decimal. Razorpay amounts are converted to
paise only at the gateway boundary.
"""
import os
from decimal import Decimal


def _dec(name: str, default: str) -> Decimal:
    raw = os.getenv(name, default)
    try:
        return Decimal(str(raw))
    except Exception:
        return Decimal(default)


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, "true" if default else "false").strip().lower() in ("1", "true", "yes", "on")


CURRENCY = "INR"

# ── Shipping ──────────────────────────────────────────────────────────────────
FREE_SHIPPING_THRESHOLD = _dec("FREE_SHIPPING_THRESHOLD", "999")   # subtotal >= this ships free
FLAT_SHIPPING_FEE = _dec("FLAT_SHIPPING_FEE", "99")

# ── Tax ───────────────────────────────────────────────────────────────────────
# Matches the 8% shown on the cart page. Set TAX_RATE=0 if your catalog prices
# are already GST-inclusive.
TAX_RATE = _dec("TAX_RATE", "0.08")

# ── Cash on Delivery ──────────────────────────────────────────────────────────
COD_ENABLED = _bool("COD_ENABLED", True)
COD_FEE = _dec("COD_FEE", "49")                         # flat handling fee added to COD orders
COD_MAX_ORDER_VALUE = _dec("COD_MAX_ORDER_VALUE", "50000")  # COD disallowed above this total

# ── Online payments (Razorpay) ────────────────────────────────────────────────
RAZORPAY_ENABLED = _bool("RAZORPAY_ENABLED", True)
MIN_ONLINE_ORDER_VALUE = Decimal("1.00")   # Razorpay minimum is ₹1 (100 paise)

PAYMENT_METHODS = ("razorpay", "cod")
