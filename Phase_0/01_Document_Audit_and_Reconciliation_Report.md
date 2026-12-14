# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 0 — DOCUMENT AUDIT & ARCHITECTURE RECONCILIATION REPORT

**Phase:** Phase 0 — Project Initiation, Document Audit & Architecture Reconciliation  
**Target Gate:** G0 — Project Baseline & Architecture Approval  
**Status:** APPROVED (Gate `G0` Approved by BALSONS Management on 2026-12-14 — Baseline Document Audit & Reconciliation)  
**Organisation:** BALSONS HEAVY LIFT & SHIFT  
**Operational Context:** JTRWF — Jupiter Tatravagonka Rail Wheel Factory, Khordha, Odisha (Record ID Prefix Mandate: `BHLS`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only (no external references)  
**Date:** 2026-12-14  

---

## 1. DOCUMENT AUDIT & SOURCE INVENTORY

All eight files present in `d:\BALSONS NEW SYSTEM 2027` were audited line by line. Source documents remain unmodified (verified by SHA-256 baseline hashes).

| # | Document File | Doc ID | Version | Document Status Stated Inside File | Lines | Bytes | SHA-256 (Baseline Immutable Hash) |
|---|---|---|---|---|---:|---:|---|
| 1 | [Doc01 BHLS-FRD-001 Functional Requirements v1.0.md](../Doc01%20BHLS-FRD-001%20Functional%20Requirements%20v1.0.md) | `BHLS-FRD-001` | 1.0 (13 Dec 2026) | Chat-presented reference draft | 429 | 13,778 | `C39F87055327AA9941807FD8B49772316C2A2FFC4D28C57F30D6A0EF7905FBEE` |
| 2 | [Doc02 BHLS-PSRS-001 Platform and System Requirements v1.0.md](../Doc02%20BHLS-PSRS-001%20Platform%20and%20System%20Requirements%20v1.0.md) | `BHLS-PSRS-001` | 1.0 (13 Dec 2026) | Internal Reference Document (`DOCUMENT 02 OF 03`, chat draft) | 541 | 17,788 | `50B33618CC624E52DC377514BC8232DBDDE148E72CF0D0D25D6D78D365DCE855` |
| 3 | [Doc03 BHLS-VDBSS-001 Visual Design and Brand Standards v1.0.md](../Doc03%20BHLS-VDBSS-001%20Visual%20Design%20and%20Brand%20Standards%20v1.0.md) | `BHLS-VDBSS-001` | 1.0 (13 Dec 2026) | Internal Reference Document (`DOCUMENT 03 OF 03`, chat draft) | 498 | 13,277 | `86F2B2658429866AA971BC6B85E2B9208DA17F5E4FC46FB53F4969D4D725823A` |
| 4 | [Doc04 BAL-MPB-001 Master Project Blueprint v2.0.md](../Doc04%20BAL-MPB-001%20Master%20Project%20Blueprint%20v2.0.md) | `BAL-MPB-001` | 2.0 (13 Dec 2026) | Proposed — Pending Management Approval | 1,373 | 37,447 | `0871D4A337063658267082A571FAF9FD8B8627AA58DA5556CB480D63FBDB5EEB` |
| 5 | [Doc05 BHLS-PGCQAS-001 Governance and QA Standard v1.0.md](../Doc05%20BHLS-PGCQAS-001%20Governance%20and%20QA%20Standard%20v1.0.md) | `BHLS-PGCQAS-001` | 1.0 | Proposed Governance Baseline | 493 | 14,090 | `C891B8F16F06FB5A01929D6FC60E7EC8F1FE9638A1ECADF639B488D35036FCB6` |
| 6 | [Doc06 BHLS-MDAD-001 Database Architecture and Data Dictionary v1.0.md](../Doc06%20BHLS-MDAD-001%20Database%20Architecture%20and%20Data%20Dictionary%20v1.0.md) | `BHLS-MDAD-001` | 1.0 | Proposed — Pending Management Approval | 1,091 | 36,698 | `7C35582324D3EA09E92F4F2DEC5F3FCCC43D623358ABA00A69CEEB916007ED06` |
| 7 | [Doc07 BHLS-MER-001 Master Execution Roadmap v1.0.md](../Doc07%20BHLS-MER-001%20Master%20Execution%20Roadmap%20v1.0.md) | `BHLS-MER-001` | 1.0 | Proposed — Management Approval Required | 792 | 24,089 | `F7DBD69A2B7D5704E4A135848CCD990900B47C706410A24171D03145AE1F7D30` |
| 8 | [Master Project Execution Prompt.md](../Master%20Project%20Execution%20Prompt.md) | N/A | N/A | Execution Instruction | 1,039 | 29,719 | `220C20D7BB76E0909976E7319BFE4D7196CAED5C80FFBCC93573C8B94F2D18EF` |

### 1.1 Key Document Audit Findings
1. **Missing Referenced Document:** `Doc04` §9.3 (line 766) specifies that *"The final role catalogue and exact permissions are governed by Document 07, User Roles, Access Control & Approval Matrix."* In this folder, `Doc07` is actually `BHLS-MER-001` (Master Execution Roadmap), and no *User Roles, Access Control & Approval Matrix* file exists. This must be supplied by BALSONS or authored during Phase 3 (with management approval) before freezing roles/permissions.
2. **Blueprint Version & Document-Set Drift:** `Master Project Execution Prompt.md` (§2, lines 32–66) and `Doc05` (§2, line 43) cite `BAL-MPB-001 Version 1.1` (and the Prompt refers to *"four mandatory reference documents"*), whereas `Doc04` in the folder is `Version 2.0` and `Doc07` (§2, lines 42–52) establishes **six** governing reference documents (`Doc01`–`Doc06`). Meanwhile, `Doc02` and `Doc03` retain `DOCUMENT 02 OF 03` / `DOCUMENT 03 OF 03` chat-draft footers.
3. **Reconciled Document Authority Precedence:** Combining `Doc05` §2 (8 tiers) and `Doc07` §2.1 (9 tiers) yields the single proposed governance hierarchy for Gate G0 approval:
   1. Latest explicit written and approved BALSONS management instruction (including `Option A` ten-workbook Google Sheets UI and `BHLS` ID prefix mandate).
   2. Approved Architecture & Decision Register (this Phase 0 baseline once approved at G0).
   3. `BHLS-FRD-001` v1.0 (`Doc01`).
   4. `BHLS-PSRS-001` v1.0 (`Doc02`).
   5. `BHLS-VDBSS-001` v1.0 (`Doc03`).
   6. `BAL-MPB-001` v2.0 (`Doc04` — superseding historical v1.0/v1.1 citations).
   7. `BHLS-PGCQAS-001` v1.0 (`Doc05`).
   8. `BHLS-MDAD-001` v1.0 (`Doc06`).
   9. `BHLS-MER-001` v1.0 (`Doc07`) and approved Phase 1–4 implementation specifications.

---

## 2. ARCHITECTURE CONFLICT & RECONCILIATION REPORT (11 MANDATORY AREAS)

Per `Master Project Execution Prompt.md` §3 (lines 91–103) and `Doc07` §2.2 (lines 79–95), all eleven architectural tension zones between historical baselines (`v1.0`/`v1.1`) and current management direction (`Option A` / `v2.0`) are reconciled below. Full individual conflict records reside in [02_Conflict_and_Architecture_Decision_Register.md](./02_Conflict_and_Architecture_Decision_Register.md).

| # | Reconciliation Area | Historical / Conflicting Requirement | Latest Explicit Direction / Reconciled Baseline | Proposed Target Resolution |
|---|---|---|---|---|
| 1 | **Six Operational Portals vs Nine Separate Portal Workbooks** | `BAL-MPB-001` v1.0 (`Doc04` line 52) had 6 operational portals + Launcher + Sync Hub. | `Master Prompt` §3 lines 107–126 & `Doc04` v2.0 select **Option A**: 1 Master Control + 9 portal workbooks (`00`–`09`). | Adopt the **10-workbook Option A topology**; reject legacy 6-portal consolidation. |
| 2 | **Enterprise Launcher vs Master Control** | `v1.0` used a standalone Enterprise Launcher; `Doc03` §6 depicts a central visual `BALSONS ENTERPRISE PORTAL LAUNCHER` page. | `Doc04` §2.1 & §5.1 assign central governance/navigation to `00_MASTER_CONTROL`; standalone launcher web app must not be auto-recreated. | Implement portal launcher as a **permission-aware Apps Script sidebar/navigation sheet inside `00_MASTER_CONTROL`** matching `BHLS-VDBSS-001` branding. |
| 3 | **Central Sync Hub & Cross-Portal Integration** | `v1.0` had a standalone Sync Hub portal/app; `Master Prompt` §5 asks to evaluate Sync Hub requirements. | `Doc04` §2.1 & §10.3 state Sync Hub is a **logical integration service**, not automatically an 11th workbook unless separately approved. | Implement **Central Integration / Sync Service** in shared Apps Script library backed by `INTEGRATION_REGISTER` (Master Control) and `SYNC_REGISTER` (`08_REPORTS_MIS`), using event IDs, idempotency keys, receipts, and retries. |
| 4 | **Google Sheets Primary Interface vs Separate Git-Hosted Frontend** | `v1.1` / `Doc03` visual layouts resemble standalone web pages. | `Master Prompt` §3 line 111 & `Doc04` §2.1 freeze **Google Sheets as the primary working interface**. | Use native Google Sheets tables/sheets + Apps Script UI; **do not** build a separate Git-hosted web frontend. |
| 5 | **Apps Script Sidebars & Dialogs vs Web Application Interfaces** | Standalone web app UI vs embedded Google Sheets UI. | `Doc01`, `Doc02`, `Doc04` v2.0, `Doc07`, and `Master Prompt` mandate **embedded Google Apps Script HTML Service sidebars and dialogs**. | Standardise all forms, dashboards, approvals, and searches inside **Apps Script HTML Service sidebars and modal/modeless dialogs** within each workbook. |
| 6 | **Private GitHub & Cloudflare Hosting Requirements** | `v1.1` included Cloudflare hosting alongside GitHub. | `Doc04` §2.1 line 71 keeps Cloudflare Pages only as an unactivated future option; `Doc02` §3/§10 & `Doc04` §14 retain **Private GitHub + `clasp`**. | Use **BALSONS-owned private GitHub + `clasp`** for Apps Script source control, code review, and tagged deployments. **Exclude Cloudflare hosting** from the current baseline. |
| 7 | **Google Account & Google Workspace Dependencies** | Google Groups / Admin SDK features require paid Google Workspace admin privileges. | `Doc01` §2(9), `Doc02` §3, `Doc04` §9.4, `Master Prompt` §3 forbid assuming paid Workspace; `Doc01` §4.2 states logical groups ≠ Google Groups. | Design strictly for **standard/personal Google Accounts** (zero paid Workspace, Google Groups, or Admin SDK dependencies unless management confirms & upgrades accounts). |
| 8 | **Offline Operation & Data Reconciliation** | `Doc04` §13 & `Master Prompt` §11 require evaluating offline capture and queue reconciliation. | Google Sheets/Apps Script server calls require connectivity; `Doc04` §13.2 bars 7 sensitive actions offline. | **Phase 1–4 Baseline: Online-mandatory** for all approvals, security, payroll, permits, and master writes. If offline field queue (e.g., Gate Entry outage capture) is approved in Phase 1, restrict strictly to non-approval draft capture with browser local storage + unique idempotency key + server reconciliation—or require offline paper/exception fallback. |
| 9 | **Google Drive Permissions & Document Storage** | Need controlled document repository vs risk of broken/unauthorised Drive ACL changes. | `Doc01` §4.2, `Doc02` §7.3–7.4, `Doc05` §13, `Master Prompt` §9 mandate **Automatic Drive permissions = OFF** and Preview Only. | Store files under `BALSONS/00_MASTER_CONTROL`..`09_DOCUMENT_HUB` + `99_BACKUP_ARCHIVE`; enforce file ACLs separately via named BALSONS manual sharing until all 9 verification gates (`Doc02` §7.4) pass and management unlocks automation. |
| 10 | **User Identity, Authentication & Role-Based Access** | `Doc02` §6.1 warns `Session.getActiveUser()` may return blank on consumer accounts; `Doc01`/`Doc02` specify 5 group sheets while `Doc06` specifies 12 role sheets; `Doc04` cites missing Doc07 Role Matrix. | Default-deny mandatory; server-side enforcement mandatory; fail closed on unverified identity. | **(a)** Test exact `Session.getActiveUser()` / OAuth deployment behavior on target accounts in Phase 1/3 before locking identity method; **(b)** Reconcile `Doc01`/`Doc02` group model + `Doc06` role model in Phase 2 (`USERS`, `ROLES`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX` / `PERMISSIONS`, `APPROVAL_MATRIX`, `ACCESS_AUDIT_LOG`, `ACCESS_CONFIG`); **(c)** Author the missing Role & Approval Matrix in Phase 3 for BALSONS approval. |
| 11 | **Independent Portal Databases vs Centrally Governed Data** | Risk of duplicate master records (e.g. `CONTRACTOR_MASTER` in `01` & `02`; `HR -> Store` sync ambiguity) or Master Control becoming a mega-DB. | `Doc01`–`Doc07` enforce 10 separate spreadsheets, single source-of-truth per entity, and read-only cross-portal consumption. | Enforce **strict single-owner databases** per workbook; prohibit cross-workbook silent overwrites; explicitly resolve `CONTRACTOR_MASTER` (`DB-003`), `Safety qualification` (`DB-005`), and `HR -> Store` in `OMD` decisions prior to Phase 2 freeze. |

---

## 3. FINAL PROPOSED ENTERPRISE ARCHITECTURE

1. **Workbook Topology (Option A — 10 Separate Google Sheets Files):**
   - `00_MASTER_CONTROL` (governance, identity/access, config, ID sequences, lookups, integration/schema/audit registries)
   - `01_GATE_ENTRY` through `09_DOCUMENT_HUB` (9 independent operational spreadsheets owned by BALSONS)
   - No 11th Sync Hub spreadsheet and no monolithic combined spreadsheet.
2. **Application Engine (Google Apps Script V8 — Shared Core Library + Per-Portal Bound Projects):**
   - Reconciling `Doc02` §5.1 (12 services), `Doc04` §8.1 (12 services), and `Master Prompt` §8 (15 concerns) into **14 logical server-side services**:
     1. `ConfigService` (settings & environment IDs)
     2. `IdentityService` (verified Google identity resolution; fail-closed on empty/unrecognised)
     3. `AuthService` (session & Super Admin bootstrap checks)
     4. `AccessService` (default-deny RBAC/group/portal/action enforcement)
     5. `ValidationService` (required fields, types, enums, FK integrity, date bounds)
     6. `DatabaseService` (batch `getValues`/`setValues`, `LockService` critical sections, idempotency checks)
     7. `IDService` (`LockService`-protected `BHLS-YY-SEQUENCE` generation via `ID_CONFIG`)
     8. `WorkflowService` (state machine transitions, multi-level approval rules, anti-bypass)
     9. `BusinessRuleService` (portal-specific domain calculations & constraints)
     10. `AuditService` (append-only `AUDIT_LOG` & portal audit trails with correlation IDs)
     11. `IntegrationService` (logical Sync Hub: event IDs, idempotency, consumer receipts, retries, reconciliation, fail-closed safety/eligibility)
     12. `ReportService` (snapshot/refresh-stamped MIS generation & data-quality checks)
     13. `FileService` (`DriveApp` controlled file referencing, broken-link checks; automatic ACL mutation OFF)
     14. `ErrorService` & `NotificationService` (structured user-safe error messages, technical failure logs, approved alerts)
3. **User Interface Layer:**
   - Primary work surface: Google Sheets (structured data tables, protected ranges, no merged cells in data tables).
   - Interactive UI: Apps Script HTML Service sidebars & modal/modeless dialogs adhering strictly to `BHLS-VDBSS-001` (Teal `#0097B2`, Red `#E64646` selective/destructive, Dark Ink `#17313A`, White `#FFFFFF`, Soft Teal `#EAF5F7`, Border Neutral `#D8E2E5`, Muted Text `#62757B`, Premium Light default, responsive desktop/tablet/Android mobile without hover dependence, realistic industrial imagery, no crane-supplier identity).
4. **Storage, Source Control & Environments:**
   - **Google Drive:** `BALSONS/` root with `00_MASTER_CONTROL/` .. `09_DOCUMENT_HUB/` + `99_BACKUP_ARCHIVE/`.
   - **Source Control:** BALSONS-owned private GitHub repository using `clasp` with 3 isolated environments (`Development`, `Testing / QA`, `Production`), tagged releases, and documented rollback versions.

---

## 4. TEN-WORKBOOK STRUCTURE & PORTAL RESPONSIBILITY MATRIX

| ID | Workbook Name | Primary Domain & Core Responsibilities | Authoritative Data Owned (Source of Truth) | Consumed Inputs | `Doc04` Modules | `Doc06` Proposed Sheets | Drive Folder |
|---|---|---|---|---|---|---:|---|
| **00** | `00_MASTER_CONTROL` | Central governance, users, roles/groups, permissions, ID config, shared lookups, schema/integration/audit/change logs, launcher | Users, Roles/Groups, Permissions, Portal Registry, `ID_CONFIG`, `LOOKUP_MASTER`, `APPROVAL_MATRIX`, `SCHEMA_REGISTER`, `INTEGRATION_REGISTER`, Central `AUDIT_LOG` | Portal health & sync receipts | 12 | 12 | `BALSONS/00_MASTER_CONTROL/` |
| **01** | `01_GATE_ENTRY` | Employee entry/exit, visitors, contractors, vehicles/drivers, material inward/outward, RGP/NRGP, tool movement, clearances, muster | Physical person/visitor/vehicle/material gate transactions, gate passes, gate exceptions | Employee master & eligibility (`02_HR`), safety clearance (`07_SAFETY`), Store inward/movement refs (`04_STORE`) | 12 | 11 | `BALSONS/01_GATE_ENTRY/` |
| **02** | `02_HR` | Employee master, onboarding, employment history, depts/designations, employee docs, qualifications, trainings, HR requests | `EMPLOYEE_MASTER` (Restricted), `EMPLOYMENT_HISTORY`, `DEPARTMENT_MASTER`, `DESIGNATION_MASTER`, HR training/qualifications *(contractor ownership pending `DB-003`)* | Doc refs (`09_DOCUMENT_HUB`), safety training sync (if approved under `DB-005`) | 10 | 10 | `BALSONS/02_HR/` |
| **03** | `03_PAYROLL` | Config, pay periods, attendance inputs, salary master, daily-wage & monthly payroll, overtime/adjustments, review/approval, payslips | `SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYROLL_ADJUSTMENTS`, `PAYROLL_APPROVALS`, `PAYSLIP_REGISTER` (Restricted — isolated from general management) | Authorised employee master (`02_HR`), authorised attendance inputs | 11 | 9 | `BALSONS/03_PAYROLL/` |
| **04** | `04_STORE` | Item/category/location masters, opening stock, receipts, issues, returns, adjustments, tool register/allocation/issue-return, reconciliation | `ITEM_MASTER`, `CATEGORY_MASTER`, `TOOL_REGISTER`, stock balances (transaction-derived, never manually edited) | Approved POs (`05_PURCHASE`), employee IDs (`02_HR` per `Doc02`), gate inward refs (`01_GATE_ENTRY`) | 13 | 13 | `BALSONS/04_STORE/` |
| **05** | `05_PURCHASE` | Vendors, PRs & PR items, quotations & comparative statements, approvals, POs & PO items, delivery tracking *(strictly separate from Store Manager)* | `VENDOR_MASTER`, `PURCHASE_REQUESTS`, `QUOTATION_REGISTER`, `COMPARATIVE_STATEMENT`, `PURCHASE_ORDERS`, `DELIVERY_TRACKER` | Item master & stock info (`04_STORE`) | 10 | 11 | `BALSONS/05_PURCHASE/` |
| **06** | `06_OPERATIONS` | Equipment master & status, work orders & tasks, manpower & equipment deployment, daily progress, equipment operating logs, downtime | `EQUIPMENT_MASTER`, `WORK_ORDER_REGISTER`, deployment, daily progress, operating & downtime logs | Authorised workforce (`02_HR`), safety/permit status (`07_SAFETY`) | 10 | 11 | `BALSONS/06_OPERATIONS/` |
| **07** | `07_SAFETY` | Area master, safety inspections, hazards, incidents, near-misses, toolbox talks, training, PPE, permits, corrective actions | `INCIDENT_REGISTER`, `HAZARD_REGISTER`, `PERMIT_REGISTER`, `CORRECTIVE_ACTIONS`, safety inspections/PPE/TBT *(qualification ownership pending `DB-005`)* | Work packages & area refs (`06_OPERATIONS`), employee IDs (`02_HR`) | 12 | 12 | `BALSONS/07_SAFETY/` |
| **08** | `08_REPORTS_MIS` | Report config, source/sync registers, 7 portal MIS extracts, management dashboard, report run log, data quality log *(not a master DB)* | Consolidated MIS snapshots, `REPORT_RUN_LOG`, `DATA_QUALITY_LOG`, `SYNC_REGISTER` | Authorised non-restricted reporting data from `01`–`07` (payroll salary detail excluded) | 13 | 13 | `BALSONS/08_REPORTS_MIS/` |
| **09** | `09_DOCUMENT_HUB` | Controlled register, categories, revisions, access mapping, distribution, expiry tracking, document approvals & audit | `DOCUMENT_REGISTER`, `DOCUMENT_REVISIONS`, `DOCUMENT_ACCESS`, `DOCUMENT_EXPIRY`, metadata pointing to Drive File IDs | Controlled files in Google Drive | 8 | 8 | `BALSONS/09_DOCUMENT_HUB/` |

*Total across all 10 workbooks in `Doc06`: **110 proposed sheets** (18 with explicit column schemas in `Doc06`; 92 needing field-level schemas in Phase 2).*

---

## 5. TECHNOLOGY & GOOGLE ACCOUNT DEPENDENCY ASSESSMENT

| Component / Constraint | Technical Finding & Limitation | Required Mitigation / Verification |
|---|---|---|
| **Google Account Type (Personal vs Workspace)** | `Doc01`, `Doc02`, `Doc04`, and `Master Prompt` bar assuming a paid Google Workspace plan. On personal `@gmail.com` accounts: Google Groups API & Admin SDK are unavailable; `Session.getActiveUser().getEmail()` may return blank (`""`) depending on Apps Script deployment mode/ownership (`Doc02` §6.1, `Master Prompt` §9). | Test bound container-script execution vs web-app deployment using real non-Workspace test accounts in Phase 1/3. Enforce fail-closed denial if identity cannot be verified (`Doc02` §6.2). |
| **Google Sheets Capacity & Concurrency** | Sheets is not an ACID relational DB (`Doc04` §7.4, `Doc06` §19, `Master Prompt` §7). Multi-workbook writes are non-atomic; row-by-row reads hit Apps Script 6-minute execution quotas and spreadsheet cell/lock limits. | Use `LockService` on sequence generation and critical writes; batch `getValues`/`setValues`; use idempotency keys & correlation IDs; design status-based cross-workbook sync; run synthetic load testing (`Doc04` §16). |
| **Apps Script Quotas & Triggers** | Runtime, daily trigger runtime, URLFetch/Drive/Mail quotas apply (`Doc02` §5.3). | Verify current Google Apps Script quota limits before Phase 2/3 sizing; assign explicit owner, frequency, failure alert, and dead-letter/retry handling to every trigger. |
| **Google Drive Sharing Boundaries** | Application RBAC inside Sheets/HTML sidebars does **not** block a user who has Edit access to the underlying Google Sheet or Drive folder (`Doc02` §4.4 & §7.4, `Doc06` §20). | Maintain manual least-privilege Google Drive ACLs separately; keep automated Drive permission scripts **OFF** until all 9 verification criteria (`Doc02` §7.4) pass and BALSONS approves. |
| **Automated Browser Testing (`Playwright`)** | `Master Prompt` §14 (line 810) references Playwright *"where applicable to the approved interface"*. Embedded Google Sheets HTML sidebars run inside authenticated Google Sheets web pages with anti-automation protections. | Use unit/component/integration tests via Node/Apps Script test harnesses + Playwright against isolated standalone HTML UI component harnesses (or approved authenticated sandbox sessions where feasible) rather than brittle production Sheet automation. |
| **Source Control & Hosting (`GitHub` + `clasp` vs `Cloudflare`)** | Private GitHub + `clasp` require Node.js/CLI access on BALSONS-controlled accounts; Cloudflare Pages is unnecessary for embedded Sheets sidebars. | Keep code/configs in BALSONS-owned private GitHub (`Development` / `QA` / `Production` branches); exclude Cloudflare hosting unless a future standalone web frontend is approved (`Doc04` §2.1). |

---

## 6. PROPOSED FINAL PROJECT SCOPE & IMPLEMENTATION SEQUENCE

### 6.1 Proposed Final Project Scope
Deliver the greenfield **BALSONS Enterprise Operating System** under BALSONS ownership (`Option A`: `00_MASTER_CONTROL` + `01_GATE_ENTRY` through `09_DOCUMENT_HUB`, Google Apps Script V8 modular backend, HTML Service sidebars/dialogs compliant with `BHLS-VDBSS-001`, Google Drive structured repository with manual ACLs initially, private GitHub + `clasp` release pipeline, and complete documentation, testing evidence, backup/recovery verification, and handover). Excluded from baseline unless explicitly re-authorised via Change Request: standalone web frontend, Cloudflare Pages hosting, 11th Sync Hub spreadsheet, automated Drive permission mutations, and paid Google Workspace dependencies.

### 6.2 Reconciled Phase-Gate Lifecycle (`Phase 0`–`Phase 9` & `G0`–`G9`)
Reconciling `Doc04` §19 (19 stages), `Doc05` §5 (`G0`–`G9`), `Doc07` §5 & §7 (`Phase 0`–`Phase 9`), and `Master Prompt` §13:

1. **Phase 0 (`G0`) — Document Audit & Architecture Reconciliation** *(Current Phase — Awaiting Approval)*
2. **Phase 1 (`G1`) — Enterprise Architecture & Technical Design** (system/component/workbook/integration/security/deployment/offline/Drive designs)
3. **Phase 2 (`G2`) — Master Database Blueprint & Data Dictionary** (complete column definitions for all 110 sheets across `00`–`09`, PK/FK registers, ID prefixes/resets, classifications, retention)
4. **Phase 3 (`G3`) — Governance & Shared Foundation** (Role & Approval Matrix creation/approval, identity verification testing, shared Apps Script services `Config`/`Identity`/`Auth`/`Access`/`Validation`/`DB`/`ID`/`Audit`/`Error`/`UI`, Master Control foundation)
5. **Phase 4 (`G4` per portal) — One-Portal-at-a-Time Build & Acceptance:**
   - Proposed sequence (`Doc04` §19, `Doc05` §6, `Doc07` §5): **Master Control** → **01 Gate Entry** → **02 HR** → **03 Payroll** → **04 Store** → **05 Purchase** → **06 Operations** → **07 Safety** → **08 Reports & MIS** → **09 Document Hub**.
   - *Dependency Note for `G0`/`G1` Confirmation:* `01 Gate Entry` consumes worker identity/eligibility from `02 HR` and clearances from `07 Safety`. Either (a) keep `01 Gate Entry` first using controlled read-interface stubs verified in Phase 5, **or** (b) approve moving `02 HR` before `01 Gate Entry` so employee master exists cleanly first (`OMD-024`).
   - Every portal runs `Doc07` Steps A–I / `Master Prompt` 15-step cycle and halts at `G4` for explicit BALSONS sign-off before the next portal begins.
6. **Phase 5 (`G5`) — Enterprise Integration** (live cross-portal sync contracts, idempotency, conflict/retry reconciliation, end-to-end data flows)
7. **Phase 6 (`G6`) — Enterprise-Wide QA & Security Verification** (all 8 `Doc05` QA levels / 13 `Doc04` test types, synthetic load tests, security/revocation tests, backup restore tests)
8. **Phase 7 (`G7`) — User Acceptance Testing (UAT) & Operational Readiness** *(reconciling `Doc05`/`Doc07` `G7`: UAT execution + operational readiness package)*
9. **Phase 8 (`G8`) — Controlled Production Deployment** *(pre-deployment readiness checks, versioned production rollout, verified rollback, post-release monitoring)*
10. **Phase 9 (`G9`) — Final Handover & Project Closure** (deliverables `D01`–`D16`, BALSONS account/resource ownership verification, training, final acceptance report)

---

## 7. PROJECT QUALITY ASSURANCE & ACCEPTANCE STRATEGY

1. **8-Level QA Pipeline (`Doc05` §10) & 13 Technical Checks (`Doc04` §15.1):** Static verification → Unit testing → Component testing → Integration testing → Security/Permission/Drive-isolation testing → System/Concurrency/Performance/Recovery testing → UAT → Regression testing.
2. **Evidence Standard (`Doc05` §12):** Every critical test logs 14 mandatory fields (`Test ID`, `Requirement ID`, `Objective`, `Environment`, `Test data`, `Preconditions`, `Steps`, `Expected`, `Actual`, `Status`, `Evidence ref`, `Tester`, `Date`, `Defect ref`). Screenshots alone do not certify backend logic, security checks, or data integrity.
3. **Independent Verification (`Doc05` §18, `Master Prompt` §14):** Separate verification pass for critical modules using independent test cases and test datasets.
4. **Defect & Stop-Work Governance (`Doc05` §11 & §19):** Critical and High defects block release/acceptance unless management explicitly signs a documented exception. Any of the 10 stop-work triggers halts affected work immediately.
5. **Acceptance Stage Separation (`Doc05` §20):** Reports must strictly distinguish `Implemented`, `Tested`, `Verified`, `Accepted`, and `Released`—and never treat code generation or deployment command output as operational proof.
