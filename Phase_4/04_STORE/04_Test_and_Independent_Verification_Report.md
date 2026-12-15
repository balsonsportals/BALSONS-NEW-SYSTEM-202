# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 04 (`04_STORE`) — TEST & INDEPENDENT VERIFICATION REPORT

**Portal:** `PORTAL_04` — `04_STORE`  
**Doc07 Coverage:** Step F (Functional Testing), Step G (Independent Verification), Step H Deliverable #5 (Test Report)  
**Test Format:** 14 Mandatory Fields per `Doc05 BHLS-PGCQAS-001` §12  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Execution Date:** 2026-12-14  

---

## 1. EXECUTED OFFLINE TEST REGISTER (`04_STORE` + FULL REGRESSION)

*Executed under Node.js `v24.19.0` with GAS mocks ([gas_mock.js](../../tests/helpers/gas_mock.js)).*

| Test ID | Requirement ID | Test Objective | Test Environment | Test Data | Preconditions | Execution Steps | Expected Result | Actual Result | Pass/Fail Status | Evidence Reference | Tester | Execution Date | Defect Ref |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **`ST-STAT-01`** | `REQ-DRV-01`, `REQ-DB-01` | Parse `.gs` via `vm.Script`, verify `0` Drive ACL mutations, `13` canonical sheets in `STORE_HEADERS`, `8`-col `STORE_AUDIT`, `13` `BHLS-*` prefixes (`0` `JTRWF`), compliant manifest. | Node.js `v24.19.0` | `src/portals/04_store/*` | Code written | Run `ST-STAT-01`. | Clean V8 parse, 13 sheets, 13 `BHLS` prefixes, zero `/auth/drive`. | Passed (`0` violations). | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-STAT-02`** | `REQ-UI-01` | Verify 9 sidebar buttons + 2 dialog buttons wired, `4+2` blank `<option value="">` prompts, official slogan, zero Crane branding, zero client editable stock balance. | Node.js `v24.19.0` | `StoreSidebar.html`, `StoreApprovalDialog.html` | HTML written | Run `ST-STAT-02`. | 11/11 handlers & 6/6 blank prompts verified. | Passed cleanly. | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-01`** | `REQ-MC-01`, `REQ-DB-01` | Verify `assertStoreWorkbookStructure` passes across 13 sheets (broken wb fails closed), idempotent `seedStoreControlMetadata` (`13` `ID_CONFIG`, `1` `BHLS-APR-00007`), and role seeding. | Node.js + `gas_mock.js` | `mcWb` + `storeWb` | Fresh mock workbooks | Run `ST-FUNC-01`. | Structure valid & metadata seed idempotent. | Passed (`13`, `1` -> `0`, `0`). | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-02`** | `SEC-05`, `Doc01` L228 | Verify Purchase ≠ Store hard segregation: block assigning `GRP_PURCHASE` user into `GRP_STORE` (`ERR_PERM_SEGREGATION_VIOLATION`) and block `PURCHASE_MANAGER` custody writes. | Node.js + `gas_mock.js` | `purmgr` & dual assign | `ST-FUNC-01` setup | Run `ST-FUNC-02`. | Purchase user barred from Store custody. | Both blocked with `ERR_PERM_SEGREGATION_VIOLATION`. | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-03`** | `OMD-007` Opt A, `REQ-ST-01` | Preserve legacy category/item codes (`HYD-SPARE`, `HOSE-25MM`), reject duplicates, verify `LOOKUP_MASTER` UOM rules (`TON` rejected). | Node.js + `gas_mock.js` | `CATEGORY_MASTER`, `LOCATION_MASTER`, `ITEM_MASTER` | RBAC active | Run `ST-FUNC-03`. | Unique legacy codes preserved; bad UOM rejected. | Passed cleanly. | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-04`** | `OMD-007` Opt A, `INT-004` | Enforce UOM match, idempotent receipts, strict **zero-negative-stock** (`25 - 30` fails `ERR_VAL_RANGE`), `INT-004` terminated worker block, non-usable `DAMAGED` return vs `USABLE` return balance, over-return block. | Node.js + `gas_mock.js` | Opening `10` + Receipt `15` + Issue/Return | `ST-FUNC-03` setup | Run `ST-FUNC-04`. | Negative stock & terminated HR blocked; ledger balance exact (`10`). | Passed cleanly (`10` exact). | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-05`** | `BHLS-APR-00007`, `REQ-WF-01` | Verify Operator cannot self-approve adjustment (`ERR_PERM_SELF_APPROVAL`), race-condition concurrent issue (`10 -> 3`) causes `-4` approval to fail closed (`ERR_VAL_RANGE`), valid `-2` approval succeeds (`3 -> 1`). | Node.js + `gas_mock.js` | Concurrent issue + adjustments | Ledger at `10` | Run `ST-FUNC-05`. | Self-approval & post-issue negative adjustment blocked cleanly. | Passed cleanly (balance `1`). | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | `ST-DEF-001`, `002` (Closed) |
| **`ST-FUNC-06`** | `Doc06` L490–491 | Verify unique tool serial, allocation -> issue, double-issue block, return `DAMAGED`/`FAILED_REPAIR` -> `UNDER_REPAIR` lock blocking re-issue, then inspection clearance -> `AVAILABLE`. | Node.js + `gas_mock.js` | `BHLS-TOL-00001` | `ST-FUNC-03` categories | Run `ST-FUNC-06`. | Damaged tool locked `UNDER_REPAIR` until cleared. | All tool lifecycle checks passed. | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-07`** | `INT-007`, `REQ-BDR-01` | Verify server reconciliation (`Book=1, Phys=0 -> Variance=-1 VARIANCE_OPEN`), keyword search, minimised `INT-007` Purchase catalog feed (`LOW_STOCK=true`), summary & backup manifest (`RESTORE_UNTESTED`). | Node.js + `gas_mock.js` | Ledger balance `1` | `ST-FUNC-05` complete | Run `ST-FUNC-07`. | Accurate recon variance, `INT-007` feed & backup manifest. | All assertions passed. | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-FUNC-08`** | `REQ-SEC-01`, `SEC-05` | Execute `Code.gs` VM RPC wrappers (`storeApi_getStoreSummary`, `storeApi_recordStockIssue`, `storeApi_createItem`); verify `storemgr` passes, `purmgr` fails (`ERR_PERM_DENIED`/`ERR_PERM_SEGREGATION_VIOLATION`), rogue fails (`ERR_AUTH_USER_NOT_REGISTERED`). | Node.js + `gas_mock.js` | `Code.gs` VM sandbox | Workbooks bound | Run `ST-FUNC-08`. | Authorised passes; Purchase custody & rogue blocked. | Passed cleanly (`11/11`). | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`ST-IND-01`** | `Doc07` Step G | **Independent Verification** on fresh dataset (`ind.store`): blank identity denied, 0-stock issue blocked (`ERR_VAL_RANGE`), `STORE_AUDIT` (`BHLS-SAU-*`) logged. | Node.js + `gas_mock.js` | Fresh `mcWb` + `storeWb` | Separate isolated setup | Run `ST-IND-01`. | Independent dataset passes (`ST_TOTAL=11, PASSED=11, FAILED=0`). | Passed cleanly. | **PASS** | `node tests/portals/04_store/run_store_tests.js` | Agent | 2026-12-14 | None |
| **`GAS-AND-REG`** | `REQ-GOV-01` | Pure GAS V8 verify (`clasp_bundle_verify.js`: `5` bundles including `04_store`) + full regression across `00`, `01`, `02`, `03`, Phase 3. | Node.js `v24.19.0` | `dist/*` & all 6 JS suites | Bundles rebuilt | Run `clasp_bundle_verify` + all suites. | `0` failures across `5` bundles & `6` suites. | All checks passed (`0` failures). | **PASS** | `node clasp_bundle_verify.js` + suites | Agent | 2026-12-14 | None |

---

## 2. LIVE GOOGLE SANDBOX UAT TESTS — EXPLICITLY NOT YET EXECUTED (`Master Prompt` §18)

| Live Test ID | Target Live Control / Scenario | Status | Prerequisite / Reference |
|---|---|---|---|
| **`LIVE-ST-01`** | Live `clasp push` of `dist/04_store` into isolated `04_STORE_QA` workbook + `setupPortalWorkbook()` 13-tab build | **NOT YET EXECUTED** | `02_User_Admin_Deployment_and_Recovery_Guide.md` §3 |
| **`LIVE-ST-02`** | Import real BALSONS approved legacy Store category & item codes (`OMD-007` Option A) into `04_STORE_QA` | **NOT YET EXECUTED** | Store Owner Input / UAT Prep |
| **`LIVE-ST-03`** | Live Google Drive ACL isolation verifying `PURCHASE_MANAGER` cannot open/edit `BALSONS_QA/04_STORE/` sheets | **NOT YET EXECUTED** | `02_User_Admin_Deployment_and_Recovery_Guide.md` §2 |
| **`LIVE-ST-04`** | Live Google Sheets Protected Ranges blocking manual edits on `OPENING_STOCK`, `STOCK_ADJUSTMENTS`, `STORE_AUDIT` | **NOT YET EXECUTED** | `Phase_2/05` Part B |
| **`LIVE-ST-05`** | Backup snapshot & isolated `99_BACKUP_ARCHIVE/04_STORE/` restore drill (`TRSK-009`) | **NOT YET EXECUTED** | `02_User_Admin_Deployment_and_Recovery_Guide.md` §3 #4 |
