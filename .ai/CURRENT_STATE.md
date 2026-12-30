# CURRENT_STATE.md — ZOVII Admin Panel & Customer Website

> **Last Updated:** 2026-12-30 19:45 IST
> **Active Phase:** Realistic Category Photography & Homepage `Explore All Departments` Redesign Complete + Verified
> **Database Execution Status:** Migrations `20261207_06` and `20261207_07` are LIVE (`200`). Live Edge Function probe (`2026-12-09`): `create-razorpay-order` is LIVE (`200`, requires `Authorization` header); `verify-razorpay-payment`, `razorpay-webhook`, `create-razorpay-refund`, `reconcile-razorpay-payments`, and `send-transactional-email` return `404`. Attempting `npx supabase functions deploy verify-razorpay-payment --yes` failed with `FunctionsApiStatusError: 403 (account does not have necessary privileges)`. Live catalog (`19` products) active.

---

## 1. Completed Functionality

- **Brand Alignment (`ZOVII`):** Standardized `ZOVII` spelling across `index.html`, `src/utils/seo.js`, `AdminShell.jsx`, `LoginPage.jsx`, `StorefrontLayout.jsx`, `HomePage.jsx`, `showcaseCatalog.js`, `AccountPortalPages.jsx`, `CustomerAuthPages.jsx`, `InfoPage.jsx`, `TaxesPage.jsx`, tests, and SQL migration `20261205_03_admin_and_shop_completion.sql`.
- **Complete Admin Panel (`/admin/*` — all 18 sidebar modules):**
  - `DashboardPage`: 8 KPI cards, fixed date/cancelled filtering in `dashboardService`, Sales Overview & Revenue Trends, Order Status Summary, Recent Customers, Inventory Alerts, and CSV Export (`src/utils/exportCsv.js`).
  - `NotificationsPage`: Filter unread/type, Mark Read, Mark All Read, entity links, and authorized delete.
  - `ProductsPage` & `ProductFormDrawer`: Bulk status bar, Duplicate, Safe Draft Delete, Quick View link, Sort, CSV Export, Tax Category, Product Code, Search Keywords, Dimensions/Origin/Warranty, Drag-and-Drop image upload (10 MB) + Drag-and-Drop reordering + Alt Text + Variant linking + Replace image + pre-publish SKU guard.
  - `VariantsPage`: Create single variant, Bulk Variant Matrix generator (Size × Colour), Barcode, Weight, structured Colour/Size, and live warehouse stock readout.
  - `CategoriesPage` & `BrandsPage`: `image_alt_text`, SEO fields, quick Add Subcategory, Brand logo upload, Country, Sort Order, Associated Products modal.
  - `InventoryPage` & `SuppliersPage`: Search, stock alert filters, Add Warehouse, atomic Inter-warehouse Transfer (`transfer_inventory_stock()`), PO SKU line items, PO submit & Partial/Full Receiving (`receive_purchase_order_item()`), Printable PO, CSV export.
  - `OrdersPage`, `CustomersPage`, `ShippingPage`: Shipping address snapshot, shipment/tracking editor, guarded payment status transitions, printable slip, customer order count/spend totals, zone/rule edit, `max_weight_grams`, and live Shipments management tab.
  - `CouponsPage`, `PromotionsPage`, `BannersPage`, `TaxesPage`: Coupon eligibility & redemptions, Promotion targets/priority/position, Banner mobile upload + alt text + placement preview, Tax Category/Config editing + Business Invoice settings + CSV report.
  - `StaffPage`, `SettingsPage`, `ActivityLogsPage`: Staff filter, search, password reset trigger, complete 5-section Store/Business/Shopping/Notifications/Legal settings, and Activity Logs search/date filtering + Metadata Drawer + CSV Export.
- **Complete Customer Shop & Storefront (`/`, `/shop`, etc.):**
  - Fixed `storefrontService.listProducts()` post-pagination filtering bug (filters, genuine facets, and all 6 sort modes including `popularity` & `discount_desc` run across full hydrated active set before paging).
  - Upgraded `ShopPage`: active scheduled promotional banners (`desktop` + `mobile`), visual Category/Subcategory strip with Supabase images, wide 4-col grid, persistent count, Min/Max/Slider Price, Discount %, genuine Customer Ratings, Colour/Size/Material pills, all removable filter chips, and 3 distinct empty states (Empty store with Admin guidance vs No Search Results vs No Filter Match).
  - `public/images/` holds 8 local studio assets (`hero-main.jpg`, `prod-fashion.jpg`, `prod-beauty.jpg`, `prod-home.jpg`, `prod-bag.jpg`, `prod-watch.jpg`, `prod-shoes.svg`, `prod-electronics.svg`).

- **Multi-Category Visual Catalogue & 20 Studio Assets (`public/images/`, `HomePage`, `CategoriesDirectoryPage`, `ShopPage`):**
  - `public/images/` now holds **20 distinct product & category studio visuals**: 6 studio JPGs (`hero-main.jpg`, `prod-fashion.jpg`, `prod-beauty.jpg`, `prod-home.jpg`, `prod-bag.jpg`, `prod-watch.jpg`) and 14 crisp Warm Editorial Minimalism SVGs (`prod-electronics.svg`, `prod-shoes.svg`, `prod-smartphone.svg`, `prod-smartwatch.svg`, `prod-womens-dress.svg`, `prod-kids-wear.svg`, `prod-makeup.svg`, `prod-kitchen.svg`, `prod-furniture.svg`, `prod-jewellery.svg`, `prod-sandals.svg`, `prod-travel.svg`, `prod-fitness.svg`, `prod-stationery.svg`). Note: AI image-generation quota (`HTTP 429 RESOURCE_EXHAUSTED`) prevented generating new raster JPGs in this session, so consistent editorial studio SVGs were authored cleanly for the 12 expanded item categories.
  - `showcaseCatalog.js` holds `LOCAL_CATEGORY_IMAGES` for all 30 category/subcategory slugs, `DEPARTMENT_SPOTLIGHT_TILES` (19 departments), `applyLocalCategoryImageFallback` (`onError`), and **19 full products** (`SHOWCASE_PRODUCTS`), with `CartProvider` and `WishlistProvider` guarding `studio-` / `preview-` IDs safely.
  - `HomePage` now renders **Explore All Departments** visual tiles and fills sparse live category rails up to 4 cards across Fashion, Electronics/Mobiles, Beauty/Makeup, Home/Kitchen/Furniture, Footwear/Sandals, Watches/Jewellery/Bags, and Travel/Fitness/Stationery.
  - `supabase/migrations/20261206_05_expand_zovii_full_catalog.sql` adds the 12 new products, 14 variants, 12 `product_images`, opening inventory (`WH-MAIN`), and distinct subcategory artwork paths to Supabase when run by the owner.

- **Step 8: Razorpay Payments, Webhooks, GST/HSN, Invoices & Production Hardening:**
  - **SQL Migrations (`06` & `07`):** Added optional product HSN/tax overrides, shipping tax config, full `order_items` GST/HSN snapshots, customer `*_own_select` RLS on invoices/credit notes, atomic `issue_order_invoice()` / `issue_invoice_credit_note()` RPCs, `payment_attempts`, `payment_transactions`, `payment_refunds`, `payment_webhook_events`, `email_delivery_logs`, payment RBAC (`payments.read`, `payments.refund`, `payments.manage`), and atomic `create_pending_online_order()` / `confirm_online_payment()` / `record_payment_refund()` / `release_expired_stock_reservations()` RPCs.
  - **Supabase Edge Functions (`supabase/config.toml` + `supabase/functions/`):** Implemented `create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook` (`verify_jwt = false` with raw-body HMAC-SHA256 verification + `x-razorpay-event-id` dedupe), `create-razorpay-refund`, `reconcile-razorpay-payments`, and `send-transactional-email`.
  - **GST, URLs & UI Modules:** Built `src/utils/gstCalculator.js`, `src/utils/appUrl.js` (canonical `VITE_APP_URL` across Auth & SEO), `src/services/paymentService.js`, `InvoicePreviewModal.jsx`, `PaymentsPage.jsx` (`/admin/payments` with pre-migration-07 order status fallback), Razorpay Checkout + smooth COD default fallback when `VITE_RAZORPAY_KEY_ID` is unset in `CheckoutPage.jsx`, Retry in `AccountOrderDetailPage.jsx`, Invoice/Credit Note UI in `TaxesPage.jsx` & `OrdersPage.jsx`, HSN overrides + Opening Stock + URL Image linking + quick `Publish Live to Home & Shop` in `ProductFormDrawer.jsx`, `Latest Catalogue` live rail in `HomePage.jsx` / `storefrontService.js`, shipping tax fields in `ShippingPage.jsx`, and secret-safe Razorpay diagnostics in `SettingsPage.jsx`.

---

## 2. Pending Work & Blockers

1. **Manual Owner Actions Required Before Going Live:**
   - Authenticate & link Supabase CLI (`npx supabase login && npx supabase link --project-ref vuoazexfvrhwvbvogsck`), configure Edge Function secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_MODE`, `APP_BASE_URL`, `ALLOWED_ORIGINS`, `RESEND_API_KEY`, `EMAIL_FROM`), and deploy all 6 functions (`supabase/functions/*`).
   - Set `VITE_RAZORPAY_KEY_ID` & `VITE_APP_URL` in `.env` / Vercel, configure Supabase Auth Site URL & Redirect URLs (`https://zovii.vercel.app/**`), SMTP email settings, and Razorpay Test/Live webhook endpoint.
   - Run full Razorpay Test Mode end-to-end payment tests (including checkout, webhook, refund, and reconciliation) before enabling Razorpay Live Mode.

---

- **Realistic 14-Department Homepage Redesign (`ExploreDepartmentsSection`, `public/images/dept-*.jpg`, `showcaseCatalog.js`):**
  - Replaced SVG category illustrations across all 14 featured departments (`Women's Wear`, `Men's Wear`, `Kids Wear`, `Smartphones`, `Headphones`, `Smartwatches`, `Skincare`, `Makeup`, `Kitchen`, `Furniture`, `Home Decor`, `Sneakers`, `Sandals`, `Watches`) with 14 unique optimized `720×720` realistic product JPGs (`dept-womens-wear.jpg`, `dept-kids-wear.jpg`, `dept-smartphones.jpg`, `dept-headphones.jpg`, `dept-smartwatches.jpg`, `dept-makeup.jpg`, `dept-kitchen.jpg`, `dept-furniture.jpg`, `dept-sneakers.jpg`, `dept-sandals.jpg`, alongside existing `prod-fashion.jpg`, `prod-beauty.jpg`, `prod-home.jpg`, `prod-watch.jpg`).
  - Built reusable `src/features/storefront/components/ExploreDepartmentsSection.jsx` (`ExploreDepartmentsSection` + `DepartmentCard`) preserving live Supabase category IDs/names/slugs, Warm Editorial Minimalism rounded cream cards, 7-column desktop (`lg:grid-cols-7`), 4-column tablet (`sm:grid-cols-4`), 2-column mobile (`grid-cols-2`), IntersectionObserver entrance animation, smooth hover zoom/arrow nudge, and `prefers-reduced-motion` accessibility.

## 3. Tests Most Recently Executed (2026-12-30)

- `npm test` (`vitest run`) — **10 files, 61/61 tests passed** (0 failed, 0 skipped; includes 13 tests in `src/test/storefront.test.jsx` verifying all 14 distinct realistic JPG assets and `/category/<slug>` links).
- `npm run build` (`vite build`) — **Passed** (1,718 modules transformed in 8.36s, 0 chunk warnings; `vendor` 396.87 kB, `index` 275.29 kB).
