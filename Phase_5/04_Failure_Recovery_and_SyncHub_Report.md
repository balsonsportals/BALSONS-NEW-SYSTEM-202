# BALSONS ENTERPRISE OPERATING SYSTEM
# FAILURE RECOVERY, CONCURRENCY & SYNC HUB REPORT

**Phase:** Phase 5 — Enterprise Cross-Portal Integration  
**Components Covered:** [IntegrationService.gs](../src/core/IntegrationService.gs), [DatabaseService.gs](../src/core/DatabaseService.gs), [MisService.gs](../src/portals/08_reports_mis/MisService.gs)  
**Date:** 2026-12-15  

---

## 1. DUPLICATE PREVENTION & IDEMPOTENCY ARCHITECTURE

1. **Determinism at Producer & Consumer:** Every sync envelope generated via `IntegrationService.buildSyncEvent` computes a canonical `IDEMPOTENCY_KEY` (`<SOURCE_PORTAL>:<ENTITY>:<ID>:<VERSION>` or explicit UUID) plus a `CORRELATION_ID`.
2. **Consumer Deduplication:** Before executing `applyTargetFn`, `IntegrationService.consumeSyncEvent` checks `SYNC_REGISTER` for any matching `IDEMPOTENCY_KEY` already in `ACKNOWLEDGED` or `RECONCILED` state, returning `{ duplicateSkipped: true }` safely with zero double-posting (`P5-INT-05`).
3. **Domain Ledger Idempotency:** Transactional endpoints (`GE`, `ST`, `PUR`, `OP`, `SAF`, `PAY`) reject or return idempotent matches on duplicate `IDEMPOTENCY_KEY` values across network retries.

---

## 2. RETRY, DEAD-LETTER & PARTIAL FAILURE RECOVERY

| Sync Event State | Trigger | Recovery Path | Escalation |
|---|---|---|---|
| `FAILED_RETRYABLE` | Transient downstream error (`RETRY_COUNT < 3`) | `IntegrationService.retryFailedSyncEvent(evt, fn)` increments `RETRY_COUNT` and re-invokes safely | Auto-logged with `ERROR_DETAIL` in `SYNC_REGISTER` |
| `DEAD_LETTER` | Persistent failure (`RETRY_COUNT >= 3`) | Stops automatic retry; `MisService.recordSyncEvent` appends `OPEN` issue in `DATA_QUALITY_LOG` | Admin / Portal Owner inspects root cause & replays manually after fix |
| `ERR_SYNC_SOURCE_UNVERIFIED` | Missing/stale/unreachable HR or Safety workbook | Critical Gate & Operations PTW paths **fail closed** (deny entry / block WO start) | Re-run `geApi_syncContractorsLive` once source sheet connectivity recovers |

---

## 3. LOCK CONTENTION & PARTIAL-WRITE SAFEGUARDS

1. **Re-Entrant `LockService` Depth Control (`P5-DEF-002`):** `DatabaseService.withLock` acquires the script lock at `activeLockDepth === 0` (`15000ms` timeout -> throws `ERR_LOCK_TIMEOUT`) and releases only when all nested ID-generation/validation calls exit cleanly.
2. **Non-Atomic Cross-Workbook Mitigation (`Doc04` §7.4):** Because Google Sheets writes across two separate workbooks cannot execute in a single ACID transaction, `MisService.runCrossPortalReconciliation` acts as an idempotent compensating audit scanner catching `UNAPPROVED_PO_RECEIPT`, `MISSING_GATE_INWARD`, `UNLOGGED_OVERDUE_RGP`, `PERMIT_SUSPENDED_ON_ACTIVE_WO`, `STALE_OR_BROKEN_DOCHUB_REF`, and `TERMINATED_EMP_IN_PAYROLL` into `DATA_QUALITY_LOG`.
