"""
test_categories_api.py – Tests for GET /api/categories, GET /api/categories/{slug},
enhanced GET /api/products filtering/sorting, and GET /api/products/{slug}.
"""
from decimal import Decimal
from app import models


def _seed_sample_catalog(db_session):
    c_elec = models.Category(
        name="Electronics",
        slug="electronics",
        image_url="https://picsum.photos/seed/cat-electronics/600/400",
        description="Tech & audio",
    )
    c_books = models.Category(
        name="Books",
        slug="books",
        image_url="https://picsum.photos/seed/cat-books/600/400",
        description="Bestsellers",
    )
    db_session.add_all([c_elec, c_books])
    db_session.flush()

    p1 = models.Product(
        name="Sony ANC Headphones",
        slug="sony-anc-headphones",
        description="Wireless noise canceling",
        price=Decimal("29990.00"),
        discount_price=Decimal("24990.00"),
        category="Electronics",
        category_id=c_elec.id,
        subcategory="Audio",
        brand="Sony",
        stock=10,
        rating=Decimal("4.80"),
        review_count=120,
        images=["https://picsum.photos/seed/sony/600/600"],
        tags=["audio", "anc"],
        is_active=True,
    )
    p2 = models.Product(
        name="Anker GaN Charger",
        slug="anker-gan-charger",
        description="Fast USB-C charger",
        price=Decimal("3999.00"),
        discount_price=Decimal("2999.00"),
        category="Electronics",
        category_id=c_elec.id,
        subcategory="Accessories",
        brand="Anker",
        stock=25,
        rating=Decimal("4.50"),
        review_count=80,
        is_active=True,
    )
    p3 = models.Product(
        name="Atomic Habits",
        slug="atomic-habits",
        description="Habit building guide",
        price=Decimal("799.00"),
        discount_price=Decimal("499.00"),
        category="Books",
        category_id=c_books.id,
        subcategory="Self-Help",
        brand="Penguin",
        stock=50,
        rating=Decimal("4.90"),
        review_count=500,
        is_active=True,
    )
    db_session.add_all([p1, p2, p3])
    db_session.commit()
    return c_elec, c_books, p1, p2, p3


class TestCategoriesAPI:
    def test_list_categories_includes_product_counts(self, client, db_session):
        _seed_sample_catalog(db_session)
        resp = client.get("/api/categories")
        assert resp.status_code == 200
        data = resp.json()
        by_slug = {c["slug"]: c for c in data}
        assert by_slug["electronics"]["product_count"] == 2
        assert by_slug["books"]["product_count"] == 1

    def test_get_category_by_slug_returns_brands_and_subcategories(self, client, db_session):
        _seed_sample_catalog(db_session)
        resp = client.get("/api/categories/electronics")
        assert resp.status_code == 200
        data = resp.json()
        assert data["name"] == "Electronics"
        assert set(data["brands"]) == {"Anker", "Sony"}
        assert set(data["subcategories"]) == {"Accessories", "Audio"}

        assert client.get("/api/categories/does-not-exist").status_code == 404


class TestProductsFilteringAndSlugAPI:
    def test_filter_by_category_slug_brand_subcategory_and_price_range(self, client, db_session):
        _seed_sample_catalog(db_session)

        r_cat = client.get("/api/products?category=electronics")
        assert r_cat.status_code == 200
        assert r_cat.json()["total"] == 2
        assert all(p["category"] == "Electronics" for p in r_cat.json()["items"])

        r_brand = client.get("/api/products?category=electronics&brand=Sony")
        assert r_brand.status_code == 200
        assert r_brand.json()["total"] == 1
        assert r_brand.json()["items"][0]["slug"] == "sony-anc-headphones"

        r_price = client.get("/api/products?minPrice=1000&maxPrice=5000&sort=price-asc")
        assert r_price.status_code == 200
        assert r_price.json()["total"] == 1
        assert r_price.json()["items"][0]["slug"] == "anker-gan-charger"

        r_search = client.get("/api/products?search=Atomic&sort=rating")
        assert r_search.status_code == 200
        assert r_search.json()["total"] == 1
        assert r_search.json()["items"][0]["slug"] == "atomic-habits"

    def test_get_product_by_slug_and_id_and_related(self, client, db_session):
        _, _, p1, p2, _ = _seed_sample_catalog(db_session)

        r_slug = client.get("/api/products/sony-anc-headphones")
        assert r_slug.status_code == 200
        assert r_slug.json()["id"] == p1.id

        r_id = client.get(f"/api/products/{p1.id}")
        assert r_id.status_code == 200
        assert r_id.json()["slug"] == "sony-anc-headphones"

        r_rel = client.get("/api/products/sony-anc-headphones/related")
        assert r_rel.status_code == 200
        rel_slugs = [p["slug"] for p in r_rel.json()]
        assert rel_slugs == [p2.slug]

        assert client.get("/api/products/non-existent-slug").status_code == 404
