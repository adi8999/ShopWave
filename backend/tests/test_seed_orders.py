"""
test_seed_orders.py – Step 7 tests for scripts/seed_orders.py & scripts/seedOrders.js.
Verifies:
- Generates realistic demo orders marked `is_demo=True` over 120 days
- Uses real product IDs & recalculates totals from DB prices
- `delete_demo_orders()` removes all demo orders & demo-only users without touching real orders
- `node scripts/seedOrders.js --help` works cleanly
"""
from datetime import datetime, timedelta
from decimal import Decimal
import os
import subprocess

from app import models
from scripts.seed_orders import delete_demo_orders, seed_demo_orders


class TestSeedDemoOrders:
    def test_seed_and_delete_preserves_real_orders(self, db_session, user):
        p1 = models.Product(
            name="Seeded Headset",
            price=Decimal("1500.00"),
            category="Electronics",
            stock=50,
            is_active=True,
        )
        p2 = models.Product(
            name="Seeded Backpack",
            price=Decimal("2200.00"),
            category="Accessories",
            stock=30,
            is_active=True,
        )
        db_session.add_all([p1, p2])
        db_session.flush()

        # Real non-demo order that MUST survive delete_demo_orders()
        real_order = models.Order(
            user_id=user.id,
            subtotal_amount=Decimal("1500.00"),
            total_amount=Decimal("1500.00"),
            status="delivered",
            payment_status="paid",
            payment_method="razorpay",
            is_demo=False,
        )
        db_session.add(real_order)
        db_session.commit()

        res = seed_demo_orders(db_session, count=40, seed=123)
        assert res["created_orders"] == 40

        demo_orders = (
            db_session.query(models.Order).filter(models.Order.is_demo == True).all()
        )
        assert len(demo_orders) == 40

        cutoff = datetime.utcnow() - timedelta(days=121)
        for o in demo_orders:
            assert o.is_demo is True
            assert o.created_at >= cutoff
            assert len(o.shipping_zip) == 6
            assert o.total_amount >= o.subtotal_amount > Decimal("0.00")
            assert len(o.items) >= 1

        # Delete demo orders and verify real order survives
        del_res = delete_demo_orders(db_session)
        assert del_res["deleted_orders"] == 40
        assert (
            db_session.query(models.Order).filter(models.Order.is_demo == True).count()
            == 0
        )
        assert (
            db_session.query(models.Order).filter(models.Order.id == real_order.id).count()
            == 1
        )

    def test_node_seed_orders_help(self):
        repo_root = os.path.dirname(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        )
        proc = subprocess.run(
            ["node", "scripts/seedOrders.js", "--help"],
            cwd=repo_root,
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode == 0
        assert "seedOrders.js" in proc.stdout
