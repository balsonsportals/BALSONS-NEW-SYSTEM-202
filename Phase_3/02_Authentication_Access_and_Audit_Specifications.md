# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 3 — AUTHENTICATION, ACCESS CONTROL & AUDIT SPECIFICATIONS

**Phase:** Phase 3 — Enterprise Governance & Security Foundation  
**Target Gate:** G3 — Shared Foundation Approval  
**Status:** APPROVED (Gate `G3` Approved on 2026-12-14)  
**Governing References:** `BHLS-FRD-001` (§4, §8, §9), `BHLS-PSRS-001` (§5–§7), `BAL-MPB-001 v2.0` (§9, §17), `BHLS-PGCQAS-001` (§13), `BHLS-MDAD-001` (§5, §17, §20), `BHLS-MER-001` (§5 Phase 3 Deliverables #3, #4, #6)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. AUTHENTICATION & IDENTITY SPECIFICATION (`IdentityService` & `AuthService`)

### 1.1 Identity Resolution Contract
1. **Primary Method:** `IdentityService.resolveCurrentUser(context)` reads executing Google identity (`Session.getActiveUser().getEmail()`) in Google Apps Script V8 (or verified injected session context in isolated unit test harnesses).
2. **Normalisation:** Trims whitespace and lowercases email strictly before comparison.
3. **Fail-Closed Rule (`Doc02` §6.2, `CON-011`):** If resolved email is empty (`""`), `null`, undefined, or malformed (`!email.includes('@')`), `IdentityService` immediately throws/returns **`ERR_AUTH_IDENTITY_UNAVAILABLE`**, logs an `AUDIT_LOG` failure event (`USER_ID = 'UNVERIFIED'`), and refuses every protected action.
4. **Non-Workspace Account Safeguard (`OMD-014`):** Because consumer `@gmail.com` accounts may suppress `Session.getActiveUser()` depending on container-bound deployment permissions, **no portal release may skip empirical tests `ID-TEST-01`–`04` in a real BALSONS sandbox** (`05_Security_Test_Plan_and_Sandbox_Runbook.md`).

### 1.2 Authentication & Account Status Validation (`AuthService`)
1. Look up `GOOGLE_EMAIL` inside `00_MASTER_CONTROL.USERS` (bypassing cache on critical write/admin paths; max read cache TTL `60s`).
2. Verify `USER_STATUS === 'ACTIVE'` and `RECORD_STATUS === 'ACTIVE'`.
3. Deny immediately with `ERR_AUTH_USER_NOT_REGISTERED` (if missing) or `ERR_AUTH_USER_INACTIVE` (if `INACTIVE` / `SUSPENDED` / `PENDING`).
4. Update `LAST_LOGIN_AT` asynchronously or during session verification without masking authorisation failures.

### 1.3 Super Admin Bootstrap & Recovery (`Doc02` §6.3, `Doc05` §13)
`BootstrapService.bootstrapInitialSuperAdmin(ctx)` enforces all 6 `Doc02` §6.3 steps atomically under `LockService`:
1. Assert `ACCESS_CONFIG.BOOTSTRAPPED !== 'TRUE'` (otherwise fail closed with `ERR_PERM_BOOTSTRAP_LOCKED`).
2. Verify executing identity is non-blank and matches the spreadsheet owner (`SpreadsheetApp.getActiveSpreadsheet().getOwner().getEmail()`) when running in GAS.
3. Insert initial `SUPER_ADMIN` user in `USERS` (`IS_SUPER_ADMIN = true`, `USER_STATUS = 'ACTIVE'`), assign `GRP_SUPER_ADMIN` in `GROUP_MEMBERS`, and ensure `BOOTSTRAPPED = 'TRUE'`, `DEFAULT_ACCESS = 'DENY'`, `AUTO_DRIVE_PERMISSIONS = 'OFF'`, `DRIVE_ACL_MODE = 'PREVIEW_ONLY'` in `ACCESS_CONFIG`.
4. Emit immutable `ACCESS_AUDIT_LOG` (`EVENT_ACTION = 'BOOTSTRAP'`) and `AUDIT_LOG` records.
5. Support registering at least one named secondary recovery `SUPER_ADMIN` account in `USERS` under BALSONS control to prevent single-account lockout.

---

## 2. ACCESS CONTROL SPECIFICATION (`AccessService`)

### 2.1 Default-Deny Evaluation Algorithm
`AccessService.authorize(ctx, portalId, moduleName, action, targetRecord)` executes strictly in this order:
1. **Identity & Auth:** Invoke `AuthService.authenticate(ctx)` → returns verified `{ userId, email, employeeId, isSuperAdmin }`.
2. **Active Group Lookup:** Read active rows in `GROUP_MEMBERS` where `USER_ID === user.userId`, `RECORD_STATUS === 'ACTIVE'`, and `TODAY` falls within `[EFFECTIVE_FROM, EFFECTIVE_TO]` (inclusive; null `EFFECTIVE_TO` = open-ended). Confirm parent group in `ACCESS_GROUPS` has `ACTIVE_STATUS === true`.
3. **Permission Union:** Collect matching `PORTAL_ACCESS_MATRIX` rows where `PORTAL_ID === portalId`, `MODULE_NAME === '*' || MODULE_NAME === moduleName`, and `GROUP_ID` matches an active membership.
4. **Segregation of Duties Guard (`CON-006`, `REQ-PUR-02`, `REQ-PAY-02`):**
   - Block simultaneous active `GRP_STORE` (`STORE_MANAGER`) + `GRP_PURCHASE` (`PURCHASE_MANAGER`) approval rights (`ERR_PERM_SEGREGATION_VIOLATION`) unless explicitly flagged by an approved CR exception.
   - Block `03_PAYROLL` individual record reads/exports for `MANAGEMENT`, `DEPT_HEAD`, `REPORTS_USER`, or any non-Payroll role (`ERR_PERM_PAYROLL_RESTRICTED`).
5. **Action Flag Check:** Map `action` (`VIEW` -> `CAN_VIEW`, `CREATE` -> `CAN_CREATE`, `EDIT` -> `CAN_EDIT`, `SUBMIT` -> `CAN_SUBMIT`, `APPROVE` -> `CAN_APPROVE`, `REJECT` -> `CAN_REJECT`, `EXPORT` -> `CAN_EXPORT`, `ADMINISTER` -> `CAN_ADMINISTER`). Require at least one explicit `true`; otherwise deny with `ERR_PERM_DENIED` and log failure.
6. **Self-Approval & Ownership Scope:** On `APPROVE`/`REJECT`, verify `targetRecord.CREATED_BY !== user.userId` and `targetRecord.REQUESTED_BY !== user.userId` when `APPROVAL_MATRIX.DISALLOW_SELF_APPROVAL === true` (`ERR_PERM_SELF_APPROVAL`).

### 2.2 Revocation & Privilege Escalation Prevention
- Deactivating a user in `USERS` (`USER_STATUS = 'INACTIVE'`) or removing a row from `GROUP_MEMBERS` invalidates write/approval/export/admin authority immediately (`0s` cache for mutations; `<=60s` read TTL).
- Non-`SUPER_ADMIN` accounts cannot write to `USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `ROLES`, `PORTAL_ACCESS_MATRIX`, `ACCESS_CONFIG`, or `APPROVAL_MATRIX`.
- Hiding sheets, columns, or buttons in HTML Service is strictly treated as UX presentation only—never authorisation (`Doc02` §4.4, `Doc04` §9.5).

---

## 3. AUDIT & LOGGING SPECIFICATION (`AuditService` & `ErrorService`)

### 3.1 Dual Immutable Audit Architecture
1. **Enterprise Event Log (`00_MASTER_CONTROL.AUDIT_LOG`):** Records all 13 mandatory `Doc06` §17 columns (`AUDIT_ID`, `EVENT_TIME`, `USER_ID`, `PORTAL_ID`, `ENTITY_NAME`, `RECORD_ID`, `ACTION`, `FIELD_NAME`, `OLD_VALUE`, `NEW_VALUE`, `REASON`, `CORRELATION_ID`, `RESULT`).
2. **Access Governance Log (`00_MASTER_CONTROL.ACCESS_AUDIT_LOG`):** Records `GRANT`, `REVOKE`, `BOOTSTRAP`, `LOGIN_DENY`, and `CONFIG_EDIT` events.
3. **Portal Local Audit Tabs (`HR_CHANGE_LOG`, `PAYROLL_AUDIT`, `STORE_AUDIT`, `PURCHASE_AUDIT`, `OPERATIONS_AUDIT`, `SAFETY_AUDIT`, `DOCUMENT_AUDIT`):** Append local audit events paired via `CORRELATION_ID`.

### 3.2 Secret & PII Masking Rules (`Doc06` line 801)
`AuditService.sanitizeAuditValue(fieldName, rawValue)` automatically redacts sensitive patterns before writing to any log:
- Any field matching `PASSWORD`, `TOKEN`, `SECRET`, `API_KEY`, `PRIVATE_KEY`, `BANK_ACCOUNT`, `SALARY`, `EARNINGS`, `DEDUCTIONS`, `NET_PAY`, `MOBILE`, `AADHAAR` writes `[REDACTED]` (preserving only boolean change notice or aggregate reference in Payroll logs).
- `ErrorService` returns safe `CORRELATION_ID` + user-friendly message to HTML Service dialogs while storing technical diagnostic details without secrets or raw spreadsheets IDs.
