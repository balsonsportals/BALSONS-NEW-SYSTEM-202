# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 03 (`03_PAYROLL`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_03` — `03_PAYROLL` (`RESTRICTED` Compensation Domain)  
**Doc07 Coverage:** Step H Deliverables #2 (User Guide), #3 (Administrator Guide), and #9 (Deployment & Backup/Recovery Instructions)  
**Version:** `v1.0.0-pay` (QA Baseline Candidate)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. PAYROLL OFFICER & APPROVER USER GUIDE

### 1.1 Accessing Portal 03
1. Open the isolated **`03_PAYROLL`** workbook strictly from an authorised `GRP_PAYROLL` account (`PAYROLL_OFFICER` or `PAYROLL_APPROVER`).
2. From **`BALSONS Payroll`** menu:
   - **`Open Payroll Workbench`** (`420` px sidebar) — Policy config, pay periods, salary structures, calculation trigger, and approved payslip generation.
   - **`Open Payroll Approver Console`** (`PayrollApprovalDialog.html`) — Authorised `PAYROLL_APPROVER` review, return/approve, and period lock console.

### 1.2 Monthly / Daily-Wage Payroll Runbook
1. **Verify `PAYROLL_CONFIG` (`OMD-006`):** Ensure all 7 policy keys (`PF_RATE`, `ESIC_RATE`, `PT_AMOUNT`, `TDS_RATE`, `OVERTIME_MULTIPLIER`, `MONTHLY_WORKING_HOURS_PER_DAY`, `ROUNDING_RULE`) carry BALSONS legal/finance `LEGAL_APPROVED_BY` references before any calculation runs.
2. **Open Pay Period:** Create `MONTHLY_SALARY` or `DAILY_WAGE` period (`BHLS-PPD-YY-NNNN`).
3. **Maintain Salary & Verified Attendance:** Enter salary structures using masked bank formats (`******1234` only — raw bank account strings are blocked!) and record `VERIFIED` attendance (`PRESENT_DAYS <= WORKING_DAYS`).
4. **Calculate & Submit (`PAYROLL_OFFICER`):** Click `RUN CALCULATION` (`EARNINGS`, `DEDUCTIONS`, `NET_PAY`, and `OVERTIME_PAY` calculate strictly server-side), verify totals, and click `SUBMIT PERIOD FOR APPROVAL`.
5. **Review, Approve & Close (`PAYROLL_APPROVER` ONLY):** A separate approver reviews `UNDER_REVIEW` periods in the Approver Console, either returns (`RETURNED`) with mandatory notes or approves (`APPROVED`) via `BHLS-APR-00006`.
6. **Generate Payslips & Lock Period:** Issue payslips (`BHLS-PSL-YY-NNNNN`) only on `APPROVED` payroll rows, then click `LOCK & CLOSE PERIOD` to freeze historical payroll permanently (`PERIOD_STATUS = CLOSED`).

---

## 2. ADMINISTRATOR & RESTRICTED ACCESS HARDENING GUIDE

1. **Seed Portal 03 Metadata in `00_MASTER_CONTROL`:** Run `PayrollSchema.seedPayrollControlMetadata(mcWb, actorUserId)` to register the 8 `ID_CONFIG` prefixes (`PPD`..`PAU`) and rules `BHLS-APR-00005` & `BHLS-APR-00006`.
2. **Strict `GRP_PAYROLL` Boundary (`RSK-002` / `SEC-06`):**
   - Store `03_PAYROLL` and generated payslip PDFs solely inside restricted Drive folder **`BALSONS/03_PAYROLL/`** shared **only** with the named `PAYROLL_OFFICER` and `PAYROLL_APPROVER` accounts.
   - **Never** assign `MANAGEMENT`, `HR_MANAGER`, or `REPORTS_USER` to `BHLS-GRP-005` (`GRP_PAYROLL`). `AccessService.authorize` fails closed with `ERR_PERM_PAYROLL_RESTRICTED` for all non-`GRP_PAYROLL` users.
   - Assign distinct Google accounts to `BHLS-ROL-007` (`PAYROLL_OFFICER`: `V,C,E,S,X`) and `BHLS-ROL-008` (`PAYROLL_APPROVER`: `V,A,R,X`).

---

## 3. DEPLOYMENT INSTRUCTIONS (`clasp` / QA & PROD)

1. Provision `03_PAYROLL_QA` inside **`BALSONS_QA/03_PAYROLL/`** (restricted ACLs).
2. Rebuild bundles via `node "d:\BALSONS NEW SYSTEM 2027\scripts\build-clasp-bundles.js"` and deploy `dist/03_payroll` via [link-google-sheets.ps1](../../scripts/link-google-sheets.ps1).
3. Configure Script Properties: `ENV_NAME=QA`, `MASTER_CONTROL_ID=<QA_MC_ID>`, `WB_03_PAYROLL_ID=<QA_03_PAYROLL_ID>`.
4. Run `setupPortalWorkbook()` once inside `03_PAYROLL_QA` to build all 9 tabs and frozen `#0097B2` headers, then populate legally signed `PAYROLL_CONFIG` entries (`LEGAL_APPROVED_BY` mandatory) prior to UAT (`LIVE-PAY-01`..`05`).

---

## 4. BACKUP & RECOVERY INSTRUCTIONS (`TRSK-009`)

1. Copy `03_PAYROLL` snapshots into strictly isolated **`BALSONS/99_BACKUP_ARCHIVE/03_PAYROLL/`** accessible solely to Payroll backup custodians and record `PayrollService.createBackupManifest(...)` (`RESTORE_UNTESTED`).
2. After any DR restoration, run `BackupService.reconcilePostRestoreSequences(...)` for all 8 `03_PAYROLL` categories (`PPD`, `ATT`, `SAL`, `PAY`, `PAD`, `PAP`, `PSL`, `PAU`) before opening payroll processing.
