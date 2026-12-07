# ARCHITECTURE.md — Phase 1 Admin Panel & Supabase Architecture

> **Status:** ACTIVE PHASE 1 PLAN
> **Last Updated:** 2026-12-03

---

## 1. Phase 1 Architecture Overview

Per the **ZOVI Phase 1 Master Development Prompt**, Phase 1 implements the **Zovi Admin Panel** and **complete Supabase PostgreSQL database preparation**:

```text
+-------------------------------------------------------+
|             Browser (Authorized Admin UI)             |
|  React + Vite + JavaScript + HTML/CSS + Tailwind CSS  |
|  - Warm Editorial Minimalism Design System            |
|  - Centralized Supabase Client (src/lib/supabase.js)  |
|  - Service Layer (src/services/*Service.js)           |
|  - Feature Modules (src/features/*)                   |
|  - PermissionGuard & ProtectedRoute                   |
+---------------------------+---------------------------+
                            | HTTPS (Supabase Auth JWT + PostgREST + RPC + Storage)
                            v
+-------------------------------------------------------+
|               Supabase Cloud Platform                 |
|  - Supabase Auth (Email/Password + Recovery)          |
|  - PostgreSQL (database_setup.sql)                    |
|    - Normalized Tables & Historical Snapshots         |
|    - Granular RBAC + Row Level Security (RLS)         |
|    - SECURITY DEFINER RPCs (Atomic Inventory, Audit)  |
|  - Supabase Storage (Private bucket: zovi-assets)     |
+-------------------------------------------------------+
```

### Key Architectural Principles
1. **No Hardcoded Service-Role Keys:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are used in the Vite frontend.
2. **Database-Enforced Security:** UI navigation hiding is convenience only. Every table uses PostgreSQL **Row Level Security (RLS)** backed by `SECURITY DEFINER` permission helpers (`is_active_admin()`, `has_permission()`, `is_super_admin()`) with fixed `search_path = public` to avoid RLS recursion.
3. **Atomic Operations via RPC:** Inventory adjustments (`adjust_inventory_stock`), role assignments (`admin_assign_user_role`), and activity logging (`log_admin_activity`) run atomically inside PostgreSQL functions.
4. **Graceful Unconfigured / Unexecuted States:** If `.env` is missing or `database_setup.sql` has not yet been executed in Supabase, `src/lib/supabase.js` and the app shell detect this cleanly and show actionable setup guidance rather than faking database success.
5. **Future-Ready Separation:** Customer storefront, public checkout, live payment gateways, staff portal, and any separate Node/Express API layer remain outside Phase 1 scope and can plug into this schema cleanly in later phases.

---

## 2. Frontend Directory Structure (`src/`)

```text
src/
├── app/
│   ├── App.jsx
│   ├── routes/
│   │   ├── AppRouter.jsx
│   │   ├── ProtectedRoute.jsx
│   │   └── PermissionRoute.jsx
│   └── providers/
│       ├── AuthProvider.jsx
│       └── ToastProvider.jsx
├── components/
│   ├── ui/             # Button, Badge, Card, Skeleton, Spinner, Tabs, Avatar
│   ├── layout/         # AdminShell, Sidebar, TopBar, Breadcrumbs, PageHeader
│   ├── forms/          # FormField, Input, Select, Textarea, Checkbox, FileDropzone
│   ├── tables/         # DataTable, Pagination, FilterBar, ResponsiveCardList
│   └── feedback/       # EmptyState, ErrorState, ConfirmDialog, Drawer, Modal, StatusPill
├── features/
│   ├── auth/           # LoginPage, ForgotPasswordPage, SetupNoticeBanner, AccessDenied
│   ├── dashboard/      # DashboardPage (real DB metrics, date filter, alerts, recent orders)
│   ├── products/       # ProductsPage, ProductFormDrawer, ProductImagesPanel, ProductAttributesPanel
│   ├── variants/       # VariantsPanel (SKUs, MRP/Selling/Sale pricing, variant dimensions)
│   ├── brands/         # BrandsPage
│   ├── categories/     # CategoriesPage (hierarchy, cycle guard, attribute definitions)
│   ├── suppliers/      # SuppliersPage, PurchaseOrdersPanel
│   ├── inventory/      # InventoryPage, StockAdjustmentModal, StockMovementsTable, WarehousesPanel
│   ├── customers/      # CustomersPage, CustomerDetailDrawer
│   ├── orders/         # OrdersPage, OrderDetailDrawer (status, fulfilment, cancellation, history)
│   ├── coupons/        # CouponsPage
│   ├── promotions/     # PromotionsPage (flash sales, limited-time offers)
│   ├── taxes/          # TaxesPage (GST rates, HSN, tax categories, configurations, invoices preview)
│   ├── shipping/       # ShippingPage (zones, rules, PIN serviceability, shipments)
│   ├── banners/        # BannersPage
│   ├── settings/       # SettingsPage (website_settings & protected app_settings)
│   ├── notifications/  # NotificationsPage / HeaderBell
│   ├── staff/          # StaffPage (admin users, role assignments, permissions matrix viewer)
│   └── activity-logs/  # ActivityLogsPage
├── hooks/
│   ├── useAuth.js
│   ├── usePermissions.js
│   ├── usePagination.js
│   ├── useDebounce.js
│   └── useAsyncAction.js
├── lib/
│   ├── supabase.js
│   └── permissions.js
├── services/
│   ├── adminService.js
│   ├── dashboardService.js
│   ├── productService.js
│   ├── brandService.js
│   ├── categoryService.js
│   ├── supplierService.js
│   ├── inventoryService.js
│   ├── customerService.js
│   ├── orderService.js
│   ├── couponService.js
│   ├── promotionService.js
│   ├── taxService.js
│   ├── shippingService.js
│   ├── bannerService.js
│   ├── settingsService.js
│   ├── notificationService.js
│   └── activityLogService.js
├── utils/
│   ├── formatters.js   # INR currency, dates, slugify, safe numbers
│   └── validators.js   # Client-side validation mirroring DB constraints
└── styles/
    ├── tokens.css      # Warm Editorial Minimalism tokens
    └── index.css       # Tailwind CSS + base styles + reduced-motion
```

---

## 3. Granular Permission Matrix (Phase 1 Foundation — Pending Owner Final Approval)

| Role | Scope Summary |
|---|---|
| `SUPER_ADMIN` | Full access across all modules, `roles.manage`, `staff.manage`, `settings.manage`, `taxes.manage`. |
| `MANAGER` | `dashboard.read`, catalogue/inventory/suppliers/orders/customers/coupons/promotions/banners/shipping/notifications/activity_logs/reports, `staff.read`, `settings.read`, `taxes.read`. No `roles.manage` or destructive `settings.manage`. |
| `PRODUCT_MANAGER` | `dashboard.read`, `products.*`, `brands.manage`, `categories.manage`, `inventory.read`, `inventory.adjust`, `suppliers.manage`, `banners.manage`. |
| `ORDER_MANAGER` | `dashboard.read`, `orders.read`, `orders.update`, `orders.cancel`, `inventory.read`, `customers.read`, `shipping.manage`, `invoices.read`. |
| `SUPPORT` | `dashboard.read`, `orders.read`, `customers.read`, `customers.update`, `notifications.manage`, `invoices.read`. |
