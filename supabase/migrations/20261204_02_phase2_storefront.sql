-- ============================================================================
-- ZOVI E-COMMERCE MARKETPLACE — PHASE 2 CUSTOMER WEBSITE MIGRATION
-- File: supabase/migrations/20261204_02_phase2_storefront.sql
-- Prerequisite: database_setup.sql (Phase 1) must be executed first.
--
-- EXECUTION INSTRUCTIONS (MANUAL):
-- 1. Open Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Paste this entire migration script and run it.
-- 3. Run the Verification Queries at the bottom of this file.
--
-- ROLLBACK GUIDANCE:
-- - This migration only ADDS new tables, columns, views, functions, and policies.
-- - It does NOT recreate or drop any Phase 1 table.
-- - To roll back Phase 2 objects, drop the new views/functions/tables created
--   below (carts, cart_items, wishlists, wishlist_items, reviews,
--   newsletter_subscribers) and drop orders.idempotency_key.
-- ============================================================================


-- ============================================================================
-- 1. ORDERS IDEMPOTENCY COLUMN
-- ============================================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_customer_idempotency
  ON public.orders(customer_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;


-- ============================================================================
-- 2. CART TABLES (carts, cart_items)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 99),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cart_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON public.cart_items(cart_id);


-- ============================================================================
-- 3. WISHLIST TABLES (wishlists, wishlist_items)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id UUID NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (wishlist_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_wishlist_id ON public.wishlist_items(wishlist_id);


-- ============================================================================
-- 4. REVIEWS & NEWSLETTER TABLES
-- ============================================================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_status') THEN
    CREATE TYPE public.review_status AS ENUM ('pending', 'approved', 'rejected');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  status public.review_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_product_status ON public.reviews(product_id, status);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 5. UPDATED-AT TRIGGERS FOR NEW TABLES
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  new_tables TEXT[] := ARRAY['carts', 'cart_items', 'wishlists', 'reviews'];
BEGIN
  FOREACH tbl IN ARRAY new_tables
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;


-- ============================================================================
-- 6. SAFE PUBLIC CATALOGUE VIEWS (OMIT cost_price & INTERNAL ADMIN FIELDS)
-- ============================================================================
CREATE OR REPLACE VIEW public.public_product_variants AS
SELECT
  pv.id,
  pv.product_id,
  pv.sku,
  pv.title,
  pv.option_values,
  pv.mrp,
  pv.selling_price,
  pv.sale_price,
  pv.discount_amount,
  pv.discount_percent,
  pv.price_valid_from,
  pv.price_valid_until,
  pv.weight_grams,
  pv.is_default,
  pv.is_active,
  COALESCE(SUM(inv.available_qty), 0)::INTEGER AS available_qty
FROM public.product_variants pv
JOIN public.products p ON p.id = pv.product_id
LEFT JOIN public.inventory inv ON inv.variant_id = pv.id
WHERE pv.is_active = TRUE
  AND p.status = 'active'
GROUP BY pv.id;

CREATE OR REPLACE VIEW public.public_product_rating_stats AS
SELECT
  r.product_id,
  ROUND(AVG(r.rating)::NUMERIC, 2) AS average_rating,
  COUNT(*)::INTEGER AS review_count
FROM public.reviews r
WHERE r.status = 'approved'
GROUP BY r.product_id;

GRANT SELECT ON public.public_product_variants TO anon, authenticated;
GRANT SELECT ON public.public_product_rating_stats TO anon, authenticated;


-- ============================================================================
-- 7. PUBLIC STOREFRONT READ RLS POLICIES (NARROWLY SCOPED)
-- ============================================================================
-- Public users can ONLY read active published catalogue & public store config.
-- Note: cost_price on product_variants is intentionally NOT exposed directly;
--       use public_product_variants view for storefront queries.

DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products
  FOR SELECT TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS brands_public_read ON public.brands;
CREATE POLICY brands_public_read ON public.brands
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS product_images_public_read ON public.product_images;
CREATE POLICY product_images_public_read ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS attr_defs_public_read ON public.attribute_definitions;
CREATE POLICY attr_defs_public_read ON public.attribute_definitions
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS attr_vals_public_read ON public.attribute_values;
CREATE POLICY attr_vals_public_read ON public.attribute_values
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS prod_attr_vals_public_read ON public.product_attribute_values;
CREATE POLICY prod_attr_vals_public_read ON public.product_attribute_values
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_attribute_values.product_id AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS banners_public_read ON public.banners;
CREATE POLICY banners_public_read ON public.banners
  FOR SELECT TO anon, authenticated
  USING (
    is_active = TRUE
    AND (starts_at IS NULL OR starts_at <= NOW())
    AND (ends_at IS NULL OR ends_at >= NOW())
  );

DROP POLICY IF EXISTS promotions_public_read ON public.promotions;
CREATE POLICY promotions_public_read ON public.promotions
  FOR SELECT TO anon, authenticated
  USING (
    is_active = TRUE
    AND (starts_at IS NULL OR starts_at <= NOW())
    AND (ends_at IS NULL OR ends_at >= NOW())
  );

DROP POLICY IF EXISTS promotion_products_public_read ON public.promotion_products;
CREATE POLICY promotion_products_public_read ON public.promotion_products
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.promotions pr
      WHERE pr.id = promotion_products.promotion_id
        AND pr.is_active = TRUE
        AND (pr.starts_at IS NULL OR pr.starts_at <= NOW())
        AND (pr.ends_at IS NULL OR pr.ends_at >= NOW())
    )
  );

DROP POLICY IF EXISTS website_settings_public_read ON public.website_settings;
CREATE POLICY website_settings_public_read ON public.website_settings
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS tax_categories_public_read ON public.tax_categories;
CREATE POLICY tax_categories_public_read ON public.tax_categories
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS tax_rates_public_read ON public.tax_rates;
CREATE POLICY tax_rates_public_read ON public.tax_rates
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE AND is_verified_by_tax_advisor = TRUE);

DROP POLICY IF EXISTS tax_configs_public_read ON public.tax_configurations;
CREATE POLICY tax_configs_public_read ON public.tax_configurations
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS shipping_zones_public_read ON public.shipping_zones;
CREATE POLICY shipping_zones_public_read ON public.shipping_zones
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS shipping_rules_public_read ON public.shipping_rules;
CREATE POLICY shipping_rules_public_read ON public.shipping_rules
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);


-- ============================================================================
-- 8. CUSTOMER OWNERSHIP RLS (PROFILES, ADDRESSES, CARTS, WISHLISTS, ORDERS, REVIEWS)
-- ============================================================================
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Customer Profiles: customer can read & update their own non-privileged record
DROP POLICY IF EXISTS customer_profiles_own_select ON public.customer_profiles;
CREATE POLICY customer_profiles_own_select ON public.customer_profiles
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS customer_profiles_own_update ON public.customer_profiles;
CREATE POLICY customer_profiles_own_update ON public.customer_profiles
  FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

-- Customer Addresses: strictly scoped to owner's customer_profile
DROP POLICY IF EXISTS customer_addresses_own_all ON public.customer_addresses;
CREATE POLICY customer_addresses_own_all ON public.customer_addresses
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = customer_addresses.customer_id AND cp.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = customer_addresses.customer_id AND cp.auth_user_id = auth.uid()
    )
  );

-- Carts & Cart Items
DROP POLICY IF EXISTS carts_own_all ON public.carts;
CREATE POLICY carts_own_all ON public.carts
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS cart_items_own_all ON public.cart_items;
CREATE POLICY cart_items_own_all ON public.cart_items
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid())
  );

-- Wishlists & Wishlist Items
DROP POLICY IF EXISTS wishlists_own_all ON public.wishlists;
CREATE POLICY wishlists_own_all ON public.wishlists
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS wishlist_items_own_all ON public.wishlist_items;
CREATE POLICY wishlist_items_own_all ON public.wishlist_items
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_items.wishlist_id AND w.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_items.wishlist_id AND w.user_id = auth.uid())
  );

-- Orders, Order Items, Order History, Shipments (READ-ONLY for owning customer; INSERT via trusted RPC only)
DROP POLICY IF EXISTS orders_own_select ON public.orders;
CREATE POLICY orders_own_select ON public.orders
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = orders.customer_id AND cp.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_items_own_select ON public.order_items;
CREATE POLICY order_items_own_select ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = order_items.order_id AND cp.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_history_own_select ON public.order_status_history;
CREATE POLICY order_history_own_select ON public.order_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = order_status_history.order_id AND cp.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS shipments_own_select ON public.shipments;
CREATE POLICY shipments_own_select ON public.shipments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = shipments.order_id AND cp.auth_user_id = auth.uid()
    )
  );

-- Reviews: public reads approved; author reads own; admin moderates all
DROP POLICY IF EXISTS reviews_public_approved ON public.reviews;
CREATE POLICY reviews_public_approved ON public.reviews
  FOR SELECT TO anon, authenticated
  USING (status = 'approved' OR user_id = auth.uid() OR public.has_permission('products.read'));

DROP POLICY IF EXISTS reviews_own_update ON public.reviews;
CREATE POLICY reviews_own_update ON public.reviews
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('products.update'))
  WITH CHECK (user_id = auth.uid() OR public.has_permission('products.update'));

DROP POLICY IF EXISTS reviews_own_delete ON public.reviews;
CREATE POLICY reviews_own_delete ON public.reviews
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('products.update'));

-- Protect review moderation & customer account status columns from tampering
CREATE OR REPLACE FUNCTION public.protect_review_moderation_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin') AND NOT public.has_permission('products.update') THEN
    NEW.is_verified_purchase := OLD.is_verified_purchase;
    NEW.order_item_id := OLD.order_item_id;
    IF NEW.rating IS DISTINCT FROM OLD.rating OR NEW.title IS DISTINCT FROM OLD.title OR NEW.body IS DISTINCT FROM OLD.body THEN
      NEW.status := 'pending';
    ELSE
      NEW.status := OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reviews_protect_moderation ON public.reviews;
CREATE TRIGGER trg_reviews_protect_moderation
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.protect_review_moderation_fields();

CREATE OR REPLACE FUNCTION public.protect_customer_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin') AND NOT public.has_permission('customers.update') THEN
    NEW.auth_user_id := OLD.auth_user_id;
    NEW.customer_code := OLD.customer_code;
    NEW.status := OLD.status;
    NEW.notes := OLD.notes;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customer_profiles_protect ON public.customer_profiles;
CREATE TRIGGER trg_customer_profiles_protect
  BEFORE UPDATE ON public.customer_profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_customer_profile_fields();

-- Newsletter: anyone can subscribe (INSERT only); admins can read
DROP POLICY IF EXISTS newsletter_public_insert ON public.newsletter_subscribers;
CREATE POLICY newsletter_public_insert ON public.newsletter_subscribers
  FOR INSERT TO anon, authenticated
  WITH CHECK (email ~* '^[^@]+@[^@]+\.[^@]+$');

DROP POLICY IF EXISTS newsletter_admin_read ON public.newsletter_subscribers;
CREATE POLICY newsletter_admin_read ON public.newsletter_subscribers
  FOR SELECT TO authenticated
  USING (public.is_active_admin());


-- ============================================================================
-- 9. STORAGE CONFIGURATION FOR STOREFRONT ASSETS
-- ============================================================================
-- Enable public CDN read on zovi-assets for storefront imagery (products, categories,
-- banners, brands) and raise file size limit to 10 MB (10485760 bytes) for high-res
-- product photography. Admin upload/update/delete policies remain strictly restricted.
UPDATE storage.buckets
SET public = TRUE,
    file_size_limit = 10485760
WHERE id = 'zovi-assets';

DROP POLICY IF EXISTS zovi_assets_public_storefront_read ON storage.objects;
CREATE POLICY zovi_assets_public_storefront_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'zovi-assets'
    AND (
      name LIKE 'products/%'
      OR name LIKE 'categories/%'
      OR name LIKE 'banners/%'
      OR name LIKE 'brands/%'
    )
  );


-- ============================================================================
-- 10. TRUSTED CUSTOMER & CHECKOUT RPC FUNCTIONS
-- ============================================================================

-- 10.1 Ensure Customer Profile exists for authenticated user
CREATE OR REPLACE FUNCTION public.ensure_customer_profile()
RETURNS public.customer_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_prof public.profiles;
  v_cust public.customer_profiles;
  v_code TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cust FROM public.customer_profiles WHERE auth_user_id = v_uid;
  IF FOUND THEN
    RETURN v_cust;
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  v_code := public.next_sequence_number('customer');

  INSERT INTO public.customer_profiles (
    auth_user_id, customer_code, full_name, email, phone, status
  ) VALUES (
    v_uid, v_code, COALESCE(NULLIF(v_prof.full_name, ''), split_part(v_prof.email, '@', 1)),
    v_prof.email, v_prof.phone, 'active'
  )
  ON CONFLICT (auth_user_id) DO UPDATE SET email = EXCLUDED.email
  RETURNING * INTO v_cust;

  RETURN v_cust;
END;
$$;

-- 10.2 Merge guest cart items into authenticated user's cart
CREATE OR REPLACE FUNCTION public.merge_guest_cart(p_items JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cart_id UUID;
  v_elem JSONB;
  v_variant_id UUID;
  v_product_id UUID;
  v_qty INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.carts (user_id) VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_uid;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_variant_id := (v_elem->>'variant_id')::UUID;
    v_qty := GREATEST(1, LEAST(99, COALESCE((v_elem->>'quantity')::INTEGER, 1)));

    SELECT pv.product_id INTO v_product_id
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_variant_id AND pv.is_active = TRUE AND p.status = 'active';

    IF FOUND THEN
      INSERT INTO public.cart_items (cart_id, product_id, variant_id, quantity)
      VALUES (v_cart_id, v_product_id, v_variant_id, v_qty)
      ON CONFLICT (cart_id, variant_id) DO UPDATE
      SET quantity = LEAST(99, public.cart_items.quantity + EXCLUDED.quantity),
          updated_at = NOW();
    END IF;
  END LOOP;
END;
$$;

-- 10.3 Server-authoritative Checkout Summary Calculator
CREATE OR REPLACE FUNCTION public.validate_checkout_summary(
  p_shipping_address_id UUID DEFAULT NULL,
  p_delivery_method TEXT DEFAULT 'standard',
  p_coupon_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cust public.customer_profiles;
  v_addr public.customer_addresses;
  v_cart_id UUID;
  v_item RECORD;
  v_subtotal NUMERIC(12,2) := 0;
  v_discount_total NUMERIC(12,2) := 0;
  v_shipping_total NUMERIC(12,2) := 0;
  v_tax_total NUMERIC(12,2) := 0;
  v_grand_total NUMERIC(12,2) := 0;
  v_unit_price NUMERIC(12,2);
  v_coupon public.coupons;
  v_coupon_error TEXT := NULL;
  v_customer_redemptions INTEGER := 0;
  v_zone public.shipping_zones;
  v_rule public.shipping_rules;
  v_serviceable BOOLEAN := FALSE;
  v_cod_available BOOLEAN := FALSE;
  v_shipping_note TEXT := 'Select a delivery address to check PIN-code serviceability.';
  v_tax_cfg public.tax_configurations;
  v_tax_rate public.tax_rates;
  v_tax_status TEXT := 'pending_verification';
  v_items_json JSONB := '[]'::jsonb;
  v_has_stock_issue BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cust FROM public.customer_profiles WHERE auth_user_id = v_uid;
  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_uid;

  IF v_cart_id IS NOT NULL THEN
    FOR v_item IN
      SELECT
        ci.id AS cart_item_id,
        ci.quantity,
        p.id AS product_id,
        p.name AS product_name,
        p.slug AS product_slug,
        p.status AS product_status,
        p.tax_category_id,
        pv.id AS variant_id,
        pv.sku,
        pv.title AS variant_title,
        pv.mrp,
        pv.selling_price,
        pv.sale_price,
        pv.price_valid_from,
        pv.price_valid_until,
        pv.is_active AS variant_active,
        COALESCE(SUM(inv.available_qty), 0)::INTEGER AS available_qty
      FROM public.cart_items ci
      JOIN public.products p ON p.id = ci.product_id
      JOIN public.product_variants pv ON pv.id = ci.variant_id
      LEFT JOIN public.inventory inv ON inv.variant_id = pv.id
      WHERE ci.cart_id = v_cart_id
      GROUP BY ci.id, p.id, pv.id
    LOOP
      IF v_item.product_status <> 'active' OR v_item.variant_active = FALSE OR v_item.available_qty < v_item.quantity THEN
        v_has_stock_issue := TRUE;
      END IF;

      v_unit_price := v_item.selling_price;
      IF v_item.sale_price IS NOT NULL
         AND (v_item.price_valid_from IS NULL OR v_item.price_valid_from <= NOW())
         AND (v_item.price_valid_until IS NULL OR v_item.price_valid_until >= NOW()) THEN
        v_unit_price := LEAST(v_item.selling_price, v_item.sale_price);
      END IF;

      v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);
      v_items_json := v_items_json || jsonb_build_object(
        'cart_item_id', v_item.cart_item_id,
        'product_id', v_item.product_id,
        'variant_id', v_item.variant_id,
        'sku', v_item.sku,
        'title', v_item.product_name,
        'variant_title', v_item.variant_title,
        'quantity', v_item.quantity,
        'unit_price', v_unit_price,
        'line_total', v_unit_price * v_item.quantity,
        'available_qty', v_item.available_qty,
        'is_available', (v_item.product_status = 'active' AND v_item.variant_active = TRUE AND v_item.available_qty >= v_item.quantity)
      );
    END LOOP;
  END IF;

  -- Validate coupon strictly on backend
  IF p_coupon_code IS NOT NULL AND length(trim(p_coupon_code)) > 0 THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE upper(code) = upper(trim(p_coupon_code))
      AND is_active = TRUE;

    IF NOT FOUND THEN
      v_coupon_error := 'Coupon code is invalid or inactive.';
    ELSIF v_coupon.valid_from IS NOT NULL AND v_coupon.valid_from > NOW() THEN
      v_coupon_error := 'Coupon is not active yet.';
    ELSIF v_coupon.valid_until IS NOT NULL AND v_coupon.valid_until < NOW() THEN
      v_coupon_error := 'Coupon has expired.';
    ELSIF v_coupon.usage_limit IS NOT NULL AND v_coupon.usage_count >= v_coupon.usage_limit THEN
      v_coupon_error := 'Coupon usage limit has been reached.';
    ELSIF v_subtotal < v_coupon.min_purchase_amount THEN
      v_coupon_error := format('Minimum order amount of ₹%s required for this coupon.', v_coupon.min_purchase_amount);
    ELSE
      IF v_cust.id IS NOT NULL AND v_coupon.per_customer_limit IS NOT NULL THEN
        SELECT COUNT(*) INTO v_customer_redemptions
        FROM public.coupon_redemptions
        WHERE coupon_id = v_coupon.id AND customer_id = v_cust.id;
        IF v_customer_redemptions >= v_coupon.per_customer_limit THEN
          v_coupon_error := 'You have reached the usage limit for this coupon.';
        END IF;
      END IF;

      IF v_coupon_error IS NULL THEN
        IF v_coupon.discount_type = 'percentage' THEN
          v_discount_total := ROUND((v_subtotal * v_coupon.discount_value) / 100.0, 2);
          IF v_coupon.max_discount_amount IS NOT NULL THEN
            v_discount_total := LEAST(v_discount_total, v_coupon.max_discount_amount);
          END IF;
        ELSE
          v_discount_total := LEAST(v_subtotal, v_coupon.discount_value);
        END IF;
      END IF;
    END IF;
  END IF;

  -- Validate shipping zone & rule from address PIN code
  IF p_shipping_address_id IS NOT NULL AND v_cust.id IS NOT NULL THEN
    SELECT * INTO v_addr
    FROM public.customer_addresses
    WHERE id = p_shipping_address_id AND customer_id = v_cust.id;

    IF NOT FOUND THEN
      v_shipping_note := 'Selected delivery address was not found.';
    ELSE
      SELECT sz.* INTO v_zone
      FROM public.shipping_zones sz
      WHERE sz.is_active = TRUE
        AND (
          (cardinality(sz.pin_code_prefixes) > 0 AND EXISTS (
            SELECT 1 FROM unnest(sz.pin_code_prefixes) pref WHERE v_addr.pin_code LIKE pref || '%'
          ))
          OR (cardinality(sz.states) > 0 AND lower(v_addr.state) = ANY(SELECT lower(s) FROM unnest(sz.states) s))
        )
      LIMIT 1;

      IF FOUND THEN
        SELECT sr.* INTO v_rule
        FROM public.shipping_rules sr
        WHERE sr.shipping_zone_id = v_zone.id
          AND sr.delivery_method = COALESCE(p_delivery_method, 'standard')
          AND sr.is_active = TRUE
          AND (sr.min_order_value IS NULL OR v_subtotal >= sr.min_order_value)
        ORDER BY sr.created_at DESC
        LIMIT 1;

        IF FOUND THEN
          v_serviceable := TRUE;
          v_cod_available := v_zone.is_cod_available;
          IF v_rule.free_shipping_threshold IS NOT NULL AND (v_subtotal - v_discount_total) >= v_rule.free_shipping_threshold THEN
            v_shipping_total := 0;
          ELSE
            v_shipping_total := COALESCE(v_rule.charge_amount, 0);
          END IF;
          v_shipping_note := CASE
            WHEN v_rule.estimated_min_days IS NOT NULL THEN
              format('Deliverable via %s (%s–%s days estimate)', v_rule.delivery_method, v_rule.estimated_min_days, COALESCE(v_rule.estimated_max_days, v_rule.estimated_min_days))
            ELSE format('Deliverable via %s', v_rule.delivery_method)
          END;
        ELSE
          v_shipping_note := format('No active %s delivery rule configured for PIN %s.', COALESCE(p_delivery_method, 'standard'), v_addr.pin_code);
        END IF;
      ELSE
        v_shipping_note := format('PIN code %s is not currently in an active shipping zone.', v_addr.pin_code);
      END IF;
    END IF;
  END IF;

  -- Check verified active GST configuration (never invent rates!)
  SELECT * INTO v_tax_cfg FROM public.tax_configurations WHERE is_active = TRUE LIMIT 1;
  IF FOUND THEN
    SELECT * INTO v_tax_rate
    FROM public.tax_rates
    WHERE is_active = TRUE AND is_verified_by_tax_advisor = TRUE
    LIMIT 1;
    IF FOUND THEN
      v_tax_status := 'verified';
      IF NOT v_tax_cfg.prices_include_tax THEN
        v_tax_total := ROUND(((v_subtotal - v_discount_total) * v_tax_rate.rate_percent) / 100.0, 2);
      END IF;
    END IF;
  END IF;

  v_grand_total := GREATEST(0, (v_subtotal - v_discount_total) + v_shipping_total + v_tax_total);

  RETURN jsonb_build_object(
    'items', v_items_json,
    'has_stock_issue', v_has_stock_issue,
    'subtotal', v_subtotal,
    'discount_total', v_discount_total,
    'coupon_code', CASE WHEN v_coupon_error IS NULL AND v_coupon.id IS NOT NULL THEN v_coupon.code ELSE NULL END,
    'coupon_error', v_coupon_error,
    'shipping_total', v_shipping_total,
    'serviceable', v_serviceable,
    'cod_available', v_cod_available,
    'shipping_note', v_shipping_note,
    'tax_total', v_tax_total,
    'tax_status', v_tax_status,
    'grand_total', v_grand_total
  );
END;
$$;

-- 10.4 Atomic Customer Order Placement (COD only in Phase 2 when enabled; online gateway deferred to Phase 3)
CREATE OR REPLACE FUNCTION public.place_customer_order(
  p_shipping_address_id UUID,
  p_billing_address_id UUID DEFAULT NULL,
  p_delivery_method TEXT DEFAULT 'standard',
  p_coupon_code TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'cod',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cust public.customer_profiles;
  v_existing public.orders;
  v_ship_addr public.customer_addresses;
  v_bill_addr public.customer_addresses;
  v_summary JSONB;
  v_order_id UUID;
  v_order_number TEXT;
  v_cart_id UUID;
  v_item RECORD;
  v_inv public.inventory;
  v_unit_price NUMERIC(12,2);
  v_coupon public.coupons;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_payment_method <> 'cod' THEN
    RAISE EXCEPTION 'Online payment gateway is not enabled yet. Only verified COD is supported in this release.';
  END IF;

  v_cust := public.ensure_customer_profile();

  -- Duplicate order submission guard
  IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
    SELECT * INTO v_existing
    FROM public.orders
    WHERE customer_id = v_cust.id AND idempotency_key = trim(p_idempotency_key);
    IF FOUND THEN
      RETURN jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'duplicate', TRUE);
    END IF;
  END IF;

  SELECT * INTO v_ship_addr
  FROM public.customer_addresses
  WHERE id = p_shipping_address_id AND customer_id = v_cust.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or unauthorized shipping address';
  END IF;

  IF p_billing_address_id IS NOT NULL THEN
    SELECT * INTO v_bill_addr
    FROM public.customer_addresses
    WHERE id = p_billing_address_id AND customer_id = v_cust.id;
  END IF;
  IF v_bill_addr.id IS NULL THEN
    v_bill_addr := v_ship_addr;
  END IF;

  v_summary := public.validate_checkout_summary(p_shipping_address_id, p_delivery_method, p_coupon_code);

  IF jsonb_array_length(v_summary->'items') = 0 THEN
    RAISE EXCEPTION 'Your cart is empty';
  END IF;
  IF (v_summary->>'has_stock_issue')::BOOLEAN THEN
    RAISE EXCEPTION 'One or more items in your cart are unavailable or exceed stock';
  END IF;
  IF NOT (v_summary->>'serviceable')::BOOLEAN THEN
    RAISE EXCEPTION '%', v_summary->>'shipping_note';
  END IF;
  IF NOT (v_summary->>'cod_available')::BOOLEAN THEN
    RAISE EXCEPTION 'Cash on Delivery is not available for the selected PIN code';
  END IF;

  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_uid;
  v_order_number := public.next_sequence_number('order');

  INSERT INTO public.orders (
    order_number, customer_id,
    customer_name_snapshot, customer_email_snapshot, customer_phone_snapshot,
    shipping_address_snapshot, billing_address_snapshot,
    order_status, payment_status, fulfilment_status,
    payment_method_label, currency,
    subtotal, discount_total, tax_total, shipping_total, grand_total,
    coupon_code_snapshot, idempotency_key
  ) VALUES (
    v_order_number, v_cust.id,
    v_cust.full_name, v_cust.email, COALESCE(v_ship_addr.phone, v_cust.phone),
    to_jsonb(v_ship_addr), to_jsonb(v_bill_addr),
    'pending', 'cod_pending', 'unfulfilled',
    'Cash on Delivery', 'INR',
    (v_summary->>'subtotal')::NUMERIC,
    (v_summary->>'discount_total')::NUMERIC,
    (v_summary->>'tax_total')::NUMERIC,
    (v_summary->>'shipping_total')::NUMERIC,
    (v_summary->>'grand_total')::NUMERIC,
    v_summary->>'coupon_code',
    NULLIF(trim(COALESCE(p_idempotency_key, '')), '')
  )
  RETURNING id INTO v_order_id;

  -- Lock inventory rows and reserve stock atomically
  FOR v_item IN
    SELECT
      ci.quantity,
      p.id AS product_id,
      p.name AS product_name,
      b.name AS brand_name,
      pv.id AS variant_id,
      pv.sku,
      pv.title AS variant_title,
      pv.mrp,
      pv.selling_price,
      pv.sale_price,
      pv.price_valid_from,
      pv.price_valid_until
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    LEFT JOIN public.brands b ON b.id = p.brand_id
    JOIN public.product_variants pv ON pv.id = ci.variant_id
    WHERE ci.cart_id = v_cart_id
  LOOP
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE variant_id = v_item.variant_id AND available_qty >= v_item.quantity
    ORDER BY available_qty DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Insufficient stock for SKU %', v_item.sku;
    END IF;

    UPDATE public.inventory
    SET reserved_qty = reserved_qty + v_item.quantity,
        updated_at = NOW()
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      inventory_id, warehouse_id, variant_id, movement_type,
      quantity_change, previous_on_hand, new_on_hand,
      previous_reserved, new_reserved, reason, reference_type, reference_id
    ) VALUES (
      v_inv.id, v_inv.warehouse_id, v_item.variant_id, 'reservation',
      v_item.quantity, v_inv.on_hand_qty, v_inv.on_hand_qty,
      v_inv.reserved_qty, v_inv.reserved_qty + v_item.quantity,
      format('Customer order %s', v_order_number), 'order', v_order_id
    );

    v_unit_price := v_item.selling_price;
    IF v_item.sale_price IS NOT NULL
       AND (v_item.price_valid_from IS NULL OR v_item.price_valid_from <= NOW())
       AND (v_item.price_valid_until IS NULL OR v_item.price_valid_until >= NOW()) THEN
      v_unit_price := LEAST(v_item.selling_price, v_item.sale_price);
    END IF;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id,
      sku_snapshot, product_name_snapshot, variant_title_snapshot, brand_name_snapshot,
      quantity, mrp_snapshot, unit_price_snapshot, line_total
    ) VALUES (
      v_order_id, v_item.product_id, v_item.variant_id,
      v_item.sku, v_item.product_name, v_item.variant_title, v_item.brand_name,
      v_item.quantity, v_item.mrp, v_unit_price, v_unit_price * v_item.quantity
    );
  END LOOP;

  -- Record coupon redemption if applied
  IF v_summary->>'coupon_code' IS NOT NULL THEN
    SELECT * INTO v_coupon FROM public.coupons WHERE code = v_summary->>'coupon_code';
    IF FOUND THEN
      UPDATE public.coupons SET usage_count = usage_count + 1 WHERE id = v_coupon.id;
      INSERT INTO public.coupon_redemptions (coupon_id, order_id, customer_id, discount_applied)
      VALUES (v_coupon.id, v_order_id, v_cust.id, (v_summary->>'discount_total')::NUMERIC);
    END IF;
  END IF;

  INSERT INTO public.order_status_history (order_id, status_category, previous_status, new_status, note)
  VALUES (v_order_id, 'order', NULL, 'pending', 'Order placed via customer checkout (COD pending)');

  DELETE FROM public.cart_items WHERE cart_id = v_cart_id;

  RETURN jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number, 'duplicate', FALSE);
END;
$$;

-- 10.5 Verified-Purchase Review Submission
CREATE OR REPLACE FUNCTION public.submit_product_review(
  p_product_id UUID,
  p_rating INTEGER,
  p_title TEXT,
  p_body TEXT
)
RETURNS public.reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cust public.customer_profiles;
  v_order_item_id UUID;
  v_rev public.reviews;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  SELECT * INTO v_cust FROM public.customer_profiles WHERE auth_user_id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only verified buyers can submit product reviews';
  END IF;

  SELECT oi.id INTO v_order_item_id
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.customer_id = v_cust.id
    AND oi.product_id = p_product_id
    AND o.order_status = 'delivered'
  ORDER BY o.placed_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verified delivered purchase required to review this product';
  END IF;

  INSERT INTO public.reviews (
    product_id, customer_id, user_id, order_item_id,
    rating, title, body, is_verified_purchase, status
  ) VALUES (
    p_product_id, v_cust.id, v_uid, v_order_item_id,
    p_rating, trim(COALESCE(p_title, '')), trim(COALESCE(p_body, '')), TRUE, 'pending'
  )
  ON CONFLICT (product_id, user_id) DO UPDATE
  SET rating = EXCLUDED.rating,
      title = EXCLUDED.title,
      body = EXCLUDED.body,
      status = 'pending',
      updated_at = NOW()
  RETURNING * INTO v_rev;

  RETURN v_rev;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_customer_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.merge_guest_cart(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.validate_checkout_summary(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.place_customer_order(UUID, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_product_review(UUID, INTEGER, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.ensure_customer_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.merge_guest_cart(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_checkout_summary(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.place_customer_order(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_product_review(UUID, INTEGER, TEXT, TEXT) TO authenticated;


-- ============================================================================
-- 11. SCHEMA VERSION RECORD & VERIFICATION QUERIES
-- ============================================================================
INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261204_02_phase2_storefront', 'Zovi Phase 2 Customer Storefront, Cart, Wishlist, Reviews & Atomic Checkout')
ON CONFLICT (version) DO UPDATE
SET description = EXCLUDED.description, applied_at = NOW();

-- Verification Queries:
-- SELECT * FROM public.schema_migrations_info ORDER BY applied_at;
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('carts','cart_items','wishlists','wishlist_items','reviews','newsletter_subscribers');
-- SELECT table_name FROM information_schema.views WHERE table_schema = 'public';
