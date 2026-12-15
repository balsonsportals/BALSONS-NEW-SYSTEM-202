# BALSONS ENTERPRISE OPERATING SYSTEM
# PRODUCTION CUTOVER RUNBOOK & CONFIGURATION SPECIFICATION

**Phase:** Phase 8 — Controlled Production Deployment (`G8`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-15  

---

## 1. GOLDEN PRODUCTION CUTOVER RULES
1. **Clean-Slate Rule (`Doc04` §3.1):** Never copy QA spreadsheets (`00_*_QA`..`09_*_QA`) into Production. Always mint fresh `PROD` spreadsheets via isolated `dist_prod/` bundles.
2. **Zero QA Hooks Rule (`BHLS-QA-001` §19):** Production deployments MUST be built strictly with `node scripts/build-clasp-bundles.js --env PROD`, which strips QA Setup & UAT sample seed menus completely.
3. **Account Ownership Rule (`OMD-020`):** Run `clasp` commands strictly logged into the official BALSONS Production Google account (never a developer's personal Gmail).

---

## 2. STEP-BY-STEP PRODUCTION DEPLOYMENT PROCEDURE

### Step 1 — Finalize Executive Configuration (`deploy/prod_config.json`)
1. Copy committed template [prod_config.example.json](../deploy/prod_config.example.json) to `deploy/prod_config.json` (protected by `.gitignore`).
2. Populate all `REPLACE_WITH_*` entries using executive-signed values for:
   - `systemConfig`: `PURCHASE_THREE_QUOTE_THRESHOLD`, `PURCHASE_TIER2_THRESHOLD` (`OMD-010`), effective date.
   - `lookups`: approved `EQUIPMENT_CATEGORY`, `CAPACITY_UNIT`, `UNIT_OF_MEASURE` enums (`OMD-008`).
   - `payrollConfig`: `PF_RATE`, `ESIC_RATE`, `PT_AMOUNT`, `TDS_RATE`, `OVERTIME_MULTIPLIER`, `MONTHLY_WORKING_HOURS_PER_DAY`, `ROUNDING_RULE`, and actual `LEGAL_APPROVED_BY` reference (`OMD-006`).
   - `safetyConfig`: `PTW_DEFAULT_VALIDITY_HOURS`, `TRAINING_EXPIRY_ALERT_DAYS`, real `APPROVED_BY`.
3. Note: Any entry left with `REPLACE_WITH` or `QA_SANDBOX` is automatically skipped during initialization so fail-closed server guards remain active until completed.

### Step 2 — Verify Pre-Release Automated Build & Account Ownership
```powershell
cd "d:\BALSONS NEW SYSTEM 2027"
clasp show-authorized-user
node scripts\build-clasp-bundles.js --env PROD
node tests\phase8\run_phase8_tests.js
```
Confirm `clasp show-authorized-user` displays the approved **BALSONS Production Google Account** and `PHASE8_TOTAL=3 | PASSED=3 | FAILED=0`.

### Step 3 — Create Clean Production Workbooks & Push Isolated `dist_prod/` Code
Only after written **`G8`** release approval:
```powershell
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action CreateAndPush -EnvLabel PROD -ConfirmProdRelease
```
What this guarded command performs automatically:
1. Refuses execution without `-ConfirmProdRelease`.
2. Builds zero-QA-hook `dist_prod/00`–`09` bundles and executes `tests/phase8/run_phase8_tests.js`.
3. Creates `10` fresh Sheets (`00_MASTER_CONTROL_PROD`..`09_DOCUMENT_HUB_PROD`) inside the BALSONS Production Drive (skipping any portal that already holds a `.clasp.json` in `dist_prod/`).
4. Automatically executes a second build + push pass so all `10` new Production Sheet IDs (`MASTER_CONTROL_ID`, `WB_01_GATE_ENTRY_ID`..`WB_09_DOCUMENT_HUB_ID`) and `ENV_NAME='PROD'` populate across `dist_prod/*/SetupWorkbookTabs.gs`.

### Step 4 — Initialize Workbooks Inside Google Sheets (`00` First, Then `01`–`09`)
1. Open **`00_MASTER_CONTROL_PROD`** -> accept one-time Apps Script OAuth authorization as the Production Owner -> click **`BALSONS Master Control -> Admin: Initialize Production Portal`** (`initializeProductionPortal()`).
   - Creates `16` canonical tabs + `#0097B2` headers, writes `11` `ScriptProperties` (`ENV_NAME=PROD`), seeds baseline `USERS`/`GROUPS`/`ROLES`/`APPROVAL_MATRIX`/`SYSTEM_CONFIG`/`LOOKUP_MASTER`/`INTEGRATION_REGISTER`/`PORTAL_ACCESS_MATRIX` (`PORTAL_STATUS='ACTIVE'`), and bootstraps the Owner Super Admin (`BHLS-USR-00001`).
2. Open **`01_GATE_ENTRY_PROD`** through **`09_DOCUMENT_HUB_PROD`** in order -> accept Apps Script OAuth -> click **`BALSONS <Portal> -> Admin: Initialize Production Portal`**.
   - Creates remaining `100` canonical tabs (`116` total), writes `ScriptProperties`, seeds child `ID_CONFIG` prefixes + `APPROVAL_MATRIX` rules inside `00_MASTER_CONTROL_PROD`, and loads executive-signed `PAYROLL_CONFIG`, `SAFETY_CONFIG`, `REPORT_CONFIG`, `SOURCE_REGISTER`, and `DOCUMENT_CATEGORIES`.

### Step 5 — Organize Drive Folder ACLs, Register Users & Install Triggers
1. Create Drive hierarchy `BALSONS_PROD/` (`00_MASTER_CONTROL`..`09_DOCUMENT_HUB`, `99_BACKUP_ARCHIVE/`), move the `10` Production Sheets into their corresponding folders, and set least-privilege manual Google Drive folder sharing (`AUTO_DRIVE_PERMISSIONS` MUST remain **`OFF`**).
2. In **`00_MASTER_CONTROL_PROD -> Master Control Sidebar -> Users`**, register each live BALSONS employee's official Google account email and assign a single `GROUP_MEMBERS` entry (`BHLS-GRP-002`..`011`). Share individual Portal Sheets manually only with authorised groups (`03_PAYROLL_PROD` strictly restricted to `GRP_PAYROLL`).
3. In **`08_REPORTS_MIS_PROD`**, open **`Refresh Cross-Portal Snapshots`** -> click **`INSTALL HOURLY TRIGGER`** (`misJob_runHourlySyncAndReconcile`), then run **`RUN SNAPSHOT EXTRACTION`** + **`RUN RECONCILIATION`** + **`CHECK AUTOMATION STATUS`**.
4. In **`01_GATE_ENTRY_PROD`**, run `geApi_installDailyRgpTrigger` from Apps Script UI (`geJob_runDailyOverdueRgpCheck`, `08:00` IST).

### Step 6 — Cutover Sign-Off Check & Baseline Backup
1. In **`00_MASTER_CONTROL_PROD`**, open Master Control Sidebar and click **`PROD READINESS CHECK`** -> verify output shows:
   `Env: PROD | Ready for G8: YES | Blockers: NONE`.
2. Export/copy initial Day-0 baseline copies of all `10` Production workbooks into `BALSONS_PROD/99_BACKUP_ARCHIVE/DAY0_BASELINE/` and record snapshot File IDs via `createBackupManifest()`.
