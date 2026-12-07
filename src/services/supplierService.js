import { listPaginated, logAdminAction, requireClient, unwrap } from './baseService';

export const supplierService = {
  async list({ page = 1, pageSize = 15, search = '' } = {}) {
    return listPaginated('suppliers', {
      page,
      pageSize,
      orderBy: 'name',
      ascending: true,
      applyFilters: (q) =>
        search ? q.or(`name.ilike.%${search}%,supplier_code.ilike.%${search}%,business_name.ilike.%${search}%`) : q,
    });
  },
  async create(payload) {
    const client = requireClient();
    const data = unwrap(await client.from('suppliers').insert(payload).select().single());
    await logAdminAction('supplier.create', 'suppliers', data.id, `Created supplier ${data.name}`);
    return data;
  },
  async update(id, payload) {
    const client = requireClient();
    const data = unwrap(await client.from('suppliers').update(payload).eq('id', id).select().single());
    await logAdminAction('supplier.update', 'suppliers', data.id, `Updated supplier ${data.name}`);
    return data;
  },
  async listPurchaseOrders() {
    const client = requireClient();
    return unwrap(
      await client
        .from('purchase_orders')
        .select('*, suppliers(name, supplier_code), warehouses(name, code), purchase_order_items(*, product_variants(sku, title, products(name)))')
        .order('created_at', { ascending: false })
        .limit(50)
    );
  },
  async createPurchaseOrder(payload, items = []) {
    const client = requireClient();
    const poNumber = unwrap(await client.rpc('next_sequence_number', { p_seq_key: 'purchase_order' }));
    const data = unwrap(
      await client.from('purchase_orders').insert({ ...payload, po_number: poNumber }).select().single()
    );
    if (items.length > 0) {
      const poItems = items.map((it) => ({
        purchase_order_id: data.id,
        variant_id: it.variant_id,
        quantity_ordered: Number(it.quantity_ordered),
        unit_cost: Number(it.unit_cost),
        line_total: Number(it.quantity_ordered) * Number(it.unit_cost),
      }));
      unwrap(await client.from('purchase_order_items').insert(poItems));
    }
    await logAdminAction('purchase_order.create', 'purchase_orders', data.id, `Created PO ${data.po_number}`);
    return data;
  },
  async updatePurchaseOrderStatus(poId, status) {
    const client = requireClient();
    const data = unwrap(await client.from('purchase_orders').update({ status }).eq('id', poId).select().single());
    await logAdminAction('purchase_order.status', 'purchase_orders', poId, `Updated PO ${data.po_number} to ${status}`);
    return data;
  },
  async receivePoItem({ poItemId, quantity, note }) {
    const client = requireClient();
    return unwrap(
      await client.rpc('receive_purchase_order_item', {
        p_po_item_id: poItemId,
        p_receive_qty: Number(quantity),
        p_note: note || 'Received against PO',
      })
    );
  },
};
