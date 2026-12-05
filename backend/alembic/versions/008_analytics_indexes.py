"""008_analytics_indexes

Add database indexes backing the Admin Analytics & KPI queries:
  • orders(created_at)                         – date-range scans across all KPIs
  • orders(status)                             – pending/action-needed & status filters
  • orders(payment_status)                     – paid revenue, AOV, and conversion filtering
  • orders(created_at, payment_status, status) – composite covering index for Overview KPIs
  • products(category)                         – category revenue aggregations
  • products(is_active, stock)                 – low-stock watchlist scans
  • users(created_at, role)                    – new customer counts per period

Idempotent on both PostgreSQL and SQLite.
"""

revision = "008"
down_revision = "007"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


INDEX_SPECS = [
    ("ix_orders_created_at", "orders", ["created_at"]),
    ("ix_orders_status", "orders", ["status"]),
    ("ix_orders_payment_status", "orders", ["payment_status"]),
    ("ix_orders_created_payment_status", "orders", ["created_at", "payment_status", "status"]),
    ("ix_products_category", "products", ["category"]),
    ("ix_products_active_stock", "products", ["is_active", "stock"]),
    ("ix_users_created_role", "users", ["created_at", "role"]),
]


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    table_indexes: dict[str, set[str]] = {}
    for _, table_name, _ in INDEX_SPECS:
        if table_name not in table_indexes:
            table_indexes[table_name] = {
                idx["name"] for idx in inspector.get_indexes(table_name)
            }

    for idx_name, table_name, columns in INDEX_SPECS:
        if idx_name not in table_indexes[table_name]:
            op.create_index(idx_name, table_name, columns)
            table_indexes[table_name].add(idx_name)


def downgrade() -> None:
    for idx_name, table_name, _ in reversed(INDEX_SPECS):
        if idx_name == "ix_products_category":
            continue
        try:
            op.drop_index(idx_name, table_name=table_name)
        except Exception:
            pass
