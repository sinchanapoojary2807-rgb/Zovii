import { listPaginated, logAdminAction, requireClient, unwrap } from './baseService';

export const customerService = {
  async list({ page = 1, pageSize = 15, search = '', status = '' } = {}) {
    return listPaginated('customer_profiles', {
      select: '*, orders(id, grand_total, placed_at, order_status)',
      page,
      pageSize,
      orderBy: 'registered_at',
      ascending: false,
      applyFilters: (q) => {
        let query = q;
        if (search) query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,customer_code.ilike.%${search}%`);
        if (status) query = query.eq('status', status);
        return query;
      },
    });
  },
  async getDetail(id) {
    const client = requireClient();
    const [profileRes, addressesRes, ordersRes] = await Promise.all([
      client.from('customer_profiles').select('*').eq('id', id).single(),
      client.from('customer_addresses').select('*').eq('customer_id', id).order('is_default_shipping', { ascending: false }),
      client
        .from('orders')
        .select('id, order_number, order_status, payment_status, grand_total, placed_at')
        .eq('customer_id', id)
        .order('placed_at', { ascending: false }),
    ]);
    return {
      customer: unwrap(profileRes),
      addresses: unwrap(addressesRes),
      orders: unwrap(ordersRes),
    };
  },
  async updateStatus(id, status, notes) {
    const client = requireClient();
    const data = unwrap(
      await client.from('customer_profiles').update({ status, notes }).eq('id', id).select().single()
    );
    await logAdminAction('customer.update', 'customer_profiles', id, `Updated customer ${data.customer_code} status to ${status}`);
    return data;
  },
};
