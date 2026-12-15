# BALSONS ENTERPRISE OPERATING SYSTEM
# UI, BROWSER, DEVICE COMPATIBILITY & REGRESSION REPORT

**Phase:** Phase 6 — Enterprise-Wide Quality Assurance  
**Verification Scope:** [tokens.css](../src/ui_shared/tokens.css), [components.css](../src/ui_shared/components.css), [ui_client.js](../src/ui_shared/ui_client.js), [ui_shell.html](../src/ui_shared/ui_shell.html), and all `20` portal `.html` files (`00`–`09`)  
**Policy Reference:** `OMD-023 Option A` (Automated HTML/CSS/RPC contract suite + manual human live Google Sheets UAT checklist across Desktop Chrome/Edge and Android Sheets App)  
**Date:** 2026-12-15  

---

## 1. AUTOMATED UI, RESPONSIVE & XSS VERIFICATION (`P6-QA-UI-01`)

| Audit Dimension | Requirement (`Doc03` / `Doc04`) | Observed Evidence | Status |
|---|---|---|---|
| **Brand Palette & Tokens** | Primary Teal `#0097B2`, Alert Red `#E64646`, Dark Ink `#17313A`, Soft Teal `#EAF5F7` | Verified across `tokens.css` + all `20` HTML bundles via `PH3-STAT-02` & `P6-QA-UI-01` | **PASS** |
| **Brand Slogan & Anti-Crane Rule** | Official slogan present; zero `"Crane Supplier"` / `"Crane Rental"` terms | Verified across `ui_shell.html` + all `20` portal sidebars & dialogs | **PASS** |
| **Responsive & Mobile Touch Targets** | Desktop/tablet fluidity + Android readability (`>= 44px` touch target, `< 600px` stacking) | `components.css` defines `--bhls-touch-min` and `@media (max-width: 600px)` full-width buttons / single-col grid; `ui_shell.html` carries `viewport` meta tag | **PASS** |
| **Non-Default Form Rule** | Zero pre-selected default dropdown values on critical selections | Checked all `<select>` inputs across `20` `.html` files — all start on blank placeholder options | **PASS** |
| **XSS & Double-Submit Guard** | Client escaping + server re-validation + `IDEMPOTENCY_KEY` UUID + disabled button state while waiting | `BalsonsUI.escapeHtml` & `BalsonsUI.submitAction` verified in `ui_client.js` & `PH3-UNIT-07` | **PASS** |
| **HTML-to-Apps Script RPC Parity** | Every UI `serverFn` / `google.script.run` matches a defined wrapper in `Code.gs` | **`64` UI RPC bindings verified across `20` HTML files (`0` missing functions)** | **PASS** |

---

## 2. LIVE BROWSER & DEVICE COMPATIBILITY MATRIX (QUEUED FOR PHASE 7 UAT)

*Per `OMD-023 Option A`, automated Playwright execution is decoupled from Google's authenticated Sheets web shell; live browser/device rendering must be confirmed during Phase 7 UAT sign-off:*

| Platform / Browser Target | Target Workbooks / Surfaces | Verification Mode | Current State |
|---|---|---|---|
| Google Chrome (Desktop Windows/macOS) | All `10` Sheets + Sidebars & Modals (`00`–`09`) | Live Human QA Walkthrough (`balsonsportals@gmail.com`) | *Pending Phase 7 UAT* |
| Microsoft Edge (Desktop Windows) | Master Control, Payroll, Purchase & MIS dashboards | Live Human QA Walkthrough | *Pending Phase 7 UAT* |
| Android Mobile / Google Sheets App & Mobile Browser | Gate Entry Quick Panel (`01_GATE_ENTRY`) & Operations Daily Progress | Live Field Gate Device Check (`OMD-021 Option A`) | *Pending Phase 7 UAT* |
