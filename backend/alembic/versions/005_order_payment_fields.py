"""005_order_payment_fields

Extend orders for Razorpay + Cash on Delivery checkout:
  - server-calculated breakdown: subtotal_amount, shipping_amount, tax_amount, cod_fee
  - payment_method, paid_at, idempotency_key
  - razorpay_order_id / razorpay_payment_id (unique) and razorpay_signature
  - contact + Indian shipping snapshot: customer_email, shipping_phone, shipping_state
Extend order_items with product_name / product_image snapshots.

Idempotent on PostgreSQL and SQLite; existing orders are backfilled
(subtotal = total, payment_method = 'stripe', item name/image from products).
"""

revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


ORDER_MONEY_COLUMNS = ("subtotal_amount", "shipping_amount", "tax_amount", "cod_fee")

ORDER_UNIQUE_INDEXES = {
    "ix_orders_idempotency_key": "idempotency_key",
    "ix_orders_razorpay_order_id": "razorpay_order_id",
    "ix_orders_razorpay_payment_id": "razorpay_payment_id",
}


def upgrade() -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"
    inspector = sa.inspect(bind)

    order_cols = {c["name"] for c in inspector.get_columns("orders")}
    order_indexes = {idx["name"] for idx in inspector.get_indexes("orders")}

    for col in ORDER_MONEY_COLUMNS:
        if col not in order_cols:
            op.add_column(
                "orders",
                sa.Column(col, sa.Numeric(12, 2), nullable=False, server_default="0"),
            )

    if "payment_method" not in order_cols:
        # Existing rows were created by the legacy Stripe flow
        op.add_column(
            "orders",
            sa.Column("payment_method", sa.String(20), nullable=False, server_default="stripe"),
        )
    if "paid_at" not in order_cols:
        op.add_column("orders", sa.Column("paid_at", sa.DateTime(), nullable=True))
    if "idempotency_key" not in order_cols:
        op.add_column("orders", sa.Column("idempotency_key", sa.String(64), nullable=True))
    if "razorpay_order_id" not in order_cols:
        op.add_column("orders", sa.Column("razorpay_order_id", sa.String(64), nullable=True))
    if "razorpay_payment_id" not in order_cols:
        op.add_column("orders", sa.Column("razorpay_payment_id", sa.String(64), nullable=True))
    if "razorpay_signature" not in order_cols:
        op.add_column("orders", sa.Column("razorpay_signature", sa.String(256), nullable=True))
    if "customer_email" not in order_cols:
        op.add_column("orders", sa.Column("customer_email", sa.String(255), nullable=True))
    if "shipping_phone" not in order_cols:
        op.add_column("orders", sa.Column("shipping_phone", sa.String(20), nullable=True))
    if "shipping_state" not in order_cols:
        op.add_column("orders", sa.Column("shipping_state", sa.String(100), nullable=True))

    # Unique indexes work on both dialects (SQLite cannot ALTER ADD CONSTRAINT UNIQUE)
    for idx_name, col in ORDER_UNIQUE_INDEXES.items():
        if idx_name not in order_indexes:
            op.create_index(idx_name, "orders", [col], unique=True)

    if not is_sqlite:
        existing_checks = {c["name"] for c in inspector.get_check_constraints("orders")}
        new_checks = {
            "ck_order_subtotal_nonneg": "subtotal_amount >= 0",
            "ck_order_shipping_nonneg": "shipping_amount >= 0",
            "ck_order_tax_nonneg": "tax_amount >= 0",
            "ck_order_cod_fee_nonneg": "cod_fee >= 0",
            "ck_order_payment_method_valid": "payment_method IN ('razorpay', 'cod', 'stripe')",
        }
        for name, condition in new_checks.items():
            if name not in existing_checks:
                op.create_check_constraint(name, "orders", condition)

    # Backfill: legacy orders charged items only, so subtotal == total
    bind.execute(sa.text(
        "UPDATE orders SET subtotal_amount = total_amount "
        "WHERE subtotal_amount = 0 AND total_amount > 0"
    ))

    item_cols = {c["name"] for c in inspector.get_columns("order_items")}
    if "product_name" not in item_cols:
        op.add_column("order_items", sa.Column("product_name", sa.String(255), nullable=True))
    if "product_image" not in item_cols:
        op.add_column("order_items", sa.Column("product_image", sa.String(500), nullable=True))

    bind.execute(sa.text(
        "UPDATE order_items SET "
        "product_name = (SELECT p.name FROM products p WHERE p.id = order_items.product_id), "
        "product_image = (SELECT p.image_url FROM products p WHERE p.id = order_items.product_id) "
        "WHERE product_name IS NULL"
    ))


def downgrade() -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"

    for col in ("product_image", "product_name"):
        try:
            op.drop_column("order_items", col)
        except Exception:
            pass

    if not is_sqlite:
        for name in (
            "ck_order_payment_method_valid",
            "ck_order_cod_fee_nonneg",
            "ck_order_tax_nonneg",
            "ck_order_shipping_nonneg",
            "ck_order_subtotal_nonneg",
        ):
            try:
                op.drop_constraint(name, "orders", type_="check")
            except Exception:
                pass

    for idx_name in ORDER_UNIQUE_INDEXES:
        try:
            op.drop_index(idx_name, table_name="orders")
        except Exception:
            pass

    for col in (
        "shipping_state", "shipping_phone", "customer_email",
        "razorpay_signature", "razorpay_payment_id", "razorpay_order_id",
        "idempotency_key", "paid_at", "payment_method",
        *ORDER_MONEY_COLUMNS,
    ):
        try:
            op.drop_column("orders", col)
        except Exception:
            pass
