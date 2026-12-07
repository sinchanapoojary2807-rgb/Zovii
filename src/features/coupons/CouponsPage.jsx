import React, { useCallback, useEffect, useState } from 'react';
import { History, Pencil, Plus, Trash2 } from 'lucide-react';
import { couponService } from '../../services/couponService';
import { categoryService } from '../../services/categoryService';
import { productService } from '../../services/productService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Drawer, Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { validateCoupon } from '../../utils/validators';

const EMPTY_COUPON = {
  code: '',
  title: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '',
  min_purchase_amount: '0',
  max_discount_amount: '',
  valid_from: '',
  valid_until: '',
  usage_limit: '',
  per_customer_limit: '1',
  is_active: true,
};

export function CouponsPage() {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [inspectCoupon, setInspectCoupon] = useState(null);
  const [couponDetails, setCouponDetails] = useState({ eligibility: [], redemptions: [] });
  const [eligDraft, setEligDraft] = useState({ targetType: 'category', targetId: '', isExcluded: false });

  useEffect(() => {
    Promise.all([
      categoryService.listAll().catch(() => []),
      productService.listSimpleForPicker().catch(() => []),
    ]).then(([c, p]) => {
      setCategories(c);
      setProducts(p);
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await couponService.listCoupons({ page, pageSize, search: debouncedSearch, status: statusFilter });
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

  const openDetails = async (coupon) => {
    setInspectCoupon(coupon);
    setEligDraft({ targetType: 'category', targetId: categories[0]?.id || '', isExcluded: false });
    try {
      setCouponDetails(await couponService.getCouponDetails(coupon.id));
    } catch (err) {
      addToast({ type: 'error', title: 'Could not load history', message: err.message });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = validateCoupon(form);
    if (!form.title.trim()) errs.title = 'Coupon title is required.';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      await couponService.saveCoupon({
        ...(editing ? { id: editing.id } : {}),
        code: form.code,
        title: form.title.trim(),
        description: form.description.trim() || null,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        min_purchase_amount: Number(form.min_purchase_amount) || 0,
        max_discount_amount: form.max_discount_amount !== '' ? Number(form.max_discount_amount) : null,
        valid_from: form.valid_from || null,
        valid_until: form.valid_until || null,
        usage_limit: form.usage_limit !== '' ? Number(form.usage_limit) : null,
        per_customer_limit: form.per_customer_limit !== '' ? Number(form.per_customer_limit) : null,
        is_active: form.is_active,
      });
      addToast({ type: 'success', title: 'Coupon saved' });
      setModalOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const targetName = (row) => {
    if (row.target_type === 'category') return categories.find((c) => c.id === row.target_id)?.name || row.target_id;
    return products.find((p) => p.id === row.target_id)?.name || row.target_id;
  };

  return (
    <div>
      <PageHeader
        title="Coupon Management"
        subtitle="Create discount coupons, category/product eligibility rules, and inspect server-validated redemptions."
        breadcrumbs={[{ label: 'Merchandising' }, { label: 'Coupons' }]}
        actions={
          <Button onClick={() => { setEditing(null); setForm(EMPTY_COUPON); setErrors({}); setModalOpen(true); }}>
            <Plus className="h-4 w-4" /> New Coupon
          </Button>
        }
      />

      <FilterBar search={search} onSearchChange={(v) => { setSearch(v); resetPage(); }} searchPlaceholder="Search coupon code or title...">
        <Select aria-label="Filter status" className="w-36" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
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
        emptyTitle="No coupons created"
        emptyActionLabel="Create Coupon"
        onEmptyAction={() => { setEditing(null); setForm(EMPTY_COUPON); setModalOpen(true); }}
        columns={[
          {
            key: 'code',
            label: 'Code',
            render: (r) => (
              <div>
                <p className="font-mono text-xs font-semibold text-ink">{r.code}</p>
                <p className="text-xs text-ink-muted">{r.title}</p>
              </div>
            ),
          },
          {
            key: 'discount',
            label: 'Discount',
            render: (r) => (r.discount_type === 'percentage' ? `${r.discount_value}%` : formatCurrency(r.discount_value)),
          },
          { key: 'min', label: 'Min Order', render: (r) => formatCurrency(r.min_purchase_amount) },
          { key: 'usage', label: 'Usage', render: (r) => `${r.usage_count} / ${r.usage_limit ?? '∞'}` },
          { key: 'valid_until', label: 'Expires', render: (r) => formatDate(r.valid_until) },
          { key: 'is_active', label: 'Status', render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="sm" variant="ghost" title="Eligibility & Redemptions" onClick={() => openDetails(r)}>
                  <History className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(r);
                    setForm({
                      ...EMPTY_COUPON,
                      ...r,
                      valid_from: r.valid_from ? r.valid_from.slice(0, 16) : '',
                      valid_until: r.valid_until ? r.valid_until.slice(0, 16) : '',
                    });
                    setErrors({});
                    setModalOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Coupon: ${editing.code}` : 'New Coupon'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="cpn-form" loading={saving}>Save Coupon</Button>
          </>
        }
      >
        <form id="cpn-form" onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Coupon Code" id="cpn-code" required error={errors.code}>
              <Input id="cpn-code" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="WELCOME10" />
            </FormField>
            <FormField label="Title" id="cpn-title" required error={errors.title}>
              <Input id="cpn-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
            </FormField>
            <FormField label="Discount Type" id="cpn-type">
              <Select id="cpn-type" value={form.discount_type} onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value }))}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </Select>
            </FormField>
            <FormField label="Discount Value" id="cpn-val" required error={errors.discount_value}>
              <Input id="cpn-val" type="number" step="0.01" value={form.discount_value} onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))} />
            </FormField>
            <FormField label="Min Purchase (₹)" id="cpn-min">
              <Input id="cpn-min" type="number" step="0.01" value={form.min_purchase_amount} onChange={(e) => setForm((f) => ({ ...f, min_purchase_amount: e.target.value }))} />
            </FormField>
            <FormField label="Max Discount Cap (₹)" id="cpn-max">
              <Input id="cpn-max" type="number" step="0.01" value={form.max_discount_amount} onChange={(e) => setForm((f) => ({ ...f, max_discount_amount: e.target.value }))} />
            </FormField>
            <FormField label="Valid From" id="cpn-from">
              <Input id="cpn-from" type="datetime-local" value={form.valid_from} onChange={(e) => setForm((f) => ({ ...f, valid_from: e.target.value }))} />
            </FormField>
            <FormField label="Valid Until" id="cpn-until" error={errors.valid_until}>
              <Input id="cpn-until" type="datetime-local" value={form.valid_until} onChange={(e) => setForm((f) => ({ ...f, valid_until: e.target.value }))} />
            </FormField>
            <FormField label="Total Usage Limit" id="cpn-ulim">
              <Input id="cpn-ulim" type="number" value={form.usage_limit} onChange={(e) => setForm((f) => ({ ...f, usage_limit: e.target.value }))} />
            </FormField>
            <FormField label="Per Customer Limit" id="cpn-clim">
              <Input id="cpn-clim" type="number" value={form.per_customer_limit} onChange={(e) => setForm((f) => ({ ...f, per_customer_limit: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Description" id="cpn-desc">
            <Textarea id="cpn-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </FormField>
          <Checkbox id="cpn-active" label="Coupon active" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Drawer
        open={Boolean(inspectCoupon)}
        onClose={() => setInspectCoupon(null)}
        title={`Coupon ${inspectCoupon?.code || ''}`}
        subtitle="Eligibility scope & recorded redemptions"
      >
        {inspectCoupon && (
          <div className="space-y-6 text-xs">
            <div className="space-y-3 rounded border border-border bg-canvas/50 p-4">
              <p className="font-semibold text-ink uppercase tracking-wider">Category &amp; Product Rules</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Select
                  value={eligDraft.targetType}
                  onChange={(e) => setEligDraft({ targetType: e.target.value, targetId: e.target.value === 'category' ? categories[0]?.id || '' : products[0]?.id || '', isExcluded: eligDraft.isExcluded })}
                >
                  <option value="category">Category</option>
                  <option value="product">Product</option>
                </Select>
                <Select
                  value={eligDraft.targetId}
                  onChange={(e) => setEligDraft((d) => ({ ...d, targetId: e.target.value }))}
                >
                  {(eligDraft.targetType === 'category' ? categories : products).map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!eligDraft.targetId) return;
                    await couponService.addCouponEligibility({ couponId: inspectCoupon.id, ...eligDraft });
                    openDetails(inspectCoupon);
                  }}
                >
                  + Add Rule
                </Button>
              </div>
              <Checkbox id="cpn-exc" label="Treat as exclusion rule" checked={eligDraft.isExcluded} onChange={(e) => setEligDraft((d) => ({ ...d, isExcluded: e.target.checked }))} />
              <div className="space-y-1.5 pt-1">
                {couponDetails.eligibility.length === 0 ? (
                  <p className="text-ink-muted">Store-wide applicability (no specific restrictions added).</p>
                ) : (
                  couponDetails.eligibility.map((el) => (
                    <div key={el.id} className="flex items-center justify-between rounded border border-border bg-surface px-3 py-1.5">
                      <span>
                        <Badge tone={el.is_excluded ? 'error' : 'sage'}>{el.is_excluded ? 'Exclude' : 'Include'}</Badge>{' '}
                        <strong className="ml-1 capitalize">{el.target_type}:</strong> {targetName(el)}
                      </span>
                      <button type="button" onClick={async () => { await couponService.removeCouponEligibility(el.id); openDetails(inspectCoupon); }} className="text-danger">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-ink uppercase tracking-wider">Redemption History ({couponDetails.redemptions.length})</p>
              {couponDetails.redemptions.length === 0 ? (
                <p className="text-ink-muted">No redemptions recorded yet.</p>
              ) : (
                <div className="divide-y divide-border rounded border border-border">
                  {couponDetails.redemptions.map((red) => (
                    <div key={red.id} className="flex justify-between p-2.5">
                      <div>
                        <p className="font-medium text-ink">{red.orders?.order_number || 'Order'}</p>
                        <p className="text-ink-muted">{red.customer_profiles?.full_name || 'Customer'} · {formatDate(red.redeemed_at, true)}</p>
                      </div>
                      <span className="font-semibold text-success tabular-nums">−{formatCurrency(red.discount_applied)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
