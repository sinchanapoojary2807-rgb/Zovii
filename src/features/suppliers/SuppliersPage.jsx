import React, { useCallback, useEffect, useState } from 'react';
import { Eye, PackageCheck, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { supplierService } from '../../services/supplierService';
import { inventoryService } from '../../services/inventoryService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Drawer, Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

const EMPTY_SUP = {
  supplier_code: '',
  name: '',
  business_name: '',
  contact_person: '',
  email: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  pin_code: '',
  gstin: '',
  supplier_type: 'distributor',
  is_active: true,
  notes: '',
};

export function SuppliersPage() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('suppliers');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_SUP);
  const [saving, setSaving] = useState(false);

  const [poOpen, setPoOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    supplier_id: '',
    warehouse_id: '',
    expected_date: '',
    tax_amount: '0',
    shipping_cost: '0',
    notes: '',
  });
  const [poLines, setPoLines] = useState([{ variant_id: '', quantity_ordered: 1, unit_cost: 0 }]);

  const [activePo, setActivePo] = useState(null);
  const [receiveQtyMap, setReceiveQtyMap] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [supRes, poRes, whRes, varRes] = await Promise.all([
        supplierService.list({ page, pageSize, search: debouncedSearch }),
        supplierService.listPurchaseOrders(),
        inventoryService.listWarehouses(),
        inventoryService.listAllVariantsForPicker(),
      ]);
      setSuppliers(supRes.items);
      setTotal(supRes.total);
      setPurchaseOrders(poRes);
      setWarehouses(whRes);
      setVariants(varRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    if (!form.supplier_code.trim() || !form.name.trim()) {
      addToast({ type: 'error', title: 'Validation', message: 'Supplier code and name are required.' });
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, supplier_code: form.supplier_code.trim().toUpperCase(), name: form.name.trim() };
      if (editing) {
        await supplierService.update(editing.id, payload);
        addToast({ type: 'success', title: 'Supplier updated' });
      } else {
        await supplierService.create(payload);
        addToast({ type: 'success', title: 'Supplier created' });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    const validLines = poLines.filter((l) => l.variant_id && Number(l.quantity_ordered) > 0);
    if (!poForm.supplier_id || validLines.length === 0) {
      addToast({ type: 'error', title: 'Validation', message: 'Supplier and at least one SKU line item are required.' });
      return;
    }
    const subtotal = validLines.reduce((s, l) => s + Number(l.quantity_ordered) * Number(l.unit_cost || 0), 0);
    const tax = Number(poForm.tax_amount) || 0;
    const ship = Number(poForm.shipping_cost) || 0;

    setSaving(true);
    try {
      await supplierService.createPurchaseOrder(
        {
          supplier_id: poForm.supplier_id,
          warehouse_id: poForm.warehouse_id || null,
          expected_date: poForm.expected_date || null,
          subtotal,
          tax_amount: tax,
          shipping_cost: ship,
          total_amount: subtotal + tax + ship,
          notes: poForm.notes,
          order_date: new Date().toISOString().slice(0, 10),
        },
        validLines
      );
      addToast({ type: 'success', title: 'Purchase Order created' });
      setPoOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'PO creation failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleReceiveLine = async (item) => {
    const qty = Number(receiveQtyMap[item.id] || 0);
    if (!qty || qty <= 0) return;
    try {
      await supplierService.receivePoItem({ poItemId: item.id, quantity: qty });
      addToast({ type: 'success', title: 'Stock received into warehouse', message: `+${qty} units added` });
      load();
      setActivePo(null);
    } catch (err) {
      addToast({ type: 'error', title: 'Receive rejected', message: err.message });
    }
  };

  return (
    <div>
      <PageHeader
        title="Suppliers & Purchase Orders"
        subtitle="Manage procurement vendors, PO SKU line items, submissions, and partial/full warehouse stock receipts."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Suppliers & POs' }]}
        actions={
          tab === 'suppliers' ? (
            <Button onClick={() => { setEditing(null); setForm(EMPTY_SUP); setModalOpen(true); }}>
              <Plus className="h-4 w-4" /> New Supplier
            </Button>
          ) : (
            <Button
              onClick={() => {
                setPoForm({ supplier_id: suppliers[0]?.id || '', warehouse_id: warehouses[0]?.id || '', expected_date: '', tax_amount: '0', shipping_cost: '0', notes: '' });
                setPoLines([{ variant_id: variants[0]?.id || '', quantity_ordered: 10, unit_cost: 0 }]);
                setPoOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New Purchase Order
            </Button>
          )
        }
      />

      <div className="mb-4 flex gap-2">
        <Button size="sm" variant={tab === 'suppliers' ? 'primary' : 'secondary'} onClick={() => setTab('suppliers')}>
          Suppliers ({total})
        </Button>
        <Button size="sm" variant={tab === 'pos' ? 'primary' : 'secondary'} onClick={() => setTab('pos')}>
          Purchase Orders ({purchaseOrders.length})
        </Button>
      </div>

      {tab === 'suppliers' ? (
        <>
          <FilterBar
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              resetPage();
            }}
            searchPlaceholder="Search suppliers by name or code..."
          />
          <DataTable
            loading={loading}
            error={error}
            onRetry={load}
            rows={suppliers}
            emptyTitle="No suppliers configured"
            emptyActionLabel="Add Supplier"
            onEmptyAction={() => { setEditing(null); setForm(EMPTY_SUP); setModalOpen(true); }}
            columns={[
              {
                key: 'name',
                label: 'Supplier',
                render: (r) => (
                  <div>
                    <p className="font-medium text-ink">{r.name}</p>
                    <p className="text-xs text-ink-muted">{r.supplier_code} · {r.supplier_type}{r.gstin ? ` · GSTIN ${r.gstin}` : ''}</p>
                  </div>
                ),
              },
              { key: 'contact', label: 'Contact', render: (r) => r.contact_person || r.email || r.phone || '—' },
              { key: 'location', label: 'Location', render: (r) => [r.city, r.state].filter(Boolean).join(', ') || '—' },
              {
                key: 'is_active',
                label: 'Status',
                render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge>,
              },
              {
                key: 'actions',
                label: 'Edit',
                render: (r) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditing(r);
                      setForm({ ...EMPTY_SUP, ...r });
                      setModalOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                ),
              },
            ]}
          />
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
        </>
      ) : (
        <DataTable
          loading={loading}
          error={error}
          onRetry={load}
          rows={purchaseOrders}
          emptyTitle="No purchase orders yet"
          columns={[
            { key: 'po_number', label: 'PO Number', render: (r) => <span className="font-mono text-xs font-semibold">{r.po_number}</span> },
            { key: 'supplier', label: 'Supplier', render: (r) => r.suppliers?.name || '—' },
            { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouses?.name || '—' },
            { key: 'items', label: 'Line Items', render: (r) => `${r.purchase_order_items?.length || 0} SKU(s)` },
            { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'received' ? 'success' : 'sage'}>{r.status}</Badge> },
            { key: 'total', label: 'Total', render: (r) => formatCurrency(r.total_amount) },
            { key: 'order_date', label: 'Date', render: (r) => formatDate(r.order_date) },
            {
              key: 'actions',
              label: 'Receive / View',
              render: (r) => (
                <Button size="sm" variant="ghost" onClick={() => setActivePo(r)} aria-label={`Inspect ${r.po_number}`}>
                  <Eye className="h-4 w-4" />
                </Button>
              ),
            },
          ]}
        />
      )}

      {/* Supplier Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Supplier: ${editing.name}` : 'New Supplier'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="sup-form" loading={saving}>Save Supplier</Button>
          </>
        }
      >
        <form id="sup-form" onSubmit={handleSaveSupplier} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Supplier Code" id="sup-code" required><Input id="sup-code" value={form.supplier_code} onChange={(e) => setForm((f) => ({ ...f, supplier_code: e.target.value }))} placeholder="SUP-001" /></FormField>
            <FormField label="Supplier Type" id="sup-type">
              <Select id="sup-type" value={form.supplier_type} onChange={(e) => setForm((f) => ({ ...f, supplier_type: e.target.value }))}>
                <option value="distributor">Distributor</option>
                <option value="manufacturer">Manufacturer</option>
                <option value="wholesaler">Wholesaler</option>
                <option value="brand_authorized">Brand Authorized</option>
                <option value="other">Other</option>
              </Select>
            </FormField>
            <FormField label="Display Name" id="sup-name" required><Input id="sup-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></FormField>
            <FormField label="Business Name" id="sup-biz"><Input id="sup-biz" value={form.business_name} onChange={(e) => setForm((f) => ({ ...f, business_name: e.target.value }))} /></FormField>
            <FormField label="Contact Person" id="sup-contact"><Input id="sup-contact" value={form.contact_person} onChange={(e) => setForm((f) => ({ ...f, contact_person: e.target.value }))} /></FormField>
            <FormField label="GSTIN (Optional)" id="sup-gstin"><Input id="sup-gstin" value={form.gstin} onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))} /></FormField>
            <FormField label="Email" id="sup-email"><Input id="sup-email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></FormField>
            <FormField label="Phone" id="sup-phone"><Input id="sup-phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></FormField>
            <FormField label="Address Line 1" id="sup-ad1" className="col-span-2"><Input id="sup-ad1" value={form.address_line1} onChange={(e) => setForm((f) => ({ ...f, address_line1: e.target.value }))} /></FormField>
            <FormField label="City" id="sup-city"><Input id="sup-city" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></FormField>
            <FormField label="State" id="sup-state"><Input id="sup-state" value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} /></FormField>
          </div>
          <FormField label="Notes" id="sup-notes"><Textarea id="sup-notes" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} /></FormField>
          <Checkbox id="sup-active" label="Active supplier" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      {/* Create PO with Line Items */}
      <Modal
        open={poOpen}
        onClose={() => setPoOpen(false)}
        title="Create Purchase Order"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPoOpen(false)}>Cancel</Button>
            <Button type="submit" form="po-form" loading={saving}>Create PO</Button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleCreatePO} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Supplier" id="po-sup" required>
              <Select id="po-sup" value={poForm.supplier_id} onChange={(e) => setPoForm((f) => ({ ...f, supplier_id: e.target.value }))}>
                <option value="">Select Supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.supplier_code})</option>)}
              </Select>
            </FormField>
            <FormField label="Destination Warehouse" id="po-wh">
              <Select id="po-wh" value={poForm.warehouse_id} onChange={(e) => setPoForm((f) => ({ ...f, warehouse_id: e.target.value }))}>
                <option value="">Select Warehouse</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
              </Select>
            </FormField>
            <FormField label="Expected Date" id="po-date"><Input id="po-date" type="date" value={poForm.expected_date} onChange={(e) => setPoForm((f) => ({ ...f, expected_date: e.target.value }))} /></FormField>
            <FormField label="Tax Amount (₹)" id="po-tax"><Input id="po-tax" type="number" step="0.01" value={poForm.tax_amount} onChange={(e) => setPoForm((f) => ({ ...f, tax_amount: e.target.value }))} /></FormField>
          </div>

          <div className="space-y-2 border-t border-border pt-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Order Line Items</p>
              <Button size="sm" variant="secondary" onClick={() => setPoLines((prev) => [...prev, { variant_id: variants[0]?.id || '', quantity_ordered: 5, unit_cost: 0 }])}>
                + Add SKU Row
              </Button>
            </div>
            {poLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <Select
                  className="col-span-6"
                  value={line.variant_id}
                  onChange={(e) => setPoLines((prev) => prev.map((l, i) => (i === idx ? { ...l, variant_id: e.target.value } : l)))}
                >
                  {variants.map((v) => <option key={v.id} value={v.id}>{v.sku} — {v.products?.name}</option>)}
                </Select>
                <Input
                  type="number"
                  min="1"
                  className="col-span-2"
                  placeholder="Qty"
                  value={line.quantity_ordered}
                  onChange={(e) => setPoLines((prev) => prev.map((l, i) => (i === idx ? { ...l, quantity_ordered: e.target.value } : l)))}
                />
                <Input
                  type="number"
                  step="0.01"
                  className="col-span-3"
                  placeholder="Cost ₹"
                  value={line.unit_cost}
                  onChange={(e) => setPoLines((prev) => prev.map((l, i) => (i === idx ? { ...l, unit_cost: e.target.value } : l)))}
                />
                <button
                  type="button"
                  onClick={() => setPoLines((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-danger flex justify-center"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <FormField label="Notes" id="po-notes"><Textarea id="po-notes" rows={2} value={poForm.notes} onChange={(e) => setPoForm((f) => ({ ...f, notes: e.target.value }))} /></FormField>
        </form>
      </Modal>

      {/* PO Detail & Partial Receiving Drawer */}
      <Drawer
        open={Boolean(activePo)}
        onClose={() => setActivePo(null)}
        title={`PO ${activePo?.po_number || ''}`}
        subtitle={`${activePo?.suppliers?.name || ''} · ${activePo?.warehouses?.name || 'No warehouse'}`}
      >
        {activePo && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-canvas/50 p-3">
              <div>
                <Badge tone={activePo.status === 'received' ? 'success' : 'sage'}>{activePo.status}</Badge>
                <span className="ml-2 text-ink-muted">Total: {formatCurrency(activePo.total_amount)}</span>
              </div>
              <div className="flex gap-2">
                {activePo.status === 'draft' && (
                  <Button size="sm" onClick={async () => { await supplierService.updatePurchaseOrderStatus(activePo.id, 'submitted'); load(); setActivePo(null); }}>
                    Submit PO
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print PO
                </Button>
              </div>
            </div>

            <div className="divide-y divide-border rounded border border-border">
              {(activePo.purchase_order_items || []).length === 0 ? (
                <p className="p-4 text-ink-muted">No SKU line items attached to this PO.</p>
              ) : (
                activePo.purchase_order_items.map((item) => {
                  const remaining = item.quantity_ordered - item.quantity_received;
                  return (
                    <div key={item.id} className="p-3 space-y-2">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-medium text-ink">{item.product_variants?.products?.name}</p>
                          <p className="font-mono text-ink-muted">{item.product_variants?.sku}</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p>Ordered: {item.quantity_ordered} · Received: {item.quantity_received}</p>
                          <p className="text-ink-muted">Unit cost: {formatCurrency(item.unit_cost)}</p>
                        </div>
                      </div>
                      {remaining > 0 && (
                        <div className="flex items-center gap-2 pt-1">
                          <Input
                            type="number"
                            min="1"
                            max={remaining}
                            className="w-24"
                            placeholder={`Max ${remaining}`}
                            value={receiveQtyMap[item.id] ?? remaining}
                            onChange={(e) => setReceiveQtyMap((m) => ({ ...m, [item.id]: e.target.value }))}
                          />
                          <Button size="sm" variant="sage" onClick={() => handleReceiveLine(item)}>
                            <PackageCheck className="h-3.5 w-3.5" /> Receive Stock
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
