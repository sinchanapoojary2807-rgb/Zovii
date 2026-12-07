# TESTING.md — Testing Strategy & Results

> **Last Updated:** 2026-12-06

---

## 1. Test Environment

- **Runtime:** Node.js `v24.12.0`, npm `11.6.2` (Windows).
- **Frameworks:** Vitest `2.1.9`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.
- **Available Scripts (`package.json`):** `dev`, `build`, `preview`, `test`, `test:watch` (`lint` is not configured).

---

## 2. Executed Test Results (2026-12-06)

| Suite / Check | Command | Result | Scope & Notes |
|---|---|---|---|
| RBAC Permission Logic | `npm test` (`src/test/permissions.test.js`) | **4/4 Passed** | `SUPER_ADMIN` bypass, `PRODUCT_MANAGER` restriction, array ANY-of checks, role checks. |
| Catalogue & Commerce Validators | `npm test` (`src/test/validators.test.js`) | **5/5 Passed** | Pricing, slugs, coupons, image MIME/5 MB validation, INR formatting. |
| Admin UI Components | `npm test` (`src/test/components.test.jsx`) | **2/2 Passed** | `LoginPage` diagnostic notice, `DataTable` empty state, `PermissionDenied`. |
| Category Image UI & Validation | `npm test` (`src/test/categoryImage.test.jsx`) | **7/7 Passed** | JPG/JPEG/PNG/WEBP <= 5 MB validation, `ImageUploadField` browse/drag-drop/preview/replace/remove, form position, thumbnail + placeholder + `onError`. |
| Category Service Storage Lifecycle | `npm test` (`src/test/categoryService.test.js`) | **4/4 Passed** | Upload path, replace + cleanup, remove + cleanup, rollback cleanup. |
| Phase 2 Storefront, `/shop` & Assets | `npm test` (`src/test/storefront.test.jsx`) | **12/12 Passed** | Indian PIN/phone validation, recently viewed, tracking stage mapping, `ProductCard` quick-add & multi-variant `Select Options`, integrity of all 20 `public/images/*` assets, `StorefrontLayout` search + mobile bottom nav, `HomePage` sections/department grid/assets, `CategoriesDirectoryPage` fallback + broken storage URL recovery, `ProductDetailPage` Colour/Size + GST breakdown + Buy Now, `ShopPage` showcase fallback + populated banners/categories/facets/sorting. |
| Vite Production Bundle | `npm run build` | **Passed** | 1,717 modules transformed with manual `vendor` chunking (`vendor` 396.87 kB, `index` 269.28 kB; zero chunk-size warnings, 0 secret strings in `dist/`). |
| GST Calculation Engine | `npm test` (`src/test/gstCalculator.test.js`) | **5/5 Passed** | 0/5/12/18/28% slabs, inclusive/exclusive GST math, CGST+SGST vs IGST, pro-rata discounts, shipping tax, expired/unverified guard, partial/full refund splits. |
| Razorpay Security, URLs & RBAC | `npm test` (`src/test/razorpaySecurity.test.js`) | **5/5 Passed** | Checkout & raw-body webhook HMAC-SHA256 verification, tampered ID rejection, `VITE_APP_URL` canonical redirects, `payments.*` RBAC, GSTIN/HSN validation, zero client secrets. |
| Live Supabase Full Catalogue Expansion | `20261206_04` + `20261206_05` verified via REST | **LIVE / VERIFIED** | `website_settings` (`1` row = `ZOVII`), `30` categories, `7` brands, `2` active banners, `19` products, `23` `public_product_variants`, and `19` `product_images` confirmed live in Supabase. |
| Step 8 Migrations & Edge Functions | Manual Owner Execution | **PENDING (`06` & `07`)** | Migrations `20261207_06` & `20261207_07` and `supabase/functions/*` require Supabase SQL Editor execution, secrets setup, and CLI deploy. |
