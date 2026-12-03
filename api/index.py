"""
api/index.py – Vercel Python Serverless entry point for ShopWave FastAPI backend.

Mounts backend/main.py's FastAPI `app` so Vercel routes /api/* and /health
directly to FastAPI without requiring a separate server.
"""
import os
import sys

# Add backend/ to Python path so `from app...` imports work cleanly
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.database import Base, IS_VERCEL, engine, is_sqlite  # noqa: E402
from main import app  # noqa: E402, F401

# When running on Vercel without a hosted DATABASE_URL (falling back to ephemeral
# /tmp/shopwave.db SQLite), ensure tables exist and seed the catalog on cold start
# so /api/categories and /api/products return data immediately instead of 500.
# Production PostgreSQL databases (is_sqlite == False) are never auto-modified here;
# run `alembic upgrade head` and `python3 -m app.seed --force` against them instead.
if IS_VERCEL and is_sqlite:
    from app import models  # noqa: F401, E402
    from app.seed import seed  # noqa: E402

    Base.metadata.create_all(bind=engine)
    seed(force=False)
