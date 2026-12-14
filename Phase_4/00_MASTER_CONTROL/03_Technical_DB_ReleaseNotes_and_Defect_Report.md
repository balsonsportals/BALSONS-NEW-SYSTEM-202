# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 00 (`00_MASTER_CONTROL`) — TECHNICAL DOCS, DATABASE DOCS, RELEASE NOTES & DEFECT CLOSURE REPORT

**Portal:** `PORTAL_00` — `00_MASTER_CONTROL`  
**Doc07 Coverage:** Steps C–E + Step H Deliverables #4 (Technical Docs), #5 (Database Docs), #7 (Defect Closure Report), #8 (Release Notes)  
**Release Candidate:** `v1.0.0-mc` (`QA Offline Verified Candidate`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. TECHNICAL DOCUMENTATION (STEPS C & E)

### 1.1 Runtime Configuration & Manifest (`appsscript.json`)
- **Runtime:** Google Apps Script `V8`, timezone `Asia/Kolkata`, logging `STACKDRIVER`.
- **Principle of Least Privilege OAuth Scopes (`appsscript.json` lines 6–10):**
  1. `https://www.googleapis.com/auth/spreadsheets.currentonly`
  2. `https://www.googleapis.com/auth/script.container.ui`
  3. `https://www.googleapis.com/auth/userinfo.email`
- *Explicit Safety Lock:* No `/auth/drive` permission scope is declared; `AUTO_DRIVE_PERMISSIONS` remains `'OFF'` (`PREVIEW_ONLY`).

### 1.2 Source Files Implemented for Portal 00
| Artifact | Role | Key Exports / Entrypoints |
|---|---|---|
| [MasterControlService.gs](../../src/portals/00_master_control/MasterControlService.gs) | 12-module Portal 00 engine (`657` lines) | `seedBaselineData`, `getDashboardAndHealth`, `getLauncherForUser`, `listUsers`, `registerUser`, `updateUserStatus`, `assignGroupMember`, `grantPortalPermission`, `registerIdCategory`, `addLookupValue`, `createChangeRequest`, `decideChangeRequest`, `queryAuditLogs`, `previewDriveAcl`, `createBackupManifest` |
| [Code.gs](../../src/portals/00_master_control/Code.gs) | Bound container menu, HtmlService openers & safe RPC wrappers (`129` lines) | `onOpen`, `includeHtml`, `showMasterControlSidebar`, `showPortalLauncherDialog`, `mcApi_bootstrapSuperAdmin`, `mcApi_getDashboardAndHealth`, `mcApi_getLauncherPortals`, `mcApi_listUsers`, `mcApi_registerUser`, `mcApi_updateUserStatus`, `mcApi_assignGroupMember`, `mcApi_grantPortalPermission`, `mcApi_registerIdCategory`, `mcApi_addLookupValue`, `mcApi_createChangeRequest`, `mcApi_decideChangeRequest`, `mcApi_queryAuditLogs`, `mcApi_previewDriveAcl` |
| [MasterControlSidebar.html](../../src/portals/00_master_control/MasterControlSidebar.html) | 5-tab interactive sidebar UI (`310` lines) | `panel-dashboard`, `panel-launcher`, `panel-users`, `panel-config`, `panel-audit`; event listeners for `btn-refresh-health`, `btn-save-user`, `btn-reset-user`, `btn-save-lookup`, `btn-save-cr`, `btn-load-audit` |
| [PortalLauncherDialog.html](../../src/portals/00_master_control/PortalLauncherDialog.html) | Permission-filtered 10-portal launcher dialog (`61` lines) | Calls `mcApi_getLauncherPortals`; omits `spreadsheetUrl` cleanly for locked portals |
| [appsscript.json](../../src/portals/00_master_control/appsscript.json) & [.clasp.json.example](../../src/portals/00_master_control/.clasp.json.example) | Manifest & environment deployment template | Minimal 3-scope manifest; non-secret `scriptId` template |

### 1.3 Core Error Catalog Enforced (`ErrorService.gs`)
`ERR_AUTH_IDENTITY_UNAVAILABLE`, `ERR_AUTH_USER_NOT_REGISTERED`, `ERR_AUTH_USER_INACTIVE`, `ERR_PERM_DENIED`, `ERR_PERM_SEGREGATION_VIOLATION`, `ERR_PERM_PAYROLL_RESTRICTED`, `ERR_PERM_SELF_APPROVAL`, `ERR_PERM_BOOTSTRAP_LOCKED`, `ERR_VAL_REQUIRED`, `ERR_VAL_TYPE`, `ERR_VAL_ENUM`, `ERR_VAL_UNIQUE_ID`, `ERR_VAL_FK_INVALID`, `ERR_VAL_DATE_ORDER`, `ERR_VAL_RANGE`, `ERR_VAL_STATE`, `ERR_VAL_PREFIX_FORBIDDEN`, `ERR_DUP_TXN`, `ERR_LOCK_TIMEOUT`, `ERR_SYNC_SOURCE_UNVERIFIED`, `ERR_FILE_INVALID`, `ERR_FILE_BROKEN_REF`, `ERR_SYS_CONFIG`, `ERR_SYS_UNEXPECTED`.

### 1.4 Audit Redaction Patterns (`AuditService.gs`)
Fields whose uppercase names contain `PASSWORD`, `TOKEN`, `SECRET`, `API_KEY`, `PRIVATE_KEY`, `BANK_ACCOUNT`, `SALARY`, `EARNINGS`, `DEDUCTIONS`, `NET_PAY`, `MOBILE`, or `AADHAAR` are scrubbed to `[REDACTED]` before persisting to `AUDIT_LOG`.

---

## 2. DATABASE DOCUMENTATION — 16 CANONICAL MASTER CONTROL SHEETS (STEP D)

Defined authoritatively in [MasterControlFoundation.gs](../../src/core/MasterControlFoundation.gs#L11-L38) and matched 16/16 against `Phase_2` database dictionary.
- **Standard 7 System Audit Columns (`SYSTEM_COLS`) appended to tables #1–#13 & #16:** `RECORD_STATUS`, `CREATED_AT`, `CREATED_BY`, `UPDATED_AT`, `UPDATED_BY`, `SOURCE_PORTAL`, `SCHEMA_VERSION`.

| # | Sheet Name | Primary Key | Domain Columns | Purpose / Seeded Data |
|---|---|---|---|---|
| 1 | `SYSTEM_CONFIG` | `CONFIG_KEY` | `CONFIG_KEY`, `CONFIG_VALUE`, `CONFIG_CATEGORY`, `DESCRIPTION`, `IS_SENSITIVE`, `EFFECTIVE_FROM` (+7 sys cols) | Central system environment & feature settings |
| 2 | `ACCESS_CONFIG` | `SETTING_KEY` | `SETTING_KEY`, `SETTING_VALUE`, `ENFORCED_LOCK`, `LAST_VERIFIED_AT`, `VERIFIED_BY` (+7 sys cols) | Security lock flags (`DEFAULT_ACCESS=DENY`, `AUTO_DRIVE_PERMISSIONS=OFF`, `DRIVE_ACL_MODE=PREVIEW_ONLY`, `BOOTSTRAPPED`) |
| 3 | `USERS` | `USER_ID` | `USER_ID`, `EMPLOYEE_ID`, `GOOGLE_EMAIL`, `DISPLAY_NAME`, `USER_STATUS`, `IS_SUPER_ADMIN`, `PRIMARY_PORTAL`, `LAST_LOGIN_AT` (+7 sys cols) | Registered BALSONS Google Accounts (`BHLS-USR-00001`+) |
| 4 | `ACCESS_GROUPS` | `GROUP_ID` | `GROUP_ID`, `GROUP_CODE`, `GROUP_NAME`, `DEPARTMENT_SCOPE`, `IS_GOOGLE_GROUP`, `ACTIVE_STATUS` (+7 sys cols) | 11 canonical logical groups (`BHLS-GRP-001`..`011`) |
| 5 | `GROUP_MEMBERS` | `MEMBERSHIP_ID` | `MEMBERSHIP_ID`, `GROUP_ID`, `USER_ID`, `EFFECTIVE_FROM`, `EFFECTIVE_TO`, `ASSIGNED_BY` (+7 sys cols) | User-to-group assignments with validity windows (`BHLS-MEM-NNNNN`) |
| 6 | `ROLES` | `ROLE_ID` | `ROLE_ID`, `ROLE_CODE`, `ROLE_NAME`, `PRIVILEGE_TIER`, `DESCRIPTION` (+7 sys cols) | 18 canonical governance & portal roles (`BHLS-ROL-001`..`018`) |
| 7 | `PORTAL_ACCESS_MATRIX` | `PERMISSION_ID` | `PERMISSION_ID`, `GROUP_ID`, `ROLE_ID`, `PORTAL_ID`, `MODULE_NAME`, `CAN_VIEW`, `CAN_CREATE`, `CAN_EDIT`, `CAN_SUBMIT`, `CAN_APPROVE`, `CAN_REJECT`, `CAN_EXPORT`, `CAN_ADMINISTER` (+7 sys cols) | Action-level permission rules (`BHLS-PRM-00001`+) |
| 8 | `PORTAL_REGISTER` | `PORTAL_ID` | `PORTAL_ID`, `PORTAL_CODE`, `PORTAL_NAME`, `SPREADSHEET_URL`, `OWNER_USER_ID`, `PORTAL_STATUS` (+7 sys cols) | Registry of all 10 BALSONS portals (`PORTAL_00`..`PORTAL_09`) |
| 9 | `ID_CONFIG` | `ID_CATEGORY` | `ID_CATEGORY`, `ID_PREFIX`, `YEAR_FORMAT`, `SEQUENCE_LENGTH`, `RESET_RULE`, `NEXT_SEQUENCE`, `ACTIVE`, `APPROVED_BY`, `APPROVED_AT` (+7 sys cols) | Central `BHLS` sequence rules (`USR`, `MEM`, `PRM`, `LKP`, `APR`, `SCH`, `AUD`, `AAU`, `CR`) |
| 10 | `LOOKUP_MASTER` | `LOOKUP_ID` | `LOOKUP_ID`, `DOMAIN`, `CODE`, `LABEL`, `SORT_ORDER`, `ACTIVE` (+7 sys cols) | Shared dropdown master values (`BHLS-LKP-NNNNN`) |
| 11 | `INTEGRATION_REGISTER` | `INTERFACE_ID` | `INTERFACE_ID`, `SOURCE_PORTAL`, `TARGET_PORTAL`, `EXCHANGED_FIELDS`, `SYNC_MODE`, `FAIL_CLOSED`, `MAX_STALE_MINUTES`, `LAST_SUCCESS_AT`, `SYNC_HEALTH` (+7 sys cols) | Authoritative interface SLA & health registry |
| 12 | `APPROVAL_MATRIX` | `RULE_ID` | `RULE_ID`, `PORTAL_ID`, `WORKFLOW_TYPE`, `STEP_ORDER`, `MIN_VALUE`, `MAX_VALUE`, `APPROVER_ROLE_ID`, `DISALLOW_SELF_APPROVAL`, `ACTIVE` (+7 sys cols) | Central workflow rules (`BHLS-APR-00001` CR approval by `BHLS-ROL-002`) |
| 13 | `SCHEMA_REGISTER` | `SCHEMA_ENTRY_ID` | `SCHEMA_ENTRY_ID`, `WORKBOOK_ID`, `SCHEMA_VERSION`, `CHANGE_ID`, `CHANGE_DESCRIPTION`, `EFFECTIVE_DATE`, `APPROVED_BY`, `DEPLOYED_BY`, `VALIDATION_STATUS` (+7 sys cols) | Schema migration & validation history |
| 14 | `ACCESS_AUDIT_LOG` | `ACCESS_AUDIT_ID` | `ACCESS_AUDIT_ID`, `EVENT_TIME`, `ACTOR_USER_ID`, `TARGET_USER_ID`, `GROUP_OR_ROLE_ID`, `EVENT_ACTION`, `OLD_STATE`, `NEW_STATE`, `REASON`, `RESULT` | Immutable 10-column login denial & RBAC grant/revoke log |
| 15 | `AUDIT_LOG` | `AUDIT_ID` | `AUDIT_ID`, `EVENT_TIME`, `USER_ID`, `PORTAL_ID`, `ENTITY_NAME`, `RECORD_ID`, `ACTION`, `FIELD_NAME`, `OLD_VALUE`, `NEW_VALUE`, `REASON`, `CORRELATION_ID`, `RESULT` | Immutable 13-column data/system audit log (`Doc06` §17) |
| 16 | `CHANGE_REGISTER` | `CHANGE_ID` | `CHANGE_ID`, `REQUEST_DATE`, `REQUESTER_ID`, `AFFECTED_PORTAL`, `EXISTING_BASELINE`, `PROPOSED_CHANGE`, `IMPACT_ASSESSMENT`, `ROLLBACK_PLAN`, `CR_STATUS`, `APPROVED_BY`, `APPROVED_AT` (+7 sys cols) | Governance change request log (`BHLS-CR-YY-NNNN`) |

---

## 3. DEFECT CLOSURE REPORT (STEP H #7)

| Defect ID | Severity | Source Test | Summary & Root Cause | Fix Applied | Verification Result | Status |
|---|---|---|---|---|---|---|
| **`MC-DEF-001`** | Medium | `MC-FUNC-09` (Initial Run) | First, `BalsonsUI.submitAction` sends `{ ..., IDEMPOTENCY_KEY }` payloads while `btn-load-audit` sent an integer (`20`) and `mcApi_queryAuditLogs` initially took raw numeric `limit`. Second, `MC-FUNC-09` evaluated `Code.gs` in a Node `vm` context without updating `global.SpreadsheetApp.getActiveSpreadsheet()` or `mockCtrl.setSessionEmail()`, causing `mcApi_getDashboardAndHealth()` inside Node tests to fail with `false !== true`. | Updated `btn-load-audit` in [MasterControlSidebar.html](../../src/portals/00_master_control/MasterControlSidebar.html#L286-L290) to pass `{ limit: 20 }`, updated `mcApi_queryAuditLogs(payload)` in [Code.gs](../../src/portals/00_master_control/Code.gs#L117-L122) to extract `payload.limit`, and bound `global.SpreadsheetApp.getActiveSpreadsheet` & `mockCtrl.setSessionEmail` cleanly in `MC-FUNC-09` in [run_mc_tests.js](../../tests/portals/00_master_control/run_mc_tests.js#L230-L262). | Re-ran `run_mc_tests.js` (`12/12 PASS`, including `MC-FUNC-09`) & `run_phase3_tests.js` (`21/21 PASS`). | **CLOSED** |

- **Open Defects Summary:** Critical = `0`, High = `0`, Medium = `0`, Low = `0`.

---

## 4. RELEASE NOTES — `v1.0.0-mc` (QA OFFLINE BASELINE CANDIDATE, STEP H #8)

- **Target Portal:** `00_MASTER_CONTROL` only (Portals `01`–`09` remain untouched `NOT STARTED`).
- **Delivered Capabilities:**
  - Idempotent seed & owner-locked one-time Super Admin bootstrap (`BHLS-USR-00001`).
  - Complete User, 11-Group Membership (with Store ≠ Purchase segregation), 18-Role & Matrix RBAC administration (with hard `PORTAL_03` Payroll isolation).
  - Central 10-portal Launcher (`PortalLauncherDialog.html` + Sidebar view) locking unauthorised URLs.
  - Governance `ID_CONFIG` (`BHLS` enforced / `JTRWF` rejected), `LOOKUP_MASTER`, dual-control `CHANGE_REGISTER` workflow, redacted 13-col `AUDIT_LOG`, non-mutating `PREVIEW_ONLY` Drive ACL diff, and `RESTORE_UNTESTED` backup manifests.
- **Known Prerequisites Before Production Promotion (`G8`):**
  1. Live Google Account `ID-TEST-01`–`04` execution in `00_MASTER_CONTROL_QA` (`OMD-014`).
  2. Live `clasp push` staging adjustment so `includeHtml` resolves `src/ui_shared` stylesheets/scripts in Apps Script editor (`tokens.css.html` / `components.css.html` / `ui_client.js.html`).
  3. Receipt/confirmation of final official BALSONS logo & brand artwork (`OMD-025`) when UI asset polish completes.
