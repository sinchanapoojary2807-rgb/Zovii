/**
 * Trusted Razorpay REST & Cryptographic Verification Helpers (Edge Functions Only).
 * Never expose RAZORPAY_KEY_SECRET or RAZORPAY_WEBHOOK_SECRET outside Edge Functions.
 */

export function getRazorpayConfig() {
  const keyId = (Deno.env.get('RAZORPAY_KEY_ID') || '').trim();
  const keySecret = (Deno.env.get('RAZORPAY_KEY_SECRET') || '').trim();
  const webhookSecret = (Deno.env.get('RAZORPAY_WEBHOOK_SECRET') || '').trim();
  const explicitMode = (Deno.env.get('RAZORPAY_MODE') || '').trim().toLowerCase();
  const environment: 'test' | 'live' =
    explicitMode === 'live' || keyId.startsWith('rzp_live_') ? 'live' : 'test';

  return { keyId, keySecret, webhookSecret, environment };
}

export async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const cleanA = (a || '').trim().toLowerCase();
  const cleanB = (b || '').trim().toLowerCase();
  if (!cleanA || !cleanB || cleanA.length !== cleanB.length) return false;
  let diff = 0;
  for (let i = 0; i < cleanA.length; i += 1) {
    diff |= cleanA.charCodeAt(i) ^ cleanB.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyCheckoutSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  receivedSignature: string,
  keySecret: string
): Promise<boolean> {
  if (!razorpayOrderId || !razorpayPaymentId || !receivedSignature || !keySecret) return false;
  const expected = await hmacSha256Hex(`${razorpayOrderId}|${razorpayPaymentId}`, keySecret);
  return timingSafeEqualHex(expected, receivedSignature);
}

export async function verifyWebhookSignature(
  rawBody: string,
  receivedSignature: string,
  webhookSecret: string
): Promise<boolean> {
  if (!rawBody || !receivedSignature || !webhookSecret) return false;
  const expected = await hmacSha256Hex(rawBody, webhookSecret);
  return timingSafeEqualHex(expected, receivedSignature);
}

export async function razorpayApiRequest<T = Record<string, unknown>>(
  path: string,
  {
    method = 'GET',
    body,
    keyId,
    keySecret,
  }: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    keyId: string;
    keySecret: string;
  }
): Promise<T> {
  if (!keyId || !keySecret) {
    throw new Error('Razorpay gateway credentials are not configured.');
  }
  const auth = btoa(`${keyId}:${keySecret}`);
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = payload?.error?.description || payload?.message || `Razorpay API error (${res.status})`;
    throw new Error(errMsg);
  }
  return payload as T;
}
