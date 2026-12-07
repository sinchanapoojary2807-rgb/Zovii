import { requireClient, unwrap } from './baseService';

export const customerAccountService = {
  async ensureProfile() {
    const client = requireClient();
    return unwrap(await client.rpc('ensure_customer_profile'));
  },

  async updateProfile(customerId, { full_name, phone }) {
    const client = requireClient();
    return unwrap(
      await client
        .from('customer_profiles')
        .update({ full_name: full_name.trim(), phone: phone.trim() || null })
        .eq('id', customerId)
        .select()
        .single()
    );
  },

  async listAddresses(customerId) {
    const client = requireClient();
    return unwrap(
      await client
        .from('customer_addresses')
        .select('*')
        .eq('customer_id', customerId)
        .order('is_default_shipping', { ascending: false })
        .order('created_at', { ascending: false })
    );
  },

  async saveAddress(customerId, payload) {
    const client = requireClient();
    if (payload.is_default_shipping) {
      await client.from('customer_addresses').update({ is_default_shipping: false }).eq('customer_id', customerId);
    }
    if (payload.is_default_billing) {
      await client.from('customer_addresses').update({ is_default_billing: false }).eq('customer_id', customerId);
    }
    const op = payload.id
      ? client.from('customer_addresses').update(payload).eq('id', payload.id).select().single()
      : client.from('customer_addresses').insert({ ...payload, customer_id: customerId }).select().single();
    return unwrap(await op);
  },

  async deleteAddress(id) {
    const client = requireClient();
    unwrap(await client.from('customer_addresses').delete().eq('id', id));
  },

  async listMyOrders(customerId) {
    const client = requireClient();
    return unwrap(
      await client
        .from('orders')
        .select('*, order_items(id, product_name_snapshot, quantity, line_total)')
        .eq('customer_id', customerId)
        .order('placed_at', { ascending: false })
    );
  },

  async getMyOrderDetail(orderId) {
    const client = requireClient();
    const [orderRes, itemsRes, historyRes, shipRes, payRes, refundRes, invRes] = await Promise.all([
      client.from('orders').select('*').eq('id', orderId).maybeSingle(),
      client.from('order_items').select('*').eq('order_id', orderId).order('created_at'),
      client.from('order_status_history').select('*').eq('order_id', orderId).order('created_at', { ascending: true }),
      client.from('shipments').select('*').eq('order_id', orderId),
      client.from('payment_transactions').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
      client.from('payment_refunds').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
      client
        .from('invoices')
        .select('*, invoice_items(*), invoice_tax_breakdowns(*)')
        .eq('order_id', orderId)
        .neq('status', 'cancelled')
        .order('created_at', { ascending: false }),
    ]);
    return {
      order: unwrap(orderRes),
      items: unwrap(itemsRes),
      history: unwrap(historyRes),
      shipments: unwrap(shipRes),
      payments: payRes.error ? [] : (payRes.data || []),
      refunds: refundRes.error ? [] : (refundRes.data || []),
      invoices: invRes.error ? [] : (invRes.data || []),
    };
  },

  async listMyReviews(userId) {
    const client = requireClient();
    return unwrap(
      await client
        .from('reviews')
        .select('*, products(id, name, slug)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
    );
  },

  async checkDeliveredPurchase(customerId, productId) {
    const client = requireClient();
    const { data } = await client
      .from('orders')
      .select('id, order_items!inner(product_id)')
      .eq('customer_id', customerId)
      .eq('order_status', 'delivered')
      .eq('order_items.product_id', productId)
      .limit(1);
    return Array.isArray(data) && data.length > 0;
  },

  async submitReview({ productId, rating, title, body }) {
    const client = requireClient();
    return unwrap(
      await client.rpc('submit_product_review', {
        p_product_id: productId,
        p_rating: Number(rating),
        p_title: title,
        p_body: body,
      })
    );
  },

  async deleteMyReview(reviewId) {
    const client = requireClient();
    unwrap(await client.from('reviews').delete().eq('id', reviewId));
  },
};
