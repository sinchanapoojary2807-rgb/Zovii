# TESTING.md — Testing Strategy & Results

> **Last Updated:** 2026-12-30

---

## 1. Test Environment

- **Runtime:** Node.js `v24.12.0`, npm `11.6.2` (Windows).
- **Frameworks:** Vitest `2.1.9`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.
- **Available Scripts (`package.json`):** `dev`, `build`, `preview`, `test`, `test:watch` (`lint` is not configured).

---

## 2. Executed Test Results (2026-12-30)

| Suite / Check | Command | Result | Scope & Notes |
|---|---|---|---|
| RBAC Permission Logic | `npm test` (`src/test/permissions.test.js`) | **4/4 Passed** | `SUPER_ADMIN` bypass, `PRODUCT_MANAGER` restriction, array ANY-of checks, role checks. |
| Catalogue & Commerce Validators | `npm test` (`src/test/validators.test.js`) | **5/5 Passed** | Pricing, slugs, coupons, image MIME/5 MB validation, INR formatting. |
| Admin UI Components | `npm test` (`src/test/components.test.jsx`) | **2/2 Passed** | `LoginPage` diagnostic notice, `DataTable` empty state, `PermissionDenied`. |
| Category Image UI & Validation | `npm test` (`src/test/categoryImage.test.jsx`) | **7/7 Passed** | JPG/JPEG/PNG/WEBP <= 5 MB validation, `ImageUploadField` browse/drag-drop/preview/replace/remove, form position, thumbnail + placeholder + `onError`. |
| Category Service Storage Lifecycle | `npm test` (`src/test/categoryService.test.js`) | **4/4 Passed** | Upload path, replace + cleanup, remove + cleanup, rollback cleanup. |
| Phase 2 Storefront, `/shop`, Departments & Assets | `npm test` (`src/test/storefront.test.jsx`) | **13/13 Passed** | Indian PIN/phone validation, recently viewed, tracking stage mapping, `ProductCard` quick-add & multi-variant `Select Options`, integrity of all local `public/images/*` assets, all 14 `Explore All Departments` cards & unique realistic JPGs + `/category/<slug>` routes + DB IDs, `StorefrontLayout` search + mobile bottom nav, `HomePage` sections/banners/Featured Brands, `CategoriesDirectoryPage` fallback + SVG/broken URL recovery, `ProductDetailPage`, `ShopPage` showcase & filters. |
| Vite Production Bundle | `npm run build` | **Passed** | 1,718 modules transformed (`vendor` 396.87 kB, `index` 275.29 kB; zero chunk warnings). All 14 department JPGs verified `200 OK` (`image/jpeg`) on Vite preview (`localhost:4173`). |
| GST Calculation Engine | `npm test` (`src/test/gstCalculator.test.js`) | **5/5 Passed** | 0/5/12/18/28% slabs, inclusive/exclusive GST math, CGST+SGST vs IGST, pro-rata discounts, shipping tax, expired/unverified guard, partial/full refund splits. |
| Razorpay Security, URLs & RBAC | `npm test` (`src/test/razorpaySecurity.test.js`) | **5/5 Passed** | Checkout & raw-body webhook HMAC-SHA256 verification, tampered ID rejection, `VITE_APP_URL` canonical redirects, `payments.*` RBAC, GSTIN/HSN validation, zero client secrets. |
| Edge Function Client & Session Guards | `npm test` (`src/test/paymentService.test.js`) | **4/4 Passed** | Auth guard, Bearer forwarding, `FunctionsFetchError` diagnostics, HTTP JSON error unwrapping (mocked Supabase client). |
| Razorpay Webhook Handler | `npm test` (`src/test/razorpayWebhook.test.js`) | **12/12 Passed** | Signature check, captured/failed/authorized events, sequential & concurrent dedupe (`409`), amount/currency/unknown checks, refunds, DB RPC failure & retry (mocked admin client). |
| Live Browser Visual Audit | Browser subagent (`localhost:4173`) | **Blocked (Quota 429)** | Browser visual automation could not start (`RESOURCE_EXHAUSTED`), so desktop/mobile rendering must be visually spot-checked in a browser. |
