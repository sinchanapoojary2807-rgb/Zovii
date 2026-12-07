import { logAdminAction, requireClient, unwrap } from './baseService';

export const taxService = {
  async listAll() {
    const client = requireClient();
    const [categoriesRes, ratesRes, configsRes, invoicesRes] = await Promise.all([
      client.from('tax_categories').select('*').order('name'),
      client.from('tax_rates').select('*, tax_categories(name, code)').order('created_at', { ascending: false }),
      client.from('tax_configurations').select('*').order('created_at'),
      client.from('invoices').select('id, invoice_number, status, supply_type, grand_total, tax_total, issued_at, orders(order_number)').order('created_at', { ascending: false }).limit(25),
    ]);
    return {
      categories: unwrap(categoriesRes),
      rates: unwrap(ratesRes),
      configurations: unwrap(configsRes),
      invoices: unwrap(invoicesRes),
    };
  },
  async saveTaxCategory(payload) {
    const client = requireClient();
    const op = payload.id
      ? client.from('tax_categories').update(payload).eq('id', payload.id).select().single()
      : client.from('tax_categories').insert(payload).select().single();
    const data = unwrap(await op);
    await logAdminAction('tax_category.save', 'tax_categories', data.id, `Saved tax category ${data.code}`);
    return data;
  },
  async saveTaxRate(payload) {
    const client = requireClient();
    const op = payload.id
      ? client.from('tax_rates').update(payload).eq('id', payload.id).select().single()
      : client.from('tax_rates').insert(payload).select().single();
    const data = unwrap(await op);
    await logAdminAction('tax_rate.save', 'tax_rates', data.id, `Saved tax rate HSN ${data.hsn_code || 'N/A'}`);
    return data;
  },
  async saveTaxConfig(id, payload) {
    const client = requireClient();
    const data = unwrap(await client.from('tax_configurations').update(payload).eq('id', id).select().single());
    await logAdminAction('tax_config.update', 'tax_configurations', id, `Updated GST configuration ${data.config_name}`);
    return data;
  },
};
