# FILE_MAP.md — Repository File Inventory

> **Last Updated:** 2026-12-06

---

## 1. Root, Configuration & SQL

| File Path | Purpose |
|---|---|
| `database_setup.sql` | Phase 1 consolidated Supabase PostgreSQL setup script (49 tables, RLS, RPCs, Storage `zovi-assets`, seeds). |
| `supabase/migrations/20261204_02_phase2_storefront.sql` | Phase 2 SQL migration: `carts`, `cart_items`, `wishlists`, `wishlist_items`, `reviews`, `newsletter_subscribers`, `orders.idempotency_key`, public views (`public_product_variants`, `public_product_rating_stats`), public/ownership RLS, storage public storefront read (10 MB limit), atomic checkout & review RPCs. |
| `supabase/migrations/20261205_03_admin_and_shop_completion.sql` | Admin & Shop completion migration: `ZOVII` default settings update, catalogue/promo/banner/PO/tax/settings columns, `public_product_popularity` view, notifications delete RLS, atomic `transfer_inventory_stock()` & `receive_purchase_order_item()` RPCs. |
| `supabase/migrations/20261206_04_seed_zovii_catalog.sql` | Idempotent starter ZOVII catalog seed: `ZOVII` store name, category images across parents/subcategories, 6 brands, 2 active banners, 7 products, 9 variants, `product_images`, opening inventory (`WH-MAIN`), and `IN-ALL` shipping zone/rule. |
| `supabase/migrations/20261206_05_expand_zovii_full_catalog.sql` | Additive full-catalogue expansion seed: 12 additional products across all subcategories (Women's Wear, Kids Wear, Mobiles, Smartwatches, Makeup, Kitchen, Furniture, Sandals, Jewellery, Travel, Fitness, Stationery), 14 variants, 12 `product_images`, and unique category/subcategory `image_url` mapping. |
| `supabase/migrations/20261207_06_gst_hsn_and_invoice_snapshots.sql` | Step 8 GST, product HSN overrides, shipping tax config, order/order_items tax snapshots, customer invoice RLS, and atomic `issue_order_invoice()` / `issue_invoice_credit_note()` RPCs. |
| `supabase/migrations/20261207_07_razorpay_payments_webhooks_refunds.sql` | Step 8 Razorpay `payment_attempts`, `payment_transactions`, `payment_refunds`, `payment_webhook_events`, `email_delivery_logs`, payment RBAC permissions, and atomic confirmation/refund/expiry RPCs. |
| `supabase/config.toml` & `supabase/functions/` | Edge Function config (`razorpay-webhook` with `verify_jwt = false`), shared CORS/auth/HMAC/email helpers (`_shared/`), and 6 Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `create-razorpay-refund`, `reconcile-razorpay-payments`, `send-transactional-email`). |
| `public/images/` | 20 local editorial product assets: `hero-main.jpg`, `prod-fashion.jpg`, `prod-beauty.jpg`, `prod-home.jpg`, `prod-bag.jpg`, `prod-watch.jpg`, `prod-shoes.svg`, `prod-electronics.svg`, `prod-smartphone.svg`, `prod-smartwatch.svg`, `prod-womens-dress.svg`, `prod-kids-wear.svg`, `prod-makeup.svg`, `prod-kitchen.svg`, `prod-furniture.svg`, `prod-jewellery.svg`, `prod-sandals.svg`, `prod-travel.svg`, `prod-fitness.svg`, `prod-stationery.svg`. |
| `package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `.env.example`, `.env`, `.gitignore` | React + Vite + Tailwind + Vitest project config. |

---

## 2. Core App, Routing, Providers, Utils (`src/`)

| Path | Responsibility |
|---|---|
| `src/main.jsx`, `src/app/App.jsx` | App root with `ToastProvider`, `AuthProvider`, `CartProvider`, `WishlistProvider`, `AppRouter`. |
| `src/app/routes/AppRouter.jsx` | Customer routes (`/`, `/shop`, `/categories`, `/category/:slug`, `/brands`, `/brand/:slug`, `/search`, `/product/:slug`, `/cart`, `/wishlist`, `/checkout`, `/order-success/:orderId`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/account/*`, info/policies) + code-split Admin Panel routes (`/admin/login`, `/admin/*`). |
| `src/app/routes/ProtectedRoute.jsx` | Admin authentication & authorization guard (`/admin/login`). |
| `src/app/routes/PermissionRoute.jsx` | Granular RBAC route guard. |
| `src/app/routes/CustomerProtectedRoute.jsx` | Customer route guard (`/login`) for `/checkout`, `/order-success`, `/account/*`. |
| `src/app/providers/AuthProvider.jsx` | Unified Supabase Auth managing isolated `isAuthorizedAdmin` and `customerProfile` contexts. |
| `src/app/providers/CartProvider.jsx`, `WishlistProvider.jsx`, `ToastProvider.jsx` | Guest + authenticated cart/wishlist persistence & merge, toast notifications. |
| `src/styles/tokens.css`, `src/styles/index.css` | Warm Editorial Minimalism design tokens, focus rings, reduced-motion support. |
| `src/lib/supabase.js`, `src/lib/permissions.js` | Centralized Supabase client and RBAC constants. |
| `src/hooks/` | `useAuth.js`, `usePermissions.js`, `useDebounce.js`, `usePagination.js`. |
| `src/utils/` | `formatters.js`, `validators.js` (including Indian PIN/phone, GSTIN/HSN, & image validators), `recentlyViewed.js`, `seo.js`, `exportCsv.js`, `appUrl.js`, `gstCalculator.js`. |

---

## 3. Shared UI Components (`src/components/`)

- `ui/`: `Button.jsx`, `Badge.jsx`, `Card.jsx`
- `forms/`: `FormControls.jsx`, `ImageUploadField.jsx`
- `tables/`: `DataTable.jsx`
- `feedback/`: `States.jsx`, `ModalDrawer.jsx`, `InvoicePreviewModal.jsx`
- `layout/`: `AdminShell.jsx`, `PageHeader.jsx`

---

## 4. Services (`src/services/`)

- **Shared & Admin:** `baseService.js`, `adminService.js`, `dashboardService.js`, `brandService.js`, `categoryService.js`, `productService.js`, `supplierService.js`, `inventoryService.js`, `customerService.js`, `orderService.js`, `couponService.js`, `taxService.js`, `shippingService.js`, `bannerService.js`, `settingsService.js`.
- **Phase 2 Storefront & Account:** `storefrontService.js`, `cartService.js`, `wishlistService.js`, `checkoutService.js`, `customerAccountService.js`, `paymentService.js`.

---

## 5. Feature Modules (`src/features/`)

- **Customer Storefront (`src/features/storefront/`):** `components/StorefrontLayout.jsx`, `components/ProductCard.jsx`, `components/ExploreDepartmentsSection.jsx`, `data/showcaseCatalog.js`, `HomePage.jsx`, `ShopPage.jsx`, `CategoriesDirectoryPage.jsx`, `BrandsDirectoryPage.jsx`, `ProductDetailPage.jsx`, `CartPage.jsx`, `WishlistPage.jsx`, `CheckoutPage.jsx`, `OrderSuccessPage.jsx`, `InfoPage.jsx`.
- **Customer Account (`src/features/account/`):** `CustomerAuthPages.jsx` (login, register, forgot/reset password), `AccountPortalPages.jsx` (profile, addresses, orders, tracking, reviews).
- **Admin Panel (`src/features/`):** `auth/`, `dashboard/`, `products/`, `variants/`, `brands/`, `categories/`, `suppliers/`, `inventory/`, `orders/`, `customers/`, `coupons/`, `promotions/`, `taxes/`, `payments/`, `shipping/`, `banners/`, `settings/`, `notifications/`, `staff/`, `activity-logs/`.

---

## 6. Tests (`src/test/`)

- `setup.js`, `permissions.test.js`, `validators.test.js`, `gstCalculator.test.js`, `razorpaySecurity.test.js`, `components.test.jsx`, `categoryImage.test.jsx`, `categoryService.test.js`, `storefront.test.jsx`.
