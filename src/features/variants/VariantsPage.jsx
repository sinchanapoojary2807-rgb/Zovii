import React, { useCallback, useEffect, useState } from 'react';
import { Grid, Pencil, Plus } from 'lucide-react';
import { listPaginated } from '../../services/baseService';
import { productService } from '../../services/productService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select } from '../../components/forms/FormControls';
import { formatCurrency } from '../../utils/formatters';
import { validatePricing } from '../../utils/validators';

const EMPTY_VARIANT_FORM = {
  product_id: '',
  sku: '',
  barcode: '',
  title: '',
  color: '',
  size: '',
  mrp: '',
  selling_price: '',
  sale_price: '',
  weight_grams: '',
  is_active: true,
};

export function VariantsPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(20);

  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalMode, setModalMode] = useState(null); // null | 'edit' | 'create'
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_VARIANT_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Bulk Matrix Generator modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState({
    product_id: '',
    baseSku: '',
    colorsText: 'Ivory, Sage',
    sizesText: 'S, M, L',
    mrp: '',
    selling_price: '',
  });

  useEffect(() => {
    productService.listSimpleForPicker().then(setProducts).catch(() => setProducts([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listPaginated('product_variants', {
        select: '*, products(id, name, status), inventory(available_qty)',
        page,
        pageSize,
        orderBy: 'created_at',
        ascending: false,
        applyFilters: (q) => {
          let query = q;
          if (debouncedSearch) query = query.or(`sku.ilike.%${debouncedSearch}%,title.ilike.%${debouncedSearch}%,barcode.ilike.%${debouncedSearch}%`);
          if (statusFilter === 'active') query = query.eq('is_active', true);
          if (statusFilter === 'inactive') query = query.eq('is_active', false);
          return query;
        },
      });
      setRows(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, statusFilter, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_VARIANT_FORM, product_id: products[0]?.id || '' });
    setErrors({});
    setModalMode('create');
  };

  const openEdit = (row) => {
    const opts = row.option_values && typeof row.option_values === 'object' ? row.option_values : {};
    setEditing(row);
    setForm({
      product_id: row.product_id,
      sku: row.sku,
      barcode: row.barcode || '',
      title: row.title,
      color: opts.color || opts.colour || '',
      size: opts.size || '',
      mrp: row.mrp,
      selling_price: row.selling_price,
      sale_price: row.sale_price ?? '',
      weight_grams: row.weight_grams ?? '',
      is_active: Boolean(row.is_active),
    });
    setErrors({});
    setModalMode('edit');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = validatePricing({ mrp: form.mrp, sellingPrice: form.selling_price, salePrice: form.sale_price });
    if (!form.product_id) errs.product_id = 'Select parent product.';
    if (!form.sku.trim()) errs.sku = 'SKU is required.';
    if (!form.title.trim()) errs.title = 'Title is required.';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    const optionValues = {};
    if (form.color.trim()) optionValues.color = form.color.trim();
    if (form.size.trim()) optionValues.size = form.size.trim();

    setSaving(true);
    try {
      await productService.upsertVariant({
        ...(editing ? { id: editing.id } : {}),
        product_id: form.product_id,
        sku: form.sku.trim().toUpperCase(),
        barcode: form.barcode.trim() || null,
        title: form.title.trim(),
        option_values: optionValues,
        mrp: Number(form.mrp),
        selling_price: Number(form.selling_price),
        sale_price: form.sale_price !== '' ? Number(form.sale_price) : null,
        weight_grams: form.weight_grams !== '' ? Number(form.weight_grams) : null,
        is_active: form.is_active,
      });
      addToast({ type: 'success', title: editing ? 'Variant updated' : 'Variant created', message: form.sku });
      setModalMode(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkGenerate = async (e) => {
    e.preventDefault();
    const errs = validatePricing({ mrp: bulkForm.mrp, sellingPrice: bulkForm.selling_price });
    if (!bulkForm.product_id || !bulkForm.baseSku.trim() || Object.keys(errs).length) {
      addToast({ type: 'error', title: 'Validation', message: 'Product, base SKU, valid MRP, and Selling price required.' });
      return;
    }
    const colors = bulkForm.colorsText.split(',').map((s) => s.trim()).filter(Boolean);
    const sizes = bulkForm.sizesText.split(',').map((s) => s.trim()).filter(Boolean);
    const combos = [];
    const cList = colors.length ? colors : [''];
    const sList = sizes.length ? sizes : [''];

    for (const c of cList) {
      for (const s of sList) {
        const parts = [c, s].filter(Boolean);
        const title = parts.join(' / ') || 'Default';
        const suffix = parts.map((p) => p.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()).join('-');
        const opts = {};
        if (c) opts.color = c;
        if (s) opts.size = s;
        combos.push({
          product_id: bulkForm.product_id,
          sku: `${bulkForm.baseSku.trim().toUpperCase()}${suffix ? `-${suffix}` : ''}`,
          title,
          option_values: opts,
          mrp: Number(bulkForm.mrp),
          selling_price: Number(bulkForm.selling_price),
          is_active: true,
        });
      }
    }

    setSaving(true);
    try {
      await productService.bulkInsertVariants(combos);
      addToast({ type: 'success', title: `Generated ${combos.length} SKUs` });
      setBulkOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Bulk generation failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Variants, SKUs & Pricing"
        subtitle="Manage SKU-level MRP, selling prices, barcodes, sizes, colours, and warehouse stock readiness."
        breadcrumbs={[{ label: 'Catalogue' }, { label: 'Variants & SKUs' }]}
        actions={
          can(PERMISSIONS.PRODUCTS_UPDATE) && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => { setBulkForm((f) => ({ ...f, product_id: products[0]?.id || '' })); setBulkOpen(true); }} disabled={!products.length}>
                <Grid className="h-4 w-4" /> Bulk Generate
              </Button>
              <Button onClick={openCreate} disabled={!products.length}>
                <Plus className="h-4 w-4" /> New Variant
              </Button>
            </div>
          )
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          resetPage();
        }}
        searchPlaceholder="Search SKU, barcode, title..."
      >
        <Select aria-label="Filter variant status" className="w-40" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </FilterBar>

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No variants found"
        emptyDescription="Create a product first, then add or bulk-generate SKUs."
        columns={[
          {
            key: 'sku',
            label: 'SKU & Attributes',
            render: (r) => (
              <div>
                <p className="font-mono text-xs font-semibold text-ink">{r.sku}</p>
                <p className="text-xs text-ink-muted">{r.title}{r.barcode ? ` · EAN ${r.barcode}` : ''}</p>
              </div>
            ),
          },
          { key: 'product', label: 'Product', render: (r) => r.products?.name || '—' },
          {
            key: 'pricing',
            label: 'MRP / Selling / Sale',
            render: (r) => (
              <span className="tabular-nums text-xs">
                {formatCurrency(r.mrp)} / <strong>{formatCurrency(r.selling_price)}</strong>
                {r.sale_price != null ? ` / Sale ${formatCurrency(r.sale_price)}` : ''}
              </span>
            ),
          },
          {
            key: 'stock',
            label: 'Stock',
            render: (r) => {
              const totalQty = (r.inventory || []).reduce((sum, inv) => sum + Number(inv.available_qty || 0), 0);
              return (
                <Badge tone={totalQty > 0 ? 'success' : 'warning'}>
                  {totalQty} avail
                </Badge>
              );
            },
          },
          {
            key: 'is_active',
            label: 'Status',
            render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge>,
          },
          {
            key: 'actions',
            label: 'Edit',
            render: (r) => (
              <Button size="sm" variant="ghost" onClick={() => openEdit(r)} aria-label={`Edit ${r.sku}`}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            ),
          },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={modalMode === 'edit' ? `Edit SKU: ${editing?.sku || ''}` : 'Create Product Variant / SKU'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalMode(null)}>Cancel</Button>
            <Button type="submit" form="variant-edit-form" loading={saving}>Save Variant</Button>
          </>
        }
      >
        <form id="variant-edit-form" onSubmit={handleSave} className="space-y-4">
          {modalMode === 'create' && (
            <FormField label="Parent Product" id="ve-prod" required error={errors.product_id}>
              <Select id="ve-prod" value={form.product_id} onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))}>
                <option value="">Select Product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </FormField>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="SKU" id="ve-sku" required error={errors.sku}>
              <Input id="ve-sku" value={form.sku} onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))} />
            </FormField>
            <FormField label="Barcode / EAN" id="ve-bar">
              <Input id="ve-bar" value={form.barcode} onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))} />
            </FormField>
            <FormField label="Variant Title" id="ve-title" required error={errors.title}>
              <Input id="ve-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Ivory / M" />
            </FormField>
            <FormField label="Weight (grams)" id="ve-wt">
              <Input id="ve-wt" type="number" value={form.weight_grams} onChange={(e) => setForm((f) => ({ ...f, weight_grams: e.target.value }))} />
            </FormField>
            <FormField label="Colour" id="ve-col">
              <Input id="ve-col" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} />
            </FormField>
            <FormField label="Size" id="ve-sz">
              <Input id="ve-sz" value={form.size} onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="MRP (₹)" id="ve-mrp" required error={errors.mrp}>
              <Input id="ve-mrp" type="number" step="0.01" value={form.mrp} onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value }))} />
            </FormField>
            <FormField label="Selling (₹)" id="ve-sp" required error={errors.selling_price}>
              <Input id="ve-sp" type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm((f) => ({ ...f, selling_price: e.target.value }))} />
            </FormField>
            <FormField label="Sale (₹)" id="ve-sale" error={errors.sale_price}>
              <Input id="ve-sale" type="number" step="0.01" value={form.sale_price} onChange={(e) => setForm((f) => ({ ...f, sale_price: e.target.value }))} />
            </FormField>
          </div>
          <Checkbox id="ve-active" label="SKU Active" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Generate Variants (Size × Colour)"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBulkOpen(false)}>Cancel</Button>
            <Button type="submit" form="bulk-var-form" loading={saving}>Generate SKUs</Button>
          </>
        }
      >
        <form id="bulk-var-form" onSubmit={handleBulkGenerate} className="space-y-3">
          <FormField label="Parent Product" id="bv-prod" required>
            <Select id="bv-prod" value={bulkForm.product_id} onChange={(e) => setBulkForm((f) => ({ ...f, product_id: e.target.value }))}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Base SKU Prefix" id="bv-sku" required>
            <Input id="bv-sku" value={bulkForm.baseSku} onChange={(e) => setBulkForm((f) => ({ ...f, baseSku: e.target.value }))} placeholder="ZOV-LINEN" />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Colours (comma-separated)" id="bv-col">
              <Input id="bv-col" value={bulkForm.colorsText} onChange={(e) => setBulkForm((f) => ({ ...f, colorsText: e.target.value }))} />
            </FormField>
            <FormField label="Sizes (comma-separated)" id="bv-sz">
              <Input id="bv-sz" value={bulkForm.sizesText} onChange={(e) => setBulkForm((f) => ({ ...f, sizesText: e.target.value }))} />
            </FormField>
            <FormField label="MRP (₹)" id="bv-mrp" required>
              <Input id="bv-mrp" type="number" step="0.01" value={bulkForm.mrp} onChange={(e) => setBulkForm((f) => ({ ...f, mrp: e.target.value }))} />
            </FormField>
            <FormField label="Selling Price (₹)" id="bv-sp" required>
              <Input id="bv-sp" type="number" step="0.01" value={bulkForm.selling_price} onChange={(e) => setBulkForm((f) => ({ ...f, selling_price: e.target.value }))} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}
