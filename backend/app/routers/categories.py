"""
categories.py – Category listing and single-category metadata endpoints.

Endpoints:
  • GET /api/categories        – All categories with active product counts
  • GET /api/categories/{slug} – Single category with available brands & subcategories
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=List[schemas.CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    """Return all categories with live active product counts."""
    rows = (
        db.query(
            models.Category,
            func.count(models.Product.id).label("product_count"),
        )
        .outerjoin(
            models.Product,
            (models.Product.category_id == models.Category.id)
            & (models.Product.is_active == True),
        )
        .group_by(models.Category.id)
        .order_by(models.Category.id.asc())
        .all()
    )
    return [
        schemas.CategoryOut(
            id=cat.id,
            name=cat.name,
            slug=cat.slug,
            image_url=cat.image_url,
            description=cat.description,
            product_count=int(count or 0),
        )
        for cat, count in rows
    ]


@router.get("/{slug}")
def get_category_by_slug(slug: str, db: Session = Depends(get_db)):
    """Return a single category by slug along with its active brands & subcategories."""
    cat = (
        db.query(models.Category)
        .filter(func.lower(models.Category.slug) == slug.strip().lower())
        .first()
    )
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    active_products_q = db.query(models.Product).filter(
        models.Product.is_active == True,
        (models.Product.category_id == cat.id)
        | (func.lower(models.Product.category) == cat.name.lower()),
    )
    product_count = active_products_q.count()
    brands = sorted({
        r[0]
        for r in active_products_q.with_entities(models.Product.brand).distinct().all()
        if r[0]
    })
    subcategories = sorted({
        r[0]
        for r in active_products_q.with_entities(models.Product.subcategory).distinct().all()
        if r[0]
    })

    return {
        "id": cat.id,
        "name": cat.name,
        "slug": cat.slug,
        "image_url": cat.image_url,
        "description": cat.description,
        "product_count": product_count,
        "brands": brands,
        "subcategories": subcategories,
    }
