import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Building2, Download, Plus } from 'lucide-react';
import { inventoryService } from '../../services/inventoryService';
import { useToast } from '../../app/providers/ToastProvider';
import { usePagination } from '../../hooks/usePagination';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { exportToCsv } from '../../utils/exportCsv';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatDate } from '../../utils/formatters';

export function InventoryPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const [tab, setTab] = useState('stock');
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [alertFilter, setAlertFilter] = useState(''); // '' | 'low' | 'out'
  const { page, pageSize, total, setPage, setTotal } = usePagination(20);

  const [warehouses, setWarehouses] = useState([]);
  const [variants, setVariants] = useState([]);
  const [stockRows, setStockRows] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({
    warehouseId: '',
    variantId: '',
    movementType: 'receipt',
    quantityDelta: '',
    reason: '',
  });

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    variantId: '',
    quantity: '',
    reason: '',
  });

  const [whOpen, setWhOpen] = useState(false);
  const [whForm, setWhForm] = useState({ code: '', name: '', city: '', state: '', pin_code: '', is_default: false });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [whs, vars] = await Promise.all([
        inventoryService.listWarehouses(),
        inventoryService.listAllVariantsForPicker(),
      ]);
      setWarehouses(whs);
      setVariants(vars);
      if (tab === 'stock') {
        const res = await inventoryService.listInventory({
          page,
          pageSize,
          warehouseId: warehouseFilter,
          stockFilter: alertFilter === 'out' ? 'out' : '',
        });
        setStockRows(res.items);
        setTotal(res.total);
      } else {
        const res = await inventoryService.listMovements({ page, pageSize });
        setMovements(res.items);
        setTotal(res.total);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, page, pageSize, warehouseFilter, alertFilter, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredStockRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockRows.filter((r) => {
      if (alertFilter === 'low' && !(r.available_qty > 0 && r.available_qty <= r.low_stock_threshold)) return false;
      if (q) {
        const text = `${r.product_variants?.sku || ''} ${r.product_variants?.title || ''} ${r.product_variants?.products?.name || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [stockRows, search, alertFilter]);

  const openAdjustModal = (row = null) => {
    setAdjForm({
      warehouseId: row?.warehouse_id || warehouses[0]?.id || '',
      variantId: row?.variant_id || variants[0]?.id || '',
      movementType: 'receipt',
      quantityDelta: '',
      reason: '',
    });
    setAdjustOpen(true);
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    const delta = Number(adjForm.quantityDelta);
    if (!adjForm.warehouseId || !adjForm.variantId || !delta) {
      addToast({ type: 'error', title: 'Validation', message: 'Warehouse, SKU, and non-zero quantity are required.' });
      return;
    }
    setSaving(true);
    try {
      await inventoryService.adjustStock(adjForm);
      addToast({ type: 'success', title: 'Stock updated atomically', message: 'Movement & audit log recorded.' });
      setAdjustOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Adjustment rejected', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!transferForm.sourceWarehouseId || !transferForm.destinationWarehouseId || !transferForm.variantId || !Number(transferForm.quantity)) {
      addToast({ type: 'error', title: 'Validation', message: 'Select distinct source/destination warehouses, SKU, and positive quantity.' });
      return;
    }
    setSaving(true);
    try {
      await inventoryService.transferStock(transferForm);
      addToast({ type: 'success', title: 'Stock transferred across warehouses' });
      setTransferOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Transfer failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWarehouse = async (e) => {
    e.preventDefault();
    if (!whForm.code.trim() || !whForm.name.trim()) return;
    setSaving(true);
    try {
      await inventoryService.createWarehouse({
        ...whForm,
        code: whForm.code.trim().toUpperCase(),
        name: whForm.name.trim(),
        is_active: true,
      });
      addToast({ type: 'success', title: 'Warehouse created' });
      setWhOpen(false);
      setWhForm({ code: '', name: '', city: '', state: '', pin_code: '', is_default: false });
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Warehouse error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Inventory & Stock Movements"
        subtitle="Available = On-hand − Reserved. Every adjustment and transfer runs atomically with audit logs."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Inventory' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {filteredStockRows.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  exportToCsv(
                    'zovii-inventory',
                    [
                      { label: 'SKU', value: (r) => r.product_variants?.sku || '' },
                      { label: 'Product', value: (r) => r.product_variants?.products?.name || '' },
                      { label: 'Warehouse', value: (r) => r.warehouses?.name || '' },
                      { key: 'on_hand_qty', label: 'On Hand' },
                      { key: 'reserved_qty', label: 'Reserved' },
                      { key: 'available_qty', label: 'Available' },
                      { key: 'low_stock_threshold', label: 'Reorder Level' },
                    ],
                    filteredStockRows
                  )
                }
              >
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {can(PERMISSIONS.INVENTORY_ADJUST) && (
              <>
                <Button size="sm" variant="secondary" onClick={() => setWhOpen(true)}>
                  <Building2 className="h-4 w-4" /> Add Warehouse
                </Button>
                {warehouses.length > 1 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setTransferForm({
                        sourceWarehouseId: warehouses[0]?.id || '',
                        destinationWarehouseId: warehouses[1]?.id || '',
                        variantId: variants[0]?.id || '',
                        quantity: '',
                        reason: '',
                      });
                      setTransferOpen(true);
                    }}
                  >
                    <ArrowLeftRight className="h-4 w-4" /> Transfer Stock
                  </Button>
                )}
                <Button onClick={() => openAdjustModal(null)}>
                  <Plus className="h-4 w-4" />
                  Adjust Stock
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'stock' ? 'primary' : 'secondary'} onClick={() => { setTab('stock'); setPage(1); }}>
            Warehouse Stock
          </Button>
          <Button size="sm" variant={tab === 'movements' ? 'primary' : 'secondary'} onClick={() => { setTab('movements'); setPage(1); }}>
            Movement History
          </Button>
        </div>

        {tab === 'stock' && (
          <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search SKU or product...">
            <Select aria-label="Filter stock status" className="w-40" value={alertFilter} onChange={(e) => { setAlertFilter(e.target.value); setPage(1); }}>
              <option value="">All Stock Levels</option>
              <option value="low">Low Stock Alerts</option>
              <option value="out">Out of Stock</option>
            </Select>
            <Select
              aria-label="Filter by warehouse"
              className="w-52"
              value={warehouseFilter}
              onChange={(e) => { setWarehouseFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
              ))}
            </Select>
          </FilterBar>
        )}
      </div>

      {tab === 'stock' ? (
        <DataTable
          loading={loading}
          error={error}
          onRetry={load}
          rows={filteredStockRows}
          emptyTitle="No inventory records yet"
          emptyDescription="Use Adjust Stock to record opening stock receipts for a SKU."
          emptyActionLabel={can(PERMISSIONS.INVENTORY_ADJUST) ? 'Record Stock Receipt' : undefined}
          onEmptyAction={() => openAdjustModal(null)}
          columns={[
            {
              key: 'sku',
              label: 'SKU / Product',
              render: (r) => (
                <div>
                  <p className="font-mono text-xs font-semibold text-ink">{r.product_variants?.sku}</p>
                  <p className="text-xs text-ink-muted">
                    {r.product_variants?.products?.name} — {r.product_variants?.title}
                  </p>
                </div>
              ),
            },
            { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouses?.name || '—' },
            {
              key: 'counts',
              label: 'On Hand / Reserved / Available',
              render: (r) => (
                <span className="tabular-nums text-xs">
                  {r.on_hand_qty} / {r.reserved_qty} /{' '}
                  <strong className={r.available_qty <= r.low_stock_threshold ? 'text-danger' : 'text-success'}>
                    {r.available_qty}
                  </strong>
                </span>
              ),
            },
            {
              key: 'status',
              label: 'Stock Alert',
              render: (r) =>
                r.available_qty === 0 ? (
                  <Badge tone="error">Out of Stock</Badge>
                ) : r.available_qty <= r.low_stock_threshold ? (
                  <Badge tone="warning">Low Stock (&le;{r.low_stock_threshold})</Badge>
                ) : (
                  <Badge tone="success">Healthy</Badge>
                ),
            },
            { key: 'updated_at', label: 'Updated', render: (r) => formatDate(r.updated_at) },
            {
              key: 'actions',
              label: 'Action',
              render: (r) =>
                can(PERMISSIONS.INVENTORY_ADJUST) ? (
                  <Button size="sm" variant="ghost" onClick={() => openAdjustModal(r)}>Adjust</Button>
                ) : null,
            },
          ]}
        />
      ) : (
        <DataTable
          loading={loading}
          error={error}
          onRetry={load}
          rows={movements}
          emptyTitle="No stock movements recorded"
          columns={[
            { key: 'created_at', label: 'Timestamp', render: (r) => formatDate(r.created_at, true) },
            { key: 'sku', label: 'SKU', render: (r) => <span className="font-mono text-xs">{r.product_variants?.sku}</span> },
            { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouses?.name || '—' },
            { key: 'movement_type', label: 'Type', render: (r) => <Badge tone="neutral">{r.movement_type}</Badge> },
            {
              key: 'quantity_change',
              label: 'Delta',
              render: (r) => (
                <span className={`font-semibold tabular-nums ${r.quantity_change > 0 ? 'text-success' : 'text-danger'}`}>
                  {r.quantity_change > 0 ? `+${r.quantity_change}` : r.quantity_change}
                </span>
              ),
            },
            { key: 'reason', label: 'Reason' },
            { key: 'actor', label: 'By', render: (r) => r.profiles?.email || 'System' },
          ]}
        />
      )}

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Atomic Stock Adjustment"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustOpen(false)}>Cancel</Button>
            <Button type="submit" form="inv-adjust-form" loading={saving}>Apply Adjustment</Button>
          </>
        }
      >
        <form id="inv-adjust-form" onSubmit={handleAdjustSubmit} className="space-y-4">
          <FormField label="Warehouse" id="adj-wh" required>
            <Select id="adj-wh" value={adjForm.warehouseId} onChange={(e) => setAdjForm((f) => ({ ...f, warehouseId: e.target.value }))}>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Product Variant / SKU" id="adj-var" required>
            <Select id="adj-var" value={adjForm.variantId} onChange={(e) => setAdjForm((f) => ({ ...f, variantId: e.target.value }))}>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>{v.sku} — {v.products?.name} ({v.title})</option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Movement Type" id="adj-type">
              <Select id="adj-type" value={adjForm.movementType} onChange={(e) => setAdjForm((f) => ({ ...f, movementType: e.target.value }))}>
                <option value="receipt">Stock Receipt (+)</option>
                <option value="deduction">Stock Deduction (-)</option>
                <option value="manual_adjustment">Manual Adjustment (+/-)</option>
                <option value="damaged">Mark Damaged</option>
                <option value="return_restock">Return Restock (+)</option>
              </Select>
            </FormField>
            <FormField label="Quantity" id="adj-qty" required>
              <Input id="adj-qty" type="number" value={adjForm.quantityDelta} onChange={(e) => setAdjForm((f) => ({ ...f, quantityDelta: e.target.value }))} placeholder="10" />
            </FormField>
          </div>
          <FormField label="Reason / Reference" id="adj-reason">
            <Textarea id="adj-reason" value={adjForm.reason} onChange={(e) => setAdjForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Opening stock receipt or cycle count note" />
          </FormField>
        </form>
      </Modal>

      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Inter-Warehouse Stock Transfer"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>Cancel</Button>
            <Button type="submit" form="inv-transfer-form" loading={saving}>Transfer Stock</Button>
          </>
        }
      >
        <form id="inv-transfer-form" onSubmit={handleTransferSubmit} className="space-y-3">
          <FormField label="Source Warehouse" id="tr-src" required>
            <Select id="tr-src" value={transferForm.sourceWarehouseId} onChange={(e) => setTransferForm((f) => ({ ...f, sourceWarehouseId: e.target.value }))}>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </Select>
          </FormField>
          <FormField label="Destination Warehouse" id="tr-dst" required>
            <Select id="tr-dst" value={transferForm.destinationWarehouseId} onChange={(e) => setTransferForm((f) => ({ ...f, destinationWarehouseId: e.target.value }))}>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </Select>
          </FormField>
          <FormField label="SKU" id="tr-var" required>
            <Select id="tr-var" value={transferForm.variantId} onChange={(e) => setTransferForm((f) => ({ ...f, variantId: e.target.value }))}>
              {variants.map((v) => <option key={v.id} value={v.id}>{v.sku} — {v.products?.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Transfer Quantity" id="tr-qty" required>
            <Input id="tr-qty" type="number" min="1" value={transferForm.quantity} onChange={(e) => setTransferForm((f) => ({ ...f, quantity: e.target.value }))} />
          </FormField>
          <FormField label="Transfer Note" id="tr-reason">
            <Input id="tr-reason" value={transferForm.reason} onChange={(e) => setTransferForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Regional hub rebalance" />
          </FormField>
        </form>
      </Modal>

      <Modal
        open={whOpen}
        onClose={() => setWhOpen(false)}
        title="Add Fulfilment Warehouse"
        footer={
          <>
            <Button variant="secondary" onClick={() => setWhOpen(false)}>Cancel</Button>
            <Button type="submit" form="wh-form" loading={saving}>Create Warehouse</Button>
          </>
        }
      >
        <form id="wh-form" onSubmit={handleSaveWarehouse} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Code" id="wh-code" required><Input id="wh-code" value={whForm.code} onChange={(e) => setWhForm((f) => ({ ...f, code: e.target.value }))} placeholder="WH-BLR" /></FormField>
            <FormField label="Name" id="wh-name" required><Input id="wh-name" value={whForm.name} onChange={(e) => setWhForm((f) => ({ ...f, name: e.target.value }))} placeholder="Bengaluru Hub" /></FormField>
            <FormField label="City" id="wh-city"><Input id="wh-city" value={whForm.city} onChange={(e) => setWhForm((f) => ({ ...f, city: e.target.value }))} /></FormField>
            <FormField label="PIN Code" id="wh-pin"><Input id="wh-pin" value={whForm.pin_code} onChange={(e) => setWhForm((f) => ({ ...f, pin_code: e.target.value }))} /></FormField>
          </div>
          <Checkbox id="wh-def" label="Default warehouse" checked={whForm.is_default} onChange={(e) => setWhForm((f) => ({ ...f, is_default: e.target.checked }))} />
        </form>
      </Modal>
    </div>
  );
}
