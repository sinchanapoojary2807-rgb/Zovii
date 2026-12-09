import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { handleRazorpayWebhook } from '../../supabase/functions/razorpay-webhook/handler.ts';

const TEST_WEBHOOK_SECRET = 'whsec_zovii_test_secret_123';

function signWebhook(rawBody, secret = TEST_WEBHOOK_SECRET) {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

function makeWebhookRequest(payload, { signature, eventId = 'evt_test_1', rawOverride } = {}) {
  const rawBody = rawOverride ?? JSON.stringify(payload);
  const sig = signature !== undefined ? signature : signWebhook(rawBody);
  const headers = new Headers({
    'Content-Type': 'application/json',
    'x-razorpay-signature': sig,
  });
  if (eventId) headers.set('x-razorpay-event-id', eventId);
  return new Request('https://vuoazexfvrhwvbvogsck.supabase.co/functions/v1/razorpay-webhook', {
    method: 'POST',
    headers,
    body: rawBody,
  });
}

function createMockSupabaseAdmin({
  attempts = [],
  transactions = [],
  rpcHandler,
} = {}) {
  const webhookRows = [];
  const txRows = [...transactions];
  const attemptRows = [...attempts];

  function matchesFilters(row, filters) {
    return filters.every((f) => row[f.col] === f.val);
  }

  function makeTableBuilder(tableName) {
    let op = null;
    let insertPayload = null;
    let updatePayload = null;
    const filters = [];

    const execute = async () => {
      if (tableName === 'payment_webhook_events') {
        if (op === 'insert') {
          const dup = webhookRows.find(
            (r) =>
              r.provider === insertPayload.provider &&
              r.environment === insertPayload.environment &&
              r.event_id === insertPayload.event_id
          );
          if (dup) {
            return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
          }
          const created = {
            id: `wh_${webhookRows.length + 1}`,
            received_at: new Date().toISOString(),
            ...insertPayload,
          };
          webhookRows.push(created);
          return { data: created, error: null };
        }
        if (op === 'select') {
          const matched = webhookRows.filter((r) => matchesFilters(r, filters));
          return { data: matched[0] || null, error: null };
        }
        if (op === 'update') {
          const matched = webhookRows.filter((r) => matchesFilters(r, filters));
          if (!matched.length) return { data: null, error: null };
          Object.assign(matched[0], updatePayload);
          return { data: { ...matched[0] }, error: null };
        }
      }

      if (tableName === 'payment_attempts' && op === 'select') {
        const matched = attemptRows.filter((r) => matchesFilters(r, filters));
        return { data: matched[0] || null, error: null };
      }

      if (tableName === 'payment_transactions' && op === 'select') {
        const matched = txRows.filter((r) => matchesFilters(r, filters));
        return { data: matched[0] || null, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select() {
        if (!op) op = 'select';
        return builder;
      },
      insert(payload) {
        op = 'insert';
        insertPayload = payload;
        return builder;
      },
      update(payload) {
        op = 'update';
        updatePayload = payload;
        return builder;
      },
      eq(col, val) {
        filters.push({ col, val });
        return builder;
      },
      async maybeSingle() {
        return execute();
      },
      async single() {
        return execute();
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      },
    };
    return builder;
  }

  const rpcSpy = vi.fn(async (fnName, params) => {
    if (rpcHandler) {
      return rpcHandler(fnName, params, { txRows, webhookRows });
    }
    if (fnName === 'confirm_online_payment') {
      txRows.push({
        id: `tx_${txRows.length + 1}`,
        order_id: params.p_order_id,
        provider: 'razorpay',
        environment: params.p_environment,
        razorpay_payment_id: params.p_razorpay_payment_id,
        amount_paise: params.p_amount_paise,
        currency: params.p_currency,
        status: 'captured',
      });
    }
    return { data: { ok: true }, error: null };
  });

  return {
    admin: {
      from: (tbl) => makeTableBuilder(tbl),
      rpc: rpcSpy,
    },
    webhookRows,
    txRows,
    rpcSpy,
  };
}

const defaultConfig = () => ({
  keyId: 'rzp_test_key',
  keySecret: 'rzp_test_secret',
  webhookSecret: TEST_WEBHOOK_SECRET,
  environment: 'test',
});

describe('razorpay-webhook handler — all 12 verification, deduplication, and refund scenarios', () => {
  const baseAttempt = {
    id: 'att_1',
    order_id: 'ord_1',
    razorpay_order_id: 'order_RZP_100',
    amount_paise: 149900,
    currency: 'INR',
    environment: 'test',
  };

  it('1. processes a valid payment.captured webhook and calls confirm_online_payment', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_CAP_1',
            order_id: 'order_RZP_100',
            amount: 149900,
            currency: 'INR',
            status: 'captured',
            method: 'upi',
          },
        },
      },
    });

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true, processed: true });
    expect(rpcSpy).toHaveBeenCalledTimes(1);
    expect(rpcSpy).toHaveBeenCalledWith(
      'confirm_online_payment',
      expect.objectContaining({
        p_order_id: 'ord_1',
        p_attempt_id: 'att_1',
        p_razorpay_order_id: 'order_RZP_100',
        p_razorpay_payment_id: 'pay_CAP_1',
        p_amount_paise: 149900,
        p_currency: 'INR',
        p_verified_via: 'webhook',
      })
    );
    expect(webhookRows[0].processing_status).toBe('processed');
  });

  it('2. rejects invalid HMAC-SHA256 signatures using exact raw body with 401', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest(
      { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_RZP_100' } } } },
      { signature: 'invalid_hex_signature' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(401);
    expect(rpcSpy).not.toHaveBeenCalled();
    expect(webhookRows).toHaveLength(0);
  });

  it('3. handles payment.failed safely via record_non_captured_payment_state without marking paid', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest(
      {
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_FAIL_1',
              order_id: 'order_RZP_100',
              amount: 149900,
              currency: 'INR',
              status: 'failed',
              method: 'card',
              error_code: 'BAD_REQUEST_ERROR',
              error_description: 'Authentication declined',
            },
          },
        },
      },
      { eventId: 'evt_fail_1' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledWith(
      'record_non_captured_payment_state',
      expect.objectContaining({
        p_new_status: 'failed',
        p_razorpay_payment_id: 'pay_FAIL_1',
        p_error_code: 'BAD_REQUEST_ERROR',
      })
    );
    expect(webhookRows[0].processing_status).toBe('processed');
  });

  it('4. handles payment.authorized without prematurely marking order captured/paid', async () => {
    const { admin, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest(
      {
        event: 'payment.authorized',
        payload: {
          payment: {
            entity: {
              id: 'pay_AUTH_1',
              order_id: 'order_RZP_100',
              amount: 149900,
              currency: 'INR',
              status: 'authorized',
              method: 'netbanking',
            },
          },
        },
      },
      { eventId: 'evt_auth_1' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledWith(
      'record_non_captured_payment_state',
      expect.objectContaining({
        p_new_status: 'authorized',
        p_razorpay_payment_id: 'pay_AUTH_1',
      })
    );
  });

  it('5. deduplicates repeat webhook deliveries with same event_id', async () => {
    const { admin, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const payload = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_DUP_1',
            order_id: 'order_RZP_100',
            amount: 149900,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    };

    const res1 = await handleRazorpayWebhook(makeWebhookRequest(payload, { eventId: 'evt_dup_1' }), {
      getConfig: defaultConfig,
      getAdmin: () => admin,
    });
    const res2 = await handleRazorpayWebhook(makeWebhookRequest(payload, { eventId: 'evt_dup_1' }), {
      getConfig: defaultConfig,
      getAdmin: () => admin,
    });

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(await res2.json()).toEqual({ received: true, duplicate: true });
    expect(rpcSpy).toHaveBeenCalledTimes(1);
  });

  it('6. prevents concurrent duplicate webhook deliveries from calling confirm_online_payment twice', async () => {
    let releaseRpc;
    let markRpcEntered;
    const rpcEntered = new Promise((resolve) => {
      markRpcEntered = resolve;
    });
    const rpcBarrier = new Promise((resolve) => {
      releaseRpc = resolve;
    });
    const { admin, rpcSpy } = createMockSupabaseAdmin({
      attempts: [baseAttempt],
      rpcHandler: async (fnName) => {
        if (fnName === 'confirm_online_payment') {
          markRpcEntered();
          await rpcBarrier;
        }
        return { data: { ok: true }, error: null };
      },
    });

    const payload = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_RACE_1',
            order_id: 'order_RZP_100',
            amount: 149900,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    };

    const p1 = handleRazorpayWebhook(makeWebhookRequest(payload, { eventId: 'evt_race_1' }), {
      getConfig: defaultConfig,
      getAdmin: () => admin,
    });

    // Wait until worker 1 is actively inside confirm_online_payment (processing_status = 'received')
    await rpcEntered;

    const res2 = await handleRazorpayWebhook(makeWebhookRequest(payload, { eventId: 'evt_race_1' }), {
      getConfig: defaultConfig,
      getAdmin: () => admin,
    });
    expect(res2.status).toBe(409);

    releaseRpc();
    const res1 = await p1;
    expect(res1.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledTimes(1);
  });

  it('7. rejects incorrect paise amount (422) and marks webhook failed without confirming payment', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest(
      {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_AMT_BAD',
              order_id: 'order_RZP_100',
              amount: 100,
              currency: 'INR',
              status: 'captured',
            },
          },
        },
      },
      { eventId: 'evt_amt_bad' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(422);
    expect(rpcSpy).not.toHaveBeenCalled();
    expect(webhookRows[0].processing_status).toBe('failed');
  });

  it('8. rejects incorrect currency (422) and never confirms payment', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest(
      {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_CURR_BAD',
              order_id: 'order_RZP_100',
              amount: 149900,
              currency: 'USD',
              status: 'captured',
            },
          },
        },
      },
      { eventId: 'evt_curr_bad' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(422);
    expect(rpcSpy).not.toHaveBeenCalled();
    expect(webhookRows[0].processing_status).toBe('failed');
  });

  it('9. marks unknown payment attempt cleanly as ignored (200)', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({ attempts: [baseAttempt] });
    const req = makeWebhookRequest(
      {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_UNKNOWN_1',
              order_id: 'order_UNKNOWN_999',
              amount: 149900,
              currency: 'INR',
              status: 'captured',
            },
          },
        },
      },
      { eventId: 'evt_unknown_1' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ received: true, ignored: true });
    expect(rpcSpy).not.toHaveBeenCalled();
    expect(webhookRows[0].processing_status).toBe('ignored');
  });

  it('10. processes refund.processed for matching payment transaction', async () => {
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({
      transactions: [
        {
          id: 'tx_100',
          order_id: 'ord_1',
          provider: 'razorpay',
          environment: 'test',
          razorpay_payment_id: 'pay_REF_1',
          amount_paise: 149900,
          currency: 'INR',
        },
      ],
    });

    const req = makeWebhookRequest(
      {
        event: 'refund.processed',
        payload: {
          refund: {
            entity: {
              id: 'rfnd_100',
              payment_id: 'pay_REF_1',
              amount: 50000,
              currency: 'INR',
              notes: { reason: 'Partial return' },
            },
          },
        },
      },
      { eventId: 'evt_ref_ok' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledWith(
      'record_payment_refund',
      expect.objectContaining({
        p_payment_transaction_id: 'tx_100',
        p_razorpay_refund_id: 'rfnd_100',
        p_amount_paise: 50000,
        p_status: 'processed',
      })
    );
    expect(webhookRows[0].processing_status).toBe('processed');
  });

  it('11. processes refund.failed cleanly without falsely treating it as processed refund', async () => {
    const { admin, rpcSpy } = createMockSupabaseAdmin({
      transactions: [
        {
          id: 'tx_101',
          order_id: 'ord_1',
          provider: 'razorpay',
          environment: 'test',
          razorpay_payment_id: 'pay_REF_2',
          amount_paise: 149900,
          currency: 'INR',
        },
      ],
    });

    const req = makeWebhookRequest(
      {
        event: 'refund.failed',
        payload: {
          refund: {
            entity: {
              id: 'rfnd_fail_1',
              payment_id: 'pay_REF_2',
              amount: 50000,
              currency: 'INR',
            },
          },
        },
      },
      { eventId: 'evt_ref_fail' }
    );

    const res = await handleRazorpayWebhook(req, { getConfig: defaultConfig, getAdmin: () => admin });
    expect(res.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledWith(
      'record_payment_refund',
      expect.objectContaining({
        p_payment_transaction_id: 'tx_101',
        p_razorpay_refund_id: 'rfnd_fail_1',
        p_status: 'failed',
      })
    );
  });

  it('12. returns 500, records failed state, and allows safe retry when DB RPC fails', async () => {
    let shouldFail = true;
    const { admin, webhookRows, rpcSpy } = createMockSupabaseAdmin({
      attempts: [baseAttempt],
      rpcHandler: async () => {
        if (shouldFail) {
          return { data: null, error: { message: 'deadlock detected in confirm_online_payment' } };
        }
        return { data: { ok: true }, error: null };
      },
    });

    const payload = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_RPC_ERR',
            order_id: 'order_RZP_100',
            amount: 149900,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    };

    const failRes = await handleRazorpayWebhook(makeWebhookRequest(payload, { eventId: 'evt_rpc_retry' }), {
      getConfig: defaultConfig,
      getAdmin: () => admin,
    });
    expect(failRes.status).toBe(500);
    expect(webhookRows[0].processing_status).toBe('failed');
    expect(webhookRows[0].retry_count).toBe(0);

    // Retry succeeds cleanly and increments retry_count
    shouldFail = false;
    const retryRes = await handleRazorpayWebhook(makeWebhookRequest(payload, { eventId: 'evt_rpc_retry' }), {
      getConfig: defaultConfig,
      getAdmin: () => admin,
    });
    expect(retryRes.status).toBe(200);
    expect(await retryRes.json()).toEqual({ received: true, processed: true });
    expect(webhookRows[0].processing_status).toBe('processed');
    expect(webhookRows[0].retry_count).toBe(1);
    expect(rpcSpy).toHaveBeenCalledTimes(2);
  });
});
