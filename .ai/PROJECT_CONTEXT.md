# PROJECT_CONTEXT.md — Zovi / Zovii E-Commerce Marketplace

> **Last Updated:** 2026-12-03
> **Status:** Initial Discovery Complete — Awaiting Owner Decisions & Phase 1 Approval

---

## 1. Project Identity

| Attribute | Value | Confidence |
|---|---|---|
| **Brand Name** | **Zovi** (documents) / **Zovii** (logo & workspace folder `ZOVII`) | **CONFLICT / OPEN DECISION** |
| **Tagline** | "Shop Happy, Live Happy." | **CONFIRMED** |
| **Business Type** | B2C Multi-Brand E-Commerce Marketplace | **CONFIRMED** (operating model TBD) |
| **Initial Market** | India | **CONFIRMED** |
| **Initial Currency** | INR (`₹`) | **ASSUMPTION** (India-first market) |
| **Initial Language** | English | **CONFIRMED** |
| **Future Languages** | Hindi, Kannada | **FUTURE** |
| **Future Markets** | International expansion | **FUTURE** |
| **Design Direction** | Warm Editorial Minimalism | **CONFIRMED** (conflicts with glossy 3D logo; see `DECISIONS.md`) |
| **Preferred Stack** | React + Vite, Node.js + Express, Supabase | **PROPOSED / CONFIRMED PREFERENCE** |

---

## 2. Business Concept & Target Audience

- **Concept:** An India-first, multi-brand, multi-category B2C e-commerce destination for everyday shopping, combining broad product discovery and utility with a warm, polished editorial shopping experience.
- **Target Customers (CONFIRMED):**
  - Students and young adults
  - Working professionals
  - Families
  - Men, women, and children
  - General online shoppers

---

## 3. Confirmed Product Categories

From `ref/PROJECT_OVERVIEW.md` (Section 5.2):

| Main Category | Subcategories | Status |
|---|---|---|
| **Fashion** | Women's wear, men's wear, kids' wear | **CONFIRMED** |
| **Electronics** | Mobiles, headphones, accessories | **CONFIRMED** |
| **Beauty** | Skincare, makeup, personal care | **CONFIRMED** |
| **Home & Living** | Home décor, kitchen, furniture | **CONFIRMED** |
| **Accessories** | Bags, watches, jewellery | **CONFIRMED** |
| **Footwear** | Shoes, sandals, slippers | **CONFIRMED** |
| **Lifestyle** | Fitness, stationery, travel products | **CONFIRMED** |

*Note:* Category-specific attributes (size/fabric for Fashion, specs/warranty for Electronics, ingredients/volume/expiry for Beauty, etc.) are **PROPOSED** in `ref/PROJECT_OVERVIEW.md` Section 5.3.

---

## 4. Confirmed Functional Scope

### Customer-Facing Storefront
- Customer registration, login, password recovery, account management, saved delivery addresses.
- Animated homepage with hero campaign, promotional banners, category discovery, best sellers, new arrivals, personalized recommendations, recently viewed products, trust/service strip, footer, and optional newsletter.
- Smart product search, category/subcategory pages, filters, sorting.
- Product detail page with image gallery, variant selection (size/color/etc.), stock availability, specifications, verified-purchase reviews/ratings, related products.
- Persistent wishlist and shopping cart (with server-validated totals, discounts, shipping, and tax).
- Secure checkout with PIN-code serviceability, standard/express delivery options, coupon application, online payment (UPI, debit/credit cards, net banking, digital wallets) and Cash on Delivery (COD).
- Order confirmation, order history, shipment tracking, cancellations, returns, replacements, refunds, and invoice downloads.
- Flash sales and limited-time offers.
- Customer support access.

### Admin & Internal Operations Panel
- Live database-driven Dashboard & sales analytics.
- Product, brand, category, subcategory, variant, SKU, and SEO management.
- Inventory & stock management (SKU/variant stock, adjustments, low-stock alerts, stock movements).
- Order, cancellation, return, replacement, and refund management.
- Customer records & support context.
- Payment transaction tracking, reconciliation, and refunds.
- Promotions, coupons, flash sales, limited-time offers.
- Shipping configuration, PIN-code serviceability, shipment tracking.
- Review moderation, homepage banners, promotional content.
- Reports & GST-compliant invoices / credit notes (subject to legal/tax confirmation).
- Staff management with RBAC roles: **Manager**, **Product Manager**, **Order Manager**, **Support** (+ Super Admin / Owner).
- Seller management (ONLY if third-party or hybrid marketplace model is confirmed).

---

## 5. Visual Design Direction & Reference Notes

- **Direction:** Warm Editorial Minimalism (`ref/DESIGN.md`).
  - **Estimated/Proposed Palette:** Warm canvas (`#F4F0EA`), cream surface (`#FBF9F5`), muted surface (`#EAE4DC`), deep charcoal text (`#24231F`), muted text (`#77736D`), border (`#DED8D0`), muted sage (`#899382`), dark sage (`#596553` for footer), dusty blush (`#D9BDB4`), taupe (`#B9A99A`). Semantic colors (`#466B52`, `#9A6B2F`, `#A4473D`, `#526B7A`, `#345D85`).
  - **Proposed Typography:** Editorial display serif (e.g., `Cormorant Garamond`, `DM Serif Display`, or `Playfair Display`) paired with clean UI sans-serif (e.g., `DM Sans`, `Inter`, or `Manrope`).
  - **Important Rule:** Treat all hex colors, type sizes, spacing, and breakpoints in `ref/DESIGN.md` as **ESTIMATED / PROPOSED** starting tokens until explicitly approved.
  - **Important Rule:** "Maison Claire+" in `ref/DESIGN.md` is sample reference content only and must NOT be used as the store brand.

---

## 6. Approved Assumptions vs. Open Decisions

### Working Assumptions (Awaiting Explicit Owner Confirmation)
- **A1:** "Ract+Vite" in questionnaire refers to **React + Vite**.
- **A2:** Initial currency is **INR (`₹`)**.
- **A3:** Warm Editorial Minimalism is adapted for a scalable multi-category marketplace (not a fashion-only boutique).
- **A4:** Initial development uses placeholder/seed catalogue data clearly marked as non-production until real catalogue is supplied.

### Critical Open Decisions (See `DECISIONS.md` for Full Register)
1. **Brand Spelling (`Zovi` vs. `Zovii`)** — Conflict between documents and logo image.
2. **Logo vs. UI Aesthetic** — 3D glossy gradient logo (`ref/Zovii Happy Shopping Logo.png`) vs. flat Warm Editorial Minimalism (`ref/DESIGN.md`).
3. **Marketplace Operating Model** — Third-party sellers (Model A), Zovi-owned retail (Model B), or Hybrid (Model C).
4. **Legal Entity, GSTIN, HSN & Tax Rules** — Requires Indian GST professional consultation; Section 52 TCS depends on operating model.
5. **Payment Gateway Provider & COD Rules** — Provider selection (e.g., Razorpay/Cashfree/PayU) and COD limits/fees.
6. **Courier/Shipping Aggregator & Rate Rules** — Provider selection, free-shipping threshold, PIN-code coverage.
7. **Return, Replacement & Refund Policies** — Return window, non-returnable categories, reverse pickup fees.
8. **Staff Permission Matrix** — Exact RBAC matrix for Super Admin, Manager, Product Manager, Order Manager, Support.
9. **Hosting, Domain & Communication Providers** — Frontend (Vercel?), Express backend host, Supabase environment, transactional email/SMS.
10. **Source Control (`git`)** — `git` is currently not installed on the local machine and no `.git` repository exists.

---

## 7. Reference File Inventory

| File | Size | Purpose & Findings |
|---|---|---|
| `ref/DESIGN.md` | 47,663 bytes (1,136 lines) | Design system blueprint derived from a "Maison Claire+" Warm Editorial Minimalism screenshot. All tokens are `[ESTIMATE]` or `[PROPOSED]`. |
| `ref/PROJECT_OVERVIEW.md` | 41,608 bytes (890 lines) | Business concept, confirmed Step 3 questionnaire requirements, open decisions, risks, and GST/operational guidance. |
| `ref/Zovii Happy Shopping Logo.png` | 1,569,770 bytes | High-resolution logo asset showing a 3D purple/pink/orange shopping bag with a white 'Z', wordmark "Zovii" (two i's, cart in 'o', heart on second 'i'), and tagline "Shop Happy, Live Happy." |
| *(Missing)* | — | The "Maison Claire+" UI screenshot analyzed in `ref/DESIGN.md` is not present in `ref/`. |
