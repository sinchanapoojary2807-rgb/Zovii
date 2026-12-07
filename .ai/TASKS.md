# TASKS.md — Phase 1 Master Task List

> **Statuses:** `NOT STARTED` | `IN PROGRESS` | `BLOCKED` | `COMPLETED` | `NEEDS REVIEW`

---

## Pre-Phase 1 — Discovery & Alignment

| Task ID | Description | Priority | Status | Notes |
|---|---|---|---|---|
| `P0-01` | Inspect repository root, `ref/` files, and CLI tools | P0 | COMPLETED | Verified 2026-12-03 |
| `P0-02` | Initialize `.ai/` documentation and align with Phase 1 Master Prompt | P0 | COMPLETED | Verified 2026-12-03 |

## Phase 1 — Database & Admin Panel

| Task ID | Description | Priority | Status | Notes |
|---|---|---|---|---|
| `P1-DB-01` | Author consolidated `database_setup.sql` (29 sections) | P0 | COMPLETED | Needs manual execution by owner in Supabase SQL Editor |
| `P1-DB-02` | Update `.ai/DATABASE_SCHEMA.md` to match `database_setup.sql` | P0 | COMPLETED | Synchronized 2026-12-03 |
| `P1-APP-01` | Scaffold React + Vite + JavaScript + Tailwind CSS project | P0 | COMPLETED | `npm install` + `npm run build` succeeded |
| `P1-APP-02` | Implement Warm Editorial Minimalism design tokens and reusable UI/table/form/feedback components | P0 | COMPLETED | Responsive sidebar, mobile cards, modals/drawers, toasts |
| `P1-APP-03` | Implement `src/lib/supabase.js`, `AuthProvider`, `ProtectedRoute`, `PermissionRoute`, and `LoginPage` | P0 | COMPLETED | Graceful unconfigured/unexecuted DB states included |
| `P1-MOD-01` | Dashboard module (real DB metrics, date filter, stock alerts, recent orders, top products/categories) | P0 | COMPLETED | Ready for live DB verification |
| `P1-MOD-02` | Brands, Categories (hierarchy/cycle guard/attributes), Products, Multiple Storage Images, Variants/SKUs | P0 | COMPLETED | Ready for live DB verification |
| `P1-MOD-03` | Suppliers & POs, Warehouses, Inventory (`available = on_hand - reserved`), atomic Stock Movements | P0 | COMPLETED | Calls `adjust_inventory_stock()` RPC |
| `P1-MOD-04` | GST/Tax Configuration & Invoices, Coupons, Promotions, Shipping Zones & Rules | P0 | COMPLETED | Unverified GST rates flagged; no invented rates |
| `P1-MOD-05` | Order Administration & Customer Administration | P0 | COMPLETED | Snapshot preservation; restricted PII |
| `P1-MOD-06` | Banners, Website Settings, Staff & Roles Foundation, Notifications, Activity Logs | P0 | COMPLETED | Protected privilege checks |
| `P1-QA-01` | Local unit/component tests (`npm test`) and production build (`npm run build`) | P0 | COMPLETED | 11/11 tests passed; build passed |
| `P1-QA-02` | Owner manual execution of `database_setup.sql` + live Supabase verification (Auth, RLS, Storage, RPC) | P0 | BLOCKED | Waiting for owner Supabase execution & `.env` setup |
| `P1-DOC-01` | Update all `.ai/` docs and deliver Section 16 Final Report | P0 | COMPLETED | 2026-12-03 |
