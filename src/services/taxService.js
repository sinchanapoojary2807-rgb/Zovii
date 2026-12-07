import { logAdminAction, requireClient, unwrap } from './baseService';

export const taxService = {
  async listAll() {
    const client = requireClient();
    const [categoriesRes, ratesRes, configsRes, invoicesRes, creditNotesRes] = await Promise.all([
      client.from('tax_categories').select('*').order('name'),
      client.from('tax_rates').select('*, tax_categories(name, code)').order('created_at', { ascending: false }),
      client.from('tax_configurations').select('*').order('created_at'),
      client
        .from('invoices')
        .select('*, orders(order_number)')
        .order('created_at', { ascending: false })
        .limit(50),
      client
        .from('credit_notes')
        .select('*, invoices(invoice_number), orders(order_number)')
        .order('created_at', { ascending: false })
        .limit(30),
    ]);
    return {
      categories: unwrap(categoriesRes),
      rates: unwrap(ratesRes),
      configurations: unwrap(configsRes),
      invoices: unwrap(invoicesRes),
      creditNotes: creditNotesRes.error ? [] : (creditNotesRes.data || []),
    };
  },
  async getInvoiceDetail(invoiceId) {
    const client = requireClient();
    const [invRes, itemsRes, taxRes, cnRes] = await Promise.all([
      client.from('invoices').select('*, orders(order_number, placed_at, payment_method_label, payment_status)').eq('id', invoiceId).single(),
      client.from('invoice_items').select('*').eq('invoice_id', invoiceId),
      client.from('invoice_tax_breakdowns').select('*').eq('invoice_id', invoiceId),
      client.from('credit_notes').select('*').eq('invoice_id', invoiceId).order('created_at', { ascending: false }),
    ]);
    return {
      invoice: unwrap(invRes),
      items: unwrap(itemsRes),
      taxBreakdowns: unwrap(taxRes),
      creditNotes: cnRes.error ? [] : (cnRes.data || []),
    };
  },
  async issueOrderInvoice(orderId) {
    const client = requireClient();
    const { data: authData } = await client.auth.getUser();
    const res = unwrap(
      await client.rpc('issue_order_invoice', {
        p_order_id: orderId,
        p_actor_id: authData?.user?.id || null,
      })
    );
    await logAdminAction('invoice.issue', 'invoices', res.invoice_id, `Issued invoice ${res.invoice_number}`);
    return res;
  },
  async issueCreditNote({ invoiceId, reason, taxableAmount, taxAmount, totalAmount }) {
    const client = requireClient();
    const { data: authData } = await client.auth.getUser();
    const res = unwrap(
      await client.rpc('issue_invoice_credit_note', {
        p_invoice_id: invoiceId,
        p_reason: reason,
        p_taxable_amount: Number(taxableAmount),
        p_tax_amount: Number(taxAmount),
        p_total_amount: Number(totalAmount),
        p_actor_id: authData?.user?.id || null,
      })
    );
    await logAdminAction('credit_note.issue', 'credit_notes', res.credit_note_id, `Issued credit note ${res.credit_note_number}`);
    return res;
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
