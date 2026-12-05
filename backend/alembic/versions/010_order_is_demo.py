"""010_order_is_demo

Add `is_demo` boolean flag to `orders` so demo/seeded orders can be cleanly
identified and deleted with a single command (`node scripts/seedOrders.js --delete`).
"""

revision = "010"
down_revision = "009"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    cols = {c["name"] for c in inspector.get_columns("orders")}
    if "is_demo" not in cols:
        op.add_column(
            "orders",
            sa.Column(
                "is_demo",
                sa.Boolean(),
                nullable=False,
                server_default=sa.false(),
            ),
        )
        op.create_index("ix_orders_is_demo", "orders", ["is_demo"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    cols = {c["name"] for c in inspector.get_columns("orders")}
    if "is_demo" in cols:
        op.drop_index("ix_orders_is_demo", table_name="orders")
        op.drop_column("orders", "is_demo")
