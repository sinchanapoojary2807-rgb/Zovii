import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Eye, FileMinus, Pencil, Plus, Printer, Settings2 } from 'lucide-react';
import { taxService } from '../../services/taxService';
import { useToast } from '../../app/providers/ToastProvider';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { validateGstin, validateHsn } from '../../utils/validators';
import { calculateRefundTaxBreakdown } from '../../utils/gstCalculator';
import { exportToCsv } from '../../utils/exportCsv';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/feedback/ModalDrawer';
import { InvoicePreviewModal } from '../../components/feedback/InvoicePreviewModal';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

const GST_SLAB_OPTIONS = [0, 5, 12, 18, 28];

export function TaxesPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const canManage = can(PERMISSIONS.TAXES_MANAGE);
  const [data, setData] = useState({ categories: [], rates: [], configurations: [], invoices: [], creditNotes: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [rateOpen, setRateOpen] = useState(false);
  const [editingRate, setEditingRate] = useState(null);
  const [rateForm, setRateForm] = useState({
    tax_category_id: '',
    hsn_code: '',
    description: '',
    rate_percent: '0',
    cgst_percent: '0',
    sgst_percent: '0',
    igst_percent: '0',
    effective_from: '',
    effective_until: '',
    is_verified_by_tax_advisor: false,
    is_active: false,
  });

  const [catOpen, setCatOpen] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', code: '', description: '', is_active: true });

  const [cfgOpen, setCfgOpen] = useState(false);
  const [cfgForm, setCfgForm] = useState({
    id: '',
    business_legal_name: '',
    business_address: '',
    gstin: '',
    registered_state: '',
    registered_state_code: '',
    registered_pin_code: '',
    invoice_prefix: 'ZOV-INV-',
    credit_note_prefix: 'ZOV-CN-',
    invoice_issuance_policy: 'manual',
    shipping_tax_mode: 'none',
    tax_advisor_name: '',
    tax_advisor_approval_notes: '',
    invoice_footer: '',
    invoice_terms: '',
    prices_include_tax: true,
    is_active: false,
  });

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceDetail, setInvoiceDetail] = useState(null);
  const [cnTargetInvoice, setCnTargetInvoice] = useState(null);
  const [cnForm, setCnForm] = useState({ totalAmount: '', reason: '' });

  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await taxService.listAll();
      setData(res);
      if (res.configurations?.[0]) {
        const cfg = res.configurations[0];
        setCfgForm({
          id: cfg.id,
          business_legal_name: cfg.business_legal_name || '',
          business_address: cfg.business_address || '',
          gstin: cfg.gstin || '',
          registered_state: cfg.registered_state || '',
          registered_state_code: cfg.registered_state_code || '',
          registered_pin_code: cfg.registered_pin_code || '',
          invoice_prefix: cfg.invoice_prefix || 'ZOV-INV-',
          credit_note_prefix: cfg.credit_note_prefix || 'ZOV-CN-',
          invoice_issuance_policy: cfg.invoice_issuance_policy || 'manual',
          shipping_tax_mode: cfg.shipping_tax_mode || 'none',
          tax_advisor_name: cfg.tax_advisor_name || '',
          tax_advisor_approval_notes: cfg.tax_advisor_approval_notes || '',
          invoice_footer: cfg.invoice_footer || '',
          invoice_terms: cfg.invoice_terms || '',
          prices_include_tax: Boolean(cfg.prices_include_tax),
          is_active: Boolean(cfg.is_active),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveRate = async (e) => {
    e.preventDefault();
    if (!rateForm.tax_category_id) return;
    const hsnErr = validateHsn(rateForm.hsn_code);
    if (hsnErr) {
      addToast({ type: 'error', title: 'Invalid HSN', message: hsnErr });
      return;
    }
    setSaving(true);
    try {
      await taxService.saveTaxRate({
        ...(editingRate ? { id: editingRate.id } : {}),
        ...rateForm,
        effective_from: rateForm.effective_from || null,
        effective_until: rateForm.effective_until || null,
        rate_percent: Number(rateForm.rate_percent) || 0,
        cgst_percent: Number(rateForm.cgst_percent) || 0,
        sgst_percent: Number(rateForm.sgst_percent) || 0,
        igst_percent: Number(rateForm.igst_percent) || 0,
      });
      addToast({ type: 'success', title: 'Tax rate saved' });
      setRateOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCat = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim() || !catForm.code.trim()) return;
    setSaving(true);
    try {
      await taxService.saveTaxCategory({
        name: catForm.name.trim(),
        code: catForm.code.trim().toUpperCase(),
        description: catForm.description.trim() || null,
        is_active: catForm.is_active,
      });
      addToast({ type: 'success', title: 'Tax category saved' });
      setCatOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!cfgForm.id) return;
    const gstErr = validateGstin(cfgForm.gstin);
    if (gstErr) {
      addToast({ type: 'error', title: 'Invalid GSTIN', message: gstErr });
      return;
    }
    setSaving(true);
    try {
      const { id, ...patch } = cfgForm;
      await taxService.saveTaxConfig(id, {
        ...patch,
        tax_advisor_approved_at: patch.tax_advisor_name?.trim() ? new Date().toISOString() : null,
      });
      addToast({ type: 'success', title: 'Business GST & invoice configuration updated' });
      setCfgOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const openInvoiceViewer = async (invRow) => {
    setInvoiceDetail(null);
    setInvoiceModalOpen(true);
    try {
      setInvoiceDetail(await taxService.getInvoiceDetail(invRow.id));
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to load invoice', message: err.message });
      setInvoiceModalOpen(false);
    }
  };

  const handleIssueCreditNote = async (e) => {
    e.preventDefault();
    if (!cnTargetInvoice) return;
    const totalAmt = Number(cnForm.totalAmount);
    if (!totalAmt || totalAmt <= 0 || totalAmt > Number(cnTargetInvoice.grand_total)) {
      addToast({ type: 'error', title: 'Invalid credit note amount' });
      return;
    }
    const split = calculateRefundTaxBreakdown({
      invoiceGrandTotal: cnTargetInvoice.grand_total,
      invoiceTaxTotal: cnTargetInvoice.tax_total,
      refundAmountInr: totalAmt,
    });
    setSaving(true);
    try {
      const res = await taxService.issueCreditNote({
        invoiceId: cnTargetInvoice.id,
        reason: cnForm.reason,
        taxableAmount: split.taxableAmount,
        taxAmount: split.taxAmount,
        totalAmount: split.totalAmount,
      });
      addToast({ type: 'success', title: 'Credit Note issued', message: res.credit_note_number });
      setCnTargetInvoice(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Credit Note failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="GST Configuration & Invoices"
        subtitle="Manage advisor-verified HSN/GST structures, legal entity details, and immutable invoices."
        breadcrumbs={[{ label: 'Finance' }, { label: 'GST & Invoices' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {data.invoices.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  exportToCsv(
                    'zovii-tax-invoices',
                    [
                      { key: 'invoice_number', label: 'Invoice #' },
                      { label: 'Order #', value: (r) => r.orders?.order_number || '' },
                      { key: 'supply_type', label: 'Supply Type' },
                      { key: 'tax_total', label: 'Tax (INR)' },
                      { key: 'grand_total', label: 'Grand Total (INR)' },
                      { key: 'status', label: 'Status' },
                      { key: 'issued_at', label: 'Issued At' },
                    ],
                    data.invoices
                  )
                }
              >
                <Download className="h-4 w-4" /> Tax Report CSV
              </Button>
            )}
            {canManage && (
              <>
                <Button size="sm" variant="secondary" onClick={() => setCfgOpen(true)}>
                  <Settings2 className="h-4 w-4" /> Business &amp; Invoice Config
                </Button>
                <Button size="sm" variant="secondary" onClick={() => { setCatForm({ name: '', code: '', description: '', is_active: true }); setCatOpen(true); }}>
                  <Plus className="h-4 w-4" /> Tax Category
                </Button>
                <Button onClick={() => { setEditingRate(null); setRateForm({ tax_category_id: data.categories[0]?.id || '', hsn_code: '', description: '', rate_percent: '0', cgst_percent: '0', sgst_percent: '0', igst_percent: '0', effective_from: '', effective_until: '', is_verified_by_tax_advisor: false, is_active: false }); setRateOpen(true); }}>
                  <Plus className="h-4 w-4" /> Add HSN / Tax Rate
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="rounded-lg border border-[#DFC79F] bg-[#F5EBDC] p-4 text-xs text-[#5B3D16] flex items-start gap-3">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">GST Professional Verification Required</p>
          <p className="mt-0.5">
            ZOVII does not invent GST rates, HSN classifications, or Section 52 TCS rules. Keep rates inactive until verified by a qualified Indian GST professional.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader title="Configured GST Rates & HSN" subtitle="Historical invoices never retroactively recalculate from these settings." />
        <DataTable
          loading={loading}
          error={error}
          onRetry={load}
          rows={data.rates}
          emptyTitle="No GST rates configured"
          emptyDescription="Tax rates start empty until verified and entered by an authorized administrator."
          columns={[
            { key: 'cat', label: 'Tax Category', render: (r) => r.tax_categories?.name || '—' },
            { key: 'hsn_code', label: 'HSN', render: (r) => <span className="font-mono text-xs">{r.hsn_code || 'Unset'}</span> },
            { key: 'rates', label: 'Rate / CGST / SGST / IGST', render: (r) => `${r.rate_percent}% (${r.cgst_percent}% / ${r.sgst_percent}% / ${r.igst_percent}%)` },
            {
              key: 'verified',
              label: 'Advisor Verified',
              render: (r) => <Badge tone={r.is_verified_by_tax_advisor ? 'success' : 'warning'}>{r.is_verified_by_tax_advisor ? 'Verified' : 'Unverified'}</Badge>,
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge>,
            },
            {
              key: 'actions',
              label: 'Edit',
              render: (r) =>
                canManage ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingRate(r);
                      setRateForm({
                        tax_category_id: r.tax_category_id,
                        hsn_code: r.hsn_code || '',
                        description: r.description || '',
                        rate_percent: String(r.rate_percent),
                        cgst_percent: String(r.cgst_percent),
                        sgst_percent: String(r.sgst_percent),
                        igst_percent: String(r.igst_percent),
                        effective_from: r.effective_from || '',
                        effective_until: r.effective_until || '',
                        is_verified_by_tax_advisor: Boolean(r.is_verified_by_tax_advisor),
                        is_active: Boolean(r.is_active),
                      });
                      setRateOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>

      <Card>
        <CardHeader
          title="Invoice Records"
          subtitle="Immutable once issued; adjustments require credit notes."
          action={data.invoices.length > 0 && <Button size="sm" variant="secondary" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print</Button>}
        />
        <DataTable
          loading={loading}
          rows={data.invoices}
          emptyTitle="No invoices issued yet"
          columns={[
            { key: 'invoice_number', label: 'Invoice #', render: (r) => <span className="font-mono text-xs font-semibold">{r.invoice_number}</span> },
            { key: 'order', label: 'Order', render: (r) => r.orders?.order_number || '—' },
            { key: 'supply_type', label: 'Supply Type' },
            { key: 'tax_total', label: 'Tax', render: (r) => formatCurrency(r.tax_total) },
            { key: 'grand_total', label: 'Total', render: (r) => formatCurrency(r.grand_total) },
            { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'issued' ? 'success' : 'neutral'}>{r.status}</Badge> },
            { key: 'issued_at', label: 'Issued', render: (r) => formatDate(r.issued_at) },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openInvoiceViewer(r)} aria-label={`View ${r.invoice_number}`}>
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  {canManage && ['issued', 'credited'].includes(r.status) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setCnTargetInvoice(r);
                        setCnForm({ totalAmount: String(r.grand_total), reason: '' });
                      }}
                      aria-label={`Issue Credit Note for ${r.invoice_number}`}
                    >
                      <FileMinus className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      {data.creditNotes?.length > 0 && (
        <Card>
          <CardHeader title="Issued Credit Notes" subtitle="Refund and GST tax adjustment records linked to original tax invoices." />
          <DataTable
            loading={loading}
            rows={data.creditNotes}
            columns={[
              { key: 'credit_note_number', label: 'Credit Note #', render: (c) => <span className="font-mono text-xs font-semibold">{c.credit_note_number}</span> },
              { key: 'invoice', label: 'Invoice #', render: (c) => c.invoices?.invoice_number || '—' },
              { key: 'order', label: 'Order #', render: (c) => c.orders?.order_number || '—' },
              { key: 'reason', label: 'Reason' },
              { key: 'tax_amount', label: 'Tax', render: (c) => formatCurrency(c.tax_amount) },
              { key: 'total_amount', label: 'Total', render: (c) => formatCurrency(c.total_amount) },
              { key: 'issued_at', label: 'Issued', render: (c) => formatDate(c.issued_at) },
            ]}
          />
        </Card>
      )}

      <Modal
        open={rateOpen}
        onClose={() => setRateOpen(false)}
        title={editingRate ? 'Edit GST Rate' : 'Add Configurable GST Rate'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRateOpen(false)}>Cancel</Button>
            <Button type="submit" form="tax-form" loading={saving}>Save Rate</Button>
          </>
        }
      >
        <form id="tax-form" onSubmit={handleSaveRate} className="space-y-3">
          <FormField label="Tax Category" id="tx-cat" required>
            <Select id="tx-cat" value={rateForm.tax_category_id} onChange={(e) => setRateForm((f) => ({ ...f, tax_category_id: e.target.value }))}>
              {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
            </Select>
          </FormField>
          <FormField label="HSN Code" id="tx-hsn"><Input id="tx-hsn" value={rateForm.hsn_code} onChange={(e) => setRateForm((f) => ({ ...f, hsn_code: e.target.value }))} placeholder="4, 6, or 8 digits" /></FormField>
          <div>
            <p className="text-[11px] font-medium text-ink-muted mb-1.5">Configurable GST Slab Presets (Requires Advisor Review Before Activation)</p>
            <div className="flex flex-wrap gap-1.5">
              {GST_SLAB_OPTIONS.map((slab) => (
                <button
                  key={slab}
                  type="button"
                  onClick={() =>
                    setRateForm((f) => ({
                      ...f,
                      rate_percent: String(slab),
                      cgst_percent: String(slab / 2),
                      sgst_percent: String(slab / 2),
                      igst_percent: String(slab),
                    }))
                  }
                  className="rounded border border-border bg-canvas px-2.5 py-1 text-xs font-medium hover:border-ink"
                >
                  {slab}% GST
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <FormField label="Total %" id="tx-tot"><Input id="tx-tot" type="number" step="0.01" value={rateForm.rate_percent} onChange={(e) => setRateForm((f) => ({ ...f, rate_percent: e.target.value }))} /></FormField>
            <FormField label="CGST %" id="tx-cgst"><Input id="tx-cgst" type="number" step="0.01" value={rateForm.cgst_percent} onChange={(e) => setRateForm((f) => ({ ...f, cgst_percent: e.target.value }))} /></FormField>
            <FormField label="SGST %" id="tx-sgst"><Input id="tx-sgst" type="number" step="0.01" value={rateForm.sgst_percent} onChange={(e) => setRateForm((f) => ({ ...f, sgst_percent: e.target.value }))} /></FormField>
            <FormField label="IGST %" id="tx-igst"><Input id="tx-igst" type="number" step="0.01" value={rateForm.igst_percent} onChange={(e) => setRateForm((f) => ({ ...f, igst_percent: e.target.value }))} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Effective From" id="tx-eff-from"><Input id="tx-eff-from" type="date" value={rateForm.effective_from} onChange={(e) => setRateForm((f) => ({ ...f, effective_from: e.target.value }))} /></FormField>
            <FormField label="Effective Until" id="tx-eff-until"><Input id="tx-eff-until" type="date" value={rateForm.effective_until} onChange={(e) => setRateForm((f) => ({ ...f, effective_until: e.target.value }))} /></FormField>
          </div>
          <FormField label="Notes / Description" id="tx-desc"><Textarea id="tx-desc" value={rateForm.description} onChange={(e) => setRateForm((f) => ({ ...f, description: e.target.value }))} /></FormField>
          <Checkbox id="tx-ver" label="Verified by qualified Indian GST advisor" checked={rateForm.is_verified_by_tax_advisor} onChange={(e) => setRateForm((f) => ({ ...f, is_verified_by_tax_advisor: e.target.checked }))} />
          <Checkbox id="tx-act" label="Active" checked={rateForm.is_active} onChange={(e) => setRateForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Modal open={catOpen} onClose={() => setCatOpen(false)} title="New Tax Category" footer={<><Button variant="secondary" onClick={() => setCatOpen(false)}>Cancel</Button><Button type="submit" form="txc-form" loading={saving}>Save</Button></>}>
        <form id="txc-form" onSubmit={handleSaveCat} className="space-y-3">
          <FormField label="Category Name" id="txc-n" required><Input id="txc-n" value={catForm.name} onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))} placeholder="Apparel & Textiles" /></FormField>
          <FormField label="Code" id="txc-c" required><Input id="txc-c" value={catForm.code} onChange={(e) => setCatForm((f) => ({ ...f, code: e.target.value }))} placeholder="GST_APPAREL" /></FormField>
          <FormField label="Description" id="txc-d"><Textarea id="txc-d" value={catForm.description} onChange={(e) => setCatForm((f) => ({ ...f, description: e.target.value }))} /></FormField>
        </form>
      </Modal>

      <Modal open={cfgOpen} onClose={() => setCfgOpen(false)} title="Legal Entity & Invoice Settings" footer={<><Button variant="secondary" onClick={() => setCfgOpen(false)}>Cancel</Button><Button type="submit" form="txcfg-form" loading={saving}>Save Configuration</Button></>}>
        <form id="txcfg-form" onSubmit={handleSaveConfig} className="space-y-3">
          <FormField label="Business Legal Name" id="cfg-name"><Input id="cfg-name" value={cfgForm.business_legal_name} onChange={(e) => setCfgForm((f) => ({ ...f, business_legal_name: e.target.value }))} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="GSTIN" id="cfg-gstin"><Input id="cfg-gstin" value={cfgForm.gstin} onChange={(e) => setCfgForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))} /></FormField>
            <FormField label="Registered State" id="cfg-st"><Input id="cfg-st" value={cfgForm.registered_state} onChange={(e) => setCfgForm((f) => ({ ...f, registered_state: e.target.value }))} /></FormField>
            <FormField label="State Code (e.g. 29)" id="cfg-stcd"><Input id="cfg-stcd" value={cfgForm.registered_state_code} onChange={(e) => setCfgForm((f) => ({ ...f, registered_state_code: e.target.value }))} /></FormField>
            <FormField label="Registered PIN Code" id="cfg-pin"><Input id="cfg-pin" value={cfgForm.registered_pin_code} onChange={(e) => setCfgForm((f) => ({ ...f, registered_pin_code: e.target.value }))} /></FormField>
            <FormField label="Invoice Prefix" id="cfg-pre"><Input id="cfg-pre" value={cfgForm.invoice_prefix} onChange={(e) => setCfgForm((f) => ({ ...f, invoice_prefix: e.target.value }))} /></FormField>
            <FormField label="Credit Note Prefix" id="cfg-cnpre"><Input id="cfg-cnpre" value={cfgForm.credit_note_prefix} onChange={(e) => setCfgForm((f) => ({ ...f, credit_note_prefix: e.target.value }))} /></FormField>
            <FormField label="Invoice Issuance Policy" id="cfg-pol">
              <Select id="cfg-pol" value={cfgForm.invoice_issuance_policy} onChange={(e) => setCfgForm((f) => ({ ...f, invoice_issuance_policy: e.target.value }))}>
                <option value="manual">Manual Only (Admin Issues)</option>
                <option value="on_payment_capture">On Payment Capture</option>
                <option value="on_order_confirmed">On Order Confirmed</option>
                <option value="on_shipment_dispatched">On Shipment Dispatched</option>
              </Select>
            </FormField>
            <FormField label="Shipping Tax Mode" id="cfg-shptax">
              <Select id="cfg-shptax" value={cfgForm.shipping_tax_mode} onChange={(e) => setCfgForm((f) => ({ ...f, shipping_tax_mode: e.target.value }))}>
                <option value="none">No Tax on Shipping</option>
                <option value="fixed_rate">Fixed Verified Shipping Tax Rate</option>
                <option value="highest_cart_rate">Highest Cart Line Rate (Composite)</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Tax Advisor / CA Name" id="cfg-adv"><Input id="cfg-adv" value={cfgForm.tax_advisor_name} onChange={(e) => setCfgForm((f) => ({ ...f, tax_advisor_name: e.target.value }))} /></FormField>
          <FormField label="Tax Advisor Approval Notes" id="cfg-advn"><Textarea id="cfg-advn" rows={2} value={cfgForm.tax_advisor_approval_notes} onChange={(e) => setCfgForm((f) => ({ ...f, tax_advisor_approval_notes: e.target.value }))} /></FormField>
          <FormField label="Registered Business Address" id="cfg-addr"><Textarea id="cfg-addr" rows={2} value={cfgForm.business_address} onChange={(e) => setCfgForm((f) => ({ ...f, business_address: e.target.value }))} /></FormField>
          <FormField label="Invoice Footer" id="cfg-ft"><Input id="cfg-ft" value={cfgForm.invoice_footer} onChange={(e) => setCfgForm((f) => ({ ...f, invoice_footer: e.target.value }))} /></FormField>
          <FormField label="Invoice Terms" id="cfg-tm"><Textarea id="cfg-tm" rows={2} value={cfgForm.invoice_terms} onChange={(e) => setCfgForm((f) => ({ ...f, invoice_terms: e.target.value }))} /></FormField>
          <Checkbox id="cfg-inc" label="Catalogue selling prices include GST" checked={cfgForm.prices_include_tax} onChange={(e) => setCfgForm((f) => ({ ...f, prices_include_tax: e.target.checked }))} />
          <Checkbox id="cfg-act" label="Tax configuration active" checked={cfgForm.is_active} onChange={(e) => setCfgForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Modal open={Boolean(cnTargetInvoice)} onClose={() => setCnTargetInvoice(null)} title={`Issue Credit Note (${cnTargetInvoice?.invoice_number || ''})`} footer={<><Button variant="secondary" onClick={() => setCnTargetInvoice(null)}>Cancel</Button><Button type="submit" form="cn-form" loading={saving}>Issue Credit Note</Button></>}>
        <form id="cn-form" onSubmit={handleIssueCreditNote} className="space-y-3">
          <p className="text-xs text-ink-muted">Invoice Total: <strong>{formatCurrency(cnTargetInvoice?.grand_total || 0)}</strong> (pro-rata GST computed automatically).</p>
          <FormField label="Credit Note Total (₹)" id="cn-amt" required>
            <Input id="cn-amt" type="number" step="0.01" max={cnTargetInvoice?.grand_total} value={cnForm.totalAmount} onChange={(e) => setCnForm((f) => ({ ...f, totalAmount: e.target.value }))} required />
          </FormField>
          <FormField label="Reason" id="cn-reason" required>
            <Textarea id="cn-reason" rows={2} value={cnForm.reason} onChange={(e) => setCnForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Customer return / refund adjustment..." required />
          </FormField>
        </form>
      </Modal>

      <InvoicePreviewModal open={invoiceModalOpen} onClose={() => setInvoiceModalOpen(false)} invoiceDetail={invoiceDetail} />
    </div>
  );
}
