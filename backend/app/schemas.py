"""
Pydantic schemas for ShopWave API.

Monetary fields use Decimal (not float) throughout.  The API serialises them
as strings or numbers – Pydantic handles the conversion automatically.
"""
from decimal import Decimal
from datetime import date, datetime
import re
from typing import Optional, List, Literal
from pydantic import BaseModel, EmailStr, computed_field, field_validator, model_validator


# ─── Auth ────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    mfa_code: Optional[str] = None


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str = "customer"
    is_admin: bool
    is_verified: bool = False
    mfa_enabled: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str
    user: UserOut


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


class VerifyEmailRequest(BaseModel):
    token: str


class MfaVerifyRequest(BaseModel):
    code: str


# ─── Categories & Products ───────────────────────────────────────────────────

class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    image_url: Optional[str] = None
    description: Optional[str] = None
    product_count: Optional[int] = None

    model_config = {"from_attributes": True}


class ProductOut(BaseModel):
    id: int
    name: str
    slug: Optional[str] = None
    description: Optional[str]
    price: Decimal
    discount_price: Optional[Decimal] = None
    category: str
    category_id: Optional[int] = None
    subcategory: Optional[str] = None
    brand: Optional[str] = None
    image_url: Optional[str]
    images: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    stock: int
    low_stock_threshold: int = 5
    is_active: bool = True
    rating: Optional[Decimal] = None
    review_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ProductVariantCreate(BaseModel):
    name: str
    sku: Optional[str] = None
    price_delta: Decimal = Decimal("0.00")
    stock: int = 0

    @field_validator("stock")
    @classmethod
    def stock_nonneg(cls, v: int) -> int:
        if v < 0:
            raise ValueError("stock cannot be negative")
        return v


class ProductVariantOut(BaseModel):
    id: int
    product_id: int
    name: str
    sku: Optional[str] = None
    price_delta: Decimal
    stock: int

    model_config = {"from_attributes": True}


class ReviewCreate(BaseModel):
    rating: int
    comment: Optional[str] = None

    @field_validator("rating")
    @classmethod
    def rating_range(cls, v: int) -> int:
        if v < 1 or v > 5:
            raise ValueError("rating must be between 1 and 5")
        return v


class ReviewOut(BaseModel):
    id: int
    product_id: int
    user_id: int
    rating: int
    comment: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class WishlistItemOut(BaseModel):
    id: int
    product_id: int
    created_at: datetime
    product: ProductOut

    model_config = {"from_attributes": True}


class ProductCreate(BaseModel):
    name: str
    slug: Optional[str] = None
    description: Optional[str] = None
    price: Decimal
    discount_price: Optional[Decimal] = None
    category: str
    category_id: Optional[int] = None
    subcategory: Optional[str] = None
    brand: Optional[str] = None
    image_url: Optional[str] = None
    images: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    stock: int = 0
    rating: Decimal = Decimal("4.00")
    review_count: int = 0

    @field_validator("price")
    @classmethod
    def price_must_be_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("price must be greater than 0")
        return v

    @field_validator("stock")
    @classmethod
    def stock_nonneg(cls, v: int) -> int:
        if v < 0:
            raise ValueError("stock cannot be negative")
        return v


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    price: Optional[Decimal] = None
    discount_price: Optional[Decimal] = None
    category: Optional[str] = None
    category_id: Optional[int] = None
    subcategory: Optional[str] = None
    brand: Optional[str] = None
    image_url: Optional[str] = None
    images: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    stock: Optional[int] = None
    rating: Optional[Decimal] = None
    review_count: Optional[int] = None

    @field_validator("price")
    @classmethod
    def price_must_be_positive(cls, v: Optional[Decimal]) -> Optional[Decimal]:
        if v is not None and v <= 0:
            raise ValueError("price must be greater than 0")
        return v


# ─── Cart ────────────────────────────────────────────────────────────────────

class CartItemAdd(BaseModel):
    product_id: int
    quantity: int = 1

    @field_validator("quantity")
    @classmethod
    def quantity_positive(cls, v: int) -> int:
        if v < 1:
            raise ValueError("quantity must be at least 1")
        return v


class CartItemUpdate(BaseModel):
    quantity: int

    @field_validator("quantity")
    @classmethod
    def quantity_positive(cls, v: int) -> int:
        if v < 1:
            raise ValueError("quantity must be at least 1")
        return v


class CartItemOut(BaseModel):
    id: int
    product_id: int
    quantity: int
    product: ProductOut

    model_config = {"from_attributes": True}


# ─── Orders & Checkout ───────────────────────────────────────────────────────

_INDIAN_PHONE_RE = re.compile(r"^[6-9]\d{9}$")
_INDIAN_PINCODE_RE = re.compile(r"^[1-9]\d{5}$")


class ShippingAddressInput(BaseModel):
    name: str
    phone: str
    address: str
    city: str
    state: str
    pincode: str

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not (2 <= len(cleaned) <= 100):
            raise ValueError("Full name must be between 2 and 100 characters")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = re.sub(r"[\s\-()]", "", (v or "").strip())
        if cleaned.startswith("+91"):
            cleaned = cleaned[3:]
        elif cleaned.startswith("91") and len(cleaned) == 12:
            cleaned = cleaned[2:]
        elif cleaned.startswith("0") and len(cleaned) == 11:
            cleaned = cleaned[1:]
        if not _INDIAN_PHONE_RE.match(cleaned):
            raise ValueError("Enter a valid 10-digit Indian mobile number starting with 6-9")
        return cleaned

    @field_validator("address")
    @classmethod
    def validate_address(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not (5 <= len(cleaned) <= 500):
            raise ValueError("Address must be between 5 and 500 characters")
        return cleaned

    @field_validator("city")
    @classmethod
    def validate_city(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not (2 <= len(cleaned) <= 100):
            raise ValueError("City must be between 2 and 100 characters")
        return cleaned

    @field_validator("state")
    @classmethod
    def validate_state(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not (2 <= len(cleaned) <= 100):
            raise ValueError("State must be between 2 and 100 characters")
        return cleaned

    @field_validator("pincode")
    @classmethod
    def validate_pincode(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not _INDIAN_PINCODE_RE.match(cleaned):
            raise ValueError("Enter a valid 6-digit Indian pincode")
        return cleaned


class SavedShippingAddressOut(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None


class QuoteLineOut(BaseModel):
    product_id: int
    name: str
    slug: Optional[str] = None
    image_url: Optional[str] = None
    quantity: int
    unit_price: Decimal
    line_total: Decimal
    stock: int


class QuoteIssueOut(BaseModel):
    product_id: int
    name: str
    reason: str
    requested: int
    available: int


class CheckoutQuoteOut(BaseModel):
    payment_method: str
    subtotal: Decimal
    shipping: Decimal
    tax: Decimal
    cod_fee: Decimal
    total: Decimal
    cod_available: bool
    cod_message: Optional[str] = None
    razorpay_enabled: bool = True
    can_checkout: bool
    lines: List[QuoteLineOut]
    issues: List[QuoteIssueOut]


class CheckoutRequest(BaseModel):
    shipping_name: str
    shipping_address: str
    shipping_city: str
    shipping_zip: str


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    product_name: Optional[str] = None
    product_image: Optional[str] = None
    product: Optional[ProductOut] = None

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    subtotal_amount: Decimal = Decimal("0.00")
    shipping_amount: Decimal = Decimal("0.00")
    tax_amount: Decimal = Decimal("0.00")
    cod_fee: Decimal = Decimal("0.00")
    total_amount: Decimal
    discount_amount: Decimal = Decimal("0.00")
    coupon_code: Optional[str] = None
    status: str
    order_status: str = "placed"
    payment_status: Optional[str] = "pending"
    payment_method: str = "razorpay"
    paid_at: Optional[datetime] = None
    stripe_payment_intent_id: Optional[str] = None
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    customer_email: Optional[str] = None
    shipping_name: Optional[str]
    shipping_phone: Optional[str] = None
    shipping_address: Optional[str]
    shipping_city: Optional[str]
    shipping_state: Optional[str] = None
    shipping_zip: Optional[str]
    created_at: datetime
    items: List[OrderItemOut]

    model_config = {"from_attributes": True}


# ─── Admin / Sales ────────────────────────────────────────────────────────────

class AllOrderOut(BaseModel):
    id: int
    total_amount: Decimal
    status: str
    shipping_name: Optional[str]
    shipping_city: Optional[str]
    created_at: datetime
    user_id: int
    item_count: int

    model_config = {"from_attributes": True}


class TopProduct(BaseModel):
    product_id: int
    product_name: str
    total_sold: int
    total_revenue: Decimal


class DailyRevenue(BaseModel):
    date: str
    revenue: Decimal
    orders: int


class SalesSummary(BaseModel):
    total_revenue: Decimal
    total_orders: int
    total_products: int
    total_users: int
    recent_orders: List[AllOrderOut]
    top_products: List[TopProduct]
    paid_orders_count: int = 0
    average_order_value: Decimal = Decimal("0.00")
    conversion_rate: float = 0.0
    low_stock_count: int = 0
    daily_revenue: List[DailyRevenue] = []


class AuditLogOut(BaseModel):
    id: int
    admin_id: int
    action: str
    target_type: str
    target_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminSettingsOut(BaseModel):
    currency: str
    free_shipping_threshold: Decimal
    flat_shipping_fee: Decimal
    tax_rate: Decimal
    cod_enabled: bool
    cod_fee: Decimal
    cod_max_order_value: Decimal
    razorpay_enabled: bool
    low_stock_default_threshold: int = 5
    environment: str


class AdminOrderSummaryOut(BaseModel):
    id: int
    user_id: int
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    shipping_phone: Optional[str] = None
    shipping_city: Optional[str] = None
    shipping_state: Optional[str] = None
    item_count: int
    total_amount: Decimal
    payment_method: str
    payment_status: str
    status: str
    order_status: str
    allowed_next_statuses: List[str] = []
    created_at: datetime


class AdminOrdersPageOut(BaseModel):
    items: List[AdminOrderSummaryOut]
    total: int
    page: int
    pages: int
    limit: int


class AdminOrderActivityOut(BaseModel):
    id: int
    admin_id: int
    admin_name: Optional[str] = None
    action: str
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime


class AdminOrderDetailOut(OrderOut):
    customer_name: Optional[str] = None
    allowed_next_statuses: List[str] = []
    can_refund: bool = False
    activity_log: List[AdminOrderActivityOut] = []


class AdminOrderStatusUpdateRequest(BaseModel):
    status: str


class AdminOrderRefundRequest(BaseModel):
    reason: Optional[str] = None


class AdminOrdersQueryParams(BaseModel):
    preset: Optional[Literal["today", "7d", "30d", "90d", "custom", "all"]] = "all"
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    status: str = "all"
    payment_method: Literal["all", "razorpay", "cod", "stripe"] = "all"
    payment_status: Literal["all", "pending", "paid", "failed", "refunded"] = "all"
    search: Optional[str] = None
    sort_by: Literal["date", "total"] = "date"
    sort_dir: Literal["asc", "desc"] = "desc"
    page: int = 1
    limit: int = 20

    @field_validator("status")
    @classmethod
    def validate_status_filter(cls, v: str) -> str:
        allowed = {
            "all",
            "placed",
            "confirmed",
            "shipped",
            "delivered",
            "cancelled",
            "draft",
            "awaiting_payment",
            "paid",
            "processing",
            "refunded",
        }
        cleaned = (v or "all").strip().lower()
        if cleaned not in allowed:
            raise ValueError(f"Invalid order status filter '{v}'")
        return cleaned

    @field_validator("page")
    @classmethod
    def validate_page(cls, v: int) -> int:
        if v < 1:
            raise ValueError("page must be >= 1")
        return v

    @field_validator("limit")
    @classmethod
    def validate_limit(cls, v: int) -> int:
        if v < 1 or v > 100:
            raise ValueError("limit must be between 1 and 100")
        return v

    @model_validator(mode="after")
    def validate_date_order(self) -> "AdminOrdersQueryParams":
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date cannot be after end_date")
        return self


class AdminProductSummaryOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    price: Decimal
    discount_price: Optional[Decimal] = None
    category: str
    brand: Optional[str] = None
    image_url: Optional[str] = None
    stock: int
    low_stock_threshold: int
    is_active: bool
    units_sold: int = 0
    revenue_generated: Decimal = Decimal("0.00")
    created_at: datetime


class AdminProductsPageOut(BaseModel):
    items: List[AdminProductSummaryOut]
    categories: List[str]
    total: int
    page: int
    pages: int
    limit: int


class AdminProductsQueryParams(BaseModel):
    search: Optional[str] = None
    category: str = "all"
    low_stock: bool = False
    low_stock_threshold: Optional[int] = None
    include_inactive: bool = True
    sort_by: Literal["id", "name", "price", "stock", "units_sold", "revenue"] = "id"
    sort_dir: Literal["asc", "desc"] = "asc"
    page: int = 1
    limit: int = 20

    @field_validator("low_stock_threshold")
    @classmethod
    def validate_low_stock_threshold(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and (v < 0 or v > 10000):
            raise ValueError("low_stock_threshold must be between 0 and 10000")
        return v

    @field_validator("page")
    @classmethod
    def validate_page(cls, v: int) -> int:
        if v < 1:
            raise ValueError("page must be >= 1")
        return v

    @field_validator("limit")
    @classmethod
    def validate_limit(cls, v: int) -> int:
        if v < 1 or v > 100:
            raise ValueError("limit must be between 1 and 100")
        return v


class AdminProductStockUpdateRequest(BaseModel):
    stock: int

    @field_validator("stock")
    @classmethod
    def validate_stock(cls, v: int) -> int:
        if v < 0:
            raise ValueError("stock must be >= 0")
        return v


class AdminCustomerSummaryOut(BaseModel):
    id: int
    name: str
    email: str
    joined_at: datetime
    order_count: int
    lifetime_value: Decimal
    last_order_at: Optional[datetime] = None
    segments: List[str]


class AdminCustomersPageOut(BaseModel):
    items: List[AdminCustomerSummaryOut]
    total: int
    page: int
    pages: int
    limit: int


class AdminCustomersQueryParams(BaseModel):
    search: Optional[str] = None
    segment: Literal["all", "new", "repeat", "vip", "inactive"] = "all"
    sort_by: Literal["joined", "ltv", "orders", "last_order"] = "ltv"
    sort_dir: Literal["asc", "desc"] = "desc"
    page: int = 1
    limit: int = 20

    @field_validator("page")
    @classmethod
    def validate_page(cls, v: int) -> int:
        if v < 1:
            raise ValueError("page must be >= 1")
        return v

    @field_validator("limit")
    @classmethod
    def validate_limit(cls, v: int) -> int:
        if v < 1 or v > 100:
            raise ValueError("limit must be between 1 and 100")
        return v


class AdminCustomerOrderItemOut(BaseModel):
    id: int
    total_amount: Decimal
    status: str
    order_status: str
    payment_status: str
    payment_method: str
    item_count: int
    created_at: datetime


class AdminCustomerDetailOut(AdminCustomerSummaryOut):
    orders: List[AdminCustomerOrderItemOut]


class OverviewQueryParams(BaseModel):
    preset: Literal["today", "7d", "30d", "90d", "custom"] = "30d"
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    low_stock_threshold: int = 5
    refresh: bool = False

    @field_validator("low_stock_threshold")
    @classmethod
    def validate_threshold(cls, v: int) -> int:
        if v < 1 or v > 500:
            raise ValueError("low_stock_threshold must be between 1 and 500")
        return v

    @model_validator(mode="after")
    def validate_date_order(self) -> "OverviewQueryParams":
        if self.start_date and self.end_date:
            if self.start_date > self.end_date:
                raise ValueError("start_date cannot be after end_date")
            if (self.end_date - self.start_date).days + 1 > 366:
                raise ValueError("Date range cannot exceed 366 days")
        return self


# ─── Pagination ───────────────────────────────────────────────────────────────

class ProductPage(BaseModel):
    items: List[ProductOut]
    total: int
    page: int
    pages: int
    limit: int


# ─── Payments (Stripe) ────────────────────────────────────────────────────────

class PaymentIntentCreate(BaseModel):
    order_id: int
    coupon_code: Optional[str] = None


class PaymentIntentResponse(BaseModel):
    client_secret: str
    payment_intent_id: str
    amount: int  # in cents
    discount_amount: Decimal = Decimal("0.00")
    publishable_key: str


class CheckoutWithPayment(BaseModel):
    shipping_name: str
    shipping_phone: Optional[str] = None
    shipping_address: str
    shipping_city: str
    shipping_state: Optional[str] = None
    shipping_zip: str
    # NOTE: payment_intent_id supplied here is NEVER used to mark an order paid.
    # It is stored for reference only; webhooks/verified signatures are the source of truth.
    payment_intent_id: Optional[str] = None
    coupon_code: Optional[str] = None


# ─── Payments (Razorpay) ─────────────────────────────────────────────────────

_IDEMPOTENCY_KEY_RE = re.compile(r"^[A-Za-z0-9_\-]{8,64}$")


class RazorpayCreateOrderRequest(BaseModel):
    shipping_address: ShippingAddressInput
    idempotency_key: Optional[str] = None

    @field_validator("idempotency_key")
    @classmethod
    def validate_idempotency_key(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            return None
        if not _IDEMPOTENCY_KEY_RE.match(cleaned):
            raise ValueError("Invalid idempotency_key format")
        return cleaned


class RazorpayCreateOrderResponse(BaseModel):
    order_id: int
    razorpay_order_id: str
    amount: int  # in paise (INR * 100)
    currency: str = "INR"
    key_id: str  # public RAZORPAY_KEY_ID only
    subtotal: Decimal
    shipping: Decimal
    tax: Decimal
    total: Decimal
    customer_name: str
    customer_email: str
    customer_phone: str


class RazorpayVerifyPaymentRequest(BaseModel):
    order_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str

    @field_validator("razorpay_order_id", "razorpay_payment_id", "razorpay_signature")
    @classmethod
    def non_empty_token(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not cleaned:
            raise ValueError("Razorpay verification field cannot be empty")
        return cleaned


class RazorpayVerifyPaymentResponse(BaseModel):
    verified: bool
    order_id: int
    order_status: str
    payment_status: str
    razorpay_order_id: str
    razorpay_payment_id: str
    total_amount: Decimal


# ─── Payments (Cash on Delivery) ─────────────────────────────────────────────

class CodOrderCreateRequest(BaseModel):
    shipping_address: ShippingAddressInput
    idempotency_key: Optional[str] = None

    @field_validator("idempotency_key")
    @classmethod
    def validate_idempotency_key(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            return None
        if not _IDEMPOTENCY_KEY_RE.match(cleaned):
            raise ValueError("Invalid idempotency_key format")
        return cleaned


class CodOrderResponse(OrderOut):
    @computed_field
    @property
    def order_id(self) -> int:
        return self.id


# ─── Coupons ─────────────────────────────────────────────────────────────────

class CouponCreate(BaseModel):
    code: str
    percent_off: Optional[Decimal] = None
    amount_off: Optional[Decimal] = None
    min_order_amount: Optional[Decimal] = None
    expires_at: Optional[datetime] = None
    max_uses: Optional[int] = None
    is_active: bool = True


class CouponOut(BaseModel):
    id: int
    code: str
    percent_off: Optional[Decimal] = None
    amount_off: Optional[Decimal] = None
    min_order_amount: Optional[Decimal] = None
    expires_at: Optional[datetime] = None
    max_uses: Optional[int] = None
    used_count: int
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CouponValidateRequest(BaseModel):
    code: str
    subtotal: Decimal


class CouponValidateResponse(BaseModel):
    valid: bool
    message: str
    code: Optional[str] = None
    discount_amount: Decimal = Decimal("0.00")
    final_total: Decimal


class OrderTrackingMilestoneOut(BaseModel):
    key: str
    label: str
    description: str
    state: str  # "completed" | "current" | "pending" | "cancelled"
    timestamp: Optional[datetime] = None


class OrderTrackingOut(BaseModel):
    order: OrderOut
    current_status: str
    current_stage_label: str
    is_cancelled: bool
    milestones: List[OrderTrackingMilestoneOut]
