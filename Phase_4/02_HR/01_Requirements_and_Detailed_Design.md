# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 02 (`02_HR`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_02` — `02_HR` (`RESTRICTED` HR Domain)  
**Phase / Gate:** Phase 4 — Portal-by-Portal Development / Target Gate **`G4 (02_HR)`**  
**Doc07 Coverage:** Step A (Requirements Review), Step B (Detailed Design), Step H Deliverable #1  
**Status:** `IMPLEMENTED & LOCALLY TESTED` — Pending BALSONS Gate `G4 (02_HR)` Sign-Off & Live Sandbox UAT  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SCOPE, DATA PRIVACY & GOVERNANCE BOUNDARIES

1. **In Scope (Portal 02 ONLY):** Authoritative 11-sheet `02_HR` schema (`EMPLOYEE_MASTER`, `EMPLOYMENT_HISTORY`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER`, `CONTRACTOR_MASTER`, `CONTRACTOR_WORKERS`, `EMPLOYEE_DOCUMENTS`, `TRAINING_RECORDS`, `QUALIFICATION_RECORDS`, `HR_REQUESTS`, `HR_CHANGE_LOG`), `HRService.gs` lifecycle engine (`16` public functions), `Code.gs` Apps Script V8 RPC wrappers (`14` `hrApi_*` endpoints), `BHLS-VDBSS-001` sidebar & lifecycle request dialog, manifest, and test suite.
2. **Strict Stop Boundary:** Portals **`03_PAYROLL` through `09_DOCUMENT_HUB` remain `NOT STARTED`** until BALSONS approves **Gate `G4 (02_HR)`** (`03_PAYROLL` statutory formulas also require `OMD-006` confirmation before build).
3. **Domain Isolation & Non-Deletion Principles Enforced:**
   - **Zero Salary Data in `02_HR`:** No compensation, bank account, allowance, or net-pay columns exist in `02_HR`; `SALARY_MASTER` and compensation rules reside strictly inside `03_PAYROLL`.
   - **Zero Employee Record Deletion (`REQ-HR-01`):** Former employees transition exclusively via `separateEmployee` (`RESIGNED`, `TERMINATED`, `RETIRED`), logging `SEPARATION_DATE >= DATE_OF_JOINING`, appending `EMPLOYMENT_HISTORY` + `HR_CHANGE_LOG`, and blocking subsequent transfers.
   - **Authoritative Contractor Registry (`OMD-003` Option A):** `02_HR` owns `CONTRACTOR_MASTER` & `CONTRACTOR_WORKERS` and publishes sanitised compliance snapshots (`getContractorEligibilityFeed`) to `01_GATE_ENTRY` (`INT-002`) without exposing `CONTACT_PHONE` or sensitive documents.
   - **Summary vs PII Separation (`Phase_3/01`):** `MANAGEMENT` receives read-only summary counts via `HR_SUMMARY` (`getDashboardAndSummary`), while raw `EMPLOYEE_MASTER`, `EMPLOYEE_DOCUMENTS`, and `CONTRACTOR_MASTER` stay isolated to `HR_MANAGER` (`BHLS-ROL-006`) and minimised non-PII integration feeds (`INT-002`..`INT-005`).

---

## 2. STEP A — REQUIREMENTS TRACEABILITY MATRIX (`02_HR`)

| Req ID | Requirement Summary | Code & Schema Realisation | DB Sheets | Test IDs | Status |
|---|---|---|---|---|---|
| **`REQ-HR-01`** | Authoritative `EMPLOYEE_MASTER` (`BHLS-EMP-NNNNN`), `EMPLOYMENT_HISTORY`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER`; onboarding, transfer, separation without deletion | `createDepartment`, `createDesignation`, `onboardEmployee`, `transferEmployee`, `separateEmployee` in [HRService.gs](../../src/portals/02_hr/HRService.gs) | `EMPLOYEE_MASTER`, `EMPLOYMENT_HISTORY`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER` | `HR-FUNC-02`, `HR-FUNC-03`, `HR-FUNC-08` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-HR-02`** | Employee docs (`FileService.verifyDriveFileReference`), training, qualifications, contractor agency/worker compliance, dual-control HR requests, minimised integration feeds | `registerContractor`, `registerContractorWorker`, `addEmployeeDocument`, `addTrainingRecord`, `addQualificationRecord`, `submitHrRequest`, `decideHrRequest`, `getMinimisedEmployeeFeed`, `getContractorEligibilityFeed` | `CONTRACTOR_MASTER`, `CONTRACTOR_WORKERS`, `EMPLOYEE_DOCUMENTS`, `TRAINING_RECORDS`, `QUALIFICATION_RECORDS`, `HR_REQUESTS` | `HR-FUNC-04`, `HR-FUNC-05`, `HR-FUNC-06`, `HR-IND-01` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-DB-01`**, **`REQ-DB-02`** | All 11 canonical `02_HR` sheets matching `Phase_2/02`, `11` `BHLS-*` ID categories, self-mgr ref check, broken Drive ID block (`ERR_FILE_BROKEN_REF`), `IDEMPOTENCY_KEY` dup check | [HRSchema.gs](../../src/portals/02_hr/HRSchema.gs), `ValidationService`, `IDService`, `DatabaseService` | All 11 `02_HR` sheets + `00.ID_CONFIG` | `HR-STAT-01`, `HR-FUNC-01`, `HR-FUNC-03`, `HR-FUNC-04` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-SEC-01`**, **`REQ-WF-01`**, **`REQ-AUD-01`** | Strict `PORTAL_02` default-deny RBAC, `HR_SUMMARY` isolation for `MANAGEMENT`, `SUPER_ADMIN` config-only (`V,D`) block on PII edits, `BHLS-APR-00004` anti-self-approval, 8-col `HR_CHANGE_LOG` + `00.AUDIT_LOG` PII masking | `authorizeHr`, `logHrAudit`, `WorkflowService`, `AuditService`, [Code.gs](../../src/portals/02_hr/Code.gs) | `00.USERS`, `00.PORTAL_ACCESS_MATRIX`, `00.APPROVAL_MATRIX`, `HR_CHANGE_LOG`, `00.AUDIT_LOG` | `HR-FUNC-05`, `HR-FUNC-06`, `HR-FUNC-07`, `HR-FUNC-08`, `HR-IND-01` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-UI-01`**, **`REQ-DRV-01`**, **`REQ-BDR-01`** | `BHLS-VDBSS-001` Restricted PII header badge, blank non-default selects, zero salary controls, zero `/auth/drive` mutations, `RESTORE_UNTESTED` manifest | [HRSidebar.html](../../src/portals/02_hr/HRSidebar.html), [HRRequestDialog.html](../../src/portals/02_hr/HRRequestDialog.html), [appsscript.json](../../src/portals/02_hr/appsscript.json), `createBackupManifest` | All 11 sheets | `HR-STAT-01`, `HR-STAT-02`, `HR-FUNC-07` | **IMPLEMENTED & LOCALLY TESTED** |

---

## 3. STEP B — DETAILED ARCHITECTURAL DESIGN

1. **Cross-Workbook Separation:** `hrGetWorkbooks_()` binds active sheet (`02_HR`) and opens `00_MASTER_CONTROL` by ID (`ScriptProperties.MASTER_CONTROL_ID`) for authentication, permissions, IDs, approval rules, and central auditing.
2. **Broken Drive Reference Gate:** `addEmployeeDocument` runs `FileService.verifyDriveFileReference(DRIVE_FILE_ID)`. If a Drive file is trashed or missing, the call rejects atomically with `ERR_FILE_BROKEN_REF` without minting an `EMP_DOC_ID`.
3. **PII Stripping on Cross-Portal Feeds:** `getMinimisedEmployeeFeed` projects strictly `{ EMPLOYEE_ID, EMPLOYEE_NAME, EMPLOYMENT_TYPE, DEPARTMENT_ID, DESIGNATION_ID, DATE_OF_JOINING, EMPLOYMENT_STATUS, WORK_LOCATION }`, stripping `MOBILE_NUMBER`, `EMAIL`, and document IDs. `getContractorEligibilityFeed` projects strictly `{ CONTRACTOR_ID, CONTRACTOR_NAME, CONTRACT_VALID_TO, ELIGIBILITY_STATUS, SOURCE_SYNCED_AT }` directly consumable by `GateEntryService.syncContractorEligibility`.
4. **Append-Only Audit Trails:** `EMPLOYMENT_HISTORY` (`BHLS-EMH-YY-NNNNN`) records every onboarding, transfer, and separation permanently, while `HR_CHANGE_LOG` (`BHLS-HRL-YY-NNNNN`) captures redacted summaries (`AuditService.sanitizeAuditValue`) paired with `00_MASTER_CONTROL.AUDIT_LOG` via shared correlation UUIDs.
