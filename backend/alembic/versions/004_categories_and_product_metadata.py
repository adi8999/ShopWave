"""004_categories_and_product_metadata

Add categories table and extend products with slug, discount_price, images,
category_id, subcategory, brand, and tags. Backfills existing rows safely.
"""

revision = "004"
down_revision = "003"
branch_labels = None
depends_on = None

import re
from datetime import datetime
from alembic import op
import sqlalchemy as sa


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "item"


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "categories" not in existing_tables:
        op.create_table(
            "categories",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(100), nullable=False, unique=True),
            sa.Column("slug", sa.String(120), nullable=False, unique=True, index=True),
            sa.Column("image_url", sa.String(500), nullable=True),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    prod_cols = {c["name"] for c in inspector.get_columns("products")}
    prod_indexes = {idx["name"] for idx in inspector.get_indexes("products")}

    if "slug" not in prod_cols:
        op.add_column("products", sa.Column("slug", sa.String(255), nullable=True))
    if "discount_price" not in prod_cols:
        op.add_column("products", sa.Column("discount_price", sa.Numeric(12, 2), nullable=True))
    if "category_id" not in prod_cols:
        op.add_column("products", sa.Column("category_id", sa.Integer(), nullable=True))
    if "subcategory" not in prod_cols:
        op.add_column("products", sa.Column("subcategory", sa.String(100), nullable=True))
    if "brand" not in prod_cols:
        op.add_column("products", sa.Column("brand", sa.String(100), nullable=True))
    if "images" not in prod_cols:
        op.add_column("products", sa.Column("images", sa.JSON(), nullable=True))
    if "tags" not in prod_cols:
        op.add_column("products", sa.Column("tags", sa.JSON(), nullable=True))

    if "ix_products_slug" not in prod_indexes:
        op.create_index("ix_products_slug", "products", ["slug"], unique=True)
    if "ix_products_category_id" not in prod_indexes:
        op.create_index("ix_products_category_id", "products", ["category_id"])
    if "ix_products_subcategory" not in prod_indexes:
        op.create_index("ix_products_subcategory", "products", ["subcategory"])
    if "ix_products_brand" not in prod_indexes:
        op.create_index("ix_products_brand", "products", ["brand"])

    # Backfill categories and slugs for any existing products
    rows = bind.execute(sa.text("SELECT id, name, category, slug FROM products")).fetchall()
    cat_map: dict[str, int] = {}
    existing_cats = bind.execute(sa.text("SELECT id, name FROM categories")).fetchall()
    for cid, cname in existing_cats:
        cat_map[cname] = cid

    now = datetime.utcnow()
    for pid, pname, pcat, pslug in rows:
        if pcat and pcat not in cat_map:
            cslug = _slugify(pcat)
            bind.execute(
                sa.text(
                    "INSERT INTO categories (name, slug, image_url, description, created_at) "
                    "VALUES (:name, :slug, :img, :desc, :created_at)"
                ),
                {
                    "name": pcat,
                    "slug": cslug,
                    "img": f"https://picsum.photos/seed/cat-{cslug}/600/400",
                    "desc": f"Explore curated {pcat} products on ShopWave.",
                    "created_at": now,
                },
            )
            cid = bind.execute(
                sa.text("SELECT id FROM categories WHERE slug = :slug"), {"slug": cslug}
            ).scalar()
            cat_map[pcat] = cid

        new_slug = pslug or f"{_slugify(pname)}-{pid}"
        bind.execute(
            sa.text("UPDATE products SET slug = :slug, category_id = :cid WHERE id = :id"),
            {"slug": new_slug, "cid": cat_map.get(pcat), "id": pid},
        )


def downgrade() -> None:
    for idx in ("ix_products_brand", "ix_products_subcategory", "ix_products_category_id", "ix_products_slug"):
        try:
            op.drop_index(idx, table_name="products")
        except Exception:
            pass
    for col in ("tags", "images", "brand", "subcategory", "category_id", "discount_price", "slug"):
        try:
            op.drop_column("products", col)
        except Exception:
            pass
    op.drop_table("categories")
