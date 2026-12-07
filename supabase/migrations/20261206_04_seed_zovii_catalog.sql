-- ============================================================================
-- ZOVII — Complete Starter Catalogue Seed (Categories Images, Brands, Products, Variants, Stock, Banners, Shipping)
-- Version: 20261206_04_seed_zovii_catalog
-- ============================================================================
-- INSTRUCTIONS: Execute manually in Supabase SQL Editor AFTER running:
--   1. database_setup.sql
--   2. supabase/migrations/20261204_02_phase2_storefront.sql
--   3. supabase/migrations/20261205_03_admin_and_shop_completion.sql
-- Safe & idempotent (uses ON CONFLICT DO UPDATE / DO NOTHING).
-- ============================================================================

-- 1. Ensure Store Name = ZOVII
UPDATE public.website_settings
SET
  store_name = 'ZOVII',
  tagline = 'Shop Happy, Live Happy.',
  default_seo_title = 'ZOVII — Shop Happy, Live Happy.',
  announcement_text = 'Shop Happy, Live Happy. Free delivery on orders above ₹999 across India.',
  announcement_active = TRUE;

-- 2. Clear un-uploaded starter placeholder path & populate local editorial images on parent categories & subcategories
UPDATE public.categories SET image_path = NULL WHERE image_path = 'categories/fashion.webp';
UPDATE public.categories SET image_url = '/images/prod-fashion.jpg', image_alt_text = 'ZOVII Fashion apparel' WHERE slug IN ('fashion', 'womens-wear', 'mens-wear', 'kids-wear') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-electronics.svg', image_alt_text = 'ZOVII Electronics and audio' WHERE slug IN ('electronics', 'mobiles', 'headphones', 'tech-accessories') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-beauty.jpg', image_alt_text = 'ZOVII Beauty and skincare' WHERE slug IN ('beauty', 'skincare', 'makeup', 'personal-care') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-home.jpg', image_alt_text = 'ZOVII Home and Living' WHERE slug IN ('home-and-living', 'home-decor', 'kitchen', 'furniture') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-watch.jpg', image_alt_text = 'ZOVII Watches and accessories' WHERE slug IN ('accessories', 'watches', 'jewellery') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-bag.jpg', image_alt_text = 'ZOVII Bags and lifestyle' WHERE slug IN ('bags', 'lifestyle', 'fitness', 'stationery', 'travel-products') AND image_path IS NULL;
UPDATE public.categories SET image_url = '/images/prod-shoes.svg', image_alt_text = 'ZOVII Footwear collection' WHERE slug IN ('footwear', 'shoes', 'women-shoes', 'men-shoes', 'sandals', 'slippers') AND image_path IS NULL;

-- 3. Seed ZOVII Curated Brands
INSERT INTO public.brands (name, slug, description, country, sort_order, is_active) VALUES
  ('ZOVII Studio', 'zovii-studio', 'Tailored organic linens, cotton essentials, and warm minimalist silhouettes.', 'India', 1, TRUE),
  ('ZOVII Sound', 'zovii-sound', 'Precision-engineered acoustic headphones and everyday tech.', 'India', 2, TRUE),
  ('ZOVII Botanics', 'zovii-botanics', 'Small-batch botanical serums and clean daily personal care.', 'India', 3, TRUE),
  ('ZOVII Living', 'zovii-living', 'Handcrafted ceramic home decor, sculptural lighting, and table accents.', 'India', 4, TRUE),
  ('ZOVII Footwear', 'zovii-footwear', 'Comfortable leather & suede court sneakers made for everyday strides.', 'India', 5, TRUE),
  ('ZOVII Atelier', 'zovii-atelier', 'Structured pebbled leather totes, everyday bags, and minimalist watches.', 'India', 6, TRUE)
ON CONFLICT (slug) DO UPDATE SET is_active = TRUE, description = EXCLUDED.description;

-- 4. Seed Active Promotional Banners
INSERT INTO public.banners (title, subtitle, description, desktop_image_url, mobile_image_url, alt_text, cta_label, cta_url, position, sort_order, is_active)
SELECT 'Everyday Essentials, Elevated.', 'ZOVII Editorial Marketplace', 'Discover curated fashion, wireless audio, skincare, leather footwear, watches, and home accents.', '/images/hero-main.jpg', '/images/hero-main.jpg', 'ZOVII Everyday Essentials Hero Banner', 'Shop the Collection', '/shop', 'hero', 1, TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.banners WHERE title = 'Everyday Essentials, Elevated.');

INSERT INTO public.banners (title, subtitle, description, desktop_image_url, mobile_image_url, alt_text, cta_label, cta_url, position, sort_order, is_active)
SELECT 'Audio & Daily Rituals', 'Featured Promo', 'Active-noise headphones paired with apothecary skincare essentials.', '/images/prod-electronics.svg', '/images/prod-electronics.svg', 'ZOVII Electronics and Beauty Offer', 'Shop Electronics', '/category/electronics', 'promo_top', 2, TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.banners WHERE title = 'Audio & Daily Rituals');

-- 5. Seed Complete Starter Products (Fashion, Electronics, Beauty, Home & Living, Footwear, Accessories, Lifestyle)
INSERT INTO public.products (
  name, slug, product_code, sku_prefix, short_description, description,
  brand_id, category_id, status, product_type,
  is_featured, is_new_arrival, is_bestseller,
  search_keywords, return_eligible, warranty_info, country_of_origin
)
VALUES
  (
    'Organic Linen Overshirt Set',
    'organic-linen-overshirt-set',
    'ZOV-PRD-001',
    'ZOV-LIN',
    'Breathable 100% European flax linen overshirt and tee in muted sage and warm ivory.',
    'Cut for effortless layering across Indian climates, the Organic Linen Overshirt pairs naturally washed linen texture with corozo buttons and relaxed tailoring.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-studio'),
    (SELECT id FROM public.categories WHERE slug = 'fashion'),
    'active',
    'variant',
    TRUE, TRUE, TRUE,
    ARRAY['linen', 'shirt', 'overshirt', 'mens wear', 'womens wear'],
    TRUE, '7-day easy exchange', 'India'
  ),
  (
    'Matte Charcoal Wireless ANC Headphones',
    'matte-charcoal-wireless-anc-headphones',
    'ZOV-PRD-002',
    'ZOV-ANC',
    'Hybrid active noise cancellation, 45-hour battery life, and memory-foam acoustic cups.',
    'Engineered by ZOVII Sound for clear studio vocals and balanced warmth during commutes or deep focus sessions. Includes USB-C fast charging.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-sound'),
    (SELECT id FROM public.categories WHERE slug = 'electronics'),
    'active',
    'variant',
    TRUE, TRUE, TRUE,
    ARRAY['headphones', 'wireless', 'anc', 'audio', 'bluetooth'],
    TRUE, '1 Year ZOVII Sound Warranty', 'India'
  ),
  (
    'Botanical Radiance Serum & Cream Duo',
    'botanical-radiance-serum-duo',
    'ZOV-PRD-003',
    'ZOV-BOT',
    'Saffron-niacinamide brightening serum paired with ceramide barrier moisture cream.',
    'Dermatologically tested clean formulation packaged in recyclable UV-protected amber glass. Free from synthetic fragrance and parabens.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-botanics'),
    (SELECT id FROM public.categories WHERE slug = 'beauty'),
    'active',
    'simple',
    TRUE, TRUE, FALSE,
    ARRAY['skincare', 'serum', 'cream', 'beauty', 'glow'],
    FALSE, 'Hygiene-sealed personal care', 'India'
  ),
  (
    'Ribbed Ceramic Vase & Brass Lamp',
    'ribbed-ceramic-vase-brass-lamp',
    'ZOV-PRD-004',
    'ZOV-HOM',
    'Matte stoneware vessel paired with a warm brushed-brass ambient bedside lamp.',
    'Hand-thrown textured ceramic vase and solid brass table lamp designed to bring calm Warm Editorial Minimalism to bedrooms and living spaces.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-living'),
    (SELECT id FROM public.categories WHERE slug = 'home-and-living'),
    'active',
    'simple',
    TRUE, FALSE, TRUE,
    ARRAY['vase', 'lamp', 'ceramic', 'decor', 'home'],
    TRUE, '6 Months Craftsmanship Warranty', 'India'
  ),
  (
    'Ivory Suede Court Sneakers',
    'ivory-suede-court-sneakers',
    'ZOV-PRD-005',
    'ZOV-SNK',
    'Supple ivory leather low-top trainers with tan suede overlays and cushioned cupsole.',
    'Crafted with full-grain leather uppers, breathable cotton-lined insoles, and durable cupped rubber soles for all-day urban walking comfort.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-footwear'),
    (SELECT id FROM public.categories WHERE slug = 'footwear'),
    'active',
    'variant',
    TRUE, TRUE, TRUE,
    ARRAY['shoes', 'sneakers', 'footwear', 'suede', 'trainers'],
    TRUE, '3 Months Sole Warranty', 'India'
  ),
  (
    'Brushed Steel Leather Watch',
    'brushed-steel-leather-watch',
    'ZOV-PRD-006',
    'ZOV-WCH',
    '40mm minimalist brushed stainless case with quick-release taupe Italian leather strap.',
    'Swiss-style clean dial geometry protected by sapphire-coated mineral glass and 5 ATM everyday water resistance.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-atelier'),
    (SELECT id FROM public.categories WHERE slug = 'accessories'),
    'active',
    'variant',
    TRUE, FALSE, TRUE,
    ARRAY['watch', 'wristwatch', 'leather', 'accessories'],
    TRUE, '2 Years Movement Warranty', 'India'
  ),
  (
    'Structured Pebbled Leather Tote',
    'structured-pebbled-leather-tote',
    'ZOV-PRD-007',
    'ZOV-BAG',
    'Roomy everyday cognac-taupe carryall fitting a 14-inch laptop with zip pouch.',
    'Vegetable-tanned pebbled leather handbag structured to stand upright with reinforced handles and organic cotton herringbone lining.',
    (SELECT id FROM public.brands WHERE slug = 'zovii-atelier'),
    (SELECT id FROM public.categories WHERE slug = 'lifestyle'),
    'active',
    'simple',
    FALSE, TRUE, TRUE,
    ARRAY['bag', 'tote', 'handbag', 'laptop bag', 'lifestyle'],
    TRUE, '1 Year Stitch Warranty', 'India'
  )
ON CONFLICT (slug) DO UPDATE SET status = 'active';

-- 6. Seed Product Variants (SKUs + Pricing + Structured Option Values)
INSERT INTO public.product_variants (product_id, sku, title, option_values, mrp, selling_price, sale_price, weight_grams, is_default, is_active) VALUES
  ((SELECT id FROM public.products WHERE slug = 'organic-linen-overshirt-set'), 'ZOV-LIN-SGE-M', 'Sage / M', '{"color":"Sage","size":"M"}'::jsonb, 2499, 1999, 1899, 340, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'organic-linen-overshirt-set'), 'ZOV-LIN-IVR-L', 'Ivory / L', '{"color":"Ivory","size":"L"}'::jsonb, 2499, 1999, 1899, 360, FALSE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'matte-charcoal-wireless-anc-headphones'), 'ZOV-ANC-CHR-01', 'Charcoal / Studio', '{"color":"Charcoal","size":"One Size"}'::jsonb, 6999, 5499, 4999, 285, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'botanical-radiance-serum-duo'), 'ZOV-BOT-SER-30', 'Serum + Cream (30ml + 50g)', '{"size":"Standard Duo"}'::jsonb, 1899, 1499, NULL, 240, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'ribbed-ceramic-vase-brass-lamp'), 'ZOV-HOM-SET-01', 'Warm Ivory / Brass', '{"color":"Ivory"}'::jsonb, 2999, 2299, NULL, 1250, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'ivory-suede-court-sneakers'), 'ZOV-SNK-IVR-8', 'Ivory Suede / UK 8', '{"color":"Ivory","size":"UK 8"}'::jsonb, 3999, 3299, 2999, 780, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'ivory-suede-court-sneakers'), 'ZOV-SNK-IVR-9', 'Ivory Suede / UK 9', '{"color":"Ivory","size":"UK 9"}'::jsonb, 3999, 3299, 2999, 810, FALSE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'brushed-steel-leather-watch'), 'ZOV-WCH-TAU-40', 'Taupe / 40mm', '{"color":"Taupe","size":"40mm"}'::jsonb, 4499, 3499, NULL, 120, TRUE, TRUE),
  ((SELECT id FROM public.products WHERE slug = 'structured-pebbled-leather-tote'), 'ZOV-BAG-COG-01', 'Cognac Taupe', '{"color":"Cognac"}'::jsonb, 3499, 2799, NULL, 690, TRUE, TRUE)
ON CONFLICT (sku) DO NOTHING;

-- 7. Seed Product Images pointing to Local Studio Assets (public/images/)
INSERT INTO public.product_images (product_id, storage_path, public_url, alt_text, sort_order, is_primary)
SELECT p.id, img.storage_path, img.public_url, img.alt_text, 0, TRUE
FROM (VALUES
  ('organic-linen-overshirt-set', 'local/prod-fashion.jpg', '/images/prod-fashion.jpg', 'Organic Linen Overshirt Set in Sage and Ivory'),
  ('matte-charcoal-wireless-anc-headphones', 'local/prod-electronics.svg', '/images/prod-electronics.svg', 'Matte Charcoal Wireless ANC Headphones'),
  ('botanical-radiance-serum-duo', 'local/prod-beauty.jpg', '/images/prod-beauty.jpg', 'Botanical Radiance Serum and Cream Duo'),
  ('ribbed-ceramic-vase-brass-lamp', 'local/prod-home.jpg', '/images/prod-home.jpg', 'Ribbed Ceramic Vase and Brass Lamp'),
  ('ivory-suede-court-sneakers', 'local/prod-shoes.svg', '/images/prod-shoes.svg', 'Ivory Suede Court Sneakers'),
  ('brushed-steel-leather-watch', 'local/prod-watch.jpg', '/images/prod-watch.jpg', 'Brushed Steel Watch with Taupe Strap'),
  ('structured-pebbled-leather-tote', 'local/prod-bag.jpg', '/images/prod-bag.jpg', 'Structured Pebbled Leather Tote Handbag')
) AS img(slug, storage_path, public_url, alt_text)
JOIN public.products p ON p.slug = img.slug
WHERE NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

-- 8. Seed Warehouse Opening Inventory for all Variants in WH-MAIN
INSERT INTO public.inventory (warehouse_id, variant_id, on_hand_qty, reserved_qty, low_stock_threshold)
SELECT w.id, pv.id, 25, 0, 5
FROM public.warehouses w
CROSS JOIN public.product_variants pv
WHERE w.code = 'WH-MAIN'
ON CONFLICT (warehouse_id, variant_id) DO NOTHING;

-- 9. Seed Default India Shipping Zone & Rule (so checkout works smoothly)
INSERT INTO public.shipping_zones (name, code, states, pin_code_prefixes, is_cod_available, is_active)
VALUES ('All India Standard', 'IN-ALL', ARRAY[]::TEXT[], ARRAY['1','2','3','4','5','6','7','8','9'], TRUE, TRUE)
ON CONFLICT (code) DO UPDATE SET is_active = TRUE, is_cod_available = TRUE;

INSERT INTO public.shipping_rules (shipping_zone_id, delivery_method, charge_amount, free_shipping_threshold, estimated_min_days, estimated_max_days, is_active)
SELECT z.id, 'standard', 79, 999, 3, 6, TRUE
FROM public.shipping_zones z
WHERE z.code = 'IN-ALL'
  AND NOT EXISTS (SELECT 1 FROM public.shipping_rules sr WHERE sr.shipping_zone_id = z.id AND sr.delivery_method = 'standard');

INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261206_04_seed_zovii_catalog', 'ZOVII Starter Catalogue Seed (Products, Images, Variants, Inventory, Categories, Shipping)')
ON CONFLICT (version) DO UPDATE
SET description = EXCLUDED.description, applied_at = NOW();
