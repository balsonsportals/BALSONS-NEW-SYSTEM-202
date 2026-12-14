# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 01 (`01_GATE_ENTRY`) — TECHNICAL DOCS, DATABASE DOCS, RELEASE NOTES & DEFECT CLOSURE REPORT

**Portal:** `PORTAL_01` — `01_GATE_ENTRY`  
**Doc07 Coverage:** Steps C–E + Step H Deliverables #4 (Technical Docs), #5 (Database Docs), #7 (Defect Closure Report), #8 (Release Notes)  
**Release Candidate:** `v1.0.0-ge` (`QA Offline Verified Candidate`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. TECHNICAL DOCUMENTATION (STEPS C & E)

### 1.1 Runtime & Scope Compliance (`appsscript.json`)
- **Runtime:** Apps Script `V8`, timezone `Asia/Kolkata`, logging `STACKDRIVER`.
- **Least-Privilege Scopes:** Only `spreadsheets.currentonly`, `script.container.ui`, and `userinfo.email` — zero `/auth/drive` permission scopes.
- **Note on Cross-Workbook `openById` in `Code.gs`:** `geGetWorkbooks_()` opens `00_MASTER_CONTROL` by ID (`ScriptProperties.MASTER_CONTROL_ID`). During live QA `clasp` testing (`LIVE-GE-01`), verify whether Apps Script prompts or requires `https://www.googleapis.com/auth/spreadsheets` when `DatabaseService.openWorkbook(mcId)` accesses the separate `00_MASTER_CONTROL` workbook under `spreadsheets.currentonly`; if Google Apps Script rejects cross-file `openById` under `currentonly`, file a formal Change Request in `00.CHANGE_REGISTER` to scope-promote specifically to `spreadsheets` before Prod `G8`.

### 1.2 Implemented Portal 01 Files
| Artifact | Purpose | Key Exports / Controls |
|---|---|---|
| [GateEntrySchema.gs](../../src/portals/01_gate_entry/GateEntrySchema.gs) | Canonical 12-sheet schema, header validator, `ID_CONFIG` & `APPROVAL_MATRIX` seeder | `GATE_ENTRY_HEADERS` (`12` sheets), `GATE_ID_CATEGORIES` (`12` `BHLS-*` prefixes), `GATE_APPROVAL_RULES` (`BHLS-APR-00002`, `00003`), `assertGateWorkbookStructure`, `seedGateControlMetadata` |
| [GateEntryService.gs](../../src/portals/01_gate_entry/GateEntryService.gs) | 18 public operational/governance methods for Portal 01 | `syncContractorEligibility`, `recordPersonEntry`, `recordPersonExit`, `recordVisitorEntry`, `recordVisitorExit`, `recordVehicleEntry`, `recordVehicleExit`, `issueApprovedGatePass`, `flagOverdueGatePasses`, `recordMaterialInward`, `recordMaterialOutward`, `recordToolEquipmentMovement`, `verifyManualClearance`, `raiseGateException`, `resolveGateException`, `getDashboardAndMuster`, `generateDailySummary`, `createBackupManifest` |
| [Code.gs](../../src/portals/01_gate_entry/Code.gs) | Bound menus, HTML openers, `16` `geApi_*` safe RPC wrappers | `onOpen`, `includeHtml`, `showGateEntrySidebar`, `showMobileGateDialog`, `geGetWorkbooks_`, `geApi_*` |
| [GateEntrySidebar.html](../../src/portals/01_gate_entry/GateEntrySidebar.html) | `420` px 5-tab `BHLS-VDBSS-001` sidebar UI | `Muster`, `Person / Visitor`, `Vehicle / Mat.`, `RGP / Tools`, `Clearance & Ex.`; 9 bound action buttons; blank `<option value="">` selects; XSS escaping |
| [MobileGateDialog.html](../../src/portals/01_gate_entry/MobileGateDialog.html) | Responsive `44px+` touch exit modal (`ASM-006`) | Quick exit for `BHLS-GEP-*`, `BHLS-VIS-*`, `BHLS-VEH-*` with blank-category guard |
| [appsscript.json](../../src/portals/01_gate_entry/appsscript.json) & [.clasp.json.example](../../src/portals/01_gate_entry/.clasp.json.example) | Manifest & environment template | `Asia/Kolkata`, `V8`, template `scriptId` |

---

## 2. DATABASE DOCUMENTATION — 12 CANONICAL `01_GATE_ENTRY` SHEETS (STEP D)

All tables defined in [GateEntrySchema.gs](../../src/portals/01_gate_entry/GateEntrySchema.gs#L22-L35) match `Phase_2/02` §01.1–01.12 12/12 (`SYS_COLS` = `RECORD_STATUS`, `CREATED_AT`, `CREATED_BY`, `UPDATED_AT`, `UPDATED_BY`, `SOURCE_PORTAL`, `SCHEMA_VERSION`):

| # | Sheet Name | PK Column (`BHLS` Category) | Domain Columns (+ 7 `SYS_COLS`) | Core Rules / Foreign Keys |
|---|---|---|---|---|
| 1 | `PERSON_ENTRY` | `ENTRY_ID` (`GEP`, `BHLS-GEP-YY-NNNNN`) | `ENTRY_ID`, `PERSON_TYPE`, `PERSON_ID`, `PERSON_NAME`, `COMPANY_ID`, `PURPOSE`, `ENTRY_TIME`, `EXIT_TIME`, `ENTRY_STATUS`, `GATE_OPERATOR_ID`, `SHIFT_CODE`, `IDEMPOTENCY_KEY` | Blocks concurrent `INSIDE` for same `PERSON_ID`; `EXIT_TIME >= ENTRY_TIME` |
| 2 | `VISITOR_REGISTER` | `VISITOR_ID` (`VIS`, `BHLS-VIS-YY-NNNNN`) | `VISITOR_ID`, `VISITOR_NAME`, `COMPANY_NAME`, `HOST_PERSON`, `PHONE`, `ID_TYPE`, `ID_LAST4`, `PURPOSE`, `ENTRY_TIME`, `EXIT_TIME`, `VISITOR_BADGE_NO`, `VEHICLE_NUMBER`, `VISITOR_STATUS`, `GATE_OPERATOR_ID`, `IDEMPOTENCY_KEY` | `ID_LAST4` = 4 alnum chars; `PHONE` = 10 digits if given; no photo default |
| 3 | `CONTRACTOR_ELIGIBILITY_CACHE` | `CACHE_ID` (`CEC`, `BHLS-CEC-NNNNN`) | `CACHE_ID`, `CONTRACTOR_ID`, `CONTRACTOR_NAME`, `CONTRACT_VALID_TO`, `SAFETY_CLEARANCE_VALID_TO`, `ELIGIBILITY_STATUS`, `SOURCE_SYNCED_AT` | Read-only cache mirror; stale/expired/unverified fails closed |
| 4 | `GATE_CONTRACTOR_LOG` | `GATE_CTR_LOG_ID` (`GCL`, `BHLS-GCL-YY-NNNNN`) | `GATE_CTR_LOG_ID`, `CONTRACTOR_WORKER_ID`, `CONTRACTOR_ID`, `ENTRY_ID`, `ELIGIBILITY_VERIFIED`, `SAFETY_PASS_REF`, `GATE_OPERATOR_ID`, `IDEMPOTENCY_KEY` | Written only after `verifyFailClosedEligibility` succeeds |
| 5 | `VEHICLE_REGISTER` | `VEHICLE_ENTRY_ID` (`VEH`, `BHLS-VEH-YY-NNNNN`) | `VEHICLE_ENTRY_ID`, `VEHICLE_NUMBER`, `VEHICLE_TYPE`, `DRIVER_NAME`, `DRIVER_ID`, `COMPANY_ID`, `PURPOSE`, `ENTRY_TIME`, `EXIT_TIME`, `PO_REF`, `CHALLAN_REF`, `VEHICLE_STATUS`, `GATE_OPERATOR_ID`, `IDEMPOTENCY_KEY` | Normalises `VEHICLE_NUMBER` uppercase; validates `EXIT_TIME >= ENTRY_TIME` |
| 6 | `MATERIAL_INWARD` | `INWARD_ID` (`MIN`, `BHLS-MIN-YY-NNNNN`) | `INWARD_ID`, `VEHICLE_ENTRY_ID`, `GATE_PASS_ID`, `PO_ID`, `CHALLAN_NO`, `SUPPLIER_NAME`, `MATERIAL_SUMMARY`, `INWARD_TIME`, `HANDOVER_STATUS`, `GATE_OPERATOR_ID`, `IDEMPOTENCY_KEY` | Returning RGP updates `GATE_PASS_REGISTER.PASS_STATUS` -> `RETURNED`/`PARTIAL_RETURN` |
| 7 | `MATERIAL_OUTWARD` | `OUTWARD_ID` (`MOT`, `BHLS-MOT-YY-NNNNN`) | `OUTWARD_ID`, `GATE_PASS_ID`, `VEHICLE_ENTRY_ID`, `RECIPIENT_NAME`, `MATERIAL_SUMMARY`, `AUTHORISED_BY`, `OUTWARD_TIME`, `OUTWARD_STATUS`, `GATE_OPERATOR_ID`, `IDEMPOTENCY_KEY` | Mandatory valid `OPEN`/`PARTIAL_RETURN` `GATE_PASS_ID`; `NRGP` transitions pass to `CLOSED_NRGP` |
| 8 | `GATE_PASS_REGISTER` | `GATE_PASS_ID` (`GP`, `BHLS-GP-YY-NNNNN`) | `GATE_PASS_ID`, `PASS_TYPE`, `ISSUING_PORTAL`, `SOURCE_REF_ID`, `ISSUE_DATE`, `EXPECTED_RETURN_DATE`, `ACTUAL_RETURN_DATE`, `PARTY_NAME`, `APPROVED_BY`, `PASS_STATUS`, `IDEMPOTENCY_KEY` | Dual-control approval (`BHLS-APR-00003`); `RGP` mandates `EXPECTED_RETURN_DATE >= ISSUE_DATE` |
| 9 | `TOOL_EQUIPMENT_MOVEMENT` | `MOVEMENT_ID` (`GTM`, `BHLS-GTM-YY-NNNNN`) | `MOVEMENT_ID`, `DIRECTION`, `ASSET_REF_TYPE`, `ASSET_ID`, `ASSET_NAME`, `GATE_PASS_ID`, `CARRIER_NAME`, `MOVEMENT_TIME`, `STORE_ACK_STATUS`, `GATE_OPERATOR_ID`, `IDEMPOTENCY_KEY` | `OUTWARD` requires valid `GATE_PASS_ID`; `STORE_ACK_STATUS` starts `PENDING` |
| 10 | `CLEARANCE_REGISTER` | `CLEARANCE_ID` (`CLR`, `BHLS-CLR-YY-NNNNN`) | `CLEARANCE_ID`, `ENTRY_ID`, `CLEARANCE_TYPE`, `REQUIRED`, `CLEARANCE_STATUS`, `VERIFIED_BY`, `VERIFIED_AT`, `EVIDENCE_REFERENCE`, `SOURCE_SYNCED_AT` | Supervisor/Safety `VERIFIED` requires non-blank `EVIDENCE_REFERENCE` (`Doc06` L322) |
| 11 | `GATE_EXCEPTION_LOG` | `EXCEPTION_ID` (`GEX`, `BHLS-GEX-YY-NNNNN`) | `EXCEPTION_ID`, `RELATED_RECORD_ID`, `EXCEPTION_TYPE`, `SEVERITY`, `DESCRIPTION`, `RAISED_BY`, `ESCALATED_TO`, `RESOLUTION_STATUS`, `RESOLUTION_NOTES` | Dual-control resolution (`BHLS-APR-00002`); requires `RESOLUTION_NOTES` |
| 12 | `GATE_DAILY_SUMMARY` | `SUMMARY_ID` (`GDS`, `BHLS-GDS-YY-NNNNN`) | `SUMMARY_ID`, `SUMMARY_DATE`, `EMPLOYEES_IN`, `CONTRACTORS_IN`, `VISITORS_IN`, `OPEN_EXITS_COUNT`, `VEHICLES_IN`, `OVERDUE_RGP_COUNT`, `OPEN_EXCEPTIONS_COUNT`, `GENERATED_AT` | 100% server-derived from live active counts |

---

## 3. DEFECT CLOSURE REPORT (STEP H #7)

| Defect ID | Severity | Detected In | Root Cause | Resolution | Verification | Status |
|---|---|---|---|---|---|---|
| **`GE-DEF-001`** | High | `GE-FUNC-05` & `GE-FUNC-06` (Initial Run) | `issueApprovedGatePass` reserved `IDService.generateNextId` (`GP`) *before* `WorkflowService` checked `APPROVE` permission & anti-self-approval, burning sequence numbers (`00001`, `00002`) on denied requests. | Moved `authorizeGe`, `_WfGe.findApprovalRule`, and `_ValGe.validateRecord` *before* `IDService.generateNextId` in [GateEntryService.gs](../../src/portals/01_gate_entry/GateEntryService.gs#L544-L579), also ensuring `resolveGateException` validates `RESOLUTION_NOTES` before logging `AUDIT_LOG`. | Re-ran `run_ge_tests.js`: `GE-FUNC-05` (`BHLS-GP-26-00001`) & `GE-FUNC-06` both **PASS** (`12/12`). | **CLOSED** |
| **`GE-DEF-002`** | Medium | Pre-Test UI Static Review | `MobileGateDialog.html` defaulted `serverFn` to `geApi_recordPersonExit` if user clicked `RECORD EXIT NOW` while `mob-exit-kind` was unselected (`""`). | Added explicit `if (!kind)` blank-category guard displaying an inline error alert in [MobileGateDialog.html](../../src/portals/01_gate_entry/MobileGateDialog.html#L56-L59). | Checked in `GE-STAT-02` UI verification (**PASS**). | **CLOSED** |

- **Open Defects Summary:** Critical = `0`, High = `0`, Medium = `0`, Low = `0`.

---

## 4. RELEASE NOTES — `v1.0.0-ge` (QA OFFLINE BASELINE CANDIDATE, STEP H #8)

- **Scope:** `01_GATE_ENTRY` (`12` sheets, `18` backend methods, `16` `geApi_*` RPCs, desktop sidebar + responsive mobile dialog). Portals `02`–`09` untouched (`NOT STARTED`).
- **Open Live Sandbox Verification Items Before Production `G8`:**
  1. Confirm cross-workbook `openById(mcId)` scope requirement (`spreadsheets.currentonly` vs `spreadsheets`) in live QA `clasp` execution (`LIVE-GE-01`).
  2. Complete Android Chrome vs Google Sheets App HTML Service usability test (`LIVE-GE-04` / `ASM-006`).
  3. Wire live `02_HR.EMPLOYEE_MASTER` (`INT-002`), `07_SAFETY` (`INT-006`), and `04_STORE` (`INT-009`) readers in Phase 5 after those portals are built.
