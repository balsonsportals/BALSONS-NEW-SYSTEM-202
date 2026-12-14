# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 2 — MASTER DATABASE ARCHITECTURE & CORE REGISTERS

**Phase:** Phase 2 — Master Database Design  
**Target Gate:** G2 — Database Blueprint & Data Dictionary Approval  
**Status:** APPROVED (Gate `G2` Approved on 2026-12-14 — Logical Design Only; Zero Live Sheets Created)  
**Governing References:** `BHLS-MDAD-001` (`Doc06`), `BAL-MPB-001 v2.0` (`Doc04` §7), `BHLS-PSRS-001` (`Doc02` §4), `BHLS-PGCQAS-001` (`Doc05` §8), `BHLS-MER-001` (`Doc07` §5 Phase 2), `Master Prompt` (§7)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. FINAL MASTER DATABASE ARCHITECTURE

1. **Physical Workbook Separation (`ADR-001`):** Ten separate BALSONS-owned Google Sheets files (`00_MASTER_CONTROL` through `09_DOCUMENT_HUB`). No monolithic database and no 11th Sync Hub spreadsheet.
2. **Reconciled Sheet Inventory (`110 -> 116` Sheets):** Preserves all `Doc06` sheets while resolving `Phase_0` conflicts:
   - `00_MASTER_CONTROL`: Expanded from `12` to **16 sheets** to unite `Doc01`/`Doc02` (`ACCESS_CONFIG`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX`, `ACCESS_AUDIT_LOG`) with `Doc06` (`USERS`, `ROLES`, `APPROVAL_MATRIX`, `ID_CONFIG`, `LOOKUP_MASTER`, `INTEGRATION_REGISTER`, `SCHEMA_REGISTER`, `AUDIT_LOG`, `CHANGE_REGISTER`, `SYSTEM_CONFIG`, `PORTAL_REGISTER`) (`CON-006`, `OMD-005`).
   - `01_GATE_ENTRY`: Expanded from `11` to **12 sheets** by adding `GATE_PASS_REGISTER` for explicit RGP/NRGP lifecycle tracking (`CON-008`, `OMD-009`) and converting Gate's contractor tables into read-only `CONTRACTOR_ELIGIBILITY_CACHE` + gate-specific `GATE_CONTRACTOR_LOG` (`CON-009`, `OMD-003`).
   - `02_HR`: Expanded from `10` to **11 sheets** by establishing `CONTRACTOR_MASTER` and `CONTRACTOR_WORKERS` authoritatively in HR (`OMD-003` Option A).
   - `03_PAYROLL` (`9`), `04_STORE` (`13`), `05_PURCHASE` (`11`), `06_OPERATIONS` (`11`), `07_SAFETY` (`12`), `08_REPORTS_MIS` (`13`), `09_DOCUMENT_HUB` (`8`): Retained cleanly at exact `Doc06` sheet counts with full field-level schemas replacing all 92 previously un-columned tables (`GAP-002`).
3. **Structural Sheet Standards (`Doc06` §3.1):** Row 1 = single frozen header row (`UPPER_SNAKE_CASE` column names); 1 record per row; 1 field per column; zero merged cells in data tables; zero blank rows inside active ranges; zero inline manual subtotals; zero formulas overwriting stored records; consistent `YYYY-MM-DD` / `ISO-8601` IST (`+05:30`) date/time formats; numeric IDs forced as `TEXT` (`@` sheet format).
4. **Common System Fields (`Doc06` §3.2):** Every operational/master table includes `RECORD_STATUS`, `CREATED_AT`, `CREATED_BY`, `UPDATED_AT`, `UPDATED_BY`, `SOURCE_PORTAL`, `SCHEMA_VERSION` alongside its explicit domain primary key (`RECORD_ID` mapped to the entity PK such as `EMPLOYEE_ID`, `ENTRY_ID`, `PO_ID`), plus `IDEMPOTENCY_KEY` on every transactional write sheet (`Doc04` §7.4).
5. **Logical Data Types (`Doc06` §3.3):** Restricted strictly to `TEXT`, `NUMBER`, `INTEGER`, `DECIMAL`, `DATE`, `TIME`, `DATETIME`, `BOOLEAN`, `ENUM`, `URL`, `JSON`.
6. **Non-Atomic Write & Concurrency Standard (`Doc06` §19):** All writes pass server-side validation, `LockService` sequence reservation, batch `setValues()`, `SpreadsheetApp.flush()`, and read-back verification. Cross-workbook updates coordinate asynchronously via `IntegrationService` (`INT-001`–`INT-013`).

---

## 2. WORKBOOK & SHEET REGISTER (ALL 116 SHEETS ACROSS 10 WORKBOOKS)

| Workbook | Sheet Count | Sheet Names (Exact Tab Identifiers) | Indexing / Search Strategy (`Master Prompt` §7) | Retention & Backup Tier (`OMD-013`, `OMD-018`) |
|---|---|---|---|---|
| **`00_MASTER_CONTROL`** | 16 | `SYSTEM_CONFIG`, `ACCESS_CONFIG`, `USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `ROLES`, `PORTAL_ACCESS_MATRIX`, `PORTAL_REGISTER`, `ID_CONFIG`, `LOOKUP_MASTER`, `INTEGRATION_REGISTER`, `APPROVAL_MATRIX`, `SCHEMA_REGISTER`, `ACCESS_AUDIT_LOG`, `AUDIT_LOG`, `CHANGE_REGISTER` | In-memory Map / `CacheService` (short TTL ≤60s for read lookups); binary/key lookup on `USER_ID`, `GOOGLE_EMAIL`, `ID_CATEGORY` | Tier 1 backup (twice daily); `AUDIT_LOG` & `CHANGE_REGISTER` archived annually after approved statutory window |
| **`01_GATE_ENTRY`** | 12 | `PERSON_ENTRY`, `VISITOR_REGISTER`, `CONTRACTOR_ELIGIBILITY_CACHE`, `GATE_CONTRACTOR_LOG`, `VEHICLE_REGISTER`, `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, `GATE_PASS_REGISTER`, `TOOL_EQUIPMENT_MOVEMENT`, `CLEARANCE_REGISTER`, `GATE_EXCEPTION_LOG`, `GATE_DAILY_SUMMARY` | Active-day / open-exit index filter on `ENTRY_STATUS`, `ENTRY_TIME`, `PASS_STATUS`; `GATE_DAILY_SUMMARY` avoids full-history scans | Tier 1 backup (twice daily); closed gate rows archived per FY (`99_BACKUP_ARCHIVE/`) at >25,000 rows |
| **`02_HR`** | 11 | `EMPLOYEE_MASTER`, `EMPLOYMENT_HISTORY`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER`, `CONTRACTOR_MASTER`, `CONTRACTOR_WORKERS`, `EMPLOYEE_DOCUMENTS`, `TRAINING_RECORDS`, `QUALIFICATION_RECORDS`, `HR_REQUESTS`, `HR_CHANGE_LOG` | Keyed by `EMPLOYEE_ID`, `CONTRACTOR_ID`, `DEPARTMENT_ID`; active employee filter index | Tier 2 backup (daily); former employee records retained permanently per labour law (`OMD-013`) |
| **`03_PAYROLL`** | 9 | `PAYROLL_CONFIG`, `PAY_PERIODS`, `ATTENDANCE_INPUT`, `SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYROLL_ADJUSTMENTS`, `PAYROLL_APPROVALS`, `PAYSLIP_REGISTER`, `PAYROLL_AUDIT` | Composite index on `PAY_PERIOD_ID` + `EMPLOYEE_ID`; period-partitioned batch reads | Tier 2 backup (daily); statutory payroll retention (`>= 8 years` proposed for `DB-008`) |
| **`04_STORE`** | 13 | `ITEM_MASTER`, `CATEGORY_MASTER`, `LOCATION_MASTER`, `OPENING_STOCK`, `STOCK_RECEIPTS`, `STOCK_ISSUES`, `STOCK_RETURNS`, `STOCK_ADJUSTMENTS`, `TOOL_REGISTER`, `TOOL_ALLOCATION`, `TOOL_ISSUE_RETURN`, `STOCK_RECONCILIATION`, `STORE_AUDIT` | Keyed by `ITEM_ID`, `TOOL_ID`, `LOCATION_ID`; stock balances computed from opening + movements and verified in `STOCK_RECONCILIATION` | Tier 1 backup (twice daily); FY stock rollover after `STOCK_RECONCILIATION` sign-off |
| **`05_PURCHASE`** | 11 | `VENDOR_MASTER`, `PURCHASE_REQUESTS`, `PR_ITEMS`, `QUOTATION_REGISTER`, `QUOTATION_ITEMS`, `COMPARATIVE_STATEMENT`, `PURCHASE_ORDERS`, `PO_ITEMS`, `DELIVERY_TRACKER`, `PURCHASE_APPROVALS`, `PURCHASE_AUDIT` | Keyed by `PR_ID`, `PO_ID`, `VENDOR_ID`; filter open PR/PO statuses before scanning line tables | Tier 2 backup (daily); commercial & tax retention per statutory period (`OMD-013`) |
| **`06_OPERATIONS`** | 11 | `EQUIPMENT_MASTER`, `EQUIPMENT_STATUS`, `EQUIPMENT_DEPLOYMENT`, `WORK_ORDER_REGISTER`, `WORK_ORDER_TASKS`, `DAILY_PROGRESS`, `MANPOWER_DEPLOYMENT`, `EQUIPMENT_LOG`, `DOWNTIME_REGISTER`, `OPERATIONS_APPROVALS`, `OPERATIONS_AUDIT` | Keyed by `WORK_ORDER_ID`, `EQUIPMENT_ID`, `AREA_ID`, `PROGRESS_DATE` | Tier 2 backup (daily); project-closed records archived post-completion review |
| **`07_SAFETY`** | 12 | `SAFETY_CONFIG`, `AREA_MASTER`, `SAFETY_INSPECTIONS`, `HAZARD_REGISTER`, `INCIDENT_REGISTER`, `NEAR_MISS_REGISTER`, `TOOLBOX_TALKS`, `TRAINING_REGISTER`, `PPE_REGISTER`, `PERMIT_REGISTER`, `CORRECTIVE_ACTIONS`, `SAFETY_AUDIT` | Keyed by `PERMIT_ID`, `INCIDENT_ID`, `EMPLOYEE_ID`, `AREA_ID`, `EXPIRY_DATE` | Tier 2 backup (daily); incident & training records retained long-term (never deleted) |
| **`08_REPORTS_MIS`** | 13 | `REPORT_CONFIG`, `SOURCE_REGISTER`, `SYNC_REGISTER`, `DAILY_GATE_MIS`, `HR_MIS`, `PAYROLL_MIS`, `STORE_MIS`, `PURCHASE_MIS`, `OPERATIONS_MIS`, `SAFETY_MIS`, `MANAGEMENT_DASHBOARD`, `REPORT_RUN_LOG`, `DATA_QUALITY_LOG` | Keyed by `REPORT_PERIOD`, `PORTAL_ID`, `RUN_ID`; snapshot tables store compact aggregates only | Tier 2 backup (daily); run & data-quality logs rotated annually |
| **`09_DOCUMENT_HUB`** | 8 | `DOCUMENT_REGISTER`, `DOCUMENT_CATEGORIES`, `DOCUMENT_REVISIONS`, `DOCUMENT_ACCESS`, `DOCUMENT_DISTRIBUTION`, `DOCUMENT_EXPIRY`, `DOCUMENT_APPROVALS`, `DOCUMENT_AUDIT` | Keyed by `DOCUMENT_ID`, `DRIVE_FILE_ID`, `DOCUMENT_STATUS`, `REVIEW_DATE` | Tier 2 backup (daily); superseded revisions preserved immutably in metadata & Drive |

---

## 3. PRIMARY KEY REGISTER & `ID_CONFIG` STANDARD (`BHLS` PREFIX MANDATE)

*Enforces `Doc06` §4.1–4.4: `BHLS` prefix strictly replaces `JTRWF`; sequence numbers generated solely via server-side `IDService` inside `LockService`; zero row-number or formula-based IDs. Proposed patterns await `DB-001` / `DB-002` sign-off (`OMD-002`).*

| Workbook | Sheet Name | Primary Key Column | Proposed ID Pattern (`ID_CATEGORY`) | Seq Len | Reset Rule |
|---|---|---|---|---:|---|
| `00_MASTER_CONTROL` | `SYSTEM_CONFIG` | `CONFIG_KEY` | Upper-snake unique config key | N/A | Static |
| `00_MASTER_CONTROL` | `ACCESS_CONFIG` | `SETTING_KEY` | Upper-snake unique security key | N/A | Static |
| `00_MASTER_CONTROL` | `USERS` | `USER_ID` | `BHLS-USR-NNNNN` (`USR`) | 5 | Continuous |
| `00_MASTER_CONTROL` | `ACCESS_GROUPS` | `GROUP_ID` | `BHLS-GRP-NNN` (`GRP`) | 3 | Continuous |
| `00_MASTER_CONTROL` | `GROUP_MEMBERS` | `MEMBERSHIP_ID` | `BHLS-MEM-NNNNN` (`MEM`) | 5 | Continuous |
| `00_MASTER_CONTROL` | `ROLES` | `ROLE_ID` | `BHLS-ROL-NNN` (`ROL`) | 3 | Continuous |
| `00_MASTER_CONTROL` | `PORTAL_ACCESS_MATRIX` | `PERMISSION_ID` | `BHLS-PRM-NNNNN` (`PRM`) | 5 | Continuous |
| `00_MASTER_CONTROL` | `PORTAL_REGISTER` | `PORTAL_ID` | `PORTAL_00`..`PORTAL_09` | N/A | Static |
| `00_MASTER_CONTROL` | `ID_CONFIG` | `ID_CATEGORY` | Unique category code (e.g., `ENT`, `EMP`) | N/A | Static |
| `00_MASTER_CONTROL` | `LOOKUP_MASTER` | `LOOKUP_ID` | `BHLS-LKP-NNNNN` (`LKP`) | 5 | Continuous |
| `00_MASTER_CONTROL` | `INTEGRATION_REGISTER` | `INTERFACE_ID` | `INT-001`..`INT-NNN` | 3 | Continuous |
| `00_MASTER_CONTROL` | `APPROVAL_MATRIX` | `RULE_ID` | `BHLS-APR-NNNNN` (`APR`) | 5 | Continuous |
| `00_MASTER_CONTROL` | `SCHEMA_REGISTER` | `SCHEMA_ENTRY_ID` | `BHLS-SCH-NNNNN` (`SCH`) | 5 | Continuous |
| `00_MASTER_CONTROL` | `ACCESS_AUDIT_LOG` | `ACCESS_AUDIT_ID` | `BHLS-AAU-YY-NNNNN` (`AAU`) | 5 | Annual |
| `00_MASTER_CONTROL` | `AUDIT_LOG` | `AUDIT_ID` | `BHLS-AUD-YY-NNNNN` (`AUD`) | 5 | Annual |
| `00_MASTER_CONTROL` | `CHANGE_REGISTER` | `CHANGE_ID` | `BHLS-CR-YY-NNNN` (`CR`) | 4 | Annual |
| `01_GATE_ENTRY` | `PERSON_ENTRY` | `ENTRY_ID` | `BHLS-GEP-YY-NNNNN` (`GEP`) | 5 | Annual |
| `01_GATE_ENTRY` | `VISITOR_REGISTER` | `VISITOR_ID` | `BHLS-VIS-YY-NNNNN` (`VIS`) | 5 | Annual |
| `01_GATE_ENTRY` | `CONTRACTOR_ELIGIBILITY_CACHE` | `CACHE_ID` | `BHLS-CEC-NNNNN` (`CEC`) | 5 | Continuous |
| `01_GATE_ENTRY` | `GATE_CONTRACTOR_LOG` | `GATE_CTR_LOG_ID` | `BHLS-GCL-YY-NNNNN` (`GCL`) | 5 | Annual |
| `01_GATE_ENTRY` | `VEHICLE_REGISTER` | `VEHICLE_ENTRY_ID` | `BHLS-VEH-YY-NNNNN` (`VEH`) | 5 | Annual |
| `01_GATE_ENTRY` | `MATERIAL_INWARD` | `INWARD_ID` | `BHLS-MIN-YY-NNNNN` (`MIN`) | 5 | Annual |
| `01_GATE_ENTRY` | `MATERIAL_OUTWARD` | `OUTWARD_ID` | `BHLS-MOT-YY-NNNNN` (`MOT`) | 5 | Annual |
| `01_GATE_ENTRY` | `GATE_PASS_REGISTER` | `GATE_PASS_ID` | `BHLS-GP-YY-NNNNN` (`GP`) | 5 | Annual |
| `01_GATE_ENTRY` | `TOOL_EQUIPMENT_MOVEMENT` | `MOVEMENT_ID` | `BHLS-GTM-YY-NNNNN` (`GTM`) | 5 | Annual |
| `01_GATE_ENTRY` | `CLEARANCE_REGISTER` | `CLEARANCE_ID` | `BHLS-CLR-YY-NNNNN` (`CLR`) | 5 | Annual |
| `01_GATE_ENTRY` | `GATE_EXCEPTION_LOG` | `EXCEPTION_ID` | `BHLS-GEX-YY-NNNNN` (`GEX`) | 5 | Annual |
| `01_GATE_ENTRY` | `GATE_DAILY_SUMMARY` | `SUMMARY_ID` | `BHLS-GDS-YY-NNNNN` (`GDS`) | 5 | Annual |
| `02_HR` | `EMPLOYEE_MASTER` | `EMPLOYEE_ID` | `BHLS-EMP-NNNNN` (`EMP`) | 5 | Continuous |
| `02_HR` | `EMPLOYMENT_HISTORY` | `HISTORY_ID` | `BHLS-EMH-YY-NNNNN` (`EMH`) | 5 | Annual |
| `02_HR` | `DEPARTMENT_MASTER` | `DEPARTMENT_ID` | `BHLS-DEP-NNN` (`DEP`) | 3 | Continuous |
| `02_HR` | `DESIGNATION_MASTER` | `DESIGNATION_ID` | `BHLS-DSG-NNN` (`DSG`) | 3 | Continuous |
| `02_HR` | `CONTRACTOR_MASTER` | `CONTRACTOR_ID` | `BHLS-CTR-NNNN` (`CTR`) | 4 | Continuous |
| `02_HR` | `CONTRACTOR_WORKERS` | `CONTRACTOR_WORKER_ID` | `BHLS-CTW-NNNNN` (`CTW`) | 5 | Continuous |
| `02_HR` | `EMPLOYEE_DOCUMENTS` | `EMP_DOC_ID` | `BHLS-EDC-YY-NNNNN` (`EDC`) | 5 | Annual |
| `02_HR` | `TRAINING_RECORDS` | `HR_TRAINING_ID` | `BHLS-HTR-YY-NNNNN` (`HTR`) | 5 | Annual |
| `02_HR` | `QUALIFICATION_RECORDS` | `QUALIFICATION_ID` | `BHLS-QLF-NNNNN` (`QLF`) | 5 | Continuous |
| `02_HR` | `HR_REQUESTS` | `HR_REQUEST_ID` | `BHLS-HRQ-YY-NNNNN` (`HRQ`) | 5 | Annual |
| `02_HR` | `HR_CHANGE_LOG` | `HR_LOG_ID` | `BHLS-HRL-YY-NNNNN` (`HRL`) | 5 | Annual |
| `03_PAYROLL` | `PAYROLL_CONFIG` | `PAY_CONFIG_KEY` | Upper-snake unique payroll setting | N/A | Static |
| `03_PAYROLL` | `PAY_PERIODS` | `PAY_PERIOD_ID` | `BHLS-PPD-YY-NNNN` (`PPD`) | 4 | Annual |
| `03_PAYROLL` | `ATTENDANCE_INPUT` | `ATTENDANCE_ID` | `BHLS-ATT-YY-NNNNN` (`ATT`) | 5 | Annual |
| `03_PAYROLL` | `SALARY_MASTER` | `SALARY_STRUCTURE_ID` | `BHLS-SAL-NNNNN` (`SAL`) | 5 | Continuous |
| `03_PAYROLL` | `PAYROLL_REGISTER` | `PAYROLL_ID` | `BHLS-PAY-YY-NNNNN` (`PAY`) | 5 | Annual |
| `03_PAYROLL` | `PAYROLL_ADJUSTMENTS` | `ADJUSTMENT_ID` | `BHLS-PAD-YY-NNNNN` (`PAD`) | 5 | Annual |
| `03_PAYROLL` | `PAYROLL_APPROVALS` | `PAY_APPROVAL_ID` | `BHLS-PAP-YY-NNNNN` (`PAP`) | 5 | Annual |
| `03_PAYROLL` | `PAYSLIP_REGISTER` | `PAYSLIP_ID` | `BHLS-PSL-YY-NNNNN` (`PSL`) | 5 | Annual |
| `03_PAYROLL` | `PAYROLL_AUDIT` | `PAY_AUDIT_ID` | `BHLS-PAU-YY-NNNNN` (`PAU`) | 5 | Annual |
| `04_STORE` | `ITEM_MASTER` | `ITEM_ID` | `BHLS-ITM-NNNNN` (`ITM`) | 5 | Continuous |
| `04_STORE` | `CATEGORY_MASTER` | `CATEGORY_ID` | `BHLS-CAT-NNNN` (`CAT`) | 4 | Continuous |
| `04_STORE` | `LOCATION_MASTER` | `LOCATION_ID` | `BHLS-LOC-NNNN` (`LOC`) | 4 | Continuous |
| `04_STORE` | `OPENING_STOCK` | `OPENING_ID` | `BHLS-OPS-YY-NNNNN` (`OPS`) | 5 | Annual |
| `04_STORE` | `STOCK_RECEIPTS` | `RECEIPT_ID` | `BHLS-STR-YY-NNNNN` (`STR`) | 5 | Annual |
| `04_STORE` | `STOCK_ISSUES` | `ISSUE_ID` | `BHLS-STI-YY-NNNNN` (`STI`) | 5 | Annual |
| `04_STORE` | `STOCK_RETURNS` | `RETURN_ID` | `BHLS-SRT-YY-NNNNN` (`SRT`) | 5 | Annual |
| `04_STORE` | `STOCK_ADJUSTMENTS` | `ADJUSTMENT_ID` | `BHLS-SAD-YY-NNNNN` (`SAD`) | 5 | Annual |
| `04_STORE` | `TOOL_REGISTER` | `TOOL_ID` | `BHLS-TOL-NNNNN` (`TOL`) | 5 | Continuous |
| `04_STORE` | `TOOL_ALLOCATION` | `ALLOCATION_ID` | `BHLS-TAL-YY-NNNNN` (`TAL`) | 5 | Annual |
| `04_STORE` | `TOOL_ISSUE_RETURN` | `TOOL_TXN_ID` | `BHLS-TTX-YY-NNNNN` (`TTX`) | 5 | Annual |
| `04_STORE` | `STOCK_RECONCILIATION` | `RECON_ID` | `BHLS-SRC-YY-NNNNN` (`SRC`) | 5 | Annual |
| `04_STORE` | `STORE_AUDIT` | `STORE_AUDIT_ID` | `BHLS-SAU-YY-NNNNN` (`SAU`) | 5 | Annual |
| `05_PURCHASE` | `VENDOR_MASTER` | `VENDOR_ID` | `BHLS-VND-NNNN` (`VND`) | 4 | Continuous |
| `05_PURCHASE` | `PURCHASE_REQUESTS` | `PR_ID` | `BHLS-PR-YY-NNNNN` (`PR`) | 5 | Annual |
| `05_PURCHASE` | `PR_ITEMS` | `PR_ITEM_ID` | `BHLS-PRI-YY-NNNNN` (`PRI`) | 5 | Annual |
| `05_PURCHASE` | `QUOTATION_REGISTER` | `QUOTATION_ID` | `BHLS-QTN-YY-NNNNN` (`QTN`) | 5 | Annual |
| `05_PURCHASE` | `QUOTATION_ITEMS` | `QUOTATION_ITEM_ID` | `BHLS-QTI-YY-NNNNN` (`QTI`) | 5 | Annual |
| `05_PURCHASE` | `COMPARATIVE_STATEMENT` | `CS_ID` | `BHLS-CS-YY-NNNNN` (`CS`) | 5 | Annual |
| `05_PURCHASE` | `PURCHASE_ORDERS` | `PO_ID` | `BHLS-PO-YY-NNNNN` (`PO`) | 5 | Annual |
| `05_PURCHASE` | `PO_ITEMS` | `PO_ITEM_ID` | `BHLS-POI-YY-NNNNN` (`POI`) | 5 | Annual |
| `05_PURCHASE` | `DELIVERY_TRACKER` | `DELIVERY_ID` | `BHLS-DLV-YY-NNNNN` (`DLV`) | 5 | Annual |
| `05_PURCHASE` | `PURCHASE_APPROVALS` | `PUR_APPROVAL_ID` | `BHLS-PUA-YY-NNNNN` (`PUA`) | 5 | Annual |
| `05_PURCHASE` | `PURCHASE_AUDIT` | `PUR_AUDIT_ID` | `BHLS-PUU-YY-NNNNN` (`PUU`) | 5 | Annual |
| `06_OPERATIONS` | `EQUIPMENT_MASTER` | `EQUIPMENT_ID` | `BHLS-EQP-NNNN` (`EQP`) | 4 | Continuous |
| `06_OPERATIONS` | `EQUIPMENT_STATUS` | `EQP_STATUS_ID` | `BHLS-EQS-YY-NNNNN` (`EQS`) | 5 | Annual |
| `06_OPERATIONS` | `EQUIPMENT_DEPLOYMENT` | `EQP_DEPLOY_ID` | `BHLS-EQD-YY-NNNNN` (`EQD`) | 5 | Annual |
| `06_OPERATIONS` | `WORK_ORDER_REGISTER` | `WORK_ORDER_ID` | `BHLS-WO-YY-NNNNN` (`WO`) | 5 | Annual |
| `06_OPERATIONS` | `WORK_ORDER_TASKS` | `TASK_ID` | `BHLS-WOT-YY-NNNNN` (`WOT`) | 5 | Annual |
| `06_OPERATIONS` | `DAILY_PROGRESS` | `PROGRESS_ID` | `BHLS-DPR-YY-NNNNN` (`DPR`) | 5 | Annual |
| `06_OPERATIONS` | `MANPOWER_DEPLOYMENT` | `MP_DEPLOY_ID` | `BHLS-MPD-YY-NNNNN` (`MPD`) | 5 | Annual |
| `06_OPERATIONS` | `EQUIPMENT_LOG` | `EQP_LOG_ID` | `BHLS-EQL-YY-NNNNN` (`EQL`) | 5 | Annual |
| `06_OPERATIONS` | `DOWNTIME_REGISTER` | `DOWNTIME_ID` | `BHLS-DWT-YY-NNNNN` (`DWT`) | 5 | Annual |
| `06_OPERATIONS` | `OPERATIONS_APPROVALS` | `OPS_APPROVAL_ID` | `BHLS-OPA-YY-NNNNN` (`OPA`) | 5 | Annual |
| `06_OPERATIONS` | `OPERATIONS_AUDIT` | `OPS_AUDIT_ID` | `BHLS-OPU-YY-NNNNN` (`OPU`) | 5 | Annual |
| `07_SAFETY` | `SAFETY_CONFIG` | `SAFETY_CONFIG_KEY` | Upper-snake unique safety setting | N/A | Static |
| `07_SAFETY` | `AREA_MASTER` | `AREA_ID` | `BHLS-ARE-NNNN` (`ARE`) | 4 | Continuous |
| `07_SAFETY` | `SAFETY_INSPECTIONS` | `INSPECTION_ID` | `BHLS-INS-YY-NNNNN` (`INS`) | 5 | Annual |
| `07_SAFETY` | `HAZARD_REGISTER` | `HAZARD_ID` | `BHLS-HAZ-YY-NNNNN` (`HAZ`) | 5 | Annual |
| `07_SAFETY` | `INCIDENT_REGISTER` | `INCIDENT_ID` | `BHLS-INC-YY-NNNNN` (`INC`) | 5 | Annual |
| `07_SAFETY` | `NEAR_MISS_REGISTER` | `NEAR_MISS_ID` | `BHLS-NMR-YY-NNNNN` (`NMR`) | 5 | Annual |
| `07_SAFETY` | `TOOLBOX_TALKS` | `TBT_ID` | `BHLS-TBT-YY-NNNNN` (`TBT`) | 5 | Annual |
| `07_SAFETY` | `TRAINING_REGISTER` | `SAFETY_TRN_ID` | `BHLS-STRN-YY-NNNNN` (`STRN`) | 5 | Annual |
| `07_SAFETY` | `PPE_REGISTER` | `PPE_ISSUE_ID` | `BHLS-PPE-YY-NNNNN` (`PPE`) | 5 | Annual |
| `07_SAFETY` | `PERMIT_REGISTER` | `PERMIT_ID` | `BHLS-PTW-YY-NNNNN` (`PTW`) | 5 | Annual |
| `07_SAFETY` | `CORRECTIVE_ACTIONS` | `CAPA_ID` | `BHLS-CAP-YY-NNNNN` (`CAP`) | 5 | Annual |
| `07_SAFETY` | `SAFETY_AUDIT` | `SAFETY_AUDIT_ID` | `BHLS-SFU-YY-NNNNN` (`SFU`) | 5 | Annual |
| `08_REPORTS_MIS` | `REPORT_CONFIG` | `REPORT_ID` | `BHLS-RPT-NNN` (`RPT`) | 3 | Continuous |
| `08_REPORTS_MIS` | `SOURCE_REGISTER` | `SOURCE_ID` | `BHLS-SRC-NNN` (`SRC`) | 3 | Continuous |
| `08_REPORTS_MIS` | `SYNC_REGISTER` | `SYNC_EVENT_ID` | `BHLS-EVT-YY-NNNNN` (`EVT`) | 5 | Annual |
| `08_REPORTS_MIS` | `DAILY_GATE_MIS` | `GATE_MIS_ID` | `BHLS-MGE-YY-NNNNN` (`MGE`) | 5 | Annual |
| `08_REPORTS_MIS` | `HR_MIS` | `HR_MIS_ID` | `BHLS-MHR-YY-NNNNN` (`MHR`) | 5 | Annual |
| `08_REPORTS_MIS` | `PAYROLL_MIS` | `PAY_MIS_ID` | `BHLS-MPY-YY-NNNNN` (`MPY`) | 5 | Annual |
| `08_REPORTS_MIS` | `STORE_MIS` | `STORE_MIS_ID` | `BHLS-MST-YY-NNNNN` (`MST`) | 5 | Annual |
| `08_REPORTS_MIS` | `PURCHASE_MIS` | `PUR_MIS_ID` | `BHLS-MPU-YY-NNNNN` (`MPU`) | 5 | Annual |
| `08_REPORTS_MIS` | `OPERATIONS_MIS` | `OPS_MIS_ID` | `BHLS-MOP-YY-NNNNN` (`MOP`) | 5 | Annual |
| `08_REPORTS_MIS` | `SAFETY_MIS` | `SAF_MIS_ID` | `BHLS-MSF-YY-NNNNN` (`MSF`) | 5 | Annual |
| `08_REPORTS_MIS` | `MANAGEMENT_DASHBOARD` | `DASHBOARD_ROW_ID` | `BHLS-MDB-YY-NNNNN` (`MDB`) | 5 | Annual |
| `08_REPORTS_MIS` | `REPORT_RUN_LOG` | `RUN_ID` | `BHLS-RUN-YY-NNNNN` (`RUN`) | 5 | Annual |
| `08_REPORTS_MIS` | `DATA_QUALITY_LOG` | `DQ_ID` | `BHLS-DQ-YY-NNNNN` (`DQ`) | 5 | Annual |
| `09_DOCUMENT_HUB` | `DOCUMENT_REGISTER` | `DOCUMENT_ID` | `BHLS-DOC-NNNNN` (`DOC`) | 5 | Continuous |
| `09_DOCUMENT_HUB` | `DOCUMENT_CATEGORIES` | `DOC_CAT_ID` | `BHLS-DCT-NNN` (`DCT`) | 3 | Continuous |
| `09_DOCUMENT_HUB` | `DOCUMENT_REVISIONS` | `DOC_REV_ID` | `BHLS-DRV-YY-NNNNN` (`DRV`) | 5 | Annual |
| `09_DOCUMENT_HUB` | `DOCUMENT_ACCESS` | `DOC_ACCESS_ID` | `BHLS-DAC-NNNNN` (`DAC`) | 5 | Continuous |
| `09_DOCUMENT_HUB` | `DOCUMENT_DISTRIBUTION` | `DISTRIBUTION_ID` | `BHLS-DDS-YY-NNNNN` (`DDS`) | 5 | Annual |
| `09_DOCUMENT_HUB` | `DOCUMENT_EXPIRY` | `EXPIRY_TRACK_ID` | `BHLS-DEX-YY-NNNNN` (`DEX`) | 5 | Annual |
| `09_DOCUMENT_HUB` | `DOCUMENT_APPROVALS` | `DOC_APPROVAL_ID` | `BHLS-DAP-YY-NNNNN` (`DAP`) | 5 | Annual |
| `09_DOCUMENT_HUB` | `DOCUMENT_AUDIT` | `DOC_AUDIT_ID` | `BHLS-DAU-YY-NNNNN` (`DAU`) | 5 | Annual |

---

## 4. RELATIONSHIP REGISTER (INTRA-WORKBOOK & CROSS-WORKBOOK FOREIGN KEYS)

*Extends `Doc06` §15 (14 baseline links) across the complete 116-sheet model. All relationships reference immutable primary keys—never row positions or display names.*

| Rel ID | Parent Workbook & Table (PK) | Child Workbook & Table (FK Column) | Cardinality | Cross-Workbook? | Enforcement Rule |
|---|---|---|---|---|---|
| **REL-001** | `00.USERS` (`USER_ID`) | `00.GROUP_MEMBERS` (`USER_ID`) | 1:N | No | Must exist & be `ACTIVE` |
| **REL-002** | `00.ACCESS_GROUPS` (`GROUP_ID`) | `00.GROUP_MEMBERS` (`GROUP_ID`) & `00.PORTAL_ACCESS_MATRIX` (`GROUP_ID`) | 1:N | No | Default-deny unless explicit row exists |
| **REL-003** | `00.ROLES` (`ROLE_ID`) | `00.PORTAL_ACCESS_MATRIX` (`ROLE_ID`) & `00.APPROVAL_MATRIX` (`APPROVER_ROLE_ID`) | 1:N | No | Strictly validated on server |
| **REL-004** | `00.PORTAL_REGISTER` (`PORTAL_ID`) | `00.PORTAL_ACCESS_MATRIX` (`PORTAL_ID`), `00.AUDIT_LOG` (`PORTAL_ID`), `00.SCHEMA_REGISTER` (`WORKBOOK_ID`) | 1:N | No | Controlled enum `PORTAL_00`..`PORTAL_09` |
| **REL-005** | `02.EMPLOYEE_MASTER` (`EMPLOYEE_ID`) | `00.USERS` (`EMPLOYEE_ID`) | 1:1 (nullable for external admin) | Yes (`INT-001`) | Links portal user identity to HR master |
| **REL-006** | `02.DEPARTMENT_MASTER` (`DEPARTMENT_ID`) | `02.EMPLOYEE_MASTER` (`DEPARTMENT_ID`), `05.PURCHASE_REQUESTS` (`DEPARTMENT_ID`) | 1:N | Yes | Validated via `LOOKUP_MASTER` / `02_HR` |
| **REL-007** | `02.DESIGNATION_MASTER` (`DESIGNATION_ID`) | `02.EMPLOYEE_MASTER` (`DESIGNATION_ID`) | 1:N | No | Must be active designation |
| **REL-008** | `02.EMPLOYEE_MASTER` (`EMPLOYEE_ID`) | `01.PERSON_ENTRY` (`PERSON_ID` when `PERSON_TYPE=EMPLOYEE`) | 1:N | Yes (`INT-002`) | Fail-closed active eligibility check |
| **REL-009** | `02.CONTRACTOR_MASTER` (`CONTRACTOR_ID`) | `02.CONTRACTOR_WORKERS` (`CONTRACTOR_ID`), `01.CONTRACTOR_ELIGIBILITY_CACHE` (`CONTRACTOR_ID`) | 1:N | Yes (`INT-002`) | Pending final confirmation `OMD-003` |
| **REL-010** | `02.CONTRACTOR_WORKERS` (`CONTRACTOR_WORKER_ID`) | `01.GATE_CONTRACTOR_LOG` (`CONTRACTOR_WORKER_ID`), `01.PERSON_ENTRY` (`PERSON_ID`) | 1:N | Yes (`INT-002`) | Fail-closed eligibility + safety clearance |
| **REL-011** | `01.PERSON_ENTRY` (`ENTRY_ID`) | `01.CLEARANCE_REGISTER` (`ENTRY_ID`) | 1:N | No | Clearance checked before entry release |
| **REL-012** | `01.GATE_PASS_REGISTER` (`GATE_PASS_ID`) | `01.MATERIAL_INWARD` (`GATE_PASS_ID`), `01.MATERIAL_OUTWARD` (`GATE_PASS_ID`), `01.TOOL_EQUIPMENT_MOVEMENT` (`GATE_PASS_ID`) | 1:N | No | Tracks RGP/NRGP obligations & overdue alerts |
| **REL-013** | `02.EMPLOYEE_MASTER` (`EMPLOYEE_ID`) | `03.SALARY_MASTER` (`EMPLOYEE_ID`), `03.ATTENDANCE_INPUT` (`EMPLOYEE_ID`), `03.PAYROLL_REGISTER` (`EMPLOYEE_ID`) | 1:N | Yes (`INT-003`) | Only active/eligible period employees |
| **REL-014** | `03.PAY_PERIODS` (`PAY_PERIOD_ID`) | `03.ATTENDANCE_INPUT`, `03.PAYROLL_REGISTER`, `03.PAYROLL_ADJUSTMENTS`, `03.PAYROLL_APPROVALS`, `03.PAYSLIP_REGISTER` (`PAY_PERIOD_ID`) | 1:N | No | Closed periods reject edits |
| **REL-015** | `02.EMPLOYEE_MASTER` (`EMPLOYEE_ID`) | `04.STOCK_ISSUES` (`ISSUE_TO`), `04.TOOL_ALLOCATION` (`EMPLOYEE_ID`), `04.TOOL_ISSUE_RETURN` (`EMPLOYEE_ID`) | 1:N | Yes (`INT-004`) | Custody traceable to verified employee |
| **REL-016** | `04.CATEGORY_MASTER` (`CATEGORY_ID`) | `04.ITEM_MASTER` (`CATEGORY_ID`), `04.TOOL_REGISTER` (`CATEGORY_ID`) | 1:N | No | Preserves existing approved category codes |
| **REL-017** | `04.LOCATION_MASTER` (`LOCATION_ID`) | `04.OPENING_STOCK`, `04.STOCK_RECEIPTS`, `04.STOCK_ISSUES`, `04.TOOL_REGISTER` (`LOCATION_ID` / `CURRENT_LOCATION`) | 1:N | No | Valid active store bin/location |
| **REL-018** | `04.ITEM_MASTER` (`ITEM_ID`) | `04.OPENING_STOCK`, `04.STOCK_RECEIPTS`, `04.STOCK_ISSUES`, `04.STOCK_RETURNS`, `04.STOCK_ADJUSTMENTS`, `04.STOCK_RECONCILIATION` (`ITEM_ID`) | 1:N | No | Derived balance invariant enforced |
| **REL-019** | `04.TOOL_REGISTER` (`TOOL_ID`) | `04.TOOL_ALLOCATION` (`TOOL_ID`), `04.TOOL_ISSUE_RETURN` (`TOOL_ID`) | 1:N | No | Cannot double-issue already `ISSUED` tool |
| **REL-020** | `04.ITEM_MASTER` (`ITEM_ID`) | `05.PR_ITEMS` (`ITEM_ID`), `05.QUOTATION_ITEMS` (`ITEM_ID`), `05.PO_ITEMS` (`ITEM_ID`) | 1:N | Yes (`INT-007`) | Nullable only for ad-hoc non-stock services |
| **REL-021** | `05.PURCHASE_REQUESTS` (`PR_ID`) | `05.PR_ITEMS` (`PR_ID`), `05.QUOTATION_REGISTER` (`PR_ID`), `05.COMPARATIVE_STATEMENT` (`PR_ID`), `05.PURCHASE_ORDERS` (`PR_ID`) | 1:N | No | PR must be `APPROVED` before PO |
| **REL-022** | `05.VENDOR_MASTER` (`VENDOR_ID`) | `05.QUOTATION_REGISTER` (`VENDOR_ID`), `05.PURCHASE_ORDERS` (`VENDOR_ID`) | 1:N | No | Active approved vendor required |
| **REL-023** | `05.PURCHASE_ORDERS` (`PO_ID`) | `05.PO_ITEMS` (`PO_ID`), `05.DELIVERY_TRACKER` (`PO_ID`), `04.STOCK_RECEIPTS` (`PO_ID`), `01.MATERIAL_INWARD` (`PO_REF`) | 1:N | Yes (`INT-008`, `INT-009`) | GRN cannot exceed approved open PO qty without exception |
| **REL-024** | `06.EQUIPMENT_MASTER` (`EQUIPMENT_ID`) | `06.EQUIPMENT_STATUS`, `06.EQUIPMENT_DEPLOYMENT`, `06.EQUIPMENT_LOG`, `06.DOWNTIME_REGISTER` (`EQUIPMENT_ID`) | 1:N | No | Validated BALSONS equipment categories only |
| **REL-025** | `06.WORK_ORDER_REGISTER` (`WORK_ORDER_ID`) | `06.WORK_ORDER_TASKS`, `06.DAILY_PROGRESS`, `06.MANPOWER_DEPLOYMENT`, `06.EQUIPMENT_DEPLOYMENT`, `07.PERMIT_REGISTER` (`WORK_ORDER_ID`) | 1:N | Yes (`INT-010`) | Links safety permits to work packages |
| **REL-026** | `07.AREA_MASTER` (`AREA_ID`) | `06.WORK_ORDER_REGISTER` (`AREA_ID`), `07.SAFETY_INSPECTIONS`, `07.HAZARD_REGISTER`, `07.INCIDENT_REGISTER`, `07.NEAR_MISS_REGISTER`, `07.PERMIT_REGISTER` (`AREA_ID`) | 1:N | Yes (`INT-010`) | Single canonical area list |
| **REL-027** | `07.PERMIT_REGISTER` (`PERMIT_ID`) | `06.WORK_ORDER_REGISTER` (`SAFETY_PERMIT_ID`), `06.WORK_ORDER_TASKS` (`PERMIT_ID`) | 1:N | Yes (`INT-011`) | Fail-closed permit active check |
| **REL-028** | `07.INCIDENT_REGISTER` / `HAZARD_REGISTER` / `SAFETY_INSPECTIONS` | `07.CORRECTIVE_ACTIONS` (`SOURCE_RECORD_ID`) | 1:N | No | Polymorphic source type + immutable ID |
| **REL-029** | `02.EMPLOYEE_MASTER` (`EMPLOYEE_ID`) | `02.TRAINING_RECORDS`, `02.QUALIFICATION_RECORDS`, `07.TRAINING_REGISTER`, `07.PPE_REGISTER`, `06.MANPOWER_DEPLOYMENT` (`EMPLOYEE_ID`) | 1:N | Yes (`INT-005`) | Employee must be active in HR |
| **REL-030** | `09.DOCUMENT_CATEGORIES` (`DOC_CAT_ID`) | `09.DOCUMENT_REGISTER` (`DOCUMENT_CATEGORY`) | 1:N | No | Controlled taxonomy |
| **REL-031** | `09.DOCUMENT_REGISTER` (`DOCUMENT_ID`) | `09.DOCUMENT_REVISIONS`, `09.DOCUMENT_ACCESS`, `09.DOCUMENT_DISTRIBUTION`, `09.DOCUMENT_EXPIRY`, `09.DOCUMENT_APPROVALS` (`DOCUMENT_ID`), plus `02.EMPLOYEE_DOCUMENTS` (`DOC_HUB_REF_ID`) | 1:N | Yes (`INT-013`) | Superseded docs flagged automatically |

---

## 5. SOURCE-OF-TRUTH MATRIX (`Doc06` §16 Reconciled)

| Information Domain | Authoritative Workbook & Master Table | Permitted Consumers (Read-Only / Controlled Sync) | Conflict Resolution Rule |
|---|---|---|---|
| User Identity, Logical Groups, Roles & Action Permissions | `00_MASTER_CONTROL` (`USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `ROLES`, `PORTAL_ACCESS_MATRIX`) | All portals (`01`–`09`) | Master Control governs; portal scripts never alter auth tables |
| Global Config, ID Sequences, Shared Lookups & Approval Rules | `00_MASTER_CONTROL` (`SYSTEM_CONFIG`, `ID_CONFIG`, `LOOKUP_MASTER`, `APPROVAL_MATRIX`) | All portals (`01`–`09`) | Changes require Super Admin + CR (`CHANGE_REGISTER`) |
| Employee Master, Departments, Designations, HR Qualifications | `02_HR` (`EMPLOYEE_MASTER`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER`, `QUALIFICATION_RECORDS`) | `01_GATE_ENTRY`, `03_PAYROLL`, `04_STORE`, `06_OPERATIONS`, `07_SAFETY`, `08_REPORTS_MIS` | Only HR writes employee status; consumers never overwrite |
| Contractor Master & Eligibility *(Pending `OMD-003`)* | `02_HR` (`CONTRACTOR_MASTER`, `CONTRACTOR_WORKERS`) — proposed Option A | `01_GATE_ENTRY`, `07_SAFETY`, `08_REPORTS_MIS` | Gate Entry holds read-only cache + gate logs only |
| Physical Gate Movements, Visitors, Vehicles, RGP/NRGP Passes | `01_GATE_ENTRY` (`PERSON_ENTRY`, `VISITOR_REGISTER`, `VEHICLE_REGISTER`, `GATE_PASS_REGISTER`, `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, `TOOL_EQUIPMENT_MOVEMENT`) | `04_STORE`, `08_REPORTS_MIS` | Gate Entry owns physical movement timestamps |
| Salary Structures, Payroll Calculations & Payslips | `03_PAYROLL` (`SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYSLIP_REGISTER`) | Restricted Payroll users only (`08_REPORTS_MIS` receives aggregate non-individual cost totals only if approved) | General management blocked from individual salary data |
| Item Master, Stock Ledger Balances & Tool Custody | `04_STORE` (`ITEM_MASTER`, `TOOL_REGISTER`, transaction sheets) | `05_PURCHASE`, `01_GATE_ENTRY`, `08_REPORTS_MIS` | Balances computed from transactions; never directly edited |
| Vendors, Requisitions, Quotations & Purchase Orders | `05_PURCHASE` (`VENDOR_MASTER`, `PURCHASE_REQUESTS`, `QUOTATION_REGISTER`, `COMPARATIVE_STATEMENT`, `PURCHASE_ORDERS`) | `04_STORE` (PO deliveries), `08_REPORTS_MIS` | Quotes isolated from Store; PR cannot auto-convert to PO |
| Equipment Master, Work Orders, Daily Progress & Downtime | `06_OPERATIONS` (`EQUIPMENT_MASTER`, `WORK_ORDER_REGISTER`, `DAILY_PROGRESS`, `DOWNTIME_REGISTER`) | `07_SAFETY`, `08_REPORTS_MIS` | Operations owns work execution & equipment allocation |
| Work Areas, Safety Training/Qualifications *(Pending `OMD-004`)*, Incidents & Permits | `07_SAFETY` (`AREA_MASTER`, `INCIDENT_REGISTER`, `TRAINING_REGISTER`, `PERMIT_REGISTER`, `CORRECTIVE_ACTIONS`) | `01_GATE_ENTRY`, `06_OPERATIONS`, `08_REPORTS_MIS` | Safety fails closed; incidents never deleted |
| Consolidated Management Reports & Sync Health | `08_REPORTS_MIS` (MIS snapshot tabs, `SYNC_REGISTER`, `DATA_QUALITY_LOG`) | Authorised management / department heads | Read-only derived snapshots; never authoritative source |
| Controlled Document Metadata, Revisions & Drive References | `09_DOCUMENT_HUB` (`DOCUMENT_REGISTER`, `DOCUMENT_REVISIONS`, `DOCUMENT_ACCESS`) | Authorised portals (`00`–`08`) | Drive stores binaries; Hub owns revision metadata |

---

## 6. SCHEMA VERSIONING & DATABASE CHANGE CONTROL PLAN (`Doc06` §22 & `Doc05` §8)

1. Every workbook records its active version (initial Phase 2 target: `v1.0.0`) inside `00_MASTER_CONTROL.SCHEMA_REGISTER` (and local `SYSTEM_CONFIG` / `ScriptProperties`), checked by `DatabaseService` before performing writes.
2. **10-Step Mandatory Schema Modification Procedure (`Doc05` §8):**
   (1) Identify affected workbooks/sheets → (2) Export current schema snapshot → (3) Document proposed schema change + impact on `IntegrationService` / `08_REPORTS_MIS` → (4) Assess compatibility with existing historical rows (additive columns preferred; zero silent column reorders) → (5) Prepare migration & rollback script → (6) Log & approve formal Change Request (`CHANGE_REGISTER`) → (7) Test migration on isolated QA copy with synthetic data → (8) Obtain BALSONS approval → (9) Backup production workbook to `99_BACKUP_ARCHIVE/`, deploy schema + bumped `SCHEMA_VERSION` → (10) Verify data integrity & update `SCHEMA_REGISTER`.

---

## 7. OPEN DATABASE DECISIONS SUMMARY (`DB-001` – `DB-012`)

All 12 open decisions from `Doc06` §24 remain mapped to [Phase_0/04_Open_Management_Decisions_Register.md](../Phase_0/04_Open_Management_Decisions_Register.md) (`OMD-001`–`OMD-018`) for confirmation at Gate **`G2`**:
- `DB-001` & `DB-002` (`OMD-002`): Exact `BHLS` category codes, sequence lengths, and annual vs continuous reset policies (proposed values given in Section 3 above).
- `DB-003` & `DB-004` (`OMD-003`): Confirm `02_HR` ownership of `CONTRACTOR_MASTER`/`WORKERS` + eligibility rules.
- `DB-005` (`OMD-004`): Confirm `07_SAFETY` qualification & permit sharing rules.
- `DB-006` (`OMD-001`): Confirm missing Role & Approval Matrix + `00_MASTER_CONTROL` unified schema (`OMD-005`).
- `DB-007` (`OMD-006`): Confirm statutory payroll formulas, deductions, overtime, and rounding rules.
- `DB-008` (`OMD-013`): Confirm statutory & operational data retention windows.
- `DB-009` (`OMD-017`): Confirm cross-portal sync SLA frequencies.
- `DB-010` (`OMD-012`): Approve the complete **116-sheet Data Dictionary** defined in Phase 2 files `02`, `03`, and `04`.
- `DB-011` (`OMD-016`): Confirm Google Drive sharing matrix & upload rules.
- `DB-012` (`OMD-018`): Confirm RPO/RTO targets & backup schedules.
