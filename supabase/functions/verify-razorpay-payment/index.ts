import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sendTransactionalEmail } from '../_shared/emailSender.ts';
import {
  getRazorpayConfig,
  razorpayApiRequest,
  verifyCheckoutSignature,
} from '../_shared/razorpayClient.ts';
import { requireAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  try {
    const { admin, user } = await requireAuthenticatedUser(req);
    const { keyId, keySecret, environment } = getRazorpayConfig();
    if (!keyId || !keySecret) {
      return jsonResponse(
        req,
        { error: 'Razorpay gateway keys are not configured on Supabase Edge Functions yet.' },
        503
      );
    }

    const body = await req.json().catch(() => ({}));
    const orderId = body.orderId;
    const attemptId = body.attemptId;
    const razorpayPaymentId = (body.razorpay_payment_id || '').trim();
    const clientRazorpayOrderId = (body.razorpay_order_id || '').trim();
    const razorpaySignature = (body.razorpay_signature || '').trim();

    if (!orderId || !attemptId || !razorpayPaymentId || !clientRazorpayOrderId || !razorpaySignature) {
      return jsonResponse(req, { error: 'Missing required payment verification fields.' }, 400);
    }

    // 1. Load customer-owned attempt & stored Razorpay Order ID (never trust client-supplied order ID)
    const { data: customer } = await admin
      .from('customer_profiles')
      .select('id, email, full_name')
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (!customer) {
      return jsonResponse(req, { error: 'Customer profile not found.' }, 403);
    }

    const { data: attempt, error: attErr } = await admin
      .from('payment_attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('order_id', orderId)
      .eq('customer_id', customer.id)
      .maybeSingle();

    if (attErr || !attempt || !attempt.razorpay_order_id) {
      return jsonResponse(req, { error: 'Authorized payment attempt not found.' }, 404);
    }

    if (clientRazorpayOrderId && clientRazorpayOrderId !== attempt.razorpay_order_id) {
      return jsonResponse(req, { error: 'Razorpay Order ID mismatch detected.' }, 400);
    }

    // 2. Cryptographic HMAC-SHA256 verification against stored attempt.razorpay_order_id
    const sigValid = await verifyCheckoutSignature(
      attempt.razorpay_order_id,
      razorpayPaymentId,
      razorpaySignature,
      keySecret
    );

    if (!sigValid) {
      return jsonResponse(req, { error: 'Invalid Razorpay payment signature.' }, 400);
    }

    // 3. Fetch authoritative payment record from Razorpay REST API
    const payment = await razorpayApiRequest<{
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
    }>(`/payments/${encodeURIComponent(razorpayPaymentId)}`, {
      method: 'GET',
      keyId,
      keySecret,
    });

    if (payment.order_id !== attempt.razorpay_order_id) {
      return jsonResponse(req, { error: 'Gateway payment does not match expected Razorpay Order ID.' }, 400);
    }
    if (Number(payment.amount) !== Number(attempt.amount_paise) || (payment.currency || '').toUpperCase() !== 'INR') {
      return jsonResponse(req, { error: 'Gateway amount or currency mismatch.' }, 400);
    }

    const methodDetails = {
      ...(payment.card ? { card_network: payment.card.network, card_last4: payment.card.last4, card_type: payment.card.type } : {}),
      ...(payment.bank ? { bank: payment.bank } : {}),
      ...(payment.wallet ? { wallet: payment.wallet } : {}),
      ...(payment.vpa ? { vpa_masked: `${payment.vpa.slice(0, 2)}***@${payment.vpa.split('@')[1] || ''}` } : {}),
    };

    // 4. Process strictly by verified gateway status
    if (payment.status === 'captured') {
      const { data: confirmRes, error: confirmErr } = await admin.rpc('confirm_online_payment', {
        p_order_id: orderId,
        p_attempt_id: attempt.id,
        p_razorpay_order_id: attempt.razorpay_order_id,
        p_razorpay_payment_id: payment.id,
        p_method: payment.method || 'online',
        p_method_details: methodDetails,
        p_amount_paise: Number(payment.amount),
        p_currency: payment.currency || 'INR',
        p_verified_via: 'callback',
        p_environment: environment,
        p_raw_ref: { id: payment.id, order_id: payment.order_id, status: payment.status, method: payment.method },
      });

      if (confirmErr) {
        return jsonResponse(req, { error: confirmErr.message }, 400);
      }

      if (customer.email && !confirmRes?.already_paid) {
        try {
          await sendTransactionalEmail(admin, {
            templateCode: 'payment_captured_confirmation',
            to: customer.email,
            subject: `ZOVII Order Confirmed — ${confirmRes.order_number}`,
            html: `<p>Hi ${customer.full_name || 'Customer'},</p><p>Your payment of ₹${(Number(payment.amount) / 100).toFixed(2)} for order <strong>${confirmRes.order_number}</strong> has been verified (Payment ID: ${payment.id}).</p>`,
            entityType: 'orders',
            entityId: orderId,
          });
        } catch {
          // Do not fail verified payment confirmation if optional email logging fails
        }
      }

      return jsonResponse(req, {
        verified: true,
        status: 'paid',
        gatewayStatus: payment.status,
        orderId,
        orderNumber: confirmRes?.order_number,
        paymentId: payment.id,
      });
    }

    if (payment.status === 'authorized') {
      await admin.rpc('record_non_captured_payment_state', {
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

      return jsonResponse(req, {
        verified: true,
        status: 'authorized',
        gatewayStatus: 'authorized',
        orderId,
        paymentId: payment.id,
        message: 'Payment is authorized and awaiting capture confirmation.',
      });
    }

    await admin.rpc('record_non_captured_payment_state', {
      p_order_id: orderId,
      p_attempt_id: attempt.id,
      p_razorpay_order_id: attempt.razorpay_order_id,
      p_razorpay_payment_id: payment.id,
      p_new_status: 'failed',
      p_method: payment.method || 'online',
      p_error_code: payment.error_code || 'PAYMENT_NOT_CAPTURED',
      p_error_description: payment.error_description || `Gateway payment status is ${payment.status}`,
      p_verified_via: 'callback',
      p_environment: environment,
    });

    return jsonResponse(
      req,
      {
        verified: false,
        status: 'failed',
        gatewayStatus: payment.status,
        error: payment.error_description || 'Payment was not captured.',
      },
      400
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Payment verification failed';
    const status = msg.toLowerCase().includes('auth') || msg.toLowerCase().includes('session') ? 401 : 400;
    return jsonResponse(req, { error: msg }, status);
  }
});
