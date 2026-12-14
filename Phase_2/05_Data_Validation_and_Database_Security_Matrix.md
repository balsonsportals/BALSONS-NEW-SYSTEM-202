# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 2 — DATA VALIDATION MATRIX & DATABASE SECURITY MATRIX

**Phase:** Phase 2 — Master Database Design  
**Target Gate:** G2 — Database Blueprint Approval  
**Status:** APPROVED (Gate `G2` Approved on 2026-12-14)  
**Governing References:** `BHLS-MDAD-001` (§18–§20), `BHLS-FRD-001` (§6 & §8), `BHLS-PSRS-001` (§4.4 & §7), `BAL-MPB-001 v2.0` (§7.3, §9, §17), `BHLS-MER-001` (§5 Phase 2 Deliverables #7–#8)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## PART A — DATA VALIDATION MATRIX

### 1. Mandatory 10-Category Validation Enforcement (`Doc06` §18)
Every server write executed through `ValidationService` + `DatabaseService` must pass all 10 categories before committing. Any failure rejects the transaction atomically (no partial commit):

| # | Validation Category | Enforced Server Rules | Failure Response Code |
|---|---|---|---|
| 1 | **Required-Field Validation** | All `Required = Yes` and conditional columns (e.g., `EXIT_TIME` at exit, `REJECTION_REASON` on reject, `DUE_DATE` on CAPA) must be non-null and non-blank after trimming. Zero fabricated defaults for essential fields (`Doc03` L302). | `ERR_VAL_REQUIRED` |
| 2 | **Data-Type Validation** | Strict parsing against `TEXT`, `INTEGER`, `DECIMAL`, `DATE` (`YYYY-MM-DD`), `TIME`, `DATETIME` (`ISO-8601`), `BOOLEAN` (`TRUE`/`FALSE`), `ENUM`, `URL`, `JSON`. Identifiers forced to string (`TEXT`). | `ERR_VAL_TYPE` |
| 3 | **Allowed-Value (`ENUM`) Validation** | Rejects values outside controlled enums in the Data Dictionary or active `00.LOOKUP_MASTER` / `04.CATEGORY_MASTER` / `07.AREA_MASTER` entries (never relies on Google Sheets dropdowns alone). | `ERR_VAL_ENUM` |
| 4 | **Unique-ID Validation** | Server generates PK (`IDService` + `LockService`) and verifies zero collision in target sheet before commit; enforces unique natural keys (`GOOGLE_EMAIL`, `ITEM_CODE`, `GSTIN` when present). | `ERR_VAL_UNIQUE_ID` |
| 5 | **Referential-Integrity Validation** | Every foreign key (`EMPLOYEE_ID`, `ITEM_ID`, `PO_ID`, `AREA_ID`, `DOCUMENT_ID`, etc.) must resolve to an existing active record in its authoritative workbook (`REL-001`–`REL-031`). | `ERR_VAL_FK_INVALID` |
| 6 | **Date & Time Validation** | Rejects impossible sequences: `EXIT_TIME < ENTRY_TIME`, `EFFECTIVE_TO < EFFECTIVE_FROM`, `VALID_TO <= VALID_FROM`, `SEPARATION_DATE < DATE_OF_JOINING`, `END_METER < START_METER`, `PLANNED_END < PLANNED_START`. | `ERR_VAL_DATE_ORDER` |
| 7 | **Numeric Range Validation** | Enforces `QUANTITY > 0`, `UNIT_RATE >= 0`, `TAX_RATE` in `0..100`, `PERCENT_COMPLETE` in `0..100`, `HOURS_WORKED` in `(0, 24]`, derived stock balance `>= 0` (`no negative stock`). | `ERR_VAL_RANGE` |
| 8 | **Approval-Authority Validation** | Matches approver's verified `ROLE_ID` and value range against `00.APPROVAL_MATRIX`; enforces `DISALLOW_SELF_APPROVAL = TRUE` and Purchase ≠ Store isolation. | `ERR_PERM_APPROVAL` |
| 9 | **Duplicate Transaction Detection** | Checks `IDEMPOTENCY_KEY` uniqueness and double-submit fingerprints (`PAY_PERIOD_ID + EMPLOYEE_ID`, open `ENTRY_ID` exit already recorded, tool already `ISSUED`). | `ERR_DUP_TXN` |
| 10 | **Record-Status State Machine** | Rejects illegal transitions and modifications to locked/closed states (`CLOSED` pay period, `EXITED` gate record, `APPROVED`/`SUPERSEDED` PO, immutable audit tables). | `ERR_VAL_STATE` |

---

### 2. Controlled Status State Transitions (`Doc06` §18)

| Workbook & Sheet | Allowed Status Lifecycle (`FROM -> TO`) | Locked / Immutable Terminal States |
|---|---|---|
| `01.PERSON_ENTRY` (`ENTRY_STATUS`) | `INSIDE -> EXITED` / `EXCEPTION`; `EXCEPTION -> EXITED` / `CANCELLED` | `EXITED`, `CANCELLED` (corrections only via `GATE_EXCEPTION_LOG`) |
| `01.GATE_PASS_REGISTER` (`PASS_STATUS`) | `OPEN -> PARTIAL_RETURN -> RETURNED`; `OPEN -> OVERDUE -> RETURNED`; `OPEN -> CLOSED_NRGP`; `OPEN -> CANCELLED` | `RETURNED`, `CLOSED_NRGP`, `CANCELLED` |
| `01.CLEARANCE_REGISTER` (`CLEARANCE_STATUS`) | `PENDING -> VERIFIED` / `DENIED` / `EXPIRED` / `UNAVAILABLE_FAIL_CLOSED` | Checkbox never promotes `PENDING -> VERIFIED` without `VERIFIED_BY` + evidence |
| `03.PAY_PERIODS` (`PERIOD_STATUS`) | `OPEN -> PROCESSING -> UNDER_REVIEW -> APPROVED -> CLOSED` | `CLOSED` (rejects all attendance, calculation & adjustment edits) |
| `03.PAYROLL_REGISTER` (`APPROVAL_STATUS`) | `DRAFT -> CALCULATED -> SUBMITTED -> APPROVED -> PAID`; `SUBMITTED -> RETURNED -> CALCULATED` | `PAID` (adjustments only in subsequent period) |
| `04.TOOL_REGISTER` (`TOOL_STATUS`) | `AVAILABLE -> ALLOCATED -> ISSUED -> INSPECTION_PENDING -> AVAILABLE` / `UNDER_REPAIR -> AVAILABLE` / `RETIRED` | `RETIRED` |
| `05.PURCHASE_REQUESTS` (`PR_STATUS`) | `DRAFT -> SUBMITTED -> APPROVED -> PO_CREATED -> CLOSED`; `SUBMITTED -> RETURNED` / `REJECTED` | `REJECTED`, `CLOSED` (`PR` never auto-transitions to `PO`) |
| `05.PURCHASE_ORDERS` (`PO_STATUS`) | `DRAFT -> PENDING_APPROVAL -> APPROVED -> ISSUED -> PARTIAL_DELIVERED -> DELIVERED`; `ISSUED -> SUPERSEDED` (via revision) / `CANCELLED` | `DELIVERED`, `SUPERSEDED`, `CANCELLED` |
| `06.WORK_ORDER_REGISTER` (`WORK_STATUS`) | `PLANNED -> ACTIVE -> COMPLETED`; `ACTIVE <-> ON_HOLD`; `PLANNED -> CANCELLED` | `COMPLETED`, `CANCELLED` (`PLANNED -> ACTIVE` blocked if `PERMIT_REQUIRED=TRUE` & permit inactive) |
| `07.PERMIT_REGISTER` (`PERMIT_STATUS`) | `DRAFT -> SUBMITTED -> APPROVED_ACTIVE -> CLOSED` / `EXPIRED` / `SUSPENDED -> APPROVED_ACTIVE`; `SUBMITTED -> REJECTED` | `CLOSED`, `EXPIRED`, `REJECTED` |
| `07.INCIDENT_REGISTER` (`INVESTIGATION_STATUS`) | `REPORTED -> UNDER_INVESTIGATION -> CAPA_PENDING -> CLOSED` | `CLOSED` (incident narrative immutable; append-only notes only) |
| `09.DOCUMENT_REGISTER` (`DOCUMENT_STATUS`) | `DRAFT -> IN_REVIEW -> APPROVED_ACTIVE -> SUPERSEDED` / `EXPIRED` / `ARCHIVED` | `SUPERSEDED`, `ARCHIVED` |
| `00.CHANGE_REGISTER` (`CR_STATUS`) | `DRAFT -> UNDER_REVIEW -> IMPACT_ASSESSED -> APPROVED -> IMPLEMENTED -> VERIFIED -> CLOSED`; `IMPACT_ASSESSED -> REJECTED` | `REJECTED`, `CLOSED` |

---

### 3. Business Integrity Invariants
- **Store Stock Balance Formula (Never Directly Editable):**
  $$\text{Current Stock}(i, \ell) = \text{Opening}(i, \ell) + \sum \text{Receipts} + \sum \text{Returns}_{\text{usable}} - \sum \text{Issues} + \sum \text{Adjustments}_{\text{signed}}$$
  Direct UI/sheet edits to stock balance cells are blocked via Protected Ranges; negative balances fail with `ERR_VAL_RANGE` unless an explicit approved CR authorises an exception rule (`Doc06` line 492).
- **Payroll Server-Only Computation:** `EARNINGS`, `DEDUCTIONS`, `NET_PAY`, and `OVERTIME_PAY` are calculated exclusively on the server using `PAYROLL_CONFIG` + `SALARY_MASTER` + `ATTENDANCE_INPUT` (`OMD-006`).
- **Audit Immutability:** `ACCESS_AUDIT_LOG`, `AUDIT_LOG`, `HR_CHANGE_LOG`, `PAYROLL_AUDIT`, `STORE_AUDIT`, `PURCHASE_AUDIT`, `OPERATIONS_AUDIT`, `SAFETY_AUDIT`, and `DOCUMENT_AUDIT` permit **append-only inserts by `AuditService`**; updates and deletions are blocked both in Apps Script and Google Sheets Protected Ranges.

---

## PART B — DATABASE SECURITY MATRIX (`Doc06` §20)

### 1. Sheet-Level Classification, Access Boundaries & Protection Controls

| Workbook | Classification Tiers Used | Sheets (`4-Tier Tag`) | Authorised Read Roles (App RBAC) | Authorised Write Mechanism & Roles | Google Sheets & Drive Protection Rule |
|---|---|---|---|---|---|
| `00_MASTER_CONTROL` | `PUBLIC INTERNAL`, `CONFIDENTIAL`, `RESTRICTED` | `PORTAL_REGISTER`, `LOOKUP_MASTER` (`PUBLIC INTERNAL`); `USERS` (`RESTRICTED`); All other 13 sheets (`CONFIDENTIAL`) | `All Active` (read `PUBLIC INTERNAL` lookups via `ConfigService`); `SUPER-ADMIN` (`CONFIDENTIAL`/`RESTRICTED`) | **Apps Script Only** (`SUPER-ADMIN` for config/users/access; `AuditService` append-only) | Owner-only Drive edit on config/user/audit sheets; protected ranges block raw edits (`Auto-Drive ACL = OFF`). |
| `01_GATE_ENTRY` | `INTERNAL`, `CONFIDENTIAL` | `GATE_EXCEPTION_LOG` (`CONFIDENTIAL`); All other 11 sheets (`INTERNAL`) | `Gate Operator`, `Gate Supervisor`, `Portal Manager`, `MANAGEMENT`, `SUPER-ADMIN` | **Apps Script Only** (`Gate Operator`/`Supervisor` entries; `IntegrationService` cache/summary writes) | `CONTRACTOR_ELIGIBILITY_CACHE`, `CLEARANCE_REGISTER`, `GATE_DAILY_SUMMARY` strictly read-only to operators. |
| `02_HR` | `RESTRICTED`, `CONFIDENTIAL`, `INTERNAL` | `EMPLOYEE_MASTER`, `EMPLOYMENT_HISTORY`, `CONTRACTOR_WORKERS`, `EMPLOYEE_DOCUMENTS`, `HR_REQUESTS`, `HR_CHANGE_LOG` (`RESTRICTED`); `CONTRACTOR_MASTER` (`CONFIDENTIAL`); `DEPT`, `DESIG`, `TRAINING`, `QUALIFICATION` (`INTERNAL`) | `HR Manager`, `HR Officer` (`RESTRICTED`); minimised non-PII status shared via `INT-002`–`INT-005` | **Apps Script Only** (`HR Manager` / approved `HR Officer`; `HR_CHANGE_LOG` append-only) | Dedicated Restricted Drive folder `BALSONS/02_HR/` shared **only** with named HR accounts & Super Admin. |
| `03_PAYROLL` | `RESTRICTED` | **All 9 sheets (`RESTRICTED`)** | **Payroll Officer & Approved Payroll Approver ONLY** (General `MANAGEMENT` & `Dept Heads` **DENIED**) | **Apps Script Only** (`Payroll Officer` draft/calc; separate `Payroll Approver` sign-off; `PAYROLL_AUDIT` append-only) | Isolated workbook & `BALSONS/03_PAYROLL/` folder; **zero general user or MIS access** to individual salary rows (`Doc01` L185). |
| `04_STORE` | `PUBLIC INTERNAL`, `INTERNAL`, `CONFIDENTIAL` | `CATEGORY_MASTER`, `LOCATION_MASTER` (`PUBLIC INTERNAL`); `STOCK_ADJUSTMENTS`, `STOCK_RECONCILIATION`, `STORE_AUDIT` (`CONFIDENTIAL`); All other 8 sheets (`INTERNAL`) | `Store Manager`, `Store Operator`, `Viewer`; `Purchase Manager` limited to `ITEM_MASTER`/stock summary (`INT-007`) | **Apps Script Only** (`Store Operator` receipts/issues; `Store Manager` approvals/adjustments; **`Purchase Manager` strictly blocked**) | Protected ranges on `OPENING_STOCK`, `STOCK_ADJUSTMENTS`, `STORE_AUDIT`; Drive ACL separate from Purchase. |
| `05_PURCHASE` | `CONFIDENTIAL`, `INTERNAL` | `DELIVERY_TRACKER` (`INTERNAL`); All other 10 sheets (`CONFIDENTIAL`) | `Purchase Manager`, `Purchase Officer`, `MANAGEMENT` (approvals); **`Store Manager` blocked from quotes/CS** | **Apps Script Only** (`Purchase Officer` PR/Quotes; `Purchase Manager`/Management approvals per `APPROVAL_MATRIX`) | Dedicated `BALSONS/05_PURCHASE/` folder (`CONFIDENTIAL`); Store Manager has zero edit/quote visibility (`Doc01` L228). |
| `06_OPERATIONS` | `INTERNAL`, `CONFIDENTIAL` | `OPERATIONS_AUDIT` (`CONFIDENTIAL`); All other 10 sheets (`INTERNAL`) | `Operations Manager`, `Supervisor`, `Operator`, `Viewer` | **Apps Script Only** (`Supervisor`/`Operator` daily logs; `Operations Manager` WO approvals) | `OPERATIONS_AUDIT` & `OPERATIONS_APPROVALS` locked against manual cell edits. |
| `07_SAFETY` | `PUBLIC INTERNAL`, `INTERNAL`, `CONFIDENTIAL` | `AREA_MASTER` (`PUBLIC INTERNAL`); `SAFETY_CONFIG`, `INCIDENT_REGISTER`, `SAFETY_AUDIT` (`CONFIDENTIAL`); All other 8 sheets (`INTERNAL`) | `Safety Manager`, `Safety Officer`, `Operations` (permit status), `Gate` (clearance status) | **Apps Script Only** (`Safety Officer` logs; `Safety Manager` permit/CAPA closure; `INCIDENT` append-only) | `INCIDENT_REGISTER`, `PERMIT_REGISTER`, `TRAINING_REGISTER` protected against manual overrides. |
| `08_REPORTS_MIS` | `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED` | `PAYROLL_MIS` (`RESTRICTED` — aggregates only); `PURCHASE_MIS`, `MANAGEMENT_DASHBOARD`, `DATA_QUALITY_LOG` (`CONFIDENTIAL`); All other 9 sheets (`INTERNAL`) | `MANAGEMENT`, `Dept Head`, `Reports User`, `Portal Managers` (`PAYROLL_MIS` strictly gated) | **System / `ReportService` & `IntegrationService` Only** (Read-only MIS workbook to human users) | Every sheet in `08_REPORTS_MIS` is **100% read-only** to portal users (`Doc04` L506). |
| `09_DOCUMENT_HUB` | `PUBLIC INTERNAL`, `INTERNAL`, `CONFIDENTIAL` | `DOCUMENT_CATEGORIES` (`PUBLIC INTERNAL`); `DOCUMENT_ACCESS`, `DOCUMENT_APPROVALS`, `DOCUMENT_AUDIT` (`CONFIDENTIAL`); All other 4 sheets (`INTERNAL`) | `Document Admin` + Role-filtered per `DOCUMENT_ACCESS` & `ACCESS_CLASSIFICATION` | **Apps Script Only** (`Document Admin` registers/revisions; approvers per `DOCUMENT_APPROVALS`) | `DOCUMENT_REVISIONS` & `DOCUMENT_AUDIT` append-only; Drive files retain separate folder ACLs (`Auto-ACL = OFF`). |
