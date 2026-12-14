# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 2 — COMPLETE DATA DICTIONARY: WORKBOOKS 07 TO 09 (33 SHEETS)

**Phase:** Phase 2 — Master Database Design  
**Target Gate:** G2 — Database Blueprint Approval  
**Status:** APPROVED (Gate `G2` Approved on 2026-12-14 — Logical Schema Only)  
**Scope:** Complete Field-Level Definitions for `07_SAFETY` (12), `08_REPORTS_MIS` (13), and `09_DOCUMENT_HUB` (8)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## COMMON SYSTEM COLUMN BLOCK (`SYS_COLS`)
Appended to every master/operational sheet (excluding append-only audit logs): `RECORD_STATUS`, `CREATED_AT`, `CREATED_BY`, `UPDATED_AT`, `UPDATED_BY`, `SOURCE_PORTAL`, `SCHEMA_VERSION` (`Doc06` §3.2).

---

## WORKBOOK 07 — `07_SAFETY` (12 SHEETS)

### 07.1 `SAFETY_CONFIG` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SAFETY_CONFIG_KEY` | `TEXT` | Yes | PK | Setting key (`INDUCTION_VALIDITY_DAYS`, `PERMIT_MAX_HOURS`, `PPE_CYCLE_DAYS`) |
| `SAFETY_CONFIG_VALUE` | `TEXT` | Yes | — | Approved threshold/rule (`OMD-004`) |
| `DESCRIPTION` | `TEXT` | Yes | — | Operational explanation |
| `APPROVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Safety Head / Management |
*+ `SYS_COLS`*

### 07.2 `AREA_MASTER` (Classification: `PUBLIC INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `AREA_ID` | `TEXT` | Yes | PK | `BHLS-ARE-NNNN` |
| `AREA_CODE` | `TEXT` | Yes | UNIQUE | Site zone code (`JTRWF-BAY1`, etc.) |
| `AREA_NAME` | `TEXT` | Yes | — | Work zone name |
| `HAZARD_LEVEL` | `ENUM` | Yes | — | `LOW` / `MEDIUM` / `HIGH` / `CRITICAL` |
| `PERMIT_MANDATORY` | `BOOLEAN` | Yes | — | `TRUE` if Permit-to-Work required |
| `AREA_INCHARGE_ID` | `TEXT` | As applicable | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Responsible supervisor |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 07.3 `SAFETY_INSPECTIONS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `INSPECTION_ID` | `TEXT` | Yes | PK | `BHLS-INS-YY-NNNNN` |
| `INSPECTION_DATE` | `DATETIME` | Yes | — | Inspection timestamp |
| `AREA_ID` | `TEXT` | Yes | FK -> `AREA_MASTER.AREA_ID` | Valid area |
| `INSPECTION_TYPE` | `ENUM` | Yes | — | `DAILY_WALKTHROUGH` / `CRANE_LIFTING` / `ELECTRICAL` / `FIRE` / `PPE_AUDIT` / `HOUSEKEEPING` |
| `INSPECTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Safety officer |
| `FINDINGS_SUMMARY` | `TEXT` | Yes | — | Observed conditions |
| `SCORE_OR_RATING` | `ENUM` | Yes | — | `SATISFACTORY` / `NEEDS_IMPROVEMENT` / `UNSAFE_STOP_WORK` |
| `EVIDENCE_DRIVE_ID` | `TEXT` | As applicable | — | Inspection checklist/photo in `BALSONS/07_SAFETY/` |
*+ `SYS_COLS`*

### 07.4 `HAZARD_REGISTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `HAZARD_ID` | `TEXT` | Yes | PK | `BHLS-HAZ-YY-NNNNN` |
| `IDENTIFIED_DATE` | `DATETIME` | Yes | — | Detection timestamp |
| `AREA_ID` | `TEXT` | Yes | FK -> `AREA_MASTER.AREA_ID` | Valid zone |
| `HAZARD_CATEGORY` | `ENUM` | Yes | — | `LIFTING_RIGGING` / `HEIGHT` / `ELECTRICAL` / `HOT_WORK` / `TRAFFIC` / `MATERIAL_STACK` / `OTHER` |
| `DESCRIPTION` | `TEXT` | Yes | — | Hazard detail |
| `RISK_LEVEL` | `ENUM` | Yes | — | `LOW` / `MEDIUM` / `HIGH` / `CRITICAL` |
| `REPORTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Reporter |
| `HAZARD_STATUS` | `ENUM` | Yes | — | `OPEN` / `MITIGATED` / `VERIFIED_CLOSED` |
*+ `SYS_COLS`*

### 07.5 `INCIDENT_REGISTER` (Classification: `CONFIDENTIAL` — Exact `Doc06` §12; History Immutable)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `INCIDENT_ID` | `TEXT` | Yes | PK | `BHLS-INC-YY-NNNNN` |
| `INCIDENT_DATE` | `DATETIME` | Yes | — | Actual incident timestamp |
| `AREA_ID` | `TEXT` | Yes | FK -> `AREA_MASTER.AREA_ID` | Valid area |
| `INCIDENT_TYPE` | `ENUM` | Yes | — | `FIRST_AID` / `MEDICAL_TREATMENT` / `LTI` / `PROPERTY_DAMAGE` / `FIRE` / `ENVIRONMENTAL` / `FATAL` |
| `DESCRIPTION` | `TEXT` | Yes | — | Factual narrative (corrections append-only; never erased) |
| `REPORTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Reporter |
| `IMMEDIATE_ACTION` | `TEXT` | As applicable | — | First-response containment |
| `INVESTIGATION_STATUS` | `ENUM` | Yes | — | `REPORTED` / `UNDER_INVESTIGATION` / `CAPA_PENDING` / `CLOSED` |
| `CLOSURE_DATE` | `DATE` | When closed | — | Must have closed CAPAs & verified sign-off |
| `SEVERITY` | `ENUM` | Yes | — | `MINOR` / `MODERATE` / `MAJOR` / `CRITICAL` |
| `EVIDENCE_DRIVE_ID` | `TEXT` | As applicable | — | Evidence file in `BALSONS/07_SAFETY/` |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 07.6 `NEAR_MISS_REGISTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `NEAR_MISS_ID` | `TEXT` | Yes | PK | `BHLS-NMR-YY-NNNNN` |
| `EVENT_DATE` | `DATETIME` | Yes | — | Event timestamp |
| `AREA_ID` | `TEXT` | Yes | FK -> `AREA_MASTER.AREA_ID` | Valid area |
| `DESCRIPTION` | `TEXT` | Yes | — | Unsafe act/condition prevented |
| `REPORTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Reporter |
| `POTENTIAL_SEVERITY` | `ENUM` | Yes | — | `LOW` / `MEDIUM` / `HIGH` / `CRITICAL` |
| `STATUS` | `ENUM` | Yes | — | `LOGGED` / `ACTIONED` / `CLOSED` |
*+ `SYS_COLS`*

### 07.7 `TOOLBOX_TALKS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `TBT_ID` | `TEXT` | Yes | PK | `BHLS-TBT-YY-NNNNN` |
| `TBT_DATE` | `DATE` | Yes | — | Briefing date |
| `AREA_ID` | `TEXT` | Yes | FK -> `AREA_MASTER.AREA_ID` | Work area |
| `WORK_ORDER_ID` | `TEXT` | As applicable | FK -> `06.WORK_ORDER_REGISTER.WORK_ORDER_ID` | Linked job |
| `TOPIC` | `TEXT` | Yes | — | Safety topic covered |
| `CONDUCTED_BY` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Supervisor / Safety officer |
| `ATTENDEE_IDS_JSON` | `JSON` | Yes | — | Verified array of `EMPLOYEE_ID` / `CONTRACTOR_WORKER_ID` |
| `ATTENDEE_COUNT` | `INTEGER` | Calculated | — | Length of verified attendee array |
*+ `SYS_COLS`*

### 07.8 `TRAINING_REGISTER` (Classification: `INTERNAL` — Pending `OMD-004`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SAFETY_TRN_ID` | `TEXT` | Yes | PK | `BHLS-STRN-YY-NNNNN` |
| `PERSON_TYPE` | `ENUM` | Yes | — | `EMPLOYEE` / `CONTRACTOR_WORKER` |
| `PERSON_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER` or `02.CONTRACTOR_WORKERS` | Verified worker |
| `TRAINING_MODULE` | `ENUM` | Yes | — | `SAFETY_INDUCTION` / `WORK_AT_HEIGHT` / `RIGGER_SIGNAL` / `HOT_WORK` / `ELECTRICAL` / `FIRE_FIGHTING` |
| `TRAINING_DATE` | `DATE` | Yes | — | Completion date |
| `EXPIRY_DATE` | `DATE` | Yes | — | Must be `>= TRAINING_DATE`; gate clearance fails if expired |
| `CLEARANCE_RESULT` | `ENUM` | Yes | — | `ELIGIBLE` / `FAILED` / `EXPIRED` / `REVOKED` (never auto-defaulted) |
| `TRAINER_NAME` | `TEXT` | Yes | — | Certified trainer |
| `EVIDENCE_DRIVE_ID` | `TEXT` | As required | — | Attendance/certificate scan (`never fabricated`, `Doc01` L270) |
*+ `SYS_COLS`*

### 07.9 `PPE_REGISTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PPE_ISSUE_ID` | `TEXT` | Yes | PK | `BHLS-PPE-YY-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Recipient (`INT-005`) |
| `PPE_TYPE` | `ENUM` | Yes | — | `HELMET` / `SAFETY_SHOES` / `HARNESS` / `GOGGLES` / `GLOVES` / `HI_VIS` / `EAR_PLUGS` |
| `ISSUE_DATE` | `DATE` | Yes | — | Issue date |
| `NEXT_INSPECTION_OR_EXPIRY` | `DATE` | As applicable | — | Replacement/inspection due date |
| `CONDITION_STATUS` | `ENUM` | Yes | — | `ISSUED_GOOD` / `INSPECTED_OK` / `DAMAGED_REPLACE` / `RETURNED` |
| `ISSUED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Safety / Store issuer |
*+ `SYS_COLS`*

### 07.10 `PERMIT_REGISTER` (Classification: `INTERNAL` — Permit-to-Work Authority Enforced)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PERMIT_ID` | `TEXT` | Yes | PK | `BHLS-PTW-YY-NNNNN` |
| `PERMIT_TYPE` | `ENUM` | Yes | — | `GENERAL` / `HEAVY_LIFT` / `WORK_AT_HEIGHT` / `HOT_WORK` / `CONFINED_SPACE` / `ELECTRICAL_ISOLATION` |
| `WORK_ORDER_ID` | `TEXT` | As applicable | FK -> `06.WORK_ORDER_REGISTER.WORK_ORDER_ID` | Linked operation (`INT-010`) |
| `AREA_ID` | `TEXT` | Yes | FK -> `AREA_MASTER.AREA_ID` | Valid area |
| `REQUESTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Site supervisor |
| `VALID_FROM` | `DATETIME` | Yes | — | Permit start |
| `VALID_TO` | `DATETIME` | Yes | — | Must be `> VALID_FROM` |
| `HAZARDS_CHECKED_JSON` | `JSON` | Yes | — | Verified safety preconditions |
| `PERMIT_STATUS` | `ENUM` | Yes | — | `DRAFT` / `SUBMITTED` / `APPROVED_ACTIVE` / `SUSPENDED` / `EXPIRED` / `CLOSED` / `REJECTED` |
| `APPROVED_BY` | `TEXT` | At approval | FK -> `00.USERS.USER_ID` | Authorised Safety approver (`APPROVAL_MATRIX`) |
| `APPROVED_AT` | `DATETIME` | At approval | — | Server approval time |
| `CLOSED_BY` | `TEXT` | At closure | FK -> `00.USERS.USER_ID` | Closure verifier |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 07.11 `CORRECTIVE_ACTIONS` (Classification: `INTERNAL` — Mandatory Owner & Due Date per `Doc06` L642)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CAPA_ID` | `TEXT` | Yes | PK | `BHLS-CAP-YY-NNNNN` |
| `SOURCE_TYPE` | `ENUM` | Yes | — | `INCIDENT` / `HAZARD` / `INSPECTION` / `NEAR_MISS` |
| `SOURCE_RECORD_ID` | `TEXT` | Yes | — | Linked Safety record PK |
| `ACTION_DESCRIPTION` | `TEXT` | Yes | — | Corrective / preventive measure |
| `OWNER_EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Mandatory accountable owner (`Doc06` L642) |
| `DUE_DATE` | `DATE` | Yes | — | Mandatory target date (`Doc06` L642) |
| `CAPA_STATUS` | `ENUM` | Yes | — | `OPEN` / `IN_PROGRESS` / `COMPLETED_PENDING_VERIFY` / `VERIFIED_CLOSED` / `OVERDUE` |
| `VERIFIED_BY` | `TEXT` | At closure | FK -> `00.USERS.USER_ID` | Independent safety verifier |
| `CLOSED_AT` | `DATETIME` | At closure | — | Closure timestamp |
*+ `SYS_COLS`*

### 07.12 `SAFETY_AUDIT` (Classification: `CONFIDENTIAL` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SAFETY_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-SFU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Actor |
| `ENTITY_NAME` | `TEXT` | Yes | — | Safety table |
| `RECORD_ID` | `TEXT` | Yes | — | Target PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `APPROVE_PTW` / `SUSPEND_PTW` / `CLOSE` / `VERIFY_CAPA` |
| `SUMMARY` | `TEXT` | Yes | — | Immutable log detail |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |

---

## WORKBOOK 08 — `08_REPORTS_MIS` (13 SHEETS — READ-ONLY SNAPSHOTS)

### 08.1 `REPORT_CONFIG` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `REPORT_ID` | `TEXT` | Yes | PK | `BHLS-RPT-NNN` |
| `REPORT_NAME` | `TEXT` | Yes | — | Official MIS report title |
| `CADENCE` | `ENUM` | Yes | — | `DAILY` / `WEEKLY` / `MONTHLY` / `ON_DEMAND` |
| `TARGET_SHEET` | `TEXT` | Yes | — | Destination MIS sheet name |
| `ALLOWED_ROLES_JSON` | `JSON` | Yes | — | Authorised reader roles |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 08.2 `SOURCE_REGISTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SOURCE_ID` | `TEXT` | Yes | PK | `BHLS-SRC-NNN` |
| `PORTAL_ID` | `TEXT` | Yes | FK -> `00.PORTAL_REGISTER.PORTAL_ID` | Source workbook |
| `SOURCE_SHEET` | `TEXT` | Yes | — | Source tab name |
| `INTERFACE_ID` | `TEXT` | Yes | FK -> `00.INTEGRATION_REGISTER.INTERFACE_ID` | Approved contract (`INT-012`) |
| `MAX_AGE_MINUTES` | `INTEGER` | Yes | — | Threshold before marking MIS `STALE` |
| `EXCLUDE_PII_FIELDS` | `BOOLEAN` | Yes | — | Must be `TRUE` |
*+ `SYS_COLS`*

### 08.3 `SYNC_REGISTER` (Classification: `CONFIDENTIAL` — Logical Sync Hub Event Tracker)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SYNC_EVENT_ID` | `TEXT` | Yes | PK | `BHLS-EVT-YY-NNNNN` |
| `INTERFACE_ID` | `TEXT` | Yes | FK -> `00.INTEGRATION_REGISTER.INTERFACE_ID` | Interface code |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Deduplication key |
| `CORRELATION_ID` | `TEXT` | Yes | — | Trace UUID |
| `SOURCE_RECORD_ID` | `TEXT` | Yes | — | Source entity PK |
| `EVENT_TYPE` | `TEXT` | Yes | — | Event name (`PO_APPROVED`, etc.) |
| `SYNC_STATUS` | `ENUM` | Yes | — | `PENDING` / `ACKNOWLEDGED` / `RECONCILED` / `FAILED_RETRYABLE` / `DEAD_LETTER` |
| `RETRY_COUNT` | `INTEGER` | Yes | — | `0` to `3` |
| `LAST_ATTEMPT_AT` | `DATETIME` | Yes | — | Latest attempt timestamp |
| `ERROR_DETAIL` | `TEXT` | On failure | — | Safe diagnostic code/summary |
*+ `SYS_COLS`*

### 08.4 `DAILY_GATE_MIS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `GATE_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MGE-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM-DD` |
| `TOTAL_EMP_IN` | `INTEGER` | Yes | — | `>= 0` |
| `TOTAL_CTR_IN` | `INTEGER` | Yes | — | `>= 0` |
| `TOTAL_VISITORS` | `INTEGER` | Yes | — | `>= 0` |
| `TOTAL_VEHICLES` | `INTEGER` | Yes | — | `>= 0` |
| `OPEN_RGP_OVERDUE` | `INTEGER` | Yes | — | `>= 0` |
| `GATE_EXCEPTIONS_OPEN` | `INTEGER` | Yes | — | `>= 0` |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp (`Doc01` L291) |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.5 `HR_MIS` (Classification: `INTERNAL` — Non-Restricted Aggregates Only)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `HR_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MHR-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM` or `YYYY-MM-DD` |
| `DEPARTMENT_ID` | `TEXT` | Yes | FK -> `02.DEPARTMENT_MASTER.DEPARTMENT_ID` | Dept grouping |
| `ACTIVE_HEADCOUNT` | `INTEGER` | Yes | — | `>= 0` |
| `CONTRACTOR_HEADCOUNT` | `INTEGER` | Yes | — | `>= 0` |
| `NEW_JOINERS_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `SEPARATIONS_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.6 `PAYROLL_MIS` (Classification: `RESTRICTED` — Aggregate Cost Totals ONLY; Zero Individual Salaries)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAY_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MPY-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM` |
| `PAYROLL_MODE` | `ENUM` | Yes | — | `MONTHLY_SALARY` / `DAILY_WAGE` |
| `HEADCOUNT_PROCESSED` | `INTEGER` | Yes | — | Aggregate employee count only (zero names/IDs) |
| `TOTAL_GROSS_EARNINGS` | `DECIMAL` | Yes | — | Aggregate departmental/total sum only |
| `TOTAL_DEDUCTIONS` | `DECIMAL` | Yes | — | Aggregate sum only |
| `TOTAL_NET_PAYABLE` | `DECIMAL` | Yes | — | Aggregate sum only |
| `APPROVAL_STATUS` | `ENUM` | Yes | — | Period state |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.7 `STORE_MIS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `STORE_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MST-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM-DD` or `YYYY-MM` |
| `TOTAL_ACTIVE_SKUS` | `INTEGER` | Yes | — | `>= 0` |
| `LOW_STOCK_SKU_COUNT` | `INTEGER` | Yes | — | Count below `REORDER_LEVEL` |
| `RECEIPTS_TXN_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `ISSUES_TXN_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `TOOLS_ISSUED_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `TOOLS_OVERDUE_INSPECTION` | `INTEGER` | Yes | — | `>= 0` |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.8 `PURCHASE_MIS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PUR_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MPU-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM` |
| `OPEN_PR_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `APPROVED_PO_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `TOTAL_PO_VALUE` | `DECIMAL` | Yes | — | `>= 0` |
| `DELIVERIES_ON_TIME` | `INTEGER` | Yes | — | `>= 0` |
| `DELIVERIES_DELAYED` | `INTEGER` | Yes | — | `>= 0` |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.9 `OPERATIONS_MIS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `OPS_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MOP-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM-DD` or `YYYY-MM` |
| `ACTIVE_WORK_ORDERS` | `INTEGER` | Yes | — | `>= 0` |
| `COMPLETED_WORK_ORDERS` | `INTEGER` | Yes | — | `>= 0` |
| `EQUIPMENT_UTILISATION_PCT` | `DECIMAL` | Yes | — | `0` to `100` |
| `TOTAL_DOWNTIME_HOURS` | `DECIMAL` | Yes | — | `>= 0` |
| `MANPOWER_DEPLOYED_SHIFTS` | `INTEGER` | Yes | — | `>= 0` |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.10 `SAFETY_MIS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SAF_MIS_ID` | `TEXT` | Yes | PK | `BHLS-MSF-YY-NNNNN` |
| `REPORT_PERIOD` | `TEXT` | Yes | — | `YYYY-MM` |
| `ACTIVE_PERMITS` | `INTEGER` | Yes | — | `>= 0` |
| `TBT_CONDUCTED_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `INSPECTIONS_COMPLETED` | `INTEGER` | Yes | — | `>= 0` |
| `OPEN_HAZARDS` | `INTEGER` | Yes | — | `>= 0` |
| `INCIDENTS_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `NEAR_MISS_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `OVERDUE_CAPA_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Mandatory refresh timestamp |
| `DATA_FRESHNESS` | `ENUM` | Yes | — | `LIVE_VERIFIED` / `PARTIAL` / `STALE` |
*+ `SYS_COLS`*

### 08.11 `MANAGEMENT_DASHBOARD` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DASHBOARD_ROW_ID` | `TEXT` | Yes | PK | `BHLS-MDB-YY-NNNNN` |
| `PORTAL_ID` | `TEXT` | Yes | FK -> `00.PORTAL_REGISTER.PORTAL_ID` | Source domain |
| `KPI_CODE` | `TEXT` | Yes | — | Metric identifier |
| `KPI_LABEL` | `TEXT` | Yes | — | Human-readable title |
| `KPI_VALUE` | `DECIMAL` | Yes | — | Numeric snapshot value (never invented) |
| `KPI_UNIT` | `TEXT` | Yes | — | Count / Hours / INR / % |
| `REPORT_PERIOD` | `TEXT` | Yes | — | Reporting period |
| `LAST_REFRESH_AT` | `DATETIME` | Yes | — | Last successful sync time |
| `STATUS_INDICATOR` | `ENUM` | Yes | — | `NORMAL` / `WARNING` / `CRITICAL` / `STALE` |
*+ `SYS_COLS`*

### 08.12 `REPORT_RUN_LOG` (Classification: `INTERNAL` — Append-Only Log)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `RUN_ID` | `TEXT` | Yes | PK | `BHLS-RUN-YY-NNNNN` |
| `REPORT_ID` | `TEXT` | Yes | FK -> `REPORT_CONFIG.REPORT_ID` | Executed report |
| `STARTED_AT` | `DATETIME` | Yes | — | Execution start |
| `COMPLETED_AT` | `DATETIME` | When ended | — | Execution finish |
| `TRIGGERED_BY` | `TEXT` | Yes | — | User ID or `SCHEDULED_TRIGGER` |
| `ROW_COUNT_PROCESSED` | `INTEGER` | Yes | — | `>= 0` |
| `RUN_STATUS` | `ENUM` | Yes | — | `SUCCESS` / `PARTIAL` / `FAILED` |
| `ERROR_CODE` | `TEXT` | On failure | — | Safe error code |

### 08.13 `DATA_QUALITY_LOG` (Classification: `CONFIDENTIAL` — Append-Only Exception Log)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DQ_ID` | `TEXT` | Yes | PK | `BHLS-DQ-YY-NNNNN` |
| `DETECTED_AT` | `DATETIME` | Yes | — | Detection timestamp |
| `PORTAL_ID` | `TEXT` | Yes | FK -> `00.PORTAL_REGISTER.PORTAL_ID` | Affected workbook |
| `ISSUE_TYPE` | `ENUM` | Yes | — | `STALE_SYNC` / `BROKEN_FK` / `BROKEN_DRIVE_REF` / `DEAD_LETTER_EVENT` / `CONFLICT_DETECTED` |
| `AFFECTED_RECORD_ID` | `TEXT` | Yes | — | Target PK |
| `DESCRIPTION` | `TEXT` | Yes | — | Factual discrepancy |
| `RESOLUTION_STATUS` | `ENUM` | Yes | — | `OPEN` / `ASSIGNED` / `RESOLVED` |
| `RESOLVED_BY` | `TEXT` | At closure | FK -> `00.USERS.USER_ID` | Resolving owner |

---

## WORKBOOK 09 — `09_DOCUMENT_HUB` (8 SHEETS)

### 09.1 `DOCUMENT_REGISTER` (Classification: `INTERNAL` — Exact `Doc06` §14 + Governance Fields)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOCUMENT_ID` | `TEXT` | Yes | PK | `BHLS-DOC-NNNNN` |
| `DOCUMENT_TITLE` | `TEXT` | Yes | — | Official document title |
| `DOCUMENT_CATEGORY` | `ENUM` | Yes | FK -> `DOCUMENT_CATEGORIES.DOC_CAT_ID` | Approved category |
| `OWNER_DEPARTMENT` | `TEXT` | Yes | FK -> `02.DEPARTMENT_MASTER.DEPARTMENT_ID` | Owning department |
| `DOCUMENT_OWNER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Accountable owner |
| `CURRENT_REVISION` | `TEXT` | Yes | — | E.g. `v1.0`, `Rev-02` |
| `DOCUMENT_STATUS` | `ENUM` | Yes | — | `DRAFT` / `IN_REVIEW` / `APPROVED_ACTIVE` / `SUPERSEDED` / `EXPIRED` / `ARCHIVED` |
| `DRIVE_FILE_ID` | `TEXT` | When stored in Drive | — | Validated Google Drive file ID |
| `ISSUE_DATE` | `DATE` | As applicable | — | Current revision issue date |
| `REVIEW_DATE` | `DATE` | As applicable | — | Next scheduled review/expiry |
| `ACCESS_CLASSIFICATION` | `ENUM` | Yes | — | `PUBLIC INTERNAL` / `INTERNAL` / `CONFIDENTIAL` / `RESTRICTED` |
| `SUPERSEDED_BY_DOC_ID` | `TEXT` | When superseded | FK -> `DOCUMENT_REGISTER.DOCUMENT_ID` | Points to replacement doc |
| `LINK_HEALTH_STATUS` | `ENUM` | Yes | — | `VERIFIED` / `BROKEN_REF` / `UNCHECKED` (`Doc06` L723) |
*+ `SYS_COLS`*

### 09.2 `DOCUMENT_CATEGORIES` (Classification: `PUBLIC INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOC_CAT_ID` | `TEXT` | Yes | PK | `BHLS-DCT-NNN` |
| `CATEGORY_CODE` | `TEXT` | Yes | UNIQUE | `SOP`, `POLICY`, `TECH_DRAWING`, `SAFETY_CERT`, `HR_DOC`, `PURCHASE_DOC`, etc. |
| `CATEGORY_NAME` | `TEXT` | Yes | — | Display label |
| `DEFAULT_CLASSIFICATION` | `ENUM` | Yes | — | 4-tier classification |
| `TARGET_DRIVE_SUBFOLDER` | `TEXT` | Yes | — | Target folder under `BALSONS/` |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 09.3 `DOCUMENT_REVISIONS` (Classification: `INTERNAL` — Append-Only Revision History)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOC_REV_ID` | `TEXT` | Yes | PK | `BHLS-DRV-YY-NNNNN` |
| `DOCUMENT_ID` | `TEXT` | Yes | FK -> `DOCUMENT_REGISTER.DOCUMENT_ID` | Parent doc (`historical revisions never overwritten`) |
| `REVISION_NUMBER` | `TEXT` | Yes | — | Unique per `DOCUMENT_ID` |
| `DRIVE_FILE_ID` | `TEXT` | Yes | — | Immutable Drive file ID for that revision |
| `CHANGE_SUMMARY` | `TEXT` | Yes | — | What changed |
| `UPLOADED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Uploader |
| `UPLOADED_AT` | `DATETIME` | Yes | — | Upload timestamp |
| `REV_STATUS` | `ENUM` | Yes | — | `DRAFT` / `APPROVED` / `SUPERSEDED` |
*+ `SYS_COLS`*

### 09.4 `DOCUMENT_ACCESS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOC_ACCESS_ID` | `TEXT` | Yes | PK | `BHLS-DAC-NNNNN` |
| `DOCUMENT_ID` | `TEXT` | Yes | FK -> `DOCUMENT_REGISTER.DOCUMENT_ID` | Target document |
| `GROUP_OR_ROLE_ID` | `TEXT` | Yes | — | `ACCESS_GROUPS` / `ROLES` ID |
| `CAN_VIEW` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
| `CAN_DOWNLOAD` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
| `CAN_REVISE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 09.5 `DOCUMENT_DISTRIBUTION` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DISTRIBUTION_ID` | `TEXT` | Yes | PK | `BHLS-DDS-YY-NNNNN` |
| `DOCUMENT_ID` | `TEXT` | Yes | FK -> `DOCUMENT_REGISTER.DOCUMENT_ID` | Distributed document |
| `REVISION_NUMBER` | `TEXT` | Yes | — | Distributed revision |
| `RECIPIENT_PORTAL_OR_USER` | `TEXT` | Yes | — | Target portal or user ID |
| `DISTRIBUTED_AT` | `DATETIME` | Yes | — | Distribution timestamp |
| `ACKNOWLEDGED_AT` | `DATETIME` | As applicable | — | Read receipt timestamp |
*+ `SYS_COLS`*

### 09.6 `DOCUMENT_EXPIRY` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EXPIRY_TRACK_ID` | `TEXT` | Yes | PK | `BHLS-DEX-YY-NNNNN` |
| `DOCUMENT_ID` | `TEXT` | Yes | FK -> `DOCUMENT_REGISTER.DOCUMENT_ID` | Tracked document |
| `EXPIRY_DATE` | `DATE` | Yes | — | Mandatory review/expiry date |
| `REMINDER_DAYS_BEFORE` | `INTEGER` | Yes | — | Default `30` (`OMD-011`) |
| `EXPIRY_STATUS` | `ENUM` | Yes | — | `VALID` / `EXPIRING_SOON` / `EXPIRED` / `RENEWED` |
| `NOTIFIED_AT` | `DATETIME` | When alerted | — | Last alert timestamp |
*+ `SYS_COLS`*

### 09.7 `DOCUMENT_APPROVALS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOC_APPROVAL_ID` | `TEXT` | Yes | PK | `BHLS-DAP-YY-NNNNN` |
| `DOCUMENT_ID` | `TEXT` | Yes | FK -> `DOCUMENT_REGISTER.DOCUMENT_ID` | Target doc |
| `REVISION_NUMBER` | `TEXT` | Yes | — | Target revision |
| `INITIATING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Submitter |
| `APPROVING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Approver |
| `DECISION` | `ENUM` | Yes | — | `APPROVED` / `REJECTED` / `RETURNED` |
| `DECISION_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `REASON` | `TEXT` | On reject/return | — | Mandatory when rejected/returned |
*+ `SYS_COLS`*

### 09.8 `DOCUMENT_AUDIT` (Classification: `CONFIDENTIAL` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOC_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-DAU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Actor |
| `DOCUMENT_ID` | `TEXT` | Yes | — | Target doc PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `REVISE` / `APPROVE` / `SUPERSEDE` / `BROKEN_LINK_FLAG` / `ACCESS_DENY` |
| `SUMMARY` | `TEXT` | Yes | — | Event detail |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |
