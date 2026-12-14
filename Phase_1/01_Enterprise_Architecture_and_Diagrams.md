# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 1 — ENTERPRISE ARCHITECTURE, DIAGRAMS & BACKEND DESIGN

**Phase:** Phase 1 — Enterprise Architecture & Technical Design  
**Target Gate:** G1 — Enterprise Architecture Approval  
**Status:** APPROVED (Gate `G1` Approved on 2026-12-14 — Design Artifact Only, Zero Spreadsheets or Production Code Created)  
**Governing Inputs:** Reconciled Option A Baseline (`Phase_0` Approved at Gate `G0`), `BHLS-FRD-001`, `BHLS-PSRS-001`, `BHLS-VDBSS-001`, `BAL-MPB-001 v2.0`, `BHLS-PGCQAS-001`, `BHLS-MDAD-001`, `BHLS-MER-001`  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. ENTERPRISE ARCHITECTURE OVERVIEW

The BALSONS Enterprise Operating System implements **Option A**: ten independent, BALSONS-owned Google Sheets workbooks (`00_MASTER_CONTROL` plus nine operational portals `01_GATE_ENTRY` through `09_DOCUMENT_HUB`), powered by a modular **Google Apps Script V8** backend engine, **HTML Service** sidebars/dialogs compliant with [Doc03 BHLS-VDBSS-001 Visual Design and Brand Standards v1.0.md](../Doc03%20BHLS-VDBSS-001%20Visual%20Design%20and%20Brand%20Standards%20v1.0.md), structured **Google Drive** storage under manual least-privilege ACLs, and **BALSONS private GitHub + `clasp`** release management.

### Architectural Non-Negotiables Enforced in Phase 1
1. **No standalone web app, Cloudflare Pages frontend, or 11th Sync Hub workbook** unless separately authorised via Change Request (`ADR-001`–`ADR-003`).
2. **No paid Google Workspace dependency** (`ADR-005`): runs on standard Google Accounts without Google Groups API or Admin SDK.
3. **Default-deny server-side authorisation** (`ADR-006`): hidden sheets or client JS never act as security boundaries; blank or unverified identities fail closed.
4. **Automatic Drive permission changes remain `OFF` (`PREVIEW ONLY`)** (`ADR-007`) until all 9 validation gates in [Doc02](../Doc02%20BHLS-PSRS-001%20Platform%20and%20System%20Requirements%20v1.0.md#L291-L305) (§7.4) pass and BALSONS approves activation.
5. **Independent portal data ownership** with non-atomic cross-workbook exchanges coordinated by `IntegrationService` using idempotency keys, receipts, and correlation IDs.

---

## 2. SYSTEM CONTEXT DIAGRAM

```mermaid
flowchart TD
    DesktopUser["Windows Desktop Users (Admin / Managers / Operators)"]
    TabletUser["Tablet Supervisors & Store / Purchase Staff"]
    MobileUser["Android Mobile Gate & Field Operators"]

    subgraph GooglePlatform["BALSONS-Owned Google Environment (No Paid Workspace Assumed)"]
        MasterSheet["00_MASTER_CONTROL Workbook (Sheets UI + Launcher + Admin Sidebars)"]
        PortalSheets["01..09 Operational Portal Workbooks (9 Separate Sheets Files)"]
        AppsScript["Google Apps Script V8 Engine (Core Library + 10 Bound Portal Scripts)"]
        HTMLService["HTML Service UI Layer (BHLS-VDBSS-001 Sidebars & Modal Dialogs)"]
        DriveRepo["Google Drive Repository (BALSONS/00..09 + 99_BACKUP_ARCHIVE)"]
        GoogleAuth["Google Account Identity Context (Empirical Verification Required)"]
    end

    subgraph DevOps["BALSONS Source Control & Release Control"]
        GitRepo["BALSONS Private GitHub Repo (dev / qa / main Branches & Tags)"]
        ClaspCLI["clasp Deployment Pipeline (Dev -> QA -> Production)"]
    end

    DesktopUser -->|"Sheets + Browser Sidebars"| MasterSheet
    DesktopUser -->|"Sheets + Browser Sidebars"| PortalSheets
    TabletUser -->|"Touch Browser / Sheets"| PortalSheets
    MobileUser -->|"Mobile Browser / Gate Entry"| PortalSheets

    MasterSheet <-->|"Menu & Sidebar Triggers"| HTMLService
    PortalSheets <-->|"Menu & Sidebar Triggers"| HTMLService
    HTMLService <-->|"google.script.run RPC"| AppsScript
    AppsScript <-->|"Reads / Locked Batch Writes"| MasterSheet
    AppsScript <-->|"Reads / Locked Batch Writes"| PortalSheets
    AppsScript <-->|"File Refs & Snapshots (Auto-ACL OFF)"| DriveRepo
    GoogleAuth -->|"Executing User Context"| AppsScript

    GitRepo -->|"Reviewed Tagged Releases"| ClaspCLI
    ClaspCLI -->|"Versioned Push (No Prod Secrets)"| AppsScript
```

---

## 3. COMPONENT ARCHITECTURE DIAGRAM

Every bound workbook script follows the exact layered execution chain below. No HTML UI component or spreadsheet trigger may write directly to master or transactional ranges without traversing the **Server Guard Chain**.

```mermaid
flowchart TD
    UI["UI Layer: HTML Service Sidebars & Dialogs (Client Validation Only + Idempotency Token)"]
    SheetsEvent["Sheets Layer: Custom Menus / Approved Installable Triggers"]
    RPC["Public Apps Script Entrypoints (Controller Layer)"]

    subgraph GuardChain["Mandatory Server Guard Chain (Fail-Closed)"]
        IDCheck["1. IdentityService (Verify Actual User; Deny If Blank)"]
        AuthCheck["2. AuthService (Active Account & Session Policy Check)"]
        AccessCheck["3. AccessService (Default-Deny Portal / Group / Role / Action / Scope Check)"]
        ValCheck["4. ValidationService (Schema, Types, Enums, Dates, FK & Duplicate Check)"]
    end

    subgraph CoreServices["Shared Core Application Services (BALSONS_CORE Library)"]
        ConfigSvc["ConfigService (PropertiesService + SYSTEM_CONFIG)"]
        IDSvc["IDService (LockService + BHLS-YY-SEQUENCE)"]
        DbSvc["DatabaseService (Batch getValues/setValues + LockService + Post-Write Verify)"]
        WfSvc["WorkflowService (State Transitions + Approval Authority + Anti-Bypass)"]
        BizSvc["BusinessRuleService (Portal-Specific Calculations & Constraints)"]
        AuditSvc["AuditService (Append-Only AUDIT_LOG + Portal Audit + Correlation ID)"]
        IntSvc["IntegrationService (Logical Sync Hub + Receipts + Retries + Fail-Closed)"]
        RepSvc["ReportService (Snapshot MIS + Refresh Timestamp + Stale Detection)"]
        FileSvc["FileService (DriveApp Refs + Broken-Link Scan; Auto-ACL OFF)"]
        ErrNotif["ErrorService & NotificationService (Safe UI Errors + Technical Logs)"]
    end

    DataStore["Target Data Layer: 00..09 Workbooks + BALSONS/ Drive Folders"]

    UI -->|"google.script.run"| RPC
    SheetsEvent --> RPC
    RPC --> IDCheck --> AuthCheck --> AccessCheck --> ValCheck
    ValCheck --> BizSvc
    ValCheck --> WfSvc
    BizSvc --> IDSvc
    BizSvc --> DbSvc
    WfSvc --> DbSvc
    WfSvc --> AuditSvc
    DbSvc --> AuditSvc
    IntSvc --> DbSvc
    RepSvc --> IntSvc
    FileSvc --> DbSvc
    ConfigSvc --> GuardChain
    ConfigSvc --> CoreServices
    CoreServices -->|"On Error"| ErrNotif
    DbSvc <--> DataStore
    FileSvc <--> DataStore
    AuditSvc --> DataStore
```

---

## 4. TEN-WORKBOOK ARCHITECTURE & WORKBOOK RELATIONSHIP DIAGRAM

```mermaid
flowchart LR
    MC["00_MASTER_CONTROL (Users, Groups/Roles, Perms, ID_CONFIG, Lookups, Schema, Central Audit)"]
    GE["01_GATE_ENTRY"]
    HR["02_HR (Employee Master Owner)"]
    PAY["03_PAYROLL (Restricted Compensation)"]
    STR["04_STORE (Stock & Tools)"]
    PUR["05_PURCHASE (Procurement)"]
    OPS["06_OPERATIONS (Work & Equipment)"]
    SAF["07_SAFETY (Permits & Incidents)"]
    MIS["08_REPORTS_MIS (Consolidated MIS)"]
    DOC["09_DOCUMENT_HUB (Document Metadata)"]
    DRV["Google Drive BALSONS/ (Actual Files & Backups)"]

    MC -->|"Identity, RBAC, Config, Lookups"| GE
    MC -->|"Identity, RBAC, Config, Lookups"| HR
    MC -->|"Identity, RBAC, Config, Lookups"| PAY
    MC -->|"Identity, RBAC, Config, Lookups"| STR
    MC -->|"Identity, RBAC, Config, Lookups"| PUR
    MC -->|"Identity, RBAC, Config, Lookups"| OPS
    MC -->|"Identity, RBAC, Config, Lookups"| SAF
    MC -->|"Identity, RBAC, Config, Lookups"| MIS
    MC -->|"Identity, RBAC, Config, Lookups"| DOC

    HR -->|"Employee Identity & Active Eligibility"| GE
    HR -->|"Authorised Employee Data"| PAY
    HR -->|"Employee IDs (Doc02)"| STR
    HR -->|"Workforce Info"| OPS
    HR -->|"Employee IDs"| SAF

    SAF -->|"Safety Clearance Status (Fail-Closed)"| GE
    SAF -->|"Approved Permit & Safety Status"| OPS
    OPS -->|"Work Package & Area Refs"| SAF

    PUR -->|"Approved PO Refs"| STR
    STR -->|"Item & Stock Refs"| PUR
    STR -->|"Inward & Movement Refs"| GE

    GE -->|"Non-Restricted Summaries"| MIS
    HR -->|"HR Summaries"| MIS
    PAY -->|"Aggregate Cost Only (No Individual Salary)"| MIS
    STR -->|"Stock & Tool Summaries"| MIS
    PUR -->|"Procurement Summaries"| MIS
    OPS -->|"Operational Summaries"| MIS
    SAF -->|"Safety Summaries"| MIS

    DOC -->|"Controlled Doc & Revision Refs (INT-013)"| MC
    DOC -->|"Doc Refs"| GE
    DOC -->|"Doc Refs"| HR
    DOC -->|"Doc Refs"| PAY
    DOC -->|"Doc Refs"| STR
    DOC -->|"Doc Refs"| PUR
    DOC -->|"Doc Refs"| OPS
    DOC -->|"Doc Refs"| SAF
    DOC -->|"Doc Refs"| MIS
    DOC <-->|"Drive File IDs & Verification"| DRV
```

---

## 5. DATABASE OWNERSHIP & PORTAL DEPENDENCY MATRICES

### 5.1 Database Ownership Matrix (`Master Prompt` §13)

| Workbook | Authoritative Entities Owned (Write Master) | Permitted Read Consumers | Strict Ownership Guardrail |
|---|---|---|---|
| `00_MASTER_CONTROL` | `USERS`, `ACCESS_GROUPS`/`ROLES`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX`/`PERMISSIONS`, `PORTAL_REGISTER`, `ID_CONFIG`, `LOOKUP_MASTER`, `INTEGRATION_REGISTER`, `APPROVAL_MATRIX`, `SCHEMA_REGISTER`, Central `AUDIT_LOG`, `CHANGE_REGISTER` | `01`–`09` (read-only auth/config/lookup calls; ordinary users blocked from config edits) | Never stores operational transactions (`Gate`, `HR`, `Payroll`, `Store`, etc.). |
| `01_GATE_ENTRY` | `PERSON_ENTRY`, `VISITOR_REGISTER`, `VEHICLE_REGISTER`, `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, `TOOL_EQUIPMENT_MOVEMENT`, `CLEARANCE_REGISTER`, `GATE_EXCEPTION_LOG`, `GATE_DAILY_SUMMARY` *(Contractor ownership pending `OMD-003`)* | `08_REPORTS_MIS`, `04_STORE` (inward receipt refs) | Cannot mint or override HR status or Safety clearance; fails closed if HR/Safety unavailable. |
| `02_HR` | `EMPLOYEE_MASTER` (Restricted), `EMPLOYMENT_HISTORY`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER`, `EMPLOYEE_DOCUMENTS`, `TRAINING_RECORDS`, `QUALIFICATION_RECORDS`, `HR_REQUESTS`, `HR_CHANGE_LOG` *(+ Contractors if `OMD-003` Option A)* | `01_GATE_ENTRY`, `03_PAYROLL`, `04_STORE`, `06_OPERATIONS`, `07_SAFETY`, `08_REPORTS_MIS` (minimised views) | Only HR modifies employee status; separated employees are never deleted. |
| `03_PAYROLL` | `PAYROLL_CONFIG`, `PAY_PERIODS`, `ATTENDANCE_INPUT`, `SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYROLL_ADJUSTMENTS`, `PAYROLL_APPROVALS`, `PAYSLIP_REGISTER`, `PAYROLL_AUDIT` (Restricted) | Restricted Payroll officers only (`08_REPORTS_MIS` receives only non-individual aggregates if approved) | General management & other portals cannot read individual salary or bank fields. |
| `04_STORE` | `ITEM_MASTER`, `CATEGORY_MASTER`, `LOCATION_MASTER`, `OPENING_STOCK`, `STOCK_RECEIPTS`, `STOCK_ISSUES`, `STOCK_RETURNS`, `STOCK_ADJUSTMENTS`, `TOOL_REGISTER`, `TOOL_ALLOCATION`, `TOOL_ISSUE_RETURN`, `STOCK_RECONCILIATION`, `STORE_AUDIT` | `05_PURCHASE` (item/stock), `01_GATE_ENTRY` (inward/movement refs), `08_REPORTS_MIS` | Stock balances are transaction-derived only; Store Manager ≠ Purchase Manager. |
| `05_PURCHASE` | `VENDOR_MASTER`, `PURCHASE_REQUESTS`, `PR_ITEMS`, `QUOTATION_REGISTER`, `QUOTATION_ITEMS`, `COMPARATIVE_STATEMENT`, `PURCHASE_ORDERS`, `PO_ITEMS`, `DELIVERY_TRACKER`, `PURCHASE_APPROVALS`, `PURCHASE_AUDIT` (Confidential) | `04_STORE` (approved PO delivery refs), `08_REPORTS_MIS` | Purchase Requests never auto-convert to approved POs; commercial quotes isolated from Store. |
| `06_OPERATIONS` | `EQUIPMENT_MASTER`, `EQUIPMENT_STATUS`, `EQUIPMENT_DEPLOYMENT`, `WORK_ORDER_REGISTER`, `WORK_ORDER_TASKS`, `DAILY_PROGRESS`, `MANPOWER_DEPLOYMENT`, `EQUIPMENT_LOG`, `DOWNTIME_REGISTER`, `OPERATIONS_APPROVALS`, `OPERATIONS_AUDIT` | `07_SAFETY` (work packages/areas), `08_REPORTS_MIS` | Area/equipment enums strictly follow validated BALSONS master definitions. |
| `07_SAFETY` | `SAFETY_CONFIG`, `AREA_MASTER`, `SAFETY_INSPECTIONS`, `HAZARD_REGISTER`, `INCIDENT_REGISTER`, `NEAR_MISS_REGISTER`, `TOOLBOX_TALKS`, `TRAINING_REGISTER`, `PPE_REGISTER`, `PERMIT_REGISTER`, `CORRECTIVE_ACTIONS`, `SAFETY_AUDIT` | `01_GATE_ENTRY` (eligibility/clearance status), `06_OPERATIONS` (permit/safety holds), `08_REPORTS_MIS` | Incidents retained immutably; clearances never fabricated or defaulted to approved. |
| `08_REPORTS_MIS` | `REPORT_CONFIG`, `SOURCE_REGISTER`, `SYNC_REGISTER`, `DAILY_GATE_MIS`, `HR_MIS`, `PAYROLL_MIS` (aggregate only), `STORE_MIS`, `PURCHASE_MIS`, `OPERATIONS_MIS`, `SAFETY_MIS`, `MANAGEMENT_DASHBOARD`, `REPORT_RUN_LOG`, `DATA_QUALITY_LOG` | Authorised management & MIS viewers | Read-only consumer of snapshots; never an alternate master DB; always tags refresh time & stale flags. |
| `09_DOCUMENT_HUB` | `DOCUMENT_REGISTER`, `DOCUMENT_CATEGORIES`, `DOCUMENT_REVISIONS`, `DOCUMENT_ACCESS`, `DOCUMENT_DISTRIBUTION`, `DOCUMENT_EXPIRY`, `DOCUMENT_APPROVALS`, `DOCUMENT_AUDIT` | Authorised portals (`00`–`08`) | Stores metadata & Drive File IDs only; Drive holds actual binaries; revisions never overwrite history. |

### 5.2 Portal Dependency Matrix & Build-Sequence Interface Contract

| Portal | Upstream Hard Dependencies | Downstream Dependents | Phase 4 Build Strategy (`OMD-024`) |
|---|---|---|---|
| `00_MASTER_CONTROL` | Google Account identity + `BALSONS_CORE` library | All portals (`01`–`09`) | Built **First** (Foundation + Master Control). |
| `01_GATE_ENTRY` | `00_MASTER_CONTROL`; runtime eligibility from `02_HR` & `07_SAFETY`; inward refs from `04_STORE` | `04_STORE`, `08_REPORTS_MIS` | If built before `02_HR` (`Doc07` order), uses strict fail-closed `IntegrationService` interface stub backed by HR contract; zero direct coupling to HR internal tabs. *(Or swap `02_HR` before `01_GATE_ENTRY` per `OMD-024`.)* |
| `02_HR` | `00_MASTER_CONTROL`, `09_DOCUMENT_HUB` (optional file ref) | `01_GATE_ENTRY`, `03_PAYROLL`, `04_STORE`, `06_OPERATIONS`, `07_SAFETY`, `08_REPORTS_MIS` | Core workforce master; zero circular write dependencies. |
| `03_PAYROLL` | `00_MASTER_CONTROL`, `02_HR` | `08_REPORTS_MIS` (restricted aggregates) | Strictly depends on `02_HR`; isolated Drive ACLs. |
| `04_STORE` | `00_MASTER_CONTROL`, `02_HR` (employee custody), `05_PURCHASE` (PO receipt linkage) | `05_PURCHASE`, `01_GATE_ENTRY`, `08_REPORTS_MIS` | Uses controlled PO-reference interface wired in Phase 5 (`04` can test with seeded QA PO fixtures during Phase 4). |
| `05_PURCHASE` | `00_MASTER_CONTROL`, `04_STORE` (item catalogue) | `04_STORE`, `08_REPORTS_MIS` | Directly consumes `04_STORE` `ITEM_MASTER` built just prior. |
| `06_OPERATIONS` | `00_MASTER_CONTROL`, `02_HR` (manpower), `07_SAFETY` (permit status) | `07_SAFETY`, `08_REPORTS_MIS` | Permit check uses fail-closed interface until `07_SAFETY` completes in Phase 4/5. |
| `07_SAFETY` | `00_MASTER_CONTROL`, `02_HR`, `06_OPERATIONS` (area/work order refs) | `01_GATE_ENTRY`, `06_OPERATIONS`, `08_REPORTS_MIS` | Links cleanly to `02_HR` and `06_OPERATIONS` already built. |
| `08_REPORTS_MIS` | `00_MASTER_CONTROL` + all `01`–`07` portals | Management / Department Heads | Built after `01`–`07` schemas/APIs exist, enabling live snapshot verification. |
| `09_DOCUMENT_HUB` | `00_MASTER_CONTROL`, Google Drive tree | `00`–`08` | Built last in Phase 4; links retrofitted/verified across portals in Phase 5. |

---

## 6. APPLICATION ENGINE ARCHITECTURE (APPS SCRIPT V8)

### 6.1 Project Packaging Model (`OMD-015` Recommended Architecture)
- **Shared Core Library (`BALSONS_CORE`):** Single versioned Apps Script project deployed inside BALSONS's owner account containing the 14 platform-wide service namespaces (`ConfigService`, `IdentityService`, `AuthService`, `AccessService`, `ValidationService`, `DatabaseService`, `IDService`, `WorkflowService`, `AuditService`, `IntegrationService`, `ReportService`, `FileService`, `ErrorService`, `NotificationService`) plus shared `BHLS-VDBSS-001` HTML/CSS/JS partials.
- **10 Thin Container-Bound Portal Projects:** Each of the 10 spreadsheets (`00`–`09`) has its own container-bound Apps Script project containing:
  - `onOpen` menu setup & `PortalEntrypoints.gs` (thin public RPC wrappers delegating immediately to `BALSONS_CORE` + portal `BusinessRuleService`).
  - Portal-specific business logic (`*Service.gs`), portal triggers, and portal HTML sidebar/dialog templates.
  - Workbook IDs stored per environment in `PropertiesService.getScriptProperties()` (never hardcoded production IDs in Git source).
- *Alternative Contingency (`OMD-015` Option B):* If Phase 1/3 cold-start benchmarks show Apps Script library invocation latency exceeds sidebar responsiveness targets, a build script in the private GitHub repo compiles shared modules cleanly into each of the 10 `clasp` build directories—preserving single-source maintenance with zero runtime library overhead.

### 6.2 Canonical 14 Backend Modules & Responsibilities

| # | Module | Exact Responsibility | Key Technical Controls |
|---|---|---|---|
| 1 | `ConfigService` | Reads environment config (`ScriptProperties`), `SYSTEM_CONFIG`, `PORTAL_REGISTER`, `LOOKUP_MASTER` | Caches immutable lookups briefly via `CacheService` (short TTL); never caches access revocations across critical ops. |
| 2 | `IdentityService` | Resolves executing Google identity & normalises email/account token | Tests exact execution context; **returns fail-closed error on blank/unverified identity**. |
| 3 | `AuthService` | Verifies active user record in `00_MASTER_CONTROL.USERS`, account status, Super Admin bootstrap rules | Blocks `INACTIVE` / `SUSPENDED` / unregistered accounts immediately. |
| 4 | `AccessService` | Evaluates default-deny portal, logical group, role, action (`View`..`Administer`), and record-scope permissions | Server-side re-evaluation on every public RPC; blocks Purchase/Store crossover and Payroll leaks. |
| 5 | `ValidationService` | Enforces required fields, data types, allowed enums, date ordering, numeric bounds, FK existence, and duplicate checks | Rejects transaction atomically before any sheet write occurs. |
| 6 | `DatabaseService` | Controlled wrapper over `SpreadsheetApp` (`getValues`, `setValues`, header-index mapping by column name, `LockService`) | Never indexes columns by hardcoded fragile numbers alone; validates schema header row; verifies written row after `flush()`. |
| 7 | `IDService` | Generates `BHLS-YY-SEQUENCE` IDs using `ID_CONFIG` | Acquires `LockService.getScriptLock()`, checks last sequence + target sheet uniqueness, writes incremented counter atomically before release. |
| 8 | `WorkflowService` | Executes 7-step lifecycle transitions, verifies approver authority in `APPROVAL_MATRIX`, records 6 approval fields | Prevents state skipping or self-approval of own request where prohibited. |
| 9 | `BusinessRuleService` | Portal-specific calculations (derived Store balances, Payroll formulas, RGP overdue logic, PO totals) | Pure testable functions separated from Sheet I/O for offline unit testing. |
| 10 | `AuditService` | Writes append-only 13-field `AUDIT_LOG` & portal `*_AUDIT` records with `CORRELATION_ID` | Masks/excludes passwords, tokens, and unnecessary PII; blocks row modification/deletion. |
| 11 | `IntegrationService` | Logical Sync Hub (`INT-001`–`INT-013`), event envelopes, idempotency cache/log, retries, reconciliation | Never silently overwrites master records; forces fail-closed state on stale/missing safety/HR eligibility. |
| 12 | `ReportService` | Pulls approved snapshots into `08_REPORTS_MIS`, stamps `REPORT_RUN_LOG`, flags stale inputs in `DATA_QUALITY_LOG` | Enforces reporting period + last successful refresh banner; strips restricted Payroll lines. |
| 13 | `FileService` | Resolves/validates `DriveApp` File IDs, enforces upload MIME/size allowlist, scans broken references | **Automatic Drive ACL mutation strictly OFF** (`PREVIEW ONLY` mode only). |
| 14 | `ErrorService` & `NotificationService` | Assigns `CORRELATION_ID`, maps internal exceptions to safe user messages, logs full stack/context to failure logs, sends approved notifications | Never leaks stack traces, spreadsheet IDs, or private configs to ordinary user dialogs. |

### 6.3 Write Safety, Concurrency & Idempotency Standard
1. **Client Idempotency Key:** Every form submit in HTML Service generates a UUID `idempotencyKey` when opened/submitted and disables the submit button while pending.
2. **Server Lock & Duplicate Guard:** Critical writes acquire `LockService.getScriptLock().waitLock(15000)`, check recent `idempotencyKey` / `CORRELATION_ID` logs, validate inputs against live sheet state, generate `RECORD_ID` via `IDService`, batch-write row + audit row, call `SpreadsheetApp.flush()`, and read back/verify the written row before releasing the lock.
3. **Non-Atomic Cross-Workbook Protocol:** If Workbook A commits and Workbook B fails during a multi-workbook flow, Workbook A records `SYNC_STATUS = PENDING_RETRY` / `FAILED` in `SYNC_REGISTER` and `INTEGRATION_REGISTER` rather than rolling back blindly or silently pretending both succeeded.

---

## 7. ERROR HANDLING, LOGGING & TRIGGER GOVERNANCE

### 7.1 Standardised Error Taxonomy
Every server function returns a uniform JSON envelope to HTML Service:
`{ ok: boolean, correlationId: string, code: string, userMessage: string, data?: object, fieldErrors?: object }`

| Error Code Prefix | Category | Example Condition | User-Facing Behavior | Technical Log Action |
|---|---|---|---|---|
| `ERR_AUTH_*` | Identity / Session | Blank email, unregistered user, inactive status | Clear message: *"Access denied: active BALSONS account could not be verified."* | Log masked identity state + portal + correlation ID to `AUDIT_LOG` (`RESULT=FAILURE`). |
| `ERR_PERM_*` | Authorisation | Role/group lacks action or portal permission | *"You do not have permission to perform this action."* | Log actor, portal, action, target record ID to `AUDIT_LOG`. |
| `ERR_VAL_*` | Input Validation | Missing required field, invalid enum, bad FK, negative stock | Inline field-level error highlights; preserve user form inputs (never wipe form!). | Log validation code only (no raw secrets/PII). |
| `ERR_DUP_*` | Duplicate / Idempotency | Double-click retry or duplicate primary key | Return original confirmation or warning: *"This transaction was already submitted."* | Log correlation ID + idempotency match. |
| `ERR_LOCK_*` | Concurrency Timeout | `LockService` busy >15s under peak load | *"System is busy processing another update. Please retry in a few seconds."* | Log contention metric + portal + function name. |
| `ERR_SYNC_*` | Cross-Portal / Fail-Closed | HR or Safety source stale/unreachable during gate check | *"Clearance blocked: live eligibility source could not be verified."* | Log failed `INT-*` interface to `SYNC_REGISTER` & `DATA_QUALITY_LOG`. |
| `ERR_SYS_*` | Unexpected Exception | Apps Script runtime or quota failure | *"An unexpected system error occurred. Reference: [CORRELATION_ID]."* | Log full stack trace internally to technical error log; notify admin if trigger failure. |

### 7.2 Trigger Governance Standards (`Doc02` §5.3)
Every installable time-driven or spreadsheet trigger must be registered in `SYSTEM_CONFIG` / Trigger Inventory with: (1) Trigger ID, (2) Owning Workbook, (3) Named BALSONS Trigger-Owner Account, (4) Exact Function Name, (5) Schedule / Event Type, (6) Max Expected Runtime, (7) Retry / Dead-Letter Recovery Step, and (8) Failure Alert Recipient. **Simple triggers (`onEdit`/`onOpen`) must never perform cross-workbook reads or sensitive writes** due to Apps Script authorization restrictions.

---

## 8. HTML SERVICE & `BHLS-VDBSS-001` UI ARCHITECTURE

1. **Shell Pattern (`Doc03` §5):** Every portal sidebar/dialog uses a shared HTML template header injecting: BALSONS identity (`BALSONS HEAVY LIFT & SHIFT`), active portal badge, verified user context (`Name • Role`), connectivity status pill, and navigation tabs (`Dashboard`, `Registers`, `Transactions`, `Reports`, `Settings` — permission-filtered).
2. **Design Token Enforcement (`Doc03` §3–§4):**
   - `--bhls-teal: #0097B2` (Primary actions, active nav, header accent)
   - `--bhls-red: #E64646` (Alerts, critical badges, destructive `DELETE / REVOKE` with confirmation)
   - `--bhls-ink: #17313A`, `--bhls-bg: #FFFFFF`, `--bhls-soft-teal: #EAF5F7`, `--bhls-border: #D8E2E5`, `--bhls-muted: #62757B`
   - Default theme: **Premium Light** (`OMD-026`). Typography: `Aptos Display` / `Aptos` / `Arial` sans-serif fallback pending license check (`OMD-025`).
3. **Responsive & Mobile Rules (`Doc02` §14, `Doc03` §11):**
   - Sidebars use single-column flex/grid cards (`>= 44px` touch targets), zero hover-only actions, explicit required-field markers (`*`), **zero silent business defaults** (`Doc03` line 302), status pills pairing colour + icon/text (`Doc03` line 87), and paginated/filtered data views.
   - **Android Mobile Caveat (`RSK-003` / `ASM-006`):** Because native Android Google Sheets mobile apps restrict HTML Service sidebars/custom menus compared to desktop/mobile Chrome browsers, Phase 1 flags empirical mobile browser vs Android Sheets app testing as a mandatory **Phase 1/3 verification gate** before designing `01_GATE_ENTRY` mobile workflows.
