import { logAdminAction, requireClient, unwrap } from './baseService';

export const shippingService = {
  async listAll() {
    const client = requireClient();
    const [zonesRes, rulesRes, shipmentsRes] = await Promise.all([
      client.from('shipping_zones').select('*').order('name'),
      client.from('shipping_rules').select('*, shipping_zones(name, code)').order('created_at', { ascending: false }),
      client.from('shipments').select('*, orders(order_number, customer_name_snapshot)').order('created_at', { ascending: false }).limit(30),
    ]);
    return {
      zones: unwrap(zonesRes),
      rules: unwrap(rulesRes),
      shipments: unwrap(shipmentsRes),
    };
  },
  async saveZone(payload) {
    const client = requireClient();
    const op = payload.id
      ? client.from('shipping_zones').update(payload).eq('id', payload.id).select().single()
      : client.from('shipping_zones').insert(payload).select().single();
    const data = unwrap(await op);
    await logAdminAction('shipping_zone.save', 'shipping_zones', data.id, `Saved shipping zone ${data.code}`);
    return data;
  },
  async saveRule(payload) {
    const client = requireClient();
    const op = payload.id
      ? client.from('shipping_rules').update(payload).eq('id', payload.id).select().single()
      : client.from('shipping_rules').insert(payload).select().single();
    const data = unwrap(await op);
    await logAdminAction('shipping_rule.save', 'shipping_rules', data.id, `Saved shipping rule (${data.delivery_method})`);
    return data;
  },
  async updateShipment(id, patch) {
    const client = requireClient();
    const data = unwrap(await client.from('shipments').update(patch).eq('id', id).select().single());
    await logAdminAction('shipment.update', 'shipments', id, `Updated shipment ${id} to ${patch.status}`);
    return data;
  },
};
