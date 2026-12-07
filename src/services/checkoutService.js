import { requireClient, unwrap } from './baseService';

export const checkoutService = {
  async getCheckoutPreferences() {
    const client = requireClient();
    const { data } = await client
      .from('website_settings')
      .select('shopping_config')
      .limit(1)
      .maybeSingle();
    const cfg = data?.shopping_config || {};
    return {
      codEnabled: cfg.cod_enabled ?? true,
      onlinePaymentsEnabled: cfg.online_payments_enabled ?? true,
      minOrderAmount: Number(cfg.min_order_amount || 0),
    };
  },

  async validateCheckout({ shippingAddressId = null, deliveryMethod = 'standard', couponCode = '' } = {}) {
    const client = requireClient();
    return unwrap(
      await client.rpc('validate_checkout_summary', {
        p_shipping_address_id: shippingAddressId || null,
        p_delivery_method: deliveryMethod || 'standard',
        p_coupon_code: couponCode?.trim() || null,
      })
    );
  },

  async placeOrder({
    shippingAddressId,
    billingAddressId = null,
    deliveryMethod = 'standard',
    couponCode = '',
    paymentMethod = 'cod',
    idempotencyKey,
  }) {
    const client = requireClient();
    return unwrap(
      await client.rpc('place_customer_order', {
        p_shipping_address_id: shippingAddressId,
        p_billing_address_id: billingAddressId || shippingAddressId,
        p_delivery_method: deliveryMethod,
        p_coupon_code: couponCode?.trim() || null,
        p_payment_method: paymentMethod,
        p_idempotency_key: idempotencyKey,
      })
    );
  },
};
