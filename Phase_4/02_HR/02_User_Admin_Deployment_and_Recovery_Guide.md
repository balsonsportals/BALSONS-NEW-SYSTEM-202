# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 02 (`02_HR`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_02` — `02_HR` (`RESTRICTED` HR Domain)  
**Doc07 Coverage:** Step H Deliverables #2 (User Guide), #3 (Administrator Guide), and #9 (Deployment & Backup/Recovery Instructions)  
**Version:** `v1.0.0-hr` (QA Baseline Candidate)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. HR USER & APPROVER GUIDE

### 1.1 Accessing Portal 02
1. Open the isolated **`02_HR`** Google Sheet workbook from a registered `GRP_HR` (`HR_MANAGER`) Google Account.
2. Open **`BALSONS HR`** menu -> **`Open HR Governance Sidebar`** (`420` px) or **`Open HR Lifecycle Request Panel`**.

### 1.2 Core HR Operations (`HR_MANAGER`)
- **Departments & Designations:** Seed or create unique `DEPARTMENT_CODE` (`BHLS-DEP-NNN`) and `DESIGNATION_CODE` (`BHLS-DSG-NNN`) masters before onboarding staff.
- **Employee Onboarding:** Complete mandatory legal name, employment type, active department/designation FKs, joining date, and work location. Generates permanent `BHLS-EMP-NNNNN` ID and writes the first `ONBOARDING` row in `EMPLOYMENT_HISTORY`.
- **Transfers & Non-Deletable Separations:** Never delete former employees. Use **Transfer** (validating non-self `REPORTING_MANAGER_ID`) or **Separation** (`RESIGNED`, `TERMINATED`, `RETIRED`, validating `SEPARATION_DATE >= DATE_OF_JOINING`) so employment records remain permanently traceable.
- **Contractors & Contractor Workers:** Maintain legal contractor firms (`BHLS-CTR-NNNN`, `VALID_TO >= VALID_FROM`) and verified worker IDs (`BHLS-CTW-NNNNN`, 4-character `ID_LAST4`). Publish updated compliance via `getContractorEligibilityFeed` into `01_GATE_ENTRY` (`CONTRACTOR_ELIGIBILITY_CACHE`).
- **Employee Documents, Training & Qualifications:** Link Drive file IDs residing strictly inside `BALSONS/02_HR/`; broken/trashed Drive files are blocked automatically (`ERR_FILE_BROKEN_REF`).
- **HR Lifecycle Requests (`BHLS-APR-00004`):** Submit structured JSON requests via `HRRequestDialog.html`. A separate HR Manager or authorised approver (`APPROVED_BY !== REQUESTED_BY`) approves or rejects (with mandatory `REJECTION_REASON`).

---

## 2. ADMINISTRATOR & PRIVACY HARDENING GUIDE

1. **Seed Portal 02 Metadata in `00_MASTER_CONTROL`:**
   - Run `HRSchema.seedHrControlMetadata(mcWb, actorUserId)` once to idempotently add all 11 HR `ID_CONFIG` categories (`EMP`..`HRL`) and rule `BHLS-APR-00004` to `00.APPROVAL_MATRIX`.
2. **Strict Least-Privilege RBAC & Drive ACL Boundaries (`RSK-002`):**
   - Place the live `02_HR` workbook and employee documents exclusively inside Drive folder **`BALSONS/02_HR/`**, shared **only** with named HR administrators (`AUTO_DRIVE_PERMISSIONS = OFF` / manual Drive sharing).
   - Grant **`BHLS-GRP-004` (`HR_MANAGER` / `BHLS-ROL-006`)** full `PORTAL_02` module rights (`V,C,E,S,A,R,X`).
   - Grant **`BHLS-GRP-002` (`MANAGEMENT` / `BHLS-ROL-002`)** `VIEW` strictly on **`MODULE_NAME = 'HR_SUMMARY'`** (non-PII KPI counts only — zero access to `EMPLOYEE_MASTER` or `EMPLOYEE_DOCUMENTS`).
   - Grant **`BHLS-GRP-001` (`SUPER_ADMIN`)** `V, D` (`VIEW, ADMINISTER`) config/backup access only (no HR PII modification unless explicitly assigned as HR admin).
   - Protect `EMPLOYMENT_HISTORY`, `HR_REQUESTS`, and `HR_CHANGE_LOG` via Google Sheets Protected Ranges (`Owner` / script-only writes where feasible) so history cannot be erased manually.

---

## 3. DEPLOYMENT INSTRUCTIONS (`clasp` / QA & PROD)

1. Provision an isolated workbook `02_HR_QA` inside **`BALSONS_QA/02_HR/`** (restricted folder) with exact 11 tabs matching `HRSchema.HR_HEADERS`.
2. Bundle `src/core/*.gs`, shared UI templates (`tokens.css`, `components.css`, `ui_client.js`), and `src/portals/02_hr/*` (`HRSchema.gs`, `HRService.gs`, `Code.gs`, `HRSidebar.html`, `HRRequestDialog.html`, `appsscript.json`).
3. Configure `.clasp.json` (git-ignored) with QA `scriptId` and execute `clasp push --force`.
4. Configure Script Properties: `ENV_NAME=QA`, `MASTER_CONTROL_ID=<QA_MC_ID>`, `WB_02_HR_ID=<QA_02_HR_ID>`.
5. Verify cross-workbook `openById` access and optional read-only Drive verification behavior (`LIVE-HR-01`..`05`) prior to Gate `G8`.

---

## 4. BACKUP & RECOVERY INSTRUCTIONS (`TRSK-009`)

1. Archive snapshots into restricted **`BALSONS/99_BACKUP_ARCHIVE/02_HR/`** matching HR Drive confidentiality ACLs (never place HR snapshots in a general shared backup folder!).
2. Record `HRService.createBackupManifest(mcWb, hrWb, ctx, snapshotFileId)` (`RESTORE_UNTESTED`).
3. **Post-Restore Sequence Reconciliation:** Before restoring live HR operations after a rollback, reconcile all 11 HR category sequences (`EMP`, `EMH`, `DEP`, `DSG`, `CTR`, `CTW`, `EDC`, `HTR`, `QLF`, `HRQ`, `HRL`) via `BackupService.reconcilePostRestoreSequences(...)` so existing employee/history IDs never collide (`TRSK-009`).
