import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { couponService } from '../../services/couponService';
import { categoryService } from '../../services/categoryService';
import { productService } from '../../services/productService';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Drawer, Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

const EMPTY_PROMO = {
  name: '',
  promo_type: 'limited_time',
  discount_type: 'percentage',
  discount_value: '0',
  priority: 0,
  display_position: 'catalogue',
  starts_at: '',
  ends_at: '',
  description: '',
  is_active: false,
};

export function PromotionsPage() {
  const { addToast } = useToast();
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_PROMO);
  const [saving, setSaving] = useState(false);

  const [targetPromo, setTargetPromo] = useState(null);
  const [targetDraft, setTargetDraft] = useState({ targetType: 'category', targetId: '' });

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
      setRows(await couponService.listPromotions());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await couponService.savePromotion({
        ...(editing ? { id: editing.id } : {}),
        name: form.name.trim(),
        promo_type: form.promo_type,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value) || 0,
        priority: Number(form.priority) || 0,
        display_position: form.display_position || 'catalogue',
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        description: form.description.trim() || null,
        is_active: form.is_active,
      });
      addToast({ type: 'success', title: 'Promotion saved' });
      setModalOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const resolveName = (t) => {
    if (t.target_type === 'category') return categories.find((c) => c.id === t.target_id)?.name || t.target_id;
    return products.find((p) => p.id === t.target_id)?.name || t.target_id;
  };

  return (
    <div>
      <PageHeader
        title="Promotions & Flash Sales"
        subtitle="Schedule campaigns, priority display positions, and linked target products/categories."
        breadcrumbs={[{ label: 'Merchandising' }, { label: 'Promotions' }]}
        actions={
          <Button onClick={() => { setEditing(null); setForm(EMPTY_PROMO); setModalOpen(true); }}>
            <Plus className="h-4 w-4" /> New Promotion
          </Button>
        }
      />

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No promotions scheduled"
        emptyActionLabel="Create Promotion"
        onEmptyAction={() => { setEditing(null); setForm(EMPTY_PROMO); setModalOpen(true); }}
        columns={[
          {
            key: 'name',
            label: 'Promotion',
            render: (r) => (
              <div>
                <p className="font-medium text-ink">{r.name}</p>
                <p className="text-xs text-ink-muted">{r.promo_type} · Pos: {r.display_position || 'catalogue'} · Prio {r.priority ?? 0}</p>
              </div>
            ),
          },
          {
            key: 'discount',
            label: 'Offer',
            render: (r) => (r.discount_type === 'percentage' ? `${r.discount_value}%` : formatCurrency(r.discount_value)),
          },
          { key: 'targets', label: 'Targets', render: (r) => `${r.promotion_products?.length || 0} linked` },
          { key: 'window', label: 'Schedule', render: (r) => `${formatDate(r.starts_at)} → ${formatDate(r.ends_at)}` },
          { key: 'is_active', label: 'Status', render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Draft'}</Badge> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="sm" variant="ghost" title="Manage Target Products/Categories" onClick={() => { setTargetPromo(r); setTargetDraft({ targetType: 'category', targetId: categories[0]?.id || '' }); }}>
                  <Layers className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(r);
                    setForm({
                      ...EMPTY_PROMO,
                      ...r,
                      starts_at: r.starts_at ? r.starts_at.slice(0, 16) : '',
                      ends_at: r.ends_at ? r.ends_at.slice(0, 16) : '',
                    });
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Promotion: ${editing.name}` : 'New Promotion'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="promo-form" loading={saving}>Save Promotion</Button>
          </>
        }
      >
        <form id="promo-form" onSubmit={handleSave} className="space-y-3">
          <FormField label="Campaign Name" id="pr-name" required><Input id="pr-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Type" id="pr-type">
              <Select id="pr-type" value={form.promo_type} onChange={(e) => setForm((f) => ({ ...f, promo_type: e.target.value }))}>
                <option value="limited_time">Limited Time</option>
                <option value="flash_sale">Flash Sale</option>
                <option value="bundle">Bundle</option>
                <option value="campaign">Campaign</option>
              </Select>
            </FormField>
            <FormField label="Discount Type" id="pr-dtype">
              <Select id="pr-dtype" value={form.discount_type} onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value }))}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </Select>
            </FormField>
            <FormField label="Value" id="pr-val"><Input id="pr-val" type="number" step="0.01" value={form.discount_value} onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))} /></FormField>
            <FormField label="Priority" id="pr-prio"><Input id="pr-prio" type="number" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))} /></FormField>
            <FormField label="Display Position" id="pr-pos" className="col-span-2">
              <Select id="pr-pos" value={form.display_position} onChange={(e) => setForm((f) => ({ ...f, display_position: e.target.value }))}>
                <option value="catalogue">Catalogue</option>
                <option value="homepage_hero">Homepage Hero</option>
                <option value="flash_strip">Flash Strip</option>
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Starts At" id="pr-start"><Input id="pr-start" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))} /></FormField>
            <FormField label="Ends At" id="pr-end"><Input id="pr-end" type="datetime-local" value={form.ends_at} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))} /></FormField>
          </div>
          <FormField label="Description" id="pr-desc"><Textarea id="pr-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></FormField>
          <Checkbox id="pr-active" label="Promotion active" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Drawer open={Boolean(targetPromo)} onClose={() => setTargetPromo(null)} title={`Targets: ${targetPromo?.name || ''}`}>
        {targetPromo && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Select value={targetDraft.targetType} onChange={(e) => setTargetDraft({ targetType: e.target.value, targetId: e.target.value === 'category' ? categories[0]?.id || '' : products[0]?.id || '' })}>
                <option value="category">Category</option>
                <option value="product">Product</option>
              </Select>
              <Select value={targetDraft.targetId} onChange={(e) => setTargetDraft((d) => ({ ...d, targetId: e.target.value }))}>
                {(targetDraft.targetType === 'category' ? categories : products).map((x) => (
                  <option key={x.id} value={x.id}>{x.name}</option>
                ))}
              </Select>
              <Button
                size="sm"
                onClick={async () => {
                  if (!targetDraft.targetId) return;
                  await couponService.addPromotionTarget({ promotionId: targetPromo.id, ...targetDraft });
                  const next = await couponService.listPromotions();
                  setRows(next);
                  setTargetPromo(next.find((p) => p.id === targetPromo.id) || null);
                }}
              >
                + Link Target
              </Button>
            </div>
            <div className="divide-y divide-border rounded border border-border">
              {(targetPromo.promotion_products || []).length === 0 ? (
                <p className="p-3 text-ink-muted">No products or categories linked yet.</p>
              ) : (
                targetPromo.promotion_products.map((t) => (
                  <div key={t.id} className="flex items-center justify-between p-2.5">
                    <span><strong className="capitalize">{t.target_type}:</strong> {resolveName(t)}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await couponService.removePromotionTarget(t.id);
                        const next = await couponService.listPromotions();
                        setRows(next);
                        setTargetPromo(next.find((p) => p.id === targetPromo.id) || null);
                      }}
                      className="text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
