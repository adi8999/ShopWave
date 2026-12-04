"""
backend/app/seed.py
Seed script — populates ShopWave with 8 categories and 64 realistic INR products
with verified, product-specific images loaded from backend/app/data/catalog.json
(DummyJSON, Open Library Covers, and Wikimedia Commons — zero picsum/placeholders).

Usage:
    cd backend
    python3 -m app.seed           # seeds only if empty
    python3 -m app.seed --force   # clears & re-seeds categories and products
"""
from decimal import Decimal
import json
import os
from pathlib import Path
import sys
from sqlalchemy.exc import IntegrityError
from app.database import SessionLocal
from app import models


def _load_catalog() -> tuple[list[dict], list[dict]]:
    here = Path(__file__).resolve().parent
    candidates = [
        here / "data" / "catalog.json",
        here.parent.parent / "data" / "catalog.json",
    ]
    catalog_path = next((p for p in candidates if p.exists()), None)
    if not catalog_path:
        raise FileNotFoundError(
            f"catalog.json not found in any expected path: {[str(c) for c in candidates]}"
        )

    raw = json.loads(catalog_path.read_text(encoding="utf-8"))
    categories = [
        {
            "name": c["name"],
            "slug": c["slug"],
            "image_url": c["image_url"],
            "description": c["description"],
        }
        for c in raw["categories"]
    ]
    products = [
        {
            "name": p["name"],
            "slug": p["slug"],
            "description": p["description"],
            "price": Decimal(str(p["price"])),
            "discount_price": (
                Decimal(str(p["discount_price"]))
                if p.get("discount_price") is not None
                else None
            ),
            "category": p["category"],
            "subcategory": p.get("subcategory"),
            "brand": p.get("brand"),
            "image_url": p["image_url"],
            "images": p.get("images") or [p["image_url"]],
            "tags": p.get("tags") or [],
            "stock": int(p.get("stock", 25)),
            "rating": Decimal(str(p.get("rating", "4.50"))),
            "review_count": int(p.get("review_count", 0)),
            "is_active": True,
        }
        for p in raw["products"]
    ]
    return categories, products


CATEGORIES, PRODUCTS = _load_catalog()


def seed(force: bool = False):
    db = SessionLocal()
    try:
        existing = db.query(models.Product).count()
        if existing > 0 and not force:
            print(f"ℹ️  Database already has {existing} products. Use --force to re-seed.")
        else:
            if force:
                # Clear FK-dependent tables first to avoid constraint violations
                for model_name in ("CartItem", "OrderItem", "Review", "WishlistItem", "ProductVariant"):
                    if hasattr(models, model_name):
                        db.query(getattr(models, model_name)).delete()
                db.flush()
                db.query(models.Product).delete()
                db.query(models.Category).delete()
                db.commit()
                print(f"🗑️  Cleared existing catalog ({existing} products and categories).")

            # 1. Seed categories with verified cover images
            cat_id_by_name: dict[str, int] = {}
            for c_data in CATEGORIES:
                existing_cat = (
                    db.query(models.Category)
                    .filter(models.Category.slug == c_data["slug"])
                    .first()
                )
                if not existing_cat:
                    existing_cat = models.Category(**c_data)
                    db.add(existing_cat)
                    db.flush()
                else:
                    existing_cat.image_url = c_data["image_url"]
                    existing_cat.description = c_data["description"]
                cat_id_by_name[existing_cat.name] = existing_cat.id
            db.commit()
            print(f"✅ Seeded {len(cat_id_by_name)} categories.")

            # 2. Seed 64 products with verified product-specific image_url + images[]
            try:
                for p in PRODUCTS:
                    data = dict(p)
                    data["category_id"] = cat_id_by_name.get(data["category"])
                    db.add(models.Product(**data))
                db.commit()
                print(f"✅ Seeded {len(PRODUCTS)} products across {len(CATEGORIES)} categories.")
            except IntegrityError:
                db.rollback()
                print("ℹ️  Products already seeded concurrently by another process.")

        # 3. Ensure optional admin & demo users if env vars are supplied
        from app.auth import hash_password

        admin_email = os.getenv("ADMIN_EMAIL", "admin@shopwave.com").strip().lower()
        admin_password = os.getenv("ADMIN_PASSWORD", "")
        if admin_password:
            try:
                admin = db.query(models.User).filter(models.User.email == admin_email).first()
                if not admin:
                    db.add(
                        models.User(
                            name="Admin",
                            email=admin_email,
                            hashed_password=hash_password(admin_password),
                            is_admin=True,
                            is_verified=True,
                        )
                    )
                    db.commit()
                    print(f"✅ Admin user created: {admin_email}")
            except IntegrityError:
                db.rollback()

        demo_email = os.getenv("DEMO_USER_EMAIL", "demo@shopwave.com").strip().lower()
        demo_password = os.getenv("DEMO_USER_PASSWORD", "")
        if demo_password:
            try:
                demo = db.query(models.User).filter(models.User.email == demo_email).first()
                if not demo:
                    db.add(
                        models.User(
                            name="Demo Shopper",
                            email=demo_email,
                            hashed_password=hash_password(demo_password),
                            is_admin=False,
                            is_verified=True,
                        )
                    )
                    db.commit()
                    print(f"✅ Demo user created: {demo_email}")
            except IntegrityError:
                db.rollback()

        # 4. Default coupons
        if hasattr(models, "Coupon"):
            default_coupons = [
                {"code": "SAVE10", "percent_off": Decimal("10.00"), "is_active": True},
                {"code": "WELCOME20", "percent_off": Decimal("20.00"), "is_active": True},
                {"code": "FLAT250", "amount_off": Decimal("250.00"), "is_active": True},
            ]
            try:
                for c_data in default_coupons:
                    if not db.query(models.Coupon).filter(models.Coupon.code == c_data["code"]).first():
                        db.add(models.Coupon(**c_data))
                db.commit()
            except IntegrityError:
                db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    force_flag = "--force" in sys.argv
    seed(force=force_flag)
