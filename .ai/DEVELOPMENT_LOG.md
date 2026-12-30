# DEVELOPMENT_LOG.md — Chronological Project Log

---

## 2026-12-03 — Pre-Phase 1: Project Discovery & Documentation Setup

- Inspected workspace root (`ref/DESIGN.md`, `ref/PROJECT_OVERVIEW.md`, `ref/Zovii Happy Shopping Logo.png`) and local CLI tools (`node v24.12.0`, `npm 11.6.2`).
- Initialized `.ai/` directory with all 13 mandatory memory files.

## 2026-12-03 — Phase 1: Consolidated Database Script & Admin Panel Build

- **Phase:** Phase 1 (Admin Panel + `database_setup.sql`)
- **Changes:**
  - Created `database_setup.sql` (29 numbered sections: 15 enums, 49 tables, triggers, `adjust_inventory_stock()`, `admin_assign_user_role()`, `log_admin_activity()`, `get_my_admin_context()`, RLS policies, private `zovi-assets` Storage bucket & policies, non-privileged seed records, verification queries).
  - Updated `.ai/DATABASE_SCHEMA.md`, `.ai/ARCHITECTURE.md`, `.ai/DECISIONS.md` to match Phase 1 specifications.
  - Scaffolded React + Vite + JavaScript + Tailwind CSS app (`package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `.env.example`, `.gitignore`).
  - Installed 247 npm packages (`react`, `react-router-dom`, `@supabase/supabase-js`, `lucide-react`, `tailwindcss`, `vitest`, `@testing-library/react`, `jsdom`).
  - Implemented Warm Editorial Minimalism tokens (`src/styles/tokens.css`, `src/styles/index.css`), core UI/form/table/feedback/layout components, `AuthProvider` + `ToastProvider`, `src/lib/supabase.js`, `src/lib/permissions.js`, 15 service modules in `src/services/`, and all 18 Admin feature modules in `src/features/`.
  - Added 3 Vitest test files (`src/test/permissions.test.js`, `src/test/validators.test.js`, `src/test/components.test.jsx`).
- **Database Execution Status:** `database_setup.sql` generated locally; **NOT executed** against a live Supabase project (awaiting manual owner execution).
- **Test & Build Results:**
  - `npm test` (`vitest run`): 3 files passed, 11/11 tests passed.
  - `npm run build` (`vite build`): 1,684 modules transformed, `dist/` built cleanly.

## 2026-12-03 — Phase 1: Supabase Environment Configuration

- **Changes:**
  - Created gitignored `.env` with owner-supplied Supabase URL and publishable key.
  - Updated `.env.example`, `src/lib/supabase.js`, `AuthProvider.jsx`, `ProtectedRoute.jsx`, and `LoginPage.jsx` to support `VITE_SUPABASE_PUBLISHABLE_KEY` (with `VITE_SUPABASE_ANON_KEY` fallback).
  - Updated `src/test/components.test.jsx` to mock `../lib/supabase` for deterministic unconfigured-state testing regardless of local `.env`.
- **Database Execution Status:** `database_setup.sql` still pending manual execution in Supabase SQL Editor.

## 2026-12-04 — Phase 1 Enhancement: Category Image Upload

- **Changes:**
  - Inspected `database_setup.sql` (`public.categories` already has `image_path` and `image_url`; `zovi-assets` private bucket and `categories.manage` Storage policies already exist — no new SQL migration or duplicate bucket required).
  - Updated `src/utils/validators.js` with `CATEGORY_IMAGE_MIME_TYPES` (`image/jpeg`, `image/png`, `image/webp`) and `validateCategoryImageFile` (5 MB max).
  - Upgraded `src/services/baseService.js` (`uploadStorageAsset`) to use `crypto.randomUUID()` for collision-free filenames and accept optional `allowedTypes`.
  - Created reusable `src/components/forms/ImageUploadField.jsx` (drag-and-drop, Browse Files, preview, Replace Image, Remove Image, inline validation errors).
  - Updated `src/services/categoryService.js` to resolve signed URLs in `listAll()`, upload/replace/remove category images in `zovi-assets/categories/`, and safely clean up replaced/removed/orphaned storage objects.
  - Updated `src/features/categories/CategoriesPage.jsx` to render Category Image between Sort Order and Description and display category thumbnails with placeholder & error fallback in the listing.
  - Added `src/test/categoryImage.test.jsx` (7 tests) and `src/test/categoryService.test.js` (4 tests).
- **Test & Build Results:**
  - `npm test`: 5 test files passed, 22/22 tests passed.
  - `npm run build`: Passed cleanly.

## 2026-12-04 — Phase 2: Customer Website, Cart, Wishlist, Checkout, Orders & Reviews

- **Changes:**
  - Created `supabase/migrations/20261204_02_phase2_storefront.sql` (adds `carts`, `cart_items`, `wishlists`, `wishlist_items`, `reviews`, `newsletter_subscribers`, `orders.idempotency_key`, `public_product_variants` & `public_product_rating_stats` views, public/ownership RLS policies, anti-tamper triggers on `reviews` & `customer_profiles`, `zovi-assets` public storefront read + 10 MB limit, and atomic RPCs `ensure_customer_profile`, `merge_guest_cart`, `validate_checkout_summary`, `place_customer_order`, `submit_product_review`).
  - Isolated Phase 1 Admin Panel routes under `/admin/*` and `/admin/login` (lazy code-split) while preserving all 18 modules and admin auth.
  - Extended `AuthProvider` for customer signup/login/password reset + `customerProfile` loading, plus `CustomerProtectedRoute`.
  - Implemented `CartProvider` & `WishlistProvider` with guest `localStorage` persistence and post-login DB merge.
  - Built complete Customer Storefront (`StorefrontLayout`, `ProductCard`, `HomePage`, `ShopPage`, `CategoriesDirectoryPage`, `BrandsDirectoryPage`, `ProductDetailPage` with zoom + mobile swipe + variant switching, `CartPage`, `WishlistPage`, `CheckoutPage`, `OrderSuccessPage`, `InfoPage`) and Customer Account Portal (`CustomerAuthPages`, `AccountPortalPages` with profile, Indian PIN/phone addresses, order history/tracking, and verified reviews).
  - Added SEO metadata helper (`src/utils/seo.js`) and privacy-conscious recently viewed (`src/utils/recentlyViewed.js`).
  - Added `src/test/storefront.test.jsx` (5 tests).
- **Database Execution Status:** Both `database_setup.sql` and `20261204_02_phase2_storefront.sql` await manual owner execution in Supabase SQL Editor.
- **Test & Build Results:**
  - `npm test`: 6 test files passed, 27/27 tests passed.
  - `npm run build`: 1,710 modules transformed, `dist/` built cleanly.


## 2026-12-06 — ZOVII Rebrand, Complete Admin Panel Corrections & Customer Shop Upgrade

- **Changes:**
  - Created `supabase/migrations/20261205_03_admin_and_shop_completion.sql` (`ZOVII` branding update, catalogue/variant/category/brand/banner/promotion/PO/tax/settings columns, `public_product_popularity` view, `notifications` DELETE policy, `transfer_inventory_stock()` & `receive_purchase_order_item()` RPCs).
  - Standardized brand spelling to **`ZOVII`** across HTML, SEO, Storefront UI, Admin Console, Showcase data, and tests.
  - Completed `public/images/` studio asset set (`prod-shoes.svg`, `prod-electronics.svg` alongside existing studio JPGs) and fixed broken preview paths.
  - Created shared RFC-4180 CSV exporter (`src/utils/exportCsv.js`) and added 10 MB product image validation (`validateProductImageFile`).
  - Upgraded Storefront & Shop (`/shop`): fixed `storefrontService.listProducts()` full-set filtering/facets/6 sorts + `quickSearch()` SKU/description matching; upgraded `ShopPage` with scheduled banners, category strip, 4-col grid, price slider, discount/rating/Colour/Size/Material facets, removable chips, and distinct empty-catalogue vs search vs filter states; added `"Select Options"` CTA on multi-variant `ProductCard` and stock cap error handling in `CartProvider`/`CartPage`.
  - Upgraded all 18 Admin Panel pages: fixed Dashboard date/cancelled analytics + added Trends/Status/Recent Customers/CSV Export; Notifications type filter/Mark All/Delete; Products bulk status/duplicate/safe draft delete/drag-drop gallery/reorder/replace/variant linking; Variants create/bulk matrix/barcode/live stock; Categories alt text & subcategory trigger; Brands logo upload/products modal; Inventory warehouse creation/transfers/export; Suppliers & PO line items + atomic receiving; Orders guarded payment status + shipping snapshot + shipment tracking + print/CSV; Customers order count/spend totals; Shipping edits + Shipments tab; Coupons eligibility/redemptions; Promotions target linking; Banners mobile image + alt text + preview; Taxes categories/legal entity/invoice config; Staff filter/search/password reset; 5-section Settings; Activity Logs search/date/details drawer/CSV Export.
  - Added Vite `manualChunks` vendor splitting in `vite.config.js` and extended `src/test/storefront.test.jsx` to 11 tests covering `HomePage`, `ShopPage`, `ProductDetailPage`, `StorefrontLayout`, and `public/images/*` file checks.
- **Database Execution Status:** `database_setup.sql`, `20261204_02_phase2_storefront.sql`, and `20261205_03_admin_and_shop_completion.sql` await manual owner execution in Supabase SQL Editor.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **6 files passed, 33/33 tests passed**.
  - `npm run build` (`vite build`): **1,712 modules transformed, built cleanly (`dist/`) with zero chunk warnings**.


## 2026-12-06 — Category & Product Studio Fallback + Starter Catalog SQL Seed

- **Root Cause Found:** Live Supabase REST check showed core schema/views active, `categories` populated without images (`image_path: null, image_url: null`), `products`/`product_variants`/`product_images`/`banners` empty (`0` rows), and `website_settings.store_name` still `"Zovii"`.
- **Changes:**
  - Created `supabase/migrations/20261206_04_seed_zovii_catalog.sql` to normalize `store_name` to `'ZOVII'`, set `/images/...` category artwork, and seed 6 brands, 2 active banners, 7 starter products, 9 Colour/Size variants, 7 `product_images`, opening inventory (`WH-MAIN`, 25 units each), and `IN-ALL` India shipping zone/rule.
  - Expanded `src/features/storefront/data/showcaseCatalog.js` (`LOCAL_CATEGORY_IMAGES` for 28 category/subcategory slugs, 7 complete `SHOWCASE_PRODUCTS`, `getShowcaseProductBySlug`, `filterShowcaseProducts`, and slug links in `SHOWCASE_SECTIONS`).
  - Updated `CategoriesDirectoryPage.jsx`, `BrandsDirectoryPage.jsx`, `HomePage.jsx`, `ShopPage.jsx`, `ProductDetailPage.jsx`, and `storefrontService.js` (`quickSearch`, `getProductBySlug`) so Category, Shop, Search, and Product Detail pages display real names, images, variants, and specs even when live Supabase has 0 products, while preserving seamless switching once seeded in DB.
  - Normalized `"ZOVII"` in `StorefrontLayout.jsx` and added portal cross-links across `StorefrontLayout.jsx` (`/admin/login`), `AdminShell.jsx` (`View Storefront ↗`), and `LoginPage.jsx` (`Sign in to ZOVII Admin & Staff`, `← Back to ZOVII Store`).
  - Extended `src/test/storefront.test.jsx` to 12 tests covering showcase catalog fallback on empty DB and `CategoriesDirectoryPage` fallback artwork.
- **Database Execution Status:** Core schema/views verified active on Supabase; `supabase/migrations/20261206_04_seed_zovii_catalog.sql` created and awaits manual owner execution in Supabase SQL Editor.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **6 files passed (6), 34/34 tests passed**.
  - `npm run build` (`vite build`): **1,712 modules transformed, built cleanly (`dist/index.html` 0.89 kB, `vendor` 396.87 kB, `index` 227.45 kB)**.


## 2026-12-06 — 20-Asset Multi-Category Product Expansion & Homepage Department Grid

- **Changes:**
  - Created 12 new studio vector product assets in `public/images/` (`prod-smartphone.svg`, `prod-smartwatch.svg`, `prod-womens-dress.svg`, `prod-kids-wear.svg`, `prod-makeup.svg`, `prod-kitchen.svg`, `prod-furniture.svg`, `prod-jewellery.svg`, `prod-sandals.svg`, `prod-travel.svg`, `prod-fitness.svg`, `prod-stationery.svg`) bringing `public/images/` to 20 unique assets (after AI image generation quota hit `HTTP 429 RESOURCE_EXHAUSTED`).
  - Expanded `src/features/storefront/data/showcaseCatalog.js` with `DEPARTMENT_SPOTLIGHT_TILES` (19 departments), distinct `LOCAL_CATEGORY_IMAGES` across all 30 slugs, `applyLocalCategoryImageFallback()`, 19 full `SHOWCASE_PRODUCTS`, `getShowcaseProductsForCategory()`, and subcategory matching in `filterShowcaseProducts()`.
  - Updated `CartProvider.jsx` & `WishlistProvider.jsx` to keep `studio-`/`preview-` fallback IDs safely in local cart/wishlist storage instead of triggering DB UUID foreign-key errors.
  - Upgraded `HomePage.jsx` (`Explore All Departments` 14-tile visual grid + balanced 4-card category rails across 7 parent departments), `CategoriesDirectoryPage.jsx` (circular subcategory thumbnails + `onError` recovery), and `ShopPage.jsx` (subcategory fallback when an unseeded subcategory is browsed directly).
  - Created additive SQL migration `supabase/migrations/20261206_05_expand_zovii_full_catalog.sql` for owner execution in Supabase SQL Editor.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **6 files passed (6), 34/34 tests passed**.
  - `npm run build` (`vite build`): **1,712 modules transformed, built cleanly in 10.43s (`vendor` 396.87 kB, `index` 250.50 kB)**.


## 2026-12-07 — Step 8: Razorpay Payments, GST/HSN Calculation, Invoices & Production Config

- **Changes:**
  - Created SQL migrations `supabase/migrations/20261207_06_gst_hsn_and_invoice_snapshots.sql` & `supabase/migrations/20261207_07_razorpay_payments_webhooks_refunds.sql` (payment_attempts, payment_transactions, payment_refunds, payment_webhook_events, email_delivery_logs, payment RBAC permissions, per-line HSN/GST snapshots, shipping tax config, customer invoice RLS, and atomic checkout/confirmation/refund/invoice/credit-note RPCs).
  - Created `supabase/config.toml` and 6 Supabase Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `create-razorpay-refund`, `reconcile-razorpay-payments`, `send-transactional-email`) + `_shared/*` CORS/HMAC/auth helpers.
  - Added `src/utils/appUrl.js`, `src/utils/gstCalculator.js`, `src/services/paymentService.js`, `src/components/feedback/InvoicePreviewModal.jsx`, `src/features/payments/PaymentsPage.jsx` (`/admin/payments`), updated `AuthProvider.jsx`, `seo.js`, `permissions.js`, `validators.js`, `CheckoutPage.jsx`, `OrderSuccessPage.jsx`, `AccountPortalPages.jsx`, `OrdersPage.jsx`, `TaxesPage.jsx`, `ProductFormDrawer.jsx`, `ShippingPage.jsx`, `SettingsPage.jsx`, `.env.example`, and `.ai/DEPLOYMENT.md`.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **8 files passed (8), 44/44 tests passed**.
  - `npm run build` (`vite build`): **1,717 modules transformed, built cleanly in 7.02s (`vendor` 396.87 kB, `index` 269.28 kB), `DIST_SECRET_HITS=0`**.


## 2026-12-07 — Admin Product Publishing UX, Home/Shop Visibility & Pre-Migration-07 Payment Fallbacks

- **Changes:**
  - Inspected live Supabase REST state: verified `20261207_06` is applied (`products.hsn_code` exists), `19` products are active, and `20261207_07` (`payment_transactions`) is still pending manual execution.
  - Updated `src/services/productService.js` (`setInitialVariantStock`, `addProductImageByUrl`) and `src/features/products/ProductFormDrawer.jsx` (default `is_new_arrival: true`, `opening_qty: '10'` on variants with automatic `WH-MAIN` stock seeding, URL/path image linking inside the Images tab, auto-tab to `variants` on creation, and `Publish Live to Home & Shop` action).
  - Updated `src/services/storefrontService.js` and `src/features/storefront/HomePage.jsx` to surface a live `Latest Catalogue` rail right below `New Arrivals` so newly created products show immediately on `/` as well as `/shop`.
  - Updated `src/services/paymentService.js` and `src/features/payments/PaymentsPage.jsx` to fall back gracefully to `orders` payment statuses with a clear migration-`07` setup banner when `payment_transactions` does not exist yet (zero 404 crashes).
  - Updated `src/features/storefront/CheckoutPage.jsx` to automatically default to `'cod'` when `VITE_RAZORPAY_KEY_ID` is not yet configured and COD is available, while preserving the clickable Razorpay option.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **8 files passed (8), 44/44 tests passed**.
  - `npm run build` (`vite build`): **1,717 modules transformed, built cleanly in 9.87s (`vendor` 396.87 kB, `index` 270.45 kB), `DIST_ACTUAL_SECRET_HITS=0`**.


## 2026-12-08 — Razorpay Checkout Edge Function Diagnostics & Hardening

- **Root Cause Diagnosed:** Live HTTP probes against `https://vuoazexfvrhwvbvogsck.supabase.co/functions/v1/*` returned `404 {"code":"NOT_FOUND","message":"Requested function was not found"}` on all 6 Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `create-razorpay-refund`, `reconcile-razorpay-payments`, `send-transactional-email`). Tables `payment_attempts`, `payment_transactions`, `payment_refunds`, and `payment_webhook_events` are already live (`200`).
- **Changes:**
  - Updated `supabase/functions/_shared/cors.ts` to keep `https://zovii.vercel.app`, Vercel preview `zovii-*.vercel.app`, and `localhost` origins allowed even when `APP_BASE_URL` alone is set, preventing local/preview CORS breakage.
  - Added upfront `503` missing-Razorpay-secret guards to `verify-razorpay-payment`, `create-razorpay-refund`, and `reconcile-razorpay-payments`, plus `Content-Type: application/json` on `razorpay-webhook` ignored responses.
  - Updated `src/services/paymentService.js` to validate/refresh the active user session and explicitly pass `Authorization: Bearer <access_token>`, check gateway response fields (`keyId`, `razorpayOrderId`), and preserve `FunctionsFetchError` reachability diagnostics.
  - Updated `src/features/storefront/CheckoutPage.jsx` with a synchronous `placingRef` double-click guard, sequential `createRazorpayOrder` -> `loadRazorpayCheckout` flow, and automatic `pendingRetryOrderId` / `idempotencyKeyRef` reset when cart/address/delivery/coupon/method changes.
  - Updated `src/features/storefront/OrderSuccessPage.jsx` to hydrate live order & captured payment info from `customerAccountService.getMyOrderDetail(orderId)` on refresh.
  - Added `src/test/paymentService.test.js` (4 tests covering auth guard, Bearer forwarding, `FunctionsFetchError` diagnostics, and HTTP JSON error unwrapping).
- **Test & Build Results:**
  - `npm test` (`vitest run`): **9 files passed (9), 48/48 tests passed**.
  - `npm run build` (`vite build`): **1,717 modules transformed in 8.02s (`vendor` 396.87 kB, `index` 272.28 kB), `DIST_ACTUAL_SECRET_HITS=0`**.


## 2026-12-09 — `verify-razorpay-payment` & Retry Hardening + Live Deployment Block Diagnosis

- **Live State Diagnosed:**
  - `create-razorpay-order` is now deployed and responds `200` on `OPTIONS` (`401 UNAUTHORIZED_NO_AUTH_HEADER` on unauthenticated `POST`).
  - `verify-razorpay-payment`, `razorpay-webhook`, `create-razorpay-refund`, `reconcile-razorpay-payments`, and `send-transactional-email` still return `404 NOT_FOUND` on `https://vuoazexfvrhwvbvogsck.supabase.co/functions/v1/*`.
  - Linked project `sinchanapoojary-28's Project` (`vuoazexfvrhwvbvogsck`) detected via `supabase/.temp/`; running `npx --yes supabase functions deploy verify-razorpay-payment --yes` failed with `FunctionsApiStatusError: unexpected deploy status 403` (local CLI token lacks Edge Function deploy privileges).
- **Changes:**
  - Tightened `supabase/functions/verify-razorpay-payment/index.ts` to require non-empty `razorpay_order_id` alongside `razorpay_payment_id` and `razorpay_signature`.
  - Updated `src/features/account/AccountPortalPages.jsx` (`handleRetryPayment`) with a double-click guard, sequential `createRazorpayOrder` -> `loadRazorpayCheckout()`, and `instance.on('payment.failed', ...)` handling.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **9 files passed (9), 48/48 tests passed**.
  - `npm run build` (`vite build`): **1,717 modules transformed in 10.74s**.


## 2026-12-09 — `razorpay-webhook` Hardening, Refund RPC Fix & 12-Case Webhook Test Suite

- **Changes:**
  - Extracted & hardened `supabase/functions/razorpay-webhook/handler.ts` (`index.ts` thin Deno entrypoint): strict raw-body HMAC verification, insert-first duplicate/concurrent `409` protection on `(provider, environment, event_id)`, failed-event retry reclamation with `retry_count` increment, explicit error checks on every SELECT/INSERT/UPDATE/RPC, `payment_attempts` amount/currency/cross-order replay validation, refund currency/balance validation, and `'ignored'` marking for unsupported events.
  - Added optional additive SQL migration `supabase/migrations/20261209_08_fix_failed_refund_status_rpc.sql` so `record_payment_refund()` restores `captured`/`paid` cleanly when a `refund.failed` event brings active refunds back to `0`.
  - Added `src/test/razorpayWebhook.test.js` covering all 12 required payment, concurrency, mismatch, refund, and DB failure scenarios.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **10 files passed (10), 60/60 tests passed**.
  - `npm run build` (`vite build`): **1,717 modules transformed in 7.24s, `DIST_ACTUAL_SECRET_HITS=0`**.


## 2026-12-30 — Realistic Category Photography & `Explore All Departments` Homepage Redesign

- **Changes:**
  - Generated/sourced and optimized (`720×720` JPEG, 32–90 KB) 10 new realistic studio photographs in `public/images/` (`dept-womens-wear.jpg`, `dept-kids-wear.jpg`, `dept-smartphones.jpg`, `dept-headphones.jpg`, `dept-smartwatches.jpg`, `dept-makeup.jpg`, `dept-kitchen.jpg`, `dept-furniture.jpg`, `dept-sneakers.jpg`, `dept-sandals.jpg`), giving all 14 featured departments unique realistic photos alongside `prod-fashion.jpg`, `prod-beauty.jpg`, `prod-home.jpg`, and `prod-watch.jpg`.
  - Created reusable `src/features/storefront/components/ExploreDepartmentsSection.jsx` (`ExploreDepartmentsSection` and `DepartmentCard`) with 7-col desktop / 4-col tablet / 2-col mobile responsive grid, subtle hover zoom/elevation/circular arrow nudge, IntersectionObserver reveal animation (`prefers-reduced-motion` compliant), and live Supabase `categories` slug/ID resolution.
  - Updated `src/features/storefront/HomePage.jsx`, `src/features/storefront/CategoriesDirectoryPage.jsx`, and `src/features/storefront/data/showcaseCatalog.js` to use the new realistic JPGs and upgrade stale `.svg` database placeholder references cleanly.
  - Extended `src/test/storefront.test.jsx` to verify all 14 cards, unique existing `.jpg` paths, DB category ID bindings, and `/category/<slug>` links.
- **Test & Build Results:**
  - `npm test` (`vitest run`): **10 files passed (10), 61/61 tests passed**.
  - `npm run build` (`vite build`): **1,718 modules transformed in 8.36s**.
