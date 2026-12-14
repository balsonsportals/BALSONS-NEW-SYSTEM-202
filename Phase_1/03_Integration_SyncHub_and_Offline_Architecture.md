# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 1 — INTEGRATION, LOGICAL SYNC HUB & OFFLINE ARCHITECTURE

**Phase:** Phase 1 — Enterprise Architecture & Technical Design  
**Target Gate:** G1 — Enterprise Architecture Approval  
**Status:** APPROVED (Gate `G1` Approved on 2026-12-14; Field-Level Contracts Finalised in Phase 2/5)  
**Governing References:** `BHLS-PSRS-001` (§9), `BAL-MPB-001 v2.0` (§2.1, §10, §13), `BHLS-MDAD-001` (§16, §19, §23), `Master Prompt` (§5, §11)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. LOGICAL CENTRAL SYNC HUB ARCHITECTURE (`IntegrationService`)

Per `BAL-MPB-001 v2.0` §2.1 & §10.3 (`ADR-003`), the Central Sync Hub is implemented as a **shared Apps Script `IntegrationService`** rather than an 11th spreadsheet or standalone server.

### 1.1 Integration Control Tables
- **`00_MASTER_CONTROL.INTEGRATION_REGISTER`:** Master catalogue of approved interfaces (`INT-001`–`INT-013`), source workbook ID key, target workbook ID key, permitted fields, sync mode (`ON_DEMAND_READ`, `EVENT_PUSH`, `SCHEDULED_BATCH`), fail-closed flag, active flag, and last successful run timestamp.
- **`08_REPORTS_MIS.SYNC_REGISTER` & `DATA_QUALITY_LOG`:** Tracks sync event statuses, consumer receipts, retry counts, lag warnings, and cross-portal conflicts (e.g., broken foreign keys or mismatched contractor status).

### 1.2 Standard Sync Event Envelope & Idempotency Protocol
Because Google Sheets multi-workbook updates are **not atomic** (`Doc04` §7.4, `Doc06` §19), cross-portal writes and sync pushes use an explicit state-machine envelope:
```text
SyncEvent {
  eventId:        "BHLS-EVT-YY-NNNNN"
  interfaceId:    "INT-004"
  idempotencyKey: "<sourcePortal>:<entity>:<recordId>:<version>"
  correlationId:  "<UUID>"
  sourcePortal:   "05_PURCHASE"
  targetPortal:   "04_STORE"
  sourceRecordId: "BHLS-PO-26-00142"
  eventType:      "PO_APPROVED"
  payload:        { ...minimised approved fields only... }
  publishedAt:    ISO-8601 DateTime (IST)
  syncStatus:     "PENDING" | "ACKNOWLEDGED" | "RECONCILED" | "FAILED_RETRYABLE" | "DEAD_LETTER"
  retryCount:     0..3
}
```

### 1.3 Non-Atomic Failure, Retry & Conflict Controls
1. **No Silent Overwrites:** A consumer workbook never overwrites an authoritative master workbook; consumers store only cached read-references or linked foreign IDs with `SOURCE_SYNCED_AT`.
2. **Duplicate Prevention:** Target receivers check `idempotencyKey` before appending/updating target reference caches; duplicate deliveries return `ACKNOWLEDGED` idempotently without duplicate rows.
3. **Partial Failure Recovery:** If Source commits `PO_APPROVED` and Target write fails or times out, `IntegrationService` sets `syncStatus = FAILED_RETRYABLE` and queues up to 3 scheduled retries with backoff. After 3 failures, status moves to `DEAD_LETTER` and raises an alert in `DATA_QUALITY_LOG` for administrator reconciliation.
4. **Fail-Closed Safety & Eligibility Gate (`Doc04` §10.4):** For `INT-002` (HR → Gate), `INT-006` (Safety → Gate), and `INT-009` (Safety → Operations), if source verification fails, times out, or exceeds max staleness age, **the gate/permit action is explicitly BLOCKED (`ERR_SYNC_SOURCE_UNVERIFIED`)**. Stale data never defaults to `APPROVED`.

---

## 2. CROSS-PORTAL INTERFACE CATALOGUE (`INT-001` – `INT-013`)

*Unifies `Doc02` §9 (8 flows), `Doc04` §10.2 (12 flows), and `Doc06` §16 (14 domain rows), resolving `CON-010` (`HR -> Store` retained).*

| Interface ID | Source Workbook | Consumer Workbook(s) | Authorised Data Exchanged (Minimised) | Sync Mode & Proposed SLA (`OMD-017`) | Fail-Closed? |
|---|---|---|---|---|---|
| **INT-001** | `00_MASTER_CONTROL` | All (`01`–`09`) | Active user auth record, groups/roles, portal action matrix, `ID_CONFIG`, `LOOKUP_MASTER` | Live read on protected RPC (short read cache <=60s; zero cache on admin/approval) | **Yes** |
| **INT-002** | `02_HR` | `01_GATE_ENTRY` | `EMPLOYEE_ID`, `EMPLOYEE_NAME`, `DEPARTMENT_ID`, `EMPLOYMENT_STATUS` (+ Contractor eligibility if `OMD-003` = HR) | Live read / verified daily cache with on-check fallback | **Yes** (Gate blocks unverified workers) |
| **INT-003** | `02_HR` | `03_PAYROLL` | `EMPLOYEE_ID`, `EMPLOYEE_NAME`, `EMPLOYMENT_TYPE`, `DATE_OF_JOINING`, `EMPLOYMENT_STATUS` (no unrelated docs) | On payroll period preparation + live pre-approval verify | **Yes** |
| **INT-004** | `02_HR` | `04_STORE` *(per `Doc02` §9)* | `EMPLOYEE_ID`, `EMPLOYEE_NAME`, `DEPARTMENT_ID`, `EMPLOYMENT_STATUS` (for `STOCK_ISSUES` & tool custody) | Live lookup / daily refresh | **Yes** (cannot issue tools to inactive/unknown ID) |
| **INT-005** | `02_HR` | `06_OPERATIONS` & `07_SAFETY` | `EMPLOYEE_ID`, `EMPLOYEE_NAME`, `DESIGNATION_ID`, active status, HR skill/training summary | Live lookup / daily refresh | **Yes** for permit assignment |
| **INT-006** | `07_SAFETY` | `01_GATE_ENTRY` | Worker/contractor safety induction status, validity/expiry date, site-entry clearance flag | Live verification on Gate entry clearance check | **Yes** (Fail-Closed: expired/missing = Deny) |
| **INT-007** | `04_STORE` | `05_PURCHASE` | `ITEM_ID`, `ITEM_CODE`, `ITEM_NAME`, `UNIT_OF_MEASURE`, current available stock & low-stock alerts | On PR/PO creation read + daily sync | No (warning on unavailable stock) |
| **INT-008** | `05_PURCHASE` | `04_STORE` | Approved `PO_ID`, vendor ID, `PO_ITEMS` quantities, expected delivery status (excluding sensitive commercial quote comps) | Event push on `PO_APPROVED` + pull on Store GRN receipt | **Yes** for GRN-to-PO linkage |
| **INT-009** | `04_STORE` | `01_GATE_ENTRY` | Approved inward delivery expectations (`PO_ID`), outward/RGP tool/material authorisation references | Event push on Store dispatch/return pass + live gate check | **Yes** for authorised outward material/tool exit |
| **INT-010** | `06_OPERATIONS` | `07_SAFETY` | `AREA_ID`, `WORK_ORDER_ID`, scheduled tasks, active equipment IDs | Live lookup on Permit/Inspection creation | **Yes** for Permit work-area FK |
| **INT-011** | `07_SAFETY` | `06_OPERATIONS` | Approved Permit-to-Work ID, permit status (`ACTIVE`/`SUSPENDED`/`CLOSED`), validity window | Live verification before starting permit-required Work Order task | **Yes** (Fail-Closed) |
| **INT-012** | `01`–`07` Portals | `08_REPORTS_MIS` | Authorised operational counts & period snapshots (**individual `03_PAYROLL` salaries strictly excluded**) | Scheduled hourly/daily batch (`REPORT_RUN_LOG` + refresh timestamp) | Displays `STALE` banner if overdue |
| **INT-013** | `09_DOCUMENT_HUB` | `00`–`08` Portals | `DOCUMENT_ID`, `DOCUMENT_TITLE`, `CURRENT_REVISION`, `DOCUMENT_STATUS`, access tier, controlled ref | Live metadata lookup (`FileService` checks access before link view) | **Yes** (superseded/broken flagged) |

---

## 3. OFFLINE & CONNECTIVITY ARCHITECTURE (`Master Prompt` §11)

Evaluating all 12 mandatory offline specification points (`Master Prompt` lines 515–528) against Google Sheets + Apps Script constraints:

### 3.1 Operation Connectivity Classification

| Operation Category | Classification | Governance Rule (`Doc04` §13.2) |
|---|---|---|
| User, role, group, and permission administration (`00_MASTER_CONTROL`) | **ONLINE-ONLY (MANDATORY)** | Must verify live `SUPER-ADMIN` identity and write central `AUDIT_LOG`. |
| Payroll preparation, salary edits, and payroll approvals (`03_PAYROLL`) | **ONLINE-ONLY (MANDATORY)** | Restricted compensation data must never be cached offline (`Doc04` §13.3). |
| Purchase approvals, comparative selection & PO releases (`05_PURCHASE`) | **ONLINE-ONLY (MANDATORY)** | Financial authority checks require live server state. |
| Safety clearances, Permit-to-Work issuance & incident closures (`07_SAFETY` / `01_GATE_ENTRY`) | **ONLINE-ONLY (MANDATORY)** | Safety-critical operations fail closed without live authoritative source verification. |
| Sensitive HR/Document Hub file access (`02_HR`, `09_DOCUMENT_HUB`) | **ONLINE-ONLY (MANDATORY)** | Access classification & revocation must be checked live. |
| Final approval of material/equipment dispatch (`04_STORE` / `01_GATE_ENTRY`) | **ONLINE-ONLY (MANDATORY)** | Prevents negative stock or unauthorised gate exit during split-brain state. |
| Routine Gate Entry attendance/visitor log capture during internet drop (`01_GATE_ENTRY`) | **ONLINE RECOMMENDED / OPTIONAL OUTAGE CANDIDATE (`OMD-021`)** | Evaluated below across all 12 criteria; **cannot** auto-approve clearances or bypass validation. |

### 3.2 Evaluation Against All 12 Offline Criteria (`Master Prompt` §11)
1. **Local Data Storage:** Standard Google Sheets + HTML Service sidebars require network access to open or invoke `google.script.run`. Only an already-open browser sidebar using browser `localStorage`/`IndexedDB` could hold queued JSON drafts—mobile Google Sheets apps cannot run custom offline HTML queues.
2. **User Identity Assumptions:** Offline queues cannot securely verify a fresh Google session; a cached operator token expires or could be shared if a gate tablet stays unlocked.
3. **Permission Enforcement:** True authorisation enforcement is impossible offline (`Doc04` §8.2); queued payloads must undergo **full server-side re-validation & RBAC checks** upon sync.
4. **Pending Operation Queue:** If `OMD-021` Option B is ever approved, only `PERSON_ENTRY` basic timestamps and `VISITOR_REGISTER` drafts enter a local queue tagged `QUEUE_STATUS = PENDING_SYNC` (clearances/approvals remain blocked).
5. **Unique Operation ID:** Queue assigns client `clientOperationUuid` (`idempotencyKey`), never a permanent `BHLS-YY-SEQUENCE` ID—the permanent `RECORD_ID` is issued solely by server `IDService` on reconciliation.
6. **Synchronisation Status:** Sidebar header displays live connectivity badge (`ONLINE` / `OFFLINE` / `N PENDING`), last successful server sync time, and per-item sync state.
7. **Conflict Handling:** Server never silently overwrites newer server records with stale local queue data (`Master Prompt` line 532). Conflicts (e.g., worker already exited online on another gate terminal) transition to `CONFLICT_REVIEW` inside `GATE_EXCEPTION_LOG`.
8. **Retry Policy:** Explicit manual *"Retry Sync"* button + automatic online-event retry respecting `idempotencyKey` dedup.
9. **Duplicate Prevention:** Server checks `clientOperationUuid` against recent processed queue log before creating any row.
10. **Recovery After Browser Closure:** Browser `IndexedDB` / `localStorage` persists pending non-sensitive drafts across tab refresh; cleared immediately once server returns `CONFIRMED`.
11. **Data Retention:** Local queue purges confirmed entries immediately and expires un-synced drafts after 24 hours with warning alert.
12. **Sensitive-Data Protection:** Zero passwords, tokens, `ID_LAST4` copies, employee master dumps, or salary/medical records may ever be persisted in browser storage (`Doc04` §13.3).

### 3.3 Recommended Phase 1 Architecture Decision (`OMD-021`)
- **Primary Baseline (Recommended):** **100% Online-Only Operations** across all 10 workbooks with a standardised **Manual Paper Gate Contingency Log + Authorised Exception Back-Entry Form** (recording actual event timestamp + `BACK_ENTRY_REASON` + supervisor verification) if site internet drops.
- **Why:** Eliminates offline identity spoofing, stale browser storage leaks on shared gate devices, and browser/Android Sheet runtime discrepancies while meeting every security invariant in `Doc04` §13.2–13.3.
