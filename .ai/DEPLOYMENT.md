# DEPLOYMENT.md — Environments, Hosting & Operations

> **Last Updated:** 2026-12-03
> **Status:** Not Deployed — Hosting Providers & Production Config Pending Owner Approval.
> **Security Rule:** NEVER store secret values in this file or in source control. List variable names only.

---

## 1. Source Control & Branch Strategy

- **GitHub Repository:** Not yet configured (`git` CLI is not currently installed locally and no `.git` repo exists).
- **Recommended Branch Strategy (once initialized):** `main` (production), `develop` / feature branches with PR checks before merge.

---

## 2. Hosting Architecture (Proposed — Requires Owner Approval)

| Layer | Candidate Hosting | Notes |
|---|---|---|
| **Frontend (`client/`)** | Vercel (Static / SPA) | Suitable for React + Vite build output (`dist/`). |
| **Backend (`server/`)** | Railway / Render / Fly.io / AWS | Express backend should run on a persistent Node.js host rather than assuming Vercel serverless compatibility for webhooks/jobs. |
| **Database, Auth, Storage** | Supabase (Dev, Staging, Prod projects) | Separate Supabase projects recommended for staging vs. production. |
| **Domain & HTTPS** | Pending owner domain registration | HTTPS enforced across frontend, API, and webhook endpoints. |

---

## 3. Planned Environment Variables (Names Only)

### Server (`server/.env`)
- `NODE_ENV`
- `PORT`
- `CLIENT_ORIGIN`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(Server-only — NEVER expose to browser)*
- `DATABASE_URL`
- `LOG_LEVEL`
- *(Phase 5)* `PAYMENT_GATEWAY_KEY_ID`, `PAYMENT_GATEWAY_KEY_SECRET`, `PAYMENT_WEBHOOK_SECRET`
- *(Phase 5)* `SHIPPING_API_KEY`, `SHIPPING_API_SECRET`, `SHIPPING_WEBHOOK_SECRET`

### Client (`.env` — names only)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (also falls back to `VITE_SUPABASE_ANON_KEY`)
- *(Future)* `VITE_API_BASE_URL`

---

## 4. Build, Migration, Rollback & Backup Procedures

- *To be finalized and verified in Phase 1 (dev build/migrations) and Phase 6 (production deployment, automated Supabase backups, point-in-time recovery, and rollback runbook).*
