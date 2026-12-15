# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 04 (`04_STORE`) — TECHNICAL DOCS, DATABASE DOCS, RELEASE NOTES & DEFECT CLOSURE REPORT

**Portal:** `PORTAL_04` — `04_STORE`  
**Doc07 Coverage:** Steps C–E + Step H Deliverables #4 (Technical Docs), #5 (Database Docs), #6 (Defect Closure Report), #7 (Release Notes)  
**Release Candidate:** `v1.0.0-st` (`QA Offline Verified Candidate`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. TECHNICAL DOCUMENTATION (STEPS C & E)

- **Runtime:** Google Apps Script `V8`, `Asia/Kolkata`, `STACKDRIVER` logging.
- **OAuth Scopes ([appsscript.json](../../src/portals/04_store/appsscript.json)):** `spreadsheets` (for cross-workbook `00_MASTER_CONTROL` RBAC/Audit & optional `02_HR` `INT-004` checks), `script.container.ui`, `userinfo.email` — zero `/auth/drive` ACL mutation scopes.

| Artifact | Role | Key Exports |
|---|---|---|
| [StoreSchema.gs](../../src/portals/04_store/StoreSchema.gs) | 13-sheet canonical schema, `13` `BHLS-*` prefixes, `BHLS-APR-00007` | `STORE_HEADERS`, `STORE_ID_CATEGORIES`, `STORE_APPROVAL_RULES`, `assertStoreWorkbookStructure`, `seedStoreControlMetadata` |
| [StoreService.gs](../../src/portals/04_store/StoreService.gs) | `21` public ledger, stock, tool custody, reconciliation, search, `INT-007` & backup methods | `computeLedgerBalance`, `createCategory`, `createLocation`, `createItem`, `recordOpeningStock`, `recordStockReceipt`, `recordStockIssue`, `recordStockReturn`, `submitStockAdjustment`, `approveStockAdjustment`, `registerTool`, `allocateTool`, `issueTool`, `returnTool`, `completeToolInspection`, `recordStockReconciliation`, `getItemStockBalance`, `searchItemsAndTools`, `exportPurchaseCatalogFeed`, `getStoreSummary`, `createBackupManifest` |
| [Code.gs](../../src/portals/04_store/Code.gs) | `BALSONS Store` menu, openers, `17` `storeApi_*` RPCs | `onOpen`, `includeHtml`, `showStoreSidebar`, `showStoreApprovalDialog`, `storeGetWorkbooks_`, `storeApi_*` |
| [StoreSidebar.html](../../src/portals/04_store/StoreSidebar.html) & [StoreApprovalDialog.html](../../src/portals/04_store/StoreApprovalDialog.html) | `BHLS-VDBSS-001` Store UI (5 sidebar panels + manager console dialog) | `9` sidebar handlers + `2` dialog handlers wired cleanest |

---

## 2. DATABASE DOCUMENTATION — 13 CANONICAL `04_STORE` SHEETS (STEP D)

Matches `Phase_2/03` §04.1–04.13 (`SYS_COLS` on #1–#12; 8-col append-only log on #13):

| # | Sheet Name | PK (`BHLS` Category) | Key Controls & Relationships |
|---|---|---|---|
| 1 | `ITEM_MASTER` | `ITEM_ID` (`ITM`) | Preserves unique `ITEM_CODE` (`OMD-007` Opt A); UOM validated vs `00.LOOKUP_MASTER` |
| 2 | `CATEGORY_MASTER` | `CATEGORY_ID` (`CAT`) | Preserves unique `CATEGORY_CODE`; `ASSET_CLASS` enum |
| 3 | `LOCATION_MASTER` | `LOCATION_ID` (`LOC`) | Unique yard/bin/rack `LOCATION_CODE` |
| 4 | `OPENING_STOCK` | `OPENING_ID` (`OPS`) | Unique `FISCAL_YEAR + ITEM_ID + LOCATION_ID`; `OPENING_QTY >= 0` |
| 5 | `STOCK_RECEIPTS` | `RECEIPT_ID` (`STR`) | `QUANTITY > 0`, idempotent `IDEMPOTENCY_KEY`, optional `PO_ID`/`GATE_INWARD_ID` |
| 6 | `STOCK_ISSUES` | `ISSUE_ID` (`STI`) | Lock-checked zero-negative-stock guard + `INT-004` active HR employee verify |
| 7 | `STOCK_RETURNS` | `RETURN_ID` (`SRT`) | Only `USABLE` returns restore ledger; `DAMAGED`/`SCRAP` logged non-usable; checks original issued qty |
| 8 | `STOCK_ADJUSTMENTS` | `ADJUSTMENT_ID` (`SAD`) | Dual-control `BHLS-APR-00007`; anti-self-approval + lock-rechecked negative stock prevention |
| 9 | `TOOL_REGISTER` | `TOOL_ID` (`TOL`) | Unique `SERIAL_NUMBER`; state machine (`AVAILABLE -> ALLOCATED -> ISSUED -> INSPECTION_PENDING/UNDER_REPAIR -> AVAILABLE/RETIRED`) |
| 10 | `TOOL_ALLOCATION` | `ALLOCATION_ID` (`TAL`) | Custodian tracking & auto-closure on tool return |
| 11 | `TOOL_ISSUE_RETURN` | `TOOL_TXN_ID` (`TTX`) | Mandatory `RETURN_CONDITION`, `INSPECTION_STATUS`, and `INSPECTED_BY` on `RETURN` |
| 12 | `STOCK_RECONCILIATION` | `RECON_ID` (`SRC`) | Server-calculated `SYSTEM_BOOK_QTY` & `VARIANCE_QTY` (`MATCHED`/`VARIANCE_OPEN`) |
| 13 | `STORE_AUDIT` | `STORE_AUDIT_ID` (`SAU`) | 8-column append-only store ledger audit trail |

---

## 3. DEFECT CLOSURE REPORT & RELEASE NOTES (`v1.0.0-st`)

- **Pre-Gate Code Defects Identified & Resolved Internally (`0` Open Defects):**
  1. **`ST-DEF-001` (Closed):** Prevented nested `DatabaseService.withLock` reentrancy around `IDService.generateNextId` inside `recordStockIssue` by pre-checking balance, generating `STI` ID outside outer lock, then re-verifying balance + appending inside `withLock`.
  2. **`ST-DEF-002` (Closed):** Updated `approveStockAdjustment` to reuse shared `WorkflowService.processDecision` + role verification (`BHLS-ROL-009`), eliminating duplicate approval validation logic.
  3. **`ST-DEF-003` (Closed):** Added explicit `Inspector Name / ID` input (`#tl-insp-by`) in `StoreSidebar.html` replacing placeholder fallback.
- **Release Notes (`v1.0.0-st`):** Clean-slate Store & Tools portal passing `11/11` Portal tests + `5`-bundle Pure GAS V8 verification (`0` failures).
