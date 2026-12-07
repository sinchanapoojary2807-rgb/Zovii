import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { bannerService } from '../../services/bannerService';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatDate } from '../../utils/formatters';

const EMPTY_BANNER = {
  title: '',
  subtitle: '',
  description: '',
  alt_text: '',
  cta_label: '',
  cta_url: '',
  position: 'hero',
  sort_order: 0,
  starts_at: '',
  ends_at: '',
  is_active: true,
};

export function BannersPage() {
  const { addToast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_BANNER);
  const [imageFile, setImageFile] = useState(null);
  const [mobileFile, setMobileFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewBanner, setPreviewBanner] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await bannerService.list());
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
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await bannerService.save(
        {
          ...(editing ? { id: editing.id } : {}),
          title: form.title.trim(),
          subtitle: form.subtitle.trim() || null,
          description: form.description.trim() || null,
          alt_text: form.alt_text.trim() || form.title.trim(),
          cta_label: form.cta_label.trim() || null,
          cta_url: form.cta_url.trim() || null,
          position: form.position,
          sort_order: Number(form.sort_order) || 0,
          starts_at: form.starts_at || null,
          ends_at: form.ends_at || null,
          is_active: form.is_active,
        },
        imageFile,
        mobileFile
      );
      addToast({ type: 'success', title: 'Banner saved' });
      setModalOpen(false);
      setImageFile(null);
      setMobileFile(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Banners & Promotional Content"
        subtitle="Manage responsive desktop and mobile campaign banners for the ZOVII Homepage and Shop page."
        breadcrumbs={[{ label: 'Merchandising' }, { label: 'Banners' }]}
        actions={
          <Button onClick={() => { setEditing(null); setForm(EMPTY_BANNER); setImageFile(null); setMobileFile(null); setModalOpen(true); }}>
            <Plus className="h-4 w-4" /> New Banner
          </Button>
        }
      />

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No banners configured"
        emptyActionLabel="Add Banner"
        onEmptyAction={() => { setEditing(null); setForm(EMPTY_BANNER); setModalOpen(true); }}
        columns={[
          {
            key: 'title',
            label: 'Banner',
            render: (r) => (
              <div className="flex items-center gap-3">
                {r.desktop_signed_url && (
                  <img src={r.desktop_signed_url} alt={r.alt_text || r.title} className="h-10 w-16 rounded object-cover border border-border" />
                )}
                <div>
                  <p className="font-medium text-ink">{r.title}</p>
                  <p className="text-xs text-ink-muted">{r.subtitle || r.cta_label || 'No subtitle'}</p>
                </div>
              </div>
            ),
          },
          { key: 'position', label: 'Position', render: (r) => <Badge tone="sage">{r.position}</Badge> },
          { key: 'schedule', label: 'Schedule', render: (r) => `${formatDate(r.starts_at)} → ${formatDate(r.ends_at)}` },
          { key: 'sort_order', label: 'Order' },
          { key: 'is_active', label: 'Status', render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="sm" variant="ghost" title="Preview placement" onClick={() => setPreviewBanner(r)}>
                  <Eye className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(r);
                    setForm({
                      ...EMPTY_BANNER,
                      ...r,
                      starts_at: r.starts_at ? r.starts_at.slice(0, 16) : '',
                      ends_at: r.ends_at ? r.ends_at.slice(0, 16) : '',
                    });
                    setImageFile(null);
                    setMobileFile(null);
                    setModalOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(r)}>
                  <Trash2 className="h-3.5 w-3.5 text-danger" />
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Banner: ${editing.title}` : 'New Banner'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="banner-form" loading={saving}>Save Banner</Button>
          </>
        }
      >
        <form id="banner-form" onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Banner Title" id="bn-title" required>
              <Input id="bn-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
            </FormField>
            <FormField label="Subtitle / Eyebrow" id="bn-sub">
              <Input id="bn-sub" value={form.subtitle} onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))} placeholder="Seasonal Edit" />
            </FormField>
            <FormField label="Position" id="bn-pos">
              <Select id="bn-pos" value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))}>
                <option value="hero">Hero Campaign</option>
                <option value="promo_top">Promo Top</option>
                <option value="promo_mid">Promo Mid</option>
                <option value="category_strip">Category Strip</option>
                <option value="announcement">Announcement</option>
              </Select>
            </FormField>
            <FormField label="Sort Order" id="bn-ord">
              <Input id="bn-ord" type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} />
            </FormField>
            <FormField label="CTA Label" id="bn-ctal">
              <Input id="bn-ctal" value={form.cta_label} onChange={(e) => setForm((f) => ({ ...f, cta_label: e.target.value }))} placeholder="Shop Collection" />
            </FormField>
            <FormField label="CTA Destination" id="bn-ctau">
              <Input id="bn-ctau" value={form.cta_url} onChange={(e) => setForm((f) => ({ ...f, cta_url: e.target.value }))} placeholder="/shop" />
            </FormField>
            <FormField label="Starts At" id="bn-start"><Input id="bn-start" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))} /></FormField>
            <FormField label="Ends At" id="bn-end"><Input id="bn-end" type="datetime-local" value={form.ends_at} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))} /></FormField>
          </div>
          <FormField label="Image Alt Text" id="bn-alt">
            <Input id="bn-alt" value={form.alt_text} onChange={(e) => setForm((f) => ({ ...f, alt_text: e.target.value }))} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Desktop Banner Image (<= 5MB)" id="bn-img">
              <input id="bn-img" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="text-xs" />
            </FormField>
            <FormField label="Mobile Banner Image (Optional)" id="bn-mimg">
              <input id="bn-mimg" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => setMobileFile(e.target.files?.[0] || null)} className="text-xs" />
            </FormField>
          </div>
          <FormField label="Description" id="bn-desc"><Textarea id="bn-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></FormField>
          <Checkbox id="bn-act" label="Banner active" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Modal open={Boolean(previewBanner)} onClose={() => setPreviewBanner(null)} title={`Storefront Placement Preview (${previewBanner?.position || ''})`}>
        {previewBanner && (
          <div className="rounded-lg border border-border bg-surface overflow-hidden grid grid-cols-1 sm:grid-cols-2">
            <div className="p-5 flex flex-col justify-center space-y-2">
              {previewBanner.subtitle && <span className="text-[11px] uppercase tracking-wider text-sage-dark font-semibold">{previewBanner.subtitle}</span>}
              <h3 className="font-serif text-2xl font-medium text-ink">{previewBanner.title}</h3>
              {previewBanner.description && <p className="text-xs text-ink-muted">{previewBanner.description}</p>}
              {previewBanner.cta_label && <div><Button size="sm">{previewBanner.cta_label}</Button></div>}
            </div>
            {previewBanner.desktop_signed_url && (
              <img src={previewBanner.desktop_signed_url} alt={previewBanner.alt_text || previewBanner.title} className="h-48 w-full object-cover" />
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await bannerService.remove(deleteTarget);
          setDeleteTarget(null);
          load();
        }}
        title="Delete Banner"
        message={`Delete banner "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
