import { getRazorpayConfig, verifyWebhookSignature } from '../_shared/razorpayClient.ts';

export const SUPPORTED_WEBHOOK_EVENTS = new Set([
  'payment.authorized',
  'payment.captured',
  'payment.failed',
  'refund.created',
  'refund.processed',
  'refund.failed',
]);

class WebhookProcessingError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface WebhookDeps {
  getConfig?: typeof getRazorpayConfig;
  verifySignature?: typeof verifyWebhookSignature;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getAdmin: () => any;
}

export async function handleRazorpayWebhook(req: Request, deps: WebhookDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonRes({ error: 'Method not allowed' }, 405);
  }

  // 1. Read exact raw request body BEFORE parsing JSON
  const rawBody = await req.text();
  if (!rawBody) {
    return jsonRes({ error: 'Empty webhook payload' }, 400);
  }

  const signature = (req.headers.get('x-razorpay-signature') || '').trim();
  const eventIdHeader = (req.headers.get('x-razorpay-event-id') || '').trim();

  const getConfig = deps.getConfig || getRazorpayConfig;
  const verifySig = deps.verifySignature || verifyWebhookSignature;
  const { webhookSecret, environment } = getConfig();

  if (!webhookSecret) {
    return jsonRes({ error: 'Webhook secret not configured' }, 503);
  }

  const sigOk = await verifySig(rawBody, signature, webhookSecret);
  if (!sigOk) {
    return jsonRes({ error: 'Invalid webhook signature' }, 401);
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
    return jsonRes({ error: 'Malformed JSON body' }, 400);
  }

  if (!eventPayload || typeof eventPayload !== 'object' || !eventPayload.event) {
    return jsonRes({ error: 'Missing webhook event type' }, 400);
  }

  const eventType = String(eventPayload.event).trim();
  const paymentEntity = eventPayload.payload?.payment?.entity;
  const refundEntity = eventPayload.payload?.refund?.entity;
  const razorpayPaymentId = String(paymentEntity?.id || refundEntity?.payment_id || '').trim();
  const razorpayOrderId = String(paymentEntity?.order_id || '').trim();
  const razorpayRefundId = String(refundEntity?.id || '').trim();

  const dedupeEventId =
    eventIdHeader ||
    (razorpayPaymentId || razorpayRefundId
      ? `${eventType}:${razorpayPaymentId || razorpayRefundId}:${eventPayload.created_at || ''}`
      : '');

  if (!dedupeEventId) {
    return jsonRes({ error: 'Missing unique webhook event identifier' }, 400);
  }

  const admin = deps.getAdmin();

  // 2. Insert-first atomic claim on (provider, environment, event_id)
  let webhookRowId: string | null = null;
  let currentRetryCount = 0;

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
      retry_count: 0,
      payload: eventPayload,
    })
    .select('id, retry_count')
    .single();

  if (!insErr && inserted?.id) {
    webhookRowId = inserted.id;
    currentRetryCount = Number(inserted.retry_count || 0);
  } else {
    const isDuplicateViolation =
      insErr?.code === '23505' ||
      String(insErr?.message || '').toLowerCase().includes('duplicate key');

    if (!isDuplicateViolation) {
      return jsonRes(
        { error: insErr?.message || 'Failed to persist webhook event' },
        500
      );
    }

    const { data: existingEvent, error: existingErr } = await admin
      .from('payment_webhook_events')
      .select('id, processing_status, retry_count, received_at')
      .eq('provider', 'razorpay')
      .eq('environment', environment)
      .eq('event_id', dedupeEventId)
      .maybeSingle();

    if (existingErr || !existingEvent) {
      return jsonRes(
        { error: existingErr?.message || 'Failed to inspect duplicate webhook state' },
        500
      );
    }

    if (existingEvent.processing_status === 'processed' || existingEvent.processing_status === 'ignored') {
      return jsonRes({ received: true, duplicate: true }, 200);
    }

    const receivedAgeMs = existingEvent.received_at
      ? Date.now() - new Date(existingEvent.received_at).getTime()
      : 0;
    const isStaleInFlight = existingEvent.processing_status === 'received' && receivedAgeMs > 120_000;

    if (existingEvent.processing_status === 'received' && !isStaleInFlight) {
      return jsonRes(
        { received: false, duplicate: true, in_flight: true, error: 'Webhook event is already being processed' },
        409
      );
    }

    // Re-claim failed or stale row atomically so only one retry worker runs
    const nextRetryCount = Number(existingEvent.retry_count || 0) + 1;
    const { data: reclaimed, error: reclaimErr } = await admin
      .from('payment_webhook_events')
      .update({
        processing_status: 'received',
        retry_count: nextRetryCount,
        error_message: null,
        received_at: new Date().toISOString(),
      })
      .eq('id', existingEvent.id)
      .eq('processing_status', existingEvent.processing_status)
      .select('id, retry_count')
      .maybeSingle();

    if (reclaimErr) {
      return jsonRes({ error: reclaimErr.message }, 500);
    }
    if (!reclaimed) {
      return jsonRes(
        { received: false, duplicate: true, in_flight: true, error: 'Concurrent retry already claimed event' },
        409
      );
    }
    webhookRowId = reclaimed.id;
    currentRetryCount = Number(reclaimed.retry_count ?? nextRetryCount);
  }

  const markIgnored = async (reason: string) => {
    const { error: ignErr } = await admin
      .from('payment_webhook_events')
      .update({
        processing_status: 'ignored',
        error_message: reason,
        processed_at: new Date().toISOString(),
      })
      .eq('id', webhookRowId);
    if (ignErr) {
      throw new WebhookProcessingError(ignErr.message, 500);
    }
    return jsonRes({ received: true, ignored: true, reason }, 200);
  };

  try {
    if (!SUPPORTED_WEBHOOK_EVENTS.has(eventType)) {
      return await markIgnored(`Unsupported webhook event type: ${eventType}`);
    }

    // 3. Payment events
    if (eventType.startsWith('payment.')) {
      if (!paymentEntity || !razorpayOrderId || !razorpayPaymentId) {
        throw new WebhookProcessingError('Missing payment entity, order_id, or payment id in webhook payload', 400);
      }

      const { data: attempt, error: attErr } = await admin
        .from('payment_attempts')
        .select('id, order_id, razorpay_order_id, amount_paise, currency')
        .eq('razorpay_order_id', razorpayOrderId)
        .eq('environment', environment)
        .maybeSingle();

      if (attErr) {
        throw new WebhookProcessingError(attErr.message, 500);
      }
      if (!attempt) {
        return await markIgnored(`Matching payment_attempt not found for ${razorpayOrderId}`);
      }

      const paymentAmountPaise = Number(paymentEntity.amount);
      const paymentCurrency = String(paymentEntity.currency || '').toUpperCase();
      const expectedCurrency = String(attempt.currency || 'INR').toUpperCase();

      if (!Number.isInteger(paymentAmountPaise) || paymentAmountPaise <= 0 || paymentAmountPaise !== Number(attempt.amount_paise)) {
        throw new WebhookProcessingError(
          `Payment amount mismatch: expected ${attempt.amount_paise} paise, got ${paymentEntity.amount}`,
          422
        );
      }
      if (paymentCurrency !== expectedCurrency) {
        throw new WebhookProcessingError(
          `Payment currency mismatch: expected ${expectedCurrency}, got ${paymentCurrency || 'missing'}`,
          422
        );
      }

      // Guard against a single gateway payment ID being replayed onto a different internal order
      const { data: existingTx, error: txCrossErr } = await admin
        .from('payment_transactions')
        .select('id, order_id')
        .eq('provider', 'razorpay')
        .eq('environment', environment)
        .eq('razorpay_payment_id', razorpayPaymentId)
        .maybeSingle();

      if (txCrossErr) {
        throw new WebhookProcessingError(txCrossErr.message, 500);
      }
      if (existingTx && existingTx.order_id !== attempt.order_id) {
        throw new WebhookProcessingError(
          `Payment ${razorpayPaymentId} is already linked to a different order`,
          409
        );
      }

      if (eventType === 'payment.captured') {
        const gatewayStatus = String(paymentEntity.status || '').toLowerCase();
        if (gatewayStatus && gatewayStatus !== 'captured') {
          throw new WebhookProcessingError(`Unexpected gateway status "${gatewayStatus}" for payment.captured`, 422);
        }

        const { error: confErr } = await admin.rpc('confirm_online_payment', {
          p_order_id: attempt.order_id,
          p_attempt_id: attempt.id,
          p_razorpay_order_id: razorpayOrderId,
          p_razorpay_payment_id: razorpayPaymentId,
          p_method: String(paymentEntity.method || 'online'),
          p_method_details: {},
          p_amount_paise: paymentAmountPaise,
          p_currency: paymentCurrency,
          p_verified_via: 'webhook',
          p_environment: environment,
          p_raw_ref: { event_id: dedupeEventId, status: paymentEntity.status || 'captured' },
        });
        if (confErr) {
          throw new WebhookProcessingError(confErr.message, 500);
        }
      } else {
        const { error: nonCapErr } = await admin.rpc('record_non_captured_payment_state', {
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
        if (nonCapErr) {
          throw new WebhookProcessingError(nonCapErr.message, 500);
        }
      }
    }

    // 4. Refund events
    if (eventType.startsWith('refund.')) {
      if (!refundEntity || !razorpayRefundId || !razorpayPaymentId) {
        throw new WebhookProcessingError('Missing refund entity, refund id, or payment_id in webhook payload', 400);
      }

      const refundAmountPaise = Number(refundEntity.amount);
      const refundCurrency = String(refundEntity.currency || 'INR').toUpperCase();
      if (!Number.isInteger(refundAmountPaise) || refundAmountPaise <= 0) {
        throw new WebhookProcessingError(`Invalid refund amount: ${refundEntity.amount}`, 422);
      }

      const { data: tx, error: txErr } = await admin
        .from('payment_transactions')
        .select('id, amount_paise, currency')
        .eq('provider', 'razorpay')
        .eq('environment', environment)
        .eq('razorpay_payment_id', razorpayPaymentId)
        .maybeSingle();

      if (txErr) {
        throw new WebhookProcessingError(txErr.message, 500);
      }
      if (!tx) {
        throw new WebhookProcessingError(`Payment transaction not found yet for ${razorpayPaymentId}`, 500);
      }
      if (refundCurrency !== String(tx.currency || 'INR').toUpperCase()) {
        throw new WebhookProcessingError(`Refund currency mismatch for ${razorpayRefundId}`, 422);
      }
      if (refundAmountPaise > Number(tx.amount_paise)) {
        throw new WebhookProcessingError(`Refund amount ${refundAmountPaise} exceeds payment amount ${tx.amount_paise}`, 422);
      }

      const mappedStatus =
        eventType === 'refund.processed'
          ? 'processed'
          : eventType === 'refund.failed'
            ? 'failed'
            : 'pending';

      const { error: refErr } = await admin.rpc('record_payment_refund', {
        p_payment_transaction_id: tx.id,
        p_razorpay_refund_id: razorpayRefundId,
        p_amount_paise: refundAmountPaise,
        p_reason: String((refundEntity.notes as { reason?: string } | undefined)?.reason || 'Webhook refund update'),
        p_status: mappedStatus,
        p_actor_id: null,
      });
      if (refErr) {
        throw new WebhookProcessingError(refErr.message, 500);
      }
    }

    const { error: doneErr } = await admin
      .from('payment_webhook_events')
      .update({
        processing_status: 'processed',
        error_message: null,
        processed_at: new Date().toISOString(),
      })
      .eq('id', webhookRowId);

    if (doneErr) {
      throw new WebhookProcessingError(doneErr.message, 500);
    }

    return jsonRes({ received: true, processed: true }, 200);
  } catch (err) {
    const statusCode = err instanceof WebhookProcessingError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Webhook processing failed';

    await admin
      .from('payment_webhook_events')
      .update({
        processing_status: 'failed',
        retry_count: currentRetryCount,
        error_message: message,
      })
      .eq('id', webhookRowId);

    return jsonRes({ error: message }, statusCode);
  }
}
