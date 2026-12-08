import { getRazorpayConfig, verifyWebhookSignature } from '../_shared/razorpayClient.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // IMPORTANT: Read exact raw request body bytes BEFORE JSON.parse for HMAC validation
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';
  const eventIdHeader = req.headers.get('x-razorpay-event-id') || '';

  const { webhookSecret, environment } = getRazorpayConfig();
  if (!webhookSecret) {
    return new Response(JSON.stringify({ error: 'Webhook secret not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const sigOk = await verifyWebhookSignature(rawBody, signature, webhookSecret);
  if (!sigOk) {
    return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let eventPayload: {
    event?: string;
    account_id?: string;
    created_at?: number;
    payload?: {
      payment?: { entity?: Record<string, unknown> };
      refund?: { entity?: Record<string, unknown> };
    };
  };
  try {
    eventPayload = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventType = eventPayload.event || 'unknown';
  const paymentEntity = eventPayload.payload?.payment?.entity;
  const refundEntity = eventPayload.payload?.refund?.entity;
  const razorpayPaymentId = String(paymentEntity?.id || refundEntity?.payment_id || '');
  const razorpayOrderId = String(paymentEntity?.order_id || '');
  const dedupeEventId =
    eventIdHeader ||
    `${eventType}:${razorpayPaymentId || refundEntity?.id || ''}:${eventPayload.created_at || ''}`;

  const admin = getSupabaseAdmin();

  // Durable deduplication insert before processing
  const { data: existingEvent } = await admin
    .from('payment_webhook_events')
    .select('id, processing_status')
    .eq('provider', 'razorpay')
    .eq('environment', environment)
    .eq('event_id', dedupeEventId)
    .maybeSingle();

  if (existingEvent && existingEvent.processing_status === 'processed') {
    return new Response(JSON.stringify({ received: true, duplicate: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let webhookRowId = existingEvent?.id || null;
  if (!webhookRowId) {
    const { data: inserted, error: insErr } = await admin
      .from('payment_webhook_events')
      .insert({
        provider: 'razorpay',
        environment,
        event_id: dedupeEventId,
        event_type: eventType,
        razorpay_order_id: razorpayOrderId || null,
        razorpay_payment_id: razorpayPaymentId || null,
        signature_verified: true,
        processing_status: 'received',
        payload: eventPayload,
      })
      .select('id')
      .single();

    if (insErr) {
      return new Response(JSON.stringify({ received: true, duplicate: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    webhookRowId = inserted.id;
  }

  try {
    // Process payment events
    if (eventType.startsWith('payment.') && paymentEntity && razorpayOrderId) {
      const { data: attempt } = await admin
        .from('payment_attempts')
        .select('id, order_id, amount_paise, currency')
        .eq('razorpay_order_id', razorpayOrderId)
        .maybeSingle();

      if (!attempt) {
        await admin
          .from('payment_webhook_events')
          .update({ processing_status: 'ignored', error_message: 'Matching payment_attempt not found', processed_at: new Date().toISOString() })
          .eq('id', webhookRowId);
        return new Response(JSON.stringify({ received: true, ignored: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (eventType === 'payment.captured') {
        const { error: confErr } = await admin.rpc('confirm_online_payment', {
          p_order_id: attempt.order_id,
          p_attempt_id: attempt.id,
          p_razorpay_order_id: razorpayOrderId,
          p_razorpay_payment_id: razorpayPaymentId,
          p_method: String(paymentEntity.method || 'online'),
          p_method_details: {},
          p_amount_paise: Number(paymentEntity.amount || 0),
          p_currency: String(paymentEntity.currency || 'INR'),
          p_verified_via: 'webhook',
          p_environment: environment,
          p_raw_ref: { event_id: dedupeEventId, status: paymentEntity.status },
        });
        if (confErr) throw new Error(confErr.message);
      } else if (eventType === 'payment.authorized' || eventType === 'payment.failed') {
        await admin.rpc('record_non_captured_payment_state', {
          p_order_id: attempt.order_id,
          p_attempt_id: attempt.id,
          p_razorpay_order_id: razorpayOrderId,
          p_razorpay_payment_id: razorpayPaymentId,
          p_new_status: eventType === 'payment.authorized' ? 'authorized' : 'failed',
          p_method: String(paymentEntity.method || 'online'),
          p_error_code: paymentEntity.error_code ? String(paymentEntity.error_code) : null,
          p_error_description: paymentEntity.error_description ? String(paymentEntity.error_description) : null,
          p_verified_via: 'webhook',
          p_environment: environment,
        });
      }
    }

    // Process refund events
    if (eventType.startsWith('refund.') && refundEntity) {
      const rzpRefundId = String(refundEntity.id || '');
      const payId = String(refundEntity.payment_id || '');
      const { data: tx } = await admin
        .from('payment_transactions')
        .select('id')
        .eq('razorpay_payment_id', payId)
        .maybeSingle();

      if (tx) {
        const mappedStatus =
          eventType === 'refund.processed'
            ? 'processed'
            : eventType === 'refund.failed'
              ? 'failed'
              : 'pending';
        await admin.rpc('record_payment_refund', {
          p_payment_transaction_id: tx.id,
          p_razorpay_refund_id: rzpRefundId,
          p_amount_paise: Number(refundEntity.amount || 0),
          p_reason: String((refundEntity.notes as { reason?: string } | undefined)?.reason || 'Webhook refund update'),
          p_status: mappedStatus,
          p_actor_id: null,
        });
      }
    }

    await admin
      .from('payment_webhook_events')
      .update({ processing_status: 'processed', processed_at: new Date().toISOString() })
      .eq('id', webhookRowId);

    return new Response(JSON.stringify({ received: true, processed: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    await admin
      .from('payment_webhook_events')
      .update({
        processing_status: 'failed',
        retry_count: 1,
        error_message: err instanceof Error ? err.message : 'Webhook processing failed',
      })
      .eq('id', webhookRowId);

    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Webhook processing failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
