# BALSONS ENTERPRISE OPERATING SYSTEM
# ASSUMPTIONS, RISK, DOCUMENT & PROJECT STATUS REGISTERS

**Phase:** Phase 0 — Project Initiation, Document Audit & Architecture Reconciliation  
**Target Gate:** G0 — Project Baseline & Architecture Approval  
**Status:** APPROVED (`G0` & `G1` Tracked as Approved on 2026-12-14)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. PROJECT ASSUMPTIONS REGISTER

*Baseline unverified assumptions requiring validation in Phases 1–3 (`Doc07` §5 & §8, `Doc05` §16).*

| Assumption ID | Category | Assumption Statement | Source Basis | Risk if False | Validation Plan & Target Gate | Status |
|---|---|---|---|---|---|---|
| **ASM-001** | Account & Identity | BALSONS operates or will provision BALSONS-owned Google Account(s) (possibly personal `@gmail.com` accounts without paid Google Workspace) capable of executing bound Apps Script functions with identifiable user emails or verified login context. | `Doc01` §2(9), `Doc02` §6.1, `Doc04` §9.4 | Server-side identity checks fail closed (`Session.getActiveUser()` returns blank), blocking protected operations. | Empirical identity test with real BALSONS test accounts (`OMD-014`) before `G1`/`G3`. | UNVERIFIED — NEEDS TEST |
| **ASM-002** | Platform Scale | Operational transaction rates and concurrent users across the 9 portals at JTRWF, Khordha fit within Google Sheets cell limits and Google Apps Script execution/lock/trigger quotas when using batching and `LockService`. | `Doc02` §13, `Doc04` §16, `Master Prompt` §7 | Timeout errors, lock contention, or sluggish UI during shift gate peaks or payroll runs. | Measure expected daily/peak volumes (`OMD-019`) & run synthetic dataset load tests in Phase 1/6. | UNVERIFIED — NEEDS SIZING |
| **ASM-003** | Infrastructure | BALSONS can provision and own a private GitHub repository and run `clasp` CLI deployments (or authorise release workflow) without external vendor dependency. | `Doc02` §3 & §10, `Doc04` §14.2 & §21 | Code history and multi-environment deployment rollback cannot follow SCM standards. | Confirm GitHub org/repo & BALSONS account setup (`OMD-020`) prior to `G3`. | UNVERIFIED — NEEDS CONFIRMATION |
| **ASM-004** | Greenfield Scope | All 10 production workbooks and Drive folders will be created fresh as greenfield BALSONS assets; no unapproved legacy live spreadsheets will be silently modified or overwritten. | `Doc04` §14.1, `Doc06` §27, `Master Prompt` §4.1–4.2 | Accidental corruption of active business data or hidden dependency on old deployments. | Maintain strict sandbox isolation; keep existing live files immutable unless explicitly authorised. | ACTIVE BASELINE |
| **ASM-005** | Security Controls | Google Drive folder permissions for `BALSONS/00`–`09` + `99_BACKUP_ARCHIVE/` will be administered manually with least privilege while automated Drive ACL scripts remain OFF. | `Doc01` §4.2, `Doc02` §7.3–7.4, `Doc05` §13 | Users with broad Drive share links could read/edit restricted HR or Payroll sheets directly. | Verify Drive folder sharing boundaries explicitly during `G3`, `G4`, and `G6`. | ACTIVE BASELINE |
| **ASM-006** | Device Usage | Operators on Windows desktops, tablets, and Android mobile devices will access portals via standard Google Sheets / supported mobile web or Sheets app workflows compatible with HTML Service dialogs/sidebars (or approved responsive sheets/forms). | `Doc01` §2(8), `Doc02` §14, `Doc03` §11 | Apps Script HTML Service sidebars/dialogs have limited native support inside the Android Google Sheets mobile app versus desktop/mobile browsers. | Explicitly test Android mobile Google Sheets app vs mobile browser UX in Phase 1 (`G1`) before locking Gate Entry mobile UI! | CRITICAL TO TEST IN PHASE 1 |
| **ASM-007** | Business Rules | BALSONS will supply missing statutory payroll formulas, Store category codes, Operations areas/equipment lists, and role/approval thresholds before each respective portal reaches `Step B` / Phase 2 freeze. | `Doc04` §5.4–5.8, `Doc06` §24 | Portals block at `CLARIFICATION REQUIRED` or fail UAT due to assumed rules. | Track under `OMD-001`–`OMD-011`; enforce `Doc05` Stop-Work rule if missing. | AWAITING INPUT |
| **ASM-008** | Brand Assets | BALSONS will provide approved logo master artwork, industrial photos, font confirmations, and official legal naming prior to Phase 3/4 UI sign-off. | `Doc03` §17 | Final production UI releases remain blocked on design sign-off. | Track under `OMD-025`. | AWAITING INPUT |

---

## 2. INITIAL PROJECT RISK REGISTER

*Consolidated technical, security, data, operational, and governance risks (`Doc04` §24, `Doc05` §16, `Doc07` §5 & §12, `Master Prompt` §20).*

| Risk ID | Risk Category | Risk Description | Likelihood | Impact | Overall Severity | Mitigation / Control Strategy | Owner |
|---|---|---|---|---|---|---|---|
| **RSK-001** | Security / Identity | `Session.getActiveUser()` returns empty on personal Google Accounts in container-bound or web-app Apps Script execution, causing fail-closed denials or broken audit attribution. | High | Critical | **Critical** | Test identity APIs empirically on actual BALSONS account types in Phase 1 (`OMD-014`); do not assume Workspace email behavior; never bypass fail-closed rules. | Security / Tech Lead |
| **RSK-002** | Security / Data Exposure | Users granted Google Sheets Editor access on a workbook can bypass sidebar UI/hidden sheets and directly read or alter Restricted tabs (e.g., `SALARY_MASTER`, `EMPLOYEE_MASTER`, `AUDIT_LOG`). | High | Critical | **Critical** | Separate Restricted data into `02_HR` and `03_PAYROLL` workbooks with strict Drive ACLs; apply protected ranges; restrict direct sheet editors; treat Sheets visibility as UI-only (`Doc02` §4.4, `Doc04` §9.5). | Security Lead |
| **RSK-003** | Mobile Platform Limitation | Google Sheets Android mobile app historically restricts custom Apps Script menus, sidebars, and HTML Service dialogs compared to desktop browsers. | High | High | **High** | Verify Android mobile Google Sheets app vs Chrome browser execution behavior in Phase 1 (`ASM-006`) and design mobile-friendly workflows (`01_GATE_ENTRY` especially) around verified capabilities. | Tech / UI Lead |
| **RSK-004** | Concurrency & Non-Atomic Writes | Multi-user gate entry or store issues cause `LockService` timeouts, duplicate IDs, or partial cross-workbook state when syncing (`Purchase -> Store`, `HR -> Gate`). | Medium | High | **High** | Use short-held `LockService` critical sections, batch writes, idempotency keys, correlation IDs, post-write checks, and status-based retry/reconciliation queues (`Doc06` §19). | Development / DB Lead |
| **RSK-005** | Performance & Quota Ceilings | Unbounded sheet growth, full-sheet reads, or excessive cross-workbook `SpreadsheetApp.openById()` calls hit Apps Script 6-minute timeouts or daily quota limits. | Medium | High | **High** | Enforce bounded/indexed range reads, cache safe config lookups, design FY archival to `99_BACKUP_ARCHIVE/` (`OMD-013`), and load-test with synthetic datasets (`Doc04` §16). | Tech / DB Lead |
| **RSK-006** | Missing Governance Artifacts | Absence of `Document 07 (User Roles, Access Control & Approval Matrix)` and 92 undefined `Doc06` sheet schemas delays Phase 2/3 or causes rework. | High | High | **High** | Escalated immediately in Phase 0 (`GAP-001`, `GAP-002`, `OMD-001`, `OMD-012`); block coding until Phase 2/3 approvals pass. | Project Owner / BALSONS |
| **RSK-007** | Legal / Statutory Payroll Error | Implementing unapproved statutory deductions (PF/ESIC/TDS), daily-wage overtime, or rounding rules causes payroll non-compliance or wage disputes. | Medium | Critical | **Critical** | Freeze Payroll development until BALSONS management and finance/legal sign off exact formulas (`OMD-006`); test against verified calculation sheets. | BALSONS / Payroll Owner |
| **RSK-008** | Safety Clearance False Positives | Stale or failed sync from `02_HR` / `07_SAFETY` allows unverified contractor or expired safety clearance past `01_GATE_ENTRY`. | Low–Med | Critical | **Critical** | Hardcode fail-closed logic (`Doc04` §10.4): missing, stale, or failed sync blocks clearance; checkbox alone never grants approval (`Doc06` line 322). | Safety / Security Lead |
| **RSK-009** | Sequence Dependency Friction | Building `01_GATE_ENTRY` before `02_HR` (`Doc07` sequence) creates temporary stubbing for worker lookups until HR and Phase 5 Integration complete. | Medium | Medium | **Medium** | Highlighted in `OMD-024`: either approve `02_HR` ahead of `01_GATE_ENTRY` or use explicit contract-verified lookup stubs. | Technical Lead |
| **RSK-010** | Drive ACL Misconfiguration | Prematurely enabling automated Drive permission scripts corrupts sharing or leaks confidential folders. | Low | Critical | **Critical** | Hard policy lock: Auto Drive permissions stay **OFF** (`PREVIEW ONLY`) until all 9 verification prerequisites (`Doc02` §7.4) pass and management signs off. | Security Lead |
| **RSK-011** | Backup & Recovery Gaps | Assuming Google Drive version history equals enterprise backup without verified restores risks permanent operational loss on accidental mass edits. | Medium | High | **High** | Implement scheduled isolated workbook snapshots (`OMD-018`) and execute mandatory isolated restore tests before `G7`/`G8` (`Doc05` §15). | Release / DB Lead |
| **RSK-012** | Automated UI Test Feasibility | Trying to run Playwright against Google's authenticated Sheets web container fails due to Google login/2FA/anti-bot controls. | High | Medium | **Medium** | Test decoupled HTML Service templates/JS modules via Playwright & unit harnesses; run structured human-executed live Sheets UAT (`OMD-023`). | QA Lead |

---

## 3. DOCUMENT REGISTER (`Doc07` §8)

| Doc ID | Title | File Link | Version | Authority Tier | Current Status |
|---|---|---|---|---|---|
| `BAL-INST-OPT-A` | Latest Explicit Management Instructions (Option A 10 Workbooks, Sheets UI, `BHLS` ID prefix) | Embedded in [Master Prompt](../Master%20Project%20Execution%20Prompt.md#L105-L135), [Doc04](../Doc04%20BAL-MPB-001%20Master%20Project%20Blueprint%20v2.0.md#L56-L74), [Doc06](../Doc06%20BHLS-MDAD-001%20Database%20Architecture%20and%20Data%20Dictionary%20v1.0.md#L169) | Current | Tier 1 (Highest) | Active Written Direction |
| `BHLS-FRD-001` | Functional Requirements Document | [Doc01 BHLS-FRD-001 Functional Requirements v1.0.md](../Doc01%20BHLS-FRD-001%20Functional%20Requirements%20v1.0.md) | 1.0 | Tier 3 | Reference Draft (Reviewed in Phase 0) |
| `BHLS-PSRS-001` | Platform & System Requirements Specification | [Doc02 BHLS-PSRS-001 Platform and System Requirements v1.0.md](../Doc02%20BHLS-PSRS-001%20Platform%20and%20System%20Requirements%20v1.0.md) | 1.0 | Tier 4 | Reference Draft (Reviewed in Phase 0) |
| `BHLS-VDBSS-001` | Visual Design & Brand Standards | [Doc03 BHLS-VDBSS-001 Visual Design and Brand Standards v1.0.md](../Doc03%20BHLS-VDBSS-001%20Visual%20Design%20and%20Brand%20Standards%20v1.0.md) | 1.0 | Tier 5 | Reference Draft (Reviewed in Phase 0) |
| `BAL-MPB-001` | Master Project Blueprint | [Doc04 BAL-MPB-001 Master Project Blueprint v2.0.md](../Doc04%20BAL-MPB-001%20Master%20Project%20Blueprint%20v2.0.md) | 2.0 | Tier 6 (Supersedes v1.0/v1.1) | Proposed — Pending Approval |
| `BHLS-PGCQAS-001` | Project Governance, Change Control & QA Standard | [Doc05 BHLS-PGCQAS-001 Governance and QA Standard v1.0.md](../Doc05%20BHLS-PGCQAS-001%20Governance%20and%20QA%20Standard%20v1.0.md) | 1.0 | Tier 7 | Proposed Governance Baseline |
| `BHLS-MDAD-001` | Master Database Architecture & Data Dictionary | [Doc06 BHLS-MDAD-001 Database Architecture and Data Dictionary v1.0.md](../Doc06%20BHLS-MDAD-001%20Database%20Architecture%20and%20Data%20Dictionary%20v1.0.md) | 1.0 | Tier 8 | Proposed — Pending Approval |
| `BHLS-MER-001` | Master Execution Roadmap | [Doc07 BHLS-MER-001 Master Execution Roadmap v1.0.md](../Doc07%20BHLS-MER-001%20Master%20Execution%20Roadmap%20v1.0.md) | 1.0 | Tier 9 | Proposed — Approval Required |
| `MPEP` | Master Project Execution Prompt | [Master Project Execution Prompt.md](../Master%20Project%20Execution%20Prompt.md) | Current | Execution Directive | Active Execution Directive |
| `MISSING-DOC-07` | User Roles, Access Control & Approval Matrix | *Not present in folder* | Missing | Pending | Flagged (`GAP-001`, `CON-005`, `OMD-001`) |

---

## 4. INITIALIZED PROJECT REGISTERS & PERSISTENT PROJECT STATUS REGISTER

*Maintained per `Doc05` §16–17, `Doc07` §8, and `Master Prompt` §18 (line 959) so work can resume cleanly across sessions.*

### 4.1 Project Register Inventory (Complete Union of `Doc07` §8 [16 Registers] & `Doc05` §16 [14 Registers])

| # | Register Name | Governing Reference | Current Phase 0 Location / Status | Status (`Doc05` §17) |
|---|---|---|---|---|
| 1 | Document Register | `Doc07` §8 | Section 3 above | APPROVED (`G0`) |
| 2 | Master Requirements Register | `Doc05` §16 | [03_Requirements_Register_and_Gap_Register.md](./03_Requirements_Register_and_Gap_Register.md) | APPROVED (`G0` Baseline) |
| 3 | Requirements Traceability Matrix (RTM) | `Doc05` §16, `Doc07` §8 | [03_Requirements_Register_and_Gap_Register.md](./03_Requirements_Register_and_Gap_Register.md) | APPROVED (`G0` Baseline) |
| 4 | Architecture Decision Register (ADR) | `Doc05` §16, `Doc07` §8 | [02_Conflict_and_Architecture_Decision_Register.md](./02_Conflict_and_Architecture_Decision_Register.md) | APPROVED (`G0` & `G1`) |
| 5 | Conflict Register | `Doc05` §16 | [02_Conflict_and_Architecture_Decision_Register.md](./02_Conflict_and_Architecture_Decision_Register.md) | APPROVED (`G0`) |
| 6 | Assumptions Register | `Doc05` §16, `Doc07` §8 | Section 1 above | APPROVED (`G0`; `ASM-001`–`008` Active) |
| 7 | Open Decisions Register | `Doc07` §8 | [04_Open_Management_Decisions_Register.md](./04_Open_Management_Decisions_Register.md) | OPEN (`OMD-001`–`026` Pending Confirmation) |
| 8 | Risk Register | `Doc05` §16, `Doc07` §8 | Section 2 above + `Phase_1/04` (`TRSK-001`–`012`) | APPROVED (`G0` & `G1` Monitored) |
| 9 | Requirements Gap Register | `Doc07` §5 & §12 | [03_Requirements_Register_and_Gap_Register.md](./03_Requirements_Register_and_Gap_Register.md) | APPROVED (`G0` Open Gaps Tracked) |
| 10 | Change Request Register | `Doc05` §16, `Doc07` §8 | Initialized (0 post-G0/G1 CRs raised) | NOT STARTED |
| 11 | Database Schema Register | `Doc07` §8 | Full 116-sheet Data Dictionary & PK/FK/Validation/Security Matrices approved at `G2` in `Phase_2/` | APPROVED (`G2`) |
| 12 | User and Role Register | `Doc07` §8 | Enterprise User, 11-Group, 18-Role & 14-Rule Approval Matrix approved at `G3` in [01_Enterprise_User_Role_and_Approval_Matrix.md](../Phase_3/01_Enterprise_User_Role_and_Approval_Matrix.md) | APPROVED (`G3`) |
| 13 | Integration Register | `Doc07` §8 | `INT-001`–`INT-013` implemented & verified across all `10` portals in [Phase_5/](../Phase_5/00_Phase5_Completion_and_G5_Report.md) | **IMPLEMENTED & VERIFIED (`P5-INT-01`..`06`, Ready for `G5`)** |
| 14 | Development Progress Register | `Doc05` §16 | Persistent Phase-Gate tracker in Section 4.2 below + `Phase_4/00`–`09`, `Phase_5/`, `Phase_6/` | **`APPROVED (G0–G4)` / Ready for `G5` & `G6` Sign-Off** |
| 15 | Test Execution Register | `Doc05` §16, `Doc07` §8 | `14` automated suites (`21` Core + `81` Portal + `6` Phase 5 Int + `7` Phase 6 QA = `115` checks + `10` GAS Bundles) in [Phase_6/04](../Phase_6/04_Test_Execution_Evidence_and_Defect_Register.md) | **VERIFIED (`115/115 PASS`, `0` Failures)** |
| 16 | Defect Register | `Doc05` §16, `Doc07` §8 | `MC-DEF-001`, `GE-DEF-001..002`, `HR-DEF-001`, `GEN-DEF-001`, `ST-DEF-001..003`, `OP-DEF-001`, `P5-DEF-001..002` closed (`0` open) | **CLOSED (`0 Open Defects`)** |
| 17 | Release Register | `Doc05` §16, `Doc07` §8 | All `10` Portal Releases (`G4` Approved) + Cross-Portal Sync & QA Baseline (`115/115` regression) | **VERIFIED (`QA Pushed & Ready for G5/G6`)** |
| 18 | Deployment Register | `Doc07` §8 | All `10` Google Sheets + bound Apps Script projects (`00`–`09` QA) pushed via `clasp` + live `setupQaEnvironmentAndSeed()` completed | **DEPLOYED TO QA SHEETS (`10/10`)** |
| 19 | Approval Register | `Doc05` §16 | `G0`–`G4` (All `10` portals `00`–`09`), `OMD-006` Opt B, & `OMD-007` Opt A approved (`2026-12-14/15`); `G5` & `G6` pending | **`APPROVED (G0–G4)` / `AWAITING APPROVAL (G5–G6)`** |
| 20 | Evidence Register | `Doc07` §8 | `115` automated tests + `10` GAS V8 bundles + `116/116` schema parity audit + `2,000`-row scale benchmark + 10-workbook restore test | **VERIFIED (`115/115 Checks`)** |
| 21 | Known Limitations Register | `Doc05` §16 | Platform/account/mobile limits logged in `Phase_0/01` §5, `Phase_1/04` §3, `RSK-001`–`012`, `TRSK-001`–`012`, `Phase_6/03` & `Phase_6/05` | **APPROVED (`G0` & `G1`)** |
| 22 | Final Handover Register | `Doc05` §16, `Doc07` §8 | Deliverables `D01`–`D16` due Phase 9 (`G9`) | **NOT STARTED** |

### 4.2 Persistent Phase-Gate Status Tracker

| Phase | Gate | Description | Status (`Doc05` §17) | Notes |
|---|---|---|---|---|
| **Phase 0** | `G0` | Project Initiation, Document Audit & Architecture Reconciliation | **APPROVED** | Gate `G0` baseline approved by BALSONS Management on 2026-12-14 (`OMD-001`–`OMD-026` tracked into Phases 1–3). |
| **Phase 1** | `G1` | Enterprise Architecture & Technical Design | **APPROVED** | Gate `G1` architecture approved by BALSONS Management on 2026-12-14; jointly verified in [06_Phase0_and_Phase1_Independent_Verification_Report.md](../Phase_1/06_Phase0_and_Phase1_Independent_Verification_Report.md). |
| **Phase 2** | `G2` | Master Database Design & 110-Sheet Data Dictionary | **APPROVED** | Gate `G2` database blueprint approved on 2026-12-14 (`DB-001`–`012` business inputs carried into Phase 3/4). |
| **Phase 3** | `G3` | Enterprise Governance, RBAC Matrix & Shared Foundation | **APPROVED** | Gate `G3` approved on 2026-12-14 (specs, 14 `.gs` core modules, 4 UI files, 21 offline tests verified). |
| **Phase 4** | `G4` | Portal-by-Portal Development (`00` Master Control, `01`–`09`) | **APPROVED (`00`–`09` LOCKED)** | **All `10` Portals (`00_MASTER_CONTROL`–`09_DOCUMENT_HUB`) Approved at Gate `G4` (`2026-12-14`/`2026-12-15`)**; live QA Google Sheets `setupPortalWorkbook()` + `setupQaEnvironmentAndSeed()` completed. |
| **Phase 5** | `G5` | Enterprise Cross-Portal Integration | **VERIFIED — AWAITING `G5` SIGN-OFF** | Complete `INT-001`–`INT-013` live connectors, `IntegrationService` fail-closed sync, `reconcileCrossPortalState`, failure retry/dead-letter, `Phase_5/` docs (`00`–`04`), and `P5-INT-01`..`06` (`6/6 PASS`) verified (`0` open defects). |
| **Phase 6** | `G6` | Enterprise-Wide QA & Security Testing | **VERIFIED — AWAITING `G6` SIGN-OFF** | Complete E2E, security, `2,000`-row synthetic benchmark, lock contention, 10-workbook backup/isolated restore/ID recovery, UI/XSS checks, `Phase_6/` docs (`00`–`05`), and `115/115` regression suite passing (`0` failures). |
| **Phase 7** | `G7` | User Acceptance Testing (UAT) & Operational Readiness | **NOT STARTED** | Ready to begin once **`G5`/`G6`** confirmed (live Google Sheets UAT, browser compatibility, SOP guides & legal prod config sign-off). |
| **Phase 8** | `G8` | Controlled Production Deployment | **NOT STARTED** | Blocked on `G7` & final `OMD-006/008/010` production values. |
| **Phase 9** | `G9` | Final Handover & Project Closure | **NOT STARTED** | Blocked on `G8` approval. |
