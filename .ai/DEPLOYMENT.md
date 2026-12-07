# DEPLOYMENT.md — Environments, Hosting, Razorpay, Auth & Operations

> **Last Updated:** 2026-12-07
> **Canonical Production Website URL:** `https://zovii.vercel.app` (via `VITE_APP_URL`)
> **Security Rule:** NEVER store actual secret values in this file or in source control. List variable names and procedures only.

---

## 1. Source Control & Deployment Platform

- **GitHub Repository:** `https://github.com/sinchanapoojary2807-rgb/Zovii.git` (`main` branch; `.gitignore` excludes `.env`, `node_modules/`, `dist/`).
- **Frontend Hosting:** **Vercel** (`vercel.json` SPA rewrite `/(.*) -> /index.html`).
- **Trusted Backend & Database:** **Supabase Cloud** (PostgreSQL + Auth + Storage `zovi-assets` + Deno **Supabase Edge Functions** `supabase/functions/*`).
- *Note:* Do NOT run a second Node/Express payment backend alongside Supabase Edge Functions.

---

## 2. Frontend Environment Variables (Vercel Project Settings)

Set in **Vercel Dashboard → Project Settings → Environment Variables** (`Production` and `Preview`):

| Variable | Value Format / Purpose | Public? |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Public |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key | Public |
| `VITE_APP_URL` | `https://zovii.vercel.app` (no trailing path duplication) | Public |
| `VITE_RAZORPAY_KEY_ID` | Optional public Razorpay Key ID (`rzp_test_...` or `rzp_live_...`) for Admin diagnostics display | Public |

> Never add `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, or `RESEND_API_KEY` to any `VITE_*` variable.

---

## 3. Trusted Backend Secrets (Supabase Edge Functions)

Set securely using Supabase CLI (replace placeholders directly in your terminal; never paste secrets in chat):

```bash
supabase secrets set \
  RAZORPAY_KEY_ID="rzp_test_..." \
  RAZORPAY_KEY_SECRET="..." \
  RAZORPAY_WEBHOOK_SECRET="..." \
  RAZORPAY_MODE="test" \
  APP_BASE_URL="https://zovii.vercel.app" \
  ALLOWED_ORIGINS="https://zovii.vercel.app,http://localhost:5173" \
  RESEND_API_KEY="re_..." \
  EMAIL_FROM="ZOVII <orders@yourdomain.com>"
```

*(Note: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by the Supabase Edge Runtime.)*

---

## 4. CORS & Edge Function Deployment

- Browser-invoked Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `create-razorpay-refund`, `reconcile-razorpay-payments`, `send-transactional-email`) enforce JWT validation (`verify_jwt = true`) and restrict `Access-Control-Allow-Origin` strictly to `ALLOWED_ORIGINS`.
- `razorpay-webhook` has `verify_jwt = false` configured in `supabase/config.toml` so Razorpay servers can POST events over HTTPS without a user session; cryptographic `X-Razorpay-Signature` HMAC-SHA256 verification runs inside the function against raw bytes (`req.text()`).

Deploy all functions:

```bash
supabase functions deploy create-razorpay-order
supabase functions deploy verify-razorpay-payment
supabase functions deploy razorpay-webhook --no-verify-jwt
supabase functions deploy create-razorpay-refund
supabase functions deploy reconcile-razorpay-payments
supabase functions deploy send-transactional-email
```

---

## 5. Supabase Auth URL & Email Templates (Manual Dashboard Setup)

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://zovii.vercel.app`
- **Additional Redirect URLs:**
  - `https://zovii.vercel.app/**`
  - `https://zovii.vercel.app/login`
  - `https://zovii.vercel.app/reset-password`
  - `http://localhost:5173/**` *(for local development only)*

In **Supabase Dashboard → Authentication → Email Templates & SMTP**:
- Configure Custom SMTP with your transactional sender domain, sender name (`ZOVII`), and sender email (`no-reply@...`).
- Ensure **Confirm signup** uses `{{ .ConfirmationURL }}` (receives `emailRedirectTo = https://zovii.vercel.app/login`) and **Reset password** links back to `https://zovii.vercel.app/reset-password`.

---

## 6. Razorpay Test vs. Live Configuration

### Test Mode (Verify Before Switching to Live)
1. In **Razorpay Dashboard (Test Mode) → Settings → API Keys**, generate Test Key ID + Key Secret.
2. In **Webhooks**, create endpoint:
   - **URL:** `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
   - **Secret:** Strong random secret matching `RAZORPAY_WEBHOOK_SECRET`
   - **Active Events:** `payment.authorized`, `payment.captured`, `payment.failed`, `refund.created`, `refund.processed`, `refund.failed`
3. Run end-to-end checkout, failure, retry, duplicate webhook, reconciliation, and partial/full refund tests.

### Live Mode (Requires Business & GST Approval)
1. Confirm KYC activation, GSTIN/entity approval, and invoice policy in Admin → GST & Invoices.
2. Swap `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and set `RAZORPAY_MODE="live"` via `supabase secrets set` (keep Test and Live secrets strictly separate).
3. Update `VITE_RAZORPAY_KEY_ID` in Vercel and trigger a Production redeploy.

---

## 7. Post-Deploy Smoke Tests & Rollback

### Smoke Tests (`https://zovii.vercel.app`)
1. Customer signup verification email redirects to `https://zovii.vercel.app/login`.
2. Password reset redirects to `https://zovii.vercel.app/reset-password`.
3. Online Razorpay checkout creates order in paise, rejects tampered signatures, marks order `confirmed` + `paid` on verified capture, clears cart, and decrements stock once.
4. `razorpay-webhook` logs `HMAC Valid` and deduplicates repeated deliveries in `/admin/payments`.
5. Admin refunds update `payment_refunds` and `credit_notes`; issued `invoices` remain immutable.

### Rollback Procedure
- Disable Online Payments immediately in **Admin → Settings → Allow Cash on Delivery / Enable Online Payments** if gateway issues occur, or revert `RAZORPAY_MODE="test"`.
- Revert Vercel deployment to previous stable build in Vercel Deployments dashboard.
- Forward-fix any database issues using a new additive SQL migration (never run destructive `DROP TABLE CASCADE`).
