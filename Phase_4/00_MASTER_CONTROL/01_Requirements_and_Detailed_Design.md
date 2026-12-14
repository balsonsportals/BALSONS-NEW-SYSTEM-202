# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 00 (`00_MASTER_CONTROL`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_00` — `00_MASTER_CONTROL` (Foundation Governance Workbook)  
**Phase / Gate:** Phase 4 — Portal-by-Portal Development / Target Gate **`G4 (00_MASTER_CONTROL)`**  
**Doc07 Coverage:** Step A (Requirements Review), Step B (Detailed Design), Step H Deliverable #1  
**Status:** `IMPLEMENTED & LOCALLY TESTED` — Pending BALSONS Gate `G4` Sign-Off & Live Google Sandbox UAT  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SCOPE & STRICT GATE BOUNDARY

1. **In Scope (Portal 00 ONLY):** All 12 Master Control administrative and governance modules (`MasterControlService.gs`), Google Apps Script V8 menu/sidebar/dialog entrypoints (`Code.gs`), `BHLS-VDBSS-001` HTML Service UI (`MasterControlSidebar.html`, `PortalLauncherDialog.html`), minimal manifest (`appsscript.json`), deployment template (`.clasp.json.example`), 16 canonical Master Control sheet definitions (`MasterControlFoundation.gs`), and automated verification suite (`run_mc_tests.js`).
2. **Explicitly Out of Scope Until `G4 (00_MASTER_CONTROL)` Approval:** Portals `01_GATE_ENTRY` through `09_DOCUMENT_HUB` remain **`NOT STARTED`** per `Doc01` §7, `Doc05` §7, and `Doc07` §5.
3. **Cross-Cutting Non-Negotiable Mandates Applied:**
   - Option A separate workbook model (`00_MASTER_CONTROL` isolated from `01`–`09`);
   - Fail-closed server-side Google identity & default-deny RBAC on every call;
   - `BHLS` record ID prefix mandate (`JTRWF` explicitly blocked);
   - Hard segregation between `GRP_STORE` and `GRP_PURCHASE`, isolation of `PORTAL_03` Payroll strictly to `GRP_PAYROLL`, and anti-self-approval enforcement;
   - `AUTO_DRIVE_PERMISSIONS = OFF` (`PREVIEW_ONLY`), zero Drive permission mutation calls, zero `/auth/drive` OAuth scopes.

---

## 2. STEP A — REQUIREMENTS TRACEABILITY MATRIX (`00_MASTER_CONTROL`)

| Req ID | Requirement Summary | Design & Code Realisation | DB Sheets Used | Verification Coverage | Current Implementation Status |
|---|---|---|---|---|---|
| **`REQ-ARCH-01`**, **`REQ-ARCH-02`** | Option A separate `00_MASTER_CONTROL` Sheets workbook + Apps Script V8 + HTML Service sidebar/dialog UI | [Code.gs](../../src/portals/00_master_control/Code.gs), [appsscript.json](../../src/portals/00_master_control/appsscript.json) | All 16 Master Control sheets | `MC-STAT-01`, `MC-FUNC-09` | **IMPLEMENTED & LOCALLY TESTED** *(Live workbook creation pending BALSONS Sandbox)* |
| **`REQ-ARCH-03`** | Standard/personal Google Account compatibility without assuming paid Google Workspace Admin SDK | `IdentityService`, `AuthService`, [ACCESS_CONFIG](../../src/core/MasterControlFoundation.gs#L23) | `USERS`, `ACCESS_CONFIG` | `PH3-UNIT-01`, `SEC-01`, `SEC-02` | **IMPLEMENTED & LOCALLY TESTED** *(`ID-TEST-01..04` live check NOT YET EXECUTED)* |
| **`REQ-MC-01`** | Central RBAC supporting 11 logical groups, 18 roles, `SUPER_ADMIN` / `MANAGEMENT` / dept scopes, default-deny enforcement | `MasterControlService.seedBaselineData`, `registerUser`, `updateUserStatus`, `assignGroupMember`, `grantPortalPermission` | `USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `ROLES`, `PORTAL_ACCESS_MATRIX`, `ACCESS_CONFIG` | `MC-FUNC-01`, `MC-FUNC-03`, `MC-FUNC-04`, `MC-FUNC-05`, `MC-IND-01` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-MC-02`** | Controlled 6-step initial Super Admin bootstrap locked after completion (`BOOTSTRAPPED = TRUE`) | `BootstrapService.bootstrapInitialSuperAdmin`, `mcApi_bootstrapSuperAdmin` | `USERS`, `GROUP_MEMBERS`, `ACCESS_CONFIG`, `ACCESS_AUDIT_LOG` | `MC-FUNC-01`, `SEC-08` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-MC-03`** | Permission-controlled Central BALSONS Portal Launcher showing all 10 portals and locking unauthorised links | `MasterControlFoundation.getLauncherPortalList`, `MasterControlService.getLauncherForUser`, [PortalLauncherDialog.html](../../src/portals/00_master_control/PortalLauncherDialog.html) | `PORTAL_REGISTER`, `PORTAL_ACCESS_MATRIX` | `MC-FUNC-02`, `MC-FUNC-09` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-MC-04`** | Central `ID_CONFIG`, `LOOKUP_MASTER`, `INTEGRATION_REGISTER`, `APPROVAL_MATRIX`, `SCHEMA_REGISTER`, `AUDIT_LOG`, `CHANGE_REGISTER` | `MasterControlFoundation.MASTER_CONTROL_HEADERS`, `registerIdCategory`, `addLookupValue`, `createChangeRequest`, `decideChangeRequest`, `queryAuditLogs` | `ID_CONFIG`, `LOOKUP_MASTER`, `INTEGRATION_REGISTER`, `APPROVAL_MATRIX`, `SCHEMA_REGISTER`, `AUDIT_LOG`, `CHANGE_REGISTER` | `MC-FUNC-06`, `MC-FUNC-07`, `MC-FUNC-08` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-DB-01`**, **`REQ-DB-02`** | Single header row, 7 common audit/version sys cols, `LockService`-protected `BHLS` IDs (`JTRWF` blocked), 10-rule validation, post-write check | `DatabaseService`, `IDService`, `ValidationService`, `MasterControlService` | All 16 canonical sheets | `MC-FUNC-06`, `PH3-UNIT-03`, `PH3-UNIT-04`, `SEC-11` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-SEC-01`**, **`REQ-PUR-02`**, **`REQ-PAY-02`** | Server-side auth on every RPC, immediate revocation, Store≠Purchase segregation, Payroll (`PORTAL_03`) restricted to `GRP_PAYROLL` | `AccessService.authorize`, `MasterControlService.assignGroupMember`, `grantPortalPermission` | `USERS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX` | `MC-FUNC-04`, `MC-FUNC-05`, `MC-FUNC-09`, `SEC-01`..`SEC-09` | **IMPLEMENTED & LOCALLY TESTED** *(Protected Ranges require live Sheet setup)* |
| **`REQ-DRV-01`** | Keep automatic Drive ACL mutations `OFF` (`PREVIEW_ONLY`), exclude `/auth/drive` OAuth scopes | `MasterControlService.previewDriveAcl`, `FileService.previewDriveAclDiff`, [appsscript.json](../../src/portals/00_master_control/appsscript.json) | `ACCESS_CONFIG` | `MC-STAT-01`, `MC-FUNC-08`, `SEC-12` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-UI-01`** | `BHLS-VDBSS-001` colours, typography, non-default dropdowns, `[OK]`/`[!]` badges, slogan, no crane-supplier identity, safe escaping | [tokens.css](../../src/ui_shared/tokens.css), [MasterControlSidebar.html](../../src/portals/00_master_control/MasterControlSidebar.html), [PortalLauncherDialog.html](../../src/portals/00_master_control/PortalLauncherDialog.html) | N/A | `MC-STAT-02`, `PH3-STAT-02` | **IMPLEMENTED & LOCALLY TESTED** *(Brand artwork assets pending `OMD-025`)* |
| **`REQ-WF-01`**, **`REQ-AUD-01`** | Dual-control CR approval/rejection with mandatory rejection reason, anti-self-approval, 13-col `AUDIT_LOG` + 10-col `ACCESS_AUDIT_LOG` masking | `WorkflowService.processDecision`, `AuditService.logEvent`, `logAccessEvent`, `decideChangeRequest` | `APPROVAL_MATRIX`, `CHANGE_REGISTER`, `AUDIT_LOG`, `ACCESS_AUDIT_LOG` | `MC-FUNC-07`, `MC-FUNC-08`, `MC-IND-01`, `SEC-07`, `SEC-10` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-BDR-01`** | Non-destructive backup manifest (`RESTORE_UNTESTED` default) + post-restore `ID_CONFIG` reconciliation (`TRSK-009`) | `MasterControlService.createBackupManifest`, `BackupService` | All 16 sheets (row count inventory) | `MC-FUNC-08`, `PH3-UNIT-07` | **IMPLEMENTED & LOCALLY TESTED** |

---

## 3. STEP B — DETAILED ARCHITECTURE & DESIGN SPECIFICATION

### 3.1 Security & Execution Flow (Every `mcApi_*` Endpoint)
Every UI action flows through a single fail-closed server chain:
1. **UI Layer (`MasterControlSidebar.html` / `PortalLauncherDialog.html`)**: Calls `BalsonsUI.submitAction({ serverFn, payload, requiredFields, buttonEl, onSuccess, onError })`, performing client-only required-field UX checks, generating a UUID `IDEMPOTENCY_KEY`, disabling double-click submission, and escaping returned strings via `BalsonsUI.escapeHtml()`.
2. **RPC Boundary (`Code.gs`)**: Every `mcApi_*` function wraps execution inside `ErrorService.executeSafely(...)`, returning a structured `{ ok, correlationId, code, userMessage, data, fieldErrors }` envelope without throwing raw stack traces.
3. **Server Authorization (`authorizeMc` in `MasterControlService.gs`)**: Loads `ACCESS_CONFIG`, `USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `ROLES`, `PORTAL_ACCESS_MATRIX`, `PORTAL_REGISTER`, and `APPROVAL_MATRIX`, then executes `AccessService.authorize(...)` for `PORTAL_00`, specific `moduleName`, and exact `action` (`VIEW`, `CREATE`, `EDIT`, `ADMINISTER`, `APPROVE`, `REJECT`).
4. **Business & Segregation Rules:**
   - **User Registration (`registerUser`)**: Validates email regex, unique lowercase email, active `PORTAL_REGISTER` foreign key, `IDService` `USR` ID (`BHLS-USR-00002`+), and writes both `ACCESS_AUDIT_LOG` (`GRANT`) and `AUDIT_LOG` (`CREATE`).
   - **User Status Update (`updateUserStatus`)**: Requires mandatory `REASON` text; updates `USERS.USER_STATUS` and appends `GRANT`/`REVOKE` to `ACCESS_AUDIT_LOG`. Effect is immediate (`0s` stale permission cache).
   - **Group Assignment (`assignGroupMember`)**: Validates active `USERS` FK, active `ACCESS_GROUPS` FK, date ordering (`EFFECTIVE_FROM` <= `EFFECTIVE_TO`), and proactively enforces `AccessService.enforceSegregation(...)` so no user can hold active `GRP_STORE` (`BHLS-GRP-006`) and `GRP_PURCHASE` (`BHLS-GRP-007`) concurrently.
   - **Permission Matrix (`grantPortalPermission`)**: Blocks granting `PORTAL_03` access to any group other than `GRP_PAYROLL` (`ERR_PERM_PAYROLL_RESTRICTED`).
   - **Change Request Workflow (`createChangeRequest` / `decideChangeRequest`)**: Creates CRs in `UNDER_REVIEW` status (`BHLS-CR-YY-NNNN`) and routes `APPROVED` / `REJECTED` decisions through `WorkflowService.processDecision`, enforcing role authorization (`BHLS-ROL-002` in `APPROVAL_MATRIX`), disallowing creator self-approval, and mandating non-empty rejection reason.

### 3.2 Module Inventory (12 Master Control Modules Mapped)
1. **User Management**: `listUsers`, `registerUser`, `updateUserStatus`
2. **Access Groups & Memberships**: `seedBaselineData` (11 groups), `assignGroupMember`
3. **Roles & Permission Matrix**: `seedBaselineData` (18 roles + baseline `PORTAL_ACCESS_MATRIX`), `grantPortalPermission`
4. **Central Portal Launcher**: `getLauncherForUser` (`PortalLauncherDialog.html` + Sidebar `Launcher` panel)
5. **System & Access Config / Bootstrap**: `seedBaselineData` (`ACCESS_CONFIG`), `mcApi_bootstrapSuperAdmin`
6. **Central ID Configuration**: `registerIdCategory` (`BHLS-*` enforced, `JTRWF` rejected)
7. **Shared Lookup Governance**: `addLookupValue` (domain+code uniqueness enforced)
8. **Approval Matrix Governance**: Seeded rule `BHLS-APR-00001` (`CHANGE_REQUEST` -> `BHLS-ROL-002`)
9. **Integration & Schema Registry Baseline**: Canonical tables `INTEGRATION_REGISTER` & `SCHEMA_REGISTER` provisioned & monitored by Health metrics (`unhealthyIntegrations`)
10. **Change Control Workflow**: `createChangeRequest`, `decideChangeRequest`
11. **Audit Trail & Access Audit**: `queryAuditLogs`, automated writes to `AUDIT_LOG` & `ACCESS_AUDIT_LOG`
12. **Governance Health, Drive Preview & Backup Manifest**: `getDashboardAndHealth`, `previewDriveAcl`, `createBackupManifest`

### 3.3 Visual Design & UI Compliance (`BHLS-VDBSS-001`)
- Palette tokens in [tokens.css](../../src/ui_shared/tokens.css): `#0097B2` Primary Teal, `#E64646` Red Accent, `#17313A` Ink, `#FFFFFF` Background, `#EAF5F7` Soft Teal, `#D8E2E5` Border, `#62757B` Muted, `Aptos Display` / `Aptos` / `Arial`.
- Zero silent form defaults in `<select id="usr-portal">` (starts cleanly with `-- Select Primary Portal --` blank value requiring explicit choice).
- Dual-coded status indicators (`[OK] AUTHORISED`, `[!] RESTRICTED` / `[!] UNAUTHORISED`) never relying on colour alone.
- Exact slogan footer (`Difficult We Do Easily, Impossible Takes Little Time...!`) and operational title (`BALSONS • HEAVY LIFT & SHIFT • 00 MASTER CONTROL`), with zero crane-supplier brand text.
