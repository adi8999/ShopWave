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

from main import app  # noqa: E402, F401
