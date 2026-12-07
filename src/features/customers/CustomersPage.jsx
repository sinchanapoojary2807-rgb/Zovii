import React, { useCallback, useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { customerService } from '../../services/customerService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/feedback/ModalDrawer';
import { FormField, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function CustomersPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [detail, setDetail] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editStatus, setEditStatus] = useState('active');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.list({ page, pageSize, search: debouncedSearch, status: statusFilter });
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

  const openCustomer = async (row) => {
    setDrawerOpen(true);
    try {
      const res = await customerService.getDetail(row.id);
      setDetail(res);
      setEditStatus(res.customer.status);
      setEditNotes(res.customer.notes || '');
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to load customer', message: err.message });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!detail?.customer) return;
    setSaving(true);
    try {
      await customerService.updateStatus(detail.customer.id, editStatus, editNotes);
      addToast({ type: 'success', title: 'Customer updated' });
      load();
      setDrawerOpen(false);
    } catch (err) {
      addToast({ type: 'error', title: 'Update failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Customer Administration"
        subtitle="View customer profiles, saved addresses, and order history (auth credentials remain isolated)."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Customers' }]}
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          resetPage();
        }}
        searchPlaceholder="Search customer name, email, code..."
      >
        <Select aria-label="Status filter" className="w-40" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </Select>
      </FilterBar>

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No customer records found"
        emptyDescription="Public customer registration belongs to the storefront phase."
        columns={[
          {
            key: 'full_name',
            label: 'Customer',
            render: (r) => (
              <div>
                <p className="font-medium text-ink">{r.full_name}</p>
                <p className="text-xs text-ink-muted">{r.customer_code}</p>
              </div>
            ),
          },
          { key: 'email', label: 'Email' },
          { key: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
          {
            key: 'orders_summary',
            label: 'Orders / Spend',
            render: (r) => {
              const list = r.orders || [];
              const spend = list.filter((o) => o.order_status !== 'cancelled').reduce((s, o) => s + Number(o.grand_total || 0), 0);
              return (
                <div className="tabular-nums text-xs">
                  <p className="font-medium text-ink">{list.length} order{list.length === 1 ? '' : 's'}</p>
                  <p className="text-ink-muted">{formatCurrency(spend)}</p>
                </div>
              );
            },
          },
          { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'active' ? 'success' : 'error'}>{r.status}</Badge> },
          { key: 'registered_at', label: 'Registered', render: (r) => formatDate(r.registered_at) },
          {
            key: 'actions',
            label: 'Profile',
            render: (r) => (
              <Button size="sm" variant="ghost" onClick={() => openCustomer(r)} aria-label={`View ${r.full_name}`}>
                <Eye className="h-4 w-4" />
              </Button>
            ),
          },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={detail?.customer?.full_name || 'Customer Profile'}
        subtitle={detail?.customer?.customer_code}
      >
        {!detail ? (
          <p className="text-sm text-ink-muted">Loading profile...</p>
        ) : (
          <div className="space-y-6 text-sm">
            <div className="rounded-lg border border-border bg-canvas/50 p-4 text-xs space-y-1">
              <p><strong>Email:</strong> {detail.customer.email}</p>
              <p><strong>Phone:</strong> {detail.customer.phone || '—'}</p>
              <p><strong>Registered:</strong> {formatDate(detail.customer.registered_at, true)}</p>
            </div>

            <div>
              <h3 className="font-serif text-lg font-medium mb-2">Addresses ({detail.addresses.length})</h3>
              {detail.addresses.length === 0 ? (
                <p className="text-xs text-ink-muted">No saved addresses.</p>
              ) : (
                <div className="space-y-2">
                  {detail.addresses.map((a) => (
                    <div key={a.id} className="rounded border border-border p-3 text-xs">
                      <p className="font-semibold">{a.label} — {a.recipient_name}</p>
                      <p className="text-ink-muted">{a.address_line1}, {a.city}, {a.state} - {a.pin_code}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-serif text-lg font-medium mb-2">Order History ({detail.orders.length})</h3>
              {detail.orders.length === 0 ? (
                <p className="text-xs text-ink-muted">No orders yet.</p>
              ) : (
                <div className="divide-y divide-border rounded border border-border">
                  {detail.orders.map((o) => (
                    <div key={o.id} className="flex justify-between p-2.5 text-xs">
                      <span>{o.order_number} ({formatDate(o.placed_at)})</span>
                      <span className="font-medium">{formatCurrency(o.grand_total)} · {o.order_status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {can(PERMISSIONS.CUSTOMERS_UPDATE) && (
              <form onSubmit={handleSave} className="rounded-lg border border-border p-4 space-y-3">
                <FormField label="Account Status" id="cust-status">
                  <Select id="cust-status" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </Select>
                </FormField>
                <FormField label="Internal Support Notes" id="cust-notes">
                  <Textarea id="cust-notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                </FormField>
                <Button type="submit" size="sm" loading={saving}>Update Customer</Button>
              </form>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
