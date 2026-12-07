import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText, Printer, Truck } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { taxService } from '../../services/taxService';
import { InvoicePreviewModal } from '../../components/feedback/InvoicePreviewModal';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { exportToCsv } from '../../utils/exportCsv';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/feedback/ModalDrawer';
import { FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function OrdersPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [orderStatus, setOrderStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [detail, setDetail] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusForm, setStatusForm] = useState({ order_status: '', payment_status: '', fulfilment_status: '', note: '' });
  const [shipForm, setShipForm] = useState({ id: '', carrier_name: '', tracking_number: '', tracking_url: '', status: 'pending' });
  const [saving, setSaving] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceDetail, setInvoiceDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await orderService.list({ page, pageSize, search: debouncedSearch, orderStatus, paymentStatus });
      setRows(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, orderStatus, paymentStatus, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const openOrder = async (row) => {
    setDrawerOpen(true);
    try {
      const res = await orderService.getDetail(row.id);
      setDetail(res);
      setStatusForm({
        order_status: res.order.order_status,
        payment_status: res.order.payment_status,
        fulfilment_status: res.order.fulfilment_status,
        note: '',
      });
      const existingShip = res.shipments?.[0];
      setShipForm({
        id: existingShip?.id || '',
        carrier_name: existingShip?.carrier_name || '',
        tracking_number: existingShip?.tracking_number || '',
        tracking_url: existingShip?.tracking_url || '',
        status: existingShip?.status || 'pending',
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to load order', message: err.message });
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!detail?.order) return;
    if (statusForm.order_status === 'cancelled' && !can(PERMISSIONS.ORDERS_CANCEL)) {
      addToast({ type: 'error', title: 'Forbidden', message: 'You lack orders.cancel permission.' });
      return;
    }
    if (statusForm.payment_status !== detail.order.payment_status && !statusForm.note.trim()) {
      addToast({
        type: 'error',
        title: 'Verification Note Required',
        message: 'Changing payment status requires a documented verification/COD collection reference note.',
      });
      return;
    }
    setSaving(true);
    try {
      await orderService.updateStatuses(detail.order.id, {
        previousOrderStatus: detail.order.order_status,
        ...statusForm,
      });
      addToast({ type: 'success', title: 'Order status updated', message: detail.order.order_number });
      await openOrder(detail.order);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Update failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveShipment = async (e) => {
    e.preventDefault();
    if (!detail?.order) return;
    setSaving(true);
    try {
      await orderService.saveShipment({
        ...(shipForm.id ? { id: shipForm.id } : {}),
        order_id: detail.order.id,
        carrier_name: shipForm.carrier_name.trim() || null,
        tracking_number: shipForm.tracking_number.trim() || null,
        tracking_url: shipForm.tracking_url.trim() || null,
        status: shipForm.status,
        ...(shipForm.status === 'in_transit' ? { shipped_at: new Date().toISOString() } : {}),
        ...(shipForm.status === 'delivered' ? { delivered_at: new Date().toISOString() } : {}),
      });
      addToast({ type: 'success', title: 'Shipment tracking saved' });
      await openOrder(detail.order);
    } catch (err) {
      addToast({ type: 'error', title: 'Shipment save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleIssueOrViewInvoice = async () => {
    if (!detail?.order) return;
    const existingInv = (detail.invoices || []).find((i) => i.status !== 'cancelled');
    try {
      let invId = existingInv?.id;
      if (!invId) {
        const res = await taxService.issueOrderInvoice(detail.order.id);
        invId = res.invoice_id;
        addToast({ type: 'success', title: 'Tax invoice issued', message: res.invoice_number });
        await openOrder(detail.order);
      }
      const fullInv = await taxService.getInvoiceDetail(invId);
      setInvoiceDetail(fullInv);
      setInvoiceModalOpen(true);
    } catch (err) {
      addToast({ type: 'error', title: 'Invoice error', message: err.message });
    }
  };

  const isCodOrder = (detail?.order?.payment_method_label || '').toLowerCase().includes('cash');

  return (
    <div>
      <PageHeader
        title="Order Administration"
        subtitle="Inspect order snapshots, shipping addresses, courier tracking, and audited status transitions."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Orders' }]}
        actions={
          rows.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                exportToCsv(
                  'zovii-orders',
                  [
                    { key: 'order_number', label: 'Order #' },
                    { key: 'customer_name_snapshot', label: 'Customer' },
                    { key: 'customer_email_snapshot', label: 'Email' },
                    { key: 'order_status', label: 'Order Status' },
                    { key: 'payment_status', label: 'Payment Status' },
                    { key: 'grand_total', label: 'Grand Total (INR)' },
                    { key: 'placed_at', label: 'Placed At' },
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

      <FilterBar
        search={search}
        onSearchChange={(val) => { setSearch(val); resetPage(); }}
        searchPlaceholder="Search order number, customer name, email..."
      >
        <Select aria-label="Order status" className="w-40" value={orderStatus} onChange={(e) => { setOrderStatus(e.target.value); resetPage(); }}>
          <option value="">All Order States</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </Select>
        <Select aria-label="Payment status" className="w-40" value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value); resetPage(); }}>
          <option value="">All Payment States</option>
          <option value="pending">Pending</option>
          <option value="cod_pending">COD Pending</option>
          <option value="paid">Paid</option>
          <option value="refunded">Refunded</option>
        </Select>
      </FilterBar>

      <DataTable
        loading={loading}
        error={error}
        onRetry={load}
        rows={rows}
        emptyTitle="No orders found"
        columns={[
          {
            key: 'order_number',
            label: 'Order',
            render: (r) => (
              <div>
                <p className="font-mono text-xs font-semibold text-ink">{r.order_number}</p>
                <p className="text-xs text-ink-muted">{formatDate(r.placed_at, true)}</p>
              </div>
            ),
          },
          {
            key: 'customer',
            label: 'Customer',
            render: (r) => (
              <div>
                <p className="text-sm text-ink">{r.customer_name_snapshot}</p>
                <p className="text-xs text-ink-muted">{r.customer_email_snapshot}</p>
              </div>
            ),
          },
          { key: 'order_status', label: 'Order Status', render: (r) => <Badge tone={r.order_status === 'cancelled' ? 'error' : 'sage'}>{r.order_status}</Badge> },
          { key: 'payment_status', label: 'Payment', render: (r) => <Badge tone={r.payment_status === 'paid' ? 'success' : 'warning'}>{r.payment_status}</Badge> },
          { key: 'grand_total', label: 'Total', render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.grand_total)}</span> },
          {
            key: 'actions',
            label: 'Inspect',
            render: (r) => (
              <Button size="sm" variant="ghost" onClick={() => openOrder(r)} aria-label={`Inspect ${r.order_number}`}>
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
        title={detail?.order ? `Order ${detail.order.order_number}` : 'Order Details'}
        subtitle={detail?.order ? `Placed ${formatDate(detail.order.placed_at, true)}` : ''}
        width="max-w-2xl"
      >
        {!detail ? (
          <p className="text-sm text-ink-muted">Loading order details...</p>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap justify-end gap-2">
              {(can(PERMISSIONS.INVOICES_READ) || can(PERMISSIONS.TAXES_MANAGE)) && (
                <Button size="sm" variant="secondary" onClick={handleIssueOrViewInvoice}>
                  <FileText className="h-3.5 w-3.5" />
                  {(detail.invoices || []).some((i) => i.status !== 'cancelled') ? 'View Tax Invoice' : 'Issue Tax Invoice'}
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Order / Slip
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-border bg-canvas/50 p-4 text-xs">
              <div>
                <p className="font-semibold text-ink mb-1">Customer Snapshot</p>
                <p>{detail.order.customer_name_snapshot}</p>
                <p className="text-ink-muted">{detail.order.customer_email_snapshot}</p>
                <p className="text-ink-muted">{detail.order.customer_phone_snapshot || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-ink mb-1">Shipping Address</p>
                {detail.order.shipping_address_snapshot?.address_line1 ? (
                  <>
                    <p>{detail.order.shipping_address_snapshot.recipient_name}</p>
                    <p className="text-ink-muted">{detail.order.shipping_address_snapshot.address_line1}</p>
                    <p className="text-ink-muted">
                      {detail.order.shipping_address_snapshot.city}, {detail.order.shipping_address_snapshot.state} — {detail.order.shipping_address_snapshot.pin_code}
                    </p>
                  </>
                ) : (
                  <p className="text-ink-muted">No address snapshot recorded.</p>
                )}
              </div>
              <div className="tabular-nums space-y-0.5">
                <p className="font-semibold text-ink mb-1">Totals ({detail.order.payment_method_label || 'COD'})</p>
                <p>Subtotal: {formatCurrency(detail.order.subtotal)}</p>
                <p>Discount: -{formatCurrency(detail.order.discount_total)}</p>
                <p>Tax: {formatCurrency(detail.order.tax_total)}</p>
                <p>Shipping: {formatCurrency(detail.order.shipping_total)}</p>
                <p className="font-semibold text-sm text-ink pt-1">Grand Total: {formatCurrency(detail.order.grand_total)}</p>
              </div>
            </div>

            <div>
              <h3 className="font-serif text-lg font-medium mb-2">Line Items (Historical Price Snapshots)</h3>
              <div className="divide-y divide-border rounded-lg border border-border">
                {detail.items.map((item) => (
                  <div key={item.id} className="flex justify-between p-3 text-xs">
                    <div>
                      <p className="font-medium text-ink">{item.product_name_snapshot}</p>
                      <p className="text-ink-muted">{item.variant_title_snapshot} · SKU: {item.sku_snapshot} · Qty: {item.quantity}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-medium">{formatCurrency(item.line_total)}</p>
                      <p className="text-ink-muted">Unit: {formatCurrency(item.unit_price_snapshot)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {can(PERMISSIONS.ORDERS_UPDATE) && (
              <form onSubmit={handleUpdateStatus} className="rounded-lg border border-border p-4 space-y-3">
                <h3 className="font-serif text-lg font-medium">Update Order &amp; Fulfilment</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Order Status" id="os-order">
                    <Select id="os-order" value={statusForm.order_status} onChange={(e) => setStatusForm((f) => ({ ...f, order_status: e.target.value }))}>
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="processing">Processing</option>
                      <option value="packed">Packed</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="returned">Returned</option>
                    </Select>
                  </FormField>
                  <FormField label="Payment Status (Guarded)" id="os-pay">
                    <Select
                      id="os-pay"
                      disabled={!isCodOrder}
                      value={statusForm.payment_status}
                      onChange={(e) => setStatusForm((f) => ({ ...f, payment_status: e.target.value }))}
                    >
                      <option value="pending">Pending</option>
                      <option value="cod_pending">COD Pending</option>
                      {isCodOrder && <option value="paid">Paid (COD Collected)</option>}
                      <option value="failed">Failed</option>
                    </Select>
                  </FormField>
                  <FormField label="Fulfilment" id="os-ful">
                    <Select id="os-ful" value={statusForm.fulfilment_status} onChange={(e) => setStatusForm((f) => ({ ...f, fulfilment_status: e.target.value }))}>
                      <option value="unfulfilled">Unfulfilled</option>
                      <option value="partially_fulfilled">Partially Fulfilled</option>
                      <option value="fulfilled">Fulfilled</option>
                      <option value="returned">Returned</option>
                      <option value="cancelled">Cancelled</option>
                    </Select>
                  </FormField>
                </div>
                {!isCodOrder && (
                  <p className="text-[11px] text-ink-muted">
                    Online payment &amp; refund transitions require verified payment gateway webhooks (Phase 4) and cannot be flipped manually.
                  </p>
                )}
                <FormField label="Status Audit Note / Collection Proof" id="os-note">
                  <Textarea id="os-note" rows={2} value={statusForm.note} onChange={(e) => setStatusForm((f) => ({ ...f, note: e.target.value }))} placeholder="Reason or courier COD collection reference..." />
                </FormField>
                <Button type="submit" size="sm" loading={saving}>Save Status Update</Button>
              </form>
            )}

            {can(PERMISSIONS.SHIPPING_MANAGE) && (
              <form onSubmit={handleSaveShipment} className="rounded-lg border border-border p-4 space-y-3">
                <h3 className="font-serif text-lg font-medium flex items-center gap-2">
                  <Truck className="h-4 w-4" /> Shipment &amp; Tracking Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Courier Partner" id="sh-car"><Input id="sh-car" value={shipForm.carrier_name} onChange={(e) => setShipForm((f) => ({ ...f, carrier_name: e.target.value }))} placeholder="Delhivery / BlueDart" /></FormField>
                  <FormField label="Tracking Number" id="sh-trk"><Input id="sh-trk" value={shipForm.tracking_number} onChange={(e) => setShipForm((f) => ({ ...f, tracking_number: e.target.value }))} /></FormField>
                  <FormField label="Tracking URL" id="sh-url"><Input id="sh-url" value={shipForm.tracking_url} onChange={(e) => setShipForm((f) => ({ ...f, tracking_url: e.target.value }))} /></FormField>
                  <FormField label="Shipment Status" id="sh-st">
                    <Select id="sh-st" value={shipForm.status} onChange={(e) => setShipForm((f) => ({ ...f, status: e.target.value }))}>
                      <option value="pending">Pending</option>
                      <option value="label_created">Label Created</option>
                      <option value="in_transit">In Transit</option>
                      <option value="out_for_delivery">Out for Delivery</option>
                      <option value="delivered">Delivered</option>
                    </Select>
                  </FormField>
                </div>
                <Button type="submit" size="sm" variant="secondary" loading={saving}>Save Tracking</Button>
              </form>
            )}

            {(detail.payments?.length > 0 || detail.refunds?.length > 0) && (
              <div>
                <h3 className="font-serif text-lg font-medium mb-2">Gateway Payments &amp; Refunds</h3>
                <div className="space-y-2 text-xs">
                  {(detail.payments || []).map((p) => (
                    <div key={p.id} className="flex flex-wrap justify-between gap-2 rounded border border-border bg-canvas/40 p-2.5">
                      <div>
                        <p className="font-medium uppercase">{p.method || p.provider} · {p.status}</p>
                        <p className="font-mono text-[11px] text-ink-muted">{p.razorpay_payment_id || p.razorpay_order_id || '—'}</p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-semibold">{formatCurrency((p.amount_paise || 0) / 100)}</p>
                        <p className="text-[11px] text-ink-muted">{p.environment} · {p.verified_via}</p>
                      </div>
                    </div>
                  ))}
                  {(detail.refunds || []).map((rf) => (
                    <div key={rf.id} className="flex justify-between rounded border border-[#DFC79F] bg-[#F5EBDC]/50 p-2.5">
                      <span>Refund {rf.refund_number} ({rf.status}): {rf.reason}</span>
                      <span className="font-semibold tabular-nums">−{formatCurrency((rf.amount_paise || 0) / 100)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="font-serif text-lg font-medium mb-2">Status Timeline</h3>
              {detail.history.length === 0 ? (
                <p className="text-xs text-ink-muted">No status transitions logged yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {detail.history.map((h) => (
                    <li key={h.id} className="rounded border border-border bg-canvas/40 p-2.5">
                      <span className="font-medium">{h.previous_status || '—'} → {h.new_status}</span>
                      <span className="ml-2 text-ink-muted">{formatDate(h.created_at, true)}</span>
                      {h.note && <p className="mt-0.5 text-ink-muted">{h.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <InvoicePreviewModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        invoiceDetail={invoiceDetail}
      />
    </div>
  );
}
