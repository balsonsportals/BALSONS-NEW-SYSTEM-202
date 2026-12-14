# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 00 (`00_MASTER_CONTROL`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_00` — `00_MASTER_CONTROL`  
**Doc07 Coverage:** Step H Deliverables #2 (User Guide), #3 (Administrator Guide), and #9 (Deployment & Backup/Recovery Instructions)  
**Version:** `v1.0.0-mc` (QA Baseline)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. END-USER GUIDE (PORTAL LAUNCHER & SIDEBAR BASICS)

### 1.1 Opening Portal 00 Tools
1. Open the **`00_MASTER_CONTROL`** Google Sheet using your registered BALSONS Google Account (`USER_STATUS = ACTIVE`).
2. From the top Google Sheets menu bar, click **`BALSONS Master Control`**:
   - **`Open Portal Launcher`** — opens the modal Portal Launcher dialog (`760x560` px) showing all 10 BALSONS portals.
   - **`Open Master Control Sidebar`** — opens the right-hand governance sidebar (`420` px wide) for administrators and authorised reviewers.

### 1.2 Using the Central Portal Launcher
- Every authorised portal card displays **`[OK] AUTHORISED`** and an **`OPEN WORKBOOK`** link button (when `SPREADSHEET_URL` is configured).
- Portals outside your assigned permissions display **`[!] UNAUTHORISED`** (or `[!] RESTRICTED` in sidebar view) and omit spreadsheet URLs completely so unauthorised links are never exposed.
- Notice: **`PORTAL_03` (`03_PAYROLL`)** is hidden/locked for all general users, Store, Purchase, HR, and general Management accounts; only `GRP_PAYROLL` members can authorise access.

### 1.3 Sidebar Navigation Tabs
The Master Control Sidebar contains 5 top navigation tabs:
1. **Dashboard** — Displays live counts of `Active Users`, `Logical Groups`, `Pending CRs`, and `Failed Audits`, plus a `REFRESH HEALTH` action button.
2. **Launcher** — Embedded list of all 10 portals with `[OK] AUTHORISED` / `[!] RESTRICTED` badges.
3. **Users** — Form to register a new BALSONS user (`Google Email *`, `Display Name *`, `Primary Portal *`, with explicit `-- Select Primary Portal --` blank choice to avoid accidental defaults) plus `SAVE RECORD` and `CANCEL / BACK`.
4. **Config** — Form to add controlled dropdown entries into `LOOKUP_MASTER` (`Domain *`, `Code *`, `Display Label *`).
5. **Audit & CR** — Submit governance Change Requests (`Affected Portal *`, `Existing Baseline *`, `Proposed Change *`, `Impact Assessment *`, `Rollback Plan *`) and query the newest 20 read-only `AUDIT_LOG` rows via `LOAD AUDIT LOG`.

### 1.4 Error Banners & Correlation References
- If a field marked `*` is missing or your session lacks permission, a red alert banner displays a clear explanation and a correlation reference `(Ref: <UUID>)`. Existing typed values in the form are preserved so you can correct inputs without retyping. Always quote the `Ref` ID when contacting BALSONS System Admin.

---

## 2. ADMINISTRATOR GUIDE (`SUPER_ADMIN` & `MANAGEMENT`)

### 2.1 First-Time Workbook Initialisation & Super Admin Bootstrap
*Execute strictly from the BALSONS-owned spreadsheet owner account on an isolated workbook:*
1. Create the 16 canonical tabs with exact Column A..Z header rows matching `MASTER_CONTROL_HEADERS` in [MasterControlFoundation.gs](../../src/core/MasterControlFoundation.gs#L21-L38).
2. Execute `MasterControlService.seedBaselineData(SpreadsheetApp.getActiveSpreadsheet())` once from the Apps Script editor (or setup script) to populate `ACCESS_CONFIG` (`4` locks), `ACCESS_GROUPS` (`11` groups), `ROLES` (`18` roles), `PORTAL_REGISTER` (`10` portals), `ID_CONFIG` (`9` core categories), `PORTAL_ACCESS_MATRIX` (`BHLS-PRM-00001`), and `APPROVAL_MATRIX` (`BHLS-APR-00001`). Re-running is idempotent (`0` duplicates).
3. Run `mcApi_bootstrapSuperAdmin({ DISPLAY_NAME: '<Owner Full Name>' })` **from the workbook Owner account only**.
   - Creates `BHLS-USR-00001` (`IS_SUPER_ADMIN = true`) and assigns `BHLS-GRP-001` (`GRP_SUPER_ADMIN`).
   - Locks `ACCESS_CONFIG.BOOTSTRAPPED = 'TRUE'`. Any second invocation fails closed with `ERR_PERM_BOOTSTRAP_LOCKED`.

### 2.2 Day-to-Day Administrative Operations (`MasterControlService`)
| Task | Server Function / Endpoint | Mandatory Preconditions & Guardrails |
|---|---|---|
| Register User | `registerUser` / `mcApi_registerUser` | Valid unique lowercase email; active `PORTAL_REGISTER` target; assigns `BHLS-USR-NNNNN`; logs to `AUDIT_LOG` & `ACCESS_AUDIT_LOG`. |
| Suspend / Reactivate User | `updateUserStatus` / `mcApi_updateUserStatus` | Requires `REASON`; effect is immediate (`0s` cache) — suspended/inactive users lose access on their next request. |
| Assign User to Group | `assignGroupMember` / `mcApi_assignGroupMember` | Active `USER_ID` & `GROUP_ID`; `EFFECTIVE_FROM` <= `EFFECTIVE_TO`; blocks concurrent active `BHLS-GRP-006` (`GRP_STORE`) + `BHLS-GRP-007` (`GRP_PURCHASE`). |
| Grant Portal Permission | `grantPortalPermission` / `mcApi_grantPortalPermission` | Active Group, Role, Portal; hard-blocks granting `PORTAL_03` (Payroll) to non-`GRP_PAYROLL` groups (`ERR_PERM_PAYROLL_RESTRICTED`). |
| Register ID Category | `registerIdCategory` / `mcApi_registerIdCategory` | Prefix **must** start with `BHLS`; `JTRWF` raises `ERR_VAL_PREFIX_FORBIDDEN`; sequence length `3..8`. |
| Add Lookup Value | `addLookupValue` / `mcApi_addLookupValue` | Enforces `(DOMAIN, CODE)` uniqueness; auto-generates `BHLS-LKP-NNNNN`. |
| Decide Change Request | `decideChangeRequest` / `mcApi_decideChangeRequest` | Authorised `MANAGEMENT` approver (`BHLS-ROL-002`); blocks requester self-approval; requires `REASON` on `REJECTED`. |
| Preview Drive ACL Diff | `previewDriveAcl` / `mcApi_previewDriveAcl` | Returns `mode: 'PREVIEW_ONLY'`, `applied: false`, plus `toAdd` / `toRemove` lists for manual Google Drive sharing review. |

### 2.3 Google Sheets Protected Ranges Hardening (Mandatory on Live Workbook)
Because spreadsheet Editors can inspect/edit tabs directly unless restricted (`RSK-002`), BALSONS administrators **must** lock all 16 tabs in `00_MASTER_CONTROL` using Google Sheets Protected Sheets/Ranges (`Owner-only` edit permissions on `AUDIT_LOG`, `ACCESS_AUDIT_LOG`, `ACCESS_CONFIG`, `USERS`, `PORTAL_ACCESS_MATRIX`, `ID_CONFIG`, `CHANGE_REGISTER`). Do **not** grant direct spreadsheet Editor access to ordinary portal users.

---

## 3. DEPLOYMENT INSTRUCTIONS (`clasp` / QA & PROD)

### 3.1 Prerequisites
- Node.js + `@google/clasp` installed on an authorised BALSONS administrator machine.
- BALSONS-owned Google Account (`OMD-014` confirmed) with Google Apps Script API enabled at `script.google.com/home/usersettings`.
- Isolated target Google Drive folder tree `BALSONS_QA/` (QA) or `BALSONS/` (Prod after `G7` sign-off) owned by BALSONS account.

### 3.2 Bundling & Deployment Sequence (QA Sandbox)
Because Google Apps Script flat-pushes all `.gs` and `.html` files in a project's `rootDir`, prepare a temporary build staging folder (or configure `.clasp.json`) containing:
1. All `14` shared core modules from `src/core/*.gs`.
2. Shared UI stylesheets/scripts converted for `HtmlService` template inclusion (`tokens.css.html`, `components.css.html`, `ui_client.js.html` matching `includeHtml('tokens.css')`, or adjust `includeHtml` target names cleanly during staging). *Note: Verify `includeHtml` filenames resolve in Apps Script editor before opening Sidebar!*
3. Portal 00 files from `src/portals/00_master_control/`: `Code.gs`, `MasterControlService.gs`, `MasterControlSidebar.html`, `PortalLauncherDialog.html`, and `appsscript.json`.
4. Copy `.clasp.json.example` to `.clasp.json` (git-ignored) and insert the QA workbook's bound `scriptId`.
5. Run `clasp push --force` to the QA bound script (never push unapproved edits straight to Prod).
6. In Apps Script **Project Settings -> Script Properties**, set:
   - `ENV_NAME` = `QA`
   - `MASTER_CONTROL_ID` = `<QA_00_MASTER_CONTROL_SPREADSHEET_ID>`
7. Reload the Sheet, confirm `BALSONS Master Control` menu appears, seed baseline sheets, run `mcApi_bootstrapSuperAdmin`, and execute the Live Google Sandbox Verification Steps in [Phase_3/05_Security_Test_Plan_and_Sandbox_Runbook.md](../../Phase_3/05_Security_Test_Plan_and_Sandbox_Runbook.md#L32-L51).

---

## 4. BACKUP & RECOVERY INSTRUCTIONS (`TRSK-009` COMPLIANT)

### 4.1 Generating a Backup Snapshot & Manifest
1. Using the BALSONS Owner/Admin account, make an isolated read-only copy of `00_MASTER_CONTROL` into Drive folder `BALSONS/99_BACKUP_ARCHIVE/00_MASTER_CONTROL/` named `00_MASTER_CONTROL_YYYY-MM-DD_HHmm`.
2. Call `MasterControlService.createBackupManifest(wb, ctx, snapshotFileId)` to generate a structured manifest (`BACKUP_ID: BHLS-BKP-...`, `WORKBOOK_CODE: '00_MASTER_CONTROL'`, per-sheet row counts, and default `RESTORE_VERIFICATION_STATUS: 'RESTORE_UNTESTED'`).
3. **Never** delete existing rows in `AUDIT_LOG` or `ACCESS_AUDIT_LOG`; operational mistakes are corrected strictly by appending new reversal/update events.

### 4.2 Safe Restoration Procedure (Preventing ID Sequence Collisions)
If `00_MASTER_CONTROL` must be restored from an earlier snapshot:
1. Restore into a **QA / staging copy first** — never overwrite live production until verified.
2. Collect the highest existing numeric sequence suffix observed across `USERS` (`USR`), `GROUP_MEMBERS` (`MEM`), `PORTAL_ACCESS_MATRIX` (`PRM`), `LOOKUP_MASTER` (`LKP`), `CHANGE_REGISTER` (`CR`), `AUDIT_LOG` (`AUD`), and `ACCESS_AUDIT_LOG` (`AAU`) (including any records created between snapshot time and the incident).
3. Run `BackupService.reconcilePostRestoreSequences(idConfigRows, maxObservedSeqByCategory)` and update `ID_CONFIG.NEXT_SEQUENCE` to `safeNextSequence` (`max(currentNext, observedMax + 1)`) before re-enabling user access (`TRSK-009`).
4. Verify Protected Ranges and `ACCESS_CONFIG` security locks (`DEFAULT_ACCESS=DENY`, `AUTO_DRIVE_PERMISSIONS=OFF`, `DRIVE_ACL_MODE=PREVIEW_ONLY`), then promote manifest status from `RESTORE_UNTESTED` to verified.
