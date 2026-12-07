# BUGS_AND_ISSUES.md — Issues, Conflicts & Environment Gaps

> Never silently remove unresolved issues.

---

| ID | Description | Severity | Reproduction / Source | Root Cause / Context | Resolution / Mitigation | Status |
|---|---|---|---|---|---|---|
| `ISS-001` | **Brand Name Conflict (`Zovi` vs. `Zovii`)** | High | Compare `ref/PROJECT_OVERVIEW.md` ("Zovi") with `ref/Zovii Happy Shopping Logo.png` ("Zovii") and root folder (`ZOVII`). | Logo asset uses double `i` ("Zovii") while requirements docs use single `i` ("Zovi"). | Flagged in First Assignment Completion Report for owner decision (`DEC-001`). | OPEN |
| `ISS-002` | **Visual Conflict: Logo vs. Warm Editorial Minimalism** | High | Inspect `ref/Zovii Happy Shopping Logo.png` vs. `ref/DESIGN.md` Sec 1.3 & 3.5. | Logo is a glossy 3D vibrant purple/magenta/coral/orange graphic; `DESIGN.md` specifies muted ivory/sage/blush/charcoal flat minimalism and warns against glossy gradients. | Flagged for owner decision (`DEC-002`). | OPEN |
| `ISS-003` | **Missing Reference Screenshot** | Medium | `ref/DESIGN.md` analyzes an uploaded "Maison Claire+" 735 px composite screenshot, which is absent from `ref/`. | Only the markdown analysis (`ref/DESIGN.md`) was placed in `ref/`. | Use `ref/DESIGN.md` specs and request screenshot if exact visual reference is needed. | OPEN |
| `ISS-004` | **Git Not Installed / No `.git` Repo** | Medium | Running `git status` fails (`git` command not found); no `.git` folder in root. | Local Windows environment lacks Git CLI on PATH. | Flagged in Discovery Report; recommend installing Git & initializing repository before Phase 1 coding. | OPEN |
| `ISS-005` | **Supabase CLI Not Installed Globally** | Low | `Get-Command supabase` returns not found. | Local environment does not have global `supabase` CLI. | Can use `npx supabase` or remote Supabase project + SQL migration files executed via Supabase SQL/API. | OPEN |
