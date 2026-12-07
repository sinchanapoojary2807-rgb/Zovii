# DEVELOPMENT_RULES.md — Engineering, Security & Collaboration Standards

> Mandatory for all AI agents and human contributors working on Zovi.

---

## 1. Workflow & Memory Rules

1. **Read `.ai/` First:** Always inspect `CURRENT_STATE.md`, `TASKS.md`, `ARCHITECTURE.md`, and `DECISIONS.md` before modifying code.
2. **Inspect Before Editing:** Read existing source files, schemas, and shared helpers before creating new modules.
3. **One Phase at a Time:** Complete and verify all phase exit criteria before moving to the next phase.
4. **Update `.ai/` Immediately:** Update `CURRENT_STATE.md`, `PROGRESS.md`, `TASKS.md`, `DEVELOPMENT_LOG.md`, and any affected schema/file/decision/test/bug logs at the end of every task.
5. **Never Invent Facts or Completed Work:** Only report verified file paths, observed behavior, and actual test outputs executed after the final edit.

---

## 2. Architecture & Code Quality Rules

6. **Separate Business Logic from Presentation:** Keep UI components presentational; centralize business rules in Express services.
7. **Do Not Duplicate Logic:** Avoid duplicating business logic across React, Express, and Supabase Edge/SQL layers; reuse shared schemas and helpers.
8. **Design Tokens Only:** Use centralized design tokens (`tokens.css` / theme variables) aligned with Warm Editorial Minimalism; never scatter raw hex values.
9. **Typed & Validated Contracts:** Validate all request params, queries, and bodies at the API boundary with Zod (or shared schemas).
10. **Complete UI States:** Every data-driven screen/component must handle **loading, empty, success, and error** states.
11. **Accessibility First:** Target WCAG 2.2 AA — semantic HTML, keyboard navigation, visible `:focus-visible`, 4.5:1 contrast, `prefers-reduced-motion`, 44×44 px touch targets, descriptive labels/alt text.

---

## 3. Security, Data Integrity & Business Rules

12. **Protect Secrets:** Never commit `.env` files or expose `SUPABASE_SERVICE_ROLE_KEY`, payment secrets, or DB credentials to the client.
13. **Server-Side & DB Authorization:** Enforce RBAC on Express endpoints and RLS in PostgreSQL; never rely on UI hiding alone.
14. **Never Trust Client Totals:** Always recompute product prices, discounts, shipping, taxes, and order totals on the server.
15. **Transactional Consistency:** Wrap stock reservation/decrement, order creation, and payment state transitions in atomic transactions to prevent overselling.
16. **Idempotent Webhooks & Payments:** Verify webhook signatures and deduplicate events by provider event ID; never store raw card details.
17. **Use Database Migrations:** Every schema change must be an ordered SQL migration in `supabase/migrations/`.
18. **Never Invent Business/Legal Rules:** Never fabricate GST rates, HSN codes, legal entity info, shipping rates, return policies, or unapproved payment providers. Keep configurable and inactive until owner-approved.
19. **No Fake Features:** Never disguise mock/hardcoded data as a live backend feature. Document unconfigured integrations honestly.
