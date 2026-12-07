import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { exportToCsv } from '../../utils/exportCsv';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/feedback/ModalDrawer';
import { Input, Select } from '../../components/forms/FormControls';
import { formatDate } from '../../utils/formatters';

export function ActivityLogsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [entityType, setEntityType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(25);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeLog, setActiveLog] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listActivityLogs({
        page,
        pageSize,
        entityType,
        search: debouncedSearch,
        startDate,
        endDate,
      });
      setRows(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, entityType, debouncedSearch, startDate, endDate, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Administrative Activity Logs"
        subtitle="Append-only audit trail of catalogue, pricing, inventory, order, role, and settings actions."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Activity Logs' }]}
        actions={
          rows.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                exportToCsv(
                  'zovii-activity-logs',
                  [
                    { key: 'created_at', label: 'Timestamp' },
                    { key: 'actor_email', label: 'Actor' },
                    { key: 'action', label: 'Action' },
                    { key: 'entity_type', label: 'Module' },
                    { key: 'entity_id', label: 'Record ID' },
                    { key: 'summary', label: 'Summary' },
                  ],
                  rows
                )
              }
            >
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          )
        }
      />

      <FilterBar search={search} onSearchChange={(val) => { setSearch(val); resetPage(); }} searchPlaceholder="Search actor email, action, summary...">
        <Select
          aria-label="Filter by module"
          className="w-48"
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            resetPage();
          }}
        >
          <option value="">All Modules</option>
          <option value="products">Products</option>
          <option value="product_variants">Variants / Pricing</option>
          <option value="product_images">Product Images</option>
          <option value="inventory">Inventory</option>
          <option value="orders">Orders</option>
          <option value="shipments">Shipments</option>
          <option value="suppliers">Suppliers</option>
          <option value="purchase_orders">Purchase Orders</option>
          <option value="coupons">Coupons</option>
          <option value="user_roles">Roles</option>
          <option value="website_settings">Settings</option>
        </Select>
        <Input type="date" aria-label="Start date" className="w-36" value={startDate} onChange={(e) => { setStartDate(e.target.value); resetPage(); }} />
        <Input type="date" aria-label="End date" className="w-36" value={endDate} onChange={(e) => { setEndDate(e.target.value); resetPage(); }} />
      </FilterBar>

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No activity logged yet"
        columns={[
          { key: 'created_at', label: 'Timestamp', render: (r) => formatDate(r.created_at, true) },
          { key: 'actor_email', label: 'Actor', render: (r) => r.actor_email || 'System' },
          { key: 'action', label: 'Action', render: (r) => <Badge tone="neutral">{r.action}</Badge> },
          { key: 'entity_type', label: 'Module' },
          { key: 'summary', label: 'Summary' },
          {
            key: 'details',
            label: 'Details',
            render: (r) => (
              <Button size="sm" variant="ghost" aria-label="Inspect activity details" onClick={() => setActiveLog(r)}>
                <Eye className="h-3.5 w-3.5" />
              </Button>
            ),
          },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal open={Boolean(activeLog)} onClose={() => setActiveLog(null)} title="Audit Event Details">
        {activeLog && (
          <div className="space-y-3 text-xs">
            <p><strong>Timestamp:</strong> {formatDate(activeLog.created_at, true)}</p>
            <p><strong>Actor:</strong> {activeLog.actor_email || 'System'}</p>
            <p><strong>Action:</strong> <code>{activeLog.action}</code></p>
            <p><strong>Module / Record ID:</strong> {activeLog.entity_type} / <code>{activeLog.entity_id || '—'}</code></p>
            <p><strong>Summary:</strong> {activeLog.summary}</p>
            <div>
              <p className="font-semibold mb-1">Metadata Snapshot</p>
              <pre className="rounded border border-border bg-canvas p-3 overflow-x-auto text-[11px]">
                {JSON.stringify(activeLog.metadata || {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
