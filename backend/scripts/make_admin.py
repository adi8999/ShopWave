"""
backend/scripts/make_admin.py
─────────────────────────────
Promotes (or revokes with --revoke) an existing ShopWave user by email.
Updates both `role` ('admin' | 'customer') and `is_admin`, bumps `token_version`
so old JWTs reflect the role change immediately, and records an AuditLog entry.
"""
from __future__ import annotations

import argparse
import os
import sys
from typing import Optional

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

# Provide a fallback SECRET_KEY if running one-off CLI against DATABASE_URL without .env
os.environ.setdefault("SECRET_KEY", "cli-make-admin-fallback-key-minimum-32-chars")

from sqlalchemy import func  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app import models  # noqa: E402
from app.database import SessionLocal  # noqa: E402


def set_user_role(db: Session, email: str, make_admin: bool = True) -> models.User:
    cleaned_email = (email or "").strip().lower()
    if not cleaned_email or "@" not in cleaned_email:
        raise ValueError("Please provide a valid user email address.")

    user: Optional[models.User] = (
        db.query(models.User)
        .filter(func.lower(models.User.email) == cleaned_email)
        .first()
    )
    if not user:
        raise LookupError(f"No user found with email '{cleaned_email}'. Register the account first.")

    previous_role = user.role or ("admin" if user.is_admin else "customer")
    new_role = "admin" if make_admin else "customer"

    user.role = new_role
    user.is_admin = make_admin
    user.token_version = int(user.token_version or 0) + 1

    db.add(
        models.AuditLog(
            admin_id=user.id,
            action="promote_admin" if make_admin else "revoke_admin",
            target_type="user",
            target_id=str(user.id),
            details=f"CLI makeAdmin: role {previous_role} -> {new_role} ({user.email})",
            ip_address="cli-local",
        )
    )
    db.commit()
    db.refresh(user)
    return user


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Promote or revoke ShopWave admin access by email.")
    parser.add_argument("email", nargs="?", help="Email address of the user to promote")
    parser.add_argument("--email", dest="email_flag", help="Email address of the user to promote")
    parser.add_argument(
        "--revoke",
        action="store_true",
        help="Demote user back to 'customer' role and invalidate active sessions",
    )
    args = parser.parse_args(argv)

    target_email = args.email_flag or args.email
    if not target_email:
        parser.print_help(sys.stderr)
        return 2

    db = SessionLocal()
    try:
        updated = set_user_role(db, target_email, make_admin=not args.revoke)
        verb = "Revoked admin role from" if args.revoke else "Promoted to admin:"
        print(
            f"✅ {verb} {updated.email} (id={updated.id}, name={updated.name!r}, "
            f"role={updated.role!r}, is_admin={updated.is_admin})"
        )
        return 0
    except (ValueError, LookupError) as exc:
        print(f"❌ {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
