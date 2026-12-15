# BALSONS ENTERPRISE OPERATING SYSTEM
# INTERFACE SPECIFICATIONS (`INT-001` TO `INT-013`)

**Phase:** Phase 5 — Enterprise Cross-Portal Integration  
**Shared Engines:** [IntegrationService.gs](../src/core/IntegrationService.gs), [ConfigService.gs](../src/core/ConfigService.gs), [MisService.gs](../src/portals/08_reports_mis/MisService.gs)  
**Date:** 2026-12-15  

---

## 1. CROSS-WORKBOOK CONNECTION DESIGN

1. **Zero Hardcoded IDs:** Each portal's `Code.gs` reads partner workbook IDs at runtime exclusively from `PropertiesService.getScriptProperties()` via `ConfigService.getWorkbookId('00_MASTER_CONTROL')` and `ConfigService.getScriptProperty('WB_<PORTAL>_ID', '')`.
2. **Scoped Authority Preservation:** Consumer portals open authorised partner workbooks strictly read-only (`readSheetAsObjects`) for source-of-truth validation and never mutate another domain's authoritative tables directly.
3. **Least-Privilege Manifest Enforcement:** `00_MASTER_CONTROL` retains `spreadsheets.currentonly` (`Master Control` never reads operational child sheets directly), while `01`–`09` use `https://www.googleapis.com/auth/spreadsheets` cleanly for cross-workbook reads.

---

## 2. KEY INTERFACE CONTRACTS & FAILURE BEHAVIOUR

### 2.1 `INT-002` & `INT-006` — HR & Safety Contractor Gate Sync
- **Orchestrator:** `IntegrationService.syncContractorGateCache` & `GateEntryService.syncContractorsFromSources`.
- **Execution Flow:**
  1. Reads `02_HR.CONTRACTOR_MASTER` (`CONTRACTOR_ID`, `COMPLIANCE_STATUS`, `VALID_TO`) & `02_HR.CONTRACTOR_WORKERS` (`ACTIVE` + `ELIGIBLE_TO >= today`).
  2. Reads `07_SAFETY.TRAINING_REGISTER` (`CLEARANCE_RESULT === 'ELIGIBLE'` & `EXPIRY_DATE >= today`), rolling up both direct `CONTRACTOR` entries and `CONTRACTOR_WORKER` inductions.
  3. Combines fail-closed into `01_GATE_ENTRY.CONTRACTOR_ELIGIBILITY_CACHE`: **BOTH** HR and Safety must evaluate valid, otherwise cache is written/updated as `SUSPENDED`.
  4. Stamps `00_MASTER_CONTROL.INTEGRATION_REGISTER` (`INT-002`, `INT-006` -> `HEALTHY` or `FAILED`).

### 2.2 `INT-003` — HR -> Payroll Active Employment Verification
- **Connector:** `PayrollService.verifyHrEmployeeIfProvided(empId, { hrWb })` wired in [03_payroll/Code.gs](../src/portals/03_payroll/Code.gs).
- **Failure Behaviour:** Any attendance, salary setup, or payroll run referencing a missing or `TERMINATED` employee throws `ERR_SYNC_SOURCE_UNVERIFIED` before writing to Payroll sheets.

### 2.3 `INT-007`, `INT-008` & `INT-009` — Purchase <-> Store <-> Gate Supply Loop
- `PurchaseService.createPurchaseRequest(..., { storeWb })` validates supplied `ITEM_ID`s against active `04_STORE.ITEM_MASTER`.
- `PurchaseService.exportApprovedPoFeedForStore` omits comparative vendor quotes & unit prices so Store never accesses commercial procurement secrets (`SEC-05`).
- `GateEntryService.recordMaterialInward(..., { purWb })` & `StoreService.recordStockReceipt(..., { purWb, gateWb })` confirm `PO_ID` is in `APPROVED`/`ISSUED`/`PARTIAL_DELIVERED` state and link verified `GATE_INWARD_ID` entries.

### 2.4 `INT-010` & `INT-011` — Safety Areas & Permit-to-Work Lock
- `OperationsService.createWorkOrder(..., { hrWb, safetyWb })` verifies active `AREA_ID` (`07_SAFETY.AREA_MASTER`) and active `RESPONSIBLE_PERSON_ID` (`02_HR.EMPLOYEE_MASTER`).
- `SafetyService.createPermitDraft(..., { opsWb })` verifies linked `WORK_ORDER_ID` (`06_OPERATIONS.WORK_ORDER_REGISTER`).
- `OperationsService.decideWorkOrder(..., TARGET_STATUS='ACTIVE', { safetyWb })` blocks activation (`ERR_SYNC_SOURCE_UNVERIFIED`) unless linked `PERMIT_ID` is `APPROVED_ACTIVE`, matches `AREA_ID`, and is within `[VALID_FROM, VALID_TO]`.

### 2.5 `INT-012` & `INT-013` — MIS Reconciliation & Controlled Documents
- `HRService.addEmployeeDocument(..., { docWb })` confirms `DOC_HUB_REF_ID` exists in `09_DOCUMENT_HUB.DOCUMENT_REGISTER` and is neither `SUPERSEDED` nor `BROKEN_REF`.
- `MisService.refreshAllSnapshots` extracts aggregated `PAYROLL_MIS` totals only (`TOTAL_GROSS_EARNINGS`, `TOTAL_DEDUCTIONS`, `TOTAL_NET_PAYABLE`) without individual employee identifiers or pay values.
- `MisService.runCrossPortalReconciliation` (`misApi_runCrossPortalReconciliation()`) scans all `5` cross-portal consistency rules and logs new discrepancies idempotently to `DATA_QUALITY_LOG`.
