import React, { useCallback, useEffect, useState } from 'react';
import { Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { brandService } from '../../services/brandService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { ImageUploadField } from '../../components/forms/ImageUploadField';
import { slugify } from '../../utils/formatters';
import { validateRequired, validateSlug } from '../../utils/validators';

const EMPTY_FORM = {
  name: '',
  slug: '',
  logo_url: '',
  website_url: '',
  country: '',
  sort_order: 0,
  description: '',
  seo_title: '',
  seo_description: '',
  is_active: true,
};

export function BrandsPage() {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [logoFile, setLogoFile] = useState(null);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [assocBrand, setAssocBrand] = useState(null);
  const [assocProducts, setAssocProducts] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await brandService.list({ page, pageSize, search: debouncedSearch, status: statusFilter });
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
    setForm(EMPTY_FORM);
    setLogoFile(null);
    setLogoRemoved(false);
    setLogoError('');
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name || '',
      slug: row.slug || '',
      logo_url: row.logo_url || '',
      website_url: row.website_url || '',
      country: row.country || '',
      sort_order: row.sort_order ?? 0,
      description: row.description || '',
      seo_title: row.seo_title || '',
      seo_description: row.seo_description || '',
      is_active: Boolean(row.is_active),
    });
    setLogoFile(null);
    setLogoRemoved(false);
    setLogoError('');
    setErrors({});
    setModalOpen(true);
  };

  const handleViewProducts = async (brand) => {
    setAssocBrand(brand);
    setAssocProducts([]);
    try {
      setAssocProducts(await brandService.listAssociatedProducts(brand.id));
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to load products', message: err.message });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    const nameErr = validateRequired(form.name, 'Brand name');
    if (nameErr) errs.name = nameErr;
    const slugErr = validateSlug(form.slug);
    if (slugErr) errs.slug = slugErr;
    if (Object.keys(errs).length || logoError) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        logo_url: form.logo_url.trim() || null,
        website_url: form.website_url.trim() || null,
        country: form.country.trim() || null,
        sort_order: Number(form.sort_order) || 0,
        description: form.description.trim() || null,
        seo_title: form.seo_title.trim() || null,
        seo_description: form.seo_description.trim() || null,
        is_active: form.is_active,
      };
      if (editing) {
        await brandService.update(editing.id, payload, {
          logoFile,
          removeLogo: logoRemoved,
          previousLogoPath: editing.logo_path || null,
        });
        addToast({ type: 'success', title: 'Brand updated', message: payload.name });
      } else {
        await brandService.create(payload, { logoFile });
        addToast({ type: 'success', title: 'Brand created', message: payload.name });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await brandService.remove(deleteTarget.id, deleteTarget.name);
      addToast({ type: 'success', title: 'Brand deleted', message: deleteTarget.name });
      setDeleteTarget(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Delete failed', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Brand Management"
        subtitle="Manage multi-brand directory, uploaded logos, SEO metadata, and associated catalogue products."
        breadcrumbs={[{ label: 'Catalogue' }, { label: 'Brands' }]}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Brand
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          resetPage();
        }}
        searchPlaceholder="Search brands..."
      >
        <Select aria-label="Filter by status" className="w-40" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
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
        emptyTitle="No brands found"
        emptyActionLabel="Create brand"
        onEmptyAction={openCreate}
        columns={[
          {
            key: 'name',
            label: 'Brand',
            render: (r) => (
              <div className="flex items-center gap-3">
                {r.logo_signed_url ? (
                  <img src={r.logo_signed_url} alt={r.name} className="h-9 w-9 rounded border border-border object-contain bg-white p-0.5" />
                ) : null}
                <div>
                  <p className="font-medium text-ink">{r.name}</p>
                  <p className="text-xs text-ink-muted">/{r.slug}{r.country ? ` · ${r.country}` : ''}</p>
                </div>
              </div>
            ),
          },
          { key: 'website_url', label: 'Website', render: (r) => r.website_url || '—' },
          { key: 'sort_order', label: 'Order', render: (r) => r.sort_order ?? 0 },
          {
            key: 'is_active',
            label: 'Status',
            render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge>,
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => handleViewProducts(r)} aria-label={`Products for ${r.name}`}>
                  <Package className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => openEdit(r)} aria-label={`Edit ${r.name}`}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(r)} aria-label={`Delete ${r.name}`}>
                  <Trash2 className="h-3.5 w-3.5 text-danger" />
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
        title={editing ? `Edit Brand: ${editing.name}` : 'Create Brand'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="brand-form" loading={saving}>Save Brand</Button>
          </>
        }
      >
        <form id="brand-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Brand Name" id="brand-name" required error={errors.name}>
              <Input
                id="brand-name"
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((f) => ({ ...f, name, slug: editing ? f.slug : slugify(name) }));
                }}
              />
            </FormField>
            <FormField label="Slug" id="brand-slug" required error={errors.slug}>
              <Input id="brand-slug" value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))} />
            </FormField>
            <FormField label="Country of Origin" id="brand-country">
              <Input id="brand-country" value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} placeholder="India" />
            </FormField>
            <FormField label="Sort Order" id="brand-order">
              <Input id="brand-order" type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} />
            </FormField>
          </div>

          <ImageUploadField
            id="brand-logo-upload"
            label="Brand Logo"
            file={logoFile}
            existingUrl={editing?.logo_signed_url || editing?.logo_url || ''}
            removed={logoRemoved}
            error={logoError}
            disabled={saving}
            onValidationError={setLogoError}
            onSelectFile={(file) => {
              setLogoFile(file);
              setLogoRemoved(false);
            }}
            onRemove={() => {
              setLogoFile(null);
              setLogoRemoved(true);
            }}
          />

          <FormField label="Website URL" id="brand-url">
            <Input id="brand-url" value={form.website_url} onChange={(e) => setForm((f) => ({ ...f, website_url: e.target.value }))} placeholder="https://example.com" />
          </FormField>
          <FormField label="Description" id="brand-desc">
            <Textarea id="brand-desc" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-border pt-3">
            <FormField label="SEO Title" id="brand-seot">
              <Input id="brand-seot" value={form.seo_title} onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))} />
            </FormField>
            <FormField label="SEO Description" id="brand-seod">
              <Input id="brand-seod" value={form.seo_description} onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))} />
            </FormField>
          </div>
          <Checkbox id="brand-active" label="Brand is active" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Modal open={Boolean(assocBrand)} onClose={() => setAssocBrand(null)} title={`Products by ${assocBrand?.name || ''}`}>
        {assocProducts.length === 0 ? (
          <p className="text-sm text-ink-muted">No products currently linked to this brand.</p>
        ) : (
          <div className="divide-y divide-border text-xs">
            {assocProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-ink">{p.name}</p>
                  <p className="text-ink-muted">/{p.slug}{p.sku_prefix ? ` · ${p.sku_prefix}` : ''}</p>
                </div>
                <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>{p.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Brand"
        message={`Delete "${deleteTarget?.name}"? Brands still referenced by products will be protected by foreign-key restrictions.`}
        confirmLabel="Delete Brand"
        danger
      />
    </div>
  );
}
