import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sendTransactionalEmail } from '../_shared/emailSender.ts';
import {
  getRazorpayConfig,
  razorpayApiRequest,
  verifyCheckoutSignature,
} from '../_shared/razorpayClient.ts';
import { requireAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

function asNonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  // 1. Authenticate customer session separately from gateway or database errors
  let admin: ReturnType<typeof import('../_shared/supabaseAdmin.ts').getSupabaseAdmin>;
  let user: { id: string; email?: string };
  try {
    ({ admin, user } = await requireAuthenticatedUser(req));
  } catch (authErr) {
    const msg = authErr instanceof Error ? authErr.message : 'Authentication failed.';
    return jsonResponse(req, { error: msg }, 401);
  }

  try {
    const { keyId, keySecret, environment } = getRazorpayConfig();
    if (!keyId || !keySecret) {
      return jsonResponse(
        req,
        { error: 'Razorpay gateway keys are not configured on Supabase Edge Functions yet.' },
        503
      );
    }

    // 2. Parse & strictly validate JSON body field types before calling .trim()
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return jsonResponse(req, { error: 'Invalid JSON request payload.' }, 400);
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return jsonResponse(req, { error: 'Request body must be a JSON object.' }, 400);
    }

    const body = rawBody as Record<string, unknown>;
    const orderId = asNonEmptyString(body.orderId);
    const attemptId = asNonEmptyString(body.attemptId);
    const razorpayPaymentId = asNonEmptyString(body.razorpay_payment_id);
    const clientRazorpayOrderId = asNonEmptyString(body.razorpay_order_id);
    const razorpaySignature = asNonEmptyString(body.razorpay_signature);

    if (!orderId || !attemptId || !razorpayPaymentId || !clientRazorpayOrderId || !razorpaySignature) {
      return jsonResponse(req, { error: 'Missing or invalid payment verification fields.' }, 400);
    }

    // 3. Load customer profile & handle database errors explicitly
    const { data: customer, error: customerErr } = await admin
      .from('customer_profiles')
      .select('id, email, full_name')
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (customerErr) {
      return jsonResponse(req, { error: 'Failed to load customer profile.' }, 500);
    }
    if (!customer) {
      return jsonResponse(req, { error: 'Customer profile not found.' }, 403);
    }

    // 4. Load customer-owned payment attempt & stored Razorpay Order ID
    const { data: attempt, error: attErr } = await admin
      .from('payment_attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('order_id', orderId)
      .eq('customer_id', customer.id)
      .maybeSingle();

    if (attErr) {
      return jsonResponse(req, { error: 'Failed to load payment attempt.' }, 500);
    }
    if (!attempt || !attempt.razorpay_order_id) {
      return jsonResponse(req, { error: 'Authorized payment attempt not found.' }, 404);
    }

    if (clientRazorpayOrderId !== attempt.razorpay_order_id) {
      return jsonResponse(req, { error: 'Razorpay Order ID mismatch detected.' }, 400);
    }

    // 5. Cryptographic HMAC-SHA256 verification against stored attempt.razorpay_order_id
    const sigValid = await verifyCheckoutSignature(
      attempt.razorpay_order_id,
      razorpayPaymentId,
      razorpaySignature,
      keySecret
    );

    if (!sigValid) {
      return jsonResponse(req, { error: 'Invalid Razorpay payment signature.' }, 400);
    }

    // 6. Fetch authoritative payment record from Razorpay REST API (handled separately from auth errors)
    let payment: {
      id: string;
      order_id: string;
      amount: number;
      currency: string;
      status: string;
      method?: string;
      vpa?: string;
      bank?: string;
      wallet?: string;
      card?: { network?: string; last4?: string; type?: string };
      error_code?: string;
      error_description?: string;
    };

    try {
      payment = await razorpayApiRequest(`/payments/${encodeURIComponent(razorpayPaymentId)}`, {
        method: 'GET',
        keyId,
        keySecret,
      });
    } catch (gwErr) {
      const gwMsg = gwErr instanceof Error ? gwErr.message : 'Unable to reach Razorpay API.';
      return jsonResponse(req, { error: `Razorpay gateway verification error: ${gwMsg}` }, 502);
    }

    if (payment.id !== razorpayPaymentId || payment.order_id !== attempt.razorpay_order_id) {
      return jsonResponse(req, { error: 'Gateway payment does not match expected Razorpay order or payment ID.' }, 400);
    }

    const expectedCurrency = String(attempt.currency || 'INR').trim().toUpperCase();
    const gatewayCurrency = String(payment.currency || '').trim().toUpperCase();

    if (
      !Number.isInteger(Number(payment.amount)) ||
      Number(payment.amount) !== Number(attempt.amount_paise) ||
      !gatewayCurrency ||
      gatewayCurrency !== expectedCurrency
    ) {
      return jsonResponse(req, { error: 'Gateway amount or currency mismatch.' }, 400);
    }

    const methodDetails = {
      ...(payment.card ? { card_network: payment.card.network, card_last4: payment.card.last4, card_type: payment.card.type } : {}),
      ...(payment.bank ? { bank: payment.bank } : {}),
      ...(payment.wallet ? { wallet: payment.wallet } : {}),
      ...(payment.vpa ? { vpa_masked: `${payment.vpa.slice(0, 2)}***@${payment.vpa.split('@')[1] || ''}` } : {}),
    };

    const gatewayStatus = String(payment.status || '').trim().toLowerCase();

    // 7. Process strictly by verified gateway status
    if (gatewayStatus === 'captured') {
      const { data: confirmRes, error: confirmErr } = await admin.rpc('confirm_online_payment', {
        p_order_id: orderId,
        p_attempt_id: attempt.id,
        p_razorpay_order_id: attempt.razorpay_order_id,
        p_razorpay_payment_id: payment.id,
        p_method: payment.method || 'online',
        p_method_details: methodDetails,
        p_amount_paise: Number(payment.amount),
        p_currency: gatewayCurrency,
        p_verified_via: 'callback',
        p_environment: environment,
        p_raw_ref: { id: payment.id, order_id: payment.order_id, status: payment.status, method: payment.method },
      });

      if (confirmErr) {
        return jsonResponse(req, { error: confirmErr.message }, 400);
      }
      if (!confirmRes || typeof confirmRes !== 'object') {
        return jsonResponse(req, { error: 'Unexpected empty response when confirming payment.' }, 500);
      }

      const recipientEmail = customer.email || user.email || '';
      if (recipientEmail && !confirmRes.already_paid) {
        try {
          await sendTransactionalEmail(admin, {
            templateCode: 'payment_captured_confirmation',
            to: recipientEmail,
            subject: `ZOVII Order Confirmed — ${confirmRes.order_number || ''}`,
            html: `<p>Hi ${customer.full_name || 'Customer'},</p><p>Your payment of ₹${(Number(payment.amount) / 100).toFixed(2)} for order <strong>${confirmRes.order_number || ''}</strong> has been verified (Payment ID: ${payment.id}).</p>`,
            entityType: 'orders',
            entityId: orderId,
          });
        } catch {
          // Email delivery errors must never fail a verified payment confirmation
        }
      }

      return jsonResponse(req, {
        verified: true,
        status: 'paid',
        gatewayStatus: payment.status,
        orderId,
        orderNumber: confirmRes.order_number,
        paymentId: payment.id,
        alreadyPaid: Boolean(confirmRes.already_paid),
      });
    }

    if (gatewayStatus === 'authorized') {
      const { error: authStateErr } = await admin.rpc('record_non_captured_payment_state', {
        p_order_id: orderId,
        p_attempt_id: attempt.id,
        p_razorpay_order_id: attempt.razorpay_order_id,
        p_razorpay_payment_id: payment.id,
        p_new_status: 'authorized',
        p_method: payment.method || 'online',
        p_error_code: null,
        p_error_description: null,
        p_verified_via: 'callback',
        p_environment: environment,
      });

      if (authStateErr) {
        return jsonResponse(req, { error: authStateErr.message || 'Failed to record authorized payment state.' }, 500);
      }

      return jsonResponse(req, {
        verified: true,
        status: 'authorized',
        gatewayStatus: 'authorized',
        orderId,
        paymentId: payment.id,
        message: 'Payment is authorized and awaiting capture confirmation.',
      });
    }

    if (gatewayStatus === 'failed') {
      const { error: failStateErr } = await admin.rpc('record_non_captured_payment_state', {
        p_order_id: orderId,
        p_attempt_id: attempt.id,
        p_razorpay_order_id: attempt.razorpay_order_id,
        p_razorpay_payment_id: payment.id,
        p_new_status: 'failed',
        p_method: payment.method || 'online',
        p_error_code: payment.error_code || 'PAYMENT_FAILED',
        p_error_description: payment.error_description || 'Payment failed at gateway.',
        p_verified_via: 'callback',
        p_environment: environment,
      });

      if (failStateErr) {
        return jsonResponse(req, { error: failStateErr.message || 'Failed to record failed payment state.' }, 500);
      }

      return jsonResponse(
        req,
        {
          verified: false,
          status: 'failed',
          gatewayStatus: payment.status,
          error: payment.error_description || 'Payment failed at Razorpay.',
        },
        400
      );
    }

    // Do NOT mark created/pending/unknown gateway statuses as failed automatically
    return jsonResponse(
      req,
      {
        verified: false,
        status: 'pending',
        gatewayStatus: payment.status || 'unknown',
        orderId,
        paymentId: payment.id,
        error: `Payment is currently "${payment.status || 'pending'}" at Razorpay and has not been captured yet.`,
      },
      409
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Payment verification failed';
    return jsonResponse(req, { error: msg }, 500);
  }
});
