# BALSONS ENTERPRISE OPERATING SYSTEM
# PERFORMANCE, CONCURRENCY & BACKUP-RESTORE REPORT

**Phase:** Phase 6 — Enterprise-Wide Quality Assurance  
**Test Suite:** [tests/phase6/run_phase6_tests.js](../tests/phase6/run_phase6_tests.js) (`P6-QA-PERF-01`, `P6-QA-CONC-01`, `P6-QA-BKP-01`)  
**Date:** 2026-12-15  

---

## 1. SYNTHETIC SCALE & PERFORMANCE BENCHMARK (`P6-QA-PERF-01`)

> **Measurement Boundary Disclosure:** Executed in an in-memory Node.js / Google Apps Script mock harness over **`2,000` synthetic rows** (`500` `PERSON_ENTRY` + `500` `EMPLOYEE_MASTER` + `500` `STOCK_ISSUES` + `250` `PURCHASE_ORDERS` + `250` `WORK_ORDER_REGISTER`) to stress-test algorithm scaling ($O(N)$ batch reads, zero cell-by-cell iteration). Live Google Sheets RPC network round-trip latency depends on spreadsheet size and Google Apps Script quota and must still be measured during live QA UAT.

| Operation Benchmarked | Dataset Scale | Threshold Target | Observed Result | Status |
|---|---|---|---|---|
| Cross-Portal MIS Aggregation (`MisService.refreshAllSnapshots`) | `2,000` operational rows across `7` workbooks | `< 2,000 ms` (algorithmic) | **`11 ms`** *(in-memory VM)* | **PASS** |
| Enterprise Reconciliation (`MisService.runCrossPortalReconciliation`) | `2,000` operational rows (`6` checks) | `< 2,000 ms` (algorithmic) | **`4 ms`** *(in-memory VM)* | **PASS** |

---

## 2. CONCURRENCY, LOCK CONTENTION & RACE TESTING (`P6-QA-CONC-01`)

1. **Lock Timeout Simulation:** Activating `mockCtrl.setLockBusy(true)` confirmed `DatabaseService.withLock` & `IDService.generateNextId` fail closed cleanly with `ERR_LOCK_TIMEOUT` without partial row appends or sequence increment corruption.
2. **Re-Entrant Lock Depth Safety (`P5-DEF-002`):** Nested `IDService.generateNextId` inside `StoreService` stock locks & `IntegrationService` cache locks uses `activeLockDepth` cleanly so inner calls never release the outer critical section early.
3. **Negative Stock & Idempotency Guard:** Back-to-back issue over available stock (`20 > 15`) fails cleanly with `ERR_VAL_RANGE` (`OMD-007 Option A`), while duplicate retries carrying the same `IDEMPOTENCY_KEY` return the original record (`ISS-26-...`) without double deduction.

---

## 3. BACKUP MANIFEST, ISOLATED SANDBOX RESTORATION & ID RECOVERY (`P6-QA-BKP-01`)

1. **Full 10-Workbook Manifest Generation:** Verified `createBackupManifest` across all `10` workbooks (`00`–`09`), accurately capturing row counts across all **`116` sheets** and stamping `RESTORE_VERIFICATION_STATUS = 'RESTORE_UNTESTED'` until independent restore succeeds (`Doc05` §15).
2. **Isolated Sandbox Restoration Test:** Restored all `10` snapshots into isolated copy workbooks and verified `assert*WorkbookStructure` passes across all `116` canonical sheets and `1,739` columns.
3. **Post-Restore ID Collision Prevention (`TRSK-009`):** Simulated post-backup ID issuance (`EMP` observed max `25`, `GEP` observed max `40`) and ran `BackupService.reconcilePostRestoreSequences`. Restored `ID_CONFIG.NEXT_SEQUENCE` automatically advanced (`EMP -> 26`, `GEP -> 41`), issuing **`BHLS-EMP-00026`** with zero duplicate primary keys.
