import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getRazorpayConfig, razorpayApiRequest } from '../_shared/razorpayClient.ts';
import { requireAdminPermission } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  try {
    const { admin, user } = await requireAdminPermission(req, 'payments.manage');
    const { keyId, keySecret, environment } = getRazorpayConfig();
    if (!keyId || !keySecret) {
      return jsonResponse(req, { error: 'Razorpay gateway keys are not configured on Supabase Edge Functions yet.' }, 503);
    }

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(50, Math.max(1, Number(body.limit || 20)));

    const { data: candidates, error: qErr } = await admin
      .from('payment_attempts')
      .select('id, order_id, razorpay_order_id, amount_paise, currency, status, orders(order_number, payment_status, grand_total)')
      .not('razorpay_order_id', 'is', null)
      .in('status', ['created', 'attempted', 'authorized', 'failed'])
      .order('created_at', { ascending: false })
      .limit(limit);

    if (qErr) throw new Error(qErr.message);

    const results: Array<Record<string, unknown>> = [];

    for (const att of candidates || []) {
      const ord = att.orders as { order_number?: string; payment_status?: string } | null;
      if (ord?.payment_status === 'paid') continue;

      const paymentsRes = await razorpayApiRequest<{
        items?: Array<{ id: string; status: string; amount: number; currency: string; method?: string }>;
      }>(`/orders/${encodeURIComponent(att.razorpay_order_id)}/payments`, {
        method: 'GET',
        keyId,
        keySecret,
      });

      const captured = (paymentsRes.items || []).find((p) => p.status === 'captured');
      if (!captured) {
        results.push({
          orderNumber: ord?.order_number,
          razorpayOrderId: att.razorpay_order_id,
          outcome: 'no_captured_payment',
        });
        continue;
      }

      // CRITICAL SAFETY: Never auto-confirm if captured gateway amount or currency mismatches internal attempt
      if (Number(captured.amount) !== Number(att.amount_paise) || (captured.currency || '').toUpperCase() !== 'INR') {
        results.push({
          orderNumber: ord?.order_number,
          razorpayOrderId: att.razorpay_order_id,
          razorpayPaymentId: captured.id,
          outcome: 'amount_mismatch_flagged',
          expectedPaise: att.amount_paise,
          gatewayPaise: captured.amount,
        });
        continue;
      }

      const { error: confErr } = await admin.rpc('confirm_online_payment', {
        p_order_id: att.order_id,
        p_attempt_id: att.id,
        p_razorpay_order_id: att.razorpay_order_id,
        p_razorpay_payment_id: captured.id,
        p_method: captured.method || 'online',
        p_method_details: {},
        p_amount_paise: Number(captured.amount),
        p_currency: captured.currency || 'INR',
        p_verified_via: 'reconciliation',
        p_environment: environment,
        p_raw_ref: { reconciled_by: user.id, gateway_status: captured.status },
      });

      results.push({
        orderNumber: ord?.order_number,
        razorpayOrderId: att.razorpay_order_id,
        razorpayPaymentId: captured.id,
        outcome: confErr ? 'error' : 'reconciled_paid',
        error: confErr?.message || null,
      });
    }

    await admin.from('admin_activity_logs').insert({
      actor_user_id: user.id,
      actor_email: user.email || '',
      action: 'payment.reconciliation_run',
      entity_type: 'payment_attempts',
      summary: `Ran Razorpay reconciliation across ${results.length} pending/unconfirmed attempt(s)`,
      metadata: { results },
    });

    return jsonResponse(req, { checked: results.length, results });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Reconciliation error';
    const status = msg.startsWith('Forbidden') ? 403 : msg.includes('Authentication') ? 401 : 400;
    return jsonResponse(req, { error: msg }, status);
  }
});
