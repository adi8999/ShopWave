"""
test_admin_rbac.py – Step 1 tests for User.role ('customer' | 'admin'),
AdminRBACMiddleware + handler-level get_admin_user enforcement (401 logged out,
403 customer, 200 admin), and scripts/makeAdmin.js / make_admin.py promotion & revocation.
"""
import os
import subprocess
import tempfile
import pytest

from app import models
from app.auth import hash_password
from scripts.make_admin import set_user_role
from tests.conftest import auth_headers, get_token


ADMIN_ENDPOINTS = [
    ("GET", "/api/admin/me"),
    ("GET", "/api/admin/settings"),
    ("GET", "/api/admin/sales"),
    ("GET", "/api/admin/products"),
    ("GET", "/api/admin/orders"),
    ("GET", "/api/admin/low-stock"),
    ("GET", "/api/admin/audit-logs"),
]


class TestUserRoleAndServerRBAC:
    def test_signup_defaults_to_customer_role(self, client):
        resp = client.post(
            "/api/auth/signup",
            json={
                "name": "Priya Nair",
                "email": "priya.rbac@test.com",
                "password": "Password123!",
            },
        )
        assert resp.status_code == 201, resp.text
        user_payload = resp.json()["user"]
        assert user_payload["role"] == "customer"
        assert user_payload["is_admin"] is False

    @pytest.mark.parametrize("method,path", ADMIN_ENDPOINTS)
    def test_logged_out_requests_receive_401(self, client, method, path):
        resp = client.request(method, path)
        assert resp.status_code == 401

        bad_token_resp = client.request(
            method, path, headers={"Authorization": "Bearer invalid.jwt.token"}
        )
        assert bad_token_resp.status_code == 401

    @pytest.mark.parametrize("method,path", ADMIN_ENDPOINTS)
    def test_customer_requests_receive_403(self, client, user, method, path):
        assert user.role == "customer"
        token = get_token(client, user.email, "Password123!")
        resp = client.request(method, path, headers=auth_headers(token))
        assert resp.status_code == 403
        assert resp.json()["detail"] == "Admin access required"

    def test_admin_can_access_admin_me_and_settings(self, client, admin):
        assert admin.role == "admin"
        assert admin.is_admin is True
        token = get_token(client, admin.email, "AdminPass123!")

        me_resp = client.get("/api/admin/me", headers=auth_headers(token))
        assert me_resp.status_code == 200
        assert me_resp.json()["role"] == "admin"

        settings_resp = client.get("/api/admin/settings", headers=auth_headers(token))
        assert settings_resp.status_code == 200
        assert settings_resp.json()["currency"] == "INR"


class TestMakeAdminPromotionAndRevocation:
    def test_promote_and_revoke_updates_role_audit_log_and_invalidates_jwt(
        self, client, user, db_session
    ):
        # Customer initially gets 403
        cust_token = get_token(client, user.email, "Password123!")
        assert client.get("/api/admin/me", headers=auth_headers(cust_token)).status_code == 403

        # Promote via set_user_role
        promoted = set_user_role(db_session, user.email, make_admin=True)
        assert promoted.role == "admin"
        assert promoted.is_admin is True

        # Old pre-promotion token had lower token_version -> rejected with 401
        assert client.get("/api/admin/me", headers=auth_headers(cust_token)).status_code == 401

        # Fresh login as promoted admin succeeds with 200
        admin_token = get_token(client, user.email, "Password123!")
        me_ok = client.get("/api/admin/me", headers=auth_headers(admin_token))
        assert me_ok.status_code == 200
        assert me_ok.json()["role"] == "admin"

        # Audit log recorded promotion
        audit = (
            db_session.query(models.AuditLog)
            .filter(models.AuditLog.action == "promote_admin", models.AuditLog.target_id == str(user.id))
            .first()
        )
        assert audit is not None

        # Revoke admin role -> bumps token_version so admin_token is immediately invalidated
        demoted = set_user_role(db_session, user.email, make_admin=False)
        assert demoted.role == "customer"
        assert demoted.is_admin is False
        assert client.get("/api/admin/me", headers=auth_headers(admin_token)).status_code == 401

    def test_node_make_admin_js_cli_promotes_user_in_database(self):
        repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
        script_path = os.path.join(repo_root, "scripts", "makeAdmin.js")

        with tempfile.NamedTemporaryFile(suffix=".db") as tmp:
            db_url = f"sqlite:///{tmp.name}"
            from sqlalchemy import create_engine
            from sqlalchemy.orm import sessionmaker
            from app.database import Base

            eng = create_engine(db_url, connect_args={"check_same_thread": False})
            Base.metadata.create_all(bind=eng)
            Session = sessionmaker(bind=eng)
            with Session() as s:
                s.add(
                    models.User(
                        name="CLI Target",
                        email="cli.owner@shopwave.in",
                        hashed_password=hash_password("Password123!"),
                    )
                )
                s.commit()

            env = os.environ.copy()
            env["DATABASE_URL"] = db_url
            proc = subprocess.run(
                ["node", script_path, "cli.owner@shopwave.in"],
                cwd=repo_root,
                env=env,
                capture_output=True,
                text=True,
            )
            assert proc.returncode == 0, f"stdout={proc.stdout}\nstderr={proc.stderr}"
            assert "Promoted to admin" in proc.stdout

            with Session() as s:
                u = s.query(models.User).filter(models.User.email == "cli.owner@shopwave.in").first()
                assert u is not None
                assert u.role == "admin"
                assert u.is_admin is True
