-- ============================================================================
-- ZOVII — Admin Panel Completion & Customer Shop Enhancement Migration
-- Version: 20261205_03_admin_and_shop_completion
-- ============================================================================
-- PREREQUISITE: Execute `database_setup.sql` and
-- `supabase/migrations/20261204_02_phase2_storefront.sql` FIRST.
-- INSTRUCTIONS: Review and execute manually in Supabase SQL Editor.
-- ============================================================================

-- 1. Brand identity update (Zovi -> ZOVII) on existing website_settings row
UPDATE public.website_settings
SET
  store_name = CASE WHEN store_name = 'Zovi' THEN 'ZOVII' ELSE store_name END,
  default_seo_title = CASE
    WHEN default_seo_title LIKE 'Zovi %' OR default_seo_title = 'Zovi' THEN 'ZOVII — Shop Happy, Live Happy.'
    ELSE default_seo_title
  END;

-- 2. Catalogue schema additions (safe, nullable/defaulted columns)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS product_code TEXT,
  ADD COLUMN IF NOT EXISTS search_keywords TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS track_inventory BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS length_cm NUMERIC(8,2) CHECK (length_cm IS NULL OR length_cm >= 0),
  ADD COLUMN IF NOT EXISTS width_cm NUMERIC(8,2) CHECK (width_cm IS NULL OR width_cm >= 0),
  ADD COLUMN IF NOT EXISTS height_cm NUMERIC(8,2) CHECK (height_cm IS NULL OR height_cm >= 0),
  ADD COLUMN IF NOT EXISTS return_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS warranty_info TEXT,
  ADD COLUMN IF NOT EXISTS country_of_origin TEXT;

ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS barcode TEXT;

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS image_alt_text TEXT NOT NULL DEFAULT '';

ALTER TABLE public.brands
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT;

-- 3. Merchandising, Procurement, Finance & Settings schema additions
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS alt_text TEXT NOT NULL DEFAULT '';

ALTER TABLE public.promotions
  ADD COLUMN IF NOT EXISTS priority INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS display_position TEXT NOT NULL DEFAULT 'catalogue';

ALTER TABLE public.coupon_eligibility
  ADD COLUMN IF NOT EXISTS is_excluded BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS shipping_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'partial', 'paid'));

ALTER TABLE public.tax_configurations
  ADD COLUMN IF NOT EXISTS business_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS invoice_prefix TEXT NOT NULL DEFAULT 'ZOV-INV-',
  ADD COLUMN IF NOT EXISTS invoice_footer TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS invoice_terms TEXT NOT NULL DEFAULT '';

ALTER TABLE public.website_settings
  ADD COLUMN IF NOT EXISTS favicon_path TEXT,
  ADD COLUMN IF NOT EXISTS favicon_url TEXT,
  ADD COLUMN IF NOT EXISTS business_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS gstin TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY',
  ADD COLUMN IF NOT EXISTS default_language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS shopping_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS legal_pages JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Update public_product_variants view to include barcode alongside safe public columns
CREATE OR REPLACE VIEW public.public_product_variants AS
SELECT
  pv.id,
  pv.product_id,
  pv.sku,
  pv.barcode,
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

GRANT SELECT ON public.public_product_variants TO anon, authenticated;

-- 5. Safe public popularity view (derived strictly from non-cancelled/non-returned order items)
CREATE OR REPLACE VIEW public.public_product_popularity AS
SELECT
  oi.product_id,
  COALESCE(SUM(oi.quantity), 0)::INTEGER AS units_sold
FROM public.order_items oi
JOIN public.orders o ON o.id = oi.order_id
WHERE oi.product_id IS NOT NULL
  AND o.order_status NOT IN ('cancelled', 'returned')
GROUP BY oi.product_id;

GRANT SELECT ON public.public_product_popularity TO anon, authenticated;

-- 6. Notifications DELETE policy for authorized admins
DROP POLICY IF EXISTS notifications_delete ON public.notifications;
CREATE POLICY notifications_delete ON public.notifications
  FOR DELETE TO authenticated
  USING (public.has_permission('notifications.manage'));

-- 7. Atomic inter-warehouse stock transfer RPC
CREATE OR REPLACE FUNCTION public.transfer_inventory_stock(
  p_source_warehouse_id UUID,
  p_destination_warehouse_id UUID,
  p_variant_id UUID,
  p_quantity INTEGER,
  p_reason TEXT DEFAULT 'Inter-warehouse transfer'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src public.inventory;
  v_dst public.inventory;
BEGIN
  IF NOT public.has_permission('inventory.adjust') THEN
    RAISE EXCEPTION 'Permission denied: inventory.adjust required';
  END IF;
  IF p_source_warehouse_id = p_destination_warehouse_id THEN
    RAISE EXCEPTION 'Source and destination warehouse must be different';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Transfer quantity must be positive';
  END IF;

  v_src := public.adjust_inventory_stock(
    p_source_warehouse_id,
    p_variant_id,
    'transfer_out',
    p_quantity,
    p_reason,
    'warehouse_transfer',
    p_destination_warehouse_id
  );
  v_dst := public.adjust_inventory_stock(
    p_destination_warehouse_id,
    p_variant_id,
    'transfer_in',
    p_quantity,
    p_reason,
    'warehouse_transfer',
    p_source_warehouse_id
  );

  RETURN jsonb_build_object(
    'source_available', v_src.available_qty,
    'destination_available', v_dst.available_qty
  );
END;
$$;

-- 8. Atomic Purchase Order receipt RPC (supports partial & full deliveries)
CREATE OR REPLACE FUNCTION public.receive_purchase_order_item(
  p_po_item_id UUID,
  p_receive_qty INTEGER,
  p_note TEXT DEFAULT 'PO delivery receipt'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.purchase_order_items;
  v_po public.purchase_orders;
  v_remaining INTEGER;
  v_all_received BOOLEAN;
  v_any_received BOOLEAN;
BEGIN
  IF NOT public.has_permission('suppliers.manage') OR NOT public.has_permission('inventory.adjust') THEN
    RAISE EXCEPTION 'Permissions suppliers.manage and inventory.adjust required';
  END IF;
  IF p_receive_qty IS NULL OR p_receive_qty <= 0 THEN
    RAISE EXCEPTION 'Receive quantity must be positive';
  END IF;

  SELECT * INTO v_item FROM public.purchase_order_items WHERE id = p_po_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase order item not found';
  END IF;

  SELECT * INTO v_po FROM public.purchase_orders WHERE id = v_item.purchase_order_id FOR UPDATE;
  IF v_po.warehouse_id IS NULL THEN
    RAISE EXCEPTION 'Assign a destination warehouse to this Purchase Order before receiving stock';
  END IF;

  v_remaining := v_item.quantity_ordered - v_item.quantity_received;
  IF p_receive_qty > v_remaining THEN
    RAISE EXCEPTION 'Receive quantity (%) exceeds remaining ordered units (%)', p_receive_qty, v_remaining;
  END IF;

  UPDATE public.purchase_order_items
  SET quantity_received = quantity_received + p_receive_qty
  WHERE id = v_item.id;

  PERFORM public.adjust_inventory_stock(
    v_po.warehouse_id,
    v_item.variant_id,
    'receipt',
    p_receive_qty,
    format('PO %s: %s', v_po.po_number, COALESCE(p_note, 'Goods received')),
    'purchase_order',
    v_po.id
  );

  SELECT
    BOOL_AND(quantity_received >= quantity_ordered),
    BOOL_OR(quantity_received > 0)
  INTO v_all_received, v_any_received
  FROM public.purchase_order_items
  WHERE purchase_order_id = v_po.id;

  UPDATE public.purchase_orders
  SET status = CASE
    WHEN v_all_received THEN 'received'
    WHEN v_any_received THEN 'partially_received'
    ELSE status
  END
  WHERE id = v_po.id;

  RETURN jsonb_build_object(
    'po_id', v_po.id,
    'quantity_received', v_item.quantity_received + p_receive_qty,
    'status', CASE WHEN v_all_received THEN 'received' WHEN v_any_received THEN 'partially_received' ELSE v_po.status END
  );
END;
$$;

-- 9. Schema migration record
INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261205_03_admin_and_shop_completion', 'ZOVII rebrand, Shop facets/popularity view, Admin module fields & PO/transfer RPCs')
ON CONFLICT (version) DO UPDATE
SET description = EXCLUDED.description, applied_at = NOW();
