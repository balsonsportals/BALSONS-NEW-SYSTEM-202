# BALSONS ENTERPRISE OPERATING SYSTEM
# INTEGRATION & RECONCILIATION TEST REPORT (PHASE 5)

**Test Suite:** [tests/phase5/run_phase5_tests.js](../tests/phase5/run_phase5_tests.js)  
**Test Environment:** Node.js + In-Memory 10-Workbook Google Apps Script Mocks + Pure GAS V8 `vm` Sandbox (`dist/` bundles)  
**Executed:** 2026-12-15  
**Final Run Result:** **`PHASE5_TOTAL=6 | PASSED=6 | FAILED=0`** (`0` Skipped)  

---

## 1. INTEGRATION TEST EXECUTION MATRIX

| Test ID | Scope / Contracts | Preconditions & Steps Verified | Expected Outcome | Observed Result |
|---|---|---|---|---|
| **`P5-INT-01`** | `INT-001`, `INT-002`, `INT-006` | Active & terminated employee checks in Gate; `CONTRACTOR_MASTER` + `CONTRACTOR_WORKERS` + `SAFETY_INDUCTION` rollup via `syncContractorsFromSources`; Gate denies uninducted contractor and allows cleared worker | Uninducted contractor -> `SUSPENDED` & blocked (`ERR_SYNC_SOURCE_UNVERIFIED`); separated emp blocked | **PASS** |
| **`P5-INT-02`** | `INT-003` (`HR -> Payroll`) | Payroll attendance & salary setup tested against live `hrWb`; terminated employee blocked while active employee calculates server-side net pay | Terminated emp blocked (`ERR_SYNC_SOURCE_UNVERIFIED`); active payroll computed cleanly | **PASS** |
| **`P5-INT-03`** | `INT-004`, `INT-007`, `INT-008`, `INT-009` | Store item -> PR FK check; unknown `ITEM_ID` blocked; Approved PO -> Gate Material Inward (`purWb`) -> Store GRN Receipt (`purWb` + `gateWb`) -> Store Issue (`hrWb`) | Complete chain verified; bad item / unapproved PO / bad HR emp rejected | **PASS** |
| **`P5-INT-04`** | `INT-010`, `INT-011` | `safetyWb.AREA_MASTER` checks WO area; draft PTW linked to `opsWb.WORK_ORDER_REGISTER`; WO blocked while PTW unapproved; WO activated once PTW `APPROVED_ACTIVE`; PTW then `SUSPENDED` | Invalid area & premature WO start blocked; PTW activation enables WO start | **PASS** |
| **`P5-INT-05`** | `INT-012`, `INT-013`, Sync Recovery & Reconciliation | DocHub link check from HR; `SYNC_REGISTER` duplicate skip + 3x fail -> `DEAD_LETTER`; MIS snapshot excludes individual salaries; Reconciler flags post-activation PTW suspension into `DATA_QUALITY_LOG` without duplicates on re-run | Duplicate skipped; `RETRY_COUNT=3` -> `DEAD_LETTER`; `PERMIT_SUSPENDED_ON_ACTIVE_WO` logged once (`newlyLoggedDqCount >= 1`, `0` on retry) | **PASS** |
| **`P5-INT-06`** | Pure GAS V8 `Code.gs` Multi-Workbook RPC | Rebuilt `dist/` bundles executed inside isolated GAS V8 `vm` via `geApi_syncContractorsLive` and `misApi_runCrossPortalReconciliation` | `liveSync.ok=true` (`syncedCount=2`), `reconRpc.ok=true` (`checksRun.length=6`) | **PASS** |

---

## 2. DEFECTS DISCOVERED & RESOLVED DURING PHASE 5 TESTING

| Defect ID | Description | Root Cause | Resolution & Regression Evidence | Status |
|---|---|---|---|---|
| **`P5-DEF-001`** | Safety induction for contractor labour uses `PERSON_TYPE='CONTRACTOR_WORKER'` (`BHLS-CTW-*`), not contractor company IDs | Initial `syncContractorGateCache` matched `PERSON_TYPE==='CONTRACTOR'` only | Added `CONTRACTOR_WORKERS` join rollup inside [IntegrationService.gs](../src/core/IntegrationService.gs#L172-L202); verified by `P5-INT-01` & `P5-INT-06` | **CLOSED** |
| **`P5-DEF-002`** | Nested `IDService.generateNextId` inside `IntegrationService` / `StoreService` outer `withLock` threw `ERR_LOCK_TIMEOUT` in single execution (and risked early inner `releaseLock()`) | `DatabaseService.withLock` lacked re-entrant depth tracking | Added `activeLockDepth` guard in [DatabaseService.gs](../src/core/DatabaseService.gs#L9-L47) acquiring/releasing lock on outermost boundary only; verified by `P5-INT-01` + `run_phase3_tests.js` | **CLOSED** |
