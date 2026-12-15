# BALSONS ENTERPRISE OPERATING SYSTEM
# MASTER TECHNICAL ARCHITECTURE & SOURCE CODE COMPENDIUM

**Phase:** Phase 9 — Final Handover & Project Closure (`G9`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only (`BHLS` Standard, Option A 10-Workbook Topology)  
**Date:** 2026-12-15  

---

## 1. SYSTEM ARCHITECTURE & REPOSITORY INVENTORY

1. **Runtime Platform:** Google Sheets + Container-Bound Google Apps Script **V8** (`Asia/Kolkata`, `STACKDRIVER` logging) + HTML Service Sidebars/Dialogs + `LockService` concurrency guards + `ScriptApp` scheduled triggers (`01_GATE_ENTRY` daily, `08_REPORTS_MIS` hourly).
2. **Core Foundation ([src/core/](../src/core) — `14` Modules):**
   - `ConfigService.gs` (Environment & `ScriptProperties` isolation — zero hardcoded sheet IDs)
   - `ErrorService.gs` (`ErrorService` + `NotificationService`, correlation IDs, non-silent structured errors)
   - `DatabaseService.gs` (Row verification, re-entrant `LockService` via `activeLockDepth`, header assertions)
   - `IDService.gs` (Atomic lock-protected sequential `BHLS-*` generation, zero `JTRWF` prefixes)
   - `IdentityService.gs` (`Session.getActiveUser()` fail-closed identity check)
   - `AuditService.gs` (Central & portal append-only audit logs with sensitive-field masking)
   - `AuthService.gs` (`AuthService` + `BootstrapService` owner-locked initial Super Admin setup)
   - `AccessService.gs` (Default-deny RBAC, immediate status revocation, `Store != Purchase`, `Payroll` isolation)
   - `ValidationService.gs` (Required, enum, type, date-pair, duplicate, GSTIN, FK, state-machine enforcement)
   - `WorkflowService.gs` (Dual-control `BHLS-APR-*` state machine blocking self-approval)
   - `IntegrationService.gs` (`INT-001`–`013` sync events, retries, dead-letter logging, contractor cache rollup, cross-portal reconciliation)
   - `FileService.gs` (Non-mutating Drive ACL preview only, `AUTO_DRIVE_PERMISSIONS=OFF`)
   - `BackupService.gs` (`BackupService` manifest & `TRSK-009` post-restore ID sync + `ReportService` freshness stamping)
   - `MasterControlFoundation.gs` (`16`-sheet Master Control header schema & controlled launcher resolution)
3. **Shared Branded UI System ([src/ui_shared/](../src/ui_shared) — `4` Files):**
   - `tokens.css` (`#0097B2` Teal, `#E64646` Coral Red, `#17313A` Ink, `#FFFFFF`, `#EAF5F7`, `#D8E2E5`, `#62757B`)
   - `components.css` (Accessible WCAG components & responsive `@media (max-width: 600px)` rules)
   - `ui_client.js` (`BalsonsUI` HTML escaping, client UUID idempotency, double-submit guard)
   - `ui_shell.html` (Unified shell structure with official slogan *"Difficult We Do Easily, Impossible Takes Little Time...!"*)

---

## 2. PORTAL MODULES, DATABASE TABLES & AUTOMATION ENTRYPOINTS (`116` Sheets / `1,739` Columns)

| Portal | Sheets | Cols | Approval Rules | Key Service & Schema Modules (`src/portals/`) | HTML UI Files (`20` Total) |
|---|---|---|---|---|---|
| `00_MASTER_CONTROL` | `16` | `203` | `BHLS-APR-00001` | [MasterControlService.gs](../src/portals/00_master_control/MasterControlService.gs), [Code.gs](../src/portals/00_master_control/Code.gs) | `MasterControlSidebar.html`, `PortalLauncherDialog.html` |
| `01_GATE_ENTRY` | `12` | `191` | `BHLS-APR-00002..03` | [GateEntrySchema.gs](../src/portals/01_gate_entry/GateEntrySchema.gs), [GateEntryService.gs](../src/portals/01_gate_entry/GateEntryService.gs), [Code.gs](../src/portals/01_gate_entry/Code.gs) | `GateEntrySidebar.html`, `MobileGateDialog.html` |
| `02_HR` | `11` | `164` | `BHLS-APR-00004` | [HRSchema.gs](../src/portals/02_hr/HRSchema.gs), [HRService.gs](../src/portals/02_hr/HRService.gs), [Code.gs](../src/portals/02_hr/Code.gs) | `HRSidebar.html`, `HRRequestDialog.html` |
| `03_PAYROLL` | `9` | `149` | `BHLS-APR-00005..06` | [PayrollSchema.gs](../src/portals/03_payroll/PayrollSchema.gs), [PayrollService.gs](../src/portals/03_payroll/PayrollService.gs), [Code.gs](../src/portals/03_payroll/Code.gs) | `PayrollSidebar.html`, `PayrollApprovalDialog.html` |
| `04_STORE` | `13` | `197` | `BHLS-APR-00007` | [StoreSchema.gs](../src/portals/04_store/StoreSchema.gs), [StoreService.gs](../src/portals/04_store/StoreService.gs), [Code.gs](../src/portals/04_store/Code.gs) | `StoreSidebar.html`, `StoreApprovalDialog.html` |
| `05_PURCHASE` | `11` | `176` | `BHLS-APR-00008..10` | [PurchaseSchema.gs](../src/portals/05_purchase/PurchaseSchema.gs), [PurchaseService.gs](../src/portals/05_purchase/PurchaseService.gs), [Code.gs](../src/portals/05_purchase/Code.gs) | `PurchaseSidebar.html`, `PurchaseApprovalDialog.html` |
| `06_OPERATIONS` | `11` | `166` | `BHLS-APR-00011` | [OperationsSchema.gs](../src/portals/06_operations/OperationsSchema.gs), [OperationsService.gs](../src/portals/06_operations/OperationsService.gs), [Code.gs](../src/portals/06_operations/Code.gs) | `OperationsSidebar.html`, `OperationsApprovalDialog.html` |
| `07_SAFETY` | `12` | `189` | `BHLS-APR-00012..13` | [SafetySchema.gs](../src/portals/07_safety/SafetySchema.gs), [SafetyService.gs](../src/portals/07_safety/SafetyService.gs), [Code.gs](../src/portals/07_safety/Code.gs) | `SafetySidebar.html`, `SafetyApprovalDialog.html` |
| `08_REPORTS_MIS` | `13` | `184` | *Read-Only MIS* | [MisSchema.gs](../src/portals/08_reports_mis/MisSchema.gs), [MisService.gs](../src/portals/08_reports_mis/MisService.gs), [Code.gs](../src/portals/08_reports_mis/Code.gs) | `MisSidebar.html`, `MisRefreshDialog.html` |
| `09_DOCUMENT_HUB` | `8` | `120` | `BHLS-APR-00014` | [DocHubSchema.gs](../src/portals/09_document_hub/DocHubSchema.gs), [DocHubService.gs](../src/portals/09_document_hub/DocHubService.gs), [Code.gs](../src/portals/09_document_hub/Code.gs) | `DocHubSidebar.html`, `DocHubApprovalDialog.html` |
| **Total** | **`116`** | **`1,739`** | **`14` Workflows** | **`43` `.gs` source files + `10` manifests** | **`20` HTML UIs (`69` verified RPCs)** |

---

## 3. BUILD, ENVIRONMENT ISOLATION & GIT RELEASE HISTORY

- **QA Build (`--env QA` -> `dist/`):** Includes `QA Setup: Script Properties & Seed` (`setupQaEnvironmentAndSeed`) and QA-only `QA UAT: Seed Sample Test Data` (`seedQaUatSampleData`).
- **PROD Build (`--env PROD` -> `dist_prod/`):** Completely strips QA hooks/seeds; emits clean `Admin: Initialize Production Portal` (`initializeProductionPortal`); reads executive config strictly from gitignored `deploy/prod_config.json` (with [prod_config.example.json](../deploy/prod_config.example.json) skipping `REPLACE_WITH` placeholders fail-closed).
- **Verified Release History (`origin/main`):**
  1. `cdd1705`: BALSONS Enterprise OS baseline, clasp scopes & linker scripts
  2. `8b7d2e6`: Portals `03`–`09`, 1-click QA setup, Phase 5 integration & Phase 6 QA
  3. `130cd5a`: Gate `G5`/`G6` lock, Phase 7 operational readiness, triggers & live UAT kit
  4. `2cdf50e`: Live `UAT-DEF-001` `HtmlService` partials wrapper fix & retest evidence
  5. `917728a`: Gate `G7` lock, Phase 8 isolated `--env PROD` pipeline & cutover runbooks
  6. *Phase 9 Handover Commit*: Gate `G8` lock, `10` live `PROD` Sheet/Script ID records & `Phase_9/` final closure documentation.
