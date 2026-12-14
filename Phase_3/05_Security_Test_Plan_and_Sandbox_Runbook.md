# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 3 — SECURITY TEST PLAN & SANDBOX VERIFICATION RUNBOOK

**Phase:** Phase 3 — Enterprise Governance & Security Foundation  
**Target Gate:** G3 — Shared Foundation Approval  
**Status:** APPROVED (Gate `G3` Approved on 2026-12-14)  
**Governing References:** `BHLS-PSRS-001` (§6, §7.4, §15), `BHLS-PGCQAS-001` (§10, §12, §13), `BHLS-MER-001` (§5 Phase 3 Deliverable #8), `Master Prompt` (§9, §14)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SECURITY TEST PLAN MATRIX (LEVEL 5 SECURITY + NEGATIVE BYPASS TESTS)

| Test Case ID | Security Control Tested | Attack / Negative Vector | Expected Fail-Closed Outcome | Local Offline Testable? | Live GAS Sandbox Required? |
|---|---|---|---|---|---|
| **`SEC-01`** | Identity Verification | Blank `""`, `null`, or malformed email passed to `IdentityService` / any public RPC | Denied immediately (`ERR_AUTH_IDENTITY_UNAVAILABLE`); `AUDIT_LOG` failure recorded (`USER_ID='UNVERIFIED'`) | **Yes** (`tests/phase3/`) | **Yes** (`ID-TEST-01`–`04`) |
| **`SEC-02`** | Unregistered & Inactive User Block | Valid email not in `USERS` or `USER_STATUS = 'INACTIVE'` / `'SUSPENDED'` | Denied (`ERR_AUTH_USER_NOT_REGISTERED` / `ERR_AUTH_USER_INACTIVE`); zero sheet reads/writes | **Yes** | **Yes** |
| **`SEC-03`** | Default-Deny RBAC (`PORTAL_ACCESS_MATRIX`) | Active user with no permission row or `CAN_CREATE = false` calls server write RPC directly (bypassing UI) | Denied (`ERR_PERM_DENIED`); audit event recorded | **Yes** | **Yes** |
| **`SEC-04`** | Access Revocation Immediacy | Active user submits read/write, admin sets `USER_STATUS = 'INACTIVE'` or expires `GROUP_MEMBERS.EFFECTIVE_TO`, user retries immediately | Subsequent write/approval/export fails immediately (`0s` mutation cache) | **Yes** | **Yes** |
| **`SEC-05`** | Purchase vs Store Segregation | User with `GRP_STORE` (`STORE_MANAGER`) attempts `05_PURCHASE` PO approval or quote access; or user assigned both active `GRP_STORE` & `GRP_PURCHASE` | Denied (`ERR_PERM_SEGREGATION_VIOLATION` / `ERR_PERM_DENIED`) | **Yes** | **Yes** |
| **`SEC-06`** | Payroll Isolation | `MANAGEMENT`, `DEPT_HEAD`, `REPORTS_USER`, or `HR_MANAGER` attempts to read `03_PAYROLL.PAYROLL_REGISTER` / `SALARY_MASTER` | Denied (`ERR_PERM_PAYROLL_RESTRICTED`) | **Yes** | **Yes** |
| **`SEC-07`** | Anti-Self-Approval (`WorkflowService`) | Request initiator (`CREATED_BY`) attempts to `APPROVE` or `REJECT` own PR/PO/Adjustment/CR | Denied (`ERR_PERM_SELF_APPROVAL`) | **Yes** | **Yes** |
| **`SEC-08`** | Super Admin Bootstrap Lock | Non-owner or second invocation calls `BootstrapService.bootstrapInitialSuperAdmin()` after `BOOTSTRAPPED = 'TRUE'` | Denied (`ERR_PERM_BOOTSTRAP_LOCKED`); owner identity enforced | **Yes** | **Yes** |
| **`SEC-09`** | Privilege Escalation Guard | Non-`SUPER_ADMIN` user attempts write to `USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX`, `ACCESS_CONFIG` | Denied (`ERR_PERM_DENIED`) + Google Sheets Protected Ranges block raw cell edits | **Yes** (App layer) | **Yes** (Sheet Protected Ranges) |
| **`SEC-10`** | Audit Secret/PII Redaction | Update involves `PASSWORD`, `TOKEN`, `SALARY`, `NET_PAY`, `BANK_ACCOUNT`, or `MOBILE_NUMBER` | Audit log stores `[REDACTED]` instead of raw secret/PII (`Doc06` L801) | **Yes** | **Yes** |
| **`SEC-11`** | `IDService` Lock & `BHLS` Prefix Guard | Request ID generation with `JTRWF` prefix or concurrent ID sequence calls | `JTRWF` rejected (`ERR_VAL_PREFIX_FORBIDDEN`); concurrent calls under `LockService` yield strictly unique sequential `BHLS-*` IDs | **Yes** | **Yes** |
| **`SEC-12`** | Auto Drive ACL Safety Lock (`Doc02` §7.4) | `FileService` invoked with ACL check while `AUTO_DRIVE_PERMISSIONS = 'OFF'` | Only `PREVIEW_ONLY` diff returned; zero `DriveApp` permission mutations occur | **Yes** | **Yes** (9-gate checklist) |

---

## 2. EXACT SANDBOX EXECUTION RUNBOOK (NOT YET EXECUTED — FOR BALSONS EXECUTION)

*Because local workspace testing uses the Node.js Apps Script mock adapter (`tests/helpers/gas_mock.js`) and has no live Google Account credentials, BALSONS administrators must run the following steps in isolated **QA Sandbox** Google Accounts before Gate `G4` / `G8` (`Master Prompt` §18 L961–965):*

1. **Provision Isolated Sandbox Assets (`00_MASTER_CONTROL_QA` + `BALSONS_QA/` Drive Folder):**
   - Using the BALSONS official Google Account (not a developer personal account), create a blank test workbook `00_MASTER_CONTROL_QA` and test folder `BALSONS_QA/` (zero production records).
   - Enable Google Apps Script API at `script.google.com/home/usersettings`.
2. **Push Shared Core Foundation (`clasp`):**
   - Configure `.clasp.json` pointing to `00_MASTER_CONTROL_QA`'s bound script ID (keep `.clasp.json` out of prod secrets).
   - Run `clasp push` from `src/core` and `src/ui_shared` into the QA bound script.
   - Set `ScriptProperties` via Project Settings: `ENV_NAME=QA`, `MASTER_CONTROL_ID=<QA_SHEET_ID>`.
3. **Run Empirical Identity Verification (`ID-TEST-01` – `ID-TEST-04`, `OMD-014`):**
   - Share `00_MASTER_CONTROL_QA` with a secondary non-owner BALSONS test Google Account (test both Editor and Viewer levels).
   - Open sidebar from both Owner and Non-Owner accounts; verify `IdentityService.resolveIdentity()` logs actual email vs blank string (`Session.getActiveUser().getEmail()`).
   - If non-owner consumer `@gmail.com` returns blank, **stop (`Doc05` §19)** and decide under `OMD-014` (Google Workspace Starter vs OAuth verified identity token).
4. **Run Super Admin Bootstrap & Security Negative Tests (`SEC-01`–`SEC-12` Live):**
   - Execute `bootstrapInitialSuperAdmin()` from Owner account; verify `USERS` row 1 created and second call fails with `ERR_PERM_BOOTSTRAP_LOCKED`.
   - Test Android mobile Chrome vs Android Google Sheets app rendering of `ui_shell.html` (`ASM-006`).
5. **Run Drive ACL 9-Gate Preview Check (`Doc02` §7.4):**
   - Verify `FileService.previewDriveAclDiff()` outputs accurate diffs on a dummy `BALSONS_QA/TEST_FOLDER/` without altering any permissions (`AUTO_DRIVE_PERMISSIONS = OFF`).
