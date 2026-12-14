# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 02 (`02_HR`) — TECHNICAL DOCS, DATABASE DOCS, RELEASE NOTES & DEFECT CLOSURE REPORT

**Portal:** `PORTAL_02` — `02_HR`  
**Doc07 Coverage:** Steps C–E + Step H Deliverables #4 (Technical Docs), #5 (Database Docs), #7 (Defect Closure Report), #8 (Release Notes)  
**Release Candidate:** `v1.0.0-hr` (`QA Offline Verified Candidate`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. TECHNICAL DOCUMENTATION (STEPS C & E)

### 1.1 Runtime Stack & Manifest (`appsscript.json`)
- **Runtime:** Google Apps Script `V8`, timezone `Asia/Kolkata`, logging `STACKDRIVER`.
- **OAuth Scopes Declared:** `spreadsheets.currentonly`, `script.container.ui`, `userinfo.email`. Zero `/auth/drive` ACL mutation scopes declared (`AUTO_DRIVE_PERMISSIONS = OFF`). *(If BALSONS enables live Drive ID verification in `addEmployeeDocument` or `openById` cross-workbook access under `hrGetWorkbooks_()` during live `LIVE-HR-01` QA verification, raise a formal Change Request to evaluate adding strictly scoped `spreadsheets` / read-only `drive.readonly` scopes before `G8`).*

### 1.2 Source Files Implemented
| Artifact | Responsibility | Key Exports / Controls |
|---|---|---|
| [HRSchema.gs](../../src/portals/02_hr/HRSchema.gs) | 11 canonical `02_HR` sheets, `assertHrWorkbookStructure`, `seedHrControlMetadata` | `HR_HEADERS` (`11` sheets), `HR_ID_CATEGORIES` (`11` `BHLS-*` prefixes), `HR_APPROVAL_RULES` (`BHLS-APR-00004`) |
| [HRService.gs](../../src/portals/02_hr/HRService.gs) | `16` public HR & integration-feed methods | `createDepartment`, `createDesignation`, `onboardEmployee`, `transferEmployee`, `separateEmployee`, `registerContractor`, `registerContractorWorker`, `addEmployeeDocument`, `addTrainingRecord`, `addQualificationRecord`, `submitHrRequest`, `decideHrRequest`, `getMinimisedEmployeeFeed`, `getContractorEligibilityFeed`, `getDashboardAndSummary`, `createBackupManifest` |
| [Code.gs](../../src/portals/02_hr/Code.gs) | `BALSONS HR` menu, UI openers, `14` `hrApi_*` safe RPC wrappers | `onOpen`, `includeHtml`, `showHrSidebar`, `showHrRequestDialog`, `hrGetWorkbooks_`, `hrApi_*` |
| [HRSidebar.html](../../src/portals/02_hr/HRSidebar.html) | `420` px 5-tab `BHLS-VDBSS-001` Restricted PII UI | `Overview`, `Employees`, `Contractors`, `Docs & Train.`, `Separation`; 5 action buttons; blank `<option value="">` selects; zero salary fields |
| [HRRequestDialog.html](../../src/portals/02_hr/HRRequestDialog.html) | Modal dialog for submitting structured HR requests | `btn-submit-hrq`, JSON payload entry, blank `Request Type` select |
| [appsscript.json](../../src/portals/02_hr/appsscript.json) & [.clasp.json.example](../../src/portals/02_hr/.clasp.json.example) | Manifest & environment template | `Asia/Kolkata`, `V8`, non-secret template |

---

## 2. DATABASE DOCUMENTATION — 11 CANONICAL `02_HR` SHEETS (STEP D)

Defined verbatim in [HRSchema.gs](../../src/portals/02_hr/HRSchema.gs#L22-L34) matching `Phase_2/02` §02.1–02.11 (`SYS_COLS` on sheets #1–#10; append-only 8-column log on sheet #11):

| # | Sheet Name | PK Column (`BHLS` Category) | Domain Columns (+ `SYS_COLS` on #1–#10) | Integrity & Security Rule |
|---|---|---|---|---|
| 1 | `EMPLOYEE_MASTER` | `EMPLOYEE_ID` (`EMP`, `BHLS-EMP-NNNNN`) | `EMPLOYEE_ID`, `EMPLOYEE_NAME`, `EMPLOYMENT_TYPE`, `DEPARTMENT_ID`, `DESIGNATION_ID`, `DATE_OF_JOINING`, `EMPLOYMENT_STATUS`, `MOBILE_NUMBER`, `EMAIL`, `REPORTING_MANAGER_ID`, `SEPARATION_DATE`, `WORK_LOCATION` | `RESTRICTED`; non-deletable; `SEPARATION_DATE >= DATE_OF_JOINING`; no self-manager |
| 2 | `EMPLOYMENT_HISTORY` | `HISTORY_ID` (`EMH`, `BHLS-EMH-YY-NNNNN`) | `HISTORY_ID`, `EMPLOYEE_ID`, `EVENT_TYPE`, `EFFECTIVE_DATE`, `FROM_VALUE`, `TO_VALUE`, `REMARKS`, `APPROVED_BY` | Append-only lifecycle events (`ONBOARDING`/`TRANSFER`/`SEPARATION`) |
| 3 | `DEPARTMENT_MASTER` | `DEPARTMENT_ID` (`DEP`, `BHLS-DEP-NNN`) | `DEPARTMENT_ID`, `DEPARTMENT_CODE`, `DEPARTMENT_NAME`, `HEAD_EMPLOYEE_ID`, `ACTIVE` | Unique uppercase `DEPARTMENT_CODE` |
| 4 | `DESIGNATION_MASTER` | `DESIGNATION_ID` (`DSG`, `BHLS-DSG-NNN`) | `DESIGNATION_ID`, `DESIGNATION_CODE`, `DESIGNATION_NAME`, `JOB_GRADE`, `ACTIVE` | Unique uppercase `DESIGNATION_CODE` |
| 5 | `CONTRACTOR_MASTER` | `CONTRACTOR_ID` (`CTR`, `BHLS-CTR-NNNN`) | `CONTRACTOR_ID`, `CONTRACTOR_NAME`, `CONTACT_PERSON`, `CONTACT_PHONE`, `CONTRACT_REF`, `VALID_FROM`, `VALID_TO`, `COMPLIANCE_STATUS` | Authoritative agency owner (`OMD-003`); `VALID_TO >= VALID_FROM` |
| 6 | `CONTRACTOR_WORKERS` | `CONTRACTOR_WORKER_ID` (`CTW`, `BHLS-CTW-NNNNN`) | `CONTRACTOR_WORKER_ID`, `CONTRACTOR_ID`, `WORKER_NAME`, `SKILL_TRADE`, `ID_PROOF_TYPE`, `ID_LAST4`, `SAFETY_INDUCTION_DONE`, `ELIGIBLE_FROM`, `ELIGIBLE_TO`, `WORKER_STATUS` | `ID_LAST4` = 4 alnum chars; `ELIGIBLE_TO >= ELIGIBLE_FROM` |
| 7 | `EMPLOYEE_DOCUMENTS` | `EMP_DOC_ID` (`EDC`, `BHLS-EDC-YY-NNNNN`) | `EMP_DOC_ID`, `EMPLOYEE_ID`, `DOC_TYPE`, `DRIVE_FILE_ID`, `DOC_HUB_REF_ID`, `EXPIRY_DATE`, `VERIFIED_STATUS` | Validates Drive ref via `FileService.verifyDriveFileReference` |
| 8 | `TRAINING_RECORDS` | `HR_TRAINING_ID` (`HTR`, `BHLS-HTR-YY-NNNNN`) | `HR_TRAINING_ID`, `EMPLOYEE_ID`, `PROGRAM_NAME`, `TRAINING_TYPE`, `COMPLETION_DATE`, `VALID_UNTIL`, `RESULT`, `EVIDENCE_DRIVE_ID` | `VALID_UNTIL >= COMPLETION_DATE` |
| 9 | `QUALIFICATION_RECORDS` | `QUALIFICATION_ID` (`QLF`, `BHLS-QLF-NNNNN`) | `QUALIFICATION_ID`, `EMPLOYEE_ID`, `QUALIFICATION_NAME`, `INSTITUTION`, `YEAR_OBTAINED`, `VERIFIED` | `YEAR_OBTAINED` validated `1950..2100` |
| 10 | `HR_REQUESTS` | `HR_REQUEST_ID` (`HRQ`, `BHLS-HRQ-YY-NNNNN`) | `HR_REQUEST_ID`, `EMPLOYEE_ID`, `REQUEST_TYPE`, `REQUEST_PAYLOAD_JSON`, `REQUESTED_BY`, `REQUEST_STATUS`, `APPROVED_BY`, `APPROVED_AT`, `REJECTION_REASON`, `IDEMPOTENCY_KEY` | Dual-control (`BHLS-APR-00004`); mandatory rejection reason; JSON check |
| 11 | `HR_CHANGE_LOG` | `HR_LOG_ID` (`HRL`, `BHLS-HRL-YY-NNNNN`) | `HR_LOG_ID`, `EVENT_TIME`, `USER_ID`, `ENTITY_NAME`, `RECORD_ID`, `ACTION`, `CHANGED_SUMMARY`, `CORRELATION_ID` *(8 cols)* | Append-only audit log with PII sanitization (`AuditService.sanitizeAuditValue`) |

---

## 3. DEFECT CLOSURE REPORT (STEP H #7)

| Defect ID | Severity | Source Check | Root Cause | Resolution | Re-Test Result | Status |
|---|---|---|---|---|---|---|
| **`HR-DEF-001`** | Low | `HR-FUNC-07` (Initial Test Run) | Test setup `HR-FUNC-01` omitted explicit `SUPER_ADMIN` `V,D` matrix grant on `PORTAL_02` (correctly denied by default-deny!) and test assertion inspected `bkp.ROW_COUNTS` instead of `BackupService.buildBackupManifest`'s actual serialized key `ROW_COUNTS_JSON`. | Added `Phase_3/01`-aligned `SUPER_ADMIN` `PORTAL_02` `V,D` grant in `HR-FUNC-01` (preserving denial on `onboardEmployee` in `HR-FUNC-07`) and parsed `JSON.parse(bkp.ROW_COUNTS_JSON).EMPLOYEE_MASTER` in [run_hr_tests.js](../../tests/portals/02_hr/run_hr_tests.js#L331-L343). | `run_hr_tests.js` -> `HR_TOTAL=11 | PASSED=11 | FAILED=0`. | **CLOSED** |

- **Open Defects Summary:** Critical = `0`, High = `0`, Medium = `0`, Low = `0`.

---

## 4. RELEASE NOTES — `v1.0.0-hr` (QA OFFLINE BASELINE CANDIDATE, STEP H #8)

- **Scope:** `02_HR` (`11` sheets, `16` backend functions, `14` `hrApi_*` RPCs, Restricted PII sidebar & request dialog, non-PII `INT-002`..`INT-005` export feeds).
- **Verified Cross-Portal Handshake:** `HRService.getContractorEligibilityFeed` output consumed end-to-end by `GateEntryService.syncContractorEligibility` (`02_HR -> 01_GATE_ENTRY`) in `HR-FUNC-06` without altering Portal 01 code.
- **Live Sandbox Carryover Before `G8`:** Confirm BALSONS account identity (`ID-TEST-01..04`), Restricted Drive ACL isolation (`BALSONS/02_HR/`), cross-workbook `openById` & optional read-only Drive ref check scopes (`LIVE-HR-01`..`05`).
