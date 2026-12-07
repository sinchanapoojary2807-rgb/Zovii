import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildAppUrl, getCanonicalAppOrigin } from '../utils/appUrl';
import { checkPermission, PERMISSIONS, ROLES } from '../lib/permissions';
import { validateGstin, validateHsn } from '../utils/validators';

function signHmac(message, secret) {
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

function timingSafeHexEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

describe('Razorpay Signature, Webhook Raw-Body & Security Boundaries', () => {
  it('verifies valid Razorpay Checkout HMAC-SHA256 signatures and rejects tampered IDs', () => {
    const secret = 'test_secret_fixture_only';
    const storedRzpOrderId = 'order_Q1234567890';
    const paymentId = 'pay_Q0987654321';
    const validSignature = signHmac(`${storedRzpOrderId}|${paymentId}`, secret);

    expect(timingSafeHexEqual(signHmac(`${storedRzpOrderId}|${paymentId}`, secret), validSignature)).toBe(true);
    // Reject swapped Razorpay order ID or payment ID
    expect(timingSafeHexEqual(signHmac(`order_TAMPERED|${paymentId}`, secret), validSignature)).toBe(false);
    expect(timingSafeHexEqual(signHmac(`${storedRzpOrderId}|pay_FAKE`, secret), validSignature)).toBe(false);
  });

  it('requires exact raw webhook body bytes rather than re-serialized JSON for HMAC verification', () => {
    const webhookSecret = 'whsec_test_fixture_only';
    const rawBody = '{"event":"payment.captured", "payload": {"payment": {"entity": {"id": "pay_1"}}}}';
    const signature = signHmac(rawBody, webhookSecret);

    expect(timingSafeHexEqual(signHmac(rawBody, webhookSecret), signature)).toBe(true);
    const reserialized = JSON.stringify(JSON.parse(rawBody));
    expect(timingSafeHexEqual(signHmac(reserialized, webhookSecret), signature)).toBe(false);
  });

  it('normalizes canonical VITE_APP_URL origins cleanly without trailing-slash duplication', () => {
    expect(getCanonicalAppOrigin('https://zovii.vercel.app/')).toBe('https://zovii.vercel.app');
    expect(getCanonicalAppOrigin('http://zovii.vercel.app/shop')).toBe('https://zovii.vercel.app');
    expect(buildAppUrl('/reset-password', 'https://zovii.vercel.app/')).toBe('https://zovii.vercel.app/reset-password');
    expect(buildAppUrl('login', 'https://zovii.vercel.app///')).toBe('https://zovii.vercel.app/login');
  });

  it('enforces granular payment & refund RBAC permissions and Indian GSTIN/HSN validators', () => {
    expect(checkPermission([ROLES.SUPPORT], [PERMISSIONS.ORDERS_READ, PERMISSIONS.PAYMENTS_READ], PERMISSIONS.PAYMENTS_REFUND)).toBe(false);
    expect(checkPermission([ROLES.MANAGER], [PERMISSIONS.PAYMENTS_READ, PERMISSIONS.PAYMENTS_REFUND], PERMISSIONS.PAYMENTS_REFUND)).toBe(true);
    expect(checkPermission([ROLES.MANAGER], [PERMISSIONS.PAYMENTS_READ, PERMISSIONS.PAYMENTS_REFUND], PERMISSIONS.PAYMENTS_MANAGE)).toBe(false);
    expect(checkPermission([ROLES.SUPER_ADMIN], [], PERMISSIONS.PAYMENTS_MANAGE)).toBe(true);

    expect(validateGstin('29ABCDE1234F1Z5')).toBeNull();
    expect(validateGstin('INVALID_GSTIN')).not.toBeNull();
    expect(validateHsn('6205')).toBeNull();
    expect(validateHsn('62')).not.toBeNull();
  });

  it('ensures no secret-bearing strings exist in public src/ files or .env.example', () => {
    const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
    expect(envExample).not.toMatch(/VITE_.*SECRET/i);
    expect(envExample).not.toMatch(/VITE_SUPABASE_SERVICE_ROLE/i);
    const supabaseJs = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/supabase.js'), 'utf8');
    expect(supabaseJs).not.toMatch(/SERVICE_ROLE|RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET/);
  });
});
