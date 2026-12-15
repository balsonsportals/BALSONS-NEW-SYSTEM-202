# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 03 (`03_PAYROLL`) — TECHNICAL DOCS, DATABASE DOCS, RELEASE NOTES & DEFECT CLOSURE REPORT

**Portal:** `PORTAL_03` — `03_PAYROLL`  
**Doc07 Coverage:** Steps C–E + Step H Deliverables #4 (Technical Docs), #5 (Database Docs), #7 (Defect Closure Report), #8 (Release Notes)  
**Release Candidate:** `v1.0.0-pay` (`QA Offline Verified Candidate`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. TECHNICAL DOCUMENTATION (STEPS C & E)

- **Runtime:** Google Apps Script `V8`, `Asia/Kolkata`, `STACKDRIVER` logging.
- **OAuth Scopes ([appsscript.json](../../src/portals/03_payroll/appsscript.json)):** `spreadsheets` (required by `payGetWorkbooks_()` for cross-workbook Master Control RBAC/ID/Audit calls), `script.container.ui`, `userinfo.email`. Zero `/auth/drive` ACL mutation scopes.

| Artifact | Role | Key Exports / Controls |
|---|---|---|
| [PayrollSchema.gs](../../src/portals/03_payroll/PayrollSchema.gs) | 9-sheet canonical schema, `8` `BHLS-*` prefixes, `2` approval rules, `7` required `OMD-006` keys | `PAYROLL_HEADERS`, `PAYROLL_ID_CATEGORIES`, `PAYROLL_APPROVAL_RULES`, `REQUIRED_PAYROLL_CONFIG_KEYS`, `assertPayrollWorkbookStructure`, `seedPayrollControlMetadata` |
| [PayrollService.gs](../../src/portals/03_payroll/PayrollService.gs) | `14` public Payroll calculation, config, adjustment, approval & payslip functions | `setPayrollConfig`, `resolveApprovedStatutoryConfig`, `createPayPeriod`, `recordAttendanceInput`, `upsertSalaryStructure`, `calculatePayrollForPeriod`, `submitPayrollAdjustment`, `decidePayrollAdjustment`, `submitPeriodForApproval`, `decidePayrollPeriod`, `closePayPeriod`, `generatePayslip`, `getPayrollSummary`, `createBackupManifest` |
| [Code.gs](../../src/portals/03_payroll/Code.gs) | `BALSONS Payroll` menu, sidebar/dialog openers, `12` `payApi_*` RPC wrappers | `onOpen`, `includeHtml`, `showPayrollSidebar`, `showPayrollApprovalDialog`, `payGetWorkbooks_`, `payApi_*` |
| [PayrollSidebar.html](../../src/portals/03_payroll/PayrollSidebar.html) & [PayrollApprovalDialog.html](../../src/portals/03_payroll/PayrollApprovalDialog.html) | `BHLS-VDBSS-001` Restricted UI (no manual `EARNINGS`/`NET_PAY` inputs, blank selects) | `7` sidebar buttons + `2` dialog buttons bound cleanly |

---

## 2. DATABASE DOCUMENTATION — 9 CANONICAL `03_PAYROLL` SHEETS (STEP D)

Defined verbatim in [PayrollSchema.gs](../../src/portals/03_payroll/PayrollSchema.gs#L22-L32) matching `Phase_2/02` §03.1–03.9 (`SYS_COLS` on #1–#8; 8-col append-only log on #9):

| # | Sheet Name | PK (`BHLS` Category) | Domain Columns (+ `SYS_COLS` on #1–#8) | Integrity & Confidentiality Rule |
|---|---|---|---|---|
| 1 | `PAYROLL_CONFIG` | `PAY_CONFIG_KEY` *(Static Key)* | `PAY_CONFIG_KEY`, `PAY_CONFIG_VALUE`, `EFFECTIVE_FROM`, `LEGAL_APPROVED_BY` | Requires non-empty `LEGAL_APPROVED_BY`; fails closed if absent (`OMD-006`) |
| 2 | `PAY_PERIODS` | `PAY_PERIOD_ID` (`PPD`) | `PAY_PERIOD_ID`, `PERIOD_CODE`, `PAYROLL_MODE`, `START_DATE`, `END_DATE`, `CALENDAR_DAYS`, `PERIOD_STATUS`, `CLOSED_BY`, `CLOSED_AT` | Unique `PERIOD_CODE`; `CLOSED` blocks edits forever |
| 3 | `ATTENDANCE_INPUT` | `ATTENDANCE_ID` (`ATT`) | `ATTENDANCE_ID`, `PAY_PERIOD_ID`, `EMPLOYEE_ID`, `WORKING_DAYS`, `PRESENT_DAYS`, `PAID_LEAVE_DAYS`, `OVERTIME_HOURS`, `SOURCE_REF`, `VERIFIED_STATUS` | `PRESENT_DAYS <= WORKING_DAYS`; only `VERIFIED` enters payroll |
| 4 | `SALARY_MASTER` | `SALARY_STRUCTURE_ID` (`SAL`) | `SALARY_STRUCTURE_ID`, `EMPLOYEE_ID`, `PAY_TYPE`, `BASIC_OR_DAILY_RATE`, `ALLOWANCES_JSON`, `DEDUCTION_RULES_JSON`, `BANK_ACCOUNT_MASKED`, `EFFECTIVE_FROM`, `EFFECTIVE_TO`, `APPROVED_BY` | Masked bank format enforced (`/^\*{4,}[A-Za-z0-9]{4}$/`); latest effective structure picked |
| 5 | `PAYROLL_REGISTER` | `PAYROLL_ID` (`PAY`) | `PAYROLL_ID`, `EMPLOYEE_ID`, `PAY_PERIOD_ID`, `WORKING_DAYS`, `PRESENT_DAYS`, `EARNINGS`, `DEDUCTIONS`, `NET_PAY`, `APPROVAL_STATUS`, `APPROVED_BY`, `APPROVED_AT`, `PAYROLL_MODE`, `OVERTIME_HOURS`, `OVERTIME_PAY`, `STATUTORY_BREAKUP_JSON`, `PAYMENT_STATUS`, `PAYMENT_DATE`, `IDEMPOTENCY_KEY` | Strictly server-calculated; `NET_PAY >= 0`; supports `RETURNED -> CALCULATED` recalc |
| 6 | `PAYROLL_ADJUSTMENTS` | `ADJUSTMENT_ID` (`PAD`) | `ADJUSTMENT_ID`, `PAY_PERIOD_ID`, `EMPLOYEE_ID`, `ADJUSTMENT_TYPE`, `AMOUNT`, `REASON`, `APPROVAL_STATUS`, `APPROVED_BY` | Dual-control (`BHLS-APR-00005`); `AMOUNT > 0` |
| 7 | `PAYROLL_APPROVALS` | `PAY_APPROVAL_ID` (`PAP`) | `PAY_APPROVAL_ID`, `PAY_PERIOD_ID`, `INITIATED_BY`, `APPROVING_USER`, `DECISION`, `DECISION_TIME`, `REASON` | Immutable decision log (`APPROVING_USER !== INITIATED_BY`) |
| 8 | `PAYSLIP_REGISTER` | `PAYSLIP_ID` (`PSL`) | `PAYSLIP_ID`, `PAYROLL_ID`, `EMPLOYEE_ID`, `PAY_PERIOD_ID`, `DRIVE_FILE_ID`, `GENERATED_AT`, `PAYSLIP_STATUS` | Only generated for `APPROVED`/`PAID` payroll lines |
| 9 | `PAYROLL_AUDIT` | `PAY_AUDIT_ID` (`PAU`) | `PAY_AUDIT_ID`, `EVENT_TIME`, `USER_ID`, `ENTITY_NAME`, `RECORD_ID`, `ACTION`, `EVENT_SUMMARY`, `CORRELATION_ID` *(8 cols)* | Append-only audit log with salary/bank masking (`[REDACTED]`) |

---

## 3. DEFECT CLOSURE REPORT (STEP H #7)

- **Portal 03 Execution Defects Detected:** `0` (`PAY_TOTAL=11 | PASSED=11 | FAILED=0` on initial and post-polish runs).
- **Pre-Implementation Design Hardening Applied During Build:**
  1. Added `SALARY_MASTER` latest `EFFECTIVE_FROM` selection and safe `RETURNED -> CALCULATED` row recalculation under `PAYROLL_REGISTER` in [PayrollService.gs](../../src/portals/03_payroll/PayrollService.gs#L419-L558).
  2. Registered `03_payroll` inside [build-clasp-bundles.js](../../scripts/build-clasp-bundles.js) & [clasp_bundle_verify.js](../../tests/clasp_bundle_verify.js) for pure GAS V8 validation.
- **Open Defects Summary:** Critical = `0`, High = `0`, Medium = `0`, Low = `0`.

---

## 4. RELEASE NOTES — `v1.0.0-pay` (QA OFFLINE BASELINE CANDIDATE, STEP H #8)

- **Scope:** `03_PAYROLL` (`9` sheets, `14` backend methods, `12` `payApi_*` RPCs, zero hardcoded statutory percentages per `OMD-006` Option B).
- **Mandatory Pre-UAT Condition (`OMD-006` Option B):** Finance/Legal must populate and verify all 7 `PAYROLL_CONFIG` entries with `LEGAL_APPROVED_BY` inside `03_PAYROLL_QA` before running sample payroll UAT (`LIVE-PAY-01`..`05`).
