-- ============================================================================
-- ZOVII — Migration 08: Fix Failed Refund Status Transition in record_payment_refund
-- Version: 20261209_08_fix_failed_refund_status_rpc
-- ============================================================================
-- INSTRUCTIONS: Review and execute manually in Supabase SQL Editor.
-- Fixes record_payment_refund so that when a failed refund webhook reduces
-- active refunded amount back to 0, transaction/order statuses restore cleanly
-- to 'captured' / 'paid' and history records the accurate status.
-- ============================================================================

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
  v_next_order_pay_status TEXT;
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
          failure_reason = CASE WHEN p_status = 'failed' THEN COALESCE(NULLIF(trim(p_reason), ''), payment_refunds.failure_reason) ELSE payment_refunds.failure_reason END,
          updated_at = NOW()
      WHERE id = v_refund_id;
    END IF;
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0) INTO v_existing_refunded
  FROM public.payment_refunds
  WHERE payment_transaction_id = v_tx.id
    AND status IN ('initiated', 'pending', 'processed')
    AND (v_refund_id IS NULL OR id <> v_refund_id);

  IF p_status IN ('initiated', 'pending', 'processed') AND (v_existing_refunded + p_amount_paise) > v_tx.amount_paise THEN
    RAISE EXCEPTION 'Refund amount exceeds remaining captured balance';
  END IF;

  IF v_refund_id IS NULL THEN
    v_refund_number := public.next_sequence_number('refund');
    INSERT INTO public.payment_refunds (
      order_id, payment_transaction_id, refund_number, razorpay_refund_id,
      amount_paise, reason, status, initiated_by, processed_at, failure_reason
    ) VALUES (
      v_tx.order_id, v_tx.id, v_refund_number, p_razorpay_refund_id,
      p_amount_paise, COALESCE(NULLIF(trim(p_reason), ''), 'Customer refund'),
      p_status, p_actor_id,
      CASE WHEN p_status = 'processed' THEN NOW() ELSE NULL END,
      CASE WHEN p_status = 'failed' THEN COALESCE(NULLIF(trim(p_reason), ''), 'Refund failed at gateway') ELSE NULL END
    )
    RETURNING id INTO v_refund_id;
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0) INTO v_new_total_refunded
  FROM public.payment_refunds
  WHERE payment_transaction_id = v_tx.id AND status IN ('initiated', 'pending', 'processed');

  IF v_new_total_refunded >= v_tx.amount_paise THEN
    UPDATE public.payment_transactions SET status = 'refunded', updated_at = NOW() WHERE id = v_tx.id;
    UPDATE public.orders SET payment_status = 'refunded', refunded_total = ROUND(v_new_total_refunded / 100.0, 2), updated_at = NOW() WHERE id = v_order.id;
    v_next_order_pay_status := 'refunded';
  ELSIF v_new_total_refunded > 0 THEN
    UPDATE public.payment_transactions SET status = 'partially_refunded', updated_at = NOW() WHERE id = v_tx.id;
    UPDATE public.orders SET payment_status = 'partially_refunded', refunded_total = ROUND(v_new_total_refunded / 100.0, 2), updated_at = NOW() WHERE id = v_order.id;
    v_next_order_pay_status := 'partially_refunded';
  ELSE
    UPDATE public.payment_transactions SET status = 'captured', updated_at = NOW() WHERE id = v_tx.id;
    UPDATE public.orders SET payment_status = 'paid', refunded_total = 0, updated_at = NOW() WHERE id = v_order.id;
    v_next_order_pay_status := 'paid';
  END IF;

  INSERT INTO public.order_status_history (order_id, status_category, previous_status, new_status, note, changed_by)
  VALUES (
    v_order.id, 'payment', v_order.payment_status::TEXT, v_next_order_pay_status,
    format('Refund %s (%s) — ₹%s', COALESCE(p_razorpay_refund_id, v_refund_number), p_status, ROUND(p_amount_paise / 100.0, 2)),
    p_actor_id
  );

  RETURN jsonb_build_object('refund_id', v_refund_id, 'total_refunded_paise', v_new_total_refunded);
END;
$$;
