# BALSONS ENTERPRISE OPERATING SYSTEM
# ADMINISTRATOR TRAINING, TRIGGER GOVERNANCE & SUPPORT / ESCALATION GUIDE

**Phase:** Phase 7 — User Acceptance & Operational Readiness (`G7`)  
**Audience:** BALSONS Super Admins (`BHLS-ROL-001`), Google Account Owners, Backup/DR Custodians & Support Engineers  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-15  

---

## 1. ADMINISTRATOR TRAINING CURRICULUM (`Doc07` L506)

Every BALSONS System Administrator (`BHLS-GRP-001` / `BHLS-ROL-001`) must be able to execute the following core operational tasks:

### Module A1 — Google Ownership, Accounts & Workspace Boundaries (`OMD-014` / `OMD-020`)
1. Confirm the `10` workbooks (`00_MASTER_CONTROL` through `09_DOCUMENT_HUB`), their bound Apps Script projects, Drive folder tree (`BALSONS/00`..`09` + `99_BACKUP_ARCHIVE/`), and private GitHub repository (`https://github.com/balsonsportals/BALSONS-NEW-SYSTEM-202.git`) are owned strictly by BALSONS-controlled Google/GitHub accounts.
2. Confirm `clasp` CLI deployment works cleanly via [link-google-sheets.ps1](../scripts/link-google-sheets.ps1) and [build-clasp-bundles.js](../scripts/build-clasp-bundles.js), and verify `.clasp.json`, `.clasprc.json`, and `dist/` are never committed to Git.

### Module A2 — Identity Bootstrap, User Lifecycle & Least-Privilege RBAC
1. First-run initialization uses `BootstrapService.bootstrapInitialSuperAdmin` only when `ACCESS_CONFIG.BOOTSTRAPPED !== 'TRUE'` and the active user email matches the owner of `00_MASTER_CONTROL`.
2. **Adding Staff:** `Master Control Sidebar -> Users -> Register User`, then add to a single primary group (`GROUP_MEMBERS`).
3. **Hard Segregation Checks (Enforced Server-Side):**
   - Adding a `GRP_STORE` member (`BHLS-GRP-006`) to `GRP_PURCHASE` (`BHLS-GRP-007`) or vice versa fails with `ERR_PERM_SEGREGATION_VIOLATION`.
   - `SUPER_ADMIN` (`BHLS-GRP-001`) and `MANAGEMENT` (`BHLS-GRP-002`) remain strictly excluded from `03_PAYROLL` sheets (`ERR_PERM_PAYROLL_RESTRICTED`).
4. **Immediate Offboarding / Access Revocation:** Update `USER_STATUS` -> `SUSPENDED` or `INACTIVE` in `00_MASTER_CONTROL.USERS` (plus enter mandatory `REASON`). The user is denied server-side on their very next RPC call, and an audit entry is appended to `ACCESS_AUDIT_LOG`.

### Module A3 — Script Properties & Environment Isolation (`QA` vs `PROD`)
Each of the `10` container-bound Apps Script projects reads environment IDs exclusively from `PropertiesService.getScriptProperties()`:
- `ENV_NAME`: `'QA'` or `'PROD'` (never hardcoded in source).
- `MASTER_CONTROL_ID`, `WB_01_GATE_ENTRY_ID` .. `WB_09_DOCUMENT_HUB_ID`.
- Run `mcApi_getOperationalReadinessSnapshot()` (or click **PROD READINESS CHECK** in `00_MASTER_CONTROL` Sidebar) to inspect `ScriptProperties` completeness, `BOOTSTRAPPED` status, `AUTO_DRIVE_PERMISSIONS=OFF`, and remaining `QA_SANDBOX_ONLY` blockers.

### Module A4 — Google Drive Security & Manual ACL Management (`OMD-016` / `SEC-12`)
- `AUTO_DRIVE_PERMISSIONS` MUST remain **`OFF`** (`DRIVE_ACL_MODE=PREVIEW_ONLY`). Apps Script contains **zero** `/auth/drive`, `addEditor`, `addViewer`, or `setSharing` calls.
- When onboarding a user or revoking access, Super Admin reviews the non-mutating output of `mcApi_previewDriveAcl`, then manually updates sharing permissions on `BALSONS/00`–`09` folders in Google Drive.

---

## 2. SCHEDULED AUTOMATION TRIGGERS, OWNERSHIP & FAILURE RECOVERY (`OMD-017` / `BHLS-QA-001` §8)

| Trigger Job | Portal Workbook | Cadence | Installer / Remover RPC | Failure Logging & Protection |
|---|---|---|---|---|
| `misJob_runHourlySyncAndReconcile` | `08_REPORTS_MIS` | Every 1 hour (`timeBased().everyHours(1)`) | `misApi_installHourlyTrigger` / `misApi_removeHourlyTrigger` (also in **MIS Refresh Console** modal) | `LockService` non-colliding lock; uses `Session.getEffectiveUser()` verified against `00_MASTER_CONTROL.USERS`; errors logged to `DATA_QUALITY_LOG` (`ISSUE_TYPE='AUTOMATION_FAILURE'`) & rethrown |
| `geJob_runDailyOverdueRgpCheck` | `01_GATE_ENTRY` | Daily at 08:00 IST (`timeBased().everyDays(1).atHour(8)`) | `geApi_installDailyRgpTrigger` / `geApi_removeDailyRgpTrigger` | `LockService` guard; idempotent overdue scan + deduplicated open `GATE_EXCEPTION_LOG` alerts (`GE-DEF-002`); updates `GATE_DAILY_SUMMARY` |

### Trigger Administration & Recovery Procedure
1. **Owner Requirement:** Triggers MUST be installed by the authorised BALSONS Administrator Google account (`USER_STATUS=ACTIVE` with `ADMINISTER` access on `PORTAL_08` / `PORTAL_01`), **never** by a developer account.
2. **Preventing Silent Trigger Failures:** In `08_REPORTS_MIS`, check **CHECK AUTOMATION STATUS** inside **Refresh Cross-Portal Snapshots** (`misApi_getAutomationStatus`) or inspect `DATA_QUALITY_LOG` & `REPORT_RUN_LOG` (`RUN_STATUS`, `ERROR_CODE`), plus review Apps Script Executions log daily.
3. **Trigger Recovery After Failure:**
   - Read `DATA_QUALITY_LOG` (`AUTOMATION_FAILURE`) & `SYNC_REGISTER` (`FAILED` / `DEAD_LETTER`) to fix underlying missing master/ScriptProperty issue.
   - Re-run `misApi_refreshAllSnapshots` / `misApi_runCrossPortalReconciliation` (or `IntegrationService.retryFailedSyncEvent`) manually to catch up immediately.
   - If trigger owner email changed/left, run `misApi_removeHourlyTrigger` / `geApi_removeDailyRgpTrigger` and re-install from the new Admin Google account (`misApi_installHourlyTrigger` / `geApi_installDailyRgpTrigger`).

---

## 3. BACKUP EXECUTION, SANDBOX RESTORATION & `TRSK-009` ID RECOVERY (`OMD-018`)

1. **Daily Snapshot Cadence (`OMD-018`):** Copy all `10` live Google Sheets cleanly into `99_BACKUP_ARCHIVE/YYYY-MM-DD/` (daily operational backup after shift hours; twice-daily recommended for `01_GATE_ENTRY` & `04_STORE`). Record snapshot File IDs via `createBackupManifest(snapshotFileId)`.
2. **Mandatory Restore Verification Rule (`Doc05` §15):** Keep backup status `RESTORE_UNTESTED` until a monthly isolated copy restoration drill confirms sheet structure (`assert*WorkbookStructure`), row counts match, and no cross-portal links break.
3. **Mandatory Post-Restore ID Sequence Sync (`TRSK-009`):** Immediately after restoring any workbook from an older backup, run `BackupService.reconcilePostRestoreSequences(idConfigRows, maxObservedSeqByCategory)` on `00_MASTER_CONTROL.ID_CONFIG` using the highest sequence observed across both restored sheets and post-backup audit/gate logs so restored counters never collide with IDs issued after snapshot time.

---

## 4. SUPPORT TIERS & ESCALATION PROCEDURES (`Doc07` L510)

| Tier | Responder | Responsibilities | Target Response (QA / Prod) | Escalation Trigger |
|---|---|---|---|---|
| **Level 1 (Site / Dept)** | Gate Supervisor / Dept Lead | Validate user entry errors (`*` required fields, valid date pairs, contractor docs, stock availability), guide operators via `01_Role_Specific_User_Guides_and_Portal_SOPs.md` | `< 15 mins` (Gate/Safety) / `< 1 hour` (General) | Persistent `ERR_SYS_*`, permission block for registered active staff, or PTW/Sync freeze |
| **Level 2 (BALSONS Admin)** | BALSONS Super Admin (`BHLS-ROL-001`) | Verify `USERS` / `GROUP_MEMBERS` / `PORTAL_ACCESS_MATRIX` in `00_MASTER_CONTROL`, inspect `AUDIT_LOG` & `DATA_QUALITY_LOG`, run `mcApi_getOperationalReadinessSnapshot`, re-run failed Sync/Trigger jobs, execute Drive manual ACL updates | `< 1 hour` (Blocker) / `< 4 hours` (Standard) | Code defect, schema/ID anomaly, Apps Script quota exhaustion, or data corruption |
| **Level 3 (Engineering / Maintainer)** | BALSONS Technical Maintainer / Dev Lead | Hotfix via private GitHub + `clasp push`, execute full `15`-suite regression verification (`tests/`), update `CHANGE_REGISTER` (`CR-*`), restore from `99_BACKUP_ARCHIVE` if rollback required | `< 4 hours` (P1) / `< 1 business day` (P2) | Requires explicit Management sign-off (`BHLS-APR-00001` CR approval) before pushing any change to `PROD` |
