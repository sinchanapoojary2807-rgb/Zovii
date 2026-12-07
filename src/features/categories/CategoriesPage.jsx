import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Sliders, Image as ImageIcon } from 'lucide-react';
import { categoryService } from '../../services/categoryService';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar } from '../../components/tables/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { Modal, ConfirmDialog } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { ImageUploadField } from '../../components/forms/ImageUploadField';
import { slugify } from '../../utils/formatters';
import { validateRequired, validateSlug } from '../../utils/validators';

const EMPTY_CAT = {
  name: '',
  slug: '',
  parent_id: '',
  description: '',
  image_alt_text: '',
  sort_order: 0,
  is_active: true,
  seo_title: '',
  seo_description: '',
};

function CategoryThumbnail({ src, name }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-muted"
        aria-label={`${name} image placeholder`}
      >
        <ImageIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
      className="h-10 w-10 shrink-0 rounded-md border border-border bg-surface-muted object-cover"
    />
  );
}

export function CategoriesPage() {
  const { addToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [attributes, setAttributes] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_CAT);
  const [imageFile, setImageFile] = useState(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [imageError, setImageError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [attrForm, setAttrForm] = useState({ category_id: '', name: '', code: '', input_type: 'text', is_variant_dimension: false });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, attrs] = await Promise.all([categoryService.listAll(), categoryService.listAttributes()]);
      setCategories(cats);
      setAttributes(attrs);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const parentLookup = useMemo(() => {
    const map = new Map();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (statusFilter === 'active' && !c.is_active) return false;
      if (statusFilter === 'inactive' && c.is_active) return false;
      if (term && !c.name.toLowerCase().includes(term) && !c.slug.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [categories, search, statusFilter]);

  const openCreate = (presetParentId = '') => {
    setEditing(null);
    setForm({ ...EMPTY_CAT, parent_id: typeof presetParentId === 'string' ? presetParentId : '' });
    setImageFile(null);
    setImageRemoved(false);
    setImageError('');
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      slug: cat.slug,
      parent_id: cat.parent_id || '',
      description: cat.description || '',
      image_alt_text: cat.image_alt_text || '',
      sort_order: cat.sort_order ?? 0,
      is_active: Boolean(cat.is_active),
      seo_title: cat.seo_title || '',
      seo_description: cat.seo_description || '',
    });
    setImageFile(null);
    setImageRemoved(false);
    setImageError('');
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (validateRequired(form.name, 'Category name')) errs.name = 'Category name is required.';
    const slugErr = validateSlug(form.slug);
    if (slugErr) errs.slug = slugErr;
    if (editing && form.parent_id === editing.id) errs.parent_id = 'Category cannot be its own parent.';
    if (Object.keys(errs).length || imageError) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        parent_id: form.parent_id || null,
        description: form.description.trim() || null,
        image_alt_text: form.image_alt_text.trim(),
        sort_order: Number(form.sort_order) || 0,
        is_active: form.is_active,
        seo_title: form.seo_title.trim() || null,
        seo_description: form.seo_description.trim() || null,
      };
      if (editing) {
        await categoryService.update(editing.id, payload, {
          imageFile,
          removeImage: imageRemoved,
          previousImagePath: editing.image_path || null,
        });
        addToast({ type: 'success', title: 'Category updated', message: payload.name });
      } else {
        await categoryService.create(payload, { imageFile });
        addToast({ type: 'success', title: 'Category created', message: payload.name });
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
      await categoryService.remove(deleteTarget.id, deleteTarget.name, deleteTarget.image_path || null);
      addToast({ type: 'success', title: 'Category deleted', message: deleteTarget.name });
      setDeleteTarget(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Cannot delete category', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  const handleAddAttribute = async (e) => {
    e.preventDefault();
    if (!attrForm.name.trim()) return;
    try {
      await categoryService.createAttribute({
        category_id: attrForm.category_id || null,
        name: attrForm.name.trim(),
        code: attrForm.code.trim() || slugify(attrForm.name).replace(/-/g, '_'),
        input_type: attrForm.input_type,
        is_variant_dimension: attrForm.is_variant_dimension,
      });
      addToast({ type: 'success', title: 'Attribute added', message: attrForm.name });
      setAttrForm({ category_id: '', name: '', code: '', input_type: 'text', is_variant_dimension: false });
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Attributes"
        subtitle="Manage parent categories, subcategories (cycle-protected), and category-specific product attributes."
        breadcrumbs={[{ label: 'Catalogue' }, { label: 'Categories' }]}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Category
          </Button>
        }
      />

      <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search categories...">
        <Select aria-label="Filter category status" className="w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </FilterBar>

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={filtered}
        columns={[
          {
            key: 'name',
            label: 'Category',
            render: (r) => (
              <div className={`flex items-center gap-3 ${r.parent_id ? 'pl-4 border-l-2 border-sage' : ''}`}>
                <CategoryThumbnail src={r.image_signed_url || r.image_url} name={r.name} />
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">{r.name}</p>
                  <p className="text-xs text-ink-muted truncate">/{r.slug}</p>
                </div>
              </div>
            ),
          },
          {
            key: 'parent_id',
            label: 'Parent',
            render: (r) => (r.parent_id ? parentLookup.get(r.parent_id) || 'Parent' : <Badge tone="sage">Top Level</Badge>),
          },
          { key: 'sort_order', label: 'Order' },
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
                {!r.parent_id && (
                  <Button size="sm" variant="ghost" onClick={() => openCreate(r.id)} title="Add Subcategory">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                )}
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

      <Card>
        <CardHeader
          title="Category Attribute Definitions"
          subtitle="Define descriptive attributes (Fabric, Warranty, Ingredients) or variant dimensions per category."
        />
        <form onSubmit={handleAddAttribute} className="grid grid-cols-1 sm:grid-cols-5 gap-3 mb-4 items-end">
          <FormField label="Category (optional)" id="attr-cat">
            <Select
              id="attr-cat"
              value={attrForm.category_id}
              onChange={(e) => setAttrForm((f) => ({ ...f, category_id: e.target.value }))}
            >
              <option value="">Global (All Categories)</option>
              {categories.filter((c) => !c.parent_id).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Attribute Name" id="attr-name" required>
            <Input
              id="attr-name"
              placeholder="e.g. Fabric, Storage"
              value={attrForm.name}
              onChange={(e) => setAttrForm((f) => ({ ...f, name: e.target.value }))}
            />
          </FormField>
          <FormField label="Input Type" id="attr-type">
            <Select
              id="attr-type"
              value={attrForm.input_type}
              onChange={(e) => setAttrForm((f) => ({ ...f, input_type: e.target.value }))}
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="select">Select</option>
              <option value="boolean">Boolean</option>
            </Select>
          </FormField>
          <Checkbox
            id="attr-var"
            label="Variant dimension"
            checked={attrForm.is_variant_dimension}
            onChange={(e) => setAttrForm((f) => ({ ...f, is_variant_dimension: e.target.checked }))}
          />
          <Button type="submit" size="md" variant="secondary">
            <Sliders className="h-4 w-4" />
            Add Attribute
          </Button>
        </form>
        {attributes.length === 0 ? (
          <p className="text-xs text-ink-muted">No category attribute definitions created yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {attributes.map((a) => (
              <Badge key={a.id} tone={a.is_variant_dimension ? 'blush' : 'neutral'}>
                {a.category_id ? `${parentLookup.get(a.category_id) || 'Cat'}: ` : 'Global: '}
                {a.name} ({a.input_type})
              </Badge>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Category: ${editing.name}` : 'Create Category'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="cat-form" loading={saving}>Save Category</Button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSave} className="space-y-4">
          <FormField label="Name" id="cat-name" required error={errors.name}>
            <Input
              id="cat-name"
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((f) => ({ ...f, name, slug: editing ? f.slug : slugify(name) }));
              }}
            />
          </FormField>
          <FormField label="Slug" id="cat-slug" required error={errors.slug}>
            <Input id="cat-slug" value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} />
          </FormField>
          <FormField label="Parent Category" id="cat-parent" error={errors.parent_id}>
            <Select id="cat-parent" value={form.parent_id} onChange={(e) => setForm((f) => ({ ...f, parent_id: e.target.value }))}>
              <option value="">None (Top-Level Category)</option>
              {categories
                .filter((c) => !editing || c.id !== editing.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
            </Select>
          </FormField>
          <FormField label="Sort Order" id="cat-order">
            <Input
              id="cat-order"
              type="number"
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
            />
          </FormField>
          <ImageUploadField
            id="cat-image"
            label="Category Image"
            file={imageFile}
            existingUrl={editing?.image_signed_url || editing?.image_url || ''}
            removed={imageRemoved}
            error={imageError}
            disabled={saving}
            onSelectFile={(selectedFile) => {
              setImageFile(selectedFile);
              setImageRemoved(false);
            }}
            onRemove={() => {
              setImageFile(null);
              setImageRemoved(true);
            }}
            onValidationError={setImageError}
          />
          <FormField label="Description" id="cat-desc">
            <Textarea id="cat-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </FormField>
          <FormField label="Image Alt Text" id="cat-alt">
            <Input id="cat-alt" value={form.image_alt_text} onChange={(e) => setForm((f) => ({ ...f, image_alt_text: e.target.value }))} placeholder={form.name || 'Category thumbnail'} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="SEO Title" id="cat-seot">
              <Input id="cat-seot" value={form.seo_title} onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))} />
            </FormField>
            <FormField label="SEO Meta Summary" id="cat-seod">
              <Input id="cat-seod" value={form.seo_description} onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))} />
            </FormField>
          </div>
          <Checkbox
            id="cat-active"
            label="Category is active"
            checked={form.is_active}
            onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Category"
        message={`Delete "${deleteTarget?.name}"? Categories with active/dependent products are protected by database trigger.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
