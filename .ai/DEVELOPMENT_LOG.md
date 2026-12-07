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
