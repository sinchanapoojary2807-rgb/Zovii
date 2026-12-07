import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getRazorpayConfig, razorpayApiRequest } from '../_shared/razorpayClient.ts';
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
    const shippingAddressId = body.shippingAddressId || null;
    const billingAddressId = body.billingAddressId || shippingAddressId;
    const deliveryMethod = body.deliveryMethod || 'standard';
    const couponCode = body.couponCode || null;
    const idempotencyKey = body.idempotencyKey || null;
    const existingOrderId = body.existingOrderId || null;

    if (!existingOrderId && !shippingAddressId) {
      return jsonResponse(req, { error: 'Delivery address is required.' }, 400);
    }

    // 1. Server-side validation, order creation/reuse, and attempt creation in one atomic DB transaction
    const { data: attemptData, error: rpcErr } = await admin.rpc('create_pending_online_order', {
      p_user_id: user.id,
      p_shipping_address_id: shippingAddressId,
      p_billing_address_id: billingAddressId,
      p_delivery_method: deliveryMethod,
      p_coupon_code: couponCode,
      p_idempotency_key: idempotencyKey,
      p_environment: environment,
      p_existing_order_id: existingOrderId,
    });

    if (rpcErr || !attemptData) {
      return jsonResponse(req, { error: rpcErr?.message || 'Unable to initiate checkout order.' }, 400);
    }

    const amountPaise = Number(attemptData.amount_paise);
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      await admin.from('payment_attempts').update({ status: 'failed' }).eq('id', attemptData.attempt_id);
      return jsonResponse(req, { error: 'Invalid payable order total.' }, 400);
    }

    // 2. Create Razorpay Order on trusted server
    let rzpOrder: { id: string; status?: string; amount?: number; currency?: string };
    try {
      rzpOrder = await razorpayApiRequest('/orders', {
        method: 'POST',
        keyId,
        keySecret,
        body: {
          amount: amountPaise,
          currency: attemptData.currency || 'INR',
          receipt: attemptData.receipt,
          notes: {
            zovii_order_id: attemptData.order_id,
            zovii_order_number: attemptData.order_number,
            zovii_attempt_id: attemptData.attempt_id,
            environment,
          },
        },
      });
    } catch (gwErr) {
      await admin
        .from('payment_attempts')
        .update({
          status: 'failed',
          gateway_payload: { error: gwErr instanceof Error ? gwErr.message : 'Razorpay order creation failed' },
        })
        .eq('id', attemptData.attempt_id);
      throw gwErr;
    }

    // 3. Persist Razorpay Order ID on attempt before returning public checkout config
    const { error: updErr } = await admin
      .from('payment_attempts')
      .update({
        razorpay_order_id: rzpOrder.id,
        status: 'attempted',
        gateway_payload: rzpOrder,
      })
      .eq('id', attemptData.attempt_id);

    if (updErr) {
      throw new Error('Failed to store Razorpay order reference.');
    }

    return jsonResponse(req, {
      keyId,
      environment,
      razorpayOrderId: rzpOrder.id,
      amountPaise,
      currency: attemptData.currency || 'INR',
      orderId: attemptData.order_id,
      orderNumber: attemptData.order_number,
      attemptId: attemptData.attempt_id,
      receipt: attemptData.receipt,
      customerName: attemptData.customer_name || '',
      customerEmail: attemptData.customer_email || user.email || '',
      customerPhone: attemptData.customer_phone || '',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Payment initiation error';
    const status = msg.toLowerCase().includes('auth') ? 401 : 400;
    return jsonResponse(req, { error: msg }, status);
  }
});
