# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 01 (`01_GATE_ENTRY`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_01` — `01_GATE_ENTRY`  
**Phase / Gate:** Phase 4 — Portal-by-Portal Development / Target Gate **`G4 (01_GATE_ENTRY)`**  
**Doc07 Coverage:** Step A (Requirements Review), Step B (Detailed Design), Step H Deliverable #1  
**Status:** `IMPLEMENTED & LOCALLY TESTED` — Pending BALSONS Gate `G4 (01_GATE_ENTRY)` Sign-Off & Live Sandbox UAT  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SCOPE, SEQUENCE DEPENDENCIES & GOVERNANCE BOUNDARIES

1. **In Scope (Portal 01 ONLY):** All 12 `01_GATE_ENTRY` sheets, operational workflows (`PERSON_ENTRY`, `VISITOR_REGISTER`, `CONTRACTOR_ELIGIBILITY_CACHE`, `GATE_CONTRACTOR_LOG`, `VEHICLE_REGISTER`, `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, `GATE_PASS_REGISTER`, `TOOL_EQUIPMENT_MOVEMENT`, `CLEARANCE_REGISTER`, `GATE_EXCEPTION_LOG`, `GATE_DAILY_SUMMARY`), `Code.gs` Apps Script V8 wrappers (`16` `geApi_*` endpoints), `BHLS-VDBSS-001` Desktop Sidebar + Quick Mobile Touch Dialog, minimal manifest (`appsscript.json`), and automated test suite (`run_ge_tests.js`).
2. **Strict Stop Boundary:** Portals **`02_HR` through `09_DOCUMENT_HUB` remain `NOT STARTED`** until BALSONS management approves **Gate `G4 (01_GATE_ENTRY)`**.
3. **Reconciled Decisions Applied (`OMD-003`, `OMD-009`, `OMD-021`, `OMD-024`):**
   - **Contractor Ownership (`OMD-003` / `CON-009`):** `01_GATE_ENTRY` consumes `CONTRACTOR_ELIGIBILITY_CACHE` (read-only cache synced via `INT-002`/`INT-006`) and records physical contractor gate logs in `GATE_CONTRACTOR_LOG`; authoritative `CONTRACTOR_MASTER` stays reserved for `02_HR`.
   - **RGP / NRGP & Visitor PII (`OMD-009` / `CON-008`):** Dedicated `GATE_PASS_REGISTER` tracks `RGP` and `NRGP` lifecycle (`OPEN` / `PARTIAL_RETURN` / `RETURNED` / `OVERDUE` / `CLOSED_NRGP` / `CANCELLED`); `VISITOR_REGISTER` captures `ID_TYPE`, strictly 4-char `ID_LAST4`, optional 10-digit `PHONE`, and requires zero photo by default (`Doc06` §6). Raw `PHONE` and `ID_LAST4` are omitted from `AUDIT_LOG` summaries.
   - **Online-Only & Contingency Back-Entry (`OMD-021` / `Doc04` §13):** Portal 01 enforces online execution (`geGetWorkbooks_` -> `00_MASTER_CONTROL` + `01_GATE_ENTRY`); internet outage paper-register entries are logged through `GATE_EXCEPTION_LOG` (`CONTINGENCY_BACK_ENTRY`) with mandatory supervisor sign-off.
   - **Pre-`02_HR` Sequence Stub (`OMD-024` / `CON-015`):** `recordPersonEntry` accepts an optional live `options.hrEmployees` / `requireLiveHr` feed for `INT-002`. When `02_HR` is not yet connected in standalone Portal 01 mode, `EMPLOYEE` check-ins validate non-blank `PERSON_ID` and record `CLEARANCE_REGISTER` honestly as `HR_ACTIVE = PENDING` (`AWAITING_02_HR_SYNC`) — never falsely `VERIFIED` — whereas `CONTRACTOR` entries always fail closed against `CONTRACTOR_ELIGIBILITY_CACHE`.

---

## 2. STEP A — REQUIREMENTS TRACEABILITY MATRIX (`01_GATE_ENTRY`)

| Req ID | Requirement Summary | Realisation in Code & DB | DB Sheets | Test IDs | Current Status |
|---|---|---|---|---|---|
| **`REQ-GE-01`** | Separate employee/contractor entry & exit timestamps (`>= ENTRY_TIME`), open inside detection, active double-punch block, derived muster summary | `recordPersonEntry`, `recordPersonExit`, `getDashboardAndMuster`, `generateDailySummary` in [GateEntryService.gs](../../src/portals/01_gate_entry/GateEntryService.gs) | `PERSON_ENTRY`, `GATE_DAILY_SUMMARY` | `GE-FUNC-02`, `GE-FUNC-08`, `GE-FUNC-09` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-GE-02`** | Visitor registration (`VISITOR_ID`, name, company, host, `ID_TYPE`, 4-char `ID_LAST4`, purpose, optional `PHONE`, no photo default) + Vehicle entry/exit (`VEHICLE_NUMBER` normalised) | `recordVisitorEntry`, `recordVisitorExit`, `recordVehicleEntry`, `recordVehicleExit` | `VISITOR_REGISTER`, `VEHICLE_REGISTER` | `GE-FUNC-04`, `GE-FUNC-08` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-GE-03`** | Fail-closed contractor eligibility/safety check, material inward/outward, tool/equipment movement (`GATE_PASS_ID` required outward, `STORE_ACK_STATUS=PENDING`), RGP/NRGP dual control, overdue scan, manual clearance with evidence (`checkbox != approval`), exception workflow | `syncContractorEligibility`, `issueApprovedGatePass`, `flagOverdueGatePasses`, `recordMaterialInward`, `recordMaterialOutward`, `recordToolEquipmentMovement`, `verifyManualClearance`, `raiseGateException`, `resolveGateException` | `CONTRACTOR_ELIGIBILITY_CACHE`, `GATE_CONTRACTOR_LOG`, `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, `GATE_PASS_REGISTER`, `TOOL_EQUIPMENT_MOVEMENT`, `CLEARANCE_REGISTER`, `GATE_EXCEPTION_LOG` | `GE-FUNC-03`, `GE-FUNC-05`, `GE-FUNC-06`, `GE-FUNC-07`, `GE-IND-01` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-DB-01`**, **`REQ-DB-02`** | 12 canonical sheets matching `Phase_2/02`, `BHLS-*` IDs (`GEP`..`GDS`, zero `JTRWF`), atomic pre-ID validation (`GE-DEF-001`), `IDEMPOTENCY_KEY` duplicate guard | [GateEntrySchema.gs](../../src/portals/01_gate_entry/GateEntrySchema.gs), `ValidationService`, `IDService`, `DatabaseService` | All 12 sheets + `00.ID_CONFIG` | `GE-STAT-01`, `GE-FUNC-01`, `GE-FUNC-05` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-SEC-01`**, **`REQ-WF-01`**, **`REQ-AUD-01`** | Fail-closed Master Control auth/RBAC on every `geApi_*` call (`GATE_OPERATOR` = `V,C,S` only; Payroll isolated; no self-approval on `BHLS-APR-00002` / `BHLS-APR-00003`; centralised `00.AUDIT_LOG`) | `authorizeGe`, `AccessService`, `WorkflowService`, `AuditService` in `GateEntryService.gs` & [Code.gs](../../src/portals/01_gate_entry/Code.gs) | `00.USERS`, `00.PORTAL_ACCESS_MATRIX`, `00.APPROVAL_MATRIX`, `00.AUDIT_LOG` | `GE-FUNC-03`, `GE-FUNC-05`, `GE-FUNC-07`, `GE-FUNC-09`, `GE-IND-01` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-UI-01`**, **`REQ-DRV-01`**, **`REQ-BDR-01`** | `BHLS-VDBSS-001` Light palette, blank non-default selects, `44px+` mobile touch exit panel, no `/auth/drive` scope, `RESTORE_UNTESTED` backup manifest | [GateEntrySidebar.html](../../src/portals/01_gate_entry/GateEntrySidebar.html), [MobileGateDialog.html](../../src/portals/01_gate_entry/MobileGateDialog.html), [appsscript.json](../../src/portals/01_gate_entry/appsscript.json), `createBackupManifest` | All 12 sheets | `GE-STAT-01`, `GE-STAT-02`, `GE-FUNC-08` | **IMPLEMENTED & LOCALLY TESTED** *(Live Android Sheets/browser test NOT YET EXECUTED)* |

---

## 3. STEP B — DETAILED ARCHITECTURAL DESIGN

### 3.1 Cross-Workbook Auth & Control Lookup Topology (`ADR-001` Compliant)
`geGetWorkbooks_()` opens `01_GATE_ENTRY` (`DatabaseService.openWorkbook()`) as the operational workbook and `00_MASTER_CONTROL` (`DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL'))`) using `ScriptProperties.MASTER_CONTROL_ID`. Every protected Gate Entry operation authenticates against `00_MASTER_CONTROL`, draws unique `BHLS-*` IDs under `LockService` from `00.ID_CONFIG`, checks workflow rules from `00.APPROVAL_MATRIX`, and writes central audit trails to `00.AUDIT_LOG`.

### 3.2 Fail-Closed Controls Built into Portal 01
1. **Fail-Closed Contractor Verification:** `PERSON_TYPE = 'CONTRACTOR'` invokes `IntegrationService.verifyFailClosedEligibility(cacheRec, maxStaleMinutes, entryDate)`. Missing `CONTRACTOR_ELIGIBILITY_CACHE` rows, stale sync timestamps (`> GATE_CACHE_MAX_STALE_MINUTES`, default `1440` min), expired `CONTRACT_VALID_TO`, expired `SAFETY_CLEARANCE_VALID_TO`, or status `!== 'ELIGIBLE'` block entry with `ERR_SYNC_SOURCE_UNVERIFIED`.
2. **Pre-ID Atomic Guard (`GE-DEF-001` Fixed):** Authorization, self-approval checks, approval-rule checks, and payload/idempotency validation execute **strictly before** `IDService.generateNextId(...)` so failed calls never leak `BHLS-*` sequences.
3. **Outward Dispatch Gate Pass Lock:** Both `recordMaterialOutward` and outward `recordToolEquipmentMovement` reject submissions lacking an active `OPEN` / `PARTIAL_RETURN` `GATE_PASS_ID` from `GATE_PASS_REGISTER`; `NRGP` dispatch automatically transitions the pass to `CLOSED_NRGP` to block reuse.
4. **No Checkbox Auto-Approval (`Doc06` L322):** `verifyManualClearance` requires `CLEARANCE_REGISTER` `APPROVE` permission (`GATE_SUPERVISOR` / `SAFETY_MANAGER` — denied to `GATE_OPERATOR`) and non-blank `EVIDENCE_REFERENCE` before setting `CLEARANCE_STATUS = 'VERIFIED'`.
5. **Derived Live Muster:** `computeLiveMetrics` calculates open inside personnel, visitors, vehicles, overdue RGPs, and open exceptions directly from sheet state; users cannot edit or override summary totals.
