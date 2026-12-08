import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { requireClient, unwrap } from './baseService';

let rzpLoaderPromise = null;

export function loadRazorpayCheckout() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (rzpLoaderPromise) return rzpLoaderPromise;

  rzpLoaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay));
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay Checkout script.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error('Razorpay SDK loaded without initializing window.Razorpay.'));
    };
    script.onerror = () => {
      rzpLoaderPromise = null;
      reject(new Error('Unable to load Razorpay Checkout. Check network connection.'));
    };
    document.body.appendChild(script);
  });
  return rzpLoaderPromise;
}

async function getFreshAccessToken(client) {
  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  if (sessionErr) {
    throw new Error('Could not verify your login session. Please sign in again.');
  }
  let session = sessionData?.session;
  if (!session?.access_token) {
    const { data: refreshed } = await client.auth.refreshSession().catch(() => ({ data: null }));
    session = refreshed?.session;
  }
  if (!session?.access_token) {
    throw new Error('Please sign in again before completing your payment.');
  }
  return session.access_token;
}

async function invokeFunction(name, body) {
  const client = requireClient();
  const accessToken = await getFreshAccessToken(client);
  const { data, error } = await client.functions.invoke(name, {
    body,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) {
    let detailed = error.message || `Function ${name} failed`;
    try {
      const ctxBody = await error.context?.json?.();
      if (ctxBody?.error) detailed = ctxBody.error;
    } catch {
      // response body may not be JSON (e.g. 404/CORS preflight failure)
    }
    if (error.name === 'FunctionsFetchError' || detailed.includes('Failed to send a request to the Edge Function')) {
      const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
      const diagHint = baseUrl
        ? `Edge Function "${name}" could not be reached (${baseUrl}/functions/v1/${name}). Verify it is deployed and CORS is allowed.`
        : `Edge Function "${name}" could not be reached. Verify Supabase Edge Functions are deployed.`;
      detailed = import.meta.env.DEV ? `${detailed} — ${diagHint}` : `${detailed}. ${diagHint}`;
    }
    throw new Error(detailed);
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

export const paymentService = {
  async createRazorpayOrder(payload) {
    const res = await invokeFunction('create-razorpay-order', payload);
    if (!res?.keyId || !res?.razorpayOrderId) {
      throw new Error('Payment gateway returned an incomplete Razorpay order response.');
    }
    return res;
  },

  verifyRazorpayPayment(payload) {
    return invokeFunction('verify-razorpay-payment', payload);
  },

  initiateRefund(payload) {
    return invokeFunction('create-razorpay-refund', payload);
  },

  reconcilePayments(limit = 20) {
    return invokeFunction('reconcile-razorpay-payments', { limit });
  },

  async listTransactions({ page = 1, pageSize = 15, search = '', status = '' } = {}) {
    const client = requireClient();
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    let q = client
      .from('payment_transactions')
      .select('*, orders(id, order_number, customer_name_snapshot, customer_email_snapshot), payment_refunds(*)', {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (status) q = q.eq('status', status);
    if (search) {
      q = q.or(`razorpay_payment_id.ilike.%${search}%,razorpay_order_id.ilike.%${search}%,method.ilike.%${search}%`);
    }

    const res = await q;
    if (res.error) {
      const msg = (res.error.message || '').toLowerCase();
      const missingTable =
        res.error.code === '42P01' ||
        res.error.code === 'PGRST205' ||
        msg.includes('could not find the table') ||
        msg.includes('does not exist');
      if (missingTable) {
        const ordRes = await client
          .from('orders')
          .select('id, order_number, customer_name_snapshot, customer_email_snapshot, payment_status, payment_method_label, grand_total, placed_at')
          .order('placed_at', { ascending: false })
          .limit(30);
        return {
          items: [],
          total: 0,
          page,
          pageSize,
          schemaPending: true,
          fallbackOrders: ordRes.error ? [] : (ordRes.data || []),
        };
      }
    }
    return {
      items: unwrap(res),
      total: res.count || 0,
      page,
      pageSize,
      schemaPending: false,
      fallbackOrders: [],
    };
  },

  async listWebhookEvents(limit = 30) {
    const client = requireClient();
    return unwrap(
      await client
        .from('payment_webhook_events')
        .select('*')
        .order('received_at', { ascending: false })
        .limit(limit)
    );
  },

  async getIntegrationDiagnostics() {
    const publicKeyId = (import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
    const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const webhookUrl = supabaseUrl ? `${supabaseUrl}/functions/v1/razorpay-webhook` : '';

    let latestWebhook = null;
    if (isSupabaseConfigured && supabase) {
      try {
        const { data } = await supabase
          .from('payment_webhook_events')
          .select('event_id, event_type, processing_status, received_at, environment')
          .order('received_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        latestWebhook = data || null;
      } catch {
        latestWebhook = null;
      }
    }

    return {
      publicKeyId: publicKeyId ? `${publicKeyId.slice(0, 12)}...` : 'Not set in VITE_RAZORPAY_KEY_ID',
      mode: publicKeyId.startsWith('rzp_live_') ? 'live' : publicKeyId ? 'test' : 'server_managed',
      webhookUrl,
      latestWebhook,
    };
  },
};
