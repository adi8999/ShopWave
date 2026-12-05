"""009_analytics_events_table

Create the lightweight analytics_events table used to track storefront
checkout funnel progression:
  cart_created -> checkout_started -> payment_initiated -> payment_success
"""

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "analytics_events" not in inspector.get_table_names():
        op.create_table(
            "analytics_events",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=True),
            sa.Column("event_type", sa.String(length=40), nullable=False),
            sa.Column("event_metadata", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_analytics_events_user_id", "analytics_events", ["user_id"])
        op.create_index("ix_analytics_events_order_id", "analytics_events", ["order_id"])
        op.create_index("ix_analytics_events_event_type", "analytics_events", ["event_type"])
        op.create_index("ix_analytics_events_created_at", "analytics_events", ["created_at"])
        op.create_index(
            "ix_analytics_events_type_created",
            "analytics_events",
            ["event_type", "created_at"],
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "analytics_events" in inspector.get_table_names():
        op.drop_table("analytics_events")
