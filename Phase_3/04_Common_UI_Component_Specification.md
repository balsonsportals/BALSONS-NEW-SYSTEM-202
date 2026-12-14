# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 3 — COMMON UI COMPONENT SPECIFICATION (`BHLS-VDBSS-001`)

**Phase:** Phase 3 — Enterprise Governance & Security Foundation  
**Target Gate:** G3 — Shared Foundation Approval  
**Status:** APPROVED (Gate `G3` Approved on 2026-12-14)  
**Governing References:** `BHLS-VDBSS-001` (`Doc03` §§2–17), `BAL-MPB-001 v2.0` (§12), `BHLS-MER-001` (§5 Phase 3 Deliverable #7), `Master Prompt` (§10)  
**Source Implementation Directory:** `d:\BALSONS NEW SYSTEM 2027\src\ui_shared\`  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. DESIGN SYSTEM TOKENS (`src/ui_shared/tokens.css`)

Implements exact `BHLS-VDBSS-001` §3–§4 values with **Premium Light** default (`OMD-026`):
- **Primary Brand Colour:** `--bhls-teal: #0097B2` (dominant brand accent, primary action buttons, active nav underline/pill)
- **Secondary Brand Accent:** `--bhls-red: #E64646` (critical alerts, error borders, destructive `DELETE / REVOKE` actions only)
- **Supporting Palette:** `--bhls-ink: #17313A`, `--bhls-bg: #FFFFFF`, `--bhls-soft-teal: #EAF5F7`, `--bhls-border: #D8E2E5`, `--bhls-muted: #62757B`
- **Typography:** `'Aptos Display', 'Aptos', Arial, sans-serif` (with `Arial` device-safe sans-serif fallback until font licensing `OMD-025` is confirmed); Medium labels (`500`), Semibold table headers (`600`), Bold metric values (`700`).

---

## 2. ALL 12 REUSABLE UI COMPONENTS (`Doc03` §7)

Implemented in `src/ui_shared/components.css`, `src/ui_shared/ui_shell.html`, and `src/ui_shared/ui_client.js`:

| # | Component | Visual & Functional Standard |
|---|---|---|
| 1 | **Header** | Displays `BALSONS HEAVY LIFT & SHIFT` (typographic placeholder until master logo `OMD-025` supplied), active Portal Name, Verified User (`Name • Role`), and Connectivity Badge (`ONLINE`/`OFFLINE`). |
| 2 | **Primary Button** | Label e.g. `SAVE RECORD` / `SUBMIT ENTRY`; `--bhls-teal` (`#0097B2`) fill, `#FFFFFF` text, `min-height: 44px` touch target, disabled + spinner while RPC in flight. |
| 3 | **Secondary Button** | Label `CANCEL / BACK`; `#FFFFFF` surface, `1px solid #D8E2E5` border, `#17313A` text (`never competes with Primary`). |
| 4 | **Destructive Button** | Label `DELETE / REVOKE`; `--bhls-red` (`#E64646`) fill/outline, mandatory confirmation modal before execution. |
| 5 | **Text Input** | Visible `<label>` with explicit `*` required indicator, `#D8E2E5` border, focus ring `#0097B2`, inline field error message (`#E64646`), **zero silent defaults for essential business values (`Doc03` L302)**. |
| 6 | **Dropdown (`<select>`)** | First option `"-- Select --"` (never silently pre-selecting first operational enum), controlled values from `LOOKUP_MASTER` / schema enums. |
| 7 | **Table** | Semibold `#17313A` header on `#EAF5F7` tint, monospace/tabular record IDs, consistent `YYYY-MM-DD HH:mm` dates, search/filter bar, pagination, distinct **Empty**, **Loading**, and **Error** states. |
| 8 | **Status Label / Pill** | Pairs explicit text + icon/symbol + colour (`never colour alone`, `Doc03` L87), e.g., `[✓] APPROVED`, `[!] PENDING`, `[✕] REJECTED`. |
| 9 | **Alert Banner** | Clear severity (`INFO` / `WARNING` / `ERROR` / `STALE_DATA`), user-safe message, corrective guidance, and `CORRELATION_ID` support reference. |
| 10 | **Dashboard Card** | Label, verified numeric value (or `—` when unpopulated — **never invented figures**), unit, reporting period, and last successful refresh timestamp. |
| 11 | **Sidebar Navigation Shell** | 5-tab top/rail navigation (`Dashboard`, `Registers`, `Transactions`, `Reports`, `Settings`) permission-filtered per user role (`Doc03` §5). |
| 12 | **Dialog / Modal Shell** | Clear title, grouped logical fieldsets, sticky footer with `CANCEL / BACK` + Primary action, keyboard `Esc` / focus support. |

---

## 3. CLIENT-SERVER RPC BRIDGE & RESPONSIVE RULES

1. **Idempotent Client RPC Bridge (`ui_client.js`):**
   - `BalsonsUI.submitAction(serverFn, payload, formState)` generates a fresh UUID `idempotencyKey` per user submission, locks submit buttons to prevent double-clicks, validates required fields locally for immediate UX feedback (non-authoritative), invokes `google.script.run.withSuccessHandler(...).withFailureHandler(...)`, preserves form inputs on server error, and displays `{ code, userMessage, correlationId }`.
2. **Responsive Breakpoints (`Doc03` §11):**
   - Sidebar (`300px`–`420px`) & Dialogs (`<= 760px` desktop / `100%` single-column below `600px`): single-column stacked inputs on narrow screens, `>= 44px` tap targets, zero essential hover-only tooltips or menus, zero horizontal overflow.
3. **Brand Asset Safeguard (`Doc03` §13 & §17):**
   - No AI-generated artwork, no crane-supplier identity imagery, and no SVG substitutions where BALSONS photography is specified (`OMD-025`).
