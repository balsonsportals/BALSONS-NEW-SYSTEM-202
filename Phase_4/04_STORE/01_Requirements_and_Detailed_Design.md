# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 04 (`04_STORE`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_04` — `04_STORE` (`INTERNAL` / `CONFIDENTIAL` Domain)  
**Phase / Gate:** Phase 4 — Portal-by-Portal Development / Target Gate **`G4 (04_STORE)`**  
**Doc07 Coverage:** Step A (Requirements Review), Step B (Detailed Design), Step H Deliverable #1  
**Status:** `IMPLEMENTED & LOCALLY TESTED` — Pending BALSONS Gate `G4 (04_STORE)` Sign-Off  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SCOPE, `OMD-007` OPTION A & SEGREGATION BOUNDARIES

1. **In Scope (`04_STORE` ONLY):** All 13 canonical sheets (`ITEM_MASTER`..`STORE_AUDIT`), `StoreSchema.gs`, `StoreService.gs`, `Code.gs`, `StoreSidebar.html`, `StoreApprovalDialog.html`, `appsscript.json`, and `tests/portals/04_store/run_store_tests.js`.
2. **Strict Stop Boundary:** Portals **`05_PURCHASE` through `09_DOCUMENT_HUB` remain `NOT STARTED`** until BALSONS approves Gate `G4 (04_STORE)`.
3. **`OMD-007` Option A Compliance:**
   - `CATEGORY_CODE` and `ITEM_CODE` preserve approved existing BALSONS codes (`UNIQUE` enforced) inside a clean-slate greenfield workbook using permanent `BHLS-CAT-NNNN` / `BHLS-ITM-NNNNN` primary keys.
   - **Strict Zero Negative Stock (`Doc06` L492 + `OMD-007` Option A):** `recordStockIssue`, `submitStockAdjustment`, and `approveStockAdjustment` strictly fail closed (`ERR_VAL_RANGE`) if any derived ledger balance (`Opening + Receipts + UsableReturns - Issues + ApprovedActiveAdjustments`) would fall below `0` — verified inside `DatabaseService.withLock`.
4. **Purchase ≠ Store Hard Segregation (`Doc01` L228, `SEC-05`):** Dual membership in `GRP_STORE` + `GRP_PURCHASE` is blocked by `AccessService.enforceSegregation`, and `StoreService` blocks `GRP_PURCHASE` from all Store custody/adjustment operations while permitting read-only `exportPurchaseCatalogFeed` (`INT-007`).

---

## 2. TRACEABLE REQUIREMENTS MATRIX (`Doc01` §5.4, `Doc04` §5.5, `Doc06` §9)

| Req ID | Requirement Summary | Implemented Module & Control |
|---|---|---|
| `REQ-ST-01` | Approved category/location/item masters preserving existing codes + UOM consistency against `00.LOOKUP_MASTER` | `StoreService.createCategory`, `createLocation`, `createItem`, `isAllowedUom` |
| `REQ-ST-02` | Derived non-editable stock ledger + Opening/Receipts/Issues/Returns + strict zero negative stock block | `StoreService.computeLedgerBalance`, `recordOpeningStock`, `recordStockReceipt`, `recordStockIssue`, `recordStockReturn` |
| `REQ-ST-03` | Dual-control stock adjustments (`BHLS-APR-00007`) blocking self-approval & lock-checked against live balance | `StoreService.submitStockAdjustment`, `approveStockAdjustment` -> `WorkflowService.processDecision` |
| `REQ-ST-04` | Traceable tool custody (`AVAILABLE -> ALLOCATED -> ISSUED -> INSPECTION_PENDING/UNDER_REPAIR -> AVAILABLE/RETIRED`) + mandatory return inspection | `StoreService.registerTool`, `allocateTool`, `issueTool`, `returnTool`, `completeToolInspection` |
| `REQ-ST-05` | Fail-closed active HR worker lookup (`INT-004`) on stock issue/return & tool issue/allocation | `StoreService.verifyHrEmployee` (`ERR_SYNC_SOURCE_UNVERIFIED` on inactive/terminated) |
| `REQ-ST-06` | Physical reconciliation variance calculation, low-stock alerts, search & minimised `INT-007` catalog export | `StoreService.recordStockReconciliation`, `searchItemsAndTools`, `getStoreSummary`, `exportPurchaseCatalogFeed` |
| `REQ-ST-07` | Append-only `STORE_AUDIT` (`8` cols) + Purchase ≠ Store segregation + backup manifest | `logStoreAudit`, `authorizeStore`, `createBackupManifest` |

---

## 3. UI & CONCURRENCY DESIGN (`BHLS-VDBSS-001`)

- **Desktop Sidebar (`StoreSidebar.html`):** 5 navigation panels (`Overview`, `Catalog & Open`, `Receipts & Issues`, `Tools Custody`, `Recon & Search`), blank `-- Select ... --` prompts on all selects, zero manual stock balance overrides, all form submits stamped with `IDEMPOTENCY_KEY` via `BalsonsUI.submitAction`.
- **Store Manager Console (`StoreApprovalDialog.html`):** Dual-control Stock Adjustment sign-off (`BHLS-APR-00007`) and Post-Inspection Tool Repair Clearance (`AVAILABLE`/`RETIRED`).
- **Concurrency Safety:** `recordStockIssue` and `approveStockAdjustment` execute final balance verification + write inside `DatabaseService.withLock` without nesting `IDService.generateNextId` locks.
