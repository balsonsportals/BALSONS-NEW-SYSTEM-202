# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 2 — COMPLETE DATA DICTIONARY: WORKBOOKS 00 TO 03 (48 SHEETS)

**Phase:** Phase 2 — Master Database Design  
**Target Gate:** G2 — Database Blueprint Approval  
**Status:** APPROVED (Gate `G2` Approved on 2026-12-14 — Logical Schema Only)  
**Scope:** Complete Field-Level Definitions for `00_MASTER_CONTROL` (16), `01_GATE_ENTRY` (12), `02_HR` (11), and `03_PAYROLL` (9)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## COMMON SYSTEM COLUMN BLOCK (`SYS_COLS`)
Unless explicitly marked *"Append-Only Audit (uses `EVENT_TIME` / `LOGGED_AT`)"*, every master and operational sheet appends these 7 standard `Doc06` §3.2 governance columns after its domain columns (paired with its domain PK acting as `RECORD_ID`):
`RECORD_STATUS` (`ENUM`: `ACTIVE` / `INACTIVE` / `ARCHIVED` / `VOID`), `CREATED_AT` (`DATETIME`), `CREATED_BY` (`TEXT`), `UPDATED_AT` (`DATETIME`), `UPDATED_BY` (`TEXT`), `SOURCE_PORTAL` (`TEXT`), `SCHEMA_VERSION` (`TEXT`).

---

## WORKBOOK 00 — `00_MASTER_CONTROL` (16 SHEETS)

### 00.1 `SYSTEM_CONFIG` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CONFIG_KEY` | `TEXT` | Yes | PK | Unique upper-snake setting key |
| `CONFIG_VALUE` | `TEXT` | Yes | — | Non-secret operational value only |
| `CONFIG_CATEGORY` | `ENUM` | Yes | — | `GENERAL` / `TIMEZONE` / `QUOTA` / `RETENTION` / `UI` |
| `DESCRIPTION` | `TEXT` | Yes | — | Human-readable purpose |
| `IS_SENSITIVE` | `BOOLEAN` | Yes | — | Mask in non-admin displays (`TRUE`/`FALSE`) |
| `EFFECTIVE_FROM` | `DATE` | Yes | — | Valid calendar date |
*+ `SYS_COLS`*

### 00.2 `ACCESS_CONFIG` (Classification: `CONFIDENTIAL` — `Doc01` §4.1, `Doc02` §7.1)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SETTING_KEY` | `TEXT` | Yes | PK | E.g. `DEFAULT_ACCESS`, `AUTO_DRIVE_PERMISSIONS`, `DRIVE_ACL_MODE`, `BOOTSTRAPPED` |
| `SETTING_VALUE` | `TEXT` | Yes | — | Locked baseline: `DENY`, `OFF`, `PREVIEW_ONLY` |
| `ENFORCED_LOCK` | `BOOLEAN` | Yes | — | `TRUE` blocks UI override without `CR` |
| `LAST_VERIFIED_AT` | `DATETIME` | As applicable | — | Last security check timestamp |
| `VERIFIED_BY` | `TEXT` | As applicable | FK -> `USERS.USER_ID` | Super Admin verifier |
*+ `SYS_COLS`*

### 00.3 `USERS` (Classification: `RESTRICTED` / `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `USER_ID` | `TEXT` | Yes | PK | `BHLS-USR-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | As applicable | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Required for BALSONS employees |
| `GOOGLE_EMAIL` | `TEXT` | Yes | UNIQUE | Valid lowercase email |
| `DISPLAY_NAME` | `TEXT` | Yes | — | Non-blank full name |
| `USER_STATUS` | `ENUM` | Yes | — | `ACTIVE` / `INACTIVE` / `SUSPENDED` / `PENDING` |
| `IS_SUPER_ADMIN` | `BOOLEAN` | Yes | — | `TRUE`/`FALSE`; controlled bootstrap |
| `PRIMARY_PORTAL` | `ENUM` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | `PORTAL_00`..`PORTAL_09` |
| `LAST_LOGIN_AT` | `DATETIME` | As applicable | — | Updated on verified session |
*+ `SYS_COLS`*

### 00.4 `ACCESS_GROUPS` (Classification: `CONFIDENTIAL` — 11 Logical Groups per `Doc01` §4.1)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `GROUP_ID` | `TEXT` | Yes | PK | `BHLS-GRP-NNN` |
| `GROUP_CODE` | `TEXT` | Yes | UNIQUE | 11 BALSONS logical groups (`GRP_SUPER_ADMIN`, etc.) |
| `GROUP_NAME` | `TEXT` | Yes | — | Unique display title |
| `DEPARTMENT_SCOPE` | `TEXT` | As applicable | — | `ALL` or department code |
| `IS_GOOGLE_GROUP` | `BOOLEAN` | Yes | — | Strictly `FALSE` (`Doc01` §4.2) |
| `ACTIVE_STATUS` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 00.5 `GROUP_MEMBERS` (Classification: `CONFIDENTIAL` — `Doc01` §4.1)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `MEMBERSHIP_ID` | `TEXT` | Yes | PK | `BHLS-MEM-NNNNN` |
| `GROUP_ID` | `TEXT` | Yes | FK -> `ACCESS_GROUPS.GROUP_ID` | Must exist & be active |
| `USER_ID` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Must exist & be `ACTIVE` |
| `EFFECTIVE_FROM` | `DATE` | Yes | — | Membership start date |
| `EFFECTIVE_TO` | `DATE` | As applicable | — | Must be `>= EFFECTIVE_FROM` |
| `ASSIGNED_BY` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Verified `SUPER-ADMIN` |
*+ `SYS_COLS`*

### 00.6 `ROLES` (Classification: `CONFIDENTIAL` — `Doc06` §5)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ROLE_ID` | `TEXT` | Yes | PK | `BHLS-ROL-NNN` |
| `ROLE_CODE` | `TEXT` | Yes | UNIQUE | `SUPER_ADMIN`, `MANAGEMENT`, `DEPT_HEAD`, `PORTAL_MANAGER`, `SUPERVISOR`, `OPERATOR`, `VIEWER`, `PAYROLL_OFFICER`, etc. |
| `ROLE_NAME` | `TEXT` | Yes | — | Official role label |
| `PRIVILEGE_TIER` | `INTEGER` | Yes | — | `1` (highest) to `7` (lowest) |
| `DESCRIPTION` | `TEXT` | Yes | — | Responsibility summary |
*+ `SYS_COLS`*

### 00.7 `PORTAL_ACCESS_MATRIX` (Classification: `CONFIDENTIAL` — Unifies `Doc01` `PORTAL_ACCESS_MATRIX` & `Doc06` `PERMISSIONS`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PERMISSION_ID` | `TEXT` | Yes | PK | `BHLS-PRM-NNNNN` |
| `GROUP_ID` | `TEXT` | Yes | FK -> `ACCESS_GROUPS.GROUP_ID` | Valid logical group |
| `ROLE_ID` | `TEXT` | Yes | FK -> `ROLES.ROLE_ID` | Valid role |
| `PORTAL_ID` | `TEXT` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | `PORTAL_00`..`PORTAL_09` |
| `MODULE_NAME` | `TEXT` | Yes | — | `*` or specific module |
| `CAN_VIEW` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_CREATE` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_EDIT` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_SUBMIT` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_APPROVE` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_REJECT` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_EXPORT` | `BOOLEAN` | Yes | — | Default `FALSE` |
| `CAN_ADMINISTER` | `BOOLEAN` | Yes | — | Default `FALSE` |
*+ `SYS_COLS`*

### 00.8 `PORTAL_REGISTER` (Classification: `PUBLIC INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PORTAL_ID` | `TEXT` | Yes | PK | `PORTAL_00`..`PORTAL_09` |
| `PORTAL_CODE` | `TEXT` | Yes | UNIQUE | `00_MASTER_CONTROL`..`09_DOCUMENT_HUB` |
| `PORTAL_NAME` | `TEXT` | Yes | — | Official title |
| `SPREADSHEET_URL` | `URL` | As applicable | — | Valid Google Sheets URL (`non-secret` ref) |
| `OWNER_USER_ID` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Named BALSONS process owner |
| `PORTAL_STATUS` | `ENUM` | Yes | — | `PLANNED` / `SANDBOX` / `UAT` / `LIVE` / `MAINTENANCE` |
*+ `SYS_COLS`*

### 00.9 `ID_CONFIG` (Classification: `CONFIDENTIAL` — Exact `Doc06` §4.3 Schema)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ID_CATEGORY` | `TEXT` | Yes | PK | Category code (`GEP`, `EMP`, `PO`, etc.) |
| `ID_PREFIX` | `TEXT` | Yes | UNIQUE | Must start with `BHLS`; **`JTRWF` prohibited** |
| `YEAR_FORMAT` | `TEXT` | Yes | — | `YY` or `NONE` |
| `SEQUENCE_LENGTH` | `INTEGER` | Yes | — | `>= 3` and `<= 8` |
| `RESET_RULE` | `ENUM` | Yes | — | `ANNUAL` / `CONTINUOUS` |
| `NEXT_SEQUENCE` | `INTEGER` | Yes | — | `>= 1`; locked update by `IDService` |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
| `APPROVED_BY` | `TEXT` | As applicable | FK -> `USERS.USER_ID` | Management approval required |
| `APPROVED_AT` | `DATETIME` | As applicable | — | Approval timestamp |
*+ `SYS_COLS`*

### 00.10 `LOOKUP_MASTER` (Classification: `PUBLIC INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `LOOKUP_ID` | `TEXT` | Yes | PK | `BHLS-LKP-NNNNN` |
| `DOMAIN` | `TEXT` | Yes | — | E.g. `UOM`, `PRIORITY`, `ID_TYPE`, `VEHICLE_TYPE` |
| `CODE` | `TEXT` | Yes | — | Unique within `DOMAIN` |
| `LABEL` | `TEXT` | Yes | — | User-facing display text |
| `SORT_ORDER` | `INTEGER` | Yes | — | `>= 1` |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 00.11 `INTEGRATION_REGISTER` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `INTERFACE_ID` | `TEXT` | Yes | PK | `INT-001`..`INT-013` |
| `SOURCE_PORTAL` | `TEXT` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | Valid portal |
| `TARGET_PORTAL` | `TEXT` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | Valid portal |
| `EXCHANGED_FIELDS` | `JSON` | Yes | — | Approved minimised field list |
| `SYNC_MODE` | `ENUM` | Yes | — | `LIVE_READ` / `EVENT_PUSH` / `SCHEDULED_BATCH` |
| `FAIL_CLOSED` | `BOOLEAN` | Yes | — | `TRUE` for Gate/HR/Safety eligibility |
| `MAX_STALE_MINUTES` | `INTEGER` | Yes | — | Freshness SLA threshold |
| `LAST_SUCCESS_AT` | `DATETIME` | As applicable | — | Last verified sync time |
| `SYNC_HEALTH` | `ENUM` | Yes | — | `HEALTHY` / `STALE` / `FAILED` / `DISABLED` |
*+ `SYS_COLS`*

### 00.12 `APPROVAL_MATRIX` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `RULE_ID` | `TEXT` | Yes | PK | `BHLS-APR-NNNNN` |
| `PORTAL_ID` | `TEXT` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | Target portal |
| `WORKFLOW_TYPE` | `TEXT` | Yes | — | E.g. `PO_APPROVAL`, `PAYROLL_CLOSE`, `PTW_ISSUE` |
| `STEP_ORDER` | `INTEGER` | Yes | — | `>= 1` |
| `MIN_VALUE` | `DECIMAL` | As applicable | — | `>= 0` |
| `MAX_VALUE` | `DECIMAL` | As applicable | — | `>= MIN_VALUE` |
| `APPROVER_ROLE_ID` | `TEXT` | Yes | FK -> `ROLES.ROLE_ID` | Authorised approver role |
| `DISALLOW_SELF_APPROVAL` | `BOOLEAN` | Yes | — | Default `TRUE` |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 00.13 `SCHEMA_REGISTER` (Classification: `CONFIDENTIAL` — Exact `Doc06` §22 Schema)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SCHEMA_ENTRY_ID` | `TEXT` | Yes | PK | `BHLS-SCH-NNNNN` |
| `WORKBOOK_ID` | `TEXT` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | Workbook identity |
| `SCHEMA_VERSION` | `TEXT` | Yes | — | SemVer (`1.0.0`) |
| `CHANGE_ID` | `TEXT` | Yes | FK -> `CHANGE_REGISTER.CHANGE_ID` | Approved CR reference |
| `CHANGE_DESCRIPTION` | `TEXT` | Yes | — | Summary of schema update |
| `EFFECTIVE_DATE` | `DATE` | Yes | — | Activation date |
| `APPROVED_BY` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Approving authority |
| `DEPLOYED_BY` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Implementer |
| `VALIDATION_STATUS` | `ENUM` | Yes | — | `PENDING` / `PASSED` / `FAILED` / `ROLLED_BACK` |
*+ `SYS_COLS`*

### 00.14 `ACCESS_AUDIT_LOG` (Classification: `CONFIDENTIAL` — `Doc01` §4.1, Append-Only)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ACCESS_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-AAU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server UTC/IST timestamp |
| `ACTOR_USER_ID` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Super Admin / System |
| `TARGET_USER_ID` | `TEXT` | As applicable | FK -> `USERS.USER_ID` | Affected account |
| `GROUP_OR_ROLE_ID` | `TEXT` | As applicable | — | Group/role modified |
| `EVENT_ACTION` | `ENUM` | Yes | — | `GRANT` / `REVOKE` / `BOOTSTRAP` / `LOGIN_DENY` / `CONFIG_EDIT` |
| `OLD_STATE` | `TEXT` | As applicable | — | No tokens/secrets |
| `NEW_STATE` | `TEXT` | As applicable | — | No tokens/secrets |
| `REASON` | `TEXT` | Yes | — | Business justification |
| `RESULT` | `ENUM` | Yes | — | `SUCCESS` / `FAILURE` |

### 00.15 `AUDIT_LOG` (Classification: `CONFIDENTIAL` — Exact `Doc06` §17 Schema, Append-Only)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-AUD-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | — | Actor (`UNVERIFIED` on auth deny) |
| `PORTAL_ID` | `TEXT` | Yes | FK -> `PORTAL_REGISTER.PORTAL_ID` | Originating portal |
| `ENTITY_NAME` | `TEXT` | Yes | — | Target table/sheet |
| `RECORD_ID` | `TEXT` | Yes | — | Target record PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `DELETE` / `APPROVE` / `REJECT` / `EXPORT` |
| `FIELD_NAME` | `TEXT` | As applicable | — | Changed column |
| `OLD_VALUE` | `TEXT` | As applicable | — | Masked for Restricted fields |
| `NEW_VALUE` | `TEXT` | As applicable | — | Masked for Restricted fields |
| `REASON` | `TEXT` | As applicable | — | Mandatory on rejection/reversal |
| `CORRELATION_ID` | `TEXT` | Yes | — | UUID per transaction |
| `RESULT` | `ENUM` | Yes | — | `SUCCESS` / `FAILURE` |

### 00.16 `CHANGE_REGISTER` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CHANGE_ID` | `TEXT` | Yes | PK | `BHLS-CR-YY-NNNN` |
| `REQUEST_DATE` | `DATE` | Yes | — | Valid date |
| `REQUESTER_ID` | `TEXT` | Yes | FK -> `USERS.USER_ID` | Initiator |
| `AFFECTED_PORTAL` | `TEXT` | Yes | — | `PORTAL_00`..`09` or `ALL` |
| `EXISTING_BASELINE` | `TEXT` | Yes | — | Requirement/schema summary |
| `PROPOSED_CHANGE` | `TEXT` | Yes | — | Exact change detail |
| `IMPACT_ASSESSMENT` | `TEXT` | Yes | — | Tech/DB/Security/Cost/Test impact |
| `ROLLBACK_PLAN` | `TEXT` | Yes | — | Mandatory before approval |
| `CR_STATUS` | `ENUM` | Yes | — | `DRAFT` / `UNDER_REVIEW` / `IMPACT_ASSESSED` / `APPROVED` / `REJECTED` / `IMPLEMENTED` / `VERIFIED` / `CLOSED` |
| `APPROVED_BY` | `TEXT` | As applicable | FK -> `USERS.USER_ID` | BALSONS Management |
| `APPROVED_AT` | `DATETIME` | As applicable | — | Sign-off timestamp |
*+ `SYS_COLS`*

---

## WORKBOOK 01 — `01_GATE_ENTRY` (12 SHEETS)

### 01.1 `PERSON_ENTRY` (Classification: `INTERNAL` — Exact `Doc06` §6 + Controls)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ENTRY_ID` | `TEXT` | Yes | PK | `BHLS-GEP-YY-NNNNN` |
| `PERSON_TYPE` | `ENUM` | Yes | — | `EMPLOYEE` / `CONTRACTOR` / `OTHER` |
| `PERSON_ID` | `TEXT` | As applicable | FK -> `02.EMPLOYEE_MASTER` or `02.CONTRACTOR_WORKERS` | Mandatory when `EMPLOYEE`/`CONTRACTOR` |
| `PERSON_NAME` | `TEXT` | Yes | — | Non-blank; must match master if ID present |
| `COMPANY_ID` | `TEXT` | As applicable | FK -> `02.CONTRACTOR_MASTER` | Required for contractor personnel |
| `PURPOSE` | `TEXT` | Yes | — | Operational purpose |
| `ENTRY_TIME` | `DATETIME` | Yes | — | Actual gate entry time |
| `EXIT_TIME` | `DATETIME` | At exit | — | Must be `>= ENTRY_TIME` |
| `ENTRY_STATUS` | `ENUM` | Yes | — | `INSIDE` / `EXITED` / `EXCEPTION` / `CANCELLED` |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified gate operator |
| `SHIFT_CODE` | `ENUM` | As applicable | — | `SHIFT_A` / `SHIFT_B` / `SHIFT_C` / `GENERAL` |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Prevents double gate punches |
*+ `SYS_COLS`*

### 01.2 `VISITOR_REGISTER` (Classification: `INTERNAL` — Exact `Doc06` §6; No Photo Required by Default)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `VISITOR_ID` | `TEXT` | Yes | PK | `BHLS-VIS-YY-NNNNN` |
| `VISITOR_NAME` | `TEXT` | Yes | — | Full name |
| `COMPANY_NAME` | `TEXT` | Yes | — | Organisation |
| `HOST_PERSON` | `TEXT` | Yes | — | Verified host employee/dept |
| `PHONE` | `TEXT` | As approved | — | 10-digit mobile if policy requires (`OMD-009`) |
| `ID_TYPE` | `ENUM` | Yes | — | `AADHAAR_MASKED` / `DL` / `PAN` / `VOTER_ID` / `PASSPORT` / `COMPANY_ID` |
| `ID_LAST4` | `TEXT` | Yes | — | Exactly 4 alphanumeric chars (`^[A-Za-z0-9]{4}$`) |
| `PURPOSE` | `TEXT` | Yes | — | Visit reason |
| `ENTRY_TIME` | `DATETIME` | Yes | — | Actual check-in time |
| `EXIT_TIME` | `DATETIME` | At exit | — | Must be `>= ENTRY_TIME` |
| `VISITOR_BADGE_NO` | `TEXT` | As applicable | — | Issued badge ID |
| `VEHICLE_NUMBER` | `TEXT` | As applicable | — | Linked vehicle if applicable |
| `VISITOR_STATUS` | `ENUM` | Yes | — | `INSIDE` / `EXITED` / `DENIED` |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified operator |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.3 `CONTRACTOR_ELIGIBILITY_CACHE` (Classification: `INTERNAL` — Read-Only Sync from `02_HR` / `07_SAFETY`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CACHE_ID` | `TEXT` | Yes | PK | `BHLS-CEC-NNNNN` |
| `CONTRACTOR_ID` | `TEXT` | Yes | FK -> `02.CONTRACTOR_MASTER` | Authoritative HR contractor ID |
| `CONTRACTOR_NAME` | `TEXT` | Yes | — | Read-only mirror |
| `CONTRACT_VALID_TO` | `DATE` | Yes | — | Fail closed if `< TODAY` |
| `SAFETY_CLEARANCE_VALID_TO` | `DATE` | As applicable | — | From `07_SAFETY` |
| `ELIGIBILITY_STATUS` | `ENUM` | Yes | — | `ELIGIBLE` / `EXPIRED` / `SUSPENDED` / `UNVERIFIED` |
| `SOURCE_SYNCED_AT` | `DATETIME` | Yes | — | Stale check fails closed |
*+ `SYS_COLS`*

### 01.4 `GATE_CONTRACTOR_LOG` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `GATE_CTR_LOG_ID` | `TEXT` | Yes | PK | `BHLS-GCL-YY-NNNNN` |
| `CONTRACTOR_WORKER_ID` | `TEXT` | Yes | FK -> `02.CONTRACTOR_WORKERS` | Verified registered worker |
| `CONTRACTOR_ID` | `TEXT` | Yes | FK -> `02.CONTRACTOR_MASTER` | Parent contractor |
| `ENTRY_ID` | `TEXT` | Yes | FK -> `PERSON_ENTRY.ENTRY_ID` | Physical gate record |
| `ELIGIBILITY_VERIFIED` | `BOOLEAN` | Yes | — | Fail closed (`TRUE` required) |
| `SAFETY_PASS_REF` | `TEXT` | As applicable | — | Induction / clearance reference |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Operator ID |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.5 `VEHICLE_REGISTER` (Classification: `INTERNAL` — Exact `Doc06` §6 + Controls)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `VEHICLE_ENTRY_ID` | `TEXT` | Yes | PK | `BHLS-VEH-YY-NNNNN` |
| `VEHICLE_NUMBER` | `TEXT` | Yes | — | Uppercase alphanumeric registration |
| `VEHICLE_TYPE` | `ENUM` | Yes | — | `TRUCK` / `TRAILER` / `CRANE_CARRIER` / `PICKUP` / `CAR` / `TWO_WHEELER` / `OTHER` |
| `DRIVER_NAME` | `TEXT` | Yes | — | Full name |
| `DRIVER_ID` | `TEXT` | As applicable | — | Driver license / employee ref |
| `COMPANY_ID` | `TEXT` | As applicable | — | Transporter / contractor ID |
| `PURPOSE` | `TEXT` | Yes | — | Operational purpose |
| `ENTRY_TIME` | `DATETIME` | Yes | — | Entry timestamp |
| `EXIT_TIME` | `DATETIME` | At exit | — | Must be `>= ENTRY_TIME` |
| `PO_REF` | `TEXT` | As applicable | FK -> `05.PURCHASE_ORDERS.PO_ID` | Linked PO if material vehicle |
| `CHALLAN_REF` | `TEXT` | As applicable | — | Delivery challan number |
| `VEHICLE_STATUS` | `ENUM` | Yes | — | `INSIDE` / `EXITED` / `HELD` |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified operator |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.6 `MATERIAL_INWARD` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `INWARD_ID` | `TEXT` | Yes | PK | `BHLS-MIN-YY-NNNNN` |
| `VEHICLE_ENTRY_ID` | `TEXT` | As applicable | FK -> `VEHICLE_REGISTER.VEHICLE_ENTRY_ID` | Carrying vehicle if applicable |
| `GATE_PASS_ID` | `TEXT` | As applicable | FK -> `GATE_PASS_REGISTER.GATE_PASS_ID` | Linked RGP return if applicable |
| `PO_ID` | `TEXT` | As applicable | FK -> `05.PURCHASE_ORDERS.PO_ID` | Purchase Order reference |
| `CHALLAN_NO` | `TEXT` | Yes | — | Vendor DC / invoice ref |
| `SUPPLIER_NAME` | `TEXT` | Yes | — | Consignor name |
| `MATERIAL_SUMMARY` | `TEXT` | Yes | — | Description & package count |
| `INWARD_TIME` | `DATETIME` | Yes | — | Actual gate arrival |
| `HANDOVER_STATUS` | `ENUM` | Yes | — | `AT_GATE` / `SENT_TO_STORE` / `STORE_RECEIVED` / `REJECTED` |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified operator |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.7 `MATERIAL_OUTWARD` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `OUTWARD_ID` | `TEXT` | Yes | PK | `BHLS-MOT-YY-NNNNN` |
| `GATE_PASS_ID` | `TEXT` | Yes | FK -> `GATE_PASS_REGISTER.GATE_PASS_ID` | Mandatory RGP/NRGP authorisation |
| `VEHICLE_ENTRY_ID` | `TEXT` | As applicable | FK -> `VEHICLE_REGISTER.VEHICLE_ENTRY_ID` | Carrying vehicle |
| `RECIPIENT_NAME` | `TEXT` | Yes | — | Consignee |
| `MATERIAL_SUMMARY` | `TEXT` | Yes | — | Item/quantity description |
| `AUTHORISED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Approved dispatch authority |
| `OUTWARD_TIME` | `DATETIME` | Yes | — | Gate exit timestamp |
| `OUTWARD_STATUS` | `ENUM` | Yes | — | `PENDING_EXIT` / `DISPATCHED` / `RETURN_PENDING` / `CLOSED` |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified operator |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.8 `GATE_PASS_REGISTER` (Classification: `INTERNAL` — RGP / NRGP Tracking per `Doc01` §5.1, `CON-008`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `GATE_PASS_ID` | `TEXT` | Yes | PK | `BHLS-GP-YY-NNNNN` |
| `PASS_TYPE` | `ENUM` | Yes | — | `RGP` (Returnable) / `NRGP` (Non-Returnable) |
| `ISSUING_PORTAL` | `ENUM` | Yes | — | `STORE` / `OPERATIONS` / `GATE_ENTRY` |
| `SOURCE_REF_ID` | `TEXT` | As applicable | — | Store issue / transfer ID |
| `ISSUE_DATE` | `DATE` | Yes | — | Pass creation date |
| `EXPECTED_RETURN_DATE` | `DATE` | If `RGP` | — | Mandatory when `PASS_TYPE=RGP`; triggers overdue alert |
| `ACTUAL_RETURN_DATE` | `DATE` | When returned | — | Must be `>= ISSUE_DATE` |
| `PARTY_NAME` | `TEXT` | Yes | — | Vendor / destination site |
| `APPROVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Authorised approver |
| `PASS_STATUS` | `ENUM` | Yes | — | `OPEN` / `PARTIAL_RETURN` / `RETURNED` / `OVERDUE` / `CLOSED_NRGP` / `CANCELLED` |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.9 `TOOL_EQUIPMENT_MOVEMENT` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `MOVEMENT_ID` | `TEXT` | Yes | PK | `BHLS-GTM-YY-NNNNN` |
| `DIRECTION` | `ENUM` | Yes | — | `INWARD` / `OUTWARD` |
| `ASSET_REF_TYPE` | `ENUM` | Yes | — | `STORE_TOOL` / `OPS_EQUIPMENT` / `VENDOR_ASSET` |
| `ASSET_ID` | `TEXT` | As applicable | FK -> `04.TOOL_REGISTER` or `06.EQUIPMENT_MASTER` | Valid internal tool/equipment ID |
| `ASSET_NAME` | `TEXT` | Yes | — | Asset description & serial |
| `GATE_PASS_ID` | `TEXT` | As applicable | FK -> `GATE_PASS_REGISTER.GATE_PASS_ID` | Mandatory on outward |
| `CARRIER_NAME` | `TEXT` | Yes | — | Responsible bearer |
| `MOVEMENT_TIME` | `DATETIME` | Yes | — | Actual gate time |
| `STORE_ACK_STATUS` | `ENUM` | Yes | — | `PENDING` / `VERIFIED` / `EXCEPTION` |
| `GATE_OPERATOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified operator |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 01.10 `CLEARANCE_REGISTER` (Classification: `INTERNAL` — Exact `Doc06` §6 + Fail-Closed Rule)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CLEARANCE_ID` | `TEXT` | Yes | PK | `BHLS-CLR-YY-NNNNN` |
| `ENTRY_ID` | `TEXT` | Yes | FK -> `PERSON_ENTRY.ENTRY_ID` | Target gate entry |
| `CLEARANCE_TYPE` | `ENUM` | Yes | — | `HR_ACTIVE` / `CONTRACTOR_ELIGIBLE` / `SAFETY_INDUCTION` / `MEDICAL_FITNESS` / `SUPERVISOR_ESCORT` |
| `REQUIRED` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
| `CLEARANCE_STATUS` | `ENUM` | Yes | — | `PENDING` / `VERIFIED` / `DENIED` / `EXPIRED` / `UNAVAILABLE_FAIL_CLOSED` |
| `VERIFIED_BY` | `TEXT` | When verified | FK -> `00.USERS.USER_ID` | Cannot auto-approve by checkbox (`Doc06` L322) |
| `VERIFIED_AT` | `DATETIME` | When verified | — | Verification timestamp |
| `EVIDENCE_REFERENCE` | `TEXT` | As required | — | Safety/HR/Drive ref ID |
| `SOURCE_SYNCED_AT` | `DATETIME` | As applicable | — | Authoritative source freshness timestamp |
*+ `SYS_COLS`*

### 01.11 `GATE_EXCEPTION_LOG` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EXCEPTION_ID` | `TEXT` | Yes | PK | `BHLS-GEX-YY-NNNNN` |
| `RELATED_RECORD_ID` | `TEXT` | As applicable | — | Linked entry/vehicle/pass ID |
| `EXCEPTION_TYPE` | `ENUM` | Yes | — | `MISSING_EXIT` / `OVERDUE_RGP` / `EXPIRED_CLEARANCE` / `UNREGISTERED_WORKER` / `CONTINGENCY_BACK_ENTRY` |
| `SEVERITY` | `ENUM` | Yes | — | `LOW` / `MEDIUM` / `HIGH` / `CRITICAL` |
| `DESCRIPTION` | `TEXT` | Yes | — | Factual discrepancy |
| `RAISED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Operator / System |
| `ESCALATED_TO` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Gate Supervisor / Safety / HR |
| `RESOLUTION_STATUS` | `ENUM` | Yes | — | `OPEN` / `UNDER_REVIEW` / `RESOLVED` / `REJECTED` |
| `RESOLUTION_NOTES` | `TEXT` | When closed | — | Corrective outcome |
*+ `SYS_COLS`*

### 01.12 `GATE_DAILY_SUMMARY` (Classification: `INTERNAL` — Read-Only Snapshot Sheet)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SUMMARY_ID` | `TEXT` | Yes | PK | `BHLS-GDS-YY-NNNNN` |
| `SUMMARY_DATE` | `DATE` | Yes | UNIQUE | Operational date |
| `EMPLOYEES_IN` | `INTEGER` | Yes | — | `>= 0`; derived count |
| `CONTRACTORS_IN` | `INTEGER` | Yes | — | `>= 0`; derived count |
| `VISITORS_IN` | `INTEGER` | Yes | — | `>= 0`; derived count |
| `OPEN_EXITS_COUNT` | `INTEGER` | Yes | — | Muster presence still inside |
| `VEHICLES_IN` | `INTEGER` | Yes | — | `>= 0` |
| `OVERDUE_RGP_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `OPEN_EXCEPTIONS_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `GENERATED_AT` | `DATETIME` | Yes | — | Last refresh time |
*+ `SYS_COLS`*

---

## WORKBOOK 02 — `02_HR` (11 SHEETS — `RESTRICTED` DOMAIN)

### 02.1 `EMPLOYEE_MASTER` (Classification: `RESTRICTED` — Exact `Doc06` §7 + Separation Fields)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EMPLOYEE_ID` | `TEXT` | Yes | PK | `BHLS-EMP-NNNNN` (immutable; former staff never deleted) |
| `EMPLOYEE_NAME` | `TEXT` | Yes | — | Legal full name |
| `EMPLOYMENT_TYPE` | `ENUM` | Yes | — | `PERMANENT` / `FIXED_TERM` / `DAILY_WAGE` / `PROBATION` / `TRAINEE` |
| `DEPARTMENT_ID` | `TEXT` | Yes | FK -> `DEPARTMENT_MASTER.DEPARTMENT_ID` | Valid department |
| `DESIGNATION_ID` | `TEXT` | Yes | FK -> `DESIGNATION_MASTER.DESIGNATION_ID` | Valid designation |
| `DATE_OF_JOINING` | `DATE` | Yes | — | Calendar date |
| `EMPLOYMENT_STATUS` | `ENUM` | Yes | — | `ACTIVE` / `ON_LEAVE` / `SUSPENDED` / `RESIGNED` / `TERMINATED` / `RETIRED` |
| `MOBILE_NUMBER` | `TEXT` | As approved | — | Masked from non-HR exports |
| `EMAIL` | `TEXT` | As applicable | — | Valid email format |
| `REPORTING_MANAGER_ID` | `TEXT` | As applicable | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Must not self-reference |
| `SEPARATION_DATE` | `DATE` | On exit | — | Must be `>= DATE_OF_JOINING` |
| `WORK_LOCATION` | `TEXT` | Yes | — | E.g. `JTRWF Khordha` |
*+ `SYS_COLS`*

### 02.2 `EMPLOYMENT_HISTORY` (Classification: `RESTRICTED` — Append-Only Lifecycle Events)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `HISTORY_ID` | `TEXT` | Yes | PK | `BHLS-EMH-YY-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Valid employee |
| `EVENT_TYPE` | `ENUM` | Yes | — | `ONBOARDING` / `TRANSFER` / `PROMOTION` / `STATUS_CHANGE` / `SEPARATION` / `REHIRE` |
| `EFFECTIVE_DATE` | `DATE` | Yes | — | Event effective date |
| `FROM_VALUE` | `TEXT` | As applicable | — | Prior dept/role/status |
| `TO_VALUE` | `TEXT` | Yes | — | New dept/role/status |
| `REMARKS` | `TEXT` | As applicable | — | Supporting note |
| `APPROVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Authorised HR manager |
*+ `SYS_COLS`*

### 02.3 `DEPARTMENT_MASTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DEPARTMENT_ID` | `TEXT` | Yes | PK | `BHLS-DEP-NNN` |
| `DEPARTMENT_CODE` | `TEXT` | Yes | UNIQUE | Short uppercase code |
| `DEPARTMENT_NAME` | `TEXT` | Yes | — | Official name |
| `HEAD_EMPLOYEE_ID` | `TEXT` | As applicable | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Department head |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 02.4 `DESIGNATION_MASTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DESIGNATION_ID` | `TEXT` | Yes | PK | `BHLS-DSG-NNN` |
| `DESIGNATION_CODE` | `TEXT` | Yes | UNIQUE | Unique code |
| `DESIGNATION_NAME` | `TEXT` | Yes | — | Job title |
| `JOB_GRADE` | `TEXT` | As applicable | — | Pay/skill band |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 02.5 `CONTRACTOR_MASTER` (Classification: `CONFIDENTIAL` — Authoritative Owner Pending `OMD-003`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CONTRACTOR_ID` | `TEXT` | Yes | PK | `BHLS-CTR-NNNN` |
| `CONTRACTOR_NAME` | `TEXT` | Yes | — | Legal firm name |
| `CONTACT_PERSON` | `TEXT` | Yes | — | Authorised representative |
| `CONTACT_PHONE` | `TEXT` | As approved | — | Phone number |
| `CONTRACT_REF` | `TEXT` | Yes | — | Work contract number |
| `VALID_FROM` | `DATE` | Yes | — | Start date |
| `VALID_TO` | `DATE` | Yes | — | Must be `>= VALID_FROM` |
| `COMPLIANCE_STATUS` | `ENUM` | Yes | — | `ELIGIBLE` / `EXPIRED` / `SUSPENDED` / `BLACKLISTED` |
*+ `SYS_COLS`*

### 02.6 `CONTRACTOR_WORKERS` (Classification: `RESTRICTED` — Pending `OMD-003`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CONTRACTOR_WORKER_ID` | `TEXT` | Yes | PK | `BHLS-CTW-NNNNN` |
| `CONTRACTOR_ID` | `TEXT` | Yes | FK -> `CONTRACTOR_MASTER.CONTRACTOR_ID` | Active contractor |
| `WORKER_NAME` | `TEXT` | Yes | — | Legal name |
| `SKILL_TRADE` | `TEXT` | Yes | — | Trade / skill role |
| `ID_PROOF_TYPE` | `ENUM` | Yes | — | Controlled ID enum |
| `ID_LAST4` | `TEXT` | Yes | — | 4 chars only |
| `SAFETY_INDUCTION_DONE` | `BOOLEAN` | Yes | — | Confirmed via `07_SAFETY` |
| `ELIGIBLE_FROM` | `DATE` | Yes | — | Pass validity start |
| `ELIGIBLE_TO` | `DATE` | Yes | — | Must be `>= ELIGIBLE_FROM` |
| `WORKER_STATUS` | `ENUM` | Yes | — | `ACTIVE` / `INACTIVE` / `EXPIRED` / `BLOCKED` |
*+ `SYS_COLS`*

### 02.7 `EMPLOYEE_DOCUMENTS` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EMP_DOC_ID` | `TEXT` | Yes | PK | `BHLS-EDC-YY-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Valid employee |
| `DOC_TYPE` | `ENUM` | Yes | — | `ID_PROOF` / `JOINING_FORM` / `QUALIFICATION_CERT` / `MEDICAL` / `EXIT_LETTER` |
| `DRIVE_FILE_ID` | `TEXT` | Yes | — | Stored inside restricted `BALSONS/02_HR/` |
| `DOC_HUB_REF_ID` | `TEXT` | As applicable | FK -> `09.DOCUMENT_REGISTER.DOCUMENT_ID` | Optional Document Hub cross-link |
| `EXPIRY_DATE` | `DATE` | As applicable | — | Alert if expiring |
| `VERIFIED_STATUS` | `ENUM` | Yes | — | `PENDING` / `VERIFIED` / `EXPIRED` / `REJECTED` |
*+ `SYS_COLS`*

### 02.8 `TRAINING_RECORDS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `HR_TRAINING_ID` | `TEXT` | Yes | PK | `BHLS-HTR-YY-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Valid employee |
| `PROGRAM_NAME` | `TEXT` | Yes | — | Training title |
| `TRAINING_TYPE` | `ENUM` | Yes | — | `HR_INDUCTION` / `TECHNICAL_SKILL` / `EQUIPMENT_CERT` |
| `COMPLETION_DATE` | `DATE` | Yes | — | Completion date |
| `VALID_UNTIL` | `DATE` | As applicable | — | Must be `>= COMPLETION_DATE` |
| `RESULT` | `ENUM` | Yes | — | `PASSED` / `FAILED` / `ATTENDED` |
| `EVIDENCE_DRIVE_ID` | `TEXT` | As applicable | — | Certificate file ID |
*+ `SYS_COLS`*

### 02.9 `QUALIFICATION_RECORDS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `QUALIFICATION_ID` | `TEXT` | Yes | PK | `BHLS-QLF-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Valid employee |
| `QUALIFICATION_NAME` | `TEXT` | Yes | — | Degree / ITI / license / trade cert |
| `INSTITUTION` | `TEXT` | As applicable | — | Awarding body |
| `YEAR_OBTAINED` | `INTEGER` | As applicable | — | 4-digit valid year |
| `VERIFIED` | `BOOLEAN` | Yes | — | Verified against original docs |
*+ `SYS_COLS`*

### 02.10 `HR_REQUESTS` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `HR_REQUEST_ID` | `TEXT` | Yes | PK | `BHLS-HRQ-YY-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `EMPLOYEE_MASTER.EMPLOYEE_ID` | Target employee |
| `REQUEST_TYPE` | `ENUM` | Yes | — | `ONBOARDING` / `TRANSFER` / `STATUS_UPDATE` / `SEPARATION` / `PROFILE_CORRECTION` |
| `REQUEST_PAYLOAD_JSON` | `JSON` | Yes | — | Structured requested change |
| `REQUESTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Initiator |
| `REQUEST_STATUS` | `ENUM` | Yes | — | `DRAFT` / `SUBMITTED` / `APPROVED` / `REJECTED` / `RETURNED` / `APPLIED` |
| `APPROVED_BY` | `TEXT` | At approval | FK -> `00.USERS.USER_ID` | Authorised HR approver |
| `APPROVED_AT` | `DATETIME` | At approval | — | Decision timestamp |
| `REJECTION_REASON` | `TEXT` | On reject/return | — | Mandatory when rejected/returned |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 02.11 `HR_CHANGE_LOG` (Classification: `RESTRICTED` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `HR_LOG_ID` | `TEXT` | Yes | PK | `BHLS-HRL-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Actor |
| `ENTITY_NAME` | `TEXT` | Yes | — | HR table name |
| `RECORD_ID` | `TEXT` | Yes | — | HR record PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `APPROVE` / `REJECT` / `EXPORT` |
| `CHANGED_SUMMARY` | `TEXT` | Yes | — | Summary masking PII |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |

---

## WORKBOOK 03 — `03_PAYROLL` (9 SHEETS — `RESTRICTED` DOMAIN)

### 03.1 `PAYROLL_CONFIG` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAY_CONFIG_KEY` | `TEXT` | Yes | PK | Setting name (`PF_RATE`, `ESIC_RATE`, `OVERTIME_MULTIPLIER`, `ROUNDING_RULE`) |
| `PAY_CONFIG_VALUE` | `TEXT` | Yes | — | Approved value only (`OMD-006`) |
| `EFFECTIVE_FROM` | `DATE` | Yes | — | Statutory effective date |
| `LEGAL_APPROVED_BY` | `TEXT` | Yes | — | BALSONS management/legal approval ref |
*+ `SYS_COLS`*

### 03.2 `PAY_PERIODS` (Classification: `RESTRICTED` — Supports Monthly & Daily-Wage Cycles per `Doc04` §5.4)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAY_PERIOD_ID` | `TEXT` | Yes | PK | `BHLS-PPD-YY-NNNN` |
| `PERIOD_CODE` | `TEXT` | Yes | UNIQUE | E.g. `2026-12-MONTHLY` |
| `PAYROLL_MODE` | `ENUM` | Yes | — | `MONTHLY_SALARY` / `DAILY_WAGE` |
| `START_DATE` | `DATE` | Yes | — | Period start |
| `END_DATE` | `DATE` | Yes | — | Must be `>= START_DATE` |
| `CALENDAR_DAYS` | `INTEGER` | Yes | — | `>= 1` |
| `PERIOD_STATUS` | `ENUM` | Yes | — | `OPEN` / `PROCESSING` / `UNDER_REVIEW` / `APPROVED` / `CLOSED` |
| `CLOSED_BY` | `TEXT` | On close | FK -> `00.USERS.USER_ID` | Blocks edits once `CLOSED` |
| `CLOSED_AT` | `DATETIME` | On close | — | Closure timestamp |
*+ `SYS_COLS`*

### 03.3 `ATTENDANCE_INPUT` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ATTENDANCE_ID` | `TEXT` | Yes | PK | `BHLS-ATT-YY-NNNNN` |
| `PAY_PERIOD_ID` | `TEXT` | Yes | FK -> `PAY_PERIODS.PAY_PERIOD_ID` | Must belong to `OPEN` period |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Active period employee |
| `WORKING_DAYS` | `DECIMAL` | Yes | — | `>= 0` |
| `PRESENT_DAYS` | `DECIMAL` | Yes | — | `>= 0` and `<= WORKING_DAYS` |
| `PAID_LEAVE_DAYS` | `DECIMAL` | Yes | — | `>= 0` |
| `OVERTIME_HOURS` | `DECIMAL` | Yes | — | `>= 0` |
| `SOURCE_REF` | `TEXT` | Yes | — | Approved attendance source reference |
| `VERIFIED_STATUS` | `ENUM` | Yes | — | `PENDING` / `VERIFIED` / `REJECTED` |
*+ `SYS_COLS`*

### 03.4 `SALARY_MASTER` (Classification: `RESTRICTED` — Strictly Isolated)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `SALARY_STRUCTURE_ID` | `TEXT` | Yes | PK | `BHLS-SAL-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Valid employee |
| `PAY_TYPE` | `ENUM` | Yes | — | `MONTHLY` / `DAILY_RATE` |
| `BASIC_OR_DAILY_RATE` | `DECIMAL` | Yes | — | `> 0` |
| `ALLOWANCES_JSON` | `JSON` | As applicable | — | Structured approved allowances |
| `DEDUCTION_RULES_JSON` | `JSON` | As applicable | — | Approved statutory flags (`PF`/`ESIC`/`PT`) |
| `BANK_ACCOUNT_MASKED` | `TEXT` | As applicable | — | Last 4 digits / verified ref only in main grid (`OMD-006`) |
| `EFFECTIVE_FROM` | `DATE` | Yes | — | Structure start date |
| `EFFECTIVE_TO` | `DATE` | As applicable | — | Null if active |
| `APPROVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Authorised payroll approver |
*+ `SYS_COLS`*

### 03.5 `PAYROLL_REGISTER` (Classification: `RESTRICTED` — Exact `Doc06` §8 + Extended Columns)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAYROLL_ID` | `TEXT` | Yes | PK | `BHLS-PAY-YY-NNNNN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Active/eligible employee |
| `PAY_PERIOD_ID` | `TEXT` | Yes | FK -> `PAY_PERIODS.PAY_PERIOD_ID` | Open/processing period |
| `WORKING_DAYS` | `NUMBER` | As applicable | — | `>= 0` |
| `PRESENT_DAYS` | `NUMBER` | As applicable | — | `>= 0` |
| `EARNINGS` | `DECIMAL` | Calculated | — | Server-calculated only; never negative |
| `DEDUCTIONS` | `DECIMAL` | Calculated | — | Server-calculated only; `>= 0` |
| `NET_PAY` | `DECIMAL` | Calculated | — | `EARNINGS - DEDUCTIONS`; `>= 0` |
| `APPROVAL_STATUS` | `ENUM` | Yes | — | `DRAFT` / `CALCULATED` / `SUBMITTED` / `APPROVED` / `RETURNED` / `PAID` |
| `APPROVED_BY` | `TEXT` | At approval | FK -> `00.USERS.USER_ID` | Authorised Payroll approver |
| `APPROVED_AT` | `DATETIME` | At approval | — | Decision timestamp |
| `PAYROLL_MODE` | `ENUM` | Yes | — | `MONTHLY_SALARY` / `DAILY_WAGE` |
| `OVERTIME_HOURS` | `DECIMAL` | Yes | — | `>= 0` |
| `OVERTIME_PAY` | `DECIMAL` | Calculated | — | Approved overtime formula (`OMD-006`) |
| `STATUTORY_BREAKUP_JSON` | `JSON` | Calculated | — | Itemised earnings & deductions |
| `PAYMENT_STATUS` | `ENUM` | Yes | — | `UNPAID` / `PROCESSING` / `PAID` / `ON_HOLD` |
| `PAYMENT_DATE` | `DATE` | When paid | — | Settlement date |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Prevents duplicate payroll row per period+emp |
*+ `SYS_COLS`*

### 03.6 `PAYROLL_ADJUSTMENTS` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ADJUSTMENT_ID` | `TEXT` | Yes | PK | `BHLS-PAD-YY-NNNNN` |
| `PAY_PERIOD_ID` | `TEXT` | Yes | FK -> `PAY_PERIODS.PAY_PERIOD_ID` | Open period |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Valid employee |
| `ADJUSTMENT_TYPE` | `ENUM` | Yes | — | `ADDITION` / `DEDUCTION` / `ARREAR` / `ADVANCE_RECOVERY` |
| `AMOUNT` | `DECIMAL` | Yes | — | `> 0` |
| `REASON` | `TEXT` | Yes | — | Mandatory justification |
| `APPROVAL_STATUS` | `ENUM` | Yes | — | `SUBMITTED` / `APPROVED` / `REJECTED` |
| `APPROVED_BY` | `TEXT` | At approval | FK -> `00.USERS.USER_ID` | Approver |
*+ `SYS_COLS`*

### 03.7 `PAYROLL_APPROVALS` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAY_APPROVAL_ID` | `TEXT` | Yes | PK | `BHLS-PAP-YY-NNNNN` |
| `PAY_PERIOD_ID` | `TEXT` | Yes | FK -> `PAY_PERIODS.PAY_PERIOD_ID` | Target period |
| `INITIATED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Submitting officer |
| `APPROVING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Cannot equal `INITIATED_BY` |
| `DECISION` | `ENUM` | Yes | — | `APPROVED` / `REJECTED` / `RETURNED` |
| `DECISION_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `REASON` | `TEXT` | On reject/return | — | Mandatory when not approved |
*+ `SYS_COLS`*

### 03.8 `PAYSLIP_REGISTER` (Classification: `RESTRICTED`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAYSLIP_ID` | `TEXT` | Yes | PK | `BHLS-PSL-YY-NNNNN` |
| `PAYROLL_ID` | `TEXT` | Yes | FK -> `PAYROLL_REGISTER.PAYROLL_ID` | Approved payroll line only |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Employee |
| `PAY_PERIOD_ID` | `TEXT` | Yes | FK -> `PAY_PERIODS.PAY_PERIOD_ID` | Period |
| `DRIVE_FILE_ID` | `TEXT` | As applicable | — | Restricted `BALSONS/03_PAYROLL/` PDF ref |
| `GENERATED_AT` | `DATETIME` | Yes | — | Generation time |
| `PAYSLIP_STATUS` | `ENUM` | Yes | — | `GENERATED` / `ISSUED` / `SUPERSEDED` |
*+ `SYS_COLS`*

### 03.9 `PAYROLL_AUDIT` (Classification: `RESTRICTED` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PAY_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-PAU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Verified payroll user |
| `ENTITY_NAME` | `TEXT` | Yes | — | Payroll sheet name |
| `RECORD_ID` | `TEXT` | Yes | — | Target PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `CALCULATE` / `APPROVE` / `REJECT` / `CLOSE` / `EXPORT` |
| `EVENT_SUMMARY` | `TEXT` | Yes | — | Masks bank details/individual salary amounts in shared logs |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |
