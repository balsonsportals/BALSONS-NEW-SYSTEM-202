# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 3 — SHARED APPS SCRIPT SERVICES & BACKUP FOUNDATION DESIGN

**Phase:** Phase 3 — Enterprise Governance & Security Foundation  
**Target Gate:** G3 — Shared Foundation Approval  
**Status:** APPROVED (Gate `G3` Approved on 2026-12-14)  
**Governing References:** `BHLS-PSRS-001` (§5, §12, §13), `BAL-MPB-001 v2.0` (§7.4, §8, §18), `BHLS-PGCQAS-001` (§15), `BHLS-MER-001` (§5 Phase 3 Deliverables #5 & #7–#12), `Master Prompt` (§7, §8, §13)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SHARED CORE FOUNDATION CODEBASE (`d:\BALSONS NEW SYSTEM 2027\src\core\`)

All shared platform modules are implemented as clean **Google Apps Script V8** `.gs` files that also export cleanly under Node.js CommonJS for deterministic offline unit, component, concurrency-logic, and security testing without altering production behavior (`typeof module !== 'undefined'`).

| Module File | Core Service(s) | Key Methods & Invariants |
|---|---|---|
| `ConfigService.gs` | `ConfigService` | `getEnv()`, `getWorkbookId(portalCode)`, `getConfig(key)`, `getAccessConfig()`, `getLookupValues(domain)` — reads `ScriptProperties` + `00.SYSTEM_CONFIG`/`ACCESS_CONFIG`/`LOOKUP_MASTER`; zero hardcoded prod IDs/secrets. |
| `ErrorService.gs` | `ErrorService`, `NotificationService` | `createCorrelationId()`, `appError(code, userMsg, fieldErrors)`, `ok(data, correlationId)`, `handle(fn, ctx)` — guarantees uniform `{ ok, correlationId, code, userMessage, data, fieldErrors }` envelope without stack leaks. |
| `IdentityService.gs` | `IdentityService` | `resolveIdentity(runtimeAdapter)` — extracts and normalises email; fails closed (`ERR_AUTH_IDENTITY_UNAVAILABLE`) when blank/malformed. |
| `AuthService.gs` | `AuthService`, `BootstrapService` | `authenticate(ctx)`, `bootstrapSuperAdmin(ctx)` — enforces `USERS` active lookup and one-time owner-verified Super Admin bootstrap (`BOOTSTRAPPED` lock). |
| `AccessService.gs` | `AccessService` | `authorize(ctx, portalId, moduleName, action, targetRecord)` — default-deny 6-check guard, 11-group membership window validation, Purchase≠Store conflict guard, Payroll strict isolation, self-approval block. |
| `IDService.gs` | `IDService` | `generateId(categoryCode, targetSheetName)` — acquires `LockService`, validates `ID_PREFIX` starts with `BHLS` (explicitly rejecting `JTRWF`), reads `ID_CONFIG`, formats `BHLS-<CAT>-YY-NNNNN` or `BHLS-<CAT>-NNNNN`, checks zero collision in target sheet, increments `NEXT_SEQUENCE`. |
| `ValidationService.gs` | `ValidationService` | `validateRecord(schema, payload, existingRows, fkResolver)` — enforces all 10 `Doc06` §18 validation categories (required, types, enums, unique, FK, date order, numeric ranges, authority, idempotency, state transitions) failing atomically. |
| `DatabaseService.gs` | `DatabaseService` | `readTable(wb, sheetName)`, `appendRowVerified(wb, sheetName, rowObj)`, `updateRowVerified(wb, sheetName, pkCol, pkVal, patch)` — maps headers dynamically by column name (`row 1`), performs batch `getValues`/`setValues`, wraps critical writes in `LockService`, calls `flush()`, and verifies committed values. |
| `AuditService.gs` | `AuditService` | `logEvent(entry)`, `logAccessEvent(entry)`, `sanitizeAuditValue(field, val)` — append-only writes to `AUDIT_LOG` / `ACCESS_AUDIT_LOG` with mandatory PII/secret masking. |
| `WorkflowService.gs` | `WorkflowService` | `submitRequest(...)`, `processDecision(...)` — enforces 7-step lifecycle (`Doc01` §8), `APPROVAL_MATRIX` authority match, `DISALLOW_SELF_APPROVAL`, mandatory rejection/return reason, and state transition matrix. |
| `IntegrationService.gs` | `IntegrationService` | `publishSyncEvent(...)`, `verifyFailClosedEligibility(...)`, `retryFailedEvents(...)` — builds `BHLS-EVT-YY-NNNNN` envelopes, checks `idempotencyKey`, blocks stale/missing Gate/Safety clearances (`ERR_SYNC_SOURCE_UNVERIFIED`), routes `FAILED_RETRYABLE` → `DEAD_LETTER`. |
| `FileService.gs` | `FileService` | `validateUploadMeta(fileName, mimeType, sizeBytes)`, `verifyDocumentLink(driveFileId)`, `previewDriveAclDiff(...)` — strictly enforces `PDF/JPG/PNG/DOCX/XLSX` + `<=10MB` limit, detects broken Drive IDs, and keeps **`AUTO_DRIVE_PERMISSIONS = OFF` (`PREVIEW_ONLY`)**. |
| `BackupService.gs` | `BackupService`, `ReportService` | `createWorkbookSnapshotMeta(...)`, `runPostRestoreSequenceCheck(...)`, `stampMisFreshness(...)` — logs backup runs, verifies restored `ID_CONFIG.NEXT_SEQUENCE >= max(existing)+1` (`TRSK-009`), and stamps MIS refresh & stale flags. |

---

## 2. SHARED BACKUP & RECOVERY FOUNDATION (`BackupService.gs`)

1. **Snapshot Manifest & Archive Folder Routing:** Records every workbook backup job (`BACKUP_ID`, `WORKBOOK_ID`, `SNAPSHOT_FILE_ID`, `ROW_COUNTS_JSON`, `EXECUTED_AT`, `STATUS`) targeting `BALSONS/99_BACKUP_ARCHIVE/WORKBOOKS/<YYYY-MM-DD>/`.
2. **Post-Restore ID Sequence Safety (`TRSK-009` Guard):** `BackupService.reconcilePostRestoreSequences(idConfigRows, sheetMaxIds)` verifies that after any isolated restoration test, `ID_CONFIG.NEXT_SEQUENCE` is strictly greater than the highest sequence number present in restored transactional rows, eliminating duplicate ID collisions.
3. **Recovery Verification Status:** Until isolated sandbox restoration is executed by BALSONS in Phase 6/7, backups are labeled `RESTORE_UNTESTED` (`Doc02` §12).

---

## 3. CONFIGURATION & ENVIRONMENT FOUNDATION

- `ScriptProperties` holds ONLY environment-scoped keys (`ENV_NAME`, `MASTER_CONTROL_ID`, `PORTAL_01_ID`..`PORTAL_09_ID`, `DRIVE_ROOT_ID`, `BACKUP_FOLDER_ID`).
- `ConfigService.validateEnvironmentConfig()` verifies at startup that `ENV_NAME` matches `{DEV, QA, PROD}`, required workbook IDs are non-empty, and `AUTO_DRIVE_PERMISSIONS` cannot silently flip `ON`.
