# BALSONS ENTERPRISE OPERATING SYSTEM
# ENTERPRISE MASTER TEST PLAN & REQUIREMENTS TRACEABILITY MATRIX (RTM)

**Phase:** Phase 6 — Enterprise-Wide Quality Assurance  
**Standard:** [Doc05 BHLS-PGCQAS-001 Governance and QA Standard v1.0.md](../Doc05%20BHLS-PGCQAS-001%20Governance%20and%20QA%20Standard%20v1.0.md#L227-L308) (§10–12, Levels 1–8)  
**Date:** 2026-12-15  

---

## 1. DOC05 QUALITY ASSURANCE TEST LEVELS (1 TO 8)

| Level | `Doc05` Category | Automated / Documented Coverage | Verification Script(s) |
|---|---|---|---|
| **Level 1** | Static Verification | Syntax, clean GAS V8 conversion (`require`/`module.exports` stripped), zero banned Drive ACL mutations, zero `JTRWF` prefixes, 116-sheet parity | `PH3-STAT-01/02`, `*-STAT-01/02`, `clasp_bundle_verify.js`, `audit_phase0_to_4.js` |
| **Level 2** | Unit Testing | `ConfigService`, `ErrorService`, `DatabaseService`, `IDService`, `ValidationService`, `WorkflowService`, `FileService`, `BackupService`, `ReportService` | [tests/phase3/run_phase3_tests.js](../tests/phase3/run_phase3_tests.js) (`PH3-UNIT-01`..`07`) |
| **Level 3** | Component Testing | All `10` standalone portal workbooks (`00`–`09`), state machines, negative stock locks, confidential redaction | [tests/portals/00..09](../tests/portals/00_master_control/run_mc_tests.js) (`81` cases) |
| **Level 4** | Integration Testing | All `13` interfaces (`INT-001`–`INT-013`), fail-closed HR/Safety eligibility, Sync Hub idempotency/retry/dead-letter, cross-portal reconciliation | [tests/phase5/run_phase5_tests.js](../tests/phase5/run_phase5_tests.js) (`P5-INT-01`..`06`) |
| **Level 5** | Security Testing | Blank/spoofed identity fail-closed, default-deny, revocation, Store≠Purchase, Payroll isolation, anti-self-approval, audit redaction | `SEC-01`..`12` + `P6-QA-SEC-01` |
| **Level 6** | System & Non-Functional Testing | End-to-end 10-portal workflow, `2,000+` row performance benchmark, lock contention, 10-workbook backup + isolated restore + ID recovery | [tests/phase6/run_phase6_tests.js](../tests/phase6/run_phase6_tests.js) (`P6-QA-*`) |
| **Level 7** | User Acceptance Testing (UAT) | Structured live Google Sheets walkthrough scripts prepared in `Phase_4` & queued for human BALSONS UAT execution in Phase 7 (`G7`) | *Pending Live UAT (`Phase 7`)* |
| **Level 8** | Regression Testing | Full post-edit sweep across all `14` automated suites (`115` assertions + `10` Pure GAS V8 bundles + `0` failures) | `P6-QA-*`, `P5-INT-*`, `PH3-*`, `00`–`09` suites |

---

## 2. ENTERPRISE REQUIREMENTS TRACEABILITY MATRIX (RTM)

| Req Group | Scope Summary | Implementing Component(s) | Test Evidence IDs |
|---|---|---|---|
| `REQ-DB-01/02` | `116`-sheet parity, `BHLS` immutable PKs, LockService atomic writes, zero negative stock | Schema modules (`00`–`09`), `IDService`, `DatabaseService` | `PH3-UNIT-03`, `ST-FUNC-04/05`, `P6-QA-INTG-01`, `P6-QA-BKP-01` |
| `REQ-SEC-01/02` | Fail-closed Google identity, default-deny RBAC, immediate revocation, Store≠Purchase, `03_PAYROLL` isolation | `IdentityService`, `AuthService`, `AccessService`, `StoreService`, `PurchaseService`, `PayrollService` | `SEC-01`..`12`, `ST-FUNC-02`, `PAY-FUNC-02`, `P6-QA-SEC-01` |
| `REQ-WF-01` | `14` approval workflows (`BHLS-APR-00001`–`00014`), mandatory anti-self-approval, `RETURNED`/recalculation states | `WorkflowService`, Portal Services (`00`–`09`) | `PH3-UNIT-05`, `MC-FUNC-07`, `GE-FUNC-05`, `PAY-FUNC-05`, `P6-QA-E2E-01` |
| `REQ-INT-01/02` | Live cross-workbook connectors (`INT-001`–`013`), fail-closed gates, Sync Hub dedup/dead-letter, MIS reconciliation | `IntegrationService`, `MisService`, Portal `Code.gs` connectors | `PH3-UNIT-06`, `P5-INT-01`..`06`, `MIS-FUNC-01` |
| `REQ-UI-01` | `BHLS-VDBSS-001` Teal/Red brand system, official slogan, no `"Crane Supplier"`, `escapeHtml` XSS protection, responsive layout | `src/ui_shared/*`, `20` Portal `.html` files | `PH3-STAT-02`, `*-STAT-02`, `P6-QA-UI-01` |
| `REQ-BDR-01` | Backup manifest metadata, isolated restore verification, `TRSK-009` ID sequence collision prevention | `BackupService`, all portal `createBackupManifest` | `PH3-UNIT-07`, `P6-QA-BKP-01` |
