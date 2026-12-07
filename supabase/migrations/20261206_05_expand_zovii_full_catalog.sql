-- ============================================================================
-- ZOVII — Full Multi-Category Visual Catalogue Expansion (12 Additional Products + Subcategory Images)
-- Version: 20261206_05_expand_zovii_full_catalog
-- ============================================================================
-- INSTRUCTIONS: Execute manually in Supabase SQL Editor AFTER running:
--   `supabase/migrations/20261206_04_seed_zovii_catalog.sql`
-- Safe & idempotent (uses ON CONFLICT DO UPDATE / DO NOTHING).
-- ============================================================================

-- 1. Clear stale placeholder image_path & assign distinct studio images per category/subcategory
UPDATE public.categories SET image_path = NULL WHERE image_path = 'categories/fashion.webp';

UPDATE public.categories SET image_url = '/images/prod-fashion.jpg', image_alt_text = 'ZOVII Fashion & Mens Wear' WHERE slug IN ('fashion', 'mens-wear') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-womens-dress.svg', image_alt_text = 'ZOVII Womens Linen Wear' WHERE slug = 'womens-wear' AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-kids-wear.svg', image_alt_text = 'ZOVII Kids Organic Wear' WHERE slug = 'kids-wear' AND image_path IS NULL;

UPDATE public.categories SET image_url = '/images/prod-electronics.svg', image_alt_text = 'ZOVII Audio & Headphones' WHERE slug IN ('electronics', 'headphones') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-smartphone.svg', image_alt_text = 'ZOVII 5G Smartphones & Mobiles' WHERE slug = 'mobiles' AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-smartwatch.svg', image_alt_text = 'ZOVII Smartwatches & Tech Accessories' WHERE slug = 'tech-accessories' AND image_path IS NULL;

UPDATE public.categories SET image_url = '/images/prod-beauty.jpg', image_alt_text = 'ZOVII Botanical Skincare' WHERE slug IN ('beauty', 'skincare', 'personal-care') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-makeup.svg', image_alt_text = 'ZOVII Mineral Makeup' WHERE slug = 'makeup' AND image_path IS NULL;

UPDATE public.categories SET image_url = '/images/prod-home.jpg', image_alt_text = 'ZOVII Home Decor & Lighting' WHERE slug IN ('home-and-living', 'home-decor') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-kitchen.svg', image_alt_text = 'ZOVII Kitchen & Dining Stoneware' WHERE slug = 'kitchen' AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-furniture.svg', image_alt_text = 'ZOVII Solid Oak Furniture' WHERE slug = 'furniture' AND image_path IS NULL;

UPDATE public.categories SET image_url = '/images/prod-watch.jpg', image_alt_text = 'ZOVII Watches & Accessories' WHERE slug IN ('accessories', 'watches') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-jewellery.svg', image_alt_text = 'ZOVII 18k Gold Vermeil Jewellery' WHERE slug = 'jewellery' AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-bag.jpg', image_alt_text = 'ZOVII Leather Totes & Handbags' WHERE slug = 'bags' AND image_path IS NULL;

UPDATE public.categories SET image_url = '/images/prod-shoes.svg', image_alt_text = 'ZOVII Sneakers & Men Shoes' WHERE slug IN ('footwear', 'shoes', 'men-shoes') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-sandals.svg', image_alt_text = 'ZOVII Leather Sandals & Women Footwear' WHERE slug IN ('sandals', 'women-shoes', 'slippers') AND image_path IS NULL;

UPDATE public.categories SET image_url = '/images/prod-travel.svg', image_alt_text = 'ZOVII Travel & Lifestyle' WHERE slug IN ('lifestyle', 'travel-products') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-fitness.svg', image_alt_text = 'ZOVII Fitness & Yoga Gear' WHERE slug = 'fitness' AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-stationery.svg', image_alt_text = 'ZOVII Linen Stationery & Pens' WHERE slug = 'stationery' AND image_path IS NULL;

-- 2. Seed 12 Additional Products Covering Every Category & Subcategory
INSERT INTO public.products (
  name, slug, product_code, sku_prefix, short_description, description,
  brand_id, category_id, subcategory_id, status, product_type,
  is_featured, is_new_arrival, is_bestseller,
  search_keywords, return_eligible, warranty_info, country_of_origin
)
VALUES
  (
    'Sage Organic Linen Midi Wrap Dress',
    'sage-linen-midi-wrap-dress',
    'ZOV-PRD-008',
    'ZOV-WDR',
    'Airy waist-tie linen midi dress with breathable drape for warm days.',
    'Tailored by ZOVII Studio from washed European flax linen with adjustable wrap waist and deep side pockets.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-studio'),
    (SELECT id FROM public.categories WHERE slug = 'fashion'),
    (SELECT id FROM public.categories WHERE slug = 'womens-wear'),
    'active', 'variant', TRUE, TRUE, FALSE,
    ARRAY['dress', 'women dress', 'linen dress', 'womens wear', 'midi'],
    TRUE, '7-day easy exchange', 'India'
  ),
  (
    'Kids Organic Cotton Knit & Jogger Set',
    'kids-organic-knit-co-ord-set',
    'ZOV-PRD-009',
    'ZOV-KID',
    'Ultra-soft combed organic cotton sweater & drawstring joggers for everyday play.',
    'Breathable 100% GOTS-grade organic cotton knit top with wooden shoulder buttons and matching French terry joggers.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-studio'),
    (SELECT id FROM public.categories WHERE slug = 'fashion'),
    (SELECT id FROM public.categories WHERE slug = 'kids-wear'),
    'active', 'variant', FALSE, TRUE, FALSE,
    ARRAY['kids', 'sweater', 'joggers', 'kids wear', 'cotton'],
    TRUE, '7-day easy exchange', 'India'
  ),
  (
    '5G Titanium Flagship Smartphone & Earbuds',
    'titanium-5g-smartphone-earbuds-bundle',
    'ZOV-PRD-010',
    'ZOV-MOB',
    '6.7-inch LTPO OLED smartphone paired with low-latency matte wireless earbuds.',
    'Flagship mobile productivity bundle with 120Hz OLED display, all-day battery life, and true wireless charging case.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-sound'),
    (SELECT id FROM public.categories WHERE slug = 'electronics'),
    (SELECT id FROM public.categories WHERE slug = 'mobiles'),
    'active', 'variant', TRUE, TRUE, TRUE,
    ARRAY['mobile', 'smartphone', '5g', 'phone', 'earbuds'],
    TRUE, '1 Year Manufacturer Warranty', 'India'
  ),
  (
    'AMOLED Ceramic Bezel Smartwatch',
    'amoled-ceramic-bezel-smartwatch',
    'ZOV-PRD-011',
    'ZOV-SMW',
    '10-day battery fitness & notification smartwatch with woven sage nylon band.',
    'Brushed steel casing, always-on sapphire AMOLED dial, heart rate tracking, and IP68 water resistance.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-sound'),
    (SELECT id FROM public.categories WHERE slug = 'electronics'),
    (SELECT id FROM public.categories WHERE slug = 'tech-accessories'),
    'active', 'variant', TRUE, FALSE, TRUE,
    ARRAY['smartwatch', 'fitness tracker', 'amoled', 'watch', 'tech'],
    TRUE, '1 Year Brand Warranty', 'India'
  ),
  (
    'Mineral Cheek Palette & Velvet Lip Duo',
    'mineral-blush-palette-velvet-lip-duo',
    'ZOV-PRD-012',
    'ZOV-MKP',
    'Talc-free terracotta cheek trio with two hydrating matte botanical lip tints.',
    'Dermatologically tested buildable mineral pigments infused with squalane and rosehip oil for natural warm radiance.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-botanics'),
    (SELECT id FROM public.categories WHERE slug = 'beauty'),
    (SELECT id FROM public.categories WHERE slug = 'makeup'),
    'active', 'simple', TRUE, TRUE, TRUE,
    ARRAY['makeup', 'lipstick', 'blush', 'palette', 'beauty'],
    FALSE, '24-month sealed shelf life', 'India'
  ),
  (
    'Stoneware Pour-Over Coffee & Mug Set',
    'stoneware-pour-over-coffee-carafe-set',
    'ZOV-PRD-013',
    'ZOV-KTC',
    'Hand-glazed ceramic coffee dripper carafe with walnut collar and two espresso mugs.',
    'Kiln-fired artisanal stoneware retaining brew heat evenly, finished in matte warm ivory and muted sage glaze.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-living'),
    (SELECT id FROM public.categories WHERE slug = 'home-and-living'),
    (SELECT id FROM public.categories WHERE slug = 'kitchen'),
    'active', 'simple', TRUE, TRUE, FALSE,
    ARRAY['kitchen', 'coffee', 'mugs', 'stoneware', 'dining'],
    TRUE, 'Transit Breakage Replacement', 'India'
  ),
  (
    'Solid Oak & Bouclé Accent Lounge Chair',
    'scandinavian-oak-boucle-lounge-chair',
    'ZOV-PRD-014',
    'ZOV-FUR',
    'Kiln-dried solid oak frame upholstered in cream bouclé wool blend with sage throw pillow.',
    'Low-profile reading chair built with mortise-and-tenon oak joinery and high-resilience pocket foam cushioning.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-living'),
    (SELECT id FROM public.categories WHERE slug = 'home-and-living'),
    (SELECT id FROM public.categories WHERE slug = 'furniture'),
    'active', 'simple', TRUE, FALSE, FALSE,
    ARRAY['furniture', 'chair', 'oak', 'living room', 'boucle'],
    TRUE, '3 Year Frame Warranty', 'India'
  ),
  (
    'Handcrafted Cognac Leather Dual-Strap Sandals',
    'cognac-leather-dual-strap-sandals',
    'ZOV-PRD-015',
    'ZOV-SND',
    'Vegetable-tanned cognac straps over ergonomic contoured cork and suede footbed.',
    'Moulded cork-latex sole with brushed antique brass buckles crafted for all-day walking comfort.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-footwear'),
    (SELECT id FROM public.categories WHERE slug = 'footwear'),
    (SELECT id FROM public.categories WHERE slug = 'sandals'),
    'active', 'variant', TRUE, TRUE, TRUE,
    ARRAY['sandals', 'slippers', 'leather', 'footwear', 'cork'],
    TRUE, '90-day sole warranty', 'India'
  ),
  (
    '18k Gold Vermeil Hoops & Coin Pendant Set',
    '18k-vermeil-hoops-pendant-jewellery-set',
    'ZOV-PRD-016',
    'ZOV-JWL',
    'Hypoallergenic recycled sterling silver plated in thick 18k brushed gold.',
    'Tarnish-resistant sculpted everyday hoops paired with an adjustable 45cm textured medallion necklace.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-atelier'),
    (SELECT id FROM public.categories WHERE slug = 'accessories'),
    (SELECT id FROM public.categories WHERE slug = 'jewellery'),
    'active', 'simple', TRUE, TRUE, FALSE,
    ARRAY['jewellery', 'gold', 'earrings', 'necklace', 'vermeil'],
    TRUE, '6-month plating warranty', 'India'
  ),
  (
    'Olive Waxed Canvas Weekender Duffel Bag',
    'olive-canvas-weekender-travel-duffel',
    'ZOV-PRD-017',
    'ZOV-TRV',
    'Cabin-friendly 38L travel weekender with saddle leather harness & brass zippers.',
    'Water-resistant 18oz waxed cotton canvas featuring padded 16-inch laptop sleeve and detached leather shoulder strap.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-atelier'),
    (SELECT id FROM public.categories WHERE slug = 'lifestyle'),
    (SELECT id FROM public.categories WHERE slug = 'travel-products'),
    'active', 'simple', TRUE, TRUE, TRUE,
    ARRAY['travel', 'duffel', 'bag', 'weekender', 'luggage'],
    TRUE, '2 Year Hardware Warranty', 'India'
  ),
  (
    'Natural Rubber Yoga Mat & Cork Block Kit',
    'sage-natural-rubber-yoga-mat-cork-set',
    'ZOV-PRD-018',
    'ZOV-FIT',
    '5mm non-slip grip sage rubber mat paired with 2 high-density Portuguese cork blocks & bottle.',
    'Studio-grade grounding mat with zero PVC or synthetic foam, bundled with a double-wall steel hydration flask.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-atelier'),
    (SELECT id FROM public.categories WHERE slug = 'lifestyle'),
    (SELECT id FROM public.categories WHERE slug = 'fitness'),
    'active', 'simple', FALSE, TRUE, FALSE,
    ARRAY['fitness', 'yoga', 'mat', 'workout', 'bottle'],
    TRUE, '1 Year Grip Guarantee', 'India'
  ),
  (
    'Linen Hardcover Journals & Brass Pen Set',
    'linen-hardcover-journal-brass-pen-set',
    'ZOV-PRD-019',
    'ZOV-STN',
    'Two 120gsm fountain-friendly clothbound A5 notebooks with solid brushed brass pen.',
    'Lay-flat Smyth-sewn binding in sage and oatmeal linen paired with a weighted refillable roller/fountain pen.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-atelier'),
    (SELECT id FROM public.categories WHERE slug = 'lifestyle'),
    (SELECT id FROM public.categories WHERE slug = 'stationery'),
    'active', 'simple', FALSE, TRUE, FALSE,
    ARRAY['stationery', 'notebook', 'journal', 'pen', 'desk'],
    TRUE, 'Defective replacement', 'India'
  )
ON CONFLICT (slug) DO UPDATE SET status = 'active', subcategory_id = EXCLUDED.subcategory_id;

-- 3. Seed Product Variants
INSERT INTO public.product_variants (product_id, sku, title, option_values, mrp, selling_price, sale_price, weight_grams, is_default, is_active) VALUES
  ((SELECT id FROM public.products WHERE slug = 'sage-linen-midi-wrap-dress'), 'ZOV-WDR-SGE-S', 'Sage / S', '{"color":"Sage","size":"S"}'::jsonb, 2999, 2499, 2299, 380, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'sage-linen-midi-wrap-dress'), 'ZOV-WDR-SGE-M', 'Sage / M', '{"color":"Sage","size":"M"}'::jsonb, 2999, 2499, 2299, 400, FALSE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'kids-organic-knit-co-ord-set'), 'ZOV-KID-BLH-4Y', 'Blush Cream / 4-5Y', '{"color":"Blush","size":"4-5Y"}'::jsonb, 1799, 1349, NULL, 320, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'titanium-5g-smartphone-earbuds-bundle'), 'ZOV-MOB-TIT-256', 'Matte Titanium / 256GB', '{"color":"Charcoal","size":"256GB"}'::jsonb, 49999, 44999, 42999, 265, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'amoled-ceramic-bezel-smartwatch'), 'ZOV-SMW-SGE-42', 'Sage Woven / 42mm', '{"color":"Sage","size":"42mm"}'::jsonb, 8999, 6999, 6499, 95, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'mineral-blush-palette-velvet-lip-duo'), 'ZOV-MKP-TER-01', 'Warm Terracotta Set', '{"color":"Terracotta","size":"3-Piece Kit"}'::jsonb, 1999, 1549, NULL, 185, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'stoneware-pour-over-coffee-carafe-set'), 'ZOV-KTC-IVR-3PC', 'Ivory & Sage / 3-Piece', '{"color":"Ivory","size":"3-Piece Set"}'::jsonb, 3199, 2499, NULL, 1450, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'scandinavian-oak-boucle-lounge-chair'), 'ZOV-FUR-OAK-01', 'Natural Oak / Ivory Bouclé', '{"color":"Ivory","size":"Standard"}'::jsonb, 16999, 13499, NULL, 12500, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'cognac-leather-dual-strap-sandals'), 'ZOV-SND-COG-7', 'Cognac / UK 7', '{"color":"Cognac","size":"UK 7"}'::jsonb, 2499, 1999, 1899, 540, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'cognac-leather-dual-strap-sandals'), 'ZOV-SND-COG-9', 'Cognac / UK 9', '{"color":"Cognac","size":"UK 9"}'::jsonb, 2499, 1999, 1899, 580, FALSE, TRUE),
  ((SELECT id FROM public.products WHERE slug = '18k-vermeil-hoops-pendant-jewellery-set'), 'ZOV-JWL-GLD-01', '18k Brushed Gold', '{"color":"Gold","size":"One Size"}'::jsonb, 3299, 2599, NULL, 65, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'olive-canvas-weekender-travel-duffel'), 'ZOV-TRV-OLV-38L', 'Olive Sage / 38L', '{"color":"Sage","size":"38L Cabin"}'::jsonb, 4999, 3899, NULL, 1180, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'sage-natural-rubber-yoga-mat-cork-set'), 'ZOV-FIT-SGE-SET', 'Sage Mat + Cork Kit', '{"color":"Sage","size":"5mm Studio"}'::jsonb, 3499, 2699, NULL, 2400, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'linen-hardcover-journal-brass-pen-set'), 'ZOV-STN-SGE-DUO', 'Sage & Oatmeal Duo + Pen', '{"color":"Sage","size":"A5 Set"}'::jsonb, 1599, 1199, NULL, 520, TRUE, TRUE)
ON CONFLICT (sku) DO NOTHING;

-- 4. Seed Product Images pointing to Local Studio Assets (public/images/)
INSERT INTO public.product_images (product_id, storage_path, public_url, alt_text, sort_order, is_primary)
SELECT p.id, img.storage_path, img.public_url, img.alt_text, 0, TRUE
FROM (VALUES
  ('sage-linen-midi-wrap-dress', 'local/prod-womens-dress.svg', '/images/prod-womens-dress.svg', 'Sage Organic Linen Midi Wrap Dress'),
  ('kids-organic-knit-co-ord-set', 'local/prod-kids-wear.svg', '/images/prod-kids-wear.svg', 'Kids Organic Cotton Knit & Jogger Set'),
  ('titanium-5g-smartphone-earbuds-bundle', 'local/prod-smartphone.svg', '/images/prod-smartphone.svg', '5G Titanium Flagship Smartphone & Earbuds'),
  ('amoled-ceramic-bezel-smartwatch', 'local/prod-smartwatch.svg', '/images/prod-smartwatch.svg', 'AMOLED Ceramic Bezel Smartwatch'),
  ('mineral-blush-palette-velvet-lip-duo', 'local/prod-makeup.svg', '/images/prod-makeup.svg', 'Mineral Cheek Palette & Velvet Lip Duo'),
  ('stoneware-pour-over-coffee-carafe-set', 'local/prod-kitchen.svg', '/images/prod-kitchen.svg', 'Stoneware Pour-Over Coffee & Mug Set'),
  ('scandinavian-oak-boucle-lounge-chair', 'local/prod-furniture.svg', '/images/prod-furniture.svg', 'Solid Oak & Bouclé Accent Lounge Chair'),
  ('cognac-leather-dual-strap-sandals', 'local/prod-sandals.svg', '/images/prod-sandals.svg', 'Handcrafted Cognac Leather Dual-Strap Sandals'),
  ('18k-vermeil-hoops-pendant-jewellery-set', 'local/prod-jewellery.svg', '/images/prod-jewellery.svg', '18k Gold Vermeil Hoops & Coin Pendant Set'),
  ('olive-canvas-weekender-travel-duffel', 'local/prod-travel.svg', '/images/prod-travel.svg', 'Olive Waxed Canvas Weekender Duffel Bag'),
  ('sage-natural-rubber-yoga-mat-cork-set', 'local/prod-fitness.svg', '/images/prod-fitness.svg', 'Natural Rubber Yoga Mat & Cork Block Kit'),
  ('linen-hardcover-journal-brass-pen-set', 'local/prod-stationery.svg', '/images/prod-stationery.svg', 'Linen Hardcover Journals & Brass Pen Set')
) AS img(slug, storage_path, public_url, alt_text)
JOIN public.products p ON p.slug = img.slug
WHERE NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

-- 5. Seed Opening Inventory in WH-MAIN for New Variants
INSERT INTO public.inventory (warehouse_id, variant_id, on_hand_qty, reserved_qty, low_stock_threshold)
SELECT w.id, pv.id, 25, 0, 5
FROM public.warehouses w
CROSS JOIN public.product_variants pv
WHERE w.code = 'WH-MAIN'
ON CONFLICT (warehouse_id, variant_id) DO NOTHING;

INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261206_05_expand_zovii_full_catalog', 'ZOVII Full Multi-Category Visual Catalogue Expansion (12 Additional Products & Subcategory Images)')
ON CONFLICT (version) DO UPDATE
  SET description = EXCLUDED.description,
      applied_at = NOW();
