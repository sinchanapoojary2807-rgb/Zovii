import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Download,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { dashboardService } from '../../services/dashboardService';
import { exportToCsv } from '../../utils/exportCsv';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader, Skeleton } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ErrorState, EmptyState } from '../../components/feedback/States';
import { formatCurrency, formatDate } from '../../utils/formatters';

function StatCard({ label, value, hint, icon: Icon, tone = 'neutral' }) {
  return (
    <Card padding="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-ink-muted">{label}</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold text-ink tabular-nums">{value}</p>
          {hint && <p className="mt-1 text-[11px] text-ink-muted">{hint}</p>}
        </div>
        {Icon && (
          <div className={`rounded-md p-2 ${tone === 'warning' ? 'bg-[#F5EBDC] text-warning' : 'bg-surface-muted text-ink'}`}>
            <Icon className="h-4 w-4" strokeWidth={1.6} />
          </div>
        )}
      </div>
    </Card>
  );
}

export function DashboardPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardService.getMetrics({ startDate, endDate });
      setMetrics(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  return (
    <div>
      <PageHeader
        title="Operations Dashboard"
        subtitle="Live database metrics across orders, revenue, catalogue, customers, and inventory."
        breadcrumbs={[{ label: 'Dashboard' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date"
              className="h-10 rounded-[6px] border border-border bg-surface px-2.5 text-xs text-ink"
            />
            <span className="text-xs text-ink-muted">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="h-10 rounded-[6px] border border-border bg-surface px-2.5 text-xs text-ink"
            />
            {(startDate || endDate) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
              >
                Clear
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={loadMetrics} loading={loading}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            {metrics?.revenueTrend?.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  exportToCsv(
                    'zovii-sales-summary',
                    [
                      { key: 'date', label: 'Date' },
                      { key: 'orders', label: 'Orders' },
                      { key: 'grossValue', label: 'Gross Order Value (INR)' },
                      { key: 'netRevenue', label: 'Net Sales (INR)' },
                    ],
                    metrics.revenueTrend
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> Export Sales
              </Button>
            )}
          </div>
        }
      />

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Skeleton key={n} className="h-28 w-full" />
          ))}
        </div>
      )}

      {!loading && error && <ErrorState message={error} onRetry={loadMetrics} />}

      {!loading && !error && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Gross Order Value"
              value={formatCurrency(metrics.grossOrderValue)}
              hint={`Collected payments: ${formatCurrency(metrics.collectedPayments)}`}
              icon={IndianRupee}
            />
            <StatCard
              label="Net Sales"
              value={formatCurrency(metrics.netSales)}
              hint="Excludes cancelled & returned orders"
              icon={IndianRupee}
            />
            <StatCard
              label="Total Orders"
              value={metrics.totalOrders}
              hint={`${metrics.pendingCount} pending · ${metrics.completedCount} completed · ${metrics.cancelledCount} cancelled`}
              icon={ShoppingBag}
            />
            <StatCard
              label="Returns & Refunds"
              value={`${metrics.returnsCount} / ${metrics.refundsCount}`}
              hint="Returned orders / refunded payments"
              icon={ShoppingBag}
            />
            <StatCard
              label="Customers"
              value={metrics.customerCount}
              hint="Registered & admin-managed profiles"
              icon={Users}
            />
            <StatCard
              label="Products"
              value={`${metrics.activeProductCount} / ${metrics.productCount}`}
              hint="Active / total catalogue products"
              icon={Package}
            />
            <StatCard
              label="Low-Stock Alerts"
              value={metrics.lowStockCount}
              hint="Available <= threshold (> 0)"
              icon={AlertTriangle}
              tone={metrics.lowStockCount > 0 ? 'warning' : 'neutral'}
            />
            <StatCard
              label="Out of Stock SKUs"
              value={metrics.outOfStockCount}
              hint="Zero available units"
              icon={Boxes}
              tone={metrics.outOfStockCount > 0 ? 'warning' : 'neutral'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Recent Orders"
                subtitle="Latest recorded order snapshots"
                action={
                  <Link to="/admin/orders" className="text-xs font-medium text-sage-dark hover:underline">
                    View all
                  </Link>
                }
              />
              {metrics.recentOrders.length === 0 ? (
                <EmptyState
                  title="No orders recorded yet"
                  description="Orders will appear here once customer storefront checkout or administrative order records exist."
                />
              ) : (
                <div className="divide-y divide-border">
                  {metrics.recentOrders.map((ord) => (
                    <div key={ord.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-ink">{ord.order_number}</p>
                        <p className="text-xs text-ink-muted">
                          {ord.customer_name_snapshot} · {formatDate(ord.placed_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium tabular-nums">{formatCurrency(ord.grand_total)}</p>
                        <Badge tone="neutral">{ord.order_status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Inventory Alerts"
                subtitle="SKUs at or below low-stock threshold"
                action={
                  <Link to="/admin/inventory" className="text-xs font-medium text-sage-dark hover:underline">
                    Manage stock
                  </Link>
                }
              />
              {metrics.stockAlerts.length === 0 ? (
                <EmptyState
                  title="No stock alerts"
                  description="All tracked warehouse SKUs are currently above their low-stock threshold (or no inventory rows have been added yet)."
                />
              ) : (
                <div className="divide-y divide-border">
                  {metrics.stockAlerts.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-ink">
                          {item.product_variants?.products?.name || 'Product'} — {item.product_variants?.sku}
                        </p>
                        <p className="text-xs text-ink-muted">{item.warehouses?.name}</p>
                      </div>
                      <Badge tone={item.available_qty === 0 ? 'error' : 'warning'}>
                        {item.available_qty} avail
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader title="Top-Selling Products" subtitle="Derived from active order_items (excludes cancelled/returned)" />
              {metrics.topProducts.length === 0 ? (
                <p className="text-sm text-ink-muted">No product sales recorded for this period.</p>
              ) : (
                <div className="divide-y divide-border">
                  {metrics.topProducts.map((p) => (
                    <div key={p.name} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-medium text-ink">{p.name}</span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {p.units} units · {formatCurrency(p.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Best-Performing Categories" subtitle="Derived from active order_items (excludes cancelled/returned)" />
              {metrics.topCategories.length === 0 ? (
                <p className="text-sm text-ink-muted">No category sales recorded for this period.</p>
              ) : (
                <div className="divide-y divide-border">
                  {metrics.topCategories.map((c) => (
                    <div key={c.name} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-medium text-ink">{c.name}</span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {c.units} units · {formatCurrency(c.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Sales Overview & Revenue Trends"
                subtitle="Daily order volume & net revenue (non-cancelled/non-returned)"
                action={<TrendingUp className="h-4 w-4 text-sage-dark" />}
              />
              {!metrics.revenueTrend?.length ? (
                <EmptyState title="No sales trend data" description="Trend rows will populate as orders are recorded in this date window." />
              ) : (
                <div className="space-y-2.5">
                  {(() => {
                    const peak = Math.max(1, ...metrics.revenueTrend.map((d) => d.netRevenue || d.grossValue));
                    return metrics.revenueTrend.map((day) => {
                      const pct = Math.min(100, Math.round(((day.netRevenue || 0) / peak) * 100));
                      return (
                        <div key={day.date} className="space-y-1 text-xs">
                          <div className="flex justify-between tabular-nums">
                            <span className="font-medium text-ink">{formatDate(day.date)} ({day.orders} order{day.orders === 1 ? '' : 's'})</span>
                            <span className="font-semibold text-ink">{formatCurrency(day.netRevenue)}</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div className="h-full rounded-full bg-sage-dark" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Order Status Summary" subtitle="Breakdown for current window" />
              {Object.keys(metrics.statusBreakdown || {}).length === 0 ? (
                <p className="text-sm text-ink-muted">No orders in selected range.</p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(metrics.statusBreakdown).map(([st, count]) => (
                    <div key={st} className="flex items-center justify-between rounded border border-border bg-canvas/50 px-3 py-2 text-xs">
                      <span className="capitalize font-medium text-ink">{st.replace('_', ' ')}</span>
                      <Badge tone={st === 'cancelled' || st === 'returned' ? 'error' : st === 'delivered' ? 'success' : 'sage'}>{count}</Badge>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 border-t border-border pt-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-serif text-lg font-medium text-ink">Recent Customers</h3>
                  <Link to="/admin/customers" className="text-xs font-medium text-sage-dark hover:underline">View all</Link>
                </div>
                {!metrics.recentCustomers?.length ? (
                  <p className="text-xs text-ink-muted">No registered customers yet.</p>
                ) : (
                  <div className="divide-y divide-border text-xs">
                    {metrics.recentCustomers.slice(0, 4).map((c) => (
                      <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-ink truncate">{c.full_name}</p>
                          <p className="text-[11px] text-ink-muted truncate">{c.email}</p>
                        </div>
                        <Badge tone={c.status === 'active' ? 'success' : 'neutral'}>{c.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
