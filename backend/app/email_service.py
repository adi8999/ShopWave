"""
app/email_service.py – Email provider abstraction for verification, password reset,
and order confirmation emails.

Supported providers (configured via EMAIL_PROVIDER env var):
  • resend  – Resend HTTPS API using RESEND_API_KEY (auto-selected if RESEND_API_KEY is set)
  • smtp    – Standard SMTP / TLS using SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD
  • ses     – AWS SES via boto3 using AWS_SES_REGION (and standard AWS env/IAM creds)
  • memory  – In-memory outbox for automated unit/integration tests
  • console – Explicit development-only logger (never logs raw tokens; blocked in production)
"""
from __future__ import annotations

import html
import logging
import os
import smtplib
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from decimal import Decimal
from email.message import EmailMessage
from typing import TYPE_CHECKING, Dict, List

import httpx

if TYPE_CHECKING:
    from app import models

logger = logging.getLogger(__name__)

RESEND_EMAILS_URL = "https://api.resend.com/emails"


class EmailDeliveryError(Exception):
    """Raised when sending an email fails or provider configuration is invalid."""


class EmailProvider(ABC):
    @abstractmethod
    def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str | None = None,
    ) -> None:
        """Send an email or raise EmailDeliveryError."""


class MemoryEmailProvider(EmailProvider):
    """Stores sent emails in memory for tests without logging tokens."""

    def __init__(self) -> None:
        self.outbox: List[Dict[str, str | None]] = []

    def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str | None = None,
    ) -> None:
        self.outbox.append({
            "to": to_email,
            "subject": subject,
            "body_text": body_text,
            "body_html": body_html,
        })

    def clear(self) -> None:
        self.outbox.clear()


class ConsoleEmailProvider(EmailProvider):
    """
    Explicit non-production email provider.
    Logs only the recipient domain and subject — NEVER raw verification/reset tokens.
    """

    def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str | None = None,
    ) -> None:
        if os.getenv("ENVIRONMENT", os.getenv("ENV", "development")).lower() == "production":
            raise EmailDeliveryError("ConsoleEmailProvider is disabled in production.")
        domain = to_email.split("@")[-1] if "@" in to_email else "unknown"
        logger.info("DEV_EMAIL_DISPATCH domain=%s subject=%r (body redacted)", domain, subject)


class ResendEmailProvider(EmailProvider):
    """Transports transactional emails via Resend's HTTPS API."""

    def __init__(self, api_key: str, from_email: str) -> None:
        self.api_key = api_key
        self.from_email = from_email

    def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str | None = None,
    ) -> None:
        payload: Dict[str, object] = {
            "from": self.from_email,
            "to": [to_email],
            "subject": subject,
            "text": body_text,
        }
        if body_html:
            payload["html"] = body_html

        try:
            resp = httpx.post(
                RESEND_EMAILS_URL,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
                timeout=10.0,
            )
        except Exception as exc:
            logger.error("Resend delivery failed: %s", type(exc).__name__)
            raise EmailDeliveryError("Failed to deliver email via Resend.") from exc

        if resp.status_code not in (200, 201):
            logger.error("Resend API returned status=%s", resp.status_code)
            raise EmailDeliveryError("Failed to deliver email via Resend.")


class SMTPEmailProvider(EmailProvider):
    def __init__(
        self,
        host: str,
        port: int,
        username: str | None,
        password: str | None,
        from_email: str,
        use_tls: bool = True,
    ) -> None:
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.from_email = from_email
        self.use_tls = use_tls

    def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str | None = None,
    ) -> None:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = self.from_email
        msg["To"] = to_email
        msg.set_content(body_text)
        if body_html:
            msg.add_alternative(body_html, subtype="html")

        try:
            with smtplib.SMTP(self.host, self.port, timeout=10) as server:
                if self.use_tls:
                    server.starttls()
                if self.username and self.password:
                    server.login(self.username, self.password)
                server.send_message(msg)
        except Exception as exc:
            logger.error("SMTP delivery failed: %s", type(exc).__name__)
            raise EmailDeliveryError("Failed to deliver email via SMTP.") from exc


class SESEmailProvider(EmailProvider):
    def __init__(self, region: str, from_email: str) -> None:
        self.region = region
        self.from_email = from_email

    def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str | None = None,
    ) -> None:
        try:
            import boto3
            client = boto3.client("ses", region_name=self.region)
            body_payload: Dict[str, Dict[str, str]] = {
                "Text": {"Data": body_text, "Charset": "UTF-8"},
            }
            if body_html:
                body_payload["Html"] = {"Data": body_html, "Charset": "UTF-8"}
            client.send_email(
                Source=self.from_email,
                Destination={"ToAddresses": [to_email]},
                Message={
                    "Subject": {"Data": subject, "Charset": "UTF-8"},
                    "Body": body_payload,
                },
            )
        except Exception as exc:
            logger.error("SES delivery failed: %s", type(exc).__name__)
            raise EmailDeliveryError("Failed to deliver email via AWS SES.") from exc


_memory_provider = MemoryEmailProvider()


def get_memory_provider() -> MemoryEmailProvider:
    return _memory_provider


def get_email_provider() -> EmailProvider:
    is_prod = os.getenv("ENVIRONMENT", os.getenv("ENV", "development")).lower() == "production"
    provider_name = os.getenv("EMAIL_PROVIDER", "").strip().lower()
    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    from_email = os.getenv("EMAIL_FROM", "").strip() or (
        "ShopWave <onboarding@resend.dev>" if (provider_name == "resend" or (not provider_name and resend_key))
        else "noreply@shopwave.local"
    )

    if not provider_name and resend_key:
        provider_name = "resend"

    if not provider_name:
        if is_prod:
            raise EmailDeliveryError("EMAIL_PROVIDER is not configured in production.")
        provider_name = "console"

    if provider_name == "memory":
        return _memory_provider

    if provider_name == "resend":
        if not resend_key:
            raise EmailDeliveryError("RESEND_API_KEY must be set when EMAIL_PROVIDER=resend.")
        return ResendEmailProvider(api_key=resend_key, from_email=from_email)

    if provider_name == "console":
        if is_prod:
            raise EmailDeliveryError("Console email provider cannot be used in production.")
        return ConsoleEmailProvider()

    if provider_name == "smtp":
        host = os.getenv("SMTP_HOST", "").strip()
        if not host:
            raise EmailDeliveryError("SMTP_HOST must be set when EMAIL_PROVIDER=smtp.")
        port = int(os.getenv("SMTP_PORT", "587"))
        username = os.getenv("SMTP_USER") or None
        password = os.getenv("SMTP_PASSWORD") or None
        use_tls = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
        return SMTPEmailProvider(host, port, username, password, from_email, use_tls)

    if provider_name == "ses":
        region = os.getenv("AWS_SES_REGION", os.getenv("AWS_REGION", "")).strip()
        if not region:
            raise EmailDeliveryError("AWS_SES_REGION must be set when EMAIL_PROVIDER=ses.")
        return SESEmailProvider(region, from_email)

    raise EmailDeliveryError(f"Unsupported EMAIL_PROVIDER: {provider_name}")


def send_verification_email(to_email: str, token: str) -> None:
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    verify_link = f"{frontend_url}/verify-email?token={token}"
    subject = "Verify your ShopWave email address"
    body = (
        "Welcome to ShopWave!\n\n"
        f"Please verify your email address by visiting:\n{verify_link}\n\n"
        "This link expires in 24 hours and can only be used once."
    )
    get_email_provider().send_email(to_email, subject, body)


def send_password_reset_email(to_email: str, token: str) -> None:
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    reset_link = f"{frontend_url}/reset-password?token={token}"
    subject = "Reset your ShopWave password"
    body = (
        "We received a request to reset your ShopWave password.\n\n"
        f"Reset your password using this link:\n{reset_link}\n\n"
        "This link expires in 1 hour and can only be used once. "
        "If you did not request this, you can safely ignore this message."
    )
    get_email_provider().send_email(to_email, subject, body)


def _fmt_inr(value) -> str:
    amount = Decimal(str(value or 0))
    return f"₹{amount:,.2f}"


def render_order_confirmation_email(order: models.Order) -> tuple[str, str, str]:
    """Build (subject, plain_text, html) for an order confirmation email."""
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    order_url = f"{frontend_url}/orders/{order.id}"

    base_dt = order.created_at or datetime.utcnow()
    est_start = (base_dt + timedelta(days=3)).strftime("%b %d, %Y")
    est_end = (base_dt + timedelta(days=5)).strftime("%b %d, %Y")
    estimated_delivery = f"{est_start} – {est_end} (3–5 days)"

    payment_method = (order.payment_method or "razorpay").lower()
    method_label = (
        "Cash on Delivery"
        if payment_method == "cod"
        else "Online (Razorpay)"
        if payment_method == "razorpay"
        else "Card (Stripe)"
    )
    payment_status_label = (
        "Paid"
        if order.payment_status == "paid"
        else "Pay on Delivery (Pending)"
        if payment_method == "cod"
        else str(order.payment_status or "Pending").title()
    )

    subject = f"ShopWave Order #{order.id} Confirmed"

    item_lines_text: list[str] = []
    item_rows_html: list[str] = []
    for item in order.items:
        name = item.product_name or (item.product.name if item.product else f"Item #{item.product_id}")
        unit_price = Decimal(str(item.unit_price or 0))
        line_total = unit_price * int(item.quantity)
        item_lines_text.append(f"  - {name} × {item.quantity} ({_fmt_inr(unit_price)} each) = {_fmt_inr(line_total)}")
        item_rows_html.append(
            "<tr>"
            f"<td style=\"padding:10px 8px;border-bottom:1px solid #2a2a3a;color:#f1f0ff;\">{html.escape(name)}</td>"
            f"<td style=\"padding:10px 8px;border-bottom:1px solid #2a2a3a;color:#9b9ab8;text-align:center;\">×{int(item.quantity)}</td>"
            f"<td style=\"padding:10px 8px;border-bottom:1px solid #2a2a3a;color:#f1f0ff;text-align:right;\">{_fmt_inr(line_total)}</td>"
            "</tr>"
        )

    cod_fee = Decimal(str(order.cod_fee or 0))
    discount = Decimal(str(order.discount_amount or 0))
    subtotal = Decimal(str(order.subtotal_amount or 0))
    shipping = Decimal(str(order.shipping_amount or 0))
    tax = Decimal(str(order.tax_amount or 0))
    total = Decimal(str(order.total_amount or 0))

    shipping_parts = [
        p for p in (
            order.shipping_name,
            order.shipping_address,
            ", ".join(p for p in (order.shipping_city, order.shipping_state) if p),
            order.shipping_zip,
        ) if p
    ]
    shipping_line = " | ".join(shipping_parts)
    if order.shipping_phone:
        shipping_line += f" | Phone: {order.shipping_phone}"

    breakdown_lines = [
        f"Subtotal: {_fmt_inr(subtotal)}",
        f"Shipping: {'FREE' if shipping == 0 else _fmt_inr(shipping)}",
        f"Tax: {_fmt_inr(tax)}",
    ]
    if cod_fee > 0:
        breakdown_lines.append(f"COD Handling Fee: {_fmt_inr(cod_fee)}")
    if discount > 0:
        breakdown_lines.append(f"Discount: -{_fmt_inr(discount)}")
    breakdown_lines.append(f"Total: {_fmt_inr(total)}")

    body_text = (
        f"Hi {order.shipping_name or 'Customer'},\n\n"
        f"Thank you for shopping with ShopWave! Your order #{order.id} has been placed.\n\n"
        f"Payment Method: {method_label}\n"
        f"Payment Status: {payment_status_label}\n"
        f"Estimated Delivery: {estimated_delivery}\n\n"
        "Items Ordered:\n"
        + "\n".join(item_lines_text)
        + "\n\nPrice Summary:\n"
        + "\n".join(f"  {line}" for line in breakdown_lines)
        + f"\n\nShipping To:\n  {shipping_line}\n\n"
        f"Track your order online:\n  {order_url}\n"
    )

    extra_rows_html = ""
    if cod_fee > 0:
        extra_rows_html += (
            f"<tr><td style=\"padding:4px 0;color:#9b9ab8;\">COD Handling Fee</td>"
            f"<td style=\"padding:4px 0;color:#f1f0ff;text-align:right;\">{_fmt_inr(cod_fee)}</td></tr>"
        )
    if discount > 0:
        extra_rows_html += (
            f"<tr><td style=\"padding:4px 0;color:#10d97e;\">Discount</td>"
            f"<td style=\"padding:4px 0;color:#10d97e;text-align:right;\">-{_fmt_inr(discount)}</td></tr>"
        )

    body_html = f"""<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#0a0a0f;color:#f1f0ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#16161f;border:1px solid #2a2a3a;border-radius:16px;padding:28px;">
    <h1 style="margin:0 0 8px;font-size:22px;color:#10d97e;">Order #{order.id} Confirmed</h1>
    <p style="margin:0 0 20px;color:#9b9ab8;font-size:14px;">
      Hi {html.escape(order.shipping_name or 'Customer')}, thank you for shopping with ShopWave!
    </p>
    <div style="background:#1e1e2a;border-radius:10px;padding:14px 16px;margin-bottom:20px;font-size:13px;line-height:1.7;">
      <div><strong>Payment Method:</strong> {html.escape(method_label)}</div>
      <div><strong>Payment Status:</strong> {html.escape(payment_status_label)}</div>
      <div><strong>Estimated Delivery:</strong> {html.escape(estimated_delivery)}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:8px;border-bottom:1px solid #2a2a3a;color:#9b9ab8;">Item</th>
          <th style="text-align:center;padding:8px;border-bottom:1px solid #2a2a3a;color:#9b9ab8;">Qty</th>
          <th style="text-align:right;padding:8px;border-bottom:1px solid #2a2a3a;color:#9b9ab8;">Amount</th>
        </tr>
      </thead>
      <tbody>{"".join(item_rows_html)}</tbody>
    </table>
    <table style="width:100%;font-size:14px;margin-bottom:20px;">
      <tr><td style="padding:4px 0;color:#9b9ab8;">Subtotal</td><td style="padding:4px 0;text-align:right;">{_fmt_inr(subtotal)}</td></tr>
      <tr><td style="padding:4px 0;color:#9b9ab8;">Shipping</td><td style="padding:4px 0;text-align:right;">{'FREE' if shipping == 0 else _fmt_inr(shipping)}</td></tr>
      <tr><td style="padding:4px 0;color:#9b9ab8;">Tax</td><td style="padding:4px 0;text-align:right;">{_fmt_inr(tax)}</td></tr>
      {extra_rows_html}
      <tr><td style="padding:10px 0 0;border-top:1px solid #2a2a3a;font-weight:700;">Total</td><td style="padding:10px 0 0;border-top:1px solid #2a2a3a;font-weight:700;text-align:right;">{_fmt_inr(total)}</td></tr>
    </table>
    <div style="background:#1e1e2a;border-radius:10px;padding:14px 16px;margin-bottom:22px;font-size:13px;color:#9b9ab8;">
      <strong style="color:#f1f0ff;">Delivery Address:</strong><br/>
      {html.escape(shipping_line)}
    </div>
    <a href="{html.escape(order_url)}" style="display:inline-block;background:#6c63ff;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px;">View Order Details</a>
  </div>
</body>
</html>"""
    return subject, body_text, body_html


def send_order_confirmation_email(order: models.Order) -> bool:
    """
    Send an order confirmation email (best-effort: never raises into checkout/webhook
    so email hiccups cannot roll back or fail a paid/confirmed order).
    """
    to_email = (
        (order.customer_email or "")
        or (order.user.email if getattr(order, "user", None) else "")
    ).strip()
    if not to_email:
        logger.warning("Skipping confirmation email for order #%s: no customer email", order.id)
        return False

    try:
        subject, body_text, body_html = render_order_confirmation_email(order)
        get_email_provider().send_email(to_email, subject, body_text, body_html=body_html)
        return True
    except Exception as exc:
        logger.warning(
            "Failed to send confirmation email for order #%s: %s",
            order.id,
            exc,
        )
        return False
