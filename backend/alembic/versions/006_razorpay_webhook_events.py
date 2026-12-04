"""006_razorpay_webhook_events

Add razorpay_webhook_events table for idempotent Razorpay webhook processing
(duplicate webhook deliveries with the same event_id are skipped cleanly).

Idempotent on both PostgreSQL and SQLite.
"""

revision = "006"
down_revision = "005"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "razorpay_webhook_events" not in tables:
        op.create_table(
            "razorpay_webhook_events",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("event_id", sa.String(255), nullable=False),
            sa.Column("event_type", sa.String(100), nullable=False),
            sa.Column("razorpay_order_id", sa.String(64), nullable=True),
            sa.Column("razorpay_payment_id", sa.String(64), nullable=True),
            sa.Column(
                "processed_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.func.current_timestamp(),
            ),
        )

    existing_indexes = {
        idx["name"] for idx in inspector.get_indexes("razorpay_webhook_events")
    }
    if "ix_razorpay_webhook_events_id" not in existing_indexes:
        op.create_index(
            "ix_razorpay_webhook_events_id",
            "razorpay_webhook_events",
            ["id"],
        )
    if "ix_razorpay_webhook_events_event_id" not in existing_indexes:
        op.create_index(
            "ix_razorpay_webhook_events_event_id",
            "razorpay_webhook_events",
            ["event_id"],
            unique=True,
        )
    if "ix_razorpay_webhook_events_razorpay_order_id" not in existing_indexes:
        op.create_index(
            "ix_razorpay_webhook_events_razorpay_order_id",
            "razorpay_webhook_events",
            ["razorpay_order_id"],
        )


def downgrade() -> None:
    for idx in (
        "ix_razorpay_webhook_events_razorpay_order_id",
        "ix_razorpay_webhook_events_event_id",
        "ix_razorpay_webhook_events_id",
    ):
        try:
            op.drop_index(idx, table_name="razorpay_webhook_events")
        except Exception:
            pass

    try:
        op.drop_table("razorpay_webhook_events")
    except Exception:
        pass
