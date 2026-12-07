import { listPaginated, logAdminAction, requireClient, unwrap } from './baseService';

export const orderService = {
  async list({ page = 1, pageSize = 15, search = '', orderStatus = '', paymentStatus = '' } = {}) {
    return listPaginated('orders', {
      page,
      pageSize,
      orderBy: 'placed_at',
      ascending: false,
      applyFilters: (q) => {
        let query = q;
        if (search) {
          query = query.or(
            `order_number.ilike.%${search}%,customer_name_snapshot.ilike.%${search}%,customer_email_snapshot.ilike.%${search}%`
          );
        }
        if (orderStatus) query = query.eq('order_status', orderStatus);
        if (paymentStatus) query = query.eq('payment_status', paymentStatus);
        return query;
      },
    });
  },
  async getDetail(id) {
    const client = requireClient();
    const [orderRes, itemsRes, historyRes, shipmentsRes, paymentsRes, refundsRes, invoicesRes] = await Promise.all([
      client.from('orders').select('*').eq('id', id).single(),
      client.from('order_items').select('*').eq('order_id', id).order('created_at'),
      client
        .from('order_status_history')
        .select('*, profiles:changed_by(full_name, email)')
        .eq('order_id', id)
        .order('created_at', { ascending: false }),
      client.from('shipments').select('*').eq('order_id', id),
      client.from('payment_transactions').select('*').eq('order_id', id).order('created_at', { ascending: false }),
      client.from('payment_refunds').select('*').eq('order_id', id).order('created_at', { ascending: false }),
      client.from('invoices').select('*').eq('order_id', id).order('created_at', { ascending: false }),
    ]);
    return {
      order: unwrap(orderRes),
      items: unwrap(itemsRes),
      history: unwrap(historyRes),
      shipments: unwrap(shipmentsRes),
      payments: paymentsRes.error ? [] : (paymentsRes.data || []),
      refunds: refundsRes.error ? [] : (refundsRes.data || []),
      invoices: invoicesRes.error ? [] : (invoicesRes.data || []),
    };
  },
  async updateStatuses(id, { previousOrderStatus, order_status, payment_status, fulfilment_status, cancellation_reason, note }) {
    const client = requireClient();
    const patch = {
      order_status,
      payment_status,
      fulfilment_status,
      ...(order_status === 'cancelled'
        ? { cancellation_reason: cancellation_reason || note || 'Cancelled by administrator', cancelled_at: new Date().toISOString() }
        : {}),
    };
    const data = unwrap(await client.from('orders').update(patch).eq('id', id).select().single());
    await client.from('order_status_history').insert({
      order_id: id,
      status_category: 'order',
      previous_status: previousOrderStatus,
      new_status: order_status,
      note: note || cancellation_reason || `Updated order=${order_status}, payment=${payment_status}, fulfilment=${fulfilment_status}`,
    });
    await logAdminAction('order.update', 'orders', id, `Updated order ${data.order_number} to ${order_status}`);
    return data;
  },
  async saveShipment(payload) {
    const client = requireClient();
    const op = payload.id
      ? client.from('shipments').update(payload).eq('id', payload.id).select().single()
      : client.from('shipments').insert(payload).select().single();
    const data = unwrap(await op);
    await logAdminAction('shipment.save', 'shipments', data.id, `Updated shipment tracking ${data.tracking_number || 'pending'} (${data.status})`);
    return data;
  },
};
