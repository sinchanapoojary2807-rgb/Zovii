import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { paymentService } from '../../services/paymentService';
import { useToast } from '../../app/providers/ToastProvider';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable, FilterBar, Pagination } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function PaymentsPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const canRefund = can(PERMISSIONS.PAYMENTS_REFUND);
  const canManage = can(PERMISSIONS.PAYMENTS_MANAGE);

  const [tab, setTab] = useState('transactions');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const { page, pageSize, total, setPage, setTotal, resetPage } = usePagination(15);

  const [transactions, setTransactions] = useState([]);
  const [fallbackOrders, setFallbackOrders] = useState([]);
  const [schemaPending, setSchemaPending] = useState(false);
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reconciling, setReconciling] = useState(false);

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundForm, setRefundForm] = useState({ amountInr: '', reason: '', issueCreditNote: true });
  const [refunding, setRefunding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txRes, whRes] = await Promise.all([
        paymentService.listTransactions({ page, pageSize, search: debouncedSearch, status: statusFilter }),
        paymentService.listWebhookEvents(30).catch(() => []),
      ]);
      setSchemaPending(Boolean(txRes.schemaPending));
      setFallbackOrders(txRes.fallbackOrders || []);
      setTransactions(txRes.items);
      setTotal(txRes.total);
      setWebhooks(whRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, statusFilter, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const res = await paymentService.reconcilePayments(20);
      addToast({
        type: 'success',
        title: 'Reconciliation complete',
        message: `Checked ${res.checked || 0} pending/unconfirmed payment attempt(s).`,
      });
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Reconciliation failed', message: err.message });
    } finally {
      setReconciling(false);
    }
  };

  const openRefundModal = (tx) => {
    const refundedPaise = (tx.payment_refunds || [])
      .filter((r) => ['initiated', 'pending', 'processed'].includes(r.status))
      .reduce((sum, r) => sum + Number(r.amount_paise || 0), 0);
    const remainingInr = Math.max(0, (Number(tx.amount_paise || 0) - refundedPaise) / 100);
    setRefundTarget({ ...tx, remainingInr });
    setRefundForm({ amountInr: remainingInr.toFixed(2), reason: '', issueCreditNote: true });
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    const amountPaise = Math.round(Number(refundForm.amountInr || 0) * 100);
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      addToast({ type: 'error', title: 'Invalid refund amount' });
      return;
    }
    setRefunding(true);
    try {
      const res = await paymentService.initiateRefund({
        paymentTransactionId: refundTarget.id,
        amountPaise,
        reason: refundForm.reason.trim(),
        issueCreditNote: refundForm.issueCreditNote,
      });
      addToast({
        type: 'success',
        title: 'Refund submitted to Razorpay',
        message: `Refund ${res.razorpayRefundId} (${res.status})`,
      });
      setRefundTarget(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Refund failed', message: err.message });
    } finally {
      setRefunding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments, Refunds & Webhooks"
        subtitle="Inspect verified Razorpay transactions, issue partial/full refunds, and audit incoming webhooks."
        breadcrumbs={[{ label: 'Merchandising & Finance' }, { label: 'Payments' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={tab === 'transactions' ? 'primary' : 'secondary'} onClick={() => setTab('transactions')}>
              Transactions
            </Button>
            <Button size="sm" variant={tab === 'webhooks' ? 'primary' : 'secondary'} onClick={() => setTab('webhooks')}>
              Webhook Logs ({webhooks.length})
            </Button>
            {canManage && (
              <Button size="sm" variant="secondary" loading={reconciling} onClick={handleReconcile}>
                <RefreshCw className="h-4 w-4" /> Reconcile Razorpay
              </Button>
            )}
          </div>
        }
      />

      {schemaPending && (
        <div className="rounded-lg border border-[#DFC79F] bg-[#F5EBDC] p-4 text-xs text-[#5B3D16] flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Payment gateway migration (07) is pending on Supabase</p>
            <p>
              Run <code className="rounded bg-white/70 px-1.5 py-0.5">supabase/migrations/20261207_07_razorpay_payments_webhooks_refunds.sql</code> in the Supabase SQL Editor to enable full Razorpay ledger tracking, automated refunds, and webhook audit logs. Showing order payment statuses below in the meantime.
            </p>
          </div>
        </div>
      )}

      {tab === 'transactions' ? (
        <>
          <FilterBar
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              resetPage();
            }}
            searchPlaceholder="Search Razorpay payment ID, order ID, or method..."
          >
            <Select
              aria-label="Payment status filter"
              className="w-44"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                resetPage();
              }}
            >
              <option value="">All Statuses</option>
              <option value="captured">Captured</option>
              <option value="authorized">Authorized</option>
              <option value="failed">Failed</option>
              <option value="partially_refunded">Partially Refunded</option>
              <option value="refunded">Refunded</option>
            </Select>
          </FilterBar>

          {schemaPending ? (
            <DataTable
              loading={loading}
              error={error}
              onRetry={load}
              rows={fallbackOrders}
              emptyTitle="No customer orders placed yet"
              emptyDescription="Customer COD and online orders will appear here."
              columns={[
                {
                  key: 'order',
                  label: 'Order & Customer',
                  render: (r) => (
                    <div>
                      <p className="font-mono text-xs font-semibold text-ink">{r.order_number}</p>
                      <p className="text-xs text-ink-muted">{r.customer_name_snapshot || 'Customer'}</p>
                    </div>
                  ),
                },
                {
                  key: 'method',
                  label: 'Payment Method',
                  render: (r) => <span className="text-xs uppercase font-medium text-ink">{r.payment_method_label || '—'}</span>,
                },
                {
                  key: 'amount',
                  label: 'Amount',
                  render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.grand_total || 0)}</span>,
                },
                {
                  key: 'status',
                  label: 'Payment Status',
                  render: (r) => (
                    <Badge tone={r.payment_status === 'paid' ? 'success' : r.payment_status === 'failed' ? 'error' : 'warning'}>
                      {r.payment_status}
                    </Badge>
                  ),
                },
                {
                  key: 'time',
                  label: 'Placed',
                  render: (r) => <span className="text-xs text-ink-muted">{formatDate(r.placed_at, true)}</span>,
                },
              ]}
            />
          ) : (
            <>
              <DataTable
                loading={loading}
                error={error}
                onRetry={load}
                rows={transactions}
                emptyTitle="No payment transactions yet"
                emptyDescription="Verified Razorpay transactions will appear here once customers complete checkout."
                columns={[
                  {
                    key: 'order',
                    label: 'Order & Customer',
                    render: (r) => (
                      <div>
                        <p className="font-mono text-xs font-semibold text-ink">{r.orders?.order_number || r.order_id}</p>
                        <p className="text-xs text-ink-muted">{r.orders?.customer_name_snapshot || 'Customer'}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'gateway',
                    label: 'Razorpay References',
                    render: (r) => (
                      <div className="text-xs font-mono">
                        <p className="text-ink">{r.razorpay_payment_id || '—'}</p>
                        <p className="text-ink-muted">{r.razorpay_order_id || '—'}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'method',
                    label: 'Method / Mode',
                    render: (r) => (
                      <div className="text-xs">
                        <p className="uppercase font-medium text-ink">{r.method || '—'}</p>
                        <p className="text-ink-muted">{r.environment} · {r.verified_via}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'amount',
                    label: 'Amount',
                    render: (r) => <span className="font-semibold tabular-nums">{formatCurrency((r.amount_paise || 0) / 100)}</span>,
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    render: (r) => (
                      <Badge tone={r.status === 'captured' ? 'success' : r.status === 'failed' ? 'error' : 'warning'}>
                        {r.status}
                      </Badge>
                    ),
                  },
                  {
                    key: 'time',
                    label: 'Timestamp',
                    render: (r) => <span className="text-xs text-ink-muted">{formatDate(r.captured_at || r.created_at, true)}</span>,
                  },
                  {
                    key: 'actions',
                    label: 'Action',
                    render: (r) =>
                      canRefund && ['captured', 'partially_refunded'].includes(r.status) ? (
                        <Button size="sm" variant="secondary" onClick={() => openRefundModal(r)}>
                          <RotateCcw className="h-3.5 w-3.5" /> Refund
                        </Button>
                      ) : null,
                  },
                ]}
              />
              <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
            </>
          )}
        </>
      ) : (
        <Card>
          <CardHeader
            title="Verified Webhook Delivery Audit"
            subtitle="Cryptographically verified events (X-Razorpay-Signature + x-razorpay-event-id deduplication)."
          />
          <DataTable
            loading={loading}
            rows={webhooks}
            emptyTitle="No webhook events received yet"
            columns={[
              { key: 'event_type', label: 'Event', render: (w) => <span className="font-mono text-xs font-medium">{w.event_type}</span> },
              { key: 'event_id', label: 'Event ID', render: (w) => <span className="font-mono text-xs text-ink-muted">{w.event_id}</span> },
              { key: 'sig', label: 'Signature', render: (w) => <Badge tone={w.signature_verified ? 'success' : 'error'}>{w.signature_verified ? 'HMAC Valid' : 'Invalid'}</Badge> },
              { key: 'status', label: 'Processing', render: (w) => <Badge tone={w.processing_status === 'processed' ? 'success' : w.processing_status === 'failed' ? 'error' : 'neutral'}>{w.processing_status}</Badge> },
              { key: 'received_at', label: 'Received', render: (w) => <span className="text-xs text-ink-muted">{formatDate(w.received_at, true)}</span> },
            ]}
          />
        </Card>
      )}

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Initiate Refund (${refundTarget?.razorpay_payment_id || ''})`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefundTarget(null)}>Cancel</Button>
            <Button type="submit" form="refund-form" loading={refunding}>
              <ShieldCheck className="h-4 w-4" /> Submit Razorpay Refund
            </Button>
          </>
        }
      >
        <form id="refund-form" onSubmit={handleRefundSubmit} className="space-y-3">
          <p className="text-xs text-ink-muted">
            Remaining refundable balance: <strong>{formatCurrency(refundTarget?.remainingInr || 0)}</strong>
          </p>
          <FormField label="Refund Amount (₹)" id="rf-amt" required>
            <Input
              id="rf-amt"
              type="number"
              step="0.01"
              max={refundTarget?.remainingInr}
              value={refundForm.amountInr}
              onChange={(e) => setRefundForm((f) => ({ ...f, amountInr: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Refund Reason" id="rf-reason" required>
            <Textarea
              id="rf-reason"
              rows={2}
              value={refundForm.reason}
              onChange={(e) => setRefundForm((f) => ({ ...f, reason: e.target.value }))}
              placeholder="Customer return approved / damaged in transit..."
              required
            />
          </FormField>
          <Checkbox
            id="rf-cn"
            label="Automatically issue GST Credit Note if an issued invoice exists"
            checked={refundForm.issueCreditNote}
            onChange={(e) => setRefundForm((f) => ({ ...f, issueCreditNote: e.target.checked }))}
          />
        </form>
      </Modal>
    </div>
  );
}
