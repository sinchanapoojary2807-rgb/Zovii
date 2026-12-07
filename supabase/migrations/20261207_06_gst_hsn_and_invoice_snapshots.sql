-- ============================================================================
-- ZOVII — Step 8 Migration 06: GST, HSN, Shipping Tax & Invoice Snapshots
-- Version: 20261207_06_gst_hsn_and_invoice_snapshots
-- ============================================================================
-- PREREQUISITE: Execute database_setup.sql, 20261204_02, and 20261205_03 FIRST.
-- INSTRUCTIONS: Review carefully and execute manually in Supabase SQL Editor.
-- Does NOT activate any GST rates or invent GSTIN/legal details automatically.
-- ============================================================================

-- 1. Product-level optional HSN & verified tax overrides
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS hsn_code TEXT,
  ADD COLUMN IF NOT EXISTS tax_rate_id UUID REFERENCES public.tax_rates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tax_inclusion_override TEXT NOT NULL DEFAULT 'inherit'
    CHECK (tax_inclusion_override IN ('inherit', 'inclusive', 'exclusive')),
  ADD COLUMN IF NOT EXISTS tax_classification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (tax_classification_status IN ('unverified', 'pending_review', 'verified'));

-- 2. Extend tax_configurations with seller state code, PIN, advisor metadata & invoice policy
ALTER TABLE public.tax_configurations
  ADD COLUMN IF NOT EXISTS registered_pin_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS registered_state_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tax_advisor_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tax_advisor_approval_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tax_advisor_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS invoice_issuance_policy TEXT NOT NULL DEFAULT 'manual'
    CHECK (invoice_issuance_policy IN ('on_payment_capture', 'on_order_confirmed', 'on_shipment_dispatched', 'manual')),
  ADD COLUMN IF NOT EXISTS credit_note_prefix TEXT NOT NULL DEFAULT 'ZOV-CN-',
  ADD COLUMN IF NOT EXISTS shipping_tax_mode TEXT NOT NULL DEFAULT 'none'
    CHECK (shipping_tax_mode IN ('none', 'fixed_rate', 'highest_cart_rate')),
  ADD COLUMN IF NOT EXISTS shipping_tax_rate_id UUID REFERENCES public.tax_rates(id) ON DELETE SET NULL;

-- 3. Extend shipping_rules with configurable shipping GST / SAC
ALTER TABLE public.shipping_rules
  ADD COLUMN IF NOT EXISTS is_taxable BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sac_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tax_rate_id UUID REFERENCES public.tax_rates(id) ON DELETE SET NULL;

-- 4. Extend orders & order_items with payment/tax/supply snapshots
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_provider TEXT,
  ADD COLUMN IF NOT EXISTS payment_mode TEXT,
  ADD COLUMN IF NOT EXISTS authorized_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS refunded_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (refunded_total >= 0),
  ADD COLUMN IF NOT EXISTS shipping_tax_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_tax_total >= 0),
  ADD COLUMN IF NOT EXISTS place_of_supply_state TEXT,
  ADD COLUMN IF NOT EXISTS billing_gstin TEXT,
  ADD COLUMN IF NOT EXISTS stock_reservation_expires_at TIMESTAMPTZ;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS taxable_value NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxable_value >= 0),
  ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  ADD COLUMN IF NOT EXISTS igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  ADD COLUMN IF NOT EXISTS price_includes_tax BOOLEAN;

-- 5. Extend invoices with seller/customer/shipping/payment snapshots
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS seller_address_snapshot TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS seller_state_snapshot TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS customer_gstin_snapshot TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shipping_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_total >= 0),
  ADD COLUMN IF NOT EXISTS shipping_tax_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_tax_total >= 0),
  ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  ADD COLUMN IF NOT EXISTS amount_due NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_due >= 0),
  ADD COLUMN IF NOT EXISTS declaration_snapshot TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cancelled_reason TEXT,
  ADD COLUMN IF NOT EXISTS issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_active_order
  ON public.invoices(order_id) WHERE status <> 'cancelled';

-- 6. Extend website_settings with canonical business state/PIN/URL metadata
ALTER TABLE public.website_settings
  ADD COLUMN IF NOT EXISTS registered_state TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS registered_pin_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS website_url TEXT NOT NULL DEFAULT '';

-- 7. Customer read-only RLS for their own Invoices, Invoice Items, Tax Breakdowns & Credit Notes
DROP POLICY IF EXISTS invoices_own_select ON public.invoices;
CREATE POLICY invoices_own_select ON public.invoices
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = invoices.order_id AND cp.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS invoice_items_own_select ON public.invoice_items;
CREATE POLICY invoice_items_own_select ON public.invoice_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.orders o ON o.id = inv.order_id
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE inv.id = invoice_items.invoice_id AND cp.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS invoice_breakdowns_own_select ON public.invoice_tax_breakdowns;
CREATE POLICY invoice_breakdowns_own_select ON public.invoice_tax_breakdowns
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.orders o ON o.id = inv.order_id
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE inv.id = invoice_tax_breakdowns.invoice_id AND cp.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS credit_notes_own_select ON public.credit_notes;
CREATE POLICY credit_notes_own_select ON public.credit_notes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = credit_notes.order_id AND cp.auth_user_id = auth.uid()
    )
  );

-- 8. Updated Server-Authoritative Checkout Calculator (with Weight Check, Pro-Rata Discounts, Verified HSN/GST Split & Shipping Tax)
CREATE OR REPLACE FUNCTION public.validate_checkout_summary(
  p_shipping_address_id UUID DEFAULT NULL,
  p_delivery_method TEXT DEFAULT 'standard',
  p_coupon_code TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := COALESCE(auth.uid(), CASE WHEN auth.role() = 'service_role' THEN p_user_id ELSE NULL END);
  v_cust public.customer_profiles;
  v_addr public.customer_addresses;
  v_cart_id UUID;
  v_item RECORD;
  v_subtotal NUMERIC(12,2) := 0;
  v_total_weight_grams INTEGER := 0;
  v_discount_total NUMERIC(12,2) := 0;
  v_shipping_total NUMERIC(12,2) := 0;
  v_shipping_tax_total NUMERIC(12,2) := 0;
  v_tax_total NUMERIC(12,2) := 0;
  v_cgst_total NUMERIC(12,2) := 0;
  v_sgst_total NUMERIC(12,2) := 0;
  v_igst_total NUMERIC(12,2) := 0;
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
  v_ship_rate public.tax_rates;
  v_supply_type public.tax_supply_type := 'configurable';
  v_tax_status TEXT := 'pending_verification';
  v_raw_lines JSONB := '[]'::jsonb;
  v_items_json JSONB := '[]'::jsonb;
  v_has_stock_issue BOOLEAN := FALSE;
  v_line JSONB;
  v_line_count INTEGER := 0;
  v_idx INTEGER := 0;
  v_rem_discount NUMERIC(12,2) := 0;
  v_line_discount NUMERIC(12,2);
  v_line_gross NUMERIC(12,2);
  v_line_net NUMERIC(12,2);
  v_line_taxable NUMERIC(12,2);
  v_line_tax NUMERIC(12,2);
  v_line_cgst NUMERIC(12,2);
  v_line_sgst NUMERIC(12,2);
  v_line_igst NUMERIC(12,2);
  v_rate_pct NUMERIC(6,3);
  v_cgst_pct NUMERIC(6,3);
  v_sgst_pct NUMERIC(6,3);
  v_igst_pct NUMERIC(6,3);
  v_line_inclusive BOOLEAN;
  v_rate_rec public.tax_rates;
  v_max_cart_rate NUMERIC(6,3) := 0;
  v_total_exclusive_added_tax NUMERIC(12,2) := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cust FROM public.customer_profiles WHERE auth_user_id = v_uid;
  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_uid;

  SELECT * INTO v_tax_cfg FROM public.tax_configurations WHERE is_active = TRUE LIMIT 1;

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
        p.tax_rate_id AS product_tax_rate_id,
        p.hsn_code AS product_hsn_code,
        p.tax_inclusion_override,
        pv.id AS variant_id,
        pv.sku,
        pv.title AS variant_title,
        pv.mrp,
        pv.selling_price,
        pv.sale_price,
        pv.price_valid_from,
        pv.price_valid_until,
        pv.weight_grams,
        pv.is_active AS variant_active,
        COALESCE(SUM(inv.available_qty), 0)::INTEGER AS available_qty
      FROM public.cart_items ci
      JOIN public.products p ON p.id = ci.product_id
      JOIN public.product_variants pv ON pv.id = ci.variant_id
      LEFT JOIN public.inventory inv ON inv.variant_id = pv.id
      WHERE ci.cart_id = v_cart_id
      GROUP BY ci.id, p.id, pv.id
      ORDER BY ci.created_at ASC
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

      v_line_gross := ROUND(v_unit_price * v_item.quantity, 2);
      v_subtotal := v_subtotal + v_line_gross;
      v_total_weight_grams := v_total_weight_grams + (COALESCE(v_item.weight_grams, 0) * v_item.quantity);

      -- Resolve verified active tax rate for line (product override first, then tax category)
      v_rate_rec := NULL;
      IF v_tax_cfg.id IS NOT NULL THEN
        IF v_item.product_tax_rate_id IS NOT NULL THEN
          SELECT * INTO v_rate_rec
          FROM public.tax_rates
          WHERE id = v_item.product_tax_rate_id
            AND is_active = TRUE
            AND is_verified_by_tax_advisor = TRUE
            AND (effective_from IS NULL OR effective_from <= CURRENT_DATE)
            AND (effective_until IS NULL OR effective_until >= CURRENT_DATE)
          LIMIT 1;
        ELSIF v_item.tax_category_id IS NOT NULL THEN
          SELECT * INTO v_rate_rec
          FROM public.tax_rates
          WHERE tax_category_id = v_item.tax_category_id
            AND is_active = TRUE
            AND is_verified_by_tax_advisor = TRUE
            AND (effective_from IS NULL OR effective_from <= CURRENT_DATE)
            AND (effective_until IS NULL OR effective_until >= CURRENT_DATE)
          ORDER BY effective_from DESC NULLS LAST, created_at DESC
          LIMIT 1;
        END IF;
      END IF;

      v_rate_pct := COALESCE(v_rate_rec.rate_percent, 0);
      IF v_rate_rec.id IS NOT NULL THEN
        v_tax_status := 'verified';
        v_max_cart_rate := GREATEST(v_max_cart_rate, v_rate_pct);
      END IF;

      v_line_inclusive := CASE
        WHEN v_item.tax_inclusion_override = 'inclusive' THEN TRUE
        WHEN v_item.tax_inclusion_override = 'exclusive' THEN FALSE
        ELSE COALESCE(v_tax_cfg.prices_include_tax, TRUE)
      END;

      v_raw_lines := v_raw_lines || jsonb_build_object(
        'cart_item_id', v_item.cart_item_id,
        'product_id', v_item.product_id,
        'variant_id', v_item.variant_id,
        'sku', v_item.sku,
        'title', v_item.product_name,
        'variant_title', v_item.variant_title,
        'quantity', v_item.quantity,
        'unit_price', v_unit_price,
        'line_gross', v_line_gross,
        'available_qty', v_item.available_qty,
        'is_available', (v_item.product_status = 'active' AND v_item.variant_active = TRUE AND v_item.available_qty >= v_item.quantity),
        'hsn_code', COALESCE(NULLIF(trim(v_item.product_hsn_code), ''), NULLIF(trim(v_rate_rec.hsn_code), ''), ''),
        'tax_rate_percent', v_rate_pct,
        'cgst_percent', COALESCE(v_rate_rec.cgst_percent, 0),
        'sgst_percent', COALESCE(v_rate_rec.sgst_percent, 0),
        'igst_percent', COALESCE(v_rate_rec.igst_percent, 0),
        'price_includes_tax', v_line_inclusive,
        'has_verified_rate', (v_rate_rec.id IS NOT NULL)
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

  -- Validate shipping zone, weight cap & rule from address PIN code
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
          AND (sr.max_weight_grams IS NULL OR v_total_weight_grams <= sr.max_weight_grams)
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
          v_shipping_note := format('No active %s delivery rule fits weight/PIN %s.', COALESCE(p_delivery_method, 'standard'), v_addr.pin_code);
        END IF;
      ELSE
        v_shipping_note := format('PIN code %s is not currently in an active shipping zone.', v_addr.pin_code);
      END IF;
    END IF;
  END IF;

  -- Determine supply type (CGST+SGST vs IGST) ONLY when registered_state and place_of_supply are present & mode configured
  IF v_tax_cfg.id IS NOT NULL AND length(trim(v_tax_cfg.registered_state)) > 0 AND v_addr.id IS NOT NULL THEN
    IF lower(trim(v_tax_cfg.registered_state)) = lower(trim(v_addr.state)) THEN
      v_supply_type := 'intra_state';
    ELSE
      v_supply_type := 'inter_state';
    END IF;
  END IF;

  -- Allocate discount pro-rata across lines and calculate GST per line
  v_line_count := jsonb_array_length(v_raw_lines);
  v_rem_discount := v_discount_total;

  FOR v_idx IN 0..(GREATEST(0, v_line_count - 1)) LOOP
    EXIT WHEN v_line_count = 0;
    v_line := v_raw_lines -> v_idx;
    v_line_gross := (v_line->>'line_gross')::NUMERIC;
    IF v_subtotal > 0 AND v_discount_total > 0 THEN
      IF v_idx = v_line_count - 1 THEN
        v_line_discount := LEAST(v_line_gross, v_rem_discount);
      ELSE
        v_line_discount := ROUND((v_discount_total * v_line_gross) / v_subtotal, 2);
        v_rem_discount := v_rem_discount - v_line_discount;
      END IF;
    ELSE
      v_line_discount := 0;
    END IF;

    v_line_net := GREATEST(0, v_line_gross - v_line_discount);
    v_rate_pct := (v_line->>'tax_rate_percent')::NUMERIC;
    v_line_inclusive := (v_line->>'price_includes_tax')::BOOLEAN;

    IF (v_line->>'has_verified_rate')::BOOLEAN AND v_rate_pct > 0 THEN
      IF v_line_inclusive THEN
        v_line_taxable := ROUND((v_line_net * 100.0) / (100.0 + v_rate_pct), 2);
        v_line_tax := v_line_net - v_line_taxable;
      ELSE
        v_line_taxable := v_line_net;
        v_line_tax := ROUND((v_line_net * v_rate_pct) / 100.0, 2);
        v_total_exclusive_added_tax := v_total_exclusive_added_tax + v_line_tax;
      END IF;

      IF v_supply_type = 'intra_state' THEN
        v_cgst_pct := (v_line->>'cgst_percent')::NUMERIC;
        v_sgst_pct := (v_line->>'sgst_percent')::NUMERIC;
        IF (v_cgst_pct + v_sgst_pct) > 0 THEN
          v_line_cgst := ROUND(v_line_tax * (v_cgst_pct / (v_cgst_pct + v_sgst_pct)), 2);
          v_line_sgst := v_line_tax - v_line_cgst;
        ELSE
          v_line_cgst := ROUND(v_line_tax / 2.0, 2);
          v_line_sgst := v_line_tax - v_line_cgst;
        END IF;
        v_line_igst := 0;
      ELSIF v_supply_type = 'inter_state' THEN
        v_line_cgst := 0;
        v_line_sgst := 0;
        v_line_igst := v_line_tax;
      ELSE
        v_line_cgst := 0;
        v_line_sgst := 0;
        v_line_igst := 0;
      END IF;
    ELSE
      v_line_taxable := v_line_net;
      v_line_tax := 0;
      v_line_cgst := 0;
      v_line_sgst := 0;
      v_line_igst := 0;
    END IF;

    v_tax_total := v_tax_total + v_line_tax;
    v_cgst_total := v_cgst_total + v_line_cgst;
    v_sgst_total := v_sgst_total + v_line_sgst;
    v_igst_total := v_igst_total + v_line_igst;

    v_items_json := v_items_json || (
      v_line || jsonb_build_object(
        'discount_amount', v_line_discount,
        'taxable_value', v_line_taxable,
        'tax_amount', v_line_tax,
        'cgst_amount', v_line_cgst,
        'sgst_amount', v_line_sgst,
        'igst_amount', v_line_igst,
        'line_total', v_line_net + CASE WHEN v_line_inclusive THEN 0 ELSE v_line_tax END
      )
    );
  END LOOP;

  -- Optional configurable Shipping Tax (only when shipping rule marks taxable & verified rate active)
  IF v_tax_cfg.id IS NOT NULL AND v_rule.id IS NOT NULL AND v_rule.is_taxable = TRUE AND v_shipping_total > 0 THEN
    IF v_rule.tax_rate_id IS NOT NULL THEN
      SELECT * INTO v_ship_rate FROM public.tax_rates WHERE id = v_rule.tax_rate_id AND is_active = TRUE AND is_verified_by_tax_advisor = TRUE LIMIT 1;
      v_rate_pct := COALESCE(v_ship_rate.rate_percent, 0);
    ELSIF v_tax_cfg.shipping_tax_mode = 'fixed_rate' AND v_tax_cfg.shipping_tax_rate_id IS NOT NULL THEN
      SELECT * INTO v_ship_rate FROM public.tax_rates WHERE id = v_tax_cfg.shipping_tax_rate_id AND is_active = TRUE AND is_verified_by_tax_advisor = TRUE LIMIT 1;
      v_rate_pct := COALESCE(v_ship_rate.rate_percent, 0);
    ELSIF v_tax_cfg.shipping_tax_mode = 'highest_cart_rate' THEN
      v_rate_pct := v_max_cart_rate;
    ELSE
      v_rate_pct := 0;
    END IF;

    IF v_rate_pct > 0 THEN
      v_shipping_tax_total := ROUND((v_shipping_total * v_rate_pct) / 100.0, 2);
      v_tax_total := v_tax_total + v_shipping_tax_total;
      v_total_exclusive_added_tax := v_total_exclusive_added_tax + v_shipping_tax_total;
    END IF;
  END IF;

  v_grand_total := GREATEST(0, (v_subtotal - v_discount_total) + v_shipping_total + v_total_exclusive_added_tax);

  RETURN jsonb_build_object(
    'items', v_items_json,
    'has_stock_issue', v_has_stock_issue,
    'total_weight_grams', v_total_weight_grams,
    'subtotal', v_subtotal,
    'discount_total', v_discount_total,
    'coupon_code', CASE WHEN v_coupon_error IS NULL AND v_coupon.id IS NOT NULL THEN v_coupon.code ELSE NULL END,
    'coupon_error', v_coupon_error,
    'shipping_total', v_shipping_total,
    'shipping_tax_total', v_shipping_tax_total,
    'serviceable', v_serviceable,
    'cod_available', v_cod_available,
    'shipping_note', v_shipping_note,
    'supply_type', v_supply_type,
    'place_of_supply_state', v_addr.state,
    'prices_include_tax', COALESCE(v_tax_cfg.prices_include_tax, TRUE),
    'cgst_total', v_cgst_total,
    'sgst_total', v_sgst_total,
    'igst_total', v_igst_total,
    'tax_total', v_tax_total,
    'tax_status', v_tax_status,
    'grand_total', v_grand_total,
    'grand_total_paise', ROUND(v_grand_total * 100)::BIGINT
  );
END;
$$;

-- 9. Update COD place_customer_order to write HSN/GST line snapshots accurately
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
  v_item JSONB;
  v_inv public.inventory;
  v_coupon public.coupons;
  v_prod_brand TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_payment_method <> 'cod' THEN
    RAISE EXCEPTION 'Online payment orders must be initiated via the Razorpay payment gateway Edge Function.';
  END IF;

  v_cust := public.ensure_customer_profile();

  IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
    SELECT * INTO v_existing
    FROM public.orders
    WHERE customer_id = v_cust.id AND idempotency_key = trim(p_idempotency_key);
    IF FOUND THEN
      RETURN jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'duplicate', TRUE);
    END IF;
  END IF;

  SELECT * INTO v_ship_addr FROM public.customer_addresses WHERE id = p_shipping_address_id AND customer_id = v_cust.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or unauthorized shipping address';
  END IF;

  IF p_billing_address_id IS NOT NULL THEN
    SELECT * INTO v_bill_addr FROM public.customer_addresses WHERE id = p_billing_address_id AND customer_id = v_cust.id;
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
    payment_method_label, payment_provider, payment_mode, currency,
    subtotal, discount_total, tax_total, shipping_total, shipping_tax_total, grand_total,
    place_of_supply_state, coupon_code_snapshot, idempotency_key
  ) VALUES (
    v_order_number, v_cust.id,
    v_cust.full_name, v_cust.email, COALESCE(v_ship_addr.phone, v_cust.phone),
    to_jsonb(v_ship_addr), to_jsonb(v_bill_addr),
    'pending', 'cod_pending', 'unfulfilled',
    'Cash on Delivery', 'cod', 'cod', 'INR',
    (v_summary->>'subtotal')::NUMERIC,
    (v_summary->>'discount_total')::NUMERIC,
    (v_summary->>'tax_total')::NUMERIC,
    (v_summary->>'shipping_total')::NUMERIC,
    (v_summary->>'shipping_tax_total')::NUMERIC,
    (v_summary->>'grand_total')::NUMERIC,
    v_summary->>'place_of_supply_state',
    v_summary->>'coupon_code',
    NULLIF(trim(COALESCE(p_idempotency_key, '')), '')
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_summary->'items') LOOP
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE variant_id = (v_item->>'variant_id')::UUID AND available_qty >= (v_item->>'quantity')::INTEGER
    ORDER BY available_qty DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Insufficient stock for SKU %', v_item->>'sku';
    END IF;

    UPDATE public.inventory
    SET reserved_qty = reserved_qty + (v_item->>'quantity')::INTEGER,
        updated_at = NOW()
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      inventory_id, warehouse_id, variant_id, movement_type,
      quantity_change, previous_on_hand, new_on_hand,
      previous_reserved, new_reserved, reason, reference_type, reference_id
    ) VALUES (
      v_inv.id, v_inv.warehouse_id, (v_item->>'variant_id')::UUID, 'reservation',
      (v_item->>'quantity')::INTEGER, v_inv.on_hand_qty, v_inv.on_hand_qty,
      v_inv.reserved_qty, v_inv.reserved_qty + (v_item->>'quantity')::INTEGER,
      format('Customer order %s', v_order_number), 'order', v_order_id
    );

    SELECT b.name INTO v_prod_brand
    FROM public.products p
    LEFT JOIN public.brands b ON b.id = p.brand_id
    WHERE p.id = (v_item->>'product_id')::UUID;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id,
      sku_snapshot, product_name_snapshot, variant_title_snapshot, brand_name_snapshot,
      hsn_code_snapshot, quantity, unit_price_snapshot, discount_amount,
      taxable_value, tax_rate_snapshot, tax_amount, cgst_amount, sgst_amount, igst_amount,
      price_includes_tax, line_total
    ) VALUES (
      v_order_id, (v_item->>'product_id')::UUID, (v_item->>'variant_id')::UUID,
      v_item->>'sku', v_item->>'title', v_item->>'variant_title', v_prod_brand,
      NULLIF(v_item->>'hsn_code', ''),
      (v_item->>'quantity')::INTEGER,
      (v_item->>'unit_price')::NUMERIC,
      (v_item->>'discount_amount')::NUMERIC,
      (v_item->>'taxable_value')::NUMERIC,
      (v_item->>'tax_rate_percent')::NUMERIC,
      (v_item->>'tax_amount')::NUMERIC,
      (v_item->>'cgst_amount')::NUMERIC,
      (v_item->>'sgst_amount')::NUMERIC,
      (v_item->>'igst_amount')::NUMERIC,
      (v_item->>'price_includes_tax')::BOOLEAN,
      (v_item->>'line_total')::NUMERIC
    );
  END LOOP;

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

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'grand_total', (v_summary->>'grand_total')::NUMERIC,
    'duplicate', FALSE
  );
END;
$$;

-- 10. Atomic Immutable Invoice Issuance RPC
CREATE OR REPLACE FUNCTION public.issue_order_invoice(
  p_order_id UUID,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_existing public.invoices;
  v_cfg public.tax_configurations;
  v_web public.website_settings;
  v_inv_id UUID;
  v_inv_number TEXT;
  v_supply_type public.tax_supply_type := 'configurable';
  v_taxable_sub NUMERIC(12,2) := 0;
  v_cgst_sum NUMERIC(12,2) := 0;
  v_sgst_sum NUMERIC(12,2) := 0;
  v_igst_sum NUMERIC(12,2) := 0;
  v_item public.order_items;
  v_prefix TEXT;
  v_seq_num TEXT;
BEGIN
  IF p_actor_id IS NULL AND NOT public.has_permission('taxes.manage') AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: taxes.manage permission required to issue invoices';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  SELECT * INTO v_existing FROM public.invoices WHERE order_id = p_order_id AND status <> 'cancelled' LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('invoice_id', v_existing.id, 'invoice_number', v_existing.invoice_number, 'already_issued', TRUE);
  END IF;

  SELECT * INTO v_cfg FROM public.tax_configurations ORDER BY is_active DESC, created_at ASC LIMIT 1;
  SELECT * INTO v_web FROM public.website_settings LIMIT 1;

  IF length(trim(COALESCE(v_cfg.registered_state, ''))) > 0 AND length(trim(COALESCE(v_order.place_of_supply_state, ''))) > 0 THEN
    IF lower(trim(v_cfg.registered_state)) = lower(trim(v_order.place_of_supply_state)) THEN
      v_supply_type := 'intra_state';
    ELSE
      v_supply_type := 'inter_state';
    END IF;
  END IF;

  SELECT
    COALESCE(SUM(taxable_value), 0),
    COALESCE(SUM(cgst_amount), 0),
    COALESCE(SUM(sgst_amount), 0),
    COALESCE(SUM(igst_amount), 0)
  INTO v_taxable_sub, v_cgst_sum, v_sgst_sum, v_igst_sum
  FROM public.order_items
  WHERE order_id = p_order_id;

  IF v_taxable_sub = 0 THEN
    v_taxable_sub := GREATEST(0, v_order.subtotal - v_order.discount_total);
  END IF;

  v_seq_num := public.next_sequence_number('invoice');
  v_prefix := NULLIF(trim(COALESCE(v_cfg.invoice_prefix, '')), '');
  IF v_prefix IS NOT NULL AND v_seq_num LIKE 'ZOV-INV-%' THEN
    v_inv_number := v_prefix || substring(v_seq_num from 9);
  ELSE
    v_inv_number := v_seq_num;
  END IF;

  INSERT INTO public.invoices (
    invoice_number, order_id, status, supply_type,
    seller_legal_name_snapshot, seller_gstin_snapshot, seller_address_snapshot, seller_state_snapshot,
    billing_name_snapshot, billing_address_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, cgst_total, sgst_total, igst_total,
    shipping_total, shipping_tax_total, tax_total, grand_total,
    amount_paid, amount_due, declaration_snapshot, issued_by, issued_at, locked_at
  ) VALUES (
    v_inv_number, p_order_id, 'issued', v_supply_type,
    COALESCE(NULLIF(v_cfg.business_legal_name, ''), COALESCE(v_web.store_name, 'ZOVII')),
    COALESCE(NULLIF(v_cfg.gstin, ''), COALESCE(v_web.gstin, '')),
    COALESCE(NULLIF(v_cfg.business_address, ''), COALESCE(v_web.business_address, '')),
    COALESCE(v_cfg.registered_state, ''),
    v_order.customer_name_snapshot,
    v_order.billing_address_snapshot,
    COALESCE(v_order.billing_gstin, ''),
    v_taxable_sub,
    v_order.discount_total,
    v_cgst_sum,
    v_sgst_sum,
    v_igst_sum,
    v_order.shipping_total,
    v_order.shipping_tax_total,
    v_order.tax_total,
    v_order.grand_total,
    CASE WHEN v_order.payment_status IN ('paid', 'partially_refunded', 'refunded') THEN v_order.grand_total ELSE 0 END,
    CASE WHEN v_order.payment_status IN ('paid', 'partially_refunded', 'refunded') THEN 0 ELSE v_order.grand_total END,
    COALESCE(v_cfg.invoice_footer, ''),
    p_actor_id,
    NOW(),
    NOW()
  )
  RETURNING id INTO v_inv_id;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id ORDER BY created_at LOOP
    INSERT INTO public.invoice_items (
      invoice_id, order_item_id, description_snapshot, hsn_code_snapshot,
      quantity, taxable_value, tax_rate_percent, tax_amount, line_total
    ) VALUES (
      v_inv_id, v_item.id,
      trim(v_item.product_name_snapshot || COALESCE(' (' || v_item.variant_title_snapshot || ')', '')),
      COALESCE(v_item.hsn_code_snapshot, ''),
      v_item.quantity,
      v_item.taxable_value,
      v_item.tax_rate_snapshot,
      v_item.tax_amount,
      v_item.line_total
    );
  END LOOP;

  IF v_cgst_sum > 0 THEN
    INSERT INTO public.invoice_tax_breakdowns (invoice_id, tax_component, rate_percent, taxable_amount, tax_amount)
    VALUES (v_inv_id, 'CGST', 0, v_taxable_sub, v_cgst_sum);
  END IF;
  IF v_sgst_sum > 0 THEN
    INSERT INTO public.invoice_tax_breakdowns (invoice_id, tax_component, rate_percent, taxable_amount, tax_amount)
    VALUES (v_inv_id, 'SGST', 0, v_taxable_sub, v_sgst_sum);
  END IF;
  IF v_igst_sum > 0 THEN
    INSERT INTO public.invoice_tax_breakdowns (invoice_id, tax_component, rate_percent, taxable_amount, tax_amount)
    VALUES (v_inv_id, 'IGST', 0, v_taxable_sub, v_igst_sum);
  END IF;

  RETURN jsonb_build_object('invoice_id', v_inv_id, 'invoice_number', v_inv_number, 'already_issued', FALSE);
END;
$$;

-- 11. Atomic Credit Note Issuance RPC
CREATE OR REPLACE FUNCTION public.issue_invoice_credit_note(
  p_invoice_id UUID,
  p_reason TEXT,
  p_taxable_amount NUMERIC(12,2),
  p_tax_amount NUMERIC(12,2),
  p_total_amount NUMERIC(12,2),
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.invoices;
  v_cn_id UUID;
  v_cn_num TEXT;
BEGIN
  IF p_actor_id IS NULL AND NOT public.has_permission('taxes.manage') AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: taxes.manage permission required to issue credit notes';
  END IF;

  SELECT * INTO v_inv FROM public.invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;
  IF v_inv.status NOT IN ('issued', 'credited') THEN
    RAISE EXCEPTION 'Credit notes can only be issued against issued invoices';
  END IF;
  IF p_total_amount <= 0 OR p_total_amount > v_inv.grand_total THEN
    RAISE EXCEPTION 'Invalid credit note total amount';
  END IF;

  v_cn_num := public.next_sequence_number('credit_note');

  INSERT INTO public.credit_notes (
    credit_note_number, invoice_id, order_id, reason,
    taxable_amount, tax_amount, total_amount, status, issued_by, issued_at
  ) VALUES (
    v_cn_num, v_inv.id, v_inv.order_id, COALESCE(NULLIF(trim(p_reason), ''), 'Order adjustment / refund'),
    p_taxable_amount, p_tax_amount, p_total_amount, 'issued', p_actor_id, NOW()
  )
  RETURNING id INTO v_cn_id;

  UPDATE public.invoices SET status = 'credited' WHERE id = v_inv.id AND status = 'issued';

  RETURN jsonb_build_object('credit_note_id', v_cn_id, 'credit_note_number', v_cn_num);
END;
$$;

REVOKE ALL ON FUNCTION public.issue_order_invoice(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_order_invoice(UUID, UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.issue_invoice_credit_note(UUID, TEXT, NUMERIC, NUMERIC, NUMERIC, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_invoice_credit_note(UUID, TEXT, NUMERIC, NUMERIC, NUMERIC, UUID) TO authenticated, service_role;

INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261207_06_gst_hsn_and_invoice_snapshots', 'Step 8 GST, HSN overrides, shipping GST rules, line-item tax snapshots, and invoice/credit note RPCs')
ON CONFLICT (version) DO UPDATE
  SET description = EXCLUDED.description,
      applied_at = NOW();
