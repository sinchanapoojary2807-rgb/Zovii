import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { GripVertical, ImagePlus, Layers, Plus, RefreshCw, Star, Trash2, Upload } from 'lucide-react';
import { productService } from '../../services/productService';
import { categoryService } from '../../services/categoryService';
import { useToast } from '../../app/providers/ToastProvider';
import { Drawer } from '../../components/feedback/ModalDrawer';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, slugify } from '../../utils/formatters';
import { validateHsn, validatePricing, validateProductImageFile, validateRequired, validateSlug } from '../../utils/validators';

const INITIAL_FORM = {
  name: '',
  slug: '',
  product_code: '',
  sku_prefix: '',
  brand_id: '',
  category_id: '',
  subcategory_id: '',
  tax_category_id: '',
  hsn_code: '',
  tax_inclusion_override: 'inherit',
  tax_classification_status: 'unverified',
  status: 'draft',
  product_type: 'simple',
  short_description: '',
  description: '',
  search_keywords_text: '',
  track_inventory: true,
  length_cm: '',
  width_cm: '',
  height_cm: '',
  return_eligible: true,
  warranty_info: '',
  country_of_origin: '',
  is_featured: false,
  is_new_arrival: true,
  is_bestseller: false,
  seo_title: '',
  seo_description: '',
};

const INITIAL_VARIANT = {
  sku: '',
  barcode: '',
  title: 'Default',
  color: '',
  size: '',
  mrp: '',
  selling_price: '',
  sale_price: '',
  price_valid_from: '',
  price_valid_until: '',
  weight_grams: '',
  opening_qty: '10',
  is_default: true,
  is_active: true,
};

export function ProductFormDrawer({ open, onClose, productId, brands, categories, onSaved }) {
  const { addToast } = useToast();
  const [tab, setTab] = useState('general');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const [savedId, setSavedId] = useState(productId || null);
  const [variants, setVariants] = useState([]);
  const [images, setImages] = useState([]);
  const [taxCategories, setTaxCategories] = useState([]);
  const [catAttributes, setCatAttributes] = useState([]);
  const [attrValues, setAttrValues] = useState({});

  const [variantDraft, setVariantDraft] = useState(INITIAL_VARIANT);
  const [variantErrors, setVariantErrors] = useState({});
  const [uploadingProgress, setUploadingProgress] = useState('');
  const [dropActive, setDropActive] = useState(false);
  const [imageAlt, setImageAlt] = useState('');
  const [imageVariantId, setImageVariantId] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [dragImgId, setDragImgId] = useState(null);

  const parentCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);
  const subcategories = useMemo(
    () => categories.filter((c) => c.parent_id && c.parent_id === form.category_id),
    [categories, form.category_id]
  );

  useEffect(() => {
    if (!open) return;
    productService.listTaxCategories().then(setTaxCategories).catch(() => setTaxCategories([]));
  }, [open]);

  const loadDetail = useCallback(
    async (id) => {
      setLoading(true);
      try {
        const data = await productService.getById(id);
        setForm({
          name: data.name || '',
          slug: data.slug || '',
          product_code: data.product_code || '',
          sku_prefix: data.sku_prefix || '',
          brand_id: data.brand_id || '',
          category_id: data.category_id || '',
          subcategory_id: data.subcategory_id || '',
          tax_category_id: data.tax_category_id || '',
          hsn_code: data.hsn_code || '',
          tax_inclusion_override: data.tax_inclusion_override || 'inherit',
          tax_classification_status: data.tax_classification_status || 'unverified',
          status: data.status || 'draft',
          product_type: data.product_type || 'simple',
          short_description: data.short_description || '',
          description: data.description || '',
          search_keywords_text: Array.isArray(data.search_keywords) ? data.search_keywords.join(', ') : '',
          track_inventory: data.track_inventory ?? true,
          length_cm: data.length_cm ?? '',
          width_cm: data.width_cm ?? '',
          height_cm: data.height_cm ?? '',
          return_eligible: data.return_eligible ?? true,
          warranty_info: data.warranty_info || '',
          country_of_origin: data.country_of_origin || '',
          is_featured: Boolean(data.is_featured),
          is_new_arrival: Boolean(data.is_new_arrival),
          is_bestseller: Boolean(data.is_bestseller),
          seo_title: data.seo_title || '',
          seo_description: data.seo_description || '',
        });
        setVariants(data.product_variants || []);
        setImages(data.product_images || []);
        const map = {};
        (data.product_attribute_values || []).forEach((av) => {
          map[av.attribute_id] = av.custom_value || '';
        });
        setAttrValues(map);
      } catch (err) {
        addToast({ type: 'error', title: 'Failed to load product', message: err.message });
      } finally {
        setLoading(false);
      }
    },
    [addToast]
  );

  useEffect(() => {
    if (!open) return;
    setTab('general');
    setErrors({});
    setVariantErrors({});
    setSavedId(productId || null);
    if (productId) {
      loadDetail(productId);
    } else {
      setForm(INITIAL_FORM);
      setVariants([]);
      setImages([]);
      setAttrValues({});
      setVariantDraft(INITIAL_VARIANT);
    }
  }, [open, productId, loadDetail]);

  useEffect(() => {
    if (!form.category_id) {
      setCatAttributes([]);
      return;
    }
    categoryService
      .listAttributes(form.category_id)
      .then((list) => setCatAttributes(list.filter((a) => !a.is_variant_dimension)))
      .catch(() => setCatAttributes([]));
  }, [form.category_id]);

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    const errs = {};
    if (validateRequired(form.name, 'Product name')) errs.name = 'Product name is required.';
    const slugErr = validateSlug(form.slug);
    if (slugErr) errs.slug = slugErr;
    if (!form.category_id) errs.category_id = 'Category is required.';
    const hsnErr = validateHsn(form.hsn_code);
    if (hsnErr) errs.hsn_code = hsnErr;

    // Pre-publish check: prevent publishing to customer Shop with zero priced SKUs
    if (form.status === 'active' && savedId && variants.filter((v) => v.is_active).length === 0) {
      errs.status = 'Add at least one active priced variant/SKU before publishing active to the Shop page.';
    }
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const keywords = form.search_keywords_text
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        product_code: form.product_code.trim() || null,
        sku_prefix: form.sku_prefix.trim() || null,
        brand_id: form.brand_id || null,
        category_id: form.category_id,
        subcategory_id: form.subcategory_id || null,
        tax_category_id: form.tax_category_id || null,
        hsn_code: form.hsn_code.trim() || null,
        tax_inclusion_override: form.tax_inclusion_override || 'inherit',
        tax_classification_status: form.tax_classification_status || 'unverified',
        status: !savedId && form.status === 'active' ? 'draft' : form.status,
        product_type: form.product_type,
        short_description: form.short_description.trim() || null,
        description: form.description.trim() || null,
        search_keywords: keywords,
        track_inventory: Boolean(form.track_inventory),
        length_cm: form.length_cm !== '' ? Number(form.length_cm) : null,
        width_cm: form.width_cm !== '' ? Number(form.width_cm) : null,
        height_cm: form.height_cm !== '' ? Number(form.height_cm) : null,
        return_eligible: Boolean(form.return_eligible),
        warranty_info: form.warranty_info.trim() || null,
        country_of_origin: form.country_of_origin.trim() || null,
        is_featured: form.is_featured,
        is_new_arrival: form.is_new_arrival,
        is_bestseller: form.is_bestseller,
        seo_title: form.seo_title.trim() || null,
        seo_description: form.seo_description.trim() || null,
      };
      const isInitialCreate = !savedId;
      const result = savedId ? await productService.update(savedId, payload) : await productService.create(payload);
      setSavedId(result.id);

      if (catAttributes.length) {
        const entries = catAttributes.map((attr) => ({
          attribute_id: attr.id,
          custom_value: attrValues[attr.id] || '',
        }));
        await productService.saveProductAttributes(result.id, entries);
      }

      if (isInitialCreate) {
        setTab('variants');
      }

      addToast({
        type: 'success',
        title: isInitialCreate ? 'Saved as Draft — add Variant/SKU & Image next' : 'Product saved',
        message: result.name,
      });
      onSaved?.();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleAddVariant = async (e) => {
    e.preventDefault();
    if (!savedId) return;
    const errs = validatePricing({
      mrp: variantDraft.mrp,
      sellingPrice: variantDraft.selling_price,
      salePrice: variantDraft.sale_price,
    });
    if (!variantDraft.sku.trim()) errs.sku = 'Unique SKU is required.';
    if (!variantDraft.title.trim()) errs.title = 'Variant title is required.';
    if (Object.keys(errs).length) {
      setVariantErrors(errs);
      return;
    }

    const optionValues = {};
    if (variantDraft.color.trim()) optionValues.color = variantDraft.color.trim();
    if (variantDraft.size.trim()) optionValues.size = variantDraft.size.trim();

    setVariantErrors({});
    try {
      const saved = await productService.upsertVariant({
        product_id: savedId,
        sku: variantDraft.sku.trim().toUpperCase(),
        barcode: variantDraft.barcode.trim() || null,
        title: variantDraft.title.trim(),
        option_values: optionValues,
        mrp: Number(variantDraft.mrp),
        selling_price: Number(variantDraft.selling_price),
        sale_price: variantDraft.sale_price !== '' ? Number(variantDraft.sale_price) : null,
        price_valid_from: variantDraft.price_valid_from || null,
        price_valid_until: variantDraft.price_valid_until || null,
        weight_grams: variantDraft.weight_grams !== '' ? Number(variantDraft.weight_grams) : null,
        is_default: variants.length === 0 ? true : variantDraft.is_default,
        is_active: variantDraft.is_active,
      });
      if (Number(variantDraft.opening_qty) > 0) {
        await productService.setInitialVariantStock(saved.id, variantDraft.opening_qty).catch(() => {});
      }
      setVariants((prev) => [...prev, saved]);
      setVariantDraft(INITIAL_VARIANT);
      addToast({ type: 'success', title: 'Variant & opening stock saved', message: saved.sku });
      onSaved?.();
    } catch (err) {
      addToast({ type: 'error', title: 'Variant save failed', message: err.message });
    }
  };

  const processUploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !savedId) return;
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setUploadingProgress(`Uploading ${i + 1} of ${files.length}...`);
        const fileErr = validateProductImageFile(file);
        if (fileErr) {
          addToast({ type: 'error', title: file.name, message: fileErr });
          continue;
        }
        const img = await productService.uploadProductImage(savedId, file, {
          altText: imageAlt.trim() || form.name,
          isPrimary: images.length === 0 && i === 0,
          sortOrder: images.length + i,
          variantId: imageVariantId || null,
        });
        setImages((prev) => [...prev, img]);
      }
      setImageAlt('');
      addToast({ type: 'success', title: 'Images uploaded' });
      onSaved?.();
    } catch (err) {
      addToast({ type: 'error', title: 'Upload failed', message: err.message });
    } finally {
      setUploadingProgress('');
    }
  };

  const handleDropImageCard = async (targetImgId) => {
    if (!dragImgId || dragImgId === targetImgId) return;
    const fromIdx = images.findIndex((i) => i.id === dragImgId);
    const toIdx = images.findIndex((i) => i.id === targetImgId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reordered = [...images];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setImages(reordered);
    setDragImgId(null);

    try {
      await productService.reorderProductImages(reordered);
      addToast({ type: 'success', title: 'Image order updated' });
    } catch (err) {
      addToast({ type: 'error', title: 'Reorder failed', message: err.message });
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={savedId ? `Edit Product` : 'New Product'}
      subtitle={savedId ? form.name : 'Save general details first to unlock Variants & Storage Image uploads.'}
      width="max-w-3xl"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex flex-wrap gap-1">
          {[
            { id: 'general', label: 'General & Shipping' },
            { id: 'variants', label: `Variants & SKUs (${variants.length})`, disabled: !savedId },
            { id: 'images', label: `Images (${images.length})`, disabled: !savedId },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={t.disabled}
              onClick={() => setTab(t.id)}
              className={`rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                tab === t.id ? 'bg-ink text-white' : 'bg-surface-muted text-ink hover:bg-border/50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {savedId && form.status !== 'active' && variants.some((v) => v.is_active) && (
          <Button
            size="sm"
            variant="sage"
            loading={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await productService.update(savedId, { status: 'active' });
                setForm((f) => ({ ...f, status: 'active' }));
                addToast({ type: 'success', title: 'Published Live to Home & Shop', message: form.name });
                onSaved?.();
              } catch (err) {
                addToast({ type: 'error', title: 'Publish failed', message: err.message });
              } finally {
                setSaving(false);
              }
            }}
          >
            Publish Live to Home &amp; Shop
          </Button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted">Loading product details...</p>
      ) : (
        <>
          {tab === 'general' && (
            <form onSubmit={handleSaveGeneral} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Product Name" id="prod-name" required error={errors.name}>
                  <Input
                    id="prod-name"
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((f) => ({ ...f, name, slug: savedId ? f.slug : slugify(name) }));
                    }}
                  />
                </FormField>
                <FormField label="Canonical Slug" id="prod-slug" required error={errors.slug}>
                  <Input id="prod-slug" value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))} />
                </FormField>
                <FormField label="Product Code" id="prod-code">
                  <Input id="prod-code" value={form.product_code} onChange={(e) => setForm((f) => ({ ...f, product_code: e.target.value }))} placeholder="ZOV-PRD-001" />
                </FormField>
                <FormField label="SKU Reference Prefix" id="prod-skuprefix">
                  <Input id="prod-skuprefix" value={form.sku_prefix} onChange={(e) => setForm((f) => ({ ...f, sku_prefix: e.target.value }))} placeholder="ZOV-LIN" />
                </FormField>
                <FormField label="Brand" id="prod-brand">
                  <Select id="prod-brand" value={form.brand_id} onChange={(e) => setForm((f) => ({ ...f, brand_id: e.target.value }))}>
                    <option value="">Select Brand (Optional)</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="GST / Tax Category" id="prod-tax">
                  <Select id="prod-tax" value={form.tax_category_id} onChange={(e) => setForm((f) => ({ ...f, tax_category_id: e.target.value }))}>
                    <option value="">Default / Unassigned</option>
                    {taxCategories.map((tc) => (
                      <option key={tc.id} value={tc.id}>{tc.name} ({tc.code})</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="HSN Code (4/6/8 digits)" id="prod-hsn" error={errors.hsn_code}>
                  <Input id="prod-hsn" value={form.hsn_code} onChange={(e) => setForm((f) => ({ ...f, hsn_code: e.target.value }))} placeholder="e.g. 6205" />
                </FormField>
                <FormField label="Tax Pricing Mode" id="prod-taxinc">
                  <Select id="prod-taxinc" value={form.tax_inclusion_override} onChange={(e) => setForm((f) => ({ ...f, tax_inclusion_override: e.target.value }))}>
                    <option value="inherit">Inherit Store Default</option>
                    <option value="inclusive">GST Inclusive</option>
                    <option value="exclusive">GST Exclusive</option>
                  </Select>
                </FormField>
                <FormField label="HSN / Tax Review Status" id="prod-taxst">
                  <Select id="prod-taxst" value={form.tax_classification_status} onChange={(e) => setForm((f) => ({ ...f, tax_classification_status: e.target.value }))}>
                    <option value="unverified">Unverified</option>
                    <option value="pending_review">Pending GST Review</option>
                    <option value="verified">Verified</option>
                  </Select>
                </FormField>
                <FormField label="Category" id="prod-cat" required error={errors.category_id}>
                  <Select
                    id="prod-cat"
                    value={form.category_id}
                    onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value, subcategory_id: '' }))}
                  >
                    <option value="">Select Category</option>
                    {parentCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Subcategory" id="prod-subcat">
                  <Select
                    id="prod-subcat"
                    value={form.subcategory_id}
                    onChange={(e) => setForm((f) => ({ ...f, subcategory_id: e.target.value }))}
                    disabled={!form.category_id}
                  >
                    <option value="">None</option>
                    {subcategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Status" id="prod-status" error={errors.status}>
                  <Select id="prod-status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                    <option value="draft">Draft</option>
                    <option value="pending_approval">Pending Approval</option>
                    <option value="active">Active (Published to Shop)</option>
                    <option value="archived">Archived</option>
                  </Select>
                </FormField>
                <FormField label="Product Type" id="prod-type">
                  <Select id="prod-type" value={form.product_type} onChange={(e) => setForm((f) => ({ ...f, product_type: e.target.value }))}>
                    <option value="simple">Simple (Single SKU)</option>
                    <option value="variant">Variant (Size / Color / Specs)</option>
                  </Select>
                </FormField>
              </div>

              <FormField label="Short Description" id="prod-short">
                <Input id="prod-short" value={form.short_description} onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))} />
              </FormField>
              <FormField label="Full Description" id="prod-desc">
                <Textarea id="prod-desc" rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
              </FormField>
              <FormField label="Search Keywords (comma-separated)" id="prod-kw">
                <Input id="prod-kw" value={form.search_keywords_text} onChange={(e) => setForm((f) => ({ ...f, search_keywords_text: e.target.value }))} placeholder="linen shirt, summer wear, organic cotton" />
              </FormField>

              {catAttributes.length > 0 && (
                <div className="rounded-md border border-border bg-canvas/50 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Category-Specific Attributes</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {catAttributes.map((attr) => (
                      <FormField key={attr.id} label={attr.name} id={`attr-${attr.id}`}>
                        <Input
                          id={`attr-${attr.id}`}
                          value={attrValues[attr.id] || ''}
                          onChange={(e) => setAttrValues((v) => ({ ...v, [attr.id]: e.target.value }))}
                        />
                      </FormField>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-md border border-border bg-canvas/50 p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Shipping, Dimensions &amp; Policy</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <FormField label="Length (cm)" id="prod-l"><Input id="prod-l" type="number" step="0.1" value={form.length_cm} onChange={(e) => setForm((f) => ({ ...f, length_cm: e.target.value }))} /></FormField>
                  <FormField label="Width (cm)" id="prod-w"><Input id="prod-w" type="number" step="0.1" value={form.width_cm} onChange={(e) => setForm((f) => ({ ...f, width_cm: e.target.value }))} /></FormField>
                  <FormField label="Height (cm)" id="prod-h"><Input id="prod-h" type="number" step="0.1" value={form.height_cm} onChange={(e) => setForm((f) => ({ ...f, height_cm: e.target.value }))} /></FormField>
                  <FormField label="Origin Country" id="prod-orig"><Input id="prod-orig" value={form.country_of_origin} onChange={(e) => setForm((f) => ({ ...f, country_of_origin: e.target.value }))} placeholder="India" /></FormField>
                </div>
                <FormField label="Warranty Details" id="prod-warr">
                  <Input id="prod-warr" value={form.warranty_info} onChange={(e) => setForm((f) => ({ ...f, warranty_info: e.target.value }))} placeholder="1 Year Brand Warranty" />
                </FormField>
                <div className="flex flex-wrap gap-4 pt-1">
                  <Checkbox id="prod-trk" label="Track warehouse inventory" checked={form.track_inventory} onChange={(e) => setForm((f) => ({ ...f, track_inventory: e.target.checked }))} />
                  <Checkbox id="prod-ret" label="Return eligible" checked={form.return_eligible} onChange={(e) => setForm((f) => ({ ...f, return_eligible: e.target.checked }))} />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <Checkbox id="prod-feat" label="Featured" checked={form.is_featured} onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))} />
                <Checkbox id="prod-new" label="New Arrival" checked={form.is_new_arrival} onChange={(e) => setForm((f) => ({ ...f, is_new_arrival: e.target.checked }))} />
                <Checkbox id="prod-best" label="Best Seller" checked={form.is_bestseller} onChange={(e) => setForm((f) => ({ ...f, is_bestseller: e.target.checked }))} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-border pt-4">
                <FormField label="Meta SEO Title" id="prod-seotitle">
                  <Input id="prod-seotitle" value={form.seo_title} onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))} />
                </FormField>
                <FormField label="Meta SEO Description" id="prod-seodesc">
                  <Input id="prod-seodesc" value={form.seo_description} onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))} />
                </FormField>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <Button variant="secondary" onClick={onClose}>Close</Button>
                <Button type="submit" loading={saving}>Save Product</Button>
              </div>
            </form>
          )}

          {tab === 'variants' && savedId && (
            <div className="space-y-5">
              <form onSubmit={handleAddVariant} className="rounded-lg border border-border bg-canvas/50 p-4 space-y-3">
                <h3 className="font-serif text-lg font-medium flex items-center gap-2">
                  <Layers className="h-4 w-4" /> Add Variant / SKU
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="SKU (Unique)" id="var-sku" required error={variantErrors.sku}>
                    <Input id="var-sku" value={variantDraft.sku} onChange={(e) => setVariantDraft((v) => ({ ...v, sku: e.target.value }))} placeholder="ZOV-TEE-BLK-M" />
                  </FormField>
                  <FormField label="Variant Title" id="var-title" required error={variantErrors.title}>
                    <Input id="var-title" value={variantDraft.title} onChange={(e) => setVariantDraft((v) => ({ ...v, title: e.target.value }))} placeholder="Sage / M" />
                  </FormField>
                  <FormField label="Barcode / EAN" id="var-barcode">
                    <Input id="var-barcode" value={variantDraft.barcode} onChange={(e) => setVariantDraft((v) => ({ ...v, barcode: e.target.value }))} placeholder="8901234567890" />
                  </FormField>
                  <FormField label="Colour" id="var-color">
                    <Input id="var-color" value={variantDraft.color} onChange={(e) => setVariantDraft((v) => ({ ...v, color: e.target.value }))} placeholder="Sage" />
                  </FormField>
                  <FormField label="Size" id="var-size">
                    <Input id="var-size" value={variantDraft.size} onChange={(e) => setVariantDraft((v) => ({ ...v, size: e.target.value }))} placeholder="M" />
                  </FormField>
                  <FormField label="Weight (grams)" id="var-wt">
                    <Input id="var-wt" type="number" value={variantDraft.weight_grams} onChange={(e) => setVariantDraft((v) => ({ ...v, weight_grams: e.target.value }))} />
                  </FormField>
                  <FormField label="MRP (₹)" id="var-mrp" required error={variantErrors.mrp}>
                    <Input id="var-mrp" type="number" step="0.01" value={variantDraft.mrp} onChange={(e) => setVariantDraft((v) => ({ ...v, mrp: e.target.value }))} />
                  </FormField>
                  <FormField label="Selling Price (₹)" id="var-sp" required error={variantErrors.selling_price}>
                    <Input id="var-sp" type="number" step="0.01" value={variantDraft.selling_price} onChange={(e) => setVariantDraft((v) => ({ ...v, selling_price: e.target.value }))} />
                  </FormField>
                  <FormField label="Sale Price (₹)" id="var-sale" error={variantErrors.sale_price}>
                    <Input id="var-sale" type="number" step="0.01" value={variantDraft.sale_price} onChange={(e) => setVariantDraft((v) => ({ ...v, sale_price: e.target.value }))} />
                  </FormField>
                  <FormField label="Promo Valid From" id="var-vfrom">
                    <Input id="var-vfrom" type="datetime-local" value={variantDraft.price_valid_from} onChange={(e) => setVariantDraft((v) => ({ ...v, price_valid_from: e.target.value }))} />
                  </FormField>
                  <FormField label="Promo Valid Until" id="var-vto">
                    <Input id="var-vto" type="datetime-local" value={variantDraft.price_valid_until} onChange={(e) => setVariantDraft((v) => ({ ...v, price_valid_until: e.target.value }))} />
                  </FormField>
                  <FormField label="Opening Stock Qty" id="var-qty">
                    <Input id="var-qty" type="number" min="0" value={variantDraft.opening_qty} onChange={(e) => setVariantDraft((v) => ({ ...v, opening_qty: e.target.value }))} />
                  </FormField>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" /> Add SKU
                  </Button>
                </div>
              </form>

              <div className="divide-y divide-border rounded-lg border border-border">
                {variants.length === 0 ? (
                  <p className="p-4 text-sm text-ink-muted">No SKUs added yet. Add at least one SKU before publishing active.</p>
                ) : (
                  variants.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                      <div>
                        <p className="font-medium text-ink">
                          {v.title} <span className="text-xs text-ink-muted font-mono">({v.sku}{v.barcode ? ` · ${v.barcode}` : ''})</span>
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          MRP: {formatCurrency(v.mrp)} · Selling: {formatCurrency(v.selling_price)}
                          {v.sale_price != null ? ` · Sale: ${formatCurrency(v.sale_price)}` : ''}
                          {v.weight_grams ? ` · ${v.weight_grams}g` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={v.is_active ? 'success' : 'neutral'}>{v.is_active ? 'Active' : 'Inactive'}</Badge>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${v.sku}`}
                          onClick={async () => {
                            await productService.deleteVariant(v.id, v.sku);
                            setVariants((prev) => prev.filter((x) => x.id !== v.id));
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'images' && savedId && (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropActive(true);
                }}
                onDragLeave={() => setDropActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropActive(false);
                  processUploadFiles(e.dataTransfer.files);
                }}
                className={`rounded-lg border-2 border-dashed p-5 space-y-3 transition-colors ${
                  dropActive ? 'border-sage-dark bg-[#E2EDE5]/35' : 'border-border bg-canvas/50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-ink">
                  <ImagePlus className="h-4 w-4" /> Drag &amp; Drop or Browse Product Photography (`zovi-assets`)
                </div>
                <p className="text-xs text-ink-muted">
                  Recommended 2000×2000 px (min 1000×1000 px, 1:1 ratio). Accepted: JPG, PNG, WebP, AVIF up to 10 MB per image.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <FormField label="Default Alt Text" id="img-alt">
                    <Input id="img-alt" value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} placeholder={form.name} />
                  </FormField>
                  <FormField label="Link Variant (Optional)" id="img-var">
                    <Select id="img-var" value={imageVariantId} onChange={(e) => setImageVariantId(e.target.value)}>
                      <option value="">All Variants (Shared)</option>
                      {variants.map((v) => (
                        <option key={v.id} value={v.id}>{v.title} ({v.sku})</option>
                      ))}
                    </Select>
                  </FormField>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[6px] bg-ink px-4 min-h-[44px] text-sm font-medium text-white hover:bg-[#2E2D29]">
                    <Upload className="h-4 w-4" />
                    {uploadingProgress || 'Choose Images'}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      disabled={Boolean(uploadingProgress)}
                      onChange={(e) => processUploadFiles(e.target.files)}
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
                <p className="text-xs font-medium text-ink">Or link a product image URL / local studio path</p>
                <div className="flex flex-wrap gap-2">
                  <Input
                    aria-label="Image URL"
                    className="flex-1 min-w-[220px]"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="https://... or /images/prod-fashion.jpg"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        const added = await productService.addProductImageByUrl(savedId, {
                          url: imageUrlInput,
                          altText: imageAlt.trim() || form.name,
                          isPrimary: images.length === 0,
                          sortOrder: images.length,
                          variantId: imageVariantId || null,
                        });
                        setImages((prev) => [...prev, added]);
                        setImageUrlInput('');
                        addToast({ type: 'success', title: 'Image URL linked' });
                        onSaved?.();
                      } catch (err) {
                        addToast({ type: 'error', title: 'Could not link image', message: err.message });
                      }
                    }}
                  >
                    Add Image URL
                  </Button>
                </div>
              </div>

              {images.length === 0 ? (
                <p className="text-sm text-ink-muted">No product images uploaded yet.</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-ink-muted">Drag image cards to reorder gallery sequence.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        draggable
                        onDragStart={() => setDragImgId(img.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropImageCard(img.id)}
                        className="rounded-lg border border-border bg-surface p-2.5 space-y-2 cursor-move"
                      >
                        <div className="relative aspect-square rounded bg-surface-muted overflow-hidden flex items-center justify-center">
                          {img.signed_url ? (
                            <img src={img.signed_url} alt={img.alt_text || form.name} className="h-full w-full object-cover" />
                          ) : (
                            <span className="text-xs text-ink-muted">Preview unavailable</span>
                          )}
                          <span className="absolute left-1.5 top-1.5 rounded bg-surface/90 p-1 text-ink-muted">
                            <GripVertical className="h-3.5 w-3.5" />
                          </span>
                        </div>

                        <Input
                          aria-label="Image alt text"
                          value={img.alt_text || ''}
                          placeholder="Image alt text"
                          onChange={(e) => {
                            const val = e.target.value;
                            setImages((prev) => prev.map((x) => (x.id === img.id ? { ...x, alt_text: val } : x)));
                          }}
                          onBlur={(e) => productService.updateImageMeta(img.id, { alt_text: e.target.value }).catch(() => {})}
                        />

                        {variants.length > 0 && (
                          <Select
                            aria-label="Associate variant"
                            value={img.variant_id || ''}
                            onChange={async (e) => {
                              const vid = e.target.value || null;
                              await productService.updateImageMeta(img.id, { variant_id: vid });
                              setImages((prev) => prev.map((x) => (x.id === img.id ? { ...x, variant_id: vid } : x)));
                            }}
                          >
                            <option value="">All Variants</option>
                            {variants.map((v) => (
                              <option key={v.id} value={v.id}>{v.title}</option>
                            ))}
                          </Select>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                          <Button
                            size="sm"
                            variant={img.is_primary ? 'sage' : 'ghost'}
                            onClick={async () => {
                              await productService.setPrimaryImage(savedId, img.id);
                              setImages((prev) => prev.map((x) => ({ ...x, is_primary: x.id === img.id })));
                            }}
                          >
                            <Star className="h-3 w-3" />
                            {img.is_primary ? 'Primary' : 'Primary'}
                          </Button>
                          <div className="flex items-center gap-1">
                            <label className="inline-flex cursor-pointer items-center rounded px-2 py-1 text-xs text-ink-muted hover:bg-surface-muted" title="Replace image">
                              <RefreshCw className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/avif"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const err = validateProductImageFile(file);
                                  if (err) {
                                    addToast({ type: 'error', title: file.name, message: err });
                                    return;
                                  }
                                  const replaced = await productService.replaceProductImage(img, file);
                                  setImages((prev) => prev.map((x) => (x.id === img.id ? replaced : x)));
                                  addToast({ type: 'success', title: 'Image replaced' });
                                }}
                              />
                            </label>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Delete image"
                              onClick={async () => {
                                await productService.deleteProductImage(img);
                                setImages((prev) => prev.filter((x) => x.id !== img.id));
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-danger" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}
