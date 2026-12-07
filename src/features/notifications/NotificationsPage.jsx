import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCheck, Trash2 } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useToast } from '../../app/providers/ToastProvider';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/forms/FormControls';
import { EmptyState, ErrorState } from '../../components/feedback/States';
import { formatDate } from '../../utils/formatters';

function getEntityLink(entityType) {
  if (entityType === 'orders') return '/admin/orders';
  if (entityType === 'inventory' || entityType === 'product_variants') return '/admin/inventory';
  if (entityType === 'products') return '/admin/products';
  if (entityType === 'customer_profiles') return '/admin/customers';
  return null;
}

export function NotificationsPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const [items, setItems] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminService.listNotifications({ unreadOnly, type: typeFilter }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, typeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await adminService.markNotificationRead(id);
      setItems((prev) => prev.map((x) => (x.id === id ? { ...x, is_read: true } : x)));
    } catch (err) {
      addToast({ type: 'error', title: 'Failed', message: err.message });
    }
  };

  const markAllRead = async () => {
    try {
      await adminService.markAllNotificationsRead();
      setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
      addToast({ type: 'success', title: 'All notifications marked read' });
    } catch (err) {
      addToast({ type: 'error', title: 'Action failed', message: err.message });
    }
  };

  const handleDelete = async (id) => {
    try {
      await adminService.deleteNotification(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      addToast({ type: 'info', title: 'Notification removed' });
    } catch (err) {
      addToast({ type: 'error', title: 'Delete failed', message: err.message });
    }
  };

  return (
    <div>
      <PageHeader
        title="Admin Notifications"
        subtitle="Low-stock alerts, operational notices, order events, and administrative reminders."
        breadcrumbs={[{ label: 'Overview' }, { label: 'Notifications' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Filter by notification type" className="w-40" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">All Types</option>
              <option value="system">System</option>
              <option value="low_stock">Low Stock</option>
              <option value="order">Orders</option>
            </Select>
            <Button size="sm" variant={unreadOnly ? 'primary' : 'secondary'} onClick={() => setUnreadOnly((v) => !v)}>
              {unreadOnly ? 'Showing Unread Only' : 'Unread Only'}
            </Button>
            {items.some((i) => !i.is_read) && (
              <Button size="sm" variant="secondary" onClick={markAllRead}>
                <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
              </Button>
            )}
          </div>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <p className="text-sm text-ink-muted">Loading notifications...</p>
      ) : items.length === 0 ? (
        <EmptyState title="No notifications" description="Stock alerts, order alerts, and system notices will appear here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const linkTo = getEntityLink(n.entity_type);
            return (
              <div
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4 ${
                  n.is_read ? 'border-border bg-surface/60' : 'border-sage bg-surface shadow-subtle'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={n.severity === 'error' ? 'error' : n.severity === 'warning' ? 'warning' : 'info'}>{n.severity}</Badge>
                    <Badge tone="neutral">{n.notification_type}</Badge>
                    <p className="font-medium text-sm text-ink">{n.title}</p>
                  </div>
                  <p className="text-xs text-ink-muted">{n.message}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted pt-0.5">
                    <span>{formatDate(n.created_at, true)}</span>
                    <span>Audience: {n.recipient?.email || 'All Admins'}</span>
                    {linkTo && (
                      <Link to={linkTo} className="text-sage-dark underline hover:text-ink">
                        Open {n.entity_type} →
                      </Link>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {!n.is_read && (
                    <Button size="sm" variant="secondary" onClick={() => markRead(n.id)}>
                      <Check className="h-3.5 w-3.5" /> Mark Read
                    </Button>
                  )}
                  {can(PERMISSIONS.NOTIFICATIONS_MANAGE) && (
                    <Button size="sm" variant="ghost" aria-label="Delete notification" onClick={() => handleDelete(n.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
