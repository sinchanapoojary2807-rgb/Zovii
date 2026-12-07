import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PERMISSIONS } from '../../lib/permissions';
import { ProtectedRoute } from './ProtectedRoute';
import { PermissionRoute } from './PermissionRoute';
import { CustomerProtectedRoute } from './CustomerProtectedRoute';
import { StorefrontLayout } from '../../features/storefront/components/StorefrontLayout';
import { HomePage } from '../../features/storefront/HomePage';
import { ShopPage } from '../../features/storefront/ShopPage';
import { CategoriesDirectoryPage } from '../../features/storefront/CategoriesDirectoryPage';
import { BrandsDirectoryPage } from '../../features/storefront/BrandsDirectoryPage';
import { ProductDetailPage } from '../../features/storefront/ProductDetailPage';
import { CartPage } from '../../features/storefront/CartPage';
import { WishlistPage } from '../../features/storefront/WishlistPage';
import { CheckoutPage } from '../../features/storefront/CheckoutPage';
import { OrderSuccessPage } from '../../features/storefront/OrderSuccessPage';
import { InfoPage } from '../../features/storefront/InfoPage';
import {
  CustomerLoginPage,
  CustomerRegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from '../../features/account/CustomerAuthPages';
import {
  AccountAddressesPage,
  AccountLayout,
  AccountOrderDetailPage,
  AccountOrdersPage,
  AccountProfilePage,
  AccountReviewsPage,
} from '../../features/account/AccountPortalPages';
import { Skeleton } from '../../components/ui/Card';

// Code-split Admin Panel routes so storefront initial bundle remains lean
const AdminLoginPage = lazy(() => import('../../features/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const AdminShell = lazy(() => import('../../components/layout/AdminShell').then((m) => ({ default: m.AdminShell })));
const DashboardPage = lazy(() => import('../../features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProductsPage = lazy(() => import('../../features/products/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const VariantsPage = lazy(() => import('../../features/variants/VariantsPage').then((m) => ({ default: m.VariantsPage })));
const BrandsPage = lazy(() => import('../../features/brands/BrandsPage').then((m) => ({ default: m.BrandsPage })));
const CategoriesPage = lazy(() => import('../../features/categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const SuppliersPage = lazy(() => import('../../features/suppliers/SuppliersPage').then((m) => ({ default: m.SuppliersPage })));
const InventoryPage = lazy(() => import('../../features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const OrdersPage = lazy(() => import('../../features/orders/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const CustomersPage = lazy(() => import('../../features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage })));
const CouponsPage = lazy(() => import('../../features/coupons/CouponsPage').then((m) => ({ default: m.CouponsPage })));
const PromotionsPage = lazy(() => import('../../features/promotions/PromotionsPage').then((m) => ({ default: m.PromotionsPage })));
const TaxesPage = lazy(() => import('../../features/taxes/TaxesPage').then((m) => ({ default: m.TaxesPage })));
const ShippingPage = lazy(() => import('../../features/shipping/ShippingPage').then((m) => ({ default: m.ShippingPage })));
const BannersPage = lazy(() => import('../../features/banners/BannersPage').then((m) => ({ default: m.BannersPage })));
const PaymentsPage = lazy(() => import('../../features/payments/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const SettingsPage = lazy(() => import('../../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const NotificationsPage = lazy(() => import('../../features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const StaffPage = lazy(() => import('../../features/staff/StaffPage').then((m) => ({ default: m.StaffPage })));
const ActivityLogsPage = lazy(() => import('../../features/activity-logs/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage })));

function AdminFallback() {
  return (
    <div className="p-8 space-y-3">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<AdminFallback />}>
        <Routes>
          {/* Customer Storefront Routes */}
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage mode="all" />} />
            <Route path="/categories" element={<CategoriesDirectoryPage />} />
            <Route path="/category/:slug" element={<ShopPage mode="category" />} />
            <Route path="/brands" element={<BrandsDirectoryPage />} />
            <Route path="/brand/:slug" element={<ShopPage mode="brand" />} />
            <Route path="/search" element={<ShopPage mode="search" />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />

            {/* Customer Auth */}
            <Route path="/login" element={<CustomerLoginPage />} />
            <Route path="/register" element={<CustomerRegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Protected Customer Routes */}
            <Route element={<CustomerProtectedRoute />}>
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/order-success/:orderId" element={<OrderSuccessPage />} />
              <Route path="/account" element={<AccountLayout />}>
                <Route index element={<Navigate to="/account/profile" replace />} />
                <Route path="profile" element={<AccountProfilePage />} />
                <Route path="addresses" element={<AccountAddressesPage />} />
                <Route path="orders" element={<AccountOrdersPage />} />
                <Route path="orders/:orderId" element={<AccountOrderDetailPage />} />
                <Route path="reviews" element={<AccountReviewsPage />} />
              </Route>
            </Route>

            {/* Policy & Info Routes */}
            <Route path="/about" element={<InfoPage topic="about" />} />
            <Route path="/contact" element={<InfoPage topic="contact" />} />
            <Route path="/policies/shipping" element={<InfoPage topic="shipping" />} />
            <Route path="/policies/returns" element={<InfoPage topic="returns" />} />
            <Route path="/policies/privacy" element={<InfoPage topic="privacy" />} />
            <Route path="/policies/terms" element={<InfoPage topic="terms" />} />
          </Route>

          {/* Phase 1 Admin Panel Routes (Isolated under /admin) */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route element={<AdminShell />}>
              <Route
                index
                element={
                  <PermissionRoute permission={PERMISSIONS.DASHBOARD_READ} moduleName="Dashboard">
                    <DashboardPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="products"
                element={
                  <PermissionRoute permission={PERMISSIONS.PRODUCTS_READ} moduleName="Products">
                    <ProductsPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="variants"
                element={
                  <PermissionRoute permission={PERMISSIONS.PRODUCTS_READ} moduleName="Variants & SKUs">
                    <VariantsPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="brands"
                element={
                  <PermissionRoute permission={PERMISSIONS.BRANDS_MANAGE} moduleName="Brands">
                    <BrandsPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="categories"
                element={
                  <PermissionRoute permission={PERMISSIONS.CATEGORIES_MANAGE} moduleName="Categories">
                    <CategoriesPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="suppliers"
                element={
                  <PermissionRoute permission={PERMISSIONS.SUPPLIERS_MANAGE} moduleName="Suppliers">
                    <SuppliersPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="inventory"
                element={
                  <PermissionRoute permission={PERMISSIONS.INVENTORY_READ} moduleName="Inventory">
                    <InventoryPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="orders"
                element={
                  <PermissionRoute permission={PERMISSIONS.ORDERS_READ} moduleName="Orders">
                    <OrdersPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <PermissionRoute permission={PERMISSIONS.CUSTOMERS_READ} moduleName="Customers">
                    <CustomersPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="coupons"
                element={
                  <PermissionRoute permission={PERMISSIONS.COUPONS_MANAGE} moduleName="Coupons">
                    <CouponsPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="promotions"
                element={
                  <PermissionRoute permission={PERMISSIONS.PROMOTIONS_MANAGE} moduleName="Promotions">
                    <PromotionsPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="taxes"
                element={
                  <PermissionRoute permission={PERMISSIONS.TAXES_READ} moduleName="GST & Invoices">
                    <TaxesPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="payments"
                element={
                  <PermissionRoute permission={PERMISSIONS.PAYMENTS_READ} moduleName="Payments">
                    <PaymentsPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="shipping"
                element={
                  <PermissionRoute permission={PERMISSIONS.SHIPPING_MANAGE} moduleName="Shipping">
                    <ShippingPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="banners"
                element={
                  <PermissionRoute permission={PERMISSIONS.BANNERS_MANAGE} moduleName="Banners">
                    <BannersPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <PermissionRoute permission={PERMISSIONS.SETTINGS_READ} moduleName="Settings">
                    <SettingsPage />
                  </PermissionRoute>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route
                path="staff"
                element={
                  <PermissionRoute permission={PERMISSIONS.STAFF_READ} moduleName="Staff & Roles">
                    <StaffPage />
                  </PermissionRoute>
                }
              />
              <Route
                path="activity-logs"
                element={
                  <PermissionRoute permission={PERMISSIONS.ACTIVITY_LOGS_READ} moduleName="Activity Logs">
                    <ActivityLogsPage />
                  </PermissionRoute>
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
