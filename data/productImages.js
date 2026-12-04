/**
 * data/productImages.js
 * Explicit product-specific image mapping (slug -> primary image + gallery + source)
 * and full 8-category / 64-product catalog (prices in INR).
 *
 * Image sources (zero picsum, zero random seeds, zero duplicate primary images):
 * - Electronics, Fashion, Home & Kitchen, Beauty, Sports, Grocery: DummyJSON (cdn.dummyjson.com)
 * - Books: Open Library Covers API by exact ISBN (covers.openlibrary.org)
 * - Toys & category banners (Books/Toys): Wikimedia Commons fixed photo URLs (upload.wikimedia.org)
 */

export const CATEGORY_IMAGES = {
  "electronics": {
    "image": "https://cdn.dummyjson.com/product-images/laptops/asus-zenbook-pro-dual-screen-laptop/1.webp",
    "source": "DummyJSON (laptops)"
  },
  "fashion": {
    "image": "https://cdn.dummyjson.com/product-images/mens-shoes/sports-sneakers-off-white-red/1.webp",
    "source": "DummyJSON (mens-shoes)"
  },
  "home-kitchen": {
    "image": "https://cdn.dummyjson.com/product-images/furniture/annibale-colombo-sofa/1.webp",
    "source": "DummyJSON (furniture)"
  },
  "beauty": {
    "image": "https://cdn.dummyjson.com/product-images/fragrances/dior-j'adore/1.webp",
    "source": "DummyJSON (fragrances)"
  },
  "sports": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/volleyball/1.webp",
    "source": "DummyJSON (sports-accessories)"
  },
  "books": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/Library_stacks_of_books_and_bookshelf.jpg/960px-Library_stacks_of_books_and_bookshelf.jpg",
    "source": "Wikimedia Commons"
  },
  "toys": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Child_engages_in_colorful_building_activity.jpg/960px-Child_engages_in_colorful_building_activity.jpg",
    "source": "Wikimedia Commons"
  },
  "grocery": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/apple/1.webp",
    "source": "DummyJSON (groceries)"
  }
};

export const PRODUCT_IMAGES = {
  "apple-macbook-pro-14-space-grey": {
    "image": "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/1.webp",
      "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/2.webp",
      "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/3.webp"
    ],
    "source": "DummyJSON (#78 laptops)"
  },
  "dell-xps-13-9300-laptop": {
    "image": "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/1.webp",
      "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/2.webp",
      "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/3.webp"
    ],
    "source": "DummyJSON (#82 laptops)"
  },
  "apple-airpods-wireless-earbuds": {
    "image": "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/1.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/2.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/3.webp"
    ],
    "source": "DummyJSON (#100 mobile-accessories)"
  },
  "apple-airpods-max-silver": {
    "image": "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/thumbnail.webp"
    ],
    "source": "DummyJSON (#101 mobile-accessories)"
  },
  "apple-watch-series-4-gold": {
    "image": "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/1.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/2.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/3.webp"
    ],
    "source": "DummyJSON (#106 mobile-accessories)"
  },
  "apple-iphone-13-pro": {
    "image": "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp",
      "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/2.webp",
      "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/3.webp"
    ],
    "source": "DummyJSON (#123 smartphones)"
  },
  "apple-ipad-mini-starlight": {
    "image": "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/1.webp",
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/2.webp",
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/3.webp",
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/4.webp"
    ],
    "source": "DummyJSON (#159 tablets)"
  },
  "samsung-galaxy-tab-s8-plus": {
    "image": "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/1.webp",
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/2.webp",
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/3.webp",
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/4.webp"
    ],
    "source": "DummyJSON (#160 tablets)"
  },
  "nike-air-jordan-1-red-black": {
    "image": "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/4.webp"
    ],
    "source": "DummyJSON (#88 mens-shoes)"
  },
  "puma-future-rider-trainers": {
    "image": "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/4.webp"
    ],
    "source": "DummyJSON (#90 mens-shoes)"
  },
  "classic-wear-plaid-casual-shirt": {
    "image": "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/4.webp"
    ],
    "source": "DummyJSON (#85 mens-shirts)"
  },
  "urban-chic-men-check-shirt": {
    "image": "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/4.webp"
    ],
    "source": "DummyJSON (#87 mens-shirts)"
  },
  "brown-leather-strap-analog-watch": {
    "image": "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/3.webp"
    ],
    "source": "DummyJSON (#93 mens-watches)"
  },
  "classic-black-uv-sunglasses": {
    "image": "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/1.webp",
      "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/2.webp",
      "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/3.webp"
    ],
    "source": "DummyJSON (#154 sunglasses)"
  },
  "heshe-womens-leather-handbag": {
    "image": "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/1.webp",
      "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/2.webp",
      "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/3.webp"
    ],
    "source": "DummyJSON (#173 womens-bags)"
  },
  "black-evening-maxi-gown": {
    "image": "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/1.webp",
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/2.webp",
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/3.webp",
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/4.webp"
    ],
    "source": "DummyJSON (#177 womens-dresses)"
  },
  "pro-countertop-boxed-blender": {
    "image": "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/2.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/3.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/4.webp"
    ],
    "source": "DummyJSON (#51 kitchen-accessories)"
  },
  "compact-electric-induction-stove": {
    "image": "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/2.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/3.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/4.webp"
    ],
    "source": "DummyJSON (#56 kitchen-accessories)"
  },
  "solo-countertop-microwave-oven": {
    "image": "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/2.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/3.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/4.webp"
    ],
    "source": "DummyJSON (#66 kitchen-accessories)"
  },
  "carbon-steel-stir-fry-wok": {
    "image": "https://cdn.dummyjson.com/product-images/kitchen-accessories/carbon-steel-wok/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/carbon-steel-wok/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/carbon-steel-wok/thumbnail.webp"
    ],
    "source": "DummyJSON (#52 kitchen-accessories)"
  },
  "stainless-steel-pot-glass-lid": {
    "image": "https://cdn.dummyjson.com/product-images/kitchen-accessories/silver-pot-with-glass-cap/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/silver-pot-with-glass-cap/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/silver-pot-with-glass-cap/thumbnail.webp"
    ],
    "source": "DummyJSON (#71 kitchen-accessories)"
  },
  "modern-warm-bedside-table-lamp": {
    "image": "https://cdn.dummyjson.com/product-images/home-decoration/table-lamp/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/home-decoration/table-lamp/1.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/table-lamp/thumbnail.webp"
    ],
    "source": "DummyJSON (#47 home-decoration)"
  },
  "ceramic-indoor-tabletop-plant-pot": {
    "image": "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/1.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/2.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/3.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/4.webp"
    ],
    "source": "DummyJSON (#46 home-decoration)"
  },
  "knoll-executive-ergonomic-chair": {
    "image": "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/1.webp",
      "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/2.webp",
      "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/3.webp"
    ],
    "source": "DummyJSON (#14 furniture)"
  },
  "essence-lash-princess-mascara": {
    "image": "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/1.webp",
      "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/thumbnail.webp"
    ],
    "source": "DummyJSON (#1 beauty)"
  },
  "glamour-eyeshadow-palette-mirror": {
    "image": "https://cdn.dummyjson.com/product-images/beauty/eyeshadow-palette-with-mirror/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/beauty/eyeshadow-palette-with-mirror/1.webp",
      "https://cdn.dummyjson.com/product-images/beauty/eyeshadow-palette-with-mirror/thumbnail.webp"
    ],
    "source": "DummyJSON (#2 beauty)"
  },
  "chic-velvet-matte-red-lipstick": {
    "image": "https://cdn.dummyjson.com/product-images/beauty/red-lipstick/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/beauty/red-lipstick/1.webp",
      "https://cdn.dummyjson.com/product-images/beauty/red-lipstick/thumbnail.webp"
    ],
    "source": "DummyJSON (#4 beauty)"
  },
  "calvin-klein-ck-one-edt": {
    "image": "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/1.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/2.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/3.webp"
    ],
    "source": "DummyJSON (#6 fragrances)"
  },
  "chanel-coco-noir-eau-de-parfum": {
    "image": "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/1.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/2.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/3.webp"
    ],
    "source": "DummyJSON (#7 fragrances)"
  },
  "gucci-bloom-eau-de-parfum": {
    "image": "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/1.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/2.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/3.webp"
    ],
    "source": "DummyJSON (#10 fragrances)"
  },
  "olay-shea-butter-body-wash": {
    "image": "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/1.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/2.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/3.webp"
    ],
    "source": "DummyJSON (#119 skin-care)"
  },
  "vaseline-men-body-face-lotion": {
    "image": "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/1.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/2.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/3.webp"
    ],
    "source": "DummyJSON (#120 skin-care)"
  },
  "pro-english-willow-cricket-bat": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-bat/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-bat/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-bat/thumbnail.webp"
    ],
    "source": "DummyJSON (#143 sports-accessories)"
  },
  "leather-match-cricket-ball": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-ball/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-ball/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-ball/thumbnail.webp"
    ],
    "source": "DummyJSON (#142 sports-accessories)"
  },
  "titanium-grill-cricket-helmet": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/2.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/3.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/4.webp"
    ],
    "source": "DummyJSON (#144 sports-accessories)"
  },
  "official-size-7-basketball": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/basketball/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/basketball/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/basketball/thumbnail.webp"
    ],
    "source": "DummyJSON (#140 sports-accessories)"
  },
  "pro-stitched-match-football": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/football/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/football/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/football/thumbnail.webp"
    ],
    "source": "DummyJSON (#147 sports-accessories)"
  },
  "graphite-pro-tennis-racket": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/tennis-racket/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/tennis-racket/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/tennis-racket/thumbnail.webp"
    ],
    "source": "DummyJSON (#152 sports-accessories)"
  },
  "tournament-feather-shuttlecock": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/feather-shuttlecock/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/feather-shuttlecock/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/feather-shuttlecock/thumbnail.webp"
    ],
    "source": "DummyJSON (#146 sports-accessories)"
  },
  "leather-infield-baseball-glove": {
    "image": "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/2.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/3.webp"
    ],
    "source": "DummyJSON (#139 sports-accessories)"
  },
  "atomic-habits-james-clear": {
    "image": "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780735211292-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9780735211292)"
  },
  "the-psychology-of-money": {
    "image": "https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780857197689-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9780857197689)"
  },
  "clean-code-robert-martin": {
    "image": "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780132350884-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9780132350884)"
  },
  "sapiens-yuval-noah-harari": {
    "image": "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780062316097-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9780062316097)"
  },
  "deep-work-cal-newport": {
    "image": "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9781455586691-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9781455586691)"
  },
  "rich-dad-poor-dad": {
    "image": "https://covers.openlibrary.org/b/isbn/9781612680194-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9781612680194-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9781612680194-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9781612680194)"
  },
  "ikigai-hector-garcia": {
    "image": "https://covers.openlibrary.org/b/isbn/9780143130727-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780143130727-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780143130727-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9780143130727)"
  },
  "the-alchemist-paulo-coelho": {
    "image": "https://covers.openlibrary.org/b/isbn/9780062315007-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780062315007-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780062315007-M.jpg?default=false"
    ],
    "source": "Open Library Covers (ISBN 9780062315007)"
  },
  "classic-building-bricks-500-box": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Pile_of_lego_blocks.jpg/960px-Pile_of_lego_blocks.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Pile_of_lego_blocks.jpg/960px-Pile_of_lego_blocks.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Playing_with_Lego_bricks.jpg/960px-Playing_with_Lego_bricks.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "staunton-wooden-chess-set": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Staunton_chess_set_on_a_walnut_and_maple_board.jpg/960px-Staunton_chess_set_on_a_walnut_and_maple_board.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Staunton_chess_set_on_a_walnut_and_maple_board.jpg/960px-Staunton_chess_set_on_a_walnut_and_maple_board.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Chess_game_Staunton_No._6_perfil_view_8.jpg/960px-Chess_game_Staunton_No._6_perfil_view_8.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "speed-3x3-rubiks-cube": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Rubiks_Cube_solved_cubemeister_com.jpg/960px-Rubiks_Cube_solved_cubemeister_com.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Rubiks_Cube_solved_cubemeister_com.jpg/960px-Rubiks_Cube_solved_cubemeister_com.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Rubiks_cube_by_keqs.jpg/960px-Rubiks_cube_by_keqs.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "classic-plush-teddy-bear": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg/960px-Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg/960px-Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/f/f9/Red_teddy_bear_on_a_seat_-_geograph.org.uk_-_5050874.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "off-road-remote-control-rc-car": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/e/ee/Hummer_rc_car_remote_control_picture.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/e/ee/Hummer_rc_car_remote_control_picture.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/b/b4/RC_Car_remote_control.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/RC_car_remote_controller.jpg/960px-RC_car_remote_controller.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "classic-1000-piece-jigsaw-puzzle": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Red_jigsaw_puzzle_piece_on_green_pieces.jpg/960px-Red_jigsaw_puzzle_piece_on_green_pieces.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Red_jigsaw_puzzle_piece_on_green_pieces.jpg/960px-Red_jigsaw_puzzle_piece_on_green_pieces.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Red_jigsaw_puzzle_pieces.jpg/960px-Red_jigsaw_puzzle_pieces.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "hydraulic-stem-robot-arm-kit": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Hydraulic_toy_robot_arm.jpg/960px-Hydraulic_toy_robot_arm.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Hydraulic_toy_robot_arm.jpg/960px-Hydraulic_toy_robot_arm.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Hydraulic_toy_robot_arm_gripper.jpg/960px-Hydraulic_toy_robot_arm_gripper.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Hydraulic_toy_robot_arm_hinge.jpg/960px-Hydraulic_toy_robot_arm_hinge.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "wooden-tangram-puzzle-set": {
    "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Tangram_set_00.jpg/960px-Tangram_set_00.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Tangram_set_00.jpg/960px-Tangram_set_00.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Paradoxe_tangram.jpg/960px-Paradoxe_tangram.jpg"
    ],
    "source": "Wikimedia Commons"
  },
  "nescafe-classic-instant-coffee": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/thumbnail.webp"
    ],
    "source": "DummyJSON (#34 groceries)"
  },
  "pure-raw-wildflower-honey-jar": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/honey-jar/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/honey-jar/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/honey-jar/thumbnail.webp"
    ],
    "source": "DummyJSON (#27 groceries)"
  },
  "cold-pressed-cooking-oil-1l": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/thumbnail.webp"
    ],
    "source": "DummyJSON (#20 groceries)"
  },
  "aged-long-grain-basmati-rice-5kg": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/rice/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/rice/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/rice/thumbnail.webp"
    ],
    "source": "DummyJSON (#38 groceries)"
  },
  "whey-nutrition-protein-powder-1kg": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/protein-powder/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/protein-powder/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/protein-powder/thumbnail.webp"
    ],
    "source": "DummyJSON (#36 groceries)"
  },
  "farm-fresh-full-cream-milk-1l": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/milk/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/milk/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/milk/thumbnail.webp"
    ],
    "source": "DummyJSON (#32 groceries)"
  },
  "farm-fresh-brown-eggs-pack-12": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/eggs/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/eggs/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/eggs/thumbnail.webp"
    ],
    "source": "DummyJSON (#23 groceries)"
  },
  "fresh-handpicked-strawberries-250g": {
    "image": "https://cdn.dummyjson.com/product-images/groceries/strawberry/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/strawberry/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/strawberry/thumbnail.webp"
    ],
    "source": "DummyJSON (#40 groceries)"
  }
};

export const CATEGORIES = [
  {
    "name": "Electronics",
    "slug": "electronics",
    "image_url": "https://cdn.dummyjson.com/product-images/laptops/asus-zenbook-pro-dual-screen-laptop/1.webp",
    "image_source": "DummyJSON (laptops)",
    "description": "Laptops, smartphones, tablets, wireless audio, and smart wearables."
  },
  {
    "name": "Fashion",
    "slug": "fashion",
    "image_url": "https://cdn.dummyjson.com/product-images/mens-shoes/sports-sneakers-off-white-red/1.webp",
    "image_source": "DummyJSON (mens-shoes)",
    "description": "Sneakers, shirts, watches, sunglasses, handbags, and evening apparel."
  },
  {
    "name": "Home & Kitchen",
    "slug": "home-kitchen",
    "image_url": "https://cdn.dummyjson.com/product-images/furniture/annibale-colombo-sofa/1.webp",
    "image_source": "DummyJSON (furniture)",
    "description": "Kitchen appliances, cookware, lighting, planters, and modern furniture."
  },
  {
    "name": "Beauty",
    "slug": "beauty",
    "image_url": "https://cdn.dummyjson.com/product-images/fragrances/dior-j'adore/1.webp",
    "image_source": "DummyJSON (fragrances)",
    "description": "Makeup essentials, luxury fragrances, body washes, and daily skincare."
  },
  {
    "name": "Sports",
    "slug": "sports",
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/volleyball/1.webp",
    "image_source": "DummyJSON (sports-accessories)",
    "description": "Cricket gear, basketballs, footballs, racquets, and court equipment."
  },
  {
    "name": "Books",
    "slug": "books",
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/Library_stacks_of_books_and_bookshelf.jpg/960px-Library_stacks_of_books_and_bookshelf.jpg",
    "image_source": "Wikimedia Commons",
    "description": "Bestselling self-improvement, finance, software engineering, and fiction."
  },
  {
    "name": "Toys",
    "slug": "toys",
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Child_engages_in_colorful_building_activity.jpg/960px-Child_engages_in_colorful_building_activity.jpg",
    "image_source": "Wikimedia Commons",
    "description": "Building bricks, chess sets, Rubik's cubes, RC cars, puzzles, and STEM kits."
  },
  {
    "name": "Grocery",
    "slug": "grocery",
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/apple/1.webp",
    "image_source": "DummyJSON (groceries)",
    "description": "Coffee, pure honey, cooking oil, basmati rice, protein, and fresh staples."
  }
];

export const PRODUCTS = [
  {
    "name": "Apple MacBook Pro 14-Inch Space Grey",
    "slug": "apple-macbook-pro-14-space-grey",
    "description": "The MacBook Pro 14 Inch in Space Grey is a powerful and sleek laptop, featuring Apple's M1 Pro chip for exceptional performance and a stunning Retina display.",
    "price": 169900,
    "discount_price": 154900,
    "category": "Electronics",
    "subcategory": "Laptops",
    "brand": "Apple",
    "stock": 24,
    "rating": "3.65",
    "review_count": 1420,
    "tags": [
      "laptop",
      "macbook",
      "apple",
      "pro"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/1.webp",
      "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/2.webp",
      "https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/3.webp"
    ],
    "image_source": "DummyJSON (#78 laptops)"
  },
  {
    "name": "Dell XPS 13 9300 Ultrabook Laptop",
    "slug": "dell-xps-13-9300-laptop",
    "description": "The New DELL XPS 13 9300 Laptop is a compact and powerful device, featuring a virtually borderless InfinityEdge display and high-end performance for various tasks.",
    "price": 124990,
    "discount_price": 109990,
    "category": "Electronics",
    "subcategory": "Laptops",
    "brand": "Dell",
    "stock": 74,
    "rating": "2.67",
    "review_count": 870,
    "tags": [
      "laptop",
      "dell",
      "ultrabook",
      "windows"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/1.webp",
      "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/2.webp",
      "https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/3.webp"
    ],
    "image_source": "DummyJSON (#82 laptops)"
  },
  {
    "name": "Apple AirPods Wireless Earbuds",
    "slug": "apple-airpods-wireless-earbuds",
    "description": "The Apple Airpods offer a seamless wireless audio experience. With easy pairing, high-quality sound, and Siri integration, they are perfect for on-the-go listening.",
    "price": 14900,
    "discount_price": 11990,
    "category": "Electronics",
    "subcategory": "Audio",
    "brand": "Apple",
    "stock": 67,
    "rating": "4.15",
    "review_count": 3210,
    "tags": [
      "earbuds",
      "audio",
      "wireless",
      "apple"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/1.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/2.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/3.webp"
    ],
    "image_source": "DummyJSON (#100 mobile-accessories)"
  },
  {
    "name": "Apple AirPods Max Over-Ear ANC Headphones",
    "slug": "apple-airpods-max-silver",
    "description": "The Apple AirPods Max in Silver are premium over-ear headphones with high-fidelity audio, adaptive EQ, and active noise cancellation. Experience immersive sound in style.",
    "price": 59900,
    "discount_price": 52900,
    "category": "Electronics",
    "subcategory": "Audio",
    "brand": "Apple",
    "stock": 59,
    "rating": "3.47",
    "review_count": 940,
    "tags": [
      "headphones",
      "anc",
      "audio",
      "apple"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#101 mobile-accessories)"
  },
  {
    "name": "Apple Watch Series 4 Gold Smartwatch",
    "slug": "apple-watch-series-4-gold",
    "description": "The Apple Watch Series 4 in Gold is a stylish and advanced smartwatch with features like heart rate monitoring, fitness tracking, and a beautiful Retina display.",
    "price": 34900,
    "discount_price": 27990,
    "category": "Electronics",
    "subcategory": "Wearables",
    "brand": "Apple",
    "stock": 33,
    "rating": "2.74",
    "review_count": 1650,
    "tags": [
      "smartwatch",
      "wearable",
      "fitness",
      "apple"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/1.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/2.webp",
      "https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/3.webp"
    ],
    "image_source": "DummyJSON (#106 mobile-accessories)"
  },
  {
    "name": "Apple iPhone 13 Pro 5G Smartphone",
    "slug": "apple-iphone-13-pro",
    "description": "The iPhone 13 Pro is a cutting-edge smartphone with a powerful camera system, high-performance chip, and stunning display. It offers advanced features for users who demand top-notch technology.",
    "price": 119900,
    "discount_price": 99900,
    "category": "Electronics",
    "subcategory": "Smartphones",
    "brand": "Apple",
    "stock": 56,
    "rating": "4.12",
    "review_count": 4120,
    "tags": [
      "smartphone",
      "iphone",
      "5g",
      "apple"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp",
      "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/2.webp",
      "https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/3.webp"
    ],
    "image_source": "DummyJSON (#123 smartphones)"
  },
  {
    "name": "Apple iPad Mini Starlight Tablet",
    "slug": "apple-ipad-mini-starlight",
    "description": "The iPad Mini 2021 in Starlight is a compact and powerful tablet from Apple. Featuring a stunning Retina display, powerful A-series chip, and a sleek design, it offers a premium tablet experience.",
    "price": 49900,
    "discount_price": 44900,
    "category": "Electronics",
    "subcategory": "Tablets",
    "brand": "Apple",
    "stock": 47,
    "rating": "3.18",
    "review_count": 1190,
    "tags": [
      "tablet",
      "ipad",
      "portable",
      "apple"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/1.webp",
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/2.webp",
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/3.webp",
      "https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/4.webp"
    ],
    "image_source": "DummyJSON (#159 tablets)"
  },
  {
    "name": "Samsung Galaxy Tab S8 Plus Grey Tablet",
    "slug": "samsung-galaxy-tab-s8-plus",
    "description": "The Samsung Galaxy Tab S8 Plus in Grey is a high-performance Android tablet by Samsung. With a large AMOLED display, powerful processor, and S Pen support, it's ideal for productivity and entertainment.",
    "price": 74999,
    "discount_price": 64999,
    "category": "Electronics",
    "subcategory": "Tablets",
    "brand": "Samsung",
    "stock": 62,
    "rating": "4.68",
    "review_count": 890,
    "tags": [
      "tablet",
      "samsung",
      "android",
      "amoled"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/1.webp",
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/2.webp",
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/3.webp",
      "https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/4.webp"
    ],
    "image_source": "DummyJSON (#160 tablets)"
  },
  {
    "name": "Nike Air Jordan 1 Red & Black High-Top Sneakers",
    "slug": "nike-air-jordan-1-red-black",
    "description": "The Nike Air Jordan 1 in Red and Black is an iconic basketball sneaker known for its stylish design and high-performance features, making it a favorite among sneaker enthusiasts and athletes.",
    "price": 13995,
    "discount_price": 11995,
    "category": "Fashion",
    "subcategory": "Footwear",
    "brand": "Nike",
    "stock": 15,
    "rating": "4.77",
    "review_count": 2340,
    "tags": [
      "sneakers",
      "shoes",
      "nike",
      "basketball"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/4.webp"
    ],
    "image_source": "DummyJSON (#88 mens-shoes)"
  },
  {
    "name": "Puma Future Rider Running Trainers",
    "slug": "puma-future-rider-trainers",
    "description": "The Puma Future Rider Trainers offer a blend of retro style and modern comfort. Perfect for casual wear, these trainers provide a fashionable and comfortable option for everyday use.",
    "price": 7999,
    "discount_price": 5999,
    "category": "Fashion",
    "subcategory": "Footwear",
    "brand": "Puma",
    "stock": 90,
    "rating": "4.90",
    "review_count": 1780,
    "tags": [
      "running-shoes",
      "trainers",
      "puma",
      "footwear"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/4.webp"
    ],
    "image_source": "DummyJSON (#90 mens-shoes)"
  },
  {
    "name": "Classic Wear Cotton Plaid Casual Shirt",
    "slug": "classic-wear-plaid-casual-shirt",
    "description": "The Man Plaid Shirt is a timeless and versatile men's shirt with a classic plaid pattern. Its comfortable fit and casual style make it a wardrobe essential for various occasions.",
    "price": 2499,
    "discount_price": 1799,
    "category": "Fashion",
    "subcategory": "Men's Clothing",
    "brand": "Classic Wear",
    "stock": 82,
    "rating": "3.46",
    "review_count": 960,
    "tags": [
      "shirt",
      "plaid",
      "cotton",
      "menswear"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/4.webp"
    ],
    "image_source": "DummyJSON (#85 mens-shirts)"
  },
  {
    "name": "Urban Chic Slim-Fit Check Shirt",
    "slug": "urban-chic-men-check-shirt",
    "description": "The Men Check Shirt is a classic and versatile shirt featuring a stylish check pattern. Suitable for various occasions, it adds a smart and polished touch to your wardrobe.",
    "price": 2199,
    "discount_price": 1599,
    "category": "Fashion",
    "subcategory": "Men's Clothing",
    "brand": "Urban Chic",
    "stock": 95,
    "rating": "2.72",
    "review_count": 820,
    "tags": [
      "shirt",
      "checks",
      "casual",
      "menswear"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/3.webp",
      "https://cdn.dummyjson.com/product-images/mens-shirts/men-check-shirt/4.webp"
    ],
    "image_source": "DummyJSON (#87 mens-shirts)"
  },
  {
    "name": "Brown Leather Strap Classic Analog Watch",
    "slug": "brown-leather-strap-analog-watch",
    "description": "The Brown Leather Belt Watch is a stylish timepiece with a classic design. Featuring a genuine leather strap and a sleek dial, it adds a touch of sophistication to your look.",
    "price": 6999,
    "discount_price": 4999,
    "category": "Fashion",
    "subcategory": "Watches",
    "brand": "Fashion Timepieces",
    "stock": 32,
    "rating": "4.19",
    "review_count": 1120,
    "tags": [
      "watch",
      "leather",
      "analog",
      "accessories"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/1.webp",
      "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/2.webp",
      "https://cdn.dummyjson.com/product-images/mens-watches/brown-leather-belt-watch/3.webp"
    ],
    "image_source": "DummyJSON (#93 mens-watches)"
  },
  {
    "name": "Classic Black UV400 Wayfarer Sunglasses",
    "slug": "classic-black-uv-sunglasses",
    "description": "The Black Sun Glasses are a classic and stylish choice, featuring a sleek black frame and tinted lenses. They provide both UV protection and a fashionable look.",
    "price": 1999,
    "discount_price": 1299,
    "category": "Fashion",
    "subcategory": "Eyewear",
    "brand": "Fashion Shades",
    "stock": 60,
    "rating": "4.41",
    "review_count": 1490,
    "tags": [
      "sunglasses",
      "eyewear",
      "uv400",
      "black"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/1.webp",
      "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/2.webp",
      "https://cdn.dummyjson.com/product-images/sunglasses/black-sun-glasses/3.webp"
    ],
    "image_source": "DummyJSON (#154 sunglasses)"
  },
  {
    "name": "Heshe Women's Genuine Leather Tote Handbag",
    "slug": "heshe-womens-leather-handbag",
    "description": "The Heshe Women's Leather Bag is a luxurious and high-quality leather bag for the sophisticated woman. With a timeless design and durable craftsmanship, it's a versatile accessory.",
    "price": 8999,
    "discount_price": 6999,
    "category": "Fashion",
    "subcategory": "Bags",
    "brand": "Heshe",
    "stock": 99,
    "rating": "4.92",
    "review_count": 740,
    "tags": [
      "handbag",
      "leather",
      "women",
      "tote"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/1.webp",
      "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/2.webp",
      "https://cdn.dummyjson.com/product-images/womens-bags/heshe-women's-leather-bag/3.webp"
    ],
    "image_source": "DummyJSON (#173 womens-bags)"
  },
  {
    "name": "Elegance Black Evening Maxi Gown",
    "slug": "black-evening-maxi-gown",
    "description": "The Black Women's Gown is an elegant and timeless evening gown. With a sleek black design, it's perfect for formal events and special occasions, exuding sophistication and style.",
    "price": 6499,
    "discount_price": 4999,
    "category": "Fashion",
    "subcategory": "Women's Clothing",
    "brand": "Elegance Collection",
    "stock": 25,
    "rating": "3.64",
    "review_count": 610,
    "tags": [
      "gown",
      "dress",
      "evening-wear",
      "women"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/1.webp",
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/2.webp",
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/3.webp",
      "https://cdn.dummyjson.com/product-images/womens-dresses/black-women's-gown/4.webp"
    ],
    "image_source": "DummyJSON (#177 womens-dresses)"
  },
  {
    "name": "ProBlend Countertop Smoothie & Spice Blender",
    "slug": "pro-countertop-boxed-blender",
    "description": "The Boxed Blender is a powerful and compact blender perfect for smoothies, shakes, and more. Its convenient design and multiple functions make it a versatile kitchen appliance.",
    "price": 3999,
    "discount_price": 2999,
    "category": "Home & Kitchen",
    "subcategory": "Kitchen Appliances",
    "brand": "ProBlend",
    "stock": 15,
    "rating": "4.56",
    "review_count": 1540,
    "tags": [
      "blender",
      "mixer",
      "kitchen",
      "appliance"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/2.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/3.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/boxed-blender/4.webp"
    ],
    "image_source": "DummyJSON (#51 kitchen-accessories)"
  },
  {
    "name": "Compact Countertop Electric Cooking Stove",
    "slug": "compact-electric-induction-stove",
    "description": "The Electric Stove provides a portable and efficient cooking solution. Ideal for small kitchens or as an additional cooking surface for various culinary needs.",
    "price": 4499,
    "discount_price": 3499,
    "category": "Home & Kitchen",
    "subcategory": "Kitchen Appliances",
    "brand": "HomeChef",
    "stock": 21,
    "rating": "4.11",
    "review_count": 980,
    "tags": [
      "stove",
      "electric",
      "cooking",
      "kitchen"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/2.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/3.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/electric-stove/4.webp"
    ],
    "image_source": "DummyJSON (#56 kitchen-accessories)"
  },
  {
    "name": "20L Solo Countertop Microwave Oven",
    "slug": "solo-countertop-microwave-oven",
    "description": "The Microwave Oven is a versatile kitchen appliance for quick and efficient cooking, reheating, and defrosting. Its compact size makes it suitable for various kitchen setups.",
    "price": 8999,
    "discount_price": 7299,
    "category": "Home & Kitchen",
    "subcategory": "Kitchen Appliances",
    "brand": "HomeChef",
    "stock": 59,
    "rating": "4.82",
    "review_count": 1230,
    "tags": [
      "microwave",
      "oven",
      "kitchen",
      "appliance"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/2.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/3.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/microwave-oven/4.webp"
    ],
    "image_source": "DummyJSON (#66 kitchen-accessories)"
  },
  {
    "name": "Heavy-Duty Carbon Steel Stir-Fry Wok",
    "slug": "carbon-steel-stir-fry-wok",
    "description": "The Carbon Steel Wok is a versatile cooking pan suitable for stir-frying, saut\u00e9ing, and deep frying. Its sturdy construction ensures even heat distribution for delicious meals.",
    "price": 2499,
    "discount_price": 1899,
    "category": "Home & Kitchen",
    "subcategory": "Cookware",
    "brand": "ChefCraft",
    "stock": 40,
    "rating": "4.05",
    "review_count": 840,
    "tags": [
      "wok",
      "cookware",
      "carbon-steel",
      "kitchen"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/kitchen-accessories/carbon-steel-wok/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/carbon-steel-wok/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/carbon-steel-wok/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#52 kitchen-accessories)"
  },
  {
    "name": "Stainless Steel Cooking Pot with Glass Lid",
    "slug": "stainless-steel-pot-glass-lid",
    "description": "The Silver Pot with Glass Cap is a stylish and functional cookware item for boiling, simmering, and preparing delicious meals. Its glass cap allows you to monitor cooking progress.",
    "price": 2999,
    "discount_price": 2299,
    "category": "Home & Kitchen",
    "subcategory": "Cookware",
    "brand": "ChefCraft",
    "stock": 40,
    "rating": "3.22",
    "review_count": 760,
    "tags": [
      "pot",
      "cookware",
      "steel",
      "glass-lid"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/kitchen-accessories/silver-pot-with-glass-cap/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/silver-pot-with-glass-cap/1.webp",
      "https://cdn.dummyjson.com/product-images/kitchen-accessories/silver-pot-with-glass-cap/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#71 kitchen-accessories)"
  },
  {
    "name": "Modern Warm-Glow Bedside Table Lamp",
    "slug": "modern-warm-bedside-table-lamp",
    "description": "The Table Lamp is a functional and decorative lighting solution for your living space. With a modern design, it provides both ambient and task lighting, enhancing the atmosphere.",
    "price": 2799,
    "discount_price": 1999,
    "category": "Home & Kitchen",
    "subcategory": "Lighting",
    "brand": "Lumina",
    "stock": 15,
    "rating": "3.55",
    "review_count": 1120,
    "tags": [
      "lamp",
      "lighting",
      "bedroom",
      "decor"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/home-decoration/table-lamp/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/home-decoration/table-lamp/1.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/table-lamp/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#47 home-decoration)"
  },
  {
    "name": "Minimalist Ceramic Indoor Plant Pot",
    "slug": "ceramic-indoor-tabletop-plant-pot",
    "description": "The Plant Pot is a stylish container for your favorite plants. With a sleek design, it complements your indoor or outdoor garden, adding a modern touch to your plant display.",
    "price": 1199,
    "discount_price": 899,
    "category": "Home & Kitchen",
    "subcategory": "Home Decor",
    "brand": "GreenNest",
    "stock": 59,
    "rating": "3.01",
    "review_count": 910,
    "tags": [
      "planter",
      "pot",
      "decor",
      "indoor"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/1.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/2.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/3.webp",
      "https://cdn.dummyjson.com/product-images/home-decoration/plant-pot/4.webp"
    ],
    "image_source": "DummyJSON (#46 home-decoration)"
  },
  {
    "name": "Knoll Saarinen Executive Ergonomic Chair",
    "slug": "knoll-executive-ergonomic-chair",
    "description": "The Knoll Saarinen Executive Conference Chair is a modern and ergonomic chair, perfect for your office or conference room with its timeless design.",
    "price": 24999,
    "discount_price": 19999,
    "category": "Home & Kitchen",
    "subcategory": "Furniture",
    "brand": "Knoll",
    "stock": 26,
    "rating": "4.88",
    "review_count": 530,
    "tags": [
      "chair",
      "office",
      "furniture",
      "ergonomic"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/1.webp",
      "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/2.webp",
      "https://cdn.dummyjson.com/product-images/furniture/knoll-saarinen-executive-conference-chair/3.webp"
    ],
    "image_source": "DummyJSON (#14 furniture)"
  },
  {
    "name": "Essence Lash Princess False Lash Mascara",
    "slug": "essence-lash-princess-mascara",
    "description": "The Essence Mascara Lash Princess is a popular mascara known for its volumizing and lengthening effects. Achieve dramatic lashes with this long-lasting and cruelty-free formula.",
    "price": 599,
    "discount_price": 449,
    "category": "Beauty",
    "subcategory": "Makeup",
    "brand": "Essence",
    "stock": 99,
    "rating": "2.56",
    "review_count": 4820,
    "tags": [
      "mascara",
      "makeup",
      "eyes",
      "beauty"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/1.webp",
      "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#1 beauty)"
  },
  {
    "name": "Glamour Beauty 12-Shade Eyeshadow Palette",
    "slug": "glamour-eyeshadow-palette-mirror",
    "description": "The Eyeshadow Palette with Mirror offers a versatile range of eyeshadow shades for creating stunning eye looks. With a built-in mirror, it's convenient for on-the-go makeup application.",
    "price": 1499,
    "discount_price": 1099,
    "category": "Beauty",
    "subcategory": "Makeup",
    "brand": "Glamour Beauty",
    "stock": 34,
    "rating": "2.86",
    "review_count": 2190,
    "tags": [
      "eyeshadow",
      "palette",
      "makeup",
      "mirror"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/beauty/eyeshadow-palette-with-mirror/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/beauty/eyeshadow-palette-with-mirror/1.webp",
      "https://cdn.dummyjson.com/product-images/beauty/eyeshadow-palette-with-mirror/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#2 beauty)"
  },
  {
    "name": "Chic Cosmetics Velvet Matte Red Lipstick",
    "slug": "chic-velvet-matte-red-lipstick",
    "description": "The Red Lipstick is a classic and bold choice for adding a pop of color to your lips. With a creamy and pigmented formula, it provides a vibrant and long-lasting finish.",
    "price": 899,
    "discount_price": 649,
    "category": "Beauty",
    "subcategory": "Makeup",
    "brand": "Chic Cosmetics",
    "stock": 91,
    "rating": "4.36",
    "review_count": 3110,
    "tags": [
      "lipstick",
      "matte",
      "red",
      "makeup"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/beauty/red-lipstick/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/beauty/red-lipstick/1.webp",
      "https://cdn.dummyjson.com/product-images/beauty/red-lipstick/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#4 beauty)"
  },
  {
    "name": "Calvin Klein CK One Eau de Toilette 100ml",
    "slug": "calvin-klein-ck-one-edt",
    "description": "CK One by Calvin Klein is a classic unisex fragrance, known for its fresh and clean scent. It's a versatile fragrance suitable for everyday wear.",
    "price": 4600,
    "discount_price": 3699,
    "category": "Beauty",
    "subcategory": "Fragrances",
    "brand": "Calvin Klein",
    "stock": 29,
    "rating": "4.37",
    "review_count": 2640,
    "tags": [
      "perfume",
      "fragrance",
      "unisex",
      "ck-one"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/1.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/2.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/calvin-klein-ck-one/3.webp"
    ],
    "image_source": "DummyJSON (#6 fragrances)"
  },
  {
    "name": "Chanel Coco Noir Eau de Parfum 100ml",
    "slug": "chanel-coco-noir-eau-de-parfum",
    "description": "Coco Noir by Chanel is an elegant and mysterious fragrance, featuring notes of grapefruit, rose, and sandalwood. Perfect for evening occasions.",
    "price": 12500,
    "discount_price": 10990,
    "category": "Beauty",
    "subcategory": "Fragrances",
    "brand": "Chanel",
    "stock": 58,
    "rating": "4.26",
    "review_count": 1430,
    "tags": [
      "perfume",
      "luxury",
      "fragrance",
      "chanel"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/1.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/2.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/chanel-coco-noir-eau-de/3.webp"
    ],
    "image_source": "DummyJSON (#7 fragrances)"
  },
  {
    "name": "Gucci Bloom Floral Eau de Parfum 100ml",
    "slug": "gucci-bloom-eau-de-parfum",
    "description": "Gucci Bloom by Gucci is a floral and captivating fragrance, with notes of tuberose, jasmine, and Rangoon creeper. It's a modern and romantic scent.",
    "price": 9800,
    "discount_price": 8499,
    "category": "Beauty",
    "subcategory": "Fragrances",
    "brand": "Gucci",
    "stock": 91,
    "rating": "2.74",
    "review_count": 1780,
    "tags": [
      "perfume",
      "floral",
      "fragrance",
      "gucci"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/1.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/2.webp",
      "https://cdn.dummyjson.com/product-images/fragrances/gucci-bloom-eau-de/3.webp"
    ],
    "image_source": "DummyJSON (#10 fragrances)"
  },
  {
    "name": "Olay Ultra Moisture Shea Butter Body Wash",
    "slug": "olay-shea-butter-body-wash",
    "description": "Olay Ultra Moisture Shea Butter Body Wash is a luxurious body wash that hydrates and nourishes your skin with the moisturizing power of shea butter. Enjoy a rich lather and silky-smooth skin.",
    "price": 799,
    "discount_price": 599,
    "category": "Beauty",
    "subcategory": "Bath & Body",
    "brand": "Olay",
    "stock": 34,
    "rating": "4.51",
    "review_count": 2890,
    "tags": [
      "body-wash",
      "shea-butter",
      "skincare",
      "olay"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/1.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/2.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/olay-ultra-moisture-shea-butter-body-wash/3.webp"
    ],
    "image_source": "DummyJSON (#119 skin-care)"
  },
  {
    "name": "Vaseline Men Fast-Absorbing Body & Face Lotion",
    "slug": "vaseline-men-body-face-lotion",
    "description": "Vaseline Men Body and Face Lotion is a specially formulated lotion designed to provide long-lasting moisture to men's skin. It absorbs quickly and helps keep the skin hydrated and healthy.",
    "price": 549,
    "discount_price": 429,
    "category": "Beauty",
    "subcategory": "Skincare",
    "brand": "Vaseline",
    "stock": 95,
    "rating": "3.16",
    "review_count": 3340,
    "tags": [
      "lotion",
      "moisturizer",
      "skincare",
      "vaseline"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/1.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/2.webp",
      "https://cdn.dummyjson.com/product-images/skin-care/vaseline-men-body-and-face-lotion/3.webp"
    ],
    "image_source": "DummyJSON (#120 skin-care)"
  },
  {
    "name": "Pro English Willow Match Cricket Bat",
    "slug": "pro-english-willow-cricket-bat",
    "description": "The Cricket Bat is an essential piece of cricket equipment used by batsmen to hit the cricket ball. It is made of wood and comes in various sizes and designs.",
    "price": 3499,
    "discount_price": 2699,
    "category": "Sports",
    "subcategory": "Cricket",
    "brand": "ProSport",
    "stock": 98,
    "rating": "3.17",
    "review_count": 1620,
    "tags": [
      "cricket",
      "bat",
      "willow",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-bat/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-bat/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-bat/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#143 sports-accessories)"
  },
  {
    "name": "Hand-Stitched Red Leather Match Cricket Ball",
    "slug": "leather-match-cricket-ball",
    "description": "The Cricket Ball is a hard leather ball used in the sport of cricket. It is bowled and batted in the game, and its hardness and seam contribute to the dynamics of cricket play.",
    "price": 899,
    "discount_price": 649,
    "category": "Sports",
    "subcategory": "Cricket",
    "brand": "ProSport",
    "stock": 30,
    "rating": "3.53",
    "review_count": 1180,
    "tags": [
      "cricket",
      "ball",
      "leather",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-ball/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-ball/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-ball/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#142 sports-accessories)"
  },
  {
    "name": "ProGuard Steel-Grill Protective Cricket Helmet",
    "slug": "titanium-grill-cricket-helmet",
    "description": "The Cricket Helmet is a protective headgear worn by cricket players, especially batsmen and wicketkeepers. It provides protection against fast bowling and bouncers.",
    "price": 2999,
    "discount_price": 2299,
    "category": "Sports",
    "subcategory": "Cricket",
    "brand": "ProGuard",
    "stock": 15,
    "rating": "4.69",
    "review_count": 890,
    "tags": [
      "cricket",
      "helmet",
      "safety",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/2.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/3.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/cricket-helmet/4.webp"
    ],
    "image_source": "DummyJSON (#144 sports-accessories)"
  },
  {
    "name": "All-Court Official Size 7 Basketball",
    "slug": "official-size-7-basketball",
    "description": "The Basketball is a standard ball used in basketball games. It is designed for dribbling, shooting, and passing in the game of basketball, suitable for both indoor and outdoor play.",
    "price": 1499,
    "discount_price": 1099,
    "category": "Sports",
    "subcategory": "Basketball",
    "brand": "CourtKing",
    "stock": 75,
    "rating": "4.66",
    "review_count": 2140,
    "tags": [
      "basketball",
      "outdoor",
      "ball",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/basketball/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/basketball/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/basketball/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#140 sports-accessories)"
  },
  {
    "name": "Pro Match-Grade Stitched Size 5 Football",
    "slug": "pro-stitched-match-football",
    "description": "The Football, also known as a soccer ball, is the standard ball used in the sport of football (soccer). It is designed for kicking and passing in the game.",
    "price": 1699,
    "discount_price": 1249,
    "category": "Sports",
    "subcategory": "Football",
    "brand": "StrikePro",
    "stock": 96,
    "rating": "3.28",
    "review_count": 2730,
    "tags": [
      "football",
      "soccer",
      "ball",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/football/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/football/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/football/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#147 sports-accessories)"
  },
  {
    "name": "Lightweight Graphite Frame Tennis Racket",
    "slug": "graphite-pro-tennis-racket",
    "description": "The Tennis Racket is an essential piece of equipment used in the sport of tennis. It features a frame with strings and a grip, allowing players to hit the tennis ball.",
    "price": 4499,
    "discount_price": 3499,
    "category": "Sports",
    "subcategory": "Racket Sports",
    "brand": "AceCourt",
    "stock": 15,
    "rating": "4.03",
    "review_count": 960,
    "tags": [
      "tennis",
      "racket",
      "graphite",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/tennis-racket/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/tennis-racket/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/tennis-racket/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#152 sports-accessories)"
  },
  {
    "name": "Tournament Grade Goose Feather Shuttlecock",
    "slug": "tournament-feather-shuttlecock",
    "description": "The Feather Shuttlecock is used in the sport of badminton. It features natural feathers and is designed for high-speed play, providing stability and accuracy during matches.",
    "price": 699,
    "discount_price": 529,
    "category": "Sports",
    "subcategory": "Badminton",
    "brand": "AceCourt",
    "stock": 95,
    "rating": "2.85",
    "review_count": 1840,
    "tags": [
      "badminton",
      "shuttlecock",
      "feather",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/feather-shuttlecock/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/feather-shuttlecock/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/feather-shuttlecock/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#146 sports-accessories)"
  },
  {
    "name": "Soft-Leather Infield Baseball Catching Glove",
    "slug": "leather-infield-baseball-glove",
    "description": "The Baseball Glove is a protective glove worn by baseball players. It is designed to catch and field the baseball, providing players with comfort and control during the game.",
    "price": 2499,
    "discount_price": 1899,
    "category": "Sports",
    "subcategory": "Baseball",
    "brand": "FieldMaster",
    "stock": 22,
    "rating": "3.96",
    "review_count": 640,
    "tags": [
      "baseball",
      "glove",
      "leather",
      "sports"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/1.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/2.webp",
      "https://cdn.dummyjson.com/product-images/sports-accessories/baseball-glove/3.webp"
    ],
    "image_source": "DummyJSON (#139 sports-accessories)"
  },
  {
    "name": "Atomic Habits by James Clear",
    "slug": "atomic-habits-james-clear",
    "description": "An easy and proven way to build good habits and break bad ones using tiny 1% daily improvements.",
    "price": 799,
    "discount_price": 499,
    "category": "Books",
    "subcategory": "Self-Help",
    "brand": "Penguin Random House",
    "stock": 140,
    "rating": "4.90",
    "review_count": 18420,
    "tags": [
      "habits",
      "productivity",
      "self-help",
      "bestseller"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780735211292-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9780735211292)"
  },
  {
    "name": "The Psychology of Money by Morgan Housel",
    "slug": "the-psychology-of-money",
    "description": "Timeless lessons on wealth, greed, and happiness through 19 short stories exploring how people think about money.",
    "price": 499,
    "discount_price": 329,
    "category": "Books",
    "subcategory": "Personal Finance",
    "brand": "Jaico Publishing",
    "stock": 180,
    "rating": "4.85",
    "review_count": 14320,
    "tags": [
      "finance",
      "investing",
      "money",
      "bestseller"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780857197689-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9780857197689)"
  },
  {
    "name": "Clean Code by Robert C. Martin",
    "slug": "clean-code-robert-martin",
    "description": "A handbook of agile software craftsmanship covering readable code, refactoring, testing, and clean design.",
    "price": 3499,
    "discount_price": 2799,
    "category": "Books",
    "subcategory": "Technology",
    "brand": "Pearson Education",
    "stock": 65,
    "rating": "4.80",
    "review_count": 6420,
    "tags": [
      "programming",
      "software",
      "engineering",
      "coding"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780132350884-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9780132350884)"
  },
  {
    "name": "Sapiens: A Brief History of Humankind",
    "slug": "sapiens-yuval-noah-harari",
    "description": "Yuval Noah Harari's global bestseller tracing human evolution from cognitive revolution to modern civilization.",
    "price": 699,
    "discount_price": 469,
    "category": "Books",
    "subcategory": "History",
    "brand": "Vintage Books",
    "stock": 110,
    "rating": "4.80",
    "review_count": 11250,
    "tags": [
      "history",
      "non-fiction",
      "science",
      "bestseller"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780062316097-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9780062316097)"
  },
  {
    "name": "Deep Work by Cal Newport",
    "slug": "deep-work-cal-newport",
    "description": "Rules for focused success in a distracted world \u2014 practical strategies to master cognitively demanding skills.",
    "price": 599,
    "discount_price": 389,
    "category": "Books",
    "subcategory": "Self-Help",
    "brand": "Grand Central Publishing",
    "stock": 95,
    "rating": "4.75",
    "review_count": 8340,
    "tags": [
      "focus",
      "productivity",
      "career",
      "self-help"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9781455586691-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9781455586691)"
  },
  {
    "name": "Rich Dad Poor Dad by Robert T. Kiyosaki",
    "slug": "rich-dad-poor-dad",
    "description": "What the rich teach their kids about money, assets, liabilities, and building financial independence.",
    "price": 499,
    "discount_price": 349,
    "category": "Books",
    "subcategory": "Personal Finance",
    "brand": "Plata Publishing",
    "stock": 160,
    "rating": "4.70",
    "review_count": 19540,
    "tags": [
      "finance",
      "wealth",
      "mindset",
      "bestseller"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9781612680194-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9781612680194-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9781612680194-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9781612680194)"
  },
  {
    "name": "Ikigai: The Japanese Secret to a Long and Happy Life",
    "slug": "ikigai-hector-garcia",
    "description": "Discover purpose, mindfulness, and daily joy through lessons learned from Okinawa's centenarians.",
    "price": 550,
    "discount_price": 349,
    "category": "Books",
    "subcategory": "Wellness",
    "brand": "Penguin Life",
    "stock": 150,
    "rating": "4.75",
    "review_count": 16210,
    "tags": [
      "ikigai",
      "mindfulness",
      "wellness",
      "japan"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9780143130727-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780143130727-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780143130727-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9780143130727)"
  },
  {
    "name": "The Alchemist by Paulo Coelho",
    "slug": "the-alchemist-paulo-coelho",
    "description": "The beloved modern fable of Santiago, an Andalusian shepherd boy who travels across Egypt chasing his destiny.",
    "price": 399,
    "discount_price": 269,
    "category": "Books",
    "subcategory": "Fiction",
    "brand": "HarperCollins",
    "stock": 175,
    "rating": "4.80",
    "review_count": 21800,
    "tags": [
      "fiction",
      "classic",
      "inspiration",
      "novel"
    ],
    "image_url": "https://covers.openlibrary.org/b/isbn/9780062315007-L.jpg?default=false",
    "images": [
      "https://covers.openlibrary.org/b/isbn/9780062315007-L.jpg?default=false",
      "https://covers.openlibrary.org/b/isbn/9780062315007-M.jpg?default=false"
    ],
    "image_source": "Open Library Covers (ISBN 9780062315007)"
  },
  {
    "name": "Classic Colorful Building Bricks 500-Piece Box",
    "slug": "classic-building-bricks-500-box",
    "description": "Interlocking multi-color creative building bricks to spark imagination, architectural play, and fine motor skills.",
    "price": 2999,
    "discount_price": 2299,
    "category": "Toys",
    "subcategory": "Building Sets",
    "brand": "BrickCraft",
    "stock": 75,
    "rating": "4.85",
    "review_count": 2430,
    "tags": [
      "lego",
      "bricks",
      "building",
      "creative"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Pile_of_lego_blocks.jpg/960px-Pile_of_lego_blocks.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Pile_of_lego_blocks.jpg/960px-Pile_of_lego_blocks.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Playing_with_Lego_bricks.jpg/960px-Playing_with_Lego_bricks.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "Staunton Walnut & Maple Wooden Chess Set",
    "slug": "staunton-wooden-chess-set",
    "description": "Tournament-style weighted Staunton chessmen paired with a handcrafted walnut and maple wooden chessboard.",
    "price": 2499,
    "discount_price": 1899,
    "category": "Toys",
    "subcategory": "Board Games",
    "brand": "RoyalBoard",
    "stock": 58,
    "rating": "4.80",
    "review_count": 1390,
    "tags": [
      "chess",
      "board-game",
      "wooden",
      "strategy"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Staunton_chess_set_on_a_walnut_and_maple_board.jpg/960px-Staunton_chess_set_on_a_walnut_and_maple_board.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Staunton_chess_set_on_a_walnut_and_maple_board.jpg/960px-Staunton_chess_set_on_a_walnut_and_maple_board.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Chess_game_Staunton_No._6_perfil_view_8.jpg/960px-Chess_game_Staunton_No._6_perfil_view_8.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "3x3 Stickerless Speed Rubik's Cube",
    "slug": "speed-3x3-rubiks-cube",
    "description": "Smooth anti-pop corner-cutting 3x3 speed cube engineered for fast solves, brain training, and travel play.",
    "price": 699,
    "discount_price": 449,
    "category": "Toys",
    "subcategory": "Puzzles",
    "brand": "CubePro",
    "stock": 190,
    "rating": "4.75",
    "review_count": 3910,
    "tags": [
      "rubiks-cube",
      "puzzle",
      "speedcube",
      "brain-teaser"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Rubiks_Cube_solved_cubemeister_com.jpg/960px-Rubiks_Cube_solved_cubemeister_com.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Rubiks_Cube_solved_cubemeister_com.jpg/960px-Rubiks_Cube_solved_cubemeister_com.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Rubiks_cube_by_keqs.jpg/960px-Rubiks_cube_by_keqs.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "Soft Cuddly Classic Plush Teddy Bear",
    "slug": "classic-plush-teddy-bear",
    "description": "Ultra-soft hypoallergenic plush teddy bear with stitched safety eyes \u2014 ideal gift for toddlers and kids.",
    "price": 1299,
    "discount_price": 899,
    "category": "Toys",
    "subcategory": "Plush & Soft Toys",
    "brand": "SnuggleKin",
    "stock": 115,
    "rating": "4.70",
    "review_count": 1680,
    "tags": [
      "teddy-bear",
      "plush",
      "soft-toy",
      "gift"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg/960px-Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg/960px-Cute_teddy_bear_is_sitting_on_the_wooden_desk_and_looking_out_of_the_window.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/f/f9/Red_teddy_bear_on_a_seat_-_geograph.org.uk_-_5050874.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "2.4GHz Off-Road Remote Control SUV Car",
    "slug": "off-road-remote-control-rc-car",
    "description": "Rugged shock-absorbing off-road RC car with multi-directional radio controller and rechargeable battery pack.",
    "price": 2799,
    "discount_price": 2099,
    "category": "Toys",
    "subcategory": "Remote Control",
    "brand": "TurboRC",
    "stock": 62,
    "rating": "4.65",
    "review_count": 1450,
    "tags": [
      "rc-car",
      "remote-control",
      "off-road",
      "vehicle"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/e/ee/Hummer_rc_car_remote_control_picture.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/e/ee/Hummer_rc_car_remote_control_picture.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/b/b4/RC_Car_remote_control.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/RC_car_remote_controller.jpg/960px-RC_car_remote_controller.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "1000-Piece Interlocking Classic Jigsaw Puzzle",
    "slug": "classic-1000-piece-jigsaw-puzzle",
    "description": "Precision-cut thick recycled board jigsaw puzzle pieces designed for family game nights and mindful focus.",
    "price": 999,
    "discount_price": 749,
    "category": "Toys",
    "subcategory": "Puzzles",
    "brand": "MindPiece",
    "stock": 105,
    "rating": "4.60",
    "review_count": 870,
    "tags": [
      "jigsaw",
      "puzzle",
      "family",
      "indoor"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Red_jigsaw_puzzle_piece_on_green_pieces.jpg/960px-Red_jigsaw_puzzle_piece_on_green_pieces.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Red_jigsaw_puzzle_piece_on_green_pieces.jpg/960px-Red_jigsaw_puzzle_piece_on_green_pieces.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Red_jigsaw_puzzle_pieces.jpg/960px-Red_jigsaw_puzzle_pieces.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "DIY Hydraulic STEM Robotic Arm Kit",
    "slug": "hydraulic-stem-robot-arm-kit",
    "description": "Water-powered multi-axis hydraulic robotic arm STEM engineering kit with working claw gripper \u2014 no batteries needed.",
    "price": 2299,
    "discount_price": 1799,
    "category": "Toys",
    "subcategory": "STEM & Robotics",
    "brand": "StemSpark",
    "stock": 48,
    "rating": "4.85",
    "review_count": 920,
    "tags": [
      "stem",
      "robot",
      "robotics",
      "educational"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Hydraulic_toy_robot_arm.jpg/960px-Hydraulic_toy_robot_arm.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Hydraulic_toy_robot_arm.jpg/960px-Hydraulic_toy_robot_arm.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Hydraulic_toy_robot_arm_gripper.jpg/960px-Hydraulic_toy_robot_arm_gripper.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Hydraulic_toy_robot_arm_hinge.jpg/960px-Hydraulic_toy_robot_arm_hinge.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "Wooden Tangram Geometric Shape Puzzle Set",
    "slug": "wooden-tangram-puzzle-set",
    "description": "Classic 7-piece painted wooden tangram puzzle teaching spatial reasoning, geometry, and creative patterns.",
    "price": 649,
    "discount_price": 479,
    "category": "Toys",
    "subcategory": "Educational Toys",
    "brand": "MontessoriPlay",
    "stock": 130,
    "rating": "4.70",
    "review_count": 760,
    "tags": [
      "tangram",
      "wooden",
      "montessori",
      "educational"
    ],
    "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Tangram_set_00.jpg/960px-Tangram_set_00.jpg",
    "images": [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Tangram_set_00.jpg/960px-Tangram_set_00.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Paradoxe_tangram.jpg/960px-Paradoxe_tangram.jpg"
    ],
    "image_source": "Wikimedia Commons"
  },
  {
    "name": "Nescafe Classic Rich Roast Instant Coffee 200g",
    "slug": "nescafe-classic-instant-coffee",
    "description": "Quality coffee from Nescafe, available in various blends for a rich and satisfying cup.",
    "price": 649,
    "discount_price": 549,
    "category": "Grocery",
    "subcategory": "Coffee & Tea",
    "brand": "Nescafe",
    "stock": 57,
    "rating": "4.82",
    "review_count": 5420,
    "tags": [
      "coffee",
      "instant-coffee",
      "nescafe",
      "beverage"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#34 groceries)"
  },
  {
    "name": "Pure Raw Wildflower Natural Honey 500g Jar",
    "slug": "pure-raw-wildflower-honey-jar",
    "description": "Pure and natural honey in a convenient jar, perfect for sweetening beverages or drizzling over food.",
    "price": 449,
    "discount_price": 349,
    "category": "Grocery",
    "subcategory": "Honey & Spreads",
    "brand": "NaturePure",
    "stock": 34,
    "rating": "3.97",
    "review_count": 2890,
    "tags": [
      "honey",
      "organic",
      "natural",
      "sweetener"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/honey-jar/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/honey-jar/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/honey-jar/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#27 groceries)"
  },
  {
    "name": "Cold-Pressed Pure Cooking Oil 1L Bottle",
    "slug": "cold-pressed-cooking-oil-1l",
    "description": "Versatile cooking oil suitable for frying, saut\u00e9ing, and various culinary applications.",
    "price": 349,
    "discount_price": 289,
    "category": "Grocery",
    "subcategory": "Cooking Oils",
    "brand": "GoldenDrop",
    "stock": 15,
    "rating": "4.80",
    "review_count": 3120,
    "tags": [
      "cooking-oil",
      "kitchen",
      "staple",
      "pure"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#20 groceries)"
  },
  {
    "name": "Premium Aged Long-Grain Basmati Rice 5kg",
    "slug": "aged-long-grain-basmati-rice-5kg",
    "description": "High-quality rice, a staple for various cuisines and a versatile base for many dishes.",
    "price": 899,
    "discount_price": 749,
    "category": "Grocery",
    "subcategory": "Grains & Staples",
    "brand": "RoyalHarvest",
    "stock": 59,
    "rating": "3.18",
    "review_count": 4310,
    "tags": [
      "rice",
      "basmati",
      "grains",
      "staple"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/rice/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/rice/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/rice/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#38 groceries)"
  },
  {
    "name": "ProFit Whey Protein Nutrition Powder 1kg",
    "slug": "whey-nutrition-protein-powder-1kg",
    "description": "Nutrient-packed protein powder, ideal for supplementing your diet with essential proteins.",
    "price": 2499,
    "discount_price": 1999,
    "category": "Grocery",
    "subcategory": "Health & Nutrition",
    "brand": "ProFit",
    "stock": 80,
    "rating": "4.18",
    "review_count": 1950,
    "tags": [
      "protein",
      "whey",
      "fitness",
      "nutrition"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/protein-powder/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/protein-powder/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/protein-powder/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#36 groceries)"
  },
  {
    "name": "Farm-Fresh Pasteurized Full Cream Milk 1L",
    "slug": "farm-fresh-full-cream-milk-1l",
    "description": "Fresh and nutritious milk, a staple for various recipes and daily consumption.",
    "price": 99,
    "discount_price": 85,
    "category": "Grocery",
    "subcategory": "Dairy",
    "brand": "DairyPure",
    "stock": 27,
    "rating": "2.61",
    "review_count": 2670,
    "tags": [
      "milk",
      "dairy",
      "fresh",
      "daily"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/milk/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/milk/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/milk/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#32 groceries)"
  },
  {
    "name": "Farm-Fresh Free-Range Eggs Pack of 12",
    "slug": "farm-fresh-brown-eggs-pack-12",
    "description": "Fresh eggs, a versatile ingredient for baking, cooking, or breakfast.",
    "price": 165,
    "discount_price": 139,
    "category": "Grocery",
    "subcategory": "Dairy & Eggs",
    "brand": "FarmSelect",
    "stock": 15,
    "rating": "2.53",
    "review_count": 3410,
    "tags": [
      "eggs",
      "protein",
      "fresh",
      "breakfast"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/eggs/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/eggs/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/eggs/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#23 groceries)"
  },
  {
    "name": "Fresh Handpicked Sweet Strawberries 250g",
    "slug": "fresh-handpicked-strawberries-250g",
    "description": "Sweet and succulent strawberries, great for snacking, desserts, or blending into smoothies.",
    "price": 249,
    "discount_price": 199,
    "category": "Grocery",
    "subcategory": "Fresh Fruits",
    "brand": "OrchardFresh",
    "stock": 46,
    "rating": "3.08",
    "review_count": 1580,
    "tags": [
      "strawberries",
      "fruit",
      "fresh",
      "organic"
    ],
    "image_url": "https://cdn.dummyjson.com/product-images/groceries/strawberry/1.webp",
    "images": [
      "https://cdn.dummyjson.com/product-images/groceries/strawberry/1.webp",
      "https://cdn.dummyjson.com/product-images/groceries/strawberry/thumbnail.webp"
    ],
    "image_source": "DummyJSON (#40 groceries)"
  }
];

export function getProductImage(slug) {
  return PRODUCT_IMAGES[slug] || null;
}
