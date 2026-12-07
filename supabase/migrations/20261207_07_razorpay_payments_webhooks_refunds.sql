-- ============================================================================
-- ZOVII — Step 8 Migration 07: Razorpay Payments, Webhooks, Refunds & RBAC
-- Version: 20261207_07_razorpay_payments_webhooks_refunds
-- ============================================================================
-- PREREQUISITE: Execute 20261207_06_gst_hsn_and_invoice_snapshots.sql FIRST.
-- INSTRUCTIONS: Review carefully and execute manually in Supabase SQL Editor.
-- ============================================================================

-- 1. Payment Attempts Table
CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_number TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  environment TEXT NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  razorpay_order_id TEXT,
  receipt TEXT NOT NULL UNIQUE,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'attempted', 'authorized', 'captured', 'failed', 'expired', 'cancelled')),
  idempotency_key TEXT,
  expires_at TIMESTAMPTZ,
  gateway_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_attempts_rzp_order
  ON public.payment_attempts(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_attempts_order ON public.payment_attempts(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_cust ON public.payment_attempts(customer_id, created_at DESC);

-- 2. Immutable Payment Transactions Ledger
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_attempt_id UUID REFERENCES public.payment_attempts(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  environment TEXT NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  method TEXT,
  method_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'authorized'
    CHECK (status IN ('pending', 'authorized', 'captured', 'failed', 'partially_refunded', 'refunded')),
  gateway_status TEXT,
  error_code TEXT,
  error_description TEXT,
  captured_at TIMESTAMPTZ,
  verified_via TEXT NOT NULL DEFAULT 'callback'
    CHECK (verified_via IN ('callback', 'webhook', 'reconciliation', 'cod_manual')),
  raw_gateway_ref JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_tx_provider_payment
  ON public.payment_transactions(provider, environment, razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON public.payment_transactions(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_cust ON public.payment_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_status ON public.payment_transactions(status, created_at DESC);

-- 3. Payment Refunds Table
CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_transaction_id UUID NOT NULL REFERENCES public.payment_transactions(id) ON DELETE RESTRICT,
  credit_note_id UUID REFERENCES public.credit_notes(id) ON DELETE SET NULL,
  refund_number TEXT NOT NULL UNIQUE,
  razorpay_refund_id TEXT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'initiated'
    CHECK (status IN ('initiated', 'pending', 'processed', 'failed')),
  speed_requested TEXT NOT NULL DEFAULT 'normal',
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_refunds_rzp_id
  ON public.payment_refunds(razorpay_refund_id) WHERE razorpay_refund_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_refunds_order ON public.payment_refunds(order_id, created_at DESC);

-- 4. Webhook Events Deduplication & Audit Table (Admin / Service-Role Only)
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'razorpay',
  environment TEXT NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  processing_status TEXT NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'ignored', 'failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  CONSTRAINT uq_webhook_provider_env_event UNIQUE (provider, environment, event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_received ON public.payment_webhook_events(received_at DESC);

-- 5. Transactional Email Delivery Log Table
CREATE TABLE IF NOT EXISTS public.email_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_code TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  provider TEXT NOT NULL DEFAULT 'unconfigured',
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped_unconfigured')),
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Updated-At Triggers & Sequences
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['payment_attempts', 'payment_transactions', 'payment_refunds'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);
  END LOOP;
END $$;

INSERT INTO public.number_sequences (seq_key, prefix, last_value, padding) VALUES
  ('payment_attempt', 'ZOV-PAY-', 1000, 6),
  ('refund', 'ZOV-RFD-', 1000, 6)
ON CONFLICT (seq_key) DO NOTHING;

-- 7. Seed Granular Payment Permissions & Role Mappings
INSERT INTO public.permissions (code, module, description) VALUES
  ('payments.read', 'payments', 'View payment attempts, gateway transactions, webhook logs, and refunds'),
  ('payments.refund', 'payments', 'Initiate full or partial payment refunds'),
  ('payments.manage', 'payments', 'Reconcile gateway payments and manage Razorpay integration settings')
ON CONFLICT (code) DO UPDATE SET module = EXCLUDED.module, description = EXCLUDED.description;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN ('payments.read', 'payments.refund', 'payments.manage')
WHERE r.code = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN ('payments.read', 'payments.refund')
WHERE r.code = 'MANAGER'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN ('payments.read')
WHERE r.code IN ('ORDER_MANAGER', 'SUPPORT')
ON CONFLICT DO NOTHING;

-- 8. Strict Row Level Security (RLS)
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_attempts_own_select ON public.payment_attempts;
CREATE POLICY payment_attempts_own_select ON public.payment_attempts
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = payment_attempts.customer_id AND cp.auth_user_id = auth.uid())
    OR public.has_permission('payments.read')
  );

DROP POLICY IF EXISTS payment_tx_own_or_admin_select ON public.payment_transactions;
CREATE POLICY payment_tx_own_or_admin_select ON public.payment_transactions
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = payment_transactions.customer_id AND cp.auth_user_id = auth.uid())
    OR public.has_permission('payments.read')
  );

DROP POLICY IF EXISTS payment_refunds_own_or_admin_select ON public.payment_refunds;
CREATE POLICY payment_refunds_own_or_admin_select ON public.payment_refunds
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = payment_refunds.order_id AND cp.auth_user_id = auth.uid()
    )
    OR public.has_permission('payments.read')
  );

DROP POLICY IF EXISTS webhook_events_admin_select ON public.payment_webhook_events;
CREATE POLICY webhook_events_admin_select ON public.payment_webhook_events
  FOR SELECT TO authenticated
  USING (public.has_permission('payments.read') OR public.has_permission('settings.manage'));

DROP POLICY IF EXISTS email_logs_admin_select ON public.email_delivery_logs;
CREATE POLICY email_logs_admin_select ON public.email_delivery_logs
  FOR SELECT TO authenticated
  USING (public.has_permission('notifications.manage') OR public.has_permission('orders.read'));

-- 9. Create Pending Online Order + Attempt Atomically (for Edge Function)
CREATE OR REPLACE FUNCTION public.create_pending_online_order(
  p_user_id UUID,
  p_shipping_address_id UUID,
  p_billing_address_id UUID DEFAULT NULL,
  p_delivery_method TEXT DEFAULT 'standard',
  p_coupon_code TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_environment TEXT DEFAULT 'test',
  p_existing_order_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cust public.customer_profiles;
  v_order public.orders;
  v_ship_addr public.customer_addresses;
  v_bill_addr public.customer_addresses;
  v_summary JSONB;
  v_cart_id UUID;
  v_item JSONB;
  v_inv public.inventory;
  v_coupon public.coupons;
  v_prod_brand TEXT;
  v_order_id UUID;
  v_order_number TEXT;
  v_attempt_id UUID;
  v_attempt_number TEXT;
  v_amount_paise BIGINT;
  v_receipt TEXT;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated user ID required';
  END IF;

  SELECT * INTO v_cust FROM public.customer_profiles WHERE auth_user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found';
  END IF;

  -- Retry flow for an already-created eligible unpaid order
  IF p_existing_order_id IS NOT NULL THEN
    SELECT * INTO v_order
    FROM public.orders
    WHERE id = p_existing_order_id AND customer_id = v_cust.id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Order not found or unauthorized';
    END IF;
    IF v_order.order_status IN ('cancelled', 'delivered', 'returned') OR v_order.payment_status IN ('paid', 'authorized', 'partially_refunded', 'refunded') THEN
      RAISE EXCEPTION 'Order % is no longer eligible for online payment retry', v_order.order_number;
    END IF;

    v_order_id := v_order.id;
    v_order_number := v_order.order_number;
    v_amount_paise := ROUND(v_order.grand_total * 100)::BIGINT;
  ELSE
    -- Reuse existing pending order on identical idempotency key
    IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
      SELECT * INTO v_order
      FROM public.orders
      WHERE customer_id = v_cust.id AND idempotency_key = trim(p_idempotency_key)
      FOR UPDATE;
      IF FOUND THEN
        IF v_order.payment_status IN ('paid', 'authorized') THEN
          RAISE EXCEPTION 'Order % has already been paid', v_order.order_number;
        END IF;
        v_order_id := v_order.id;
        v_order_number := v_order.order_number;
        v_amount_paise := ROUND(v_order.grand_total * 100)::BIGINT;
      END IF;
    END IF;
  END IF;

  -- Create brand-new unpaid order when not retrying/reusing
  IF v_order_id IS NULL THEN
    SELECT * INTO v_ship_addr FROM public.customer_addresses WHERE id = p_shipping_address_id AND customer_id = v_cust.id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid or unauthorized shipping address';
    END IF;

    IF p_billing_address_id IS NOT NULL THEN
      SELECT * INTO v_bill_addr FROM public.customer_addresses WHERE id = p_billing_address_id AND customer_id = v_cust.id;
    END IF;
    IF v_bill_addr.id IS NULL THEN v_bill_addr := v_ship_addr; END IF;

    -- Pass verified p_user_id explicitly when executed via service_role Edge Function
    SELECT id INTO v_cart_id FROM public.carts WHERE user_id = p_user_id;
    v_summary := public.validate_checkout_summary(p_shipping_address_id, p_delivery_method, p_coupon_code, p_user_id);

    IF jsonb_array_length(v_summary->'items') = 0 THEN RAISE EXCEPTION 'Your cart is empty'; END IF;
    IF (v_summary->>'has_stock_issue')::BOOLEAN THEN RAISE EXCEPTION 'One or more cart items exceed available stock'; END IF;
    IF NOT (v_summary->>'serviceable')::BOOLEAN THEN RAISE EXCEPTION '%', v_summary->>'shipping_note'; END IF;

    v_order_number := public.next_sequence_number('order');
    v_amount_paise := (v_summary->>'grand_total_paise')::BIGINT;

    INSERT INTO public.orders (
      order_number, customer_id,
      customer_name_snapshot, customer_email_snapshot, customer_phone_snapshot,
      shipping_address_snapshot, billing_address_snapshot,
      order_status, payment_status, fulfilment_status,
      payment_method_label, payment_provider, payment_mode, currency,
      subtotal, discount_total, tax_total, shipping_total, shipping_tax_total, grand_total,
      place_of_supply_state, coupon_code_snapshot, idempotency_key,
      stock_reservation_expires_at
    ) VALUES (
      v_order_number, v_cust.id,
      v_cust.full_name, v_cust.email, COALESCE(v_ship_addr.phone, v_cust.phone),
      to_jsonb(v_ship_addr), to_jsonb(v_bill_addr),
      'pending', 'pending', 'unfulfilled',
      'Online (Razorpay)', 'razorpay', p_environment, 'INR',
      (v_summary->>'subtotal')::NUMERIC,
      (v_summary->>'discount_total')::NUMERIC,
      (v_summary->>'tax_total')::NUMERIC,
      (v_summary->>'shipping_total')::NUMERIC,
      (v_summary->>'shipping_tax_total')::NUMERIC,
      (v_summary->>'grand_total')::NUMERIC,
      v_summary->>'place_of_supply_state',
      v_summary->>'coupon_code',
      NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
      NOW() + INTERVAL '20 minutes'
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
      SET reserved_qty = reserved_qty + (v_item->>'quantity')::INTEGER, updated_at = NOW()
      WHERE id = v_inv.id;

      INSERT INTO public.stock_movements (
        inventory_id, warehouse_id, variant_id, movement_type,
        quantity_change, previous_on_hand, new_on_hand,
        previous_reserved, new_reserved, reason, reference_type, reference_id
      ) VALUES (
        v_inv.id, v_inv.warehouse_id, (v_item->>'variant_id')::UUID, 'reservation',
        (v_item->>'quantity')::INTEGER, v_inv.on_hand_qty, v_inv.on_hand_qty,
        v_inv.reserved_qty, v_inv.reserved_qty + (v_item->>'quantity')::INTEGER,
        format('Pending online order %s', v_order_number), 'order', v_order_id
      );

      SELECT b.name INTO v_prod_brand FROM public.products p LEFT JOIN public.brands b ON b.id = p.brand_id WHERE p.id = (v_item->>'product_id')::UUID;

      INSERT INTO public.order_items (
        order_id, product_id, variant_id,
        sku_snapshot, product_name_snapshot, variant_title_snapshot, brand_name_snapshot,
        hsn_code_snapshot, quantity, unit_price_snapshot, discount_amount,
        taxable_value, tax_rate_snapshot, tax_amount, cgst_amount, sgst_amount, igst_amount,
        price_includes_tax, line_total
      ) VALUES (
        v_order_id, (v_item->>'product_id')::UUID, (v_item->>'variant_id')::UUID,
        v_item->>'sku', v_item->>'title', v_item->>'variant_title', v_prod_brand,
        NULLIF(v_item->>'hsn_code', ''), (v_item->>'quantity')::INTEGER, (v_item->>'unit_price')::NUMERIC,
        (v_item->>'discount_amount')::NUMERIC, (v_item->>'taxable_value')::NUMERIC,
        (v_item->>'tax_rate_percent')::NUMERIC, (v_item->>'tax_amount')::NUMERIC,
        (v_item->>'cgst_amount')::NUMERIC, (v_item->>'sgst_amount')::NUMERIC, (v_item->>'igst_amount')::NUMERIC,
        (v_item->>'price_includes_tax')::BOOLEAN, (v_item->>'line_total')::NUMERIC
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
    VALUES (v_order_id, 'order', NULL, 'pending', 'Pending Razorpay checkout initiated');
  END IF;

  v_attempt_number := public.next_sequence_number('payment_attempt');
  v_receipt := left(v_order_number || '-' || v_attempt_number, 40);

  INSERT INTO public.payment_attempts (
    attempt_number, order_id, customer_id, provider, environment,
    receipt, amount_paise, currency, status, idempotency_key, expires_at
  ) VALUES (
    v_attempt_number, v_order_id, v_cust.id, 'razorpay', p_environment,
    v_receipt, v_amount_paise, 'INR', 'created',
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    NOW() + INTERVAL '20 minutes'
  )
  RETURNING id INTO v_attempt_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'attempt_id', v_attempt_id,
    'attempt_number', v_attempt_number,
    'receipt', v_receipt,
    'amount_paise', v_amount_paise,
    'currency', 'INR',
    'customer_id', v_cust.id,
    'customer_name', v_cust.full_name,
    'customer_email', v_cust.email,
    'customer_phone', COALESCE(v_ship_addr.phone, v_order.customer_phone_snapshot, v_cust.phone, '')
  );
END;
$$;

-- 10. Atomic Online Payment Confirmation RPC (Strict Monotonic State & Inventory Deduction)
CREATE OR REPLACE FUNCTION public.confirm_online_payment(
  p_order_id UUID,
  p_attempt_id UUID,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_method TEXT,
  p_method_details JSONB,
  p_amount_paise BIGINT,
  p_currency TEXT,
  p_verified_via TEXT,
  p_environment TEXT,
  p_raw_ref JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_attempt public.payment_attempts;
  v_tx_id UUID;
  v_tax_cfg public.tax_configurations;
  v_item public.order_items;
  v_mov public.stock_movements;
  v_inv public.inventory;
  v_cust_uid UUID;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  IF p_attempt_id IS NOT NULL THEN
    SELECT * INTO v_attempt FROM public.payment_attempts WHERE id = p_attempt_id AND order_id = p_order_id FOR UPDATE;
  ELSE
    SELECT * INTO v_attempt FROM public.payment_attempts WHERE razorpay_order_id = p_razorpay_order_id AND order_id = p_order_id LIMIT 1 FOR UPDATE;
  END IF;

  -- Authoritative amount check in integer paise
  IF ROUND(v_order.grand_total * 100)::BIGINT <> p_amount_paise OR upper(COALESCE(p_currency, '')) <> upper(v_order.currency) THEN
    RAISE EXCEPTION 'Amount/currency mismatch for order %: expected % % got % %',
      v_order.order_number, ROUND(v_order.grand_total * 100)::BIGINT, v_order.currency, p_amount_paise, p_currency;
  END IF;

  -- Idempotent / monotonic check: already paid
  IF v_order.payment_status IN ('paid', 'partially_refunded', 'refunded') THEN
    SELECT id INTO v_tx_id FROM public.payment_transactions WHERE razorpay_payment_id = p_razorpay_payment_id LIMIT 1;
    RETURN jsonb_build_object('order_id', v_order.id, 'order_number', v_order.order_number, 'payment_transaction_id', v_tx_id, 'already_paid', TRUE);
  END IF;

  IF v_order.order_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot mark cancelled order % as paid automatically; requires manual review/refund.', v_order.order_number;
  END IF;

  IF v_attempt.id IS NOT NULL THEN
    UPDATE public.payment_attempts SET status = 'captured', updated_at = NOW() WHERE id = v_attempt.id;
  END IF;

  INSERT INTO public.payment_transactions (
    order_id, payment_attempt_id, customer_id, provider, environment,
    razorpay_order_id, razorpay_payment_id, method, method_details,
    amount_paise, currency, status, gateway_status, captured_at, verified_via, raw_gateway_ref
  ) VALUES (
    v_order.id, v_attempt.id, v_order.customer_id, 'razorpay', p_environment,
    p_razorpay_order_id, p_razorpay_payment_id, p_method, COALESCE(p_method_details, '{}'::jsonb),
    p_amount_paise, upper(p_currency), 'captured', 'captured', NOW(), p_verified_via, COALESCE(p_raw_ref, '{}'::jsonb)
  )
  ON CONFLICT (provider, environment, razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL
  DO UPDATE SET status = 'captured', gateway_status = 'captured', captured_at = COALESCE(payment_transactions.captured_at, NOW()), updated_at = NOW()
  RETURNING id INTO v_tx_id;

  UPDATE public.orders
  SET payment_status = 'paid',
      order_status = CASE WHEN order_status = 'pending' THEN 'confirmed' ELSE order_status END,
      payment_method_label = COALESCE(NULLIF(upper(p_method), ''), 'Online (Razorpay)'),
      payment_provider = 'razorpay',
      payment_mode = p_environment,
      paid_at = COALESCE(paid_at, NOW()),
      stock_reservation_expires_at = NULL,
      updated_at = NOW()
  WHERE id = v_order.id;

  -- Convert reserved stock to actual deduction once on confirmation
  FOR v_mov IN
    SELECT * FROM public.stock_movements
    WHERE reference_type = 'order' AND reference_id = v_order.id AND movement_type = 'reservation'
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.stock_movements
      WHERE reference_type = 'order' AND reference_id = v_order.id AND variant_id = v_mov.variant_id AND movement_type = 'deduction'
    ) THEN
      SELECT * INTO v_inv FROM public.inventory WHERE id = v_mov.inventory_id FOR UPDATE;
      IF FOUND THEN
        UPDATE public.inventory
        SET on_hand_qty = GREATEST(0, on_hand_qty - v_mov.quantity_change),
            reserved_qty = GREATEST(0, reserved_qty - v_mov.quantity_change),
            updated_at = NOW()
        WHERE id = v_inv.id;

        INSERT INTO public.stock_movements (
          inventory_id, warehouse_id, variant_id, movement_type,
          quantity_change, previous_on_hand, new_on_hand,
          previous_reserved, new_reserved, reason, reference_type, reference_id
        ) VALUES (
          v_inv.id, v_inv.warehouse_id, v_inv.variant_id, 'deduction',
          -v_mov.quantity_change, v_inv.on_hand_qty, GREATEST(0, v_inv.on_hand_qty - v_mov.quantity_change),
          v_inv.reserved_qty, GREATEST(0, v_inv.reserved_qty - v_mov.quantity_change),
          format('Payment captured for %s (%s)', v_order.order_number, p_razorpay_payment_id), 'order', v_order.id
        );
      END IF;
    END IF;
  END LOOP;

  INSERT INTO public.order_status_history (order_id, status_category, previous_status, new_status, note)
  VALUES
    (v_order.id, 'payment', v_order.payment_status::TEXT, 'paid', format('Razorpay payment %s captured via %s', p_razorpay_payment_id, p_verified_via)),
    (v_order.id, 'order', v_order.order_status::TEXT, CASE WHEN v_order.order_status = 'pending' THEN 'confirmed' ELSE v_order.order_status::TEXT END, 'Order confirmed on verified payment capture');

  -- Clear customer cart after confirmed capture
  SELECT auth_user_id INTO v_cust_uid FROM public.customer_profiles WHERE id = v_order.customer_id;
  IF v_cust_uid IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = v_cust_uid);
  END IF;

  -- Issue invoice automatically only if configured policy = 'on_payment_capture'
  SELECT * INTO v_tax_cfg FROM public.tax_configurations WHERE is_active = TRUE LIMIT 1;
  IF v_tax_cfg.id IS NOT NULL AND v_tax_cfg.invoice_issuance_policy = 'on_payment_capture' THEN
    PERFORM public.issue_order_invoice(v_order.id, NULL);
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_transaction_id', v_tx_id,
    'already_paid', FALSE
  );
END;
$$;

-- 11. Authorized & Failed State Updates (Non-downgrading)
CREATE OR REPLACE FUNCTION public.record_non_captured_payment_state(
  p_order_id UUID,
  p_attempt_id UUID,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_new_status TEXT,
  p_method TEXT,
  p_error_code TEXT,
  p_error_description TEXT,
  p_verified_via TEXT,
  p_environment TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  -- Strict out-of-order guard: never downgrade an already paid/refunded order
  IF v_order.payment_status IN ('paid', 'partially_refunded', 'refunded') THEN
    RETURN jsonb_build_object('ignored', TRUE, 'reason', 'Order already paid');
  END IF;

  IF p_attempt_id IS NOT NULL THEN
    UPDATE public.payment_attempts
    SET status = CASE WHEN p_new_status = 'authorized' THEN 'authorized' ELSE 'failed' END,
        updated_at = NOW()
    WHERE id = p_attempt_id AND status NOT IN ('captured');
  END IF;

  IF p_razorpay_payment_id IS NOT NULL THEN
    INSERT INTO public.payment_transactions (
      order_id, payment_attempt_id, customer_id, provider, environment,
      razorpay_order_id, razorpay_payment_id, method, amount_paise, currency,
      status, gateway_status, error_code, error_description, verified_via
    ) VALUES (
      v_order.id, p_attempt_id, v_order.customer_id, 'razorpay', p_environment,
      p_razorpay_order_id, p_razorpay_payment_id, p_method,
      ROUND(v_order.grand_total * 100)::BIGINT, v_order.currency,
      CASE WHEN p_new_status = 'authorized' THEN 'authorized' ELSE 'failed' END,
      p_new_status, p_error_code, p_error_description, p_verified_via
    )
    ON CONFLICT (provider, environment, razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL
    DO UPDATE SET
      status = CASE WHEN payment_transactions.status IN ('captured', 'partially_refunded', 'refunded') THEN payment_transactions.status ELSE EXCLUDED.status END,
      gateway_status = EXCLUDED.gateway_status,
      error_code = COALESCE(EXCLUDED.error_code, payment_transactions.error_code),
      error_description = COALESCE(EXCLUDED.error_description, payment_transactions.error_description),
      updated_at = NOW();
  END IF;

  IF p_new_status = 'authorized' THEN
    UPDATE public.orders SET payment_status = 'authorized', authorized_at = COALESCE(authorized_at, NOW()), updated_at = NOW() WHERE id = v_order.id;
  ELSIF p_new_status = 'failed' AND v_order.payment_status <> 'authorized' THEN
    UPDATE public.orders SET payment_status = 'failed', failed_at = NOW(), updated_at = NOW() WHERE id = v_order.id;
  END IF;

  RETURN jsonb_build_object('ignored', FALSE, 'status', p_new_status);
END;
$$;

-- 12. Atomic Refund Recording RPC
CREATE OR REPLACE FUNCTION public.record_payment_refund(
  p_payment_transaction_id UUID,
  p_razorpay_refund_id TEXT,
  p_amount_paise BIGINT,
  p_reason TEXT,
  p_status TEXT,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx public.payment_transactions;
  v_order public.orders;
  v_existing_refunded BIGINT := 0;
  v_refund_id UUID;
  v_refund_number TEXT;
  v_new_total_refunded BIGINT;
BEGIN
  SELECT * INTO v_tx FROM public.payment_transactions WHERE id = p_payment_transaction_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment transaction not found'; END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_tx.order_id FOR UPDATE;

  IF p_razorpay_refund_id IS NOT NULL THEN
    SELECT id INTO v_refund_id FROM public.payment_refunds WHERE razorpay_refund_id = p_razorpay_refund_id LIMIT 1;
    IF FOUND THEN
      UPDATE public.payment_refunds
      SET status = CASE WHEN payment_refunds.status = 'processed' THEN 'processed' ELSE p_status END,
          processed_at = CASE WHEN p_status = 'processed' THEN COALESCE(payment_refunds.processed_at, NOW()) ELSE payment_refunds.processed_at END,
          updated_at = NOW()
      WHERE id = v_refund_id;
    END IF;
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0) INTO v_existing_refunded
  FROM public.payment_refunds
  WHERE payment_transaction_id = v_tx.id AND status IN ('initiated', 'pending', 'processed')
    AND (v_refund_id IS NULL OR id <> v_refund_id);

  IF (v_existing_refunded + p_amount_paise) > v_tx.amount_paise THEN
    RAISE EXCEPTION 'Refund amount exceeds remaining captured balance';
  END IF;

  IF v_refund_id IS NULL THEN
    v_refund_number := public.next_sequence_number('refund');
    INSERT INTO public.payment_refunds (
      order_id, payment_transaction_id, refund_number, razorpay_refund_id,
      amount_paise, reason, status, initiated_by,
      processed_at
    ) VALUES (
      v_tx.order_id, v_tx.id, v_refund_number, p_razorpay_refund_id,
      p_amount_paise, COALESCE(NULLIF(trim(p_reason), ''), 'Customer refund'),
      p_status, p_actor_id,
      CASE WHEN p_status = 'processed' THEN NOW() ELSE NULL END
    )
    RETURNING id INTO v_refund_id;
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0) INTO v_new_total_refunded
  FROM public.payment_refunds
  WHERE payment_transaction_id = v_tx.id AND status IN ('initiated', 'pending', 'processed');

  IF v_new_total_refunded >= v_tx.amount_paise THEN
    UPDATE public.payment_transactions SET status = 'refunded', updated_at = NOW() WHERE id = v_tx.id;
    UPDATE public.orders SET payment_status = 'refunded', refunded_total = ROUND(v_new_total_refunded / 100.0, 2), updated_at = NOW() WHERE id = v_order.id;
  ELSIF v_new_total_refunded > 0 THEN
    UPDATE public.payment_transactions SET status = 'partially_refunded', updated_at = NOW() WHERE id = v_tx.id;
    UPDATE public.orders SET payment_status = 'partially_refunded', refunded_total = ROUND(v_new_total_refunded / 100.0, 2), updated_at = NOW() WHERE id = v_order.id;
  END IF;

  INSERT INTO public.order_status_history (order_id, status_category, previous_status, new_status, note, changed_by)
  VALUES (
    v_order.id, 'payment', v_order.payment_status::TEXT,
    CASE WHEN v_new_total_refunded >= v_tx.amount_paise THEN 'refunded' ELSE 'partially_refunded' END,
    format('Refund %s (%s) — ₹%s', COALESCE(p_razorpay_refund_id, v_refund_number), p_status, ROUND(p_amount_paise / 100.0, 2)),
    p_actor_id
  );

  RETURN jsonb_build_object('refund_id', v_refund_id, 'total_refunded_paise', v_new_total_refunded);
END;
$$;

-- 13. Release Expired Stock Reservations for Abandoned Unpaid Online Orders
CREATE OR REPLACE FUNCTION public.release_expired_stock_reservations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ord public.orders;
  v_mov public.stock_movements;
  v_inv public.inventory;
  v_released_count INTEGER := 0;
BEGIN
  FOR v_ord IN
    SELECT * FROM public.orders
    WHERE payment_provider = 'razorpay'
      AND order_status = 'pending'
      AND payment_status IN ('pending', 'failed')
      AND stock_reservation_expires_at IS NOT NULL
      AND stock_reservation_expires_at < NOW()
    FOR UPDATE SKIP LOCKED
  LOOP
    FOR v_mov IN
      SELECT * FROM public.stock_movements
      WHERE reference_type = 'order' AND reference_id = v_ord.id AND movement_type = 'reservation'
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.stock_movements
        WHERE reference_type = 'order' AND reference_id = v_ord.id AND variant_id = v_mov.variant_id AND movement_type IN ('release', 'deduction')
      ) THEN
        SELECT * INTO v_inv FROM public.inventory WHERE id = v_mov.inventory_id FOR UPDATE;
        IF FOUND THEN
          UPDATE public.inventory
          SET reserved_qty = GREATEST(0, reserved_qty - v_mov.quantity_change), updated_at = NOW()
          WHERE id = v_inv.id;

          INSERT INTO public.stock_movements (
            inventory_id, warehouse_id, variant_id, movement_type,
            quantity_change, previous_on_hand, new_on_hand,
            previous_reserved, new_reserved, reason, reference_type, reference_id
          ) VALUES (
            v_inv.id, v_inv.warehouse_id, v_inv.variant_id, 'release',
            -v_mov.quantity_change, v_inv.on_hand_qty, v_inv.on_hand_qty,
            v_inv.reserved_qty, GREATEST(0, v_inv.reserved_qty - v_mov.quantity_change),
            format('Expired unpaid reservation for %s', v_ord.order_number), 'order', v_ord.id
          );
        END IF;
      END IF;
    END LOOP;

    UPDATE public.orders
    SET order_status = 'cancelled',
        cancellation_reason = 'Unpaid online checkout reservation expired',
        cancelled_at = NOW(),
        stock_reservation_expires_at = NULL
    WHERE id = v_ord.id;

    UPDATE public.payment_attempts
    SET status = 'expired', updated_at = NOW()
    WHERE order_id = v_ord.id AND status IN ('created', 'attempted');

    v_released_count := v_released_count + 1;
  END LOOP;

  RETURN v_released_count;
END;
$$;

REVOKE ALL ON FUNCTION public.create_pending_online_order(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_pending_online_order(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.confirm_online_payment(UUID, UUID, TEXT, TEXT, TEXT, JSONB, BIGINT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_online_payment(UUID, UUID, TEXT, TEXT, TEXT, JSONB, BIGINT, TEXT, TEXT, TEXT, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.record_non_captured_payment_state(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_non_captured_payment_state(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.record_payment_refund(UUID, TEXT, BIGINT, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_payment_refund(UUID, TEXT, BIGINT, TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.release_expired_stock_reservations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_expired_stock_reservations() TO service_role;

INSERT INTO public.schema_migrations_info (version, description)
VALUES ('20261207_07_razorpay_payments_webhooks_refunds', 'Step 8 Razorpay payment attempts, transactions, refunds, webhook idempotency & RBAC')
ON CONFLICT (version) DO UPDATE
  SET description = EXCLUDED.description,
      applied_at = NOW();
