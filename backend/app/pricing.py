"""
app/pricing.py
──────────────
Server-side checkout quote. Prices, stock, shipping, tax, and COD fees are
ALWAYS recalculated here from the database — client-supplied prices are never
trusted. The same function powers the checkout summary (Step 1), Razorpay
order creation (Step 2), and COD order placement (Step 4).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models
from app import payment_config as cfg

TWO_PLACES = Decimal("0.01")


def money(value) -> Decimal:
    return Decimal(str(value or 0)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def effective_unit_price(product: models.Product) -> Decimal:
    """Discount price when it is a valid markdown (0 < discount < price), else list price."""
    price = money(product.price)
    if product.discount_price is not None:
        discount = money(product.discount_price)
        if Decimal("0") < discount < price:
            return discount
    return price


@dataclass
class QuoteLine:
    product: models.Product
    quantity: int
    unit_price: Decimal
    line_total: Decimal


@dataclass
class QuoteIssue:
    product_id: int
    name: str
    reason: str            # "out_of_stock" | "insufficient_stock" | "unavailable"
    requested: int
    available: int


@dataclass
class CheckoutQuote:
    payment_method: str
    lines: List[QuoteLine] = field(default_factory=list)
    issues: List[QuoteIssue] = field(default_factory=list)
    subtotal: Decimal = Decimal("0.00")
    shipping: Decimal = Decimal("0.00")
    tax: Decimal = Decimal("0.00")
    cod_fee: Decimal = Decimal("0.00")
    total: Decimal = Decimal("0.00")
    cod_available: bool = True
    cod_message: Optional[str] = None

    @property
    def is_empty(self) -> bool:
        return not self.lines and not self.issues

    @property
    def can_checkout(self) -> bool:
        if self.is_empty or self.issues:
            return False
        if self.payment_method == "cod" and not self.cod_available:
            return False
        if self.payment_method == "razorpay" and self.total < cfg.MIN_ONLINE_ORDER_VALUE:
            return False
        return True


def build_quote(
    db: Session,
    user_id: int,
    payment_method: str = "razorpay",
    lock_rows: bool = False,
) -> CheckoutQuote:
    """
    Price the user's server-side cart.

    lock_rows=True takes SELECT ... FOR UPDATE on product rows so the caller can
    safely decrement stock in the same transaction (PostgreSQL). SQLite ignores
    the lock clause, which is fine for local development and tests.
    """
    quote = CheckoutQuote(payment_method=payment_method)

    cart_items = (
        db.query(models.CartItem)
        .filter(models.CartItem.user_id == user_id)
        .order_by(models.CartItem.id.asc())
        .all()
    )
    if not cart_items:
        quote.cod_available = False
        quote.cod_message = "Your cart is empty."
        return quote

    product_ids = [ci.product_id for ci in cart_items]
    stmt = select(models.Product).where(models.Product.id.in_(product_ids))
    if lock_rows:
        stmt = stmt.with_for_update()
    products = {p.id: p for p in db.execute(stmt).scalars().all()}

    subtotal = Decimal("0.00")
    for ci in cart_items:
        product = products.get(ci.product_id)
        if product is None or not product.is_active:
            quote.issues.append(QuoteIssue(
                product_id=ci.product_id,
                name=product.name if product else f"Product #{ci.product_id}",
                reason="unavailable",
                requested=ci.quantity,
                available=0,
            ))
            continue
        if product.stock <= 0:
            quote.issues.append(QuoteIssue(
                product_id=product.id, name=product.name, reason="out_of_stock",
                requested=ci.quantity, available=0,
            ))
            continue
        if product.stock < ci.quantity:
            quote.issues.append(QuoteIssue(
                product_id=product.id, name=product.name, reason="insufficient_stock",
                requested=ci.quantity, available=product.stock,
            ))
            continue

        unit = effective_unit_price(product)
        line_total = money(unit * ci.quantity)
        subtotal += line_total
        quote.lines.append(QuoteLine(product=product, quantity=ci.quantity, unit_price=unit, line_total=line_total))

    quote.subtotal = money(subtotal)
    if quote.lines:
        quote.shipping = (
            Decimal("0.00") if quote.subtotal >= cfg.FREE_SHIPPING_THRESHOLD else money(cfg.FLAT_SHIPPING_FEE)
        )
        quote.tax = money(quote.subtotal * cfg.TAX_RATE)
    base_total = money(quote.subtotal + quote.shipping + quote.tax)

    # COD eligibility is evaluated against the total *including* the COD fee
    cod_total = money(base_total + cfg.COD_FEE)
    if not cfg.COD_ENABLED:
        quote.cod_available = False
        quote.cod_message = "Cash on Delivery is currently unavailable."
    elif cod_total > cfg.COD_MAX_ORDER_VALUE:
        quote.cod_available = False
        quote.cod_message = (
            f"Cash on Delivery is available only for orders up to ₹{cfg.COD_MAX_ORDER_VALUE:,.0f}."
        )
    elif not quote.lines:
        quote.cod_available = False
        quote.cod_message = "Add in-stock items to use Cash on Delivery."

    if payment_method == "cod":
        quote.cod_fee = money(cfg.COD_FEE)
    quote.total = money(base_total + quote.cod_fee)
    return quote
