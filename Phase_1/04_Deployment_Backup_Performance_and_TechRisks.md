# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 1 — DEPLOYMENT, BACKUP/RECOVERY, FEASIBILITY & TECHNICAL RISK REGISTER

**Phase:** Phase 1 — Enterprise Architecture & Technical Design  
**Target Gate:** G1 — Enterprise Architecture Approval  
**Status:** APPROVED (Gate `G1` Approved on 2026-12-14; RPO/RTO & Account Confirmations Tracked Under `OMD-014`–`023`)  
**Governing References:** `BHLS-PSRS-001` (§10–§13, §16), `BAL-MPB-001 v2.0` (§14, §16, §18, §21), `BHLS-PGCQAS-001` (§9, §14–§15), `BHLS-MER-001` (§5 Phase 1), `Master Prompt` (§7, §14, §17)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. SOURCE CONTROL & DEPLOYMENT ARCHITECTURE

### 1.1 Private GitHub & `clasp` Repository Topology (`ADR-004`)
```text
balsons-enterprise-os/                 (BALSONS-Owned Private GitHub Repository)
├── core/                              (BALSONS_CORE shared services — pure testable modules + GAS adapters)
├── ui_shared/                         (BHLS-VDBSS-001 shared CSS tokens, header/nav/dialog partials)
├── portals/
│   ├── 00_master_control/             (.clasp.json [dev/qa/prod ignored or env-templated], GS + HTML files)
│   ├── 01_gate_entry/
│   ├── ...
│   └── 09_document_hub/
├── config/
│   └── env.template.json              (Schema of ScriptProperties keys; ZERO actual prod Sheet IDs/secrets)
├── tests/
│   ├── unit/                          (Pure JS business-logic, ID, validation & RBAC tests)
│   ├── ui_harness/                    (Isolated HTML sidebar/dialog Playwright & accessibility tests)
│   └── integration_gas/               (Sandbox Apps Script test runner scripts)
└── docs/                              (Architecture, DB Dictionary, Manuals, Runbooks)
```

### 1.2 Three Isolated Environments (`Doc04` §14.3)

| Environment | Purpose | Spreadsheet & Drive Boundary | Source Control Branch | Data Policy |
|---|---|---|---|---|
| **1. Development** | Active coding, local unit tests, `clasp push` sandbox tests | Dedicated Dev Google Sheets copies + `BALSONS_DEV/` Drive | Feature branches → `dev` | Synthetic dummy records only (`no prod data`). |
| **2. Testing / QA** | Integration, security, concurrency, load & UAT execution | Dedicated QA Google Sheets copies + `BALSONS_QA/` Drive | `qa` release candidate branch | Controlled synthetic UAT dataset; matches prod schema. |
| **3. Production** | Live JTRWF / BALSONS enterprise operations | Official BALSONS Prod Workbooks (`00`–`09`) + `BALSONS/` Drive | `main` branch + immutable SemVer git tags (`vX.Y.Z`) | Live business data; immutable to dev tests (`Doc04` §14.1). |

### 1.3 Environment Configuration & Secret Isolation
- Workbook IDs (`MASTER_CONTROL_ID`, `HR_ID`, etc.), Drive folder IDs, and environment flags (`ENV_NAME = DEV | QA | PROD`) live exclusively in each bound Apps Script project's **`PropertiesService.getScriptProperties()`**, injected during controlled deployment setup—never committed in Git source (`Doc02` line 398).
- Passwords, private keys, or authentication tokens are **never** stored in spreadsheet cells or Git commits.

### 1.4 Seven-Stage Controlled Release & Rollback Pipeline (`Doc02` §11, `Doc05` §9 & §14)
1. **Local Development & Static Checks** → No duplicate functions, dead buttons, hardcoded secrets, or unhandled exceptions (`Master Prompt` §17).
2. **Offline Unit & HTML UI Tests** → Pass 100% before pushing to QA.
3. **QA Sandbox Push (`clasp push` to QA)** → Verify environment IDs and schema version compatibility (`SCHEMA_REGISTER`).
4. **Integration, Security & Regression Tests** → Run negative RBAC tests, non-atomic failure tests, and regression suite.
5. **UAT Sign-Off (`G4`/`G7`) & Release Record** → Tag exact Git commit (`vX.Y.Z`) and log all 9 release metadata fields (version, commit, changed modules, DB compatibility, test status, known limitations, approver, deployment date, rollback version).
6. **Production Deployment (`G8` Written Approval Required)** → Deploy exact reviewed tag from `main` using BALSONS owner credentials; verify `clasp version` / deployment ID.
7. **Post-Deployment Smoke Check & Monitoring** → Verify `HealthCheck` endpoint, triggers, and `AUDIT_LOG`. On critical failure: redeploy prior known-good Git tag + restore pre-release workbook snapshot if schema/data changed.

---

## 2. BACKUP & DISASTER RECOVERY ARCHITECTURE

### 2.1 Backup Scope & Storage (`Doc04` §18, `Doc05` §15)
1. **Google Sheets Workbooks (`00`–`09`):** Scheduled automated snapshot export (Google Sheet backup copy + optional `.xlsx` archival snapshot) stored in restricted `BALSONS/99_BACKUP_ARCHIVE/WORKBOOKS/<YYYY-MM-DD>/` owned by BALSONS admin account.
2. **Google Drive Operational Files (`01`–`09`):** Periodic manifest checksum inventory (`FILE_ID`, name, modified timestamp, folder path) + BALSONS-controlled external/secondary archive sync per approved retention policy (`OMD-013`).
3. **Apps Script & Configuration:** Private GitHub repository (mirrored backup bundle at `G9`) + exported `ScriptProperties` schema manifest (stored securely by BALSONS Super Admin).
4. **Immutable Audit Trail Protection:** Historical records are never deleted to correct errors (`Doc06` line 902); corrections use append-only compensating events.

### 2.2 Proposed RPO / RTO Matrix (For Confirmation under `OMD-018`)

| Criticality Tier | Covered Workbooks | Proposed Backup Cadence | Proposed RPO | Proposed RTO | Verification Method |
|---|---|---|---|---|---|
| **Tier 1 (High-Frequency Operational & Governance)** | `00_MASTER_CONTROL`, `01_GATE_ENTRY`, `04_STORE` | Twice daily (mid-shift + post-day close) | ≤ 12 hours | ≤ 2 hours | Automated backup-success log + monthly isolated restore drill |
| **Tier 2 (Core Business & Restricted Records)** | `02_HR`, `03_PAYROLL`, `05_PURCHASE`, `06_OPERATIONS`, `07_SAFETY`, `08_REPORTS_MIS`, `09_DOCUMENT_HUB` | Daily (end-of-day off-peak trigger) | ≤ 24 hours | ≤ 4 hours | Automated backup-success log + quarterly isolated restore drill |

### 2.3 Mandatory Isolated Restoration & Reconciliation Protocol (`Doc02` §12, `Doc05` §15)
*A backup is treated as **UNVERIFIED** until restoration succeeds in an isolated sandbox copy:*
1. Restore latest snapshot into an isolated QA copy (never overwrite live production blindly).
2. Verify sheet count, header integrity, `SCHEMA_VERSION`, `ID_CONFIG.NEXT_SEQUENCE` continuity (preventing duplicate ID collision with post-backup writes!), and record counts.
3. Reconcile cross-portal foreign keys (`EMPLOYEE_ID`, `PO_ID`, `WORK_ORDER_ID`) via `DATA_QUALITY_LOG` before promoting restored copy or re-enabling write access.

---

## 3. PLATFORM FEASIBILITY, QUOTA & CONCURRENCY SIZING MODEL

### 3.1 Google Apps Script & Google Sheets Engineering Bounds
*Exact current official Google quotas must be re-verified before Phase 2/3 production sizing (`Doc02` line 205).* Architectural constraints governing design:

| Platform Constraint | Architectural Implication | Engineered Mitigation |
|---|---|---|
| **Apps Script Execution Timeout** | Single server RPC / trigger execution has a strict runtime ceiling (minutes, not long-running jobs). | Use batch `getRange().getValues()` / `setValues()` only; never loop `getRange()` cell-by-cell; keep heavy MIS refresh chunked by portal. |
| **Trigger Total Daily Runtime & Count** | Limited number of installable triggers per user/script and daily trigger CPU budget. | Consolidate portal scheduled tasks onto clean hourly/daily off-peak batch triggers; prefer on-demand reads for live gate/safety checks. |
| **`LockService` Contention** | `getScriptLock()` serialises concurrent writers in `01_GATE_ENTRY` shift changes or `04_STORE` peak issues. | Hold lock **only** during ID sequence reservation + final read-validate-write block (target lock hold < 1.5s); perform heavy UI prep outside lock. |
| **Sheets Cell Capacity & Scan Latency** | Opening large sheets across workbooks (`openById`) slows down beyond ~25,000–50,000 rows per active transactional tab. | Bound reads (`getLastRow()`), maintain summary/active tabs vs annual archive rollover into `99_BACKUP_ARCHIVE/` (`OMD-013`), and load-test synthetically in Phase 6 (`Doc04` §16). |
| **Consumer vs Workspace Quotas** | Free personal Google accounts carry tighter daily Mail/Trigger/URLFetch quotas than paid Google Workspace accounts. | Minimise optional email notifications; log failures in-sheet (`AUDIT_LOG` / `DATA_QUALITY_LOG`); verify account quotas during Phase 1/3 sizing (`OMD-019`). |

### 3.2 Escalation Threshold (`Doc02` §13, `Master Prompt` §7)
If Phase 1/6 workload sizing or synthetic load testing proves that actual JTRWF transaction concurrency or active row counts exceed safe Google Sheets / Apps Script tolerances (e.g., sustained lock timeouts >5% or RPC latency >8s under peak load), **halt and escalate a formal database/platform architecture revision proposal to BALSONS Management** rather than building fragile multi-sheet sharding hacks.

### 3.3 Automated Testing Feasibility (`OMD-023`)
- **Pure Logic Unit Tests (Node / local test runner):** Test `BusinessRuleService`, `ValidationService`, `IDService` formatting, state transitions, and RBAC permission logic deterministically offline.
- **UI Component & Responsive Tests (Playwright / Browser DOM):** Test decoupled HTML/CSS/JS sidebar & dialog templates with mocked `google.script.run` bridges across Desktop (`1366x768`), Tablet (`768x1024`), and Android Mobile (`360x800`) viewports, verifying `BHLS-VDBSS-001` contrast, zero hover-only controls, and form validation.
- **Live Apps Script + Sheets Integration & UAT:** Executed inside dedicated QA Google Sheets sandbox workbooks with real test accounts (`ID-TEST-*`, concurrency double-submit checks, Drive ACL negative checks).

---

## 4. PHASE 1 TECHNICAL RISK REGISTER

*Deepened engineering risks for Gate `G1` review (`Doc07` §5 Phase 1 Deliverable #8).*

| Tech Risk ID | Component / Domain | Technical Failure Mode | Impact | Likelihood | Mitigation & Early Verification Gate |
|---|---|---|---|---|---|
| **TRSK-001** | `IdentityService` (`00_MASTER_CONTROL`) | `Session.getActiveUser().getEmail()` returns blank on consumer Google accounts inside bound sidebars or viewer contexts. | Critical (fail-closed blocks all users) | High | Execute `ID-TEST-01`–`04` on actual BALSONS target accounts prior to Phase 3 (`OMD-014`). |
| **TRSK-002** | Sheets Sharing vs App RBAC | Users with Editor rights on a workbook inspect hidden tabs or alter raw cells directly, bypassing Apps Script validation. | Critical (data corruption / leak) | High | Enforce workbook-level separation (`02_HR`, `03_PAYROLL` isolated), Google Sheets Protected Ranges on master/audit/calculated tabs, and Drive folder ACLs (`Doc04` §9.5). |
| **TRSK-003** | Mobile / Android UX (`01_GATE_ENTRY`) | Native Android Google Sheets app cannot render Apps Script HTML Service sidebars/dialogs reliably. | High (gate operators blocked on Android) | High | Test Android Sheets app vs Chrome browser Sheets/bound flow in Phase 1/3; design Gate Entry mobile workflow around verified surface (`OMD-021`). |
| **TRSK-004** | Apps Script Library Cold-Start Latency | Cross-project Apps Script Library (`BALSONS_CORE`) increases sidebar RPC open/save latency beyond user comfort. | Medium | Medium | Benchmark shared library vs Git-compiled bundle (`OMD-015` Option B) during Phase 3 Shared Foundation. |
| **TRSK-005** | `LockService` Timeout at Shift Peak | Simultaneous gate punches or store issues exceed 15s lock wait and fail writes. | High | Medium | Minimise lock scope (`<1.5s`), pre-fetch lookups before locking, batch writes, and run synthetic concurrency tests in Phase 6. |
| **TRSK-006** | Non-Atomic Cross-Workbook Drift | `05_PURCHASE` updates `PO_APPROVED` while `04_STORE` sync fails midway, leaving store unaware of approved PO. | High | Medium | Mandatory idempotency keys + `SYNC_REGISTER` `FAILED_RETRYABLE` queue + scheduled retry + `DATA_QUALITY_LOG` alerts (`IntegrationService`). |
| **TRSK-007** | Cross-Workbook `openById()` Quota / Latency | Frequent `SpreadsheetApp.openById()` calls across 10 workbooks slow down Gate & MIS operations. | High | Medium | Short-TTL `CacheService` for non-security lookups (`LOOKUP_MASTER`), batch reads, and scheduled snapshot materialisation into `08_REPORTS_MIS`. |
| **TRSK-008** | Stale Cache Causing Revocation Delay | Caching `USERS`/`PERMISSIONS` too long allows a deactivated user to keep submitting records after revocation. | Critical | Low–Med | Bypass read cache completely on every write/approve/export/admin check; cap read cache TTL ≤60s. |
| **TRSK-009** | `IDService` Sequence Collision After Restore | Restoring an older backup resets `ID_CONFIG.NEXT_SEQUENCE` behind IDs already emitted after the backup. | Critical | Low–Med | Mandatory post-restore step scans target transactional sheet max sequence (`BHLS-YY-NNNNN`) and advances `NEXT_SEQUENCE = max + 1`. |
| **TRSK-010** | Unbounded Sheet Growth | Active tables grow past tens of thousands of rows, causing full-range scans to time out. | High | Medium | Design FY archival procedures (`OMD-013`) + row-count health warning in `00_MASTER_CONTROL` / `08_REPORTS_MIS`. |
| **TRSK-011** | Broken Drive References | User deletes/moves a file directly in Google Drive, leaving orphan `DRIVE_FILE_ID` in `09_DOCUMENT_HUB` or `07_SAFETY`. | Medium | Medium | Nightly/on-demand `FileService` broken-reference verification logging errors in `DOCUMENT_AUDIT` / `DATA_QUALITY_LOG`. |
| **TRSK-012** | Hardcoded Production IDs in Git | Developer accidentally commits production Spreadsheet IDs or config values into `dev` branch. | High | Low–Med | Store all IDs exclusively in `ScriptProperties`; run static pre-release check scanning commits against `prod` ID patterns. |
