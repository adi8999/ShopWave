"""007_user_role_field

Add `role` column ('customer' | 'admin', default 'customer') to `users` for
explicit role-based access control, backfill existing `is_admin` accounts, and
add index + PostgreSQL CHECK constraint.

Idempotent on both PostgreSQL and SQLite.
"""

revision = "007"
down_revision = "006"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"
    inspector = sa.inspect(bind)

    user_cols = {c["name"] for c in inspector.get_columns("users")}
    user_indexes = {idx["name"] for idx in inspector.get_indexes("users")}

    if "role" not in user_cols:
        op.add_column(
            "users",
            sa.Column(
                "role",
                sa.String(20),
                nullable=False,
                server_default="customer",
            ),
        )

    if "ix_users_role" not in user_indexes:
        op.create_index("ix_users_role", "users", ["role"])

    if not is_sqlite:
        existing_checks = {c["name"] for c in inspector.get_check_constraints("users")}
        if "ck_user_role_valid" not in existing_checks:
            op.create_check_constraint(
                "ck_user_role_valid",
                "users",
                "role IN ('customer', 'admin')",
            )

    if is_sqlite:
        bind.execute(sa.text("UPDATE users SET role = 'admin' WHERE is_admin = 1"))
    else:
        bind.execute(sa.text("UPDATE users SET role = 'admin' WHERE is_admin IS TRUE"))


def downgrade() -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"

    if not is_sqlite:
        try:
            op.drop_constraint("ck_user_role_valid", "users", type_="check")
        except Exception:
            pass

    try:
        op.drop_index("ix_users_role", table_name="users")
    except Exception:
        pass

    try:
        op.drop_column("users", "role")
    except Exception:
        pass
