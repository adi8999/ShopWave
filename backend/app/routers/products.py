import hashlib
import json
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db, cache_get, cache_set, cache_invalidate_pattern
from app.security.rate_limit import search_limiter
from app.security.sanitize import sanitize_search_query

router = APIRouter(prefix="/api/products", tags=["products"])


def _make_cache_key(**kwargs) -> str:
    raw = json.dumps(kwargs, sort_keys=True, default=str)
    digest = hashlib.md5(raw.encode()).hexdigest()
    return f"products:{digest}"


def _resolve_product(db: Session, identifier: str) -> Optional[models.Product]:
    """Look up an active product by numeric ID or slug."""
    base_q = db.query(models.Product).filter(models.Product.is_active == True)
    if identifier.isdigit():
        return base_q.filter(models.Product.id == int(identifier)).first()
    return base_q.filter(func.lower(models.Product.slug) == identifier.strip().lower()).first()


@router.get("", response_model=schemas.ProductPage)
def list_products(
    request: Request,
    q: Optional[str] = Query(None, description="Search by name, description, brand, or subcategory"),
    search: Optional[str] = Query(None, description="Alias for q"),
    category: Optional[str] = Query(None, description="Category slug or exact category name"),
    subcategory: Optional[str] = Query(None),
    brand: Optional[str] = Query(None),
    min_price: Optional[Decimal] = Query(None, ge=0),
    max_price: Optional[Decimal] = Query(None, ge=0),
    minPrice: Optional[Decimal] = Query(None, ge=0, description="Alias for min_price"),
    maxPrice: Optional[Decimal] = Query(None, ge=0, description="Alias for max_price"),
    min_rating: Optional[Decimal] = Query(None, ge=0, le=5),
    minRating: Optional[Decimal] = Query(None, ge=0, le=5, description="Alias for min_rating"),
    in_stock: Optional[bool] = Query(None),
    sort_by: Optional[str] = Query(
        None,
        description="price_asc | price_desc | rating_desc | newest",
    ),
    sort: Optional[str] = Query(
        None,
        description="price-asc | price-desc | rating | newest",
    ),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _rl: None = Depends(search_limiter),
):
    effective_q = search if search is not None else q
    effective_min_price = minPrice if minPrice is not None else min_price
    effective_max_price = maxPrice if maxPrice is not None else max_price
    effective_min_rating = minRating if minRating is not None else min_rating
    effective_sort = (sort or sort_by or "newest").strip().lower()

    if (
        effective_min_price is not None
        and effective_max_price is not None
        and effective_min_price > effective_max_price
    ):
        raise HTTPException(status_code=400, detail="min_price cannot be greater than max_price")

    cache_key = _make_cache_key(
        q=effective_q,
        category=category,
        subcategory=subcategory,
        brand=brand,
        min_price=effective_min_price,
        max_price=effective_max_price,
        min_rating=effective_min_rating,
        in_stock=in_stock,
        sort=effective_sort,
        page=page,
        limit=limit,
    )
    cached = cache_get(cache_key)
    if cached:
        return cached

    query = db.query(models.Product).filter(models.Product.is_active == True)

    if effective_q:
        try:
            clean_q = sanitize_search_query(effective_q)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid search query.")
        pattern = f"%{clean_q}%"
        query = query.filter(
            or_(
                models.Product.name.ilike(pattern),
                models.Product.description.ilike(pattern),
                models.Product.brand.ilike(pattern),
                models.Product.subcategory.ilike(pattern),
                models.Product.category.ilike(pattern),
            )
        )

    if category:
        cat_clean = category.strip().lower()
        cat_row = (
            db.query(models.Category)
            .filter(
                or_(
                    func.lower(models.Category.slug) == cat_clean,
                    func.lower(models.Category.name) == cat_clean,
                )
            )
            .first()
        )
        if cat_row:
            query = query.filter(
                or_(
                    models.Product.category_id == cat_row.id,
                    func.lower(models.Product.category) == cat_row.name.lower(),
                )
            )
        else:
            query = query.filter(func.lower(models.Product.category) == cat_clean)

    if subcategory:
        query = query.filter(func.lower(models.Product.subcategory) == subcategory.strip().lower())

    if brand:
        query = query.filter(func.lower(models.Product.brand) == brand.strip().lower())

    effective_price_expr = func.coalesce(models.Product.discount_price, models.Product.price)
    if effective_min_price is not None:
        query = query.filter(effective_price_expr >= effective_min_price)
    if effective_max_price is not None:
        query = query.filter(effective_price_expr <= effective_max_price)
    if effective_min_rating is not None:
        query = query.filter(models.Product.rating >= effective_min_rating)
    if in_stock is True:
        query = query.filter(models.Product.stock > 0)
    elif in_stock is False:
        query = query.filter(models.Product.stock == 0)

    sort_map = {
        "price_asc":   effective_price_expr.asc(),
        "price-asc":   effective_price_expr.asc(),
        "price_desc":  effective_price_expr.desc(),
        "price-desc":  effective_price_expr.desc(),
        "rating_desc": models.Product.rating.desc(),
        "rating":      models.Product.rating.desc(),
        "newest":      models.Product.created_at.desc(),
    }
    query = query.order_by(sort_map.get(effective_sort, models.Product.created_at.desc()))

    total = query.count()
    pages = max(1, (total + limit - 1) // limit)
    page = min(page, pages)
    offset = (page - 1) * limit

    items = query.offset(offset).limit(limit).all()

    result = schemas.ProductPage(
        items=items,
        total=total,
        page=page,
        pages=pages,
        limit=limit,
    )
    cache_set(cache_key, result.model_dump(mode="json"), ttl=60)
    return result


@router.get("/categories")
def list_product_category_names(db: Session = Depends(get_db)):
    """Backwards-compatible list of active category names."""
    rows = (
        db.query(models.Product.category)
        .filter(models.Product.is_active == True)
        .distinct()
        .all()
    )
    return [r[0] for r in rows]


@router.get("/{identifier}/related", response_model=List[schemas.ProductOut])
def list_related_products(
    identifier: str,
    limit: int = Query(4, ge=1, le=12),
    db: Session = Depends(get_db),
):
    """Return active products in the same category, excluding the current product."""
    product = _resolve_product(db, identifier)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    q = db.query(models.Product).filter(
        models.Product.is_active == True,
        models.Product.id != product.id,
    )
    if product.category_id is not None:
        q = q.filter(
            or_(
                models.Product.category_id == product.category_id,
                func.lower(models.Product.category) == product.category.lower(),
            )
        )
    else:
        q = q.filter(func.lower(models.Product.category) == product.category.lower())

    return q.order_by(models.Product.rating.desc()).limit(limit).all()


@router.get("/{identifier}/variants", response_model=List[schemas.ProductVariantOut])
def list_product_variants(identifier: str, db: Session = Depends(get_db)):
    product = _resolve_product(db, identifier)
    if not product:
        return []
    return (
        db.query(models.ProductVariant)
        .filter(models.ProductVariant.product_id == product.id)
        .all()
    )


@router.get("/{identifier}/reviews", response_model=List[schemas.ReviewOut])
def list_product_reviews(identifier: str, db: Session = Depends(get_db)):
    product = _resolve_product(db, identifier)
    if not product:
        return []
    return (
        db.query(models.Review)
        .filter(models.Review.product_id == product.id)
        .order_by(models.Review.created_at.desc())
        .all()
    )


@router.post("/{identifier}/reviews", response_model=schemas.ReviewOut, status_code=201)
def create_product_review(
    identifier: str,
    payload: schemas.ReviewCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = _resolve_product(db, identifier)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    existing = (
        db.query(models.Review)
        .filter(
            models.Review.product_id == product.id,
            models.Review.user_id == current_user.id,
        )
        .first()
    )
    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment
        review = existing
    else:
        review = models.Review(
            product_id=product.id,
            user_id=current_user.id,
            rating=payload.rating,
            comment=payload.comment,
        )
        db.add(review)

    db.flush()

    agg = (
        db.query(
            func.avg(models.Review.rating),
            func.count(models.Review.id),
        )
        .filter(models.Review.product_id == product.id)
        .first()
    )
    if agg and agg[1]:
        product.rating = round(Decimal(str(agg[0])), 2)
        product.review_count = int(agg[1])

    db.commit()
    db.refresh(review)
    cache_invalidate_pattern("products:*")
    return review


@router.get("/{identifier}", response_model=schemas.ProductOut)
def get_product(identifier: str, db: Session = Depends(get_db)):
    """Return a single active product by numeric ID or URL slug."""
    product = _resolve_product(db, identifier)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product
