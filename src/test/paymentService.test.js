import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  STORAGE_BUCKET: 'zovi-assets',
  supabase: {
    auth: {
      getSession: mockState.getSession,
      refreshSession: mockState.refreshSession,
    },
    functions: {
      invoke: mockState.invoke,
    },
  },
  normalizeSupabaseError: (e, fallback) => ({
    code: e?.code || 'ERR',
    message: e?.message || fallback,
    isSchemaMissing: false,
    isPermissionDenied: false,
  }),
}));

import { paymentService } from '../services/paymentService';

describe('paymentService Edge Function invocation & error diagnostics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated Razorpay checkout attempts cleanly before invoking Edge Function', async () => {
    mockState.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockState.refreshSession.mockResolvedValue({ data: { session: null }, error: null });

    await expect(paymentService.createRazorpayOrder({ shippingAddressId: 'addr-1' })).rejects.toThrow(
      /sign in again/i
    );
    expect(mockState.invoke).not.toHaveBeenCalled();
  });

  it('forwards fresh user Authorization Bearer header and returns verified gateway payload', async () => {
    mockState.getSession.mockResolvedValue({
      data: { session: { access_token: 'jwt_user_token_123' } },
      error: null,
    });
    mockState.invoke.mockResolvedValue({
      data: {
        keyId: 'rzp_test_key',
        razorpayOrderId: 'order_Test123',
        amountPaise: 149900,
        orderId: 'ord-uuid-1',
      },
      error: null,
    });

    const res = await paymentService.createRazorpayOrder({ shippingAddressId: 'addr-1' });
    expect(res.razorpayOrderId).toBe('order_Test123');
    expect(mockState.invoke).toHaveBeenCalledWith('create-razorpay-order', {
      body: { shippingAddressId: 'addr-1' },
      headers: { Authorization: 'Bearer jwt_user_token_123' },
    });
  });

  it('surfaces FunctionsFetchError diagnostics without hiding Edge Function reachability failures', async () => {
    mockState.getSession.mockResolvedValue({
      data: { session: { access_token: 'jwt_user_token_123' } },
      error: null,
    });
    mockState.invoke.mockResolvedValue({
      data: null,
      error: {
        name: 'FunctionsFetchError',
        message: 'Failed to send a request to the Edge Function',
      },
    });

    await expect(paymentService.createRazorpayOrder({ shippingAddressId: 'addr-1' })).rejects.toThrow(
      /Failed to send a request to the Edge Function.*create-razorpay-order/
    );
  });

  it('unwraps backend JSON error body cleanly on HTTP errors', async () => {
    mockState.getSession.mockResolvedValue({
      data: { session: { access_token: 'jwt_user_token_123' } },
      error: null,
    });
    mockState.invoke.mockResolvedValue({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          json: async () => ({ error: 'Razorpay gateway keys are not configured on Supabase Edge Functions yet.' }),
        },
      },
    });

    await expect(paymentService.createRazorpayOrder({ shippingAddressId: 'addr-1' })).rejects.toThrow(
      'Razorpay gateway keys are not configured on Supabase Edge Functions yet.'
    );
  });
});
