import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  Bell,
  Boxes,
  CreditCard,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Percent,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { Badge } from '../ui/Badge';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, perm: PERMISSIONS.DASHBOARD_READ, end: true },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell, perm: null },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package, perm: PERMISSIONS.PRODUCTS_READ },
      { to: '/admin/variants', label: 'Variants & SKUs', icon: Layers, perm: PERMISSIONS.PRODUCTS_READ },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree, perm: PERMISSIONS.CATEGORIES_MANAGE },
      { to: '/admin/brands', label: 'Brands', icon: Award, perm: PERMISSIONS.BRANDS_MANAGE },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes, perm: PERMISSIONS.INVENTORY_READ },
      { to: '/admin/suppliers', label: 'Suppliers & POs', icon: Warehouse, perm: PERMISSIONS.SUPPLIERS_MANAGE },
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, perm: PERMISSIONS.ORDERS_READ },
      { to: '/admin/customers', label: 'Customers', icon: Users, perm: PERMISSIONS.CUSTOMERS_READ },
      { to: '/admin/shipping', label: 'Shipping', icon: Truck, perm: PERMISSIONS.SHIPPING_MANAGE },
    ],
  },
  {
    label: 'Merchandising & Finance',
    items: [
      { to: '/admin/coupons', label: 'Coupons', icon: Tag, perm: PERMISSIONS.COUPONS_MANAGE },
      { to: '/admin/promotions', label: 'Promotions', icon: Percent, perm: PERMISSIONS.PROMOTIONS_MANAGE },
      { to: '/admin/banners', label: 'Banners', icon: ImageIcon, perm: PERMISSIONS.BANNERS_MANAGE },
      { to: '/admin/payments', label: 'Payments', icon: CreditCard, perm: PERMISSIONS.PAYMENTS_READ },
      { to: '/admin/taxes', label: 'GST & Invoices', icon: Receipt, perm: PERMISSIONS.TAXES_READ },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/admin/staff', label: 'Staff & Roles', icon: ShieldCheck, perm: PERMISSIONS.STAFF_READ },
      { to: '/admin/settings', label: 'Settings', icon: Settings, perm: PERMISSIONS.SETTINGS_READ },
      { to: '/admin/activity-logs', label: 'Activity Logs', icon: Activity, perm: PERMISSIONS.ACTIVITY_LOGS_READ },
    ],
  },
];

export function AdminShell() {
  const { profile, roles, signOut } = useAuth();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');

  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.perm || can(item.perm)),
      })).filter((g) => g.items.length > 0),
    [can]
  );

  const handleQuickJump = (e) => {
    e.preventDefault();
    const term = quickJump.trim().toLowerCase();
    if (!term) return;
    const allItems = visibleGroups.flatMap((g) => g.items);
    const match = allItems.find((i) => i.label.toLowerCase().includes(term));
    if (match) {
      navigate(match.to);
      setQuickJump('');
    }
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col bg-surface border-r border-border">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <span className="font-serif text-2xl font-semibold tracking-tight text-ink">ZOVII</span>
          <p className="text-[11px] uppercase tracking-widest text-ink-muted">Admin Console</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded p-1.5 text-ink-muted hover:bg-surface-muted"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Admin Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[40px] items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? 'bg-sage-dark text-white font-medium'
                            : 'text-ink hover:bg-surface-muted/70'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-4 bg-canvas/50">
        <p className="text-xs font-medium text-ink truncate">{profile?.full_name || profile?.email}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {roles.map((r) => (
            <Badge key={r} tone="sage" className="text-[10px]">
              {r}
            </Badge>
          ))}
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-3 flex w-full min-h-[38px] items-center justify-center gap-2 rounded-[6px] border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#171715]/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSidebarOpen(false);
          }}
        >
          <aside className="w-72 max-w-[85vw] h-full">{renderNavContent()}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 backdrop-blur-sm px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-md border border-border text-ink hover:bg-surface-muted"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleQuickJump} className="hidden sm:block relative w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                placeholder="Jump to module (e.g. Orders)..."
                aria-label="Jump to admin module"
                className="w-full h-9 rounded-[6px] border border-border bg-canvas/70 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-ink focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline text-xs text-ink-muted">Shop Happy, Live Happy.</span>
            <NavLink
              to="/"
              className="hidden sm:inline-flex items-center rounded-md border border-border bg-canvas px-2.5 py-1.5 text-xs font-medium text-sage-dark hover:bg-surface-muted"
            >
              View Storefront ↗
            </NavLink>
            <NavLink
              to="/admin/notifications"
              aria-label="Notifications"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-muted"
            >
              <Bell className="h-4 w-4" strokeWidth={1.6} />
            </NavLink>
            <NavLink
              to="/admin/settings"
              className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              <span>{profile?.full_name || 'Admin'}</span>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
