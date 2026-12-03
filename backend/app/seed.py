"""
Seed script — populates ShopWave with 8 categories and 64 realistic products
(8 products per category, priced in INR) plus optional demo/admin accounts and coupons.

Usage:
    cd backend
    python3 -m app.seed           # seeds only if empty
    python3 -m app.seed --force   # clears & re-seeds categories and products
"""
from decimal import Decimal
import os
import sys
from sqlalchemy.exc import IntegrityError
from app.database import SessionLocal
from app import models


CATEGORIES = [
    {
        "name": "Electronics",
        "slug": "electronics",
        "image_url": "https://picsum.photos/seed/cat-electronics/800/500",
        "description": "Headphones, smartphones, wearables, laptops, and everyday tech accessories.",
    },
    {
        "name": "Fashion",
        "slug": "fashion",
        "image_url": "https://picsum.photos/seed/cat-fashion/800/500",
        "description": "Modern apparel, footwear, ethnic wear, and everyday accessories.",
    },
    {
        "name": "Home & Kitchen",
        "slug": "home-kitchen",
        "image_url": "https://picsum.photos/seed/cat-home-kitchen/800/500",
        "description": "Smart kitchen appliances, cookware, lighting, and home organization essentials.",
    },
    {
        "name": "Beauty",
        "slug": "beauty",
        "image_url": "https://picsum.photos/seed/cat-beauty/800/500",
        "description": "Skincare serums, sunscreens, haircare, and personal grooming favorites.",
    },
    {
        "name": "Sports",
        "slug": "sports",
        "image_url": "https://picsum.photos/seed/cat-sports/800/500",
        "description": "Fitness gear, yoga mats, cricket & badminton equipment, and outdoor essentials.",
    },
    {
        "name": "Books",
        "slug": "books",
        "image_url": "https://picsum.photos/seed/cat-books/800/500",
        "description": "Bestselling fiction, technology, finance, self-improvement, and classics.",
    },
    {
        "name": "Toys",
        "slug": "toys",
        "image_url": "https://picsum.photos/seed/cat-toys/800/500",
        "description": "STEM building kits, board games, puzzles, and creative play sets for all ages.",
    },
    {
        "name": "Grocery",
        "slug": "grocery",
        "image_url": "https://picsum.photos/seed/cat-grocery/800/500",
        "description": "Artisanal coffee, cold-pressed oils, organic grains, teas, and healthy snacks.",
    },
]


def _make_product(
    *,
    name: str,
    slug: str,
    description: str,
    price: int,
    discount_price: int | None,
    category: str,
    subcategory: str,
    brand: str,
    stock: int,
    rating: str,
    review_count: int,
    tags: list[str],
) -> dict:
    return {
        "name": name,
        "slug": slug,
        "description": description,
        "price": Decimal(str(price)),
        "discount_price": Decimal(str(discount_price)) if discount_price else None,
        "category": category,
        "subcategory": subcategory,
        "brand": brand,
        "image_url": f"https://picsum.photos/seed/{slug}/600/600",
        "images": [
            f"https://picsum.photos/seed/{slug}/800/800",
            f"https://picsum.photos/seed/{slug}-alt1/800/800",
            f"https://picsum.photos/seed/{slug}-alt2/800/800",
        ],
        "tags": tags,
        "stock": stock,
        "rating": Decimal(rating),
        "review_count": review_count,
        "is_active": True,
    }


PRODUCTS = [
    # ── Electronics (8) ───────────────────────────────────────────────────────
    _make_product(
        name="Sony WH-1000XM5 Wireless ANC Headphones",
        slug="sony-wh-1000xm5-anc-headphones",
        description="Industry-leading dual-processor active noise cancellation with 30-hour battery life and multipoint Bluetooth.",
        price=29990, discount_price=24990, category="Electronics", subcategory="Audio",
        brand="Sony", stock=42, rating="4.80", review_count=1840, tags=["anc", "bluetooth", "audio", "wireless"],
    ),
    _make_product(
        name="boAt Airdopes 141 Pro TWS Earbuds",
        slug="boat-airdopes-141-pro-earbuds",
        description="45-hour playback, ENx environmental noise cancellation, ASAP fast charge, and IPX5 sweat resistance.",
        price=2999, discount_price=1499, category="Electronics", subcategory="Audio",
        brand="boAt", stock=150, rating="4.30", review_count=5420, tags=["earbuds", "tws", "budget"],
    ),
    _make_product(
        name="Anker 65W GaN 3-Port Fast Charger",
        slug="anker-65w-gan-3-port-charger",
        description="Compact GaN II wall charger with dual USB-C PD ports and USB-A to power laptops, tablets, and phones.",
        price=4499, discount_price=3499, category="Electronics", subcategory="Accessories",
        brand="Anker", stock=95, rating="4.70", review_count=920, tags=["charger", "gan", "usb-c"],
    ),
    _make_product(
        name="Logitech MX Master 3S Wireless Mouse",
        slug="logitech-mx-master-3s-mouse",
        description="8K DPI Darkfield sensor, quiet clicks, MagSpeed electromagnetic scroll wheel, and multi-device Flow support.",
        price=10995, discount_price=8995, category="Electronics", subcategory="Peripherals",
        brand="Logitech", stock=60, rating="4.90", review_count=1310, tags=["mouse", "ergonomic", "productivity"],
    ),
    _make_product(
        name="Keychron K2 Pro Mechanical Keyboard",
        slug="keychron-k2-pro-mechanical-keyboard",
        description="75% hot-swappable wireless mechanical keyboard with QMK/VIA support, PBT keycaps, and Mac/Windows layout.",
        price=11499, discount_price=9999, category="Electronics", subcategory="Peripherals",
        brand="Keychron", stock=34, rating="4.75", review_count=640, tags=["keyboard", "mechanical", "wireless"],
    ),
    _make_product(
        name="Samsung T7 Shield 1TB Portable SSD",
        slug="samsung-t7-shield-1tb-ssd",
        description="Rugged IP65 dust- and water-resistant external NVMe SSD with read/write speeds up to 1,050 MB/s.",
        price=12499, discount_price=9799, category="Electronics", subcategory="Storage",
        brand="Samsung", stock=75, rating="4.80", review_count=1180, tags=["ssd", "storage", "usb-c"],
    ),
    _make_product(
        name="Noise ColorFit Pro 5 Max AMOLED Smartwatch",
        slug="noise-colorfit-pro-5-max-smartwatch",
        description="1.96-inch AMOLED display, Bluetooth calling, SpO2 & heart rate tracking, and 7-day battery backup.",
        price=5999, discount_price=4299, category="Electronics", subcategory="Wearables",
        brand="Noise", stock=88, rating="4.40", review_count=2190, tags=["smartwatch", "amoled", "fitness"],
    ),
    _make_product(
        name="LG UltraGear 27-inch QHD 165Hz Monitor",
        slug="lg-ultragear-27-qhd-165hz-monitor",
        description="2560x1440 IPS display with 1ms response time, HDR10, AMD FreeSync Premium, and height-adjustable stand.",
        price=26999, discount_price=21499, category="Electronics", subcategory="Monitors",
        brand="LG", stock=18, rating="4.70", review_count=510, tags=["monitor", "qhd", "gaming"],
    ),

    # ── Fashion (8) ───────────────────────────────────────────────────────────
    _make_product(
        name="Levi's 511 Slim Fit Stretch Jeans",
        slug="levis-511-slim-fit-jeans",
        description="Classic mid-rise slim jeans crafted with 98% cotton and 2% elastane for all-day comfort.",
        price=3799, discount_price=2799, category="Fashion", subcategory="Men's Bottomwear",
        brand="Levi's", stock=85, rating="4.50", review_count=1420, tags=["denim", "jeans", "men"],
    ),
    _make_product(
        name="Fabindia Handloom Pure Cotton Kurta",
        slug="fabindia-handloom-cotton-kurta",
        description="Breathable handwoven cotton straight kurta with mandarin collar, ideal for festive and work wear.",
        price=2490, discount_price=1990, category="Fashion", subcategory="Ethnic Wear",
        brand="Fabindia", stock=70, rating="4.60", review_count=780, tags=["kurta", "cotton", "ethnic"],
    ),
    _make_product(
        name="Nike Revolution 7 Running Sneakers",
        slug="nike-revolution-7-sneakers",
        description="Plush foam midsole, breathable mesh upper, and durable traction pattern built for daily miles.",
        price=3695, discount_price=3195, category="Fashion", subcategory="Footwear",
        brand="Nike", stock=64, rating="4.65", review_count=2050, tags=["sneakers", "shoes", "running"],
    ),
    _make_product(
        name="Allen Solly Men's Slim Fit Oxford Shirt",
        slug="allen-solly-oxford-shirt",
        description="Crisp 100% cotton button-down Oxford shirt tailored for smart-casual and office styling.",
        price=2299, discount_price=1599, category="Fashion", subcategory="Men's Topwear",
        brand="Allen Solly", stock=110, rating="4.40", review_count=960, tags=["shirt", "formal", "cotton"],
    ),
    _make_product(
        name="Biba Floral Printed Anarkali Suit Set",
        slug="biba-floral-anarkali-suit-set",
        description="Three-piece rayon blend Anarkali kurta with matching palazzo and lightweight chiffon dupatta.",
        price=4599, discount_price=3499, category="Fashion", subcategory="Women's Ethnic",
        brand="Biba", stock=45, rating="4.55", review_count=690, tags=["women", "anarkali", "festive"],
    ),
    _make_product(
        name="Uniqlo Ultra Light Down Packable Jacket",
        slug="uniqlo-ultra-light-down-jacket",
        description="Featherweight 750-fill down jacket with water-repellent shell that packs into its own travel pouch.",
        price=5990, discount_price=4990, category="Fashion", subcategory="Outerwear",
        brand="Uniqlo", stock=38, rating="4.80", review_count=840, tags=["jacket", "winter", "travel"],
    ),
    _make_product(
        name="Fossil Minimalist Leather Analog Watch",
        slug="fossil-minimalist-leather-watch",
        description="Slim 44mm stainless steel case with satin dial, genuine brown leather strap, and 5 ATM water resistance.",
        price=9995, discount_price=7495, category="Fashion", subcategory="Watches",
        brand="Fossil", stock=32, rating="4.70", review_count=530, tags=["watch", "leather", "gift"],
    ),
    _make_product(
        name="Da Milano Genuine Leather Everyday Tote",
        slug="da-milano-leather-everyday-tote",
        description="Structured full-grain leather tote bag with padded 14-inch laptop sleeve and interior zip pockets.",
        price=8999, discount_price=6999, category="Fashion", subcategory="Bags",
        brand="Da Milano", stock=26, rating="4.60", review_count=310, tags=["bag", "tote", "leather"],
    ),

    # ── Home & Kitchen (8) ────────────────────────────────────────────────────
    _make_product(
        name="Philips Digital Air Fryer 4.1L (HD9252)",
        slug="philips-digital-air-fryer-4l",
        description="Rapid Air technology fries, bakes, grills, and roasts with up to 90% less oil; 7 preset touch programs.",
        price=10995, discount_price=7999, category="Home & Kitchen", subcategory="Kitchen Appliances",
        brand="Philips", stock=50, rating="4.70", review_count=3120, tags=["air-fryer", "kitchen", "healthy"],
    ),
    _make_product(
        name="Prestige Svachh Tri-Ply Pressure Cooker 5L",
        slug="prestige-svachh-pressure-cooker-5l",
        description="Tri-ply stainless steel body with deep spillage-control lid and induction-compatible base.",
        price=4250, discount_price=3299, category="Home & Kitchen", subcategory="Cookware",
        brand="Prestige", stock=80, rating="4.60", review_count=1740, tags=["cookware", "induction", "steel"],
    ),
    _make_product(
        name="Milton Thermosteel Flip Lid Flask 1000ml",
        slug="milton-thermosteel-flask-1000ml",
        description="Double-walled vacuum insulated 304 stainless steel bottle keeping drinks hot or cold for 24 hours.",
        price=1199, discount_price=899, category="Home & Kitchen", subcategory="Drinkware",
        brand="Milton", stock=200, rating="4.50", review_count=6410, tags=["flask", "bottle", "insulated"],
    ),
    _make_product(
        name="Dyson V8 Absolute Cordless Vacuum Cleaner",
        slug="dyson-v8-absolute-cordless-vacuum",
        description="Powerful fade-free suction with Motorbar cleaner head, HEPA filtration, and 40 minutes of runtime.",
        price=34900, discount_price=28900, category="Home & Kitchen", subcategory="Cleaning",
        brand="Dyson", stock=15, rating="4.80", review_count=890, tags=["vacuum", "cordless", "cleaning"],
    ),
    _make_product(
        name="Wipro Garnet 12W Smart Wi-Fi LED Bulb (Pack of 2)",
        slug="wipro-garnet-smart-led-bulb-2pk",
        description="16 million RGB colors plus tunable white, voice control with Alexa & Google Assistant, no hub required.",
        price=1499, discount_price=999, category="Home & Kitchen", subcategory="Lighting",
        brand="Wipro", stock=140, rating="4.40", review_count=2830, tags=["smart-home", "lighting", "led"],
    ),
    _make_product(
        name="Solimo 300 TC Pure Cotton King Bedsheet Set",
        slug="solimo-300tc-cotton-king-bedsheet",
        description="Soft 100% combed cotton king-size bedsheet with 2 matching pillow covers in fade-resistant weave.",
        price=2199, discount_price=1499, category="Home & Kitchen", subcategory="Bedding",
        brand="Solimo", stock=95, rating="4.45", review_count=1560, tags=["bedsheet", "cotton", "bedroom"],
    ),
    _make_product(
        name="Borosil Vision Glass Mixing Bowl Set (3 pcs)",
        slug="borosil-vision-glass-bowl-set",
        description="Microwave-, oven-, and freezer-safe borosilicate glass bowls that resist stains and odors.",
        price=1295, discount_price=995, category="Home & Kitchen", subcategory="Serveware",
        brand="Borosil", stock=120, rating="4.70", review_count=1120, tags=["glassware", "microwave-safe", "kitchen"],
    ),
    _make_product(
        name="Agaro Imperial Espresso Coffee Maker 15-Bar",
        slug="agaro-imperial-espresso-coffee-maker",
        description="15-bar Italian pump pressure with steam frother wand for café-style espresso, cappuccino, and lattes.",
        price=12999, discount_price=8999, category="Home & Kitchen", subcategory="Coffee & Tea",
        brand="Agaro", stock=28, rating="4.50", review_count=740, tags=["coffee", "espresso", "appliance"],
    ),

    # ── Beauty (8) ────────────────────────────────────────────────────────────
    _make_product(
        name="Minimalist 10% Niacinamide + Zinc Face Serum",
        slug="minimalist-niacinamide-10-serum",
        description="Fragrance-free daily serum formulated to balance sebum, refine pores, and strengthen the skin barrier.",
        price=599, discount_price=549, category="Beauty", subcategory="Skincare",
        brand="Minimalist", stock=180, rating="4.60", review_count=8450, tags=["serum", "niacinamide", "skincare"],
    ),
    _make_product(
        name="The Derma Co 1% Hyaluronic Sunscreen Aqua Gel SPF 50",
        slug="derma-co-hyaluronic-sunscreen-spf50",
        description="Ultra-lightweight PA++++ broad-spectrum sunscreen with zero white cast and blue-light protection.",
        price=499, discount_price=425, category="Beauty", subcategory="Sun Care",
        brand="The Derma Co", stock=160, rating="4.55", review_count=6210, tags=["sunscreen", "spf50", "skincare"],
    ),
    _make_product(
        name="Cetaphil Gentle Skin Cleanser 500ml",
        slug="cetaphil-gentle-skin-cleanser-500ml",
        description="Dermatologist-recommended soap-free hydrating face and body cleanser for dry to sensitive skin.",
        price=1299, discount_price=1099, category="Beauty", subcategory="Cleansers",
        brand="Cetaphil", stock=130, rating="4.75", review_count=5120, tags=["cleanser", "sensitive-skin", "hydrating"],
    ),
    _make_product(
        name="L'Oreal Paris Hyaluron Moisture 72H Shampoo",
        slug="loreal-hyaluron-moisture-shampoo",
        description="Hyaluronic acid-infused shampoo delivering weightless hydration and bounce for dry, dehydrated hair.",
        price=799, discount_price=599, category="Beauty", subcategory="Haircare",
        brand="L'Oreal Paris", stock=145, rating="4.40", review_count=3290, tags=["shampoo", "haircare", "hydrating"],
    ),
    _make_product(
        name="Dot & Key Ceramides Barrier Repair Moisturizer",
        slug="dot-key-ceramides-barrier-moisturizer",
        description="5 essential ceramides and Japanese rice water cream that deeply nourishes compromised skin barriers.",
        price=495, discount_price=395, category="Beauty", subcategory="Moisturizers",
        brand="Dot & Key", stock=115, rating="4.50", review_count=2740, tags=["moisturizer", "ceramides", "skincare"],
    ),
    _make_product(
        name="Maybelline SuperStay Vinyl Ink Liquid Lipstick",
        slug="maybelline-superstay-vinyl-ink-lipstick",
        description="16-hour budge-proof liquid lip color with instant glossy vinyl finish and comfortable wear.",
        price=849, discount_price=679, category="Beauty", subcategory="Makeup",
        brand="Maybelline", stock=90, rating="4.50", review_count=1980, tags=["lipstick", "makeup", "longwear"],
    ),
    _make_product(
        name="Forest Essentials Kashmiri Saffron Night Cream",
        slug="forest-essentials-saffron-night-cream",
        description="Ayurvedic restorative night cream blended with Kashmiri saffron, neem, and cold-pressed almond oil.",
        price=2695, discount_price=2450, category="Beauty", subcategory="Luxury Skincare",
        brand="Forest Essentials", stock=40, rating="4.70", review_count=620, tags=["ayurvedic", "night-cream", "luxury"],
    ),
    _make_product(
        name="Philips OneBlade Hybrid Trimmer & Shaver",
        slug="philips-oneblade-hybrid-trimmer",
        description="Dual-sided blade trims, edges, and shaves any length of facial hair cleanly wet or dry.",
        price=2499, discount_price=1999, category="Beauty", subcategory="Grooming",
        brand="Philips", stock=75, rating="4.60", review_count=4110, tags=["trimmer", "grooming", "men"],
    ),

    # ── Sports (8) ────────────────────────────────────────────────────────────
    _make_product(
        name="Boldfit Anti-Skid EVA Yoga Mat 6mm",
        slug="boldfit-anti-skid-yoga-mat-6mm",
        description="High-density 6mm cushioned exercise and yoga mat with tear-resistant texture and carrying strap.",
        price=999, discount_price=649, category="Sports", subcategory="Yoga & Fitness",
        brand="Boldfit", stock=170, rating="4.45", review_count=4820, tags=["yoga", "fitness", "mat"],
    ),
    _make_product(
        name="Yonex Astrox Lite 27i Graphite Badminton Racquet",
        slug="yonex-astrox-lite-27i-racquet",
        description="Ultra-lightweight 5U full-graphite racquet supporting up to 30 lbs string tension for rapid smashes.",
        price=2890, discount_price=2099, category="Sports", subcategory="Badminton",
        brand="Yonex", stock=55, rating="4.70", review_count=1630, tags=["badminton", "racquet", "graphite"],
    ),
    _make_product(
        name="SG RSD Spark Kashmir Willow Cricket Bat",
        slug="sg-rsd-spark-cricket-bat",
        description="Full-size hand-crafted Kashmir willow bat with thick edges, Sarawak cane handle, and protective cover.",
        price=3499, discount_price=2799, category="Sports", subcategory="Cricket",
        brand="SG", stock=42, rating="4.50", review_count=890, tags=["cricket", "bat", "outdoor"],
    ),
    _make_product(
        name="Kore 20kg Adjustable PVC Home Gym Dumbbell Set",
        slug="kore-20kg-adjustable-dumbbell-set",
        description="Complete home strength kit with 20kg weight plates, chrome dumbbell rods, and secure spin-lock collars.",
        price=2499, discount_price=1699, category="Sports", subcategory="Strength Training",
        brand="Kore", stock=65, rating="4.35", review_count=3140, tags=["dumbbells", "gym", "weights"],
    ),
    _make_product(
        name="Nivia Storm Size 5 Rubberized Football",
        slug="nivia-storm-size-5-football",
        description="32-panel hand-stitched molded rubber football engineered for turf, grass, and hard-ground play.",
        price=899, discount_price=649, category="Sports", subcategory="Football",
        brand="Nivia", stock=110, rating="4.40", review_count=2270, tags=["football", "soccer", "outdoor"],
    ),
    _make_product(
        name="Decathlon Quechua NH100 20L Hiking Backpack",
        slug="quechua-nh100-20l-hiking-backpack",
        description="Ergonomic ventilated back panel, dual bottle pockets, and 10-year durability warranty for day hikes.",
        price=1499, discount_price=1199, category="Sports", subcategory="Outdoor & Camping",
        brand="Quechua", stock=90, rating="4.75", review_count=1950, tags=["backpack", "hiking", "travel"],
    ),
    _make_product(
        name="Cosco Championship All-Court Tennis Balls (3 Pack)",
        slug="cosco-championship-tennis-balls-3pk",
        description="Pressurized high-bounce felt tennis balls built for consistent flight on clay and hard courts.",
        price=549, discount_price=429, category="Sports", subcategory="Tennis",
        brand="Cosco", stock=180, rating="4.30", review_count=1040, tags=["tennis", "balls", "sports"],
    ),
    _make_product(
        name="Strauss Weighted Speed Jump Rope with Bearings",
        slug="strauss-speed-jump-rope",
        description="Tangle-free steel cable rope with smooth ball bearings and ergonomic memory-foam handles for HIIT.",
        price=699, discount_price=449, category="Sports", subcategory="Cardio",
        brand="Strauss", stock=140, rating="4.50", review_count=1380, tags=["cardio", "hiit", "skipping"],
    ),

    # ── Books (8) ─────────────────────────────────────────────────────────────
    _make_product(
        name="Atomic Habits by James Clear (Paperback)",
        slug="atomic-habits-james-clear",
        description="Proven framework for building good habits, breaking bad ones, and mastering tiny daily improvements.",
        price=799, discount_price=499, category="Books", subcategory="Self-Help",
        brand="Penguin Random House", stock=210, rating="4.90", review_count=12400, tags=["habits", "productivity", "bestseller"],
    ),
    _make_product(
        name="The Psychology of Money by Morgan Housel",
        slug="the-psychology-of-money-morgan-housel",
        description="Timeless lessons on wealth, greed, and financial behavior told through 19 short, memorable stories.",
        price=499, discount_price=329, category="Books", subcategory="Finance",
        brand="Jaico Publishing", stock=190, rating="4.85", review_count=9820, tags=["finance", "investing", "bestseller"],
    ),
    _make_product(
        name="Designing Data-Intensive Applications (O'Reilly)",
        slug="designing-data-intensive-applications",
        description="Martin Kleppmann's definitive engineering guide to reliable, scalable, and maintainable distributed systems.",
        price=3499, discount_price=2499, category="Books", subcategory="Technology",
        brand="O'Reilly", stock=55, rating="4.95", review_count=3410, tags=["software", "databases", "engineering"],
    ),
    _make_product(
        name="Ikigai: The Japanese Secret to a Long and Happy Life",
        slug="ikigai-japanese-secret-book",
        description="Explores the longevity practices and sense of purpose of Okinawa's centenarians.",
        price=550, discount_price=349, category="Books", subcategory="Philosophy",
        brand="Penguin Life", stock=160, rating="4.65", review_count=7650, tags=["mindfulness", "lifestyle", "bestseller"],
    ),
    _make_product(
        name="Clean Code by Robert C. Martin",
        slug="clean-code-robert-martin",
        description="A practical handbook of agile software craftsmanship, refactoring patterns, and readable architecture.",
        price=2699, discount_price=1899, category="Books", subcategory="Technology",
        brand="Pearson", stock=65, rating="4.80", review_count=2890, tags=["programming", "software", "coding"],
    ),
    _make_product(
        name="Sapiens: A Brief History of Humankind",
        slug="sapiens-yuval-noah-harari",
        description="Yuval Noah Harari's sweeping narrative of how Homo sapiens shaped societies, economies, and empires.",
        price=699, discount_price=479, category="Books", subcategory="History",
        brand="Vintage", stock=120, rating="4.80", review_count=6430, tags=["history", "non-fiction", "bestseller"],
    ),
    _make_product(
        name="The Alchemist by Paulo Coelho",
        slug="the-alchemist-paulo-coelho",
        description="Beloved international classic following Santiago's journey in pursuit of his personal legend.",
        price=399, discount_price=269, category="Books", subcategory="Fiction",
        brand="HarperCollins", stock=175, rating="4.75", review_count=8910, tags=["fiction", "classic", "novel"],
    ),
    _make_product(
        name="Deep Work by Cal Newport",
        slug="deep-work-cal-newport",
        description="Actionable rules for focused success and uninterrupted cognitive mastery in a distracted world.",
        price=599, discount_price=399, category="Books", subcategory="Self-Help",
        brand="Piatkus", stock=130, rating="4.75", review_count=4320, tags=["focus", "productivity", "career"],
    ),

    # ── Toys (8) ──────────────────────────────────────────────────────────────
    _make_product(
        name="LEGO Classic Medium Creative Brick Box (484 pcs)",
        slug="lego-classic-medium-brick-box",
        description="484 colorful LEGO bricks in 35 shades plus wheels, windows, and baseplate for open-ended building.",
        price=3499, discount_price=2799, category="Toys", subcategory="Building Sets",
        brand="LEGO", stock=48, rating="4.85", review_count=2190, tags=["lego", "stem", "creative"],
    ),
    _make_product(
        name="Funskool Scotland Yard Strategy Board Game",
        slug="funskool-scotland-yard-board-game",
        description="Award-winning family detective board game of deduction and chase across London's transit map.",
        price=1099, discount_price=849, category="Toys", subcategory="Board Games",
        brand="Funskool", stock=82, rating="4.65", review_count=1760, tags=["board-game", "family", "strategy"],
    ),
    _make_product(
        name="Rubik's 3x3 Speed Cube Magnetic Edition",
        slug="rubiks-3x3-magnetic-speed-cube",
        description="Stickerless magnetic speed cube with smooth corner cutting for beginners and competitive cubers.",
        price=799, discount_price=599, category="Toys", subcategory="Puzzles",
        brand="Rubik's", stock=135, rating="4.60", review_count=1420, tags=["puzzle", "cube", "brain-teaser"],
    ),
    _make_product(
        name="Smartivity Mechanical Hand STEM DIY Kit",
        slug="smartivity-mechanical-hand-stem-kit",
        description="Screen-free engineered wooden DIY kit teaching kids 8+ real hydraulic and biomechanical principles.",
        price=1499, discount_price=1199, category="Toys", subcategory="STEM & Science",
        brand="Smartivity", stock=64, rating="4.70", review_count=980, tags=["stem", "diy", "educational"],
    ),
    _make_product(
        name="Hot Wheels 5-Car Die-Cast Collector Pack",
        slug="hot-wheels-5-car-collector-pack",
        description="Five authentic 1:64 scale die-cast racing vehicles with detailed decos ready for track play.",
        price=899, discount_price=749, category="Toys", subcategory="Vehicles",
        brand="Hot Wheels", stock=120, rating="4.75", review_count=2840, tags=["cars", "die-cast", "kids"],
    ),
    _make_product(
        name="Mattel UNO Classic Family Card Game",
        slug="mattel-uno-classic-card-game",
        description="112-card fast-paced color and number matching game with customizable Wild cards for 2–10 players.",
        price=299, discount_price=199, category="Toys", subcategory="Card Games",
        brand="Mattel", stock=250, rating="4.70", review_count=9120, tags=["cards", "party", "family"],
    ),
    _make_product(
        name="Ravensburger 1000-Piece World Map Jigsaw Puzzle",
        slug="ravensburger-1000pc-world-map-puzzle",
        description="Precision Softclick interlocking cardboard pieces with anti-glare linen finish for relaxing evenings.",
        price=1899, discount_price=1499, category="Toys", subcategory="Puzzles",
        brand="Ravensburger", stock=40, rating="4.80", review_count=670, tags=["jigsaw", "puzzle", "adult-toys"],
    ),
    _make_product(
        name="Play-Doh 12-Pack Rainbow Modeling Compound",
        slug="play-doh-12-pack-rainbow-set",
        description="Twelve non-toxic vibrant modeling clay tubs inspiring tactile creativity for ages 2 and up.",
        price=799, discount_price=599, category="Toys", subcategory="Arts & Crafts",
        brand="Hasbro", stock=95, rating="4.65", review_count=1540, tags=["clay", "craft", "toddlers"],
    ),

    # ── Grocery (8) ───────────────────────────────────────────────────────────
    _make_product(
        name="Blue Tokai Attikan Estate Roasted Coffee 250g",
        slug="blue-tokai-attikan-estate-coffee-250g",
        description="100% Arabica medium-dark roast from Chikmagalur with tasting notes of dark chocolate, figs, and roasted almonds.",
        price=540, discount_price=490, category="Grocery", subcategory="Coffee & Tea",
        brand="Blue Tokai", stock=140, rating="4.75", review_count=2310, tags=["coffee", "arabica", "roasted"],
    ),
    _make_product(
        name="Organic India Tulsi Green Tea Classic (25 Bags)",
        slug="organic-india-tulsi-green-tea",
        description="Certified organic blend of green tea and Rama, Krishna, and Vana Tulsi rich in natural antioxidants.",
        price=245, discount_price=215, category="Grocery", subcategory="Coffee & Tea",
        brand="Organic India", stock=220, rating="4.65", review_count=4180, tags=["tea", "organic", "wellness"],
    ),
    _make_product(
        name="Daawat Rozana Super Basmati Rice 5kg",
        slug="daawat-rozana-super-basmati-5kg",
        description="Aged slender long-grain basmati rice with delicate aroma and fluffy non-sticky cooking texture.",
        price=675, discount_price=585, category="Grocery", subcategory="Staples",
        brand="Daawat", stock=110, rating="4.50", review_count=3640, tags=["rice", "basmati", "staples"],
    ),
    _make_product(
        name="Tata Sampann Cold-Pressed Groundnut Oil 1L",
        slug="tata-sampann-cold-pressed-groundnut-oil",
        description="Unrefined wood-pressed peanut oil retaining natural aroma and nutrients for everyday Indian cooking.",
        price=385, discount_price=335, category="Grocery", subcategory="Cooking Oils",
        brand="Tata Sampann", stock=130, rating="4.55", review_count=1890, tags=["oil", "cold-pressed", "cooking"],
    ),
    _make_product(
        name="Pintola All Natural Crunchy Peanut Butter 1kg",
        slug="pintola-crunchy-peanut-butter-1kg",
        description="100% roasted peanuts with 30g protein per 100g, zero added sugar, and no hydrogenated oils.",
        price=499, discount_price=399, category="Grocery", subcategory="Spreads & Breakfast",
        brand="Pintola", stock=165, rating="4.70", review_count=7240, tags=["protein", "peanut-butter", "healthy"],
    ),
    _make_product(
        name="Happilo Premium California Almonds 500g",
        slug="happilo-california-almonds-500g",
        description="Crunchy, hand-picked raw California almonds packed in a resealable freshness pouch.",
        price=645, discount_price=525, category="Grocery", subcategory="Dry Fruits & Nuts",
        brand="Happilo", stock=150, rating="4.60", review_count=5120, tags=["almonds", "dry-fruits", "snacks"],
    ),
    _make_product(
        name="Yogabar 20g Protein Dark Chocolate Muesli 700g",
        slug="yogabar-protein-dark-chocolate-muesli",
        description="Wholegrain oats, quinoa, almonds, and Belgian dark chocolate delivering 20g protein per serving.",
        price=499, discount_price=419, category="Grocery", subcategory="Breakfast Cereals",
        brand="Yogabar", stock=125, rating="4.55", review_count=2930, tags=["breakfast", "muesli", "protein"],
    ),
    _make_product(
        name="24 Mantra Organic Himalayan Multiflora Honey 500g",
        slug="24-mantra-organic-honey-500g",
        description="Pure unpasteurized organic honey ethically sourced from Himalayan wildflowers with zero added syrup.",
        price=399, discount_price=349, category="Grocery", subcategory="Honey & Sweeteners",
        brand="24 Mantra", stock=140, rating="4.60", review_count=1760, tags=["honey", "organic", "natural"],
    ),
]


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

            # 1. Seed categories
            cat_id_by_name: dict[str, int] = {}
            for c_data in CATEGORIES:
                existing_cat = db.query(models.Category).filter(models.Category.slug == c_data["slug"]).first()
                if not existing_cat:
                    existing_cat = models.Category(**c_data)
                    db.add(existing_cat)
                    db.flush()
                cat_id_by_name[existing_cat.name] = existing_cat.id
            db.commit()
            print(f"✅ Seeded {len(cat_id_by_name)} categories.")

            # 2. Seed 64 products (8 per category)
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

        # 3. Ensure admin & demo users if env vars are supplied
        from app.auth import hash_password
        admin_email = os.getenv("ADMIN_EMAIL", "admin@shopwave.com").strip().lower()
        admin_password = os.getenv("ADMIN_PASSWORD", "")
        if admin_password:
            try:
                admin = db.query(models.User).filter(models.User.email == admin_email).first()
                if not admin:
                    db.add(models.User(
                        name="Admin",
                        email=admin_email,
                        hashed_password=hash_password(admin_password),
                        is_admin=True,
                        is_verified=True,
                    ))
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
                    db.add(models.User(
                        name="Demo Shopper",
                        email=demo_email,
                        hashed_password=hash_password(demo_password),
                        is_admin=False,
                        is_verified=True,
                    ))
                    db.commit()
                    print(f"✅ Demo user created: {demo_email}")
            except IntegrityError:
                db.rollback()

        # 4. Default coupons
        if hasattr(models, "Coupon"):
            DEFAULT_COUPONS = [
                {"code": "SAVE10", "percent_off": Decimal("10.00"), "is_active": True},
                {"code": "WELCOME20", "percent_off": Decimal("20.00"), "is_active": True},
                {"code": "FLAT250", "amount_off": Decimal("250.00"), "is_active": True},
            ]
            try:
                for c_data in DEFAULT_COUPONS:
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
