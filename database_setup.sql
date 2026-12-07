-- ============================================================================
-- ZOVI E-COMMERCE MARKETPLACE — PHASE 1 CONSOLIDATED DATABASE SETUP
-- File: database_setup.sql
-- Target Platform: Supabase (PostgreSQL 15+)
--
-- SECTION 1: HEADER AND EXECUTION INSTRUCTIONS
-- ============================================================================
-- HOW TO EXECUTE MANUALLY IN SUPABASE:
-- 1. Open your Supabase Project Dashboard -> SQL Editor -> New Query.
-- 2. Paste the entire contents of this file (database_setup.sql) and click Run.
-- 3. Verify that all statements succeed with no errors.
-- 4. Run the Verification Queries in Section 29 at the bottom of this file.
-- 5. OWNER BOOTSTRAP (Creating the first SUPER_ADMIN safely):
--    a) Create your owner account in Supabase Dashboard -> Authentication -> Users
--       (or sign up via Supabase Auth). Public signup ALWAYS sets is_admin = FALSE.
--    b) In Supabase SQL Editor (running as postgres), promote ONLY your verified
--       owner email by running:
--
--       UPDATE public.profiles
--       SET is_admin = TRUE, status = 'active'
--       WHERE lower(email) = lower('YOUR_OWNER_EMAIL@example.com');
--
--       INSERT INTO public.user_roles (user_id, role_id, is_active)
--       SELECT p.id, r.id, TRUE
--       FROM public.profiles p
--       CROSS JOIN public.roles r
--       WHERE lower(p.email) = lower('YOUR_OWNER_EMAIL@example.com')
--         AND r.code = 'SUPER_ADMIN'
--       ON CONFLICT (user_id, role_id) DO UPDATE SET is_active = TRUE;
--
-- SAFETY NOTES:
-- - This script avoids destructive DROP TABLE CASCADE statements.
-- - Enum creation, table creation, indexes, triggers, policies, and seeds
--   are written to be re-runnable safely where practical.
-- - Do NOT store raw payment card data or secret API keys in public tables.
-- - GST rates and shipping charges are NOT invented; configure and verify them
--   with a qualified Indian GST professional / logistics partner before launch.
-- ============================================================================


-- ============================================================================
-- SECTION 2: REQUIRED EXTENSIONS AND SCHEMA PREREQUISITES
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;


-- ============================================================================
-- SECTION 3: CUSTOM TYPES AND LOOKUP STRUCTURES
-- ============================================================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE public.account_status AS ENUM ('active', 'inactive', 'suspended');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_status') THEN
    CREATE TYPE public.product_status AS ENUM ('draft', 'pending_approval', 'active', 'archived');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_type') THEN
    CREATE TYPE public.product_type AS ENUM ('simple', 'variant');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'supplier_type') THEN
    CREATE TYPE public.supplier_type AS ENUM ('manufacturer', 'distributor', 'wholesaler', 'brand_authorized', 'other');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'po_status') THEN
    CREATE TYPE public.po_status AS ENUM ('draft', 'ordered', 'partially_received', 'received', 'cancelled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'stock_movement_type') THEN
    CREATE TYPE public.stock_movement_type AS ENUM (
      'receipt', 'adjustment', 'reservation', 'release',
      'deduction', 'damage', 'transfer_in', 'transfer_out', 'return_restock'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'discount_type') THEN
    CREATE TYPE public.discount_type AS ENUM ('fixed', 'percentage');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE public.order_status AS ENUM (
      'pending', 'confirmed', 'processing', 'packed',
      'shipped', 'delivered', 'cancelled', 'returned'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
    CREATE TYPE public.payment_status AS ENUM (
      'pending', 'authorized', 'paid', 'failed',
      'partially_refunded', 'refunded', 'cod_pending'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'fulfilment_status') THEN
    CREATE TYPE public.fulfilment_status AS ENUM (
      'unfulfilled', 'partially_fulfilled', 'fulfilled', 'returned', 'cancelled'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shipment_status') THEN
    CREATE TYPE public.shipment_status AS ENUM (
      'pending', 'label_created', 'in_transit', 'out_for_delivery',
      'delivered', 'failed', 'rto'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tax_supply_type') THEN
    CREATE TYPE public.tax_supply_type AS ENUM (
      'intra_state', 'inter_state', 'exempt', 'zero_rated', 'configurable'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
    CREATE TYPE public.invoice_status AS ENUM ('draft', 'issued', 'cancelled', 'credited');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'banner_position') THEN
    CREATE TYPE public.banner_position AS ENUM (
      'hero', 'promo_top', 'promo_mid', 'category_strip', 'announcement'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_severity') THEN
    CREATE TYPE public.notification_severity AS ENUM ('info', 'warning', 'success', 'error');
  END IF;
END $$;


-- ============================================================================
-- SECTION 4: UTILITY FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- ============================================================================
-- SECTION 5: AUTHENTICATION PROFILE STRUCTURES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  avatar_url TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  status public.account_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically creates a non-privileged profile when a Supabase Auth user signs up.
-- NEVER grants is_admin = TRUE on signup.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, is_admin, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(COALESCE(NEW.email, 'User'), '@', 1)),
    FALSE,
    'active'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();


-- ============================================================================
-- SECTION 6: ROLES AND PERMISSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id)
);


-- ============================================================================
-- SECTION 7: CATALOGUE TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  logo_path TEXT,
  logo_url TEXT,
  description TEXT,
  website_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_path TEXT,
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  seo_title TEXT,
  seo_description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT categories_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE IF NOT EXISTS public.attribute_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  input_type TEXT NOT NULL DEFAULT 'text' CHECK (input_type IN ('text', 'select', 'multiselect', 'number', 'boolean')),
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_variant_dimension BOOLEAN NOT NULL DEFAULT FALSE,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, code)
);

CREATE TABLE IF NOT EXISTS public.attribute_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attribute_id UUID NOT NULL REFERENCES public.attribute_definitions(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  display_label TEXT NOT NULL,
  swatch_hex TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attribute_id, value)
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku_prefix TEXT,
  short_description TEXT,
  description TEXT,
  brand_id UUID REFERENCES public.brands(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  tax_category_id UUID, -- FK deferred to Section 17
  status public.product_status NOT NULL DEFAULT 'draft',
  product_type public.product_type NOT NULL DEFAULT 'simple',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  seo_title TEXT,
  seo_description TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  option_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  mrp NUMERIC(12,2) NOT NULL CHECK (mrp >= 0),
  selling_price NUMERIC(12,2) NOT NULL CHECK (selling_price >= 0),
  sale_price NUMERIC(12,2) CHECK (sale_price IS NULL OR sale_price >= 0),
  cost_price NUMERIC(12,2) CHECK (cost_price IS NULL OR cost_price >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  price_valid_from TIMESTAMPTZ,
  price_valid_until TIMESTAMPTZ,
  weight_grams INTEGER CHECK (weight_grams IS NULL OR weight_grams >= 0),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT variants_selling_lte_mrp CHECK (selling_price <= mrp),
  CONSTRAINT variants_sale_lte_mrp CHECK (sale_price IS NULL OR sale_price <= mrp)
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  public_url TEXT,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  mime_type TEXT,
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_attribute_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  attribute_id UUID NOT NULL REFERENCES public.attribute_definitions(id) ON DELETE CASCADE,
  attribute_value_id UUID REFERENCES public.attribute_values(id) ON DELETE SET NULL,
  custom_value TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, attribute_id)
);


-- ============================================================================
-- SECTION 8: SUPPLIER AND PROCUREMENT TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  business_name TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state TEXT,
  pin_code TEXT,
  country TEXT NOT NULL DEFAULT 'India',
  gstin TEXT,
  supplier_type public.supplier_type NOT NULL DEFAULT 'distributor',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.supplier_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role_title TEXT,
  email TEXT,
  phone TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.supplier_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  supplier_sku TEXT,
  last_cost_price NUMERIC(12,2) CHECK (last_cost_price IS NULL OR last_cost_price >= 0),
  lead_time_days INTEGER CHECK (lead_time_days IS NULL OR lead_time_days >= 0),
  is_preferred BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (supplier_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number TEXT NOT NULL UNIQUE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  warehouse_id UUID, -- FK deferred to Section 17
  status public.po_status NOT NULL DEFAULT 'draft',
  order_date DATE,
  expected_date DATE,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity_ordered INTEGER NOT NULL CHECK (quantity_ordered > 0),
  quantity_received INTEGER NOT NULL DEFAULT 0 CHECK (quantity_received >= 0),
  unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);


-- ============================================================================
-- SECTION 9: WAREHOUSE AND INVENTORY TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  address_line1 TEXT,
  city TEXT,
  state TEXT,
  pin_code TEXT,
  country TEXT NOT NULL DEFAULT 'India',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  on_hand_qty INTEGER NOT NULL DEFAULT 0 CHECK (on_hand_qty >= 0),
  reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  available_qty INTEGER GENERATED ALWAYS AS (on_hand_qty - reserved_qty) STORED,
  damaged_qty INTEGER NOT NULL DEFAULT 0 CHECK (damaged_qty >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (warehouse_id, variant_id),
  CONSTRAINT inventory_reserved_lte_on_hand CHECK (reserved_qty <= on_hand_qty)
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id UUID NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  movement_type public.stock_movement_type NOT NULL,
  quantity_change INTEGER NOT NULL,
  previous_on_hand INTEGER NOT NULL,
  new_on_hand INTEGER NOT NULL,
  previous_reserved INTEGER NOT NULL,
  new_reserved INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  reference_type TEXT,
  reference_id UUID,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 10: CUSTOMER TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  status public.account_status NOT NULL DEFAULT 'active',
  notes TEXT,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pin_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  is_default_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  is_default_billing BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 11: ORDER TABLES (HISTORICAL SNAPSHOTS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  customer_name_snapshot TEXT NOT NULL,
  customer_email_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT,
  shipping_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  billing_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  order_status public.order_status NOT NULL DEFAULT 'pending',
  payment_status public.payment_status NOT NULL DEFAULT 'pending',
  fulfilment_status public.fulfilment_status NOT NULL DEFAULT 'unfulfilled',
  payment_method_label TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  shipping_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_total >= 0),
  grand_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  coupon_code_snapshot TEXT,
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  sku_snapshot TEXT NOT NULL,
  product_name_snapshot TEXT NOT NULL,
  variant_title_snapshot TEXT,
  brand_name_snapshot TEXT,
  hsn_code_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  mrp_snapshot NUMERIC(12,2) CHECK (mrp_snapshot IS NULL OR mrp_snapshot >= 0),
  unit_price_snapshot NUMERIC(12,2) NOT NULL CHECK (unit_price_snapshot >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_rate_snapshot NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (tax_rate_snapshot >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status_category TEXT NOT NULL CHECK (status_category IN ('order', 'payment', 'fulfilment')),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 12: TAX AND INVOICE TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tax_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- NOTE: Rates start unverified & inactive until confirmed by an Indian GST professional.
CREATE TABLE IF NOT EXISTS public.tax_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_category_id UUID NOT NULL REFERENCES public.tax_categories(id) ON DELETE CASCADE,
  hsn_code TEXT NOT NULL DEFAULT '',
  description TEXT,
  rate_percent NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (rate_percent >= 0 AND rate_percent <= 100),
  cgst_percent NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (cgst_percent >= 0 AND cgst_percent <= 100),
  sgst_percent NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (sgst_percent >= 0 AND sgst_percent <= 100),
  igst_percent NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (igst_percent >= 0 AND igst_percent <= 100),
  effective_from DATE,
  effective_until DATE,
  is_verified_by_tax_advisor BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tax_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_name TEXT NOT NULL UNIQUE,
  business_legal_name TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  registered_state TEXT NOT NULL DEFAULT '',
  place_of_supply_mode TEXT NOT NULL DEFAULT 'configurable',
  prices_include_tax BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  status public.invoice_status NOT NULL DEFAULT 'draft',
  supply_type public.tax_supply_type NOT NULL DEFAULT 'configurable',
  seller_legal_name_snapshot TEXT NOT NULL DEFAULT '',
  seller_gstin_snapshot TEXT NOT NULL DEFAULT '',
  billing_name_snapshot TEXT NOT NULL DEFAULT '',
  billing_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  taxable_subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  cgst_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  sgst_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  igst_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  issued_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  description_snapshot TEXT NOT NULL,
  hsn_code_snapshot TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  taxable_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_rate_percent NUMERIC(6,3) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.invoice_tax_breakdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  tax_component TEXT NOT NULL CHECK (tax_component IN ('CGST', 'SGST', 'IGST', 'CESS')),
  rate_percent NUMERIC(6,3) NOT NULL DEFAULT 0,
  taxable_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number TEXT NOT NULL UNIQUE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  taxable_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxable_amount >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  status public.invoice_status NOT NULL DEFAULT 'draft',
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 13: PROMOTIONS AND COUPON TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  discount_type public.discount_type NOT NULL DEFAULT 'fixed',
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value >= 0),
  min_purchase_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (min_purchase_amount >= 0),
  max_discount_amount NUMERIC(12,2) CHECK (max_discount_amount IS NULL OR max_discount_amount >= 0),
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit > 0),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  per_customer_limit INTEGER CHECK (per_customer_limit IS NULL OR per_customer_limit > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT coupons_valid_dates CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until >= valid_from)
);

CREATE TABLE IF NOT EXISTS public.coupon_eligibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('product', 'category')),
  target_id UUID NOT NULL,
  UNIQUE (coupon_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  discount_applied NUMERIC(12,2) NOT NULL CHECK (discount_applied >= 0),
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  promo_type TEXT NOT NULL DEFAULT 'limited_time' CHECK (promo_type IN ('flash_sale', 'limited_time', 'bundle', 'campaign')),
  description TEXT,
  discount_type public.discount_type NOT NULL DEFAULT 'percentage',
  discount_value NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT promotions_valid_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

CREATE TABLE IF NOT EXISTS public.promotion_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id UUID NOT NULL REFERENCES public.promotions(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('product', 'category')),
  target_id UUID NOT NULL,
  UNIQUE (promotion_id, target_type, target_id)
);


-- ============================================================================
-- SECTION 14: SHIPPING TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  states TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  pin_code_prefixes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_cod_available BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shipping_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipping_zone_id UUID NOT NULL REFERENCES public.shipping_zones(id) ON DELETE CASCADE,
  delivery_method TEXT NOT NULL DEFAULT 'standard' CHECK (delivery_method IN ('standard', 'express')),
  charge_amount NUMERIC(12,2) CHECK (charge_amount IS NULL OR charge_amount >= 0),
  free_shipping_threshold NUMERIC(12,2) CHECK (free_shipping_threshold IS NULL OR free_shipping_threshold >= 0),
  min_order_value NUMERIC(12,2) CHECK (min_order_value IS NULL OR min_order_value >= 0),
  max_weight_grams INTEGER CHECK (max_weight_grams IS NULL OR max_weight_grams >= 0),
  estimated_min_days INTEGER CHECK (estimated_min_days IS NULL OR estimated_min_days >= 0),
  estimated_max_days INTEGER CHECK (estimated_max_days IS NULL OR estimated_max_days >= 0),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shipping_zone_id UUID REFERENCES public.shipping_zones(id) ON DELETE SET NULL,
  carrier_name TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  delivery_method TEXT NOT NULL DEFAULT 'standard' CHECK (delivery_method IN ('standard', 'express')),
  status public.shipment_status NOT NULL DEFAULT 'pending',
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 15: CONTENT AND SETTINGS TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT,
  description TEXT,
  desktop_image_path TEXT,
  desktop_image_url TEXT,
  mobile_image_path TEXT,
  mobile_image_url TEXT,
  cta_label TEXT,
  cta_url TEXT,
  position public.banner_position NOT NULL DEFAULT 'hero',
  sort_order INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.website_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name TEXT NOT NULL DEFAULT 'Zovi',
  tagline TEXT NOT NULL DEFAULT 'Shop Happy, Live Happy.',
  logo_path TEXT,
  logo_url TEXT,
  support_email TEXT NOT NULL DEFAULT '',
  support_phone TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'INR',
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  country_code TEXT NOT NULL DEFAULT 'IN',
  default_seo_title TEXT NOT NULL DEFAULT 'Zovi — Shop Happy, Live Happy.',
  default_seo_description TEXT NOT NULL DEFAULT '',
  announcement_text TEXT NOT NULL DEFAULT '',
  announcement_active BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  is_sensitive BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 16: NOTIFICATIONS, ACTIVITY LOGS, SEQUENCES AND SCHEMA VERSION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL DEFAULT 'system',
  severity public.notification_severity NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  channel TEXT NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'sms', 'whatsapp')),
  subject_template TEXT NOT NULL DEFAULT '',
  body_template TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.number_sequences (
  seq_key TEXT PRIMARY KEY,
  prefix TEXT NOT NULL DEFAULT '',
  last_value BIGINT NOT NULL DEFAULT 0,
  padding INTEGER NOT NULL DEFAULT 6 CHECK (padding >= 1 AND padding <= 12),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.schema_migrations_info (
  version TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 17: DEFERRED FOREIGN KEYS AND CONSTRAINTS
-- ============================================================================
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_tax_category_id_fkey'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_tax_category_id_fkey
      FOREIGN KEY (tax_category_id) REFERENCES public.tax_categories(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'purchase_orders_warehouse_id_fkey'
  ) THEN
    ALTER TABLE public.purchase_orders
      ADD CONSTRAINT purchase_orders_warehouse_id_fkey
      FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;
  END IF;
END $$;


-- ============================================================================
-- SECTION 18: INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_is_admin ON public.profiles(is_admin) WHERE is_admin = TRUE;
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_sort_order ON public.categories(sort_order);
CREATE INDEX IF NOT EXISTS idx_products_brand_id ON public.products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory_id ON public.products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_variants_product_id ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON public.product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_variant_id ON public.inventory(variant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock ON public.inventory(available_qty, low_stock_threshold);
CREATE INDEX IF NOT EXISTS idx_stock_movements_variant_id ON public.stock_movements(variant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_profiles_email ON public.customer_profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(order_status, payment_status, placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_coupons_active_dates ON public.coupons(is_active, valid_from, valid_until);
CREATE INDEX IF NOT EXISTS idx_banners_position_active ON public.banners(position, is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.admin_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON public.admin_activity_logs(entity_type, entity_id);


-- ============================================================================
-- SECTION 19: UPDATED-AT TRIGGERS
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  tables_with_updated_at TEXT[] := ARRAY[
    'profiles', 'roles', 'user_roles', 'brands', 'categories',
    'attribute_definitions', 'products', 'product_variants',
    'suppliers', 'purchase_orders', 'warehouses', 'inventory',
    'customer_profiles', 'customer_addresses', 'orders',
    'tax_categories', 'tax_rates', 'tax_configurations',
    'coupons', 'promotions', 'shipping_zones', 'shipping_rules',
    'shipments', 'banners', 'notification_templates'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables_with_updated_at
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;


-- ============================================================================
-- SECTION 20: BUSINESS-SPECIFIC DATABASE FUNCTIONS
-- ============================================================================

-- 20.1 Prevent circular parent-child loops in categories
CREATE OR REPLACE FUNCTION public.prevent_category_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  curr_parent UUID;
  depth INTEGER := 0;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  curr_parent := NEW.parent_id;
  WHILE curr_parent IS NOT NULL LOOP
    IF curr_parent = NEW.id THEN
      RAISE EXCEPTION 'Circular category hierarchy detected for category %', NEW.id;
    END IF;
    depth := depth + 1;
    IF depth > 20 THEN
      RAISE EXCEPTION 'Category nesting exceeds safe limit (20 levels)';
    END IF;
    SELECT parent_id INTO curr_parent FROM public.categories WHERE id = curr_parent;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_categories_prevent_cycle ON public.categories;
CREATE TRIGGER trg_categories_prevent_cycle
  BEFORE INSERT OR UPDATE OF parent_id ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.prevent_category_cycle();

-- 20.2 Prevent deleting categories that still have dependent products
CREATE OR REPLACE FUNCTION public.prevent_category_delete_with_products()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.products
    WHERE category_id = OLD.id OR subcategory_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot delete category % while products reference it. Reassign or archive products first.', OLD.name;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_categories_prevent_delete ON public.categories;
CREATE TRIGGER trg_categories_prevent_delete
  BEFORE DELETE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.prevent_category_delete_with_products();

-- 20.3 Protect issued invoices from silent mutations
CREATE OR REPLACE FUNCTION public.protect_issued_invoice_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'issued' THEN
    IF NEW.status IS DISTINCT FROM 'credited' AND NEW.status IS DISTINCT FROM 'cancelled' THEN
      RAISE EXCEPTION 'Issued invoice % is immutable. Issue a credit note instead.', OLD.invoice_number;
    END IF;
    IF OLD.grand_total IS DISTINCT FROM NEW.grand_total
       OR OLD.tax_total IS DISTINCT FROM NEW.tax_total
       OR OLD.taxable_subtotal IS DISTINCT FROM NEW.taxable_subtotal THEN
      RAISE EXCEPTION 'Financial totals on issued invoice % cannot be modified.', OLD.invoice_number;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoices_immutability ON public.invoices;
CREATE TRIGGER trg_invoices_immutability
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.protect_issued_invoice_immutability();

-- 20.4 Sequential document number generator (e.g. ORD-000001, PO-000001, INV-000001)
CREATE OR REPLACE FUNCTION public.next_sequence_number(p_seq_key TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix TEXT;
  v_next BIGINT;
  v_pad INTEGER;
BEGIN
  UPDATE public.number_sequences
  SET last_value = last_value + 1, updated_at = NOW()
  WHERE seq_key = p_seq_key
  RETURNING prefix, last_value, padding INTO v_prefix, v_next, v_pad;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown sequence key: %', p_seq_key;
  END IF;

  RETURN v_prefix || lpad(v_next::TEXT, v_pad, '0');
END;
$$;


-- ============================================================================
-- SECTION 21: INVENTORY-SAFE ADJUSTMENT FUNCTIONS
-- ============================================================================
-- Atomic stock adjustment: locks inventory row, validates constraints,
-- updates stock, records movement history, creates low-stock alert if needed,
-- and writes an admin activity log.
CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_warehouse_id UUID,
  p_variant_id UUID,
  p_movement_type public.stock_movement_type,
  p_quantity_delta INTEGER,
  p_reason TEXT DEFAULT '',
  p_reference_type TEXT DEFAULT 'manual',
  p_reference_id UUID DEFAULT NULL
)
RETURNS public.inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.inventory;
  v_prev_on_hand INTEGER;
  v_prev_reserved INTEGER;
  v_new_on_hand INTEGER;
  v_new_reserved INTEGER;
  v_new_damaged INTEGER;
  v_effective_delta INTEGER;
  v_actor UUID := auth.uid();
  v_actor_email TEXT;
  v_sku TEXT;
BEGIN
  IF NOT public.has_permission('inventory.adjust') THEN
    RAISE EXCEPTION 'Permission denied: inventory.adjust required';
  END IF;

  IF p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Quantity delta cannot be zero';
  END IF;

  -- Ensure inventory row exists
  INSERT INTO public.inventory (warehouse_id, variant_id, on_hand_qty, reserved_qty, damaged_qty)
  VALUES (p_warehouse_id, p_variant_id, 0, 0, 0)
  ON CONFLICT (warehouse_id, variant_id) DO NOTHING;

  -- Lock row for update
  SELECT * INTO v_inv
  FROM public.inventory
  WHERE warehouse_id = p_warehouse_id AND variant_id = p_variant_id
  FOR UPDATE;

  v_prev_on_hand := v_inv.on_hand_qty;
  v_prev_reserved := v_inv.reserved_qty;
  v_new_on_hand := v_prev_on_hand;
  v_new_reserved := v_prev_reserved;
  v_new_damaged := v_inv.damaged_qty;

  IF p_movement_type IN ('receipt', 'transfer_in', 'return_restock') THEN
    v_effective_delta := ABS(p_quantity_delta);
    v_new_on_hand := v_prev_on_hand + v_effective_delta;
  ELSIF p_movement_type IN ('deduction', 'transfer_out') THEN
    v_effective_delta := -ABS(p_quantity_delta);
    v_new_on_hand := v_prev_on_hand + v_effective_delta;
  ELSIF p_movement_type = 'adjustment' THEN
    v_effective_delta := p_quantity_delta;
    v_new_on_hand := v_prev_on_hand + v_effective_delta;
  ELSIF p_movement_type = 'reservation' THEN
    v_effective_delta := ABS(p_quantity_delta);
    v_new_reserved := v_prev_reserved + v_effective_delta;
  ELSIF p_movement_type = 'release' THEN
    v_effective_delta := -ABS(p_quantity_delta);
    v_new_reserved := v_prev_reserved + v_effective_delta;
  ELSIF p_movement_type = 'damage' THEN
    v_effective_delta := -ABS(p_quantity_delta);
    v_new_on_hand := v_prev_on_hand + v_effective_delta;
    v_new_damaged := v_inv.damaged_qty + ABS(p_quantity_delta);
  END IF;

  IF v_new_on_hand < 0 THEN
    RAISE EXCEPTION 'Insufficient on-hand stock (current: %, requested change: %)', v_prev_on_hand, v_effective_delta;
  END IF;
  IF v_new_reserved < 0 OR v_new_reserved > v_new_on_hand THEN
    RAISE EXCEPTION 'Invalid reserved stock state (reserved: %, on_hand: %)', v_new_reserved, v_new_on_hand;
  END IF;

  UPDATE public.inventory
  SET
    on_hand_qty = v_new_on_hand,
    reserved_qty = v_new_reserved,
    damaged_qty = v_new_damaged,
    updated_at = NOW()
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  INSERT INTO public.stock_movements (
    inventory_id, warehouse_id, variant_id, movement_type,
    quantity_change, previous_on_hand, new_on_hand,
    previous_reserved, new_reserved, reason,
    reference_type, reference_id, created_by
  ) VALUES (
    v_inv.id, p_warehouse_id, p_variant_id, p_movement_type,
    v_effective_delta, v_prev_on_hand, v_new_on_hand,
    v_prev_reserved, v_new_reserved,
    COALESCE(p_reason, ''), p_reference_type, p_reference_id, v_actor
  );

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_actor;
  SELECT sku INTO v_sku FROM public.product_variants WHERE id = p_variant_id;

  INSERT INTO public.admin_activity_logs (
    actor_user_id, actor_email, action, entity_type, entity_id, summary, metadata
  ) VALUES (
    v_actor, v_actor_email, 'inventory.adjust', 'inventory', v_inv.id::TEXT,
    format('Adjusted SKU %s (%s: %s)', COALESCE(v_sku, p_variant_id::TEXT), p_movement_type, p_quantity_delta),
    jsonb_build_object(
      'variant_id', p_variant_id,
      'warehouse_id', p_warehouse_id,
      'movement_type', p_movement_type,
      'delta', p_quantity_delta,
      'new_available', v_inv.available_qty
    )
  );

  IF v_inv.available_qty <= v_inv.low_stock_threshold THEN
    INSERT INTO public.notifications (
      recipient_user_id, notification_type, severity, title, message, entity_type, entity_id
    ) VALUES (
      NULL, 'low_stock',
      CASE WHEN v_inv.available_qty = 0 THEN 'error'::public.notification_severity ELSE 'warning'::public.notification_severity END,
      CASE WHEN v_inv.available_qty = 0 THEN 'Out of stock alert' ELSE 'Low stock alert' END,
      format('SKU %s has %s available units (threshold: %s).', COALESCE(v_sku, p_variant_id::TEXT), v_inv.available_qty, v_inv.low_stock_threshold),
      'inventory', v_inv.id
    );
  END IF;

  RETURN v_inv;
END;
$$;


-- ============================================================================
-- SECTION 22: AUTHORIZATION HELPER FUNCTIONS
-- ============================================================================
-- NOTE: Using SECURITY DEFINER with SET search_path = public avoids infinite
-- recursion when RLS policies on profiles/user_roles check admin permissions.

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_admin = TRUE
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
    JOIN public.roles r ON r.id = ur.role_id
    WHERE p.id = auth.uid()
      AND p.is_admin = TRUE
      AND p.status = 'active'
      AND r.code = 'SUPER_ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
    JOIN public.roles r ON r.id = ur.role_id
    LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
    LEFT JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE p.id = auth.uid()
      AND p.is_admin = TRUE
      AND p.status = 'active'
      AND (r.code = 'SUPER_ADMIN' OR perm.code = p_permission_code)
  );
$$;

-- Protect profiles.is_admin and profiles.status from self-escalation
CREATE OR REPLACE FUNCTION public.protect_profile_privilege_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.is_admin IS DISTINCT FROM OLD.is_admin) OR (NEW.status IS DISTINCT FROM OLD.status) THEN
    IF current_user NOT IN ('postgres', 'supabase_admin') AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: Only SUPER_ADMIN or database owner can modify admin/account status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_privileges ON public.profiles;
CREATE TRIGGER trg_profiles_protect_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privilege_columns();

-- Returns the current authenticated user's profile, roles, and permission codes
CREATE OR REPLACE FUNCTION public.get_my_admin_context()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
  v_roles JSONB;
  v_perms JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = auth.uid();
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(DISTINCT r.code), '[]'::jsonb)
  INTO v_roles
  FROM public.user_roles ur
  JOIN public.roles r ON r.id = ur.role_id
  WHERE ur.user_id = auth.uid() AND ur.is_active = TRUE;

  IF v_roles ? 'SUPER_ADMIN' THEN
    SELECT COALESCE(jsonb_agg(DISTINCT code), '[]'::jsonb) INTO v_perms FROM public.permissions;
  ELSE
    SELECT COALESCE(jsonb_agg(DISTINCT perm.code), '[]'::jsonb)
    INTO v_perms
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role_id = ur.role_id
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE ur.user_id = auth.uid() AND ur.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'roles', v_roles,
    'permissions', v_perms
  );
END;
$$;

-- Safe activity logger callable by active admins
CREATE OR REPLACE FUNCTION public.log_admin_activity(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id TEXT DEFAULT NULL,
  p_summary TEXT DEFAULT '',
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_email TEXT;
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Forbidden: Active admin session required';
  END IF;

  SELECT email INTO v_email FROM public.profiles WHERE id = auth.uid();

  INSERT INTO public.admin_activity_logs (
    actor_user_id, actor_email, action, entity_type, entity_id, summary, metadata
  ) VALUES (
    auth.uid(), v_email, p_action, p_entity_type, p_entity_id, p_summary,
    COALESCE(p_metadata, '{}'::jsonb) - ARRAY['password', 'token', 'secret', 'api_key', 'service_role_key']
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- Safe role assignment RPC (never allows self-elevation to SUPER_ADMIN)
CREATE OR REPLACE FUNCTION public.admin_assign_user_role(
  p_target_user_id UUID,
  p_role_code TEXT,
  p_is_active BOOLEAN DEFAULT TRUE,
  p_grant_admin_flag BOOLEAN DEFAULT TRUE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
BEGIN
  IF NOT (public.has_permission('roles.manage') OR public.has_permission('staff.manage') OR public.is_super_admin()) THEN
    RAISE EXCEPTION 'Forbidden: staff.manage or roles.manage permission required';
  END IF;

  IF p_role_code = 'SUPER_ADMIN' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: Only SUPER_ADMIN can assign or modify SUPER_ADMIN role';
  END IF;

  IF p_target_user_id = auth.uid() AND p_role_code = 'SUPER_ADMIN' THEN
    RAISE EXCEPTION 'Forbidden: Users cannot grant SUPER_ADMIN to themselves';
  END IF;

  SELECT id INTO v_role_id FROM public.roles WHERE code = p_role_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Role % does not exist', p_role_code;
  END IF;

  IF p_grant_admin_flag THEN
    UPDATE public.profiles SET is_admin = TRUE WHERE id = p_target_user_id;
  END IF;

  INSERT INTO public.user_roles (user_id, role_id, assigned_by, is_active)
  VALUES (p_target_user_id, v_role_id, auth.uid(), p_is_active)
  ON CONFLICT (user_id, role_id) DO UPDATE
  SET is_active = EXCLUDED.is_active,
      assigned_by = auth.uid(),
      updated_at = NOW();

  PERFORM public.log_admin_activity(
    'staff.role_updated',
    'user_roles',
    p_target_user_id::TEXT,
    format('Updated role %s (active=%s) for user %s', p_role_code, p_is_active, p_target_user_id),
    jsonb_build_object('role_code', p_role_code, 'is_active', p_is_active)
  );
END;
$$;

-- Restrict RPC execute permissions
REVOKE ALL ON FUNCTION public.next_sequence_number(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.adjust_inventory_stock(UUID, UUID, public.stock_movement_type, INTEGER, TEXT, TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_admin_activity(TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_assign_user_role(UUID, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_admin_context() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.next_sequence_number(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(UUID, UUID, public.stock_movement_type, INTEGER, TEXT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_admin_activity(TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assign_user_role(UUID, TEXT, BOOLEAN, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_admin_context() TO authenticated;


-- ============================================================================
-- SECTION 23: RLS ENABLEMENT
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  all_tables TEXT[] := ARRAY[
    'profiles', 'roles', 'permissions', 'role_permissions', 'user_roles',
    'brands', 'categories', 'attribute_definitions', 'attribute_values',
    'products', 'product_variants', 'product_images', 'product_attribute_values',
    'suppliers', 'supplier_contacts', 'supplier_products', 'purchase_orders', 'purchase_order_items',
    'warehouses', 'inventory', 'stock_movements',
    'customer_profiles', 'customer_addresses',
    'orders', 'order_items', 'order_status_history',
    'tax_categories', 'tax_rates', 'tax_configurations',
    'invoices', 'invoice_items', 'invoice_tax_breakdowns', 'credit_notes',
    'coupons', 'coupon_eligibility', 'coupon_redemptions', 'promotions', 'promotion_products',
    'shipping_zones', 'shipping_rules', 'shipments',
    'banners', 'website_settings', 'app_settings',
    'notifications', 'notification_templates', 'admin_activity_logs',
    'number_sequences', 'schema_migrations_info'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;


-- ============================================================================
-- SECTION 24: RLS POLICIES
-- ============================================================================
-- Public/anonymous access is DENIED on all administrative tables.

-- Profiles: users read/update own basic profile; staff managers read profiles; super_admin updates admin status
DROP POLICY IF EXISTS profiles_select_own_or_staff ON public.profiles;
CREATE POLICY profiles_select_own_or_staff ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_permission('staff.read') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.has_permission('staff.manage'))
  WITH CHECK (id = auth.uid() OR public.has_permission('staff.manage'));

-- Roles, Permissions, Role Permissions, User Roles
DROP POLICY IF EXISTS roles_select_admin ON public.roles;
CREATE POLICY roles_select_admin ON public.roles
  FOR SELECT TO authenticated USING (public.is_active_admin());

DROP POLICY IF EXISTS roles_manage_super ON public.roles;
CREATE POLICY roles_manage_super ON public.roles
  FOR ALL TO authenticated
  USING (public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('roles.manage'));

DROP POLICY IF EXISTS permissions_select_admin ON public.permissions;
CREATE POLICY permissions_select_admin ON public.permissions
  FOR SELECT TO authenticated USING (public.is_active_admin());

DROP POLICY IF EXISTS role_permissions_select_admin ON public.role_permissions;
CREATE POLICY role_permissions_select_admin ON public.role_permissions
  FOR SELECT TO authenticated USING (public.is_active_admin());

DROP POLICY IF EXISTS role_permissions_manage ON public.role_permissions;
CREATE POLICY role_permissions_manage ON public.role_permissions
  FOR ALL TO authenticated
  USING (public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('roles.manage'));

DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('staff.read'));

DROP POLICY IF EXISTS user_roles_manage ON public.user_roles;
CREATE POLICY user_roles_manage ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_permission('staff.manage') OR public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('staff.manage') OR public.has_permission('roles.manage'));

-- Brands & Categories & Attributes
DROP POLICY IF EXISTS brands_select ON public.brands;
CREATE POLICY brands_select ON public.brands
  FOR SELECT TO authenticated USING (public.has_permission('products.read') OR public.has_permission('brands.manage'));

DROP POLICY IF EXISTS brands_manage ON public.brands;
CREATE POLICY brands_manage ON public.brands
  FOR ALL TO authenticated
  USING (public.has_permission('brands.manage'))
  WITH CHECK (public.has_permission('brands.manage'));

DROP POLICY IF EXISTS categories_select ON public.categories;
CREATE POLICY categories_select ON public.categories
  FOR SELECT TO authenticated USING (public.has_permission('products.read') OR public.has_permission('categories.manage'));

DROP POLICY IF EXISTS categories_manage ON public.categories;
CREATE POLICY categories_manage ON public.categories
  FOR ALL TO authenticated
  USING (public.has_permission('categories.manage'))
  WITH CHECK (public.has_permission('categories.manage'));

DROP POLICY IF EXISTS attr_defs_select ON public.attribute_definitions;
CREATE POLICY attr_defs_select ON public.attribute_definitions
  FOR SELECT TO authenticated USING (public.has_permission('products.read') OR public.has_permission('categories.manage'));

DROP POLICY IF EXISTS attr_defs_manage ON public.attribute_definitions;
CREATE POLICY attr_defs_manage ON public.attribute_definitions
  FOR ALL TO authenticated
  USING (public.has_permission('categories.manage'))
  WITH CHECK (public.has_permission('categories.manage'));

DROP POLICY IF EXISTS attr_vals_select ON public.attribute_values;
CREATE POLICY attr_vals_select ON public.attribute_values
  FOR SELECT TO authenticated USING (public.has_permission('products.read') OR public.has_permission('categories.manage'));

DROP POLICY IF EXISTS attr_vals_manage ON public.attribute_values;
CREATE POLICY attr_vals_manage ON public.attribute_values
  FOR ALL TO authenticated
  USING (public.has_permission('categories.manage'))
  WITH CHECK (public.has_permission('categories.manage'));

-- Products, Variants, Images, Product Attribute Values
DROP POLICY IF EXISTS products_select ON public.products;
CREATE POLICY products_select ON public.products
  FOR SELECT TO authenticated USING (public.has_permission('products.read') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS products_insert ON public.products;
CREATE POLICY products_insert ON public.products
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('products.create'));

DROP POLICY IF EXISTS products_update ON public.products;
CREATE POLICY products_update ON public.products
  FOR UPDATE TO authenticated
  USING (public.has_permission('products.update') OR public.has_permission('products.archive'))
  WITH CHECK (public.has_permission('products.update') OR public.has_permission('products.archive'));

DROP POLICY IF EXISTS products_delete ON public.products;
CREATE POLICY products_delete ON public.products
  FOR DELETE TO authenticated USING (public.has_permission('products.archive'));

DROP POLICY IF EXISTS variants_select ON public.product_variants;
CREATE POLICY variants_select ON public.product_variants
  FOR SELECT TO authenticated USING (public.has_permission('products.read') OR public.has_permission('inventory.read'));

DROP POLICY IF EXISTS variants_manage ON public.product_variants;
CREATE POLICY variants_manage ON public.product_variants
  FOR ALL TO authenticated
  USING (public.has_permission('products.create') OR public.has_permission('products.update'))
  WITH CHECK (public.has_permission('products.create') OR public.has_permission('products.update'));

DROP POLICY IF EXISTS product_images_select ON public.product_images;
CREATE POLICY product_images_select ON public.product_images
  FOR SELECT TO authenticated USING (public.has_permission('products.read'));

DROP POLICY IF EXISTS product_images_manage ON public.product_images;
CREATE POLICY product_images_manage ON public.product_images
  FOR ALL TO authenticated
  USING (public.has_permission('products.create') OR public.has_permission('products.update'))
  WITH CHECK (public.has_permission('products.create') OR public.has_permission('products.update'));

DROP POLICY IF EXISTS prod_attr_vals_select ON public.product_attribute_values;
CREATE POLICY prod_attr_vals_select ON public.product_attribute_values
  FOR SELECT TO authenticated USING (public.has_permission('products.read'));

DROP POLICY IF EXISTS prod_attr_vals_manage ON public.product_attribute_values;
CREATE POLICY prod_attr_vals_manage ON public.product_attribute_values
  FOR ALL TO authenticated
  USING (public.has_permission('products.create') OR public.has_permission('products.update'))
  WITH CHECK (public.has_permission('products.create') OR public.has_permission('products.update'));

-- Suppliers & Procurement
DROP POLICY IF EXISTS suppliers_select ON public.suppliers;
CREATE POLICY suppliers_select ON public.suppliers
  FOR SELECT TO authenticated USING (public.has_permission('suppliers.manage') OR public.has_permission('products.read'));

DROP POLICY IF EXISTS suppliers_manage ON public.suppliers;
CREATE POLICY suppliers_manage ON public.suppliers
  FOR ALL TO authenticated USING (public.has_permission('suppliers.manage')) WITH CHECK (public.has_permission('suppliers.manage'));

DROP POLICY IF EXISTS supplier_contacts_manage ON public.supplier_contacts;
CREATE POLICY supplier_contacts_manage ON public.supplier_contacts
  FOR ALL TO authenticated USING (public.has_permission('suppliers.manage')) WITH CHECK (public.has_permission('suppliers.manage'));

DROP POLICY IF EXISTS supplier_products_manage ON public.supplier_products;
CREATE POLICY supplier_products_manage ON public.supplier_products
  FOR ALL TO authenticated USING (public.has_permission('suppliers.manage')) WITH CHECK (public.has_permission('suppliers.manage'));

DROP POLICY IF EXISTS purchase_orders_manage ON public.purchase_orders;
CREATE POLICY purchase_orders_manage ON public.purchase_orders
  FOR ALL TO authenticated USING (public.has_permission('suppliers.manage')) WITH CHECK (public.has_permission('suppliers.manage'));

DROP POLICY IF EXISTS po_items_manage ON public.purchase_order_items;
CREATE POLICY po_items_manage ON public.purchase_order_items
  FOR ALL TO authenticated USING (public.has_permission('suppliers.manage')) WITH CHECK (public.has_permission('suppliers.manage'));

-- Warehouses & Inventory
DROP POLICY IF EXISTS warehouses_select ON public.warehouses;
CREATE POLICY warehouses_select ON public.warehouses
  FOR SELECT TO authenticated USING (public.has_permission('inventory.read') OR public.has_permission('suppliers.manage'));

DROP POLICY IF EXISTS warehouses_manage ON public.warehouses;
CREATE POLICY warehouses_manage ON public.warehouses
  FOR ALL TO authenticated USING (public.has_permission('inventory.adjust')) WITH CHECK (public.has_permission('inventory.adjust'));

DROP POLICY IF EXISTS inventory_select ON public.inventory;
CREATE POLICY inventory_select ON public.inventory
  FOR SELECT TO authenticated USING (public.has_permission('inventory.read') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS inventory_manage ON public.inventory;
CREATE POLICY inventory_manage ON public.inventory
  FOR ALL TO authenticated USING (public.has_permission('inventory.adjust')) WITH CHECK (public.has_permission('inventory.adjust'));

DROP POLICY IF EXISTS stock_movements_select ON public.stock_movements;
CREATE POLICY stock_movements_select ON public.stock_movements
  FOR SELECT TO authenticated USING (public.has_permission('inventory.read'));

-- Customers (Restricted personal data)
DROP POLICY IF EXISTS customers_select ON public.customer_profiles;
CREATE POLICY customers_select ON public.customer_profiles
  FOR SELECT TO authenticated USING (public.has_permission('customers.read'));

DROP POLICY IF EXISTS customers_manage ON public.customer_profiles;
CREATE POLICY customers_manage ON public.customer_profiles
  FOR ALL TO authenticated USING (public.has_permission('customers.update')) WITH CHECK (public.has_permission('customers.update'));

DROP POLICY IF EXISTS customer_addresses_select ON public.customer_addresses;
CREATE POLICY customer_addresses_select ON public.customer_addresses
  FOR SELECT TO authenticated USING (public.has_permission('customers.read'));

DROP POLICY IF EXISTS customer_addresses_manage ON public.customer_addresses;
CREATE POLICY customer_addresses_manage ON public.customer_addresses
  FOR ALL TO authenticated USING (public.has_permission('customers.update')) WITH CHECK (public.has_permission('customers.update'));

-- Orders
DROP POLICY IF EXISTS orders_select ON public.orders;
CREATE POLICY orders_select ON public.orders
  FOR SELECT TO authenticated USING (public.has_permission('orders.read') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS orders_manage ON public.orders;
CREATE POLICY orders_manage ON public.orders
  FOR ALL TO authenticated
  USING (public.has_permission('orders.update') OR public.has_permission('orders.cancel'))
  WITH CHECK (public.has_permission('orders.update') OR public.has_permission('orders.cancel'));

DROP POLICY IF EXISTS order_items_select ON public.order_items;
CREATE POLICY order_items_select ON public.order_items
  FOR SELECT TO authenticated USING (public.has_permission('orders.read') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS order_items_manage ON public.order_items;
CREATE POLICY order_items_manage ON public.order_items
  FOR ALL TO authenticated USING (public.has_permission('orders.update')) WITH CHECK (public.has_permission('orders.update'));

DROP POLICY IF EXISTS order_history_select ON public.order_status_history;
CREATE POLICY order_history_select ON public.order_status_history
  FOR SELECT TO authenticated USING (public.has_permission('orders.read'));

DROP POLICY IF EXISTS order_history_insert ON public.order_status_history;
CREATE POLICY order_history_insert ON public.order_status_history
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('orders.update') OR public.has_permission('orders.cancel'));

-- Taxes & Invoices
DROP POLICY IF EXISTS tax_categories_select ON public.tax_categories;
CREATE POLICY tax_categories_select ON public.tax_categories
  FOR SELECT TO authenticated USING (public.has_permission('taxes.read') OR public.has_permission('products.read'));

DROP POLICY IF EXISTS tax_categories_manage ON public.tax_categories;
CREATE POLICY tax_categories_manage ON public.tax_categories
  FOR ALL TO authenticated USING (public.has_permission('taxes.manage')) WITH CHECK (public.has_permission('taxes.manage'));

DROP POLICY IF EXISTS tax_rates_select ON public.tax_rates;
CREATE POLICY tax_rates_select ON public.tax_rates
  FOR SELECT TO authenticated USING (public.has_permission('taxes.read'));

DROP POLICY IF EXISTS tax_rates_manage ON public.tax_rates;
CREATE POLICY tax_rates_manage ON public.tax_rates
  FOR ALL TO authenticated USING (public.has_permission('taxes.manage')) WITH CHECK (public.has_permission('taxes.manage'));

DROP POLICY IF EXISTS tax_configs_select ON public.tax_configurations;
CREATE POLICY tax_configs_select ON public.tax_configurations
  FOR SELECT TO authenticated USING (public.has_permission('taxes.read'));

DROP POLICY IF EXISTS tax_configs_manage ON public.tax_configurations;
CREATE POLICY tax_configs_manage ON public.tax_configurations
  FOR ALL TO authenticated USING (public.has_permission('taxes.manage')) WITH CHECK (public.has_permission('taxes.manage'));

DROP POLICY IF EXISTS invoices_select ON public.invoices;
CREATE POLICY invoices_select ON public.invoices
  FOR SELECT TO authenticated USING (public.has_permission('invoices.read'));

DROP POLICY IF EXISTS invoices_manage ON public.invoices;
CREATE POLICY invoices_manage ON public.invoices
  FOR ALL TO authenticated USING (public.has_permission('taxes.manage')) WITH CHECK (public.has_permission('taxes.manage'));

DROP POLICY IF EXISTS invoice_items_select ON public.invoice_items;
CREATE POLICY invoice_items_select ON public.invoice_items
  FOR SELECT TO authenticated USING (public.has_permission('invoices.read'));

DROP POLICY IF EXISTS invoice_breakdowns_select ON public.invoice_tax_breakdowns;
CREATE POLICY invoice_breakdowns_select ON public.invoice_tax_breakdowns
  FOR SELECT TO authenticated USING (public.has_permission('invoices.read'));

DROP POLICY IF EXISTS credit_notes_select ON public.credit_notes;
CREATE POLICY credit_notes_select ON public.credit_notes
  FOR SELECT TO authenticated USING (public.has_permission('invoices.read'));

-- Coupons & Promotions
DROP POLICY IF EXISTS coupons_select ON public.coupons;
CREATE POLICY coupons_select ON public.coupons
  FOR SELECT TO authenticated USING (public.has_permission('coupons.manage') OR public.has_permission('orders.read'));

DROP POLICY IF EXISTS coupons_manage ON public.coupons;
CREATE POLICY coupons_manage ON public.coupons
  FOR ALL TO authenticated USING (public.has_permission('coupons.manage')) WITH CHECK (public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_elig_manage ON public.coupon_eligibility;
CREATE POLICY coupon_elig_manage ON public.coupon_eligibility
  FOR ALL TO authenticated USING (public.has_permission('coupons.manage')) WITH CHECK (public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_redemptions_select ON public.coupon_redemptions;
CREATE POLICY coupon_redemptions_select ON public.coupon_redemptions
  FOR SELECT TO authenticated USING (public.has_permission('coupons.manage') OR public.has_permission('orders.read'));

DROP POLICY IF EXISTS promotions_select ON public.promotions;
CREATE POLICY promotions_select ON public.promotions
  FOR SELECT TO authenticated USING (public.has_permission('promotions.manage') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS promotions_manage ON public.promotions;
CREATE POLICY promotions_manage ON public.promotions
  FOR ALL TO authenticated USING (public.has_permission('promotions.manage')) WITH CHECK (public.has_permission('promotions.manage'));

DROP POLICY IF EXISTS promotion_products_manage ON public.promotion_products;
CREATE POLICY promotion_products_manage ON public.promotion_products
  FOR ALL TO authenticated USING (public.has_permission('promotions.manage')) WITH CHECK (public.has_permission('promotions.manage'));

-- Shipping
DROP POLICY IF EXISTS shipping_zones_select ON public.shipping_zones;
CREATE POLICY shipping_zones_select ON public.shipping_zones
  FOR SELECT TO authenticated USING (public.has_permission('shipping.manage') OR public.has_permission('orders.read'));

DROP POLICY IF EXISTS shipping_zones_manage ON public.shipping_zones;
CREATE POLICY shipping_zones_manage ON public.shipping_zones
  FOR ALL TO authenticated USING (public.has_permission('shipping.manage')) WITH CHECK (public.has_permission('shipping.manage'));

DROP POLICY IF EXISTS shipping_rules_manage ON public.shipping_rules;
CREATE POLICY shipping_rules_manage ON public.shipping_rules
  FOR ALL TO authenticated USING (public.has_permission('shipping.manage')) WITH CHECK (public.has_permission('shipping.manage'));

DROP POLICY IF EXISTS shipments_select ON public.shipments;
CREATE POLICY shipments_select ON public.shipments
  FOR SELECT TO authenticated USING (public.has_permission('shipping.manage') OR public.has_permission('orders.read'));

DROP POLICY IF EXISTS shipments_manage ON public.shipments;
CREATE POLICY shipments_manage ON public.shipments
  FOR ALL TO authenticated USING (public.has_permission('shipping.manage')) WITH CHECK (public.has_permission('shipping.manage'));

-- Banners & Settings
DROP POLICY IF EXISTS banners_select ON public.banners;
CREATE POLICY banners_select ON public.banners
  FOR SELECT TO authenticated USING (public.has_permission('banners.manage') OR public.has_permission('dashboard.read'));

DROP POLICY IF EXISTS banners_manage ON public.banners;
CREATE POLICY banners_manage ON public.banners
  FOR ALL TO authenticated USING (public.has_permission('banners.manage')) WITH CHECK (public.has_permission('banners.manage'));

DROP POLICY IF EXISTS website_settings_select ON public.website_settings;
CREATE POLICY website_settings_select ON public.website_settings
  FOR SELECT TO authenticated USING (public.has_permission('settings.read') OR public.is_active_admin());

DROP POLICY IF EXISTS website_settings_manage ON public.website_settings;
CREATE POLICY website_settings_manage ON public.website_settings
  FOR ALL TO authenticated USING (public.has_permission('settings.manage')) WITH CHECK (public.has_permission('settings.manage'));

DROP POLICY IF EXISTS app_settings_select ON public.app_settings;
CREATE POLICY app_settings_select ON public.app_settings
  FOR SELECT TO authenticated
  USING ((is_sensitive = FALSE AND public.has_permission('settings.read')) OR public.has_permission('settings.manage'));

DROP POLICY IF EXISTS app_settings_manage ON public.app_settings;
CREATE POLICY app_settings_manage ON public.app_settings
  FOR ALL TO authenticated USING (public.has_permission('settings.manage')) WITH CHECK (public.has_permission('settings.manage'));

-- Notifications, Templates, Activity Logs, Sequences, Schema Info
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (public.is_active_admin() AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid()));

DROP POLICY IF EXISTS notifications_update ON public.notifications;
CREATE POLICY notifications_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (public.is_active_admin() AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid()))
  WITH CHECK (public.is_active_admin() AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid()));

DROP POLICY IF EXISTS notifications_insert ON public.notifications;
CREATE POLICY notifications_insert ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('notifications.manage'));

DROP POLICY IF EXISTS notif_templates_manage ON public.notification_templates;
CREATE POLICY notif_templates_manage ON public.notification_templates
  FOR ALL TO authenticated USING (public.has_permission('notifications.manage')) WITH CHECK (public.has_permission('notifications.manage'));

DROP POLICY IF EXISTS activity_logs_select ON public.admin_activity_logs;
CREATE POLICY activity_logs_select ON public.admin_activity_logs
  FOR SELECT TO authenticated USING (public.has_permission('activity_logs.read'));

DROP POLICY IF EXISTS sequences_select ON public.number_sequences;
CREATE POLICY sequences_select ON public.number_sequences
  FOR SELECT TO authenticated USING (public.is_active_admin());

DROP POLICY IF EXISTS schema_info_select ON public.schema_migrations_info;
CREATE POLICY schema_info_select ON public.schema_migrations_info
  FOR SELECT TO authenticated USING (public.is_active_admin());


-- ============================================================================
-- SECTION 25: SUPABASE STORAGE BUCKET CREATION / CONFIGURATION
-- ============================================================================
-- Creates a PRIVATE bucket 'zovi-assets' with 5MB max file size and image-only MIME types.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'zovi-assets',
  'zovi-assets',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];


-- ============================================================================
-- SECTION 26: STORAGE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS zovi_assets_admin_read ON storage.objects;
CREATE POLICY zovi_assets_admin_read ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'zovi-assets' AND public.is_active_admin());

DROP POLICY IF EXISTS zovi_assets_admin_insert ON storage.objects;
CREATE POLICY zovi_assets_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'zovi-assets'
    AND (
      public.has_permission('products.create')
      OR public.has_permission('products.update')
      OR public.has_permission('brands.manage')
      OR public.has_permission('categories.manage')
      OR public.has_permission('banners.manage')
      OR public.has_permission('settings.manage')
    )
  );

DROP POLICY IF EXISTS zovi_assets_admin_update ON storage.objects;
CREATE POLICY zovi_assets_admin_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'zovi-assets'
    AND (
      public.has_permission('products.update')
      OR public.has_permission('brands.manage')
      OR public.has_permission('categories.manage')
      OR public.has_permission('banners.manage')
      OR public.has_permission('settings.manage')
    )
  );

DROP POLICY IF EXISTS zovi_assets_admin_delete ON storage.objects;
CREATE POLICY zovi_assets_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'zovi-assets'
    AND (
      public.has_permission('products.update')
      OR public.has_permission('products.archive')
      OR public.has_permission('brands.manage')
      OR public.has_permission('categories.manage')
      OR public.has_permission('banners.manage')
    )
  );


-- ============================================================================
-- SECTION 27: ESSENTIAL NON-PRIVILEGED SEED RECORDS
-- ============================================================================
-- 27.1 Roles
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('SUPER_ADMIN', 'Super Admin', 'Full system authority including roles, staff, tax, and sensitive settings.', TRUE),
  ('MANAGER', 'Manager', 'Operational oversight across catalogue, inventory, orders, promotions, and reports.', TRUE),
  ('PRODUCT_MANAGER', 'Product Manager', 'Catalogue, brands, categories, variants, inventory, suppliers, and banners.', TRUE),
  ('ORDER_MANAGER', 'Order Manager', 'Order processing, fulfilment, cancellations, shipping, and invoice reads.', TRUE),
  ('SUPPORT', 'Support', 'Customer assistance, order lookup, customer profile updates, and notifications.', TRUE)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

-- 27.2 Granular Permissions
INSERT INTO public.permissions (code, module, description) VALUES
  ('dashboard.read', 'dashboard', 'View admin dashboard metrics and analytics'),
  ('products.read', 'products', 'View products, variants, and images'),
  ('products.create', 'products', 'Create new products and upload assets'),
  ('products.update', 'products', 'Edit product details, variants, pricing, and images'),
  ('products.archive', 'products', 'Archive or delete draft products'),
  ('brands.manage', 'brands', 'Create, edit, and manage brands'),
  ('categories.manage', 'categories', 'Manage category hierarchy and attribute definitions'),
  ('inventory.read', 'inventory', 'View warehouse stock levels and movement history'),
  ('inventory.adjust', 'inventory', 'Adjust stock quantities and manage warehouses'),
  ('suppliers.manage', 'suppliers', 'Manage suppliers, supplier contacts, and purchase orders'),
  ('customers.read', 'customers', 'View customer directory and order history'),
  ('customers.update', 'customers', 'Update customer status and support notes'),
  ('orders.read', 'orders', 'View orders, items, and status timelines'),
  ('orders.update', 'orders', 'Update order, payment, and fulfilment statuses'),
  ('orders.cancel', 'orders', 'Cancel orders with documented reason'),
  ('coupons.manage', 'coupons', 'Create and manage discount coupons'),
  ('promotions.manage', 'promotions', 'Create and manage flash sales and campaigns'),
  ('taxes.read', 'taxes', 'View GST categories, tax rates, and tax configuration'),
  ('taxes.manage', 'taxes', 'Configure GST categories, rates, and tax rules'),
  ('invoices.read', 'invoices', 'View invoices and credit note records'),
  ('shipping.manage', 'shipping', 'Configure shipping zones, rules, and shipments'),
  ('banners.manage', 'banners', 'Manage homepage banners and promotional content'),
  ('settings.read', 'settings', 'View website and operational settings'),
  ('settings.manage', 'settings', 'Modify website and sensitive app settings'),
  ('staff.read', 'staff', 'View admin/staff accounts and assigned roles'),
  ('staff.manage', 'staff', 'Activate/deactivate staff accounts and assign non-super roles'),
  ('roles.manage', 'staff', 'Manage role permission mappings and privileged roles'),
  ('activity_logs.read', 'activity_logs', 'View immutable administrative activity audit logs'),
  ('notifications.manage', 'notifications', 'Manage admin notifications and templates')
ON CONFLICT (code) DO UPDATE SET module = EXCLUDED.module, description = EXCLUDED.description;

-- 27.3 Role-Permission Mappings (SUPER_ADMIN bypasses via has_permission(), also mapped here for clarity)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r CROSS JOIN public.permissions p WHERE r.code = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'dashboard.read', 'products.read', 'products.create', 'products.update', 'products.archive',
  'brands.manage', 'categories.manage', 'inventory.read', 'inventory.adjust',
  'suppliers.manage', 'customers.read', 'customers.update',
  'orders.read', 'orders.update', 'orders.cancel',
  'coupons.manage', 'promotions.manage', 'taxes.read', 'invoices.read',
  'shipping.manage', 'banners.manage', 'settings.read', 'staff.read',
  'activity_logs.read', 'notifications.manage'
) WHERE r.code = 'MANAGER'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'dashboard.read', 'products.read', 'products.create', 'products.update', 'products.archive',
  'brands.manage', 'categories.manage', 'inventory.read', 'inventory.adjust',
  'suppliers.manage', 'banners.manage'
) WHERE r.code = 'PRODUCT_MANAGER'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'dashboard.read', 'orders.read', 'orders.update', 'orders.cancel',
  'inventory.read', 'customers.read', 'shipping.manage', 'invoices.read'
) WHERE r.code = 'ORDER_MANAGER'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'dashboard.read', 'orders.read', 'customers.read', 'customers.update',
  'invoices.read', 'notifications.manage'
) WHERE r.code = 'SUPPORT'
ON CONFLICT DO NOTHING;

-- 27.4 Confirmed Initial Category Hierarchy (from PROJECT_OVERVIEW.md Section 5.2)
INSERT INTO public.categories (name, slug, description, sort_order, is_active) VALUES
  ('Fashion', 'fashion', 'Women''s, men''s, and kids'' clothing', 1, TRUE),
  ('Electronics', 'electronics', 'Mobiles, headphones, and electronic accessories', 2, TRUE),
  ('Beauty', 'beauty', 'Skincare, makeup, and personal care', 3, TRUE),
  ('Home & Living', 'home-and-living', 'Home décor, kitchen, and furniture', 4, TRUE),
  ('Accessories', 'accessories', 'Bags, watches, and jewellery', 5, TRUE),
  ('Footwear', 'footwear', 'Shoes, sandals, and slippers', 6, TRUE),
  ('Lifestyle', 'lifestyle', 'Fitness, stationery, and travel products', 7, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- Subcategories
INSERT INTO public.categories (parent_id, name, slug, sort_order, is_active)
SELECT c.id, sub.name, sub.slug, sub.ord, TRUE
FROM public.categories c
JOIN (VALUES
  ('fashion', 'Women''s Wear', 'womens-wear', 1),
  ('fashion', 'Men''s Wear', 'mens-wear', 2),
  ('fashion', 'Kids'' Wear', 'kids-wear', 3),
  ('electronics', 'Mobiles', 'mobiles', 1),
  ('electronics', 'Headphones', 'headphones', 2),
  ('electronics', 'Tech Accessories', 'tech-accessories', 3),
  ('beauty', 'Skincare', 'skincare', 1),
  ('beauty', 'Makeup', 'makeup', 2),
  ('beauty', 'Personal Care', 'personal-care', 3),
  ('home-and-living', 'Home Décor', 'home-decor', 1),
  ('home-and-living', 'Kitchen', 'kitchen', 2),
  ('home-and-living', 'Furniture', 'furniture', 3),
  ('accessories', 'Bags', 'bags', 1),
  ('accessories', 'Watches', 'watches', 2),
  ('accessories', 'Jewellery', 'jewellery', 3),
  ('footwear', 'Shoes', 'shoes', 1),
  ('footwear', 'Sandals', 'sandals', 2),
  ('footwear', 'Slippers', 'slippers', 3),
  ('lifestyle', 'Fitness', 'fitness', 1),
  ('lifestyle', 'Stationery', 'stationery', 2),
  ('lifestyle', 'Travel Products', 'travel-products', 3)
) AS sub(parent_slug, name, slug, ord) ON c.slug = sub.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- 27.5 Default Placeholder Warehouse (No invented address)
INSERT INTO public.warehouses (code, name, country, is_default, is_active)
VALUES ('WH-MAIN', 'Primary Fulfilment Warehouse (Unconfigured)', 'India', TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 27.6 Initial Website Settings Placeholder (One singleton row)
INSERT INTO public.website_settings (store_name, tagline, currency_code, currency_symbol, country_code, default_seo_title)
SELECT 'Zovi', 'Shop Happy, Live Happy.', 'INR', '₹', 'IN', 'Zovi — Shop Happy, Live Happy.'
WHERE NOT EXISTS (SELECT 1 FROM public.website_settings);

-- 27.7 Unconfigured Tax Category & Configuration Placeholders (No invented GST rates!)
INSERT INTO public.tax_categories (name, code, description, is_active) VALUES
  ('Unassigned / Pending Tax Review', 'UNCONFIGURED', 'Placeholder category until GST rates and HSN rules are verified by a tax advisor.', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.tax_configurations (config_name, place_of_supply_mode, prices_include_tax, is_active, notes)
VALUES (
  'Default India GST Configuration (Unverified)',
  'configurable',
  TRUE,
  FALSE,
  'Pending legal entity details, GSTIN, and qualified Indian GST professional sign-off.'
)
ON CONFLICT (config_name) DO NOTHING;

-- 27.8 Number Sequences
INSERT INTO public.number_sequences (seq_key, prefix, last_value, padding) VALUES
  ('order', 'ZOV-ORD-', 1000, 6),
  ('purchase_order', 'ZOV-PO-', 1000, 6),
  ('invoice', 'ZOV-INV-', 1000, 6),
  ('credit_note', 'ZOV-CN-', 1000, 6),
  ('customer', 'ZOV-CUS-', 1000, 6),
  ('supplier', 'ZOV-SUP-', 100, 5)
ON CONFLICT (seq_key) DO NOTHING;


-- ============================================================================
-- SECTION 28: SCHEMA VERSION RECORD
-- ============================================================================
INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261203_01_phase1_init', 'Zovi Phase 1 Admin Panel & Core Commerce Database Setup')
ON CONFLICT (version) DO UPDATE
SET description = EXCLUDED.description, applied_at = NOW();


-- ============================================================================
-- SECTION 29: VERIFICATION QUERIES (RUN AFTER EXECUTION)
-- ============================================================================
-- Run these queries in Supabase SQL Editor after executing this script:
--
-- 1. Verify schema version:
--    SELECT * FROM public.schema_migrations_info;
--
-- 2. Verify all tables exist & have RLS enabled:
--    SELECT tablename, rowsecurity
--    FROM pg_tables
--    WHERE schemaname = 'public'
--    ORDER BY tablename;
--
-- 3. Verify roles (expect 5) and permissions (expect 29):
--    SELECT code, name FROM public.roles ORDER BY code;
--    SELECT count(*) AS permission_count FROM public.permissions;
--
-- 4. Verify seeded categories (expect 7 parents + 21 subcategories = 28):
--    SELECT count(*) AS total_categories,
--           count(*) FILTER (WHERE parent_id IS NULL) AS parent_categories,
--           count(*) FILTER (WHERE parent_id IS NOT NULL) AS subcategories
--    FROM public.categories;
--
-- 5. Verify storage bucket:
--    SELECT id, name, public, file_size_limit, allowed_mime_types
--    FROM storage.buckets WHERE id = 'zovi-assets';
--
-- 6. Verify your bootstrapped SUPER_ADMIN user (after running Step 5 from Header):
--    SELECT p.email, p.is_admin, p.status, r.code AS role_code
--    FROM public.profiles p
--    JOIN public.user_roles ur ON ur.user_id = p.id
--    JOIN public.roles r ON r.id = ur.role_id;
-- ============================================================================
