# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 05 (`05_PURCHASE`) — TEST & INDEPENDENT VERIFICATION REPORT

**Portal:** `PORTAL_05` — `05_PURCHASE`  
**Test Format:** 14 Mandatory Fields per `Doc05 BHLS-PGCQAS-001` §12  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Execution Date:** 2026-12-14  

---

## 1. EXECUTED OFFLINE TEST REGISTER (`run_purchase_tests.js`)

| Test ID | Requirement ID | Objective | Environment | Test Data | Preconditions | Execution Steps | Expected Result | Actual Result | Status | Evidence Reference | Tester | Execution Date | Defect Ref |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **`PUR-STAT-01..02`** | `REQ-DRV-01`, `REQ-UI-01` | Verify 11 sheets, 8-col `PURCHASE_AUDIT`, zero Drive scopes, V8 parse, and UI bindings. | Node.js `v24.19.0` | `src/portals/05_purchase/*` | Files built | Run static + UI tests. | `0` violations. | Passed cleanly. | **PASS** | [run_purchase_tests.js](../../tests/portals/05_purchase/run_purchase_tests.js) | Agent | 2026-12-14 | None |
| **`PUR-FUNC-01..04`** | `SEC-05`, `OMD-010`, `INT-008` | Verify Store block, PR dual-control, fail-closed unset thresholds, 3-quote enforcement, Tier 2 Management approval, immutable PO revision, delivery sync & `INT-008` feed. | Node.js + `gas_mock.js` | Synthetic procurement fixtures | Seeded `mcWb` + `purWb` | Execute `PUR-FUNC-01..04`. | All workflow & security checks pass. | Passed cleanly (`0` errors). | **PASS** | `node tests/portals/05_purchase/run_purchase_tests.js` | Agent | 2026-12-14 | None |
| **`PUR-IND-01`** | `Doc07` Step G | Fresh isolated dataset fail-closed blank identity verification. | Node.js + `gas_mock.js` | Isolated `ind.pur` | Clean mocks | Run `PUR-IND-01`. | `PUR_TOTAL=7, PASSED=7, FAILED=0`. | Passed independently. | **PASS** | `node tests/portals/05_purchase/run_purchase_tests.js` | Agent | 2026-12-14 | None |

## 2. LIVE GOOGLE SANDBOX UAT (`NOT YET EXECUTED`)
- **`LIVE-PUR-01`..`04`** (live Sheet tabs, live `SYSTEM_CONFIG` OMD-010 rupee threshold entry, Store Drive ACL block, Protected Ranges): **`NOT YET EXECUTED`**.
