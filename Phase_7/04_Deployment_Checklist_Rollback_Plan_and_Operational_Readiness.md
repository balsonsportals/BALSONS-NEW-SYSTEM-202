# BALSONS ENTERPRISE OPERATING SYSTEM
# PRODUCTION DEPLOYMENT CHECKLIST, ROLLBACK PLAN & OPERATIONAL READINESS

**Phase:** Phase 7 — User Acceptance & Operational Readiness (`G7`)  
**Target Gate:** **`G7`** Readiness Baseline *(Production Deployment Executed Only After `G7` & Explicit Written `G8` Authorization)*  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-15  

---

## 1. MANDATORY PRODUCTION-DISABLED GUARDRAIL (`Master Prompt` L713)

- **Current Environment Status:** **`ENV_NAME = QA`** (Production environment **is intentionally disabled/unprovisioned** until BALSONS executes live QA UAT, closes any UAT defects, confirms executive production thresholds, and grants explicit written **`G7` & `G8`** release approval).
- **Automated Technical Enforcement:** `mcApi_getOperationalReadinessSnapshot()` returns `productionReadyForG8: false` whenever `ENV_NAME !== 'PROD'`, any `ScriptProperty` workbook ID is missing, `BOOTSTRAPPED !== 'TRUE'`, `AUTO_DRIVE_PERMISSIONS !== 'OFF'`, or `QA_SANDBOX_ONLY` markers exist in `SYSTEM_CONFIG`. `seedQaUatSampleData()` throws `ERR_SYS_CONFIG` if run outside `ENV_NAME === 'QA'`.

---

## 2. PRE-PRODUCTION EXECUTIVE CONFIGURATION CLOSURE CHECKLIST (`OMD-001`–`OMD-026`)

Before creating Production workbooks in **Phase 8**, BALSONS Executive Management must confirm production values to replace `QA_SANDBOX_ONLY_*` placeholders:

| Item / OMD Ref | Current QA Placeholder | Required Production Value Before `G8` | Responsible Signatory | Status |
|---|---|---|---|---|
| `OMD-006` (`03_PAYROLL.PAYROLL_CONFIG`) | `PF=0.12`, `ESIC=0.0075`, `PT=200`, `TDS=0.05`, `OT=2.0`, `HRS=8`, `NEAREST_RUPEE` tagged `QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF` | Statutory/CA-approved `PF`, `ESIC`, `PT`, `TDS`, `OT` rates & real `LEGAL_APPROVED_BY` sign-off | BALSONS Finance / Legal | **PENDING PROD CONFIRMATION** |
| `OMD-010` (`00_MASTER_CONTROL.SYSTEM_CONFIG`) | `PURCHASE_THREE_QUOTE_THRESHOLD=50000`, `PURCHASE_TIER2_THRESHOLD=100000` (`PURCHASE_QA_SANDBOX`) | Approved INR quotation & Tier-2 management approval thresholds | BALSONS Commercial / Management | **PENDING PROD CONFIRMATION** |
| `OMD-008` (`00_MASTER_CONTROL.LOOKUP_MASTER`) | `HYDRAULIC_JACK`, `GANTRY_SYSTEM`, `HEAVY_TRAILER`, `MOBILE_LIFT_UNIT`, `RIGGING_TACKLE`, `TON/HP/KW` | Confirm/expand exact BALSONS equipment categories, project areas, shifts & units | BALSONS Operations Head | **PENDING PROD CONFIRMATION** |
| `OMD-007` (`04_STORE`) | Store zero-negative-stock locked + clean-slate code rules (`Option A` approved) | Finalize clean-slate import CSV/sheet of existing physical bin/category codes & opening counts | BALSONS Store Head | **APPROVED STRUCTURE / OPENING DATA PENDING** |
| `OMD-014` (Google Account Identity) | Verified working under `balsonsportals@gmail.com` QA bound scripts | Verify multi-user `Session.getActiveUser().getEmail()` under non-owner BALSONS production `@gmail.com` / Workspace accounts during live UAT | BALSONS Admin / UAT Leads | **REQUIRED IN PHASE 7 UAT** |
| `OMD-016` / `SEC-12` (Drive Folder ACLs) | `AUTO_DRIVE_PERMISSIONS = OFF` (`PREVIEW_ONLY`) | Create final `BALSONS/00`–`09` + `99_BACKUP_ARCHIVE/` folders & set least-privilege manual Drive folder sharing | BALSONS Super Admin | **PENDING PROD SETUP** |
| `OMD-025` (Official Brand Artwork) | Brand typography/palette exact (`#0097B2` / `#E64646`), no third-party logo placeholder | Confirm official high-res BALSONS logo file if branding headers are expanded | BALSONS Management | **PENDING PROD ASSET** |

---

## 3. CONTROLLED PRODUCTION DEPLOYMENT CHECKLIST (`Master Prompt` L709 / `Doc05` §14)

Execute in exact order only after written `G7` + `G8` approval:

1. **Source & Release Freeze:**
   - Verify clean `main` branch on https://github.com/balsonsportals/BALSONS-NEW-SYSTEM-202.git and create release tag (e.g., `v1.0.0-prod-rc1`).
   - Run full automated `15`-suite verification + repo integrity audit -> confirm **`0` failures, `0` skipped**.
2. **BALSONS Production Google Account & Drive Tree Provisioning:**
   - Sign in `clasp` strictly as the official BALSONS Production Google Account (zero developer personal accounts).
   - Create Drive root `BALSONS_PROD/` with restricted subfolders `00_MASTER_CONTROL`..`09_DOCUMENT_HUB` and isolated `99_BACKUP_ARCHIVE/`. Apply manual least-privilege ACLs (`03_PAYROLL` & `02_HR` restricted strictly).
3. **Workbook Creation & `clasp` Push (`ENV_NAME=PROD`):**
   - Create fresh clean-slate Production Google Sheets `00`..`09` inside `BALSONS_PROD/` (never copy QA transactional data into Production).
   - Build clean Apps Script `dist/` bundles targeting Production `.clasp.json` (`parentId` & `scriptId`), push via `clasp push --force`.
4. **Canonical Initialization & Production Configuration:**
   - Inside `00_MASTER_CONTROL`: run `setupPortalWorkbook()`, set `ScriptProperties` (`ENV_NAME=PROD`, all `10` Production workbook IDs), run `MasterControlService.seedBaselineData`, execute `mcApi_bootstrapSuperAdmin` as Production owner, update `PORTAL_REGISTER` live Production URLs, and seed Executive-approved `SYSTEM_CONFIG` & `LOOKUP_MASTER` values (zero `QA_SANDBOX_ONLY` tags).
   - Inside `01`..`09`: run `setupPortalWorkbook()`, set `11` `ScriptProperties` (`ENV_NAME=PROD`), run `<Portal>Schema.seed*ControlMetadata` (auto-handled idempotently without seeding sample UAT rows!), and load Executive-signed `PAYROLL_CONFIG`, `SAFETY_CONFIG`, `REPORT_CONFIG`, `SOURCE_REGISTER`, and `DOCUMENT_CATEGORIES`.
   - Confirm **`seedQaUatSampleData()` is NEVER run** (and blocked automatically because `ENV_NAME=PROD`).
5. **Provision Authorized Users & Scheduled Triggers:**
   - Register verified Production BALSONS user Google emails into `USERS` & single operational `GROUP_MEMBERS` (`00_MASTER_CONTROL`).
   - Install `08_REPORTS_MIS` hourly trigger (`misApi_installHourlyTrigger`) and `01_GATE_ENTRY` daily RGP trigger (`geApi_installDailyRgpTrigger`) strictly from the BALSONS Admin account.
6. **Pre-Cutover Verification:**
   - Execute `mcApi_getOperationalReadinessSnapshot()` -> confirm `environment === 'PROD'`, `bootstrapped === true`, `autoDrivePermissions === 'OFF'`, `allWorkbooksLinked === true`, `qaConfigMarkers.length === 0`, and **`productionReadyForG8 === true`**.
   - Take initial clean pre-go-live `99_BACKUP_ARCHIVE/v1.0.0-baseline/` snapshot across all `10` workbooks & log manifests.

---

## 4. TESTED ROLLBACK PLAN (`Master Prompt` L710)

| Failure Scenario During / After Release | Immediate Containment | Deterministic Rollback Steps | Recovery Verification |
|---|---|---|---|
| **Code / Script Bug After `clasp push`** | Freeze deployments; log incident in `CHANGE_REGISTER` / Defect log | Check out prior release Git tag (e.g. `git checkout v1.0.0-qa-verified`), rebuild `node scripts/build-clasp-bundles.js`, run `15` automated test suites (`0` failures), and push known-good code via `clasp push --force` across affected portal(s). | Execute `misApi_getAutomationStatus()`, `mcApi_getDashboardAndHealth()`, and smoke-test affected portal workflow in Sheets UI. |
| **Broken Config / Erroneous Bulk Edit in Sheet** | Temporarily set affected user/portal access hold or pause scheduled triggers (`misApi_removeHourlyTrigger` / `geApi_removeDailyRgpTrigger`) | Restore affected Sheet tab/workbook from latest verified snapshot in `99_BACKUP_ARCHIVE/` into clean recovery copy -> inspect diff -> restore clean rows into Production Sheet -> immediately execute **`BackupService.reconcilePostRestoreSequences`** (`TRSK-009`) on `00_MASTER_CONTROL.ID_CONFIG` using max observed IDs. | Run `misApi_runCrossPortalReconciliation()` -> confirm zero broken FKs (`DATA_QUALITY_LOG` clean) and generate next sequential ID to confirm zero collision (`TRSK-009`). |
| **Unauthorized / Compromised Account Access** | Immediately suspend user in `00_MASTER_CONTROL.USERS` (`USER_STATUS=SUSPENDED`) | Remove user manually from Google Sheet & Drive folder ACLs (`AUTO_DRIVE_PERMISSIONS=OFF` keeps ACL control explicit), rotate any affected manual Drive links, and audit `ACCESS_AUDIT_LOG` + `AUDIT_LOG`. | Attempt login with revoked account -> confirm `ERR_AUTH_USER_NOT_ACTIVE`. |

---

## 5. OPERATIONAL READINESS & PRE-HANDOVER CHECKLIST (`Doc07` L511 / `BHLS-QA-001` §19)

| Domain | Verification Item | Status | Evidence Reference |
|---|---|---|---|
| **Code & Version Control** | All `10` portals (`116` sheets, `1,739` columns), `14` core `.gs`, `4` shared UI, `20` HTML files version-controlled in Git (`origin/main`) with zero secret files or dev overrides | **PASS** | `README.md`, `tests/clasp_bundle_verify.js`, Git `origin/main` |
| **Automated QA & Triggers** | All `15` automated suites (`Phase 3`, `00`–`09`, `Phase 5`, `Phase 6`, `Phase 7`, `GAS V8 Bundles`) pass (`0` failures, `0` skipped); hourly MIS trigger & daily RGP trigger handlers fail cleanly & log errors | **PASS (OFFLINE + V8 VM)** | `tests/phase7/run_phase7_tests.js`, `Phase_6/04_Test_Execution_Evidence_and_Defect_Register.md` |
| **Security & Segregation** | Default-deny RBAC, Store != Purchase enforced, Payroll isolated from Admin/Mgmt/MIS, anti-self-approval across `14` rules, `AUTO_DRIVE_PERMISSIONS=OFF` | **PASS** | `Phase_6/02_Enterprise_Security_and_RBAC_Assessment.md` |
| **Operational Docs & SOPs** | Role-specific SOP guides (`00`–`09`), exception-handling manual, Admin training & support/escalation SLA guide delivered | **COMPLETE** | `Phase_7/01`, `Phase_7/02` |
| **Live Google Sheets UAT** | Multi-user live Google Sheets walkthrough by BALSONS representatives & UAT evidence table sign-off | **READY FOR BALSONS EXECUTION (`G7`)** | `Phase_7/03_Live_UAT_Scripts_Representative_Data_and_Evidence_Book.md` |
