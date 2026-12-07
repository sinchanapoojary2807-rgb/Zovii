import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Copy, Download, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { productService } from '../../services/productService';
import { brandService } from '../../services/brandService';
import { categoryService } from '../../services/categoryService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { exportToCsv } from '../../utils/exportCsv';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Checkbox, Select } from '../../components/forms/FormControls';
import { ConfirmDialog } from '../../components/feedback/ModalDrawer';
import { ProductFormDrawer } from './ProductFormDrawer';
import { formatCurrency } from '../../utils/formatters';

const STATUS_TONE = {
  active: 'success',
  draft: 'neutral',
  pending_approval: 'warning',
  archived: 'error',
};

export function ProductsPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [rows, setRows] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    Promise.all([brandService.listAllActive(), categoryService.listAll()])
      .then(([b, c]) => {
        setBrands(b);
        setCategories(c);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productService.list({
        page,
        pageSize,
        search: debouncedSearch,
        categoryId,
        brandId,
        status,
        sort,
      });
      setRows(res.items);
      setTotal(res.total);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, categoryId, brandId, status, sort, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkStatus = async (nextStatus) => {
    if (!selectedIds.length) return;
    try {
      await productService.bulkUpdateStatus(selectedIds, nextStatus);
      addToast({ type: 'success', title: `Updated ${selectedIds.length} product(s) to ${nextStatus}` });
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Bulk update failed', message: err.message });
    }
  };

  const handleDuplicate = async (row) => {
    try {
      await productService.duplicate(row.id);
      addToast({ type: 'success', title: 'Product duplicated as Draft', message: row.name });
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Duplicate failed', message: err.message });
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await productService.archive(archiveTarget.id, archiveTarget.name);
      addToast({ type: 'success', title: 'Product archived', message: archiveTarget.name });
      setArchiveTarget(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Archive failed', message: err.message });
    } finally {
      setArchiving(false);
    }
  };

  const handleSafeDelete = async () => {
    if (!deleteTarget) return;
    setArchiving(true);
    try {
      await productService.removeSafe(deleteTarget.id, deleteTarget.name);
      addToast({ type: 'success', title: 'Draft product deleted', message: deleteTarget.name });
      setDeleteTarget(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Cannot delete product', message: err.message });
    } finally {
      setArchiving(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'zovii-products',
      [
        { key: 'name', label: 'Product Name' },
        { key: 'slug', label: 'Slug' },
        { key: 'product_code', label: 'Product Code' },
        { label: 'Brand', value: (r) => r.brands?.name || '' },
        { label: 'Category', value: (r) => r.category?.name || '' },
        { key: 'status', label: 'Status' },
        { label: 'Default Selling Price', value: (r) => r.product_variants?.[0]?.selling_price ?? '' },
        { label: 'Variants Count', value: (r) => r.product_variants?.length || 0 },
      ],
      rows
    );
  };

  return (
    <div>
      <PageHeader
        title="Product Catalogue"
        subtitle="Manage multi-brand products, attributes, SKUs, Storage imagery, and storefront publication."
        breadcrumbs={[{ label: 'Catalogue' }, { label: 'Products' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {rows.length > 0 && (
              <Button size="sm" variant="secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            )}
            {can(PERMISSIONS.PRODUCTS_CREATE) && (
              <Button
                onClick={() => {
                  setEditingId(null);
                  setDrawerOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                New Product
              </Button>
            )}
          </div>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          resetPage();
        }}
        searchPlaceholder="Search name, slug, SKU, code..."
      >
        <Select
          aria-label="Filter by category"
          className="w-40"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            resetPage();
          }}
        >
          <option value="">All Categories</option>
          {categories.filter((c) => !c.parent_id).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select
          aria-label="Filter by brand"
          className="w-36"
          value={brandId}
          onChange={(e) => {
            setBrandId(e.target.value);
            resetPage();
          }}
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </Select>
        <Select
          aria-label="Filter by status"
          className="w-36"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            resetPage();
          }}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="archived">Archived</option>
        </Select>
        <Select aria-label="Sort products" className="w-36" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="name_asc">Name A–Z</option>
          <option value="name_desc">Name Z–A</option>
        </Select>
      </FilterBar>

      {selectedIds.length > 0 && can(PERMISSIONS.PRODUCTS_UPDATE) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-sage bg-surface px-4 py-2.5 text-xs">
          <span className="font-medium text-ink">{selectedIds.length} product(s) selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="sage" onClick={() => handleBulkStatus('active')}>Set Active</Button>
            <Button size="sm" variant="secondary" onClick={() => handleBulkStatus('draft')}>Set Draft</Button>
            {can(PERMISSIONS.PRODUCTS_ARCHIVE) && (
              <Button size="sm" variant="ghost" onClick={() => handleBulkStatus('archived')}>Archive Selected</Button>
            )}
          </div>
        </div>
      )}

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No products found"
        emptyDescription="Create your first product or adjust search/category filters."
        emptyActionLabel={can(PERMISSIONS.PRODUCTS_CREATE) ? 'Create Product' : undefined}
        onEmptyAction={() => {
          setEditingId(null);
          setDrawerOpen(true);
        }}
        columns={[
          {
            key: 'select',
            label: '',
            render: (r) => (
              <Checkbox
                id={`sel-${r.id}`}
                aria-label={`Select ${r.name}`}
                checked={selectedIds.includes(r.id)}
                onChange={() => toggleSelect(r.id)}
              />
            ),
          },
          {
            key: 'name',
            label: 'Product',
            render: (r) => (
              <div>
                <p className="font-medium text-ink">{r.name}</p>
                <p className="text-xs text-ink-muted">
                  {r.brands?.name || 'No Brand'} · {r.category?.name || 'Uncategorized'}
                  {r.subcategory?.name ? ` / ${r.subcategory.name}` : ''}
                </p>
              </div>
            ),
          },
          {
            key: 'variants',
            label: 'SKUs & Price',
            render: (r) => {
              const first = r.product_variants?.[0];
              if (!first) return <span className="text-xs text-ink-muted">No SKUs yet</span>;
              return (
                <div className="tabular-nums text-xs">
                  <p className="font-medium text-ink">{formatCurrency(first.selling_price)}</p>
                  <p className="text-ink-muted">{r.product_variants.length} variant(s) · {r.product_images?.length || 0} img</p>
                </div>
              );
            },
          },
          {
            key: 'status',
            label: 'Status',
            render: (r) => <Badge tone={STATUS_TONE[r.status] || 'neutral'}>{r.status}</Badge>,
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center justify-end gap-1">
                {r.status === 'active' && (
                  <Link
                    to={`/product/${r.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`View ${r.name} in shop`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-ink-muted hover:bg-surface-muted hover:text-ink"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
                {can(PERMISSIONS.PRODUCTS_UPDATE) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit ${r.name}`}
                    onClick={() => {
                      setEditingId(r.id);
                      setDrawerOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
                {can(PERMISSIONS.PRODUCTS_CREATE) && (
                  <Button size="sm" variant="ghost" aria-label={`Duplicate ${r.name}`} title="Duplicate Product" onClick={() => handleDuplicate(r)}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                )}
                {can(PERMISSIONS.PRODUCTS_ARCHIVE) && r.status !== 'archived' && (
                  <Button size="sm" variant="ghost" aria-label={`Archive ${r.name}`} onClick={() => setArchiveTarget(r)}>
                    <Archive className="h-3.5 w-3.5 text-warning" />
                  </Button>
                )}
                {can(PERMISSIONS.PRODUCTS_ARCHIVE) && r.status === 'draft' && (
                  <Button size="sm" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => setDeleteTarget(r)}>
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <ProductFormDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        productId={editingId}
        brands={brands}
        categories={categories}
        onSaved={load}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        loading={archiving}
        tone="primary"
        title="Archive Product"
        message={`Archive "${archiveTarget?.name}"? Archiving preserves historical order & invoice references safely.`}
        confirmLabel="Archive Product"
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleSafeDelete}
        loading={archiving}
        danger
        title="Delete Draft Product"
        message={`Permanently delete draft "${deleteTarget?.name}"? Products linked to orders cannot be deleted.`}
        confirmLabel="Delete Draft"
      />
    </div>
  );
}
