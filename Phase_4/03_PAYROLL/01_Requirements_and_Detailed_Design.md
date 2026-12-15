# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 03 (`03_PAYROLL`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_03` — `03_PAYROLL` (`RESTRICTED` Compensation Domain)  
**Phase / Gate:** Phase 4 — Portal-by-Portal Development / Target Gate **`G4 (03_PAYROLL)`**  
**Doc07 Coverage:** Step A (Requirements Review), Step B (Detailed Design), Step H Deliverable #1  
**Status:** `IMPLEMENTED & LOCALLY TESTED` — Pending BALSONS Gate `G4 (03_PAYROLL)` Sign-Off & Legal/Finance `PAYROLL_CONFIG` Verification (`OMD-006`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SCOPE, STATUTORY GOVERNANCE (`OMD-006` OPTION B) & ISOLATION BOUNDARIES

1. **In Scope (Portal 03 ONLY):** All 9 canonical `03_PAYROLL` sheets (`PAYROLL_CONFIG`, `PAY_PERIODS`, `ATTENDANCE_INPUT`, `SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYROLL_ADJUSTMENTS`, `PAYROLL_APPROVALS`, `PAYSLIP_REGISTER`, `PAYROLL_AUDIT`), `PayrollService.gs` (`14` public methods), `Code.gs` (`12` `payApi_*` RPC wrappers), `BHLS-VDBSS-001` Restricted Workbench Sidebar + Approver Console Dialog, manifest, and test suite.
2. **Strict Stop Boundary:** Portals **`04_STORE` through `09_DOCUMENT_HUB` remain `NOT STARTED`** until BALSONS approves **Gate `G4 (03_PAYROLL)`**.
3. **`OMD-006` Option B — Zero Hardcoded Statutory Rates Enforced:**
   - Per `Doc04` §5.4 (`line 328`), `Doc06` §8 (`line 422`), and BALSONS's `2026-12-14` `OMD-006` Option B confirmation, **`PayrollService.gs` contains ZERO hardcoded tax, PF, ESIC, PT, TDS, overtime multiplier, or rounding constants.**
   - All 7 statutory policy keys (`PF_RATE`, `ESIC_RATE`, `PT_AMOUNT`, `TDS_RATE`, `OVERTIME_MULTIPLIER`, `MONTHLY_WORKING_HOURS_PER_DAY`, `ROUNDING_RULE`) are stored strictly inside `PAYROLL_CONFIG`, each requiring an explicit non-empty `LEGAL_APPROVED_BY` reference.
   - If any required `PAYROLL_CONFIG` key is missing, unapproved, or post-dated past period end date, `calculatePayrollForPeriod` **fails closed (`ERR_SYS_CONFIG`)**.
4. **Hard Confidentiality Isolation (`REQ-PAY-02`, `Doc01` L185):**
   - `AccessService.authorize` blocks ALL non-`GRP_PAYROLL` accounts (`MANAGEMENT`, `HR_MANAGER`, `REPORTS_USER`, Store, Purchase, Gate, and non-Payroll `SUPER_ADMIN`) with `ERR_PERM_PAYROLL_RESTRICTED`.
   - Dual-control inside `GRP_PAYROLL` separates `PAYROLL_OFFICER` (`BHLS-ROL-007`: `V,C,E,S,X`) from `PAYROLL_APPROVER` (`BHLS-ROL-008`: `V,A,R,X`) across `BHLS-APR-00005` (`PAYROLL_ADJUSTMENT`) & `BHLS-APR-00006` (`PAYROLL_PERIOD_CLOSE`).
   - Bank accounts store only masked representations (`BANK_ACCOUNT_MASKED` matching `/^\*{4,}[A-Za-z0-9]{4}$/`), while `PAYROLL_AUDIT` & `00.AUDIT_LOG` redact raw salary/bank values to `[REDACTED]`.

---

## 2. STEP A — REQUIREMENTS TRACEABILITY MATRIX (`03_PAYROLL`)

| Req ID | Requirement Summary | Realisation in Code & DB | DB Sheets | Test IDs | Status |
|---|---|---|---|---|---|
| **`REQ-PAY-01`** | Configurable statutory policy, `MONTHLY_SALARY` & `DAILY_WAGE` cycles, attendance inputs, salary master, server-only overtime/gross/deductions/net calculations, adjustments, dual-control approval, period close lock, payslips (`02_HR` `INT-003` feed check) | [PayrollService.gs](../../src/portals/03_payroll/PayrollService.gs), [PayrollSchema.gs](../../src/portals/03_payroll/PayrollSchema.gs) | All 9 `03_PAYROLL` sheets | `PAY-FUNC-03`, `PAY-FUNC-04`, `PAY-FUNC-05`, `PAY-FUNC-06`, `PAY-IND-01` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-PAY-02`** | Hard isolation of salary & bank data strictly to `GRP_PAYROLL` (`PAYROLL_OFFICER` & `PAYROLL_APPROVER`), blocking `MANAGEMENT`, `HR_MANAGER`, and `MIS` | `AccessService.authorize`, `upsertSalaryStructure` (`BANK_ACCOUNT_MASKED` regex), [Code.gs](../../src/portals/03_payroll/Code.gs) | `00.PORTAL_ACCESS_MATRIX`, `SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYSLIP_REGISTER` | `PAY-FUNC-01`, `PAY-FUNC-02`, `PAY-FUNC-08` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-DB-01`**, **`REQ-DB-02`** | 9 canonical `03_PAYROLL` sheets (`Phase_2/02`), 8 `BHLS-*` prefixes (`PPD`..`PAU`), `PAYROLL_AUDIT` 8-col append-only log, period lock & `RETURNED -> CALCULATED` recalc | [PayrollSchema.gs](../../src/portals/03_payroll/PayrollSchema.gs), `ValidationService`, `IDService` | All 9 sheets + `00.ID_CONFIG` | `PAY-STAT-01`, `PAY-FUNC-05`, `PAY-FUNC-06` | **IMPLEMENTED & LOCALLY TESTED** |
| **`REQ-WF-01`**, **`REQ-AUD-01`**, **`REQ-UI-01`**, **`REQ-BDR-01`** | Anti-self-approval (`BHLS-APR-00005` & `00006`), redacted audits (`[REDACTED]`), Restricted Salary badge & blank UI selects, `RESTORE_UNTESTED` manifest | [PayrollSidebar.html](../../src/portals/03_payroll/PayrollSidebar.html), [PayrollApprovalDialog.html](../../src/portals/03_payroll/PayrollApprovalDialog.html), [appsscript.json](../../src/portals/03_payroll/appsscript.json) | `PAYROLL_APPROVALS`, `PAYROLL_AUDIT`, `00.AUDIT_LOG` | `PAY-STAT-01`, `PAY-STAT-02`, `PAY-FUNC-04`, `PAY-FUNC-07` | **IMPLEMENTED & LOCALLY TESTED** |

---

## 3. STEP B — DETAILED ARCHITECTURAL DESIGN

1. **Fail-Closed Policy Resolver (`resolveApprovedStatutoryConfig`):** Scans `PAYROLL_CONFIG` filtering `RECORD_STATUS='ACTIVE'`, non-empty `LEGAL_APPROVED_BY`, and `EFFECTIVE_FROM <= periodEndDateYmd`. All 7 statutory keys must resolve explicitly or `calculatePayrollForPeriod` aborts before generating any `PAY` ID.
2. **Server-Side Earnings & Deduction Formulas:**
   - `DAILY_RATE`: `basePay = BASIC_OR_DAILY_RATE * (PRESENT_DAYS + PAID_LEAVE_DAYS)`; `hourlyBase = BASIC_OR_DAILY_RATE / MONTHLY_WORKING_HOURS_PER_DAY`.
   - `MONTHLY`: `denom = WORKING_DAYS || CALENDAR_DAYS`; `basePay = BASIC_OR_DAILY_RATE * ((PRESENT_DAYS + PAID_LEAVE_DAYS) / denom)`; `hourlyBase = (BASIC_OR_DAILY_RATE / denom) / MONTHLY_WORKING_HOURS_PER_DAY`.
   - `OVERTIME_PAY = applyRounding(OVERTIME_HOURS * hourlyBase * OVERTIME_MULTIPLIER, ROUNDING_RULE)`.
   - `EARNINGS = applyRounding(basePay + allowTotal + OVERTIME_PAY + adjAdditions, ROUNDING_RULE)`.
   - `PF`, `ESIC`, `PT`, `TDS` apply selectively per `SALARY_MASTER.DEDUCTION_RULES_JSON` booleans using approved `PAYROLL_CONFIG` values; `NET_PAY = EARNINGS - DEDUCTIONS` rejects negative balances (`ERR_VAL_RANGE`).
3. **Closed-Period & Recalculation State Machine:** Supports `OPEN -> PROCESSING -> UNDER_REVIEW -> APPROVED -> CLOSED`; `RETURNED` payroll lines retain their `PAYROLL_ID` upon clean recalculation, while `APPROVED`/`CLOSED` periods block all edits to attendance, adjustments, and calculations.
