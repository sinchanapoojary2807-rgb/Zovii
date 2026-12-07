import { requireClient, unwrap } from './baseService';

export const checkoutService = {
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
