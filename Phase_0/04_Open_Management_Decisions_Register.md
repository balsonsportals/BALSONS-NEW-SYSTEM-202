# BALSONS ENTERPRISE OPERATING SYSTEM
# OPEN MANAGEMENT DECISIONS REGISTER

**Phase:** Phase 0 — Project Initiation, Document Audit & Architecture Reconciliation  
**Target Gate:** G0 — Project Baseline & Architecture Approval  
**Status:** PHASE 0 BASELINE APPROVED (`G0`, 2026-12-14) — INDIVIDUAL `OMD-001`–`OMD-026` DECISIONS REMAIN OPEN FOR `G1`/`G2`/`G3` CONFIRMATION  
**Format Compliance:** All 6 mandatory explanation items per [Doc07 BHLS-MER-001 Master Execution Roadmap v1.0.md](../Doc07%20BHLS-MER-001%20Master%20Execution%20Roadmap%20v1.0.md#L755-L763) (§12, lines 755–762).  
**Coverage:** Covers all `DB-001`–`DB-012` (`Doc06` §24), all 9 technical confirmations (`Doc02` §17), all 6 brand asset approvals (`Doc03` §17), and governance/reconciliation decisions.  
**Date:** 2026-12-14  

---

## SUMMARY INDEX

- **Database Decisions (`OMD-001`–`OMD-013`):** Maps `DB-001`–`DB-012` + missing Role Matrix + domain rules (`GAP-001`–`GAP-011`).
- **Platform, Account, Integration & DR Decisions (`OMD-014`–`OMD-021`):** Maps `Doc02` §17 #1–#9 + offline policy.
- **Governance, Sequence & Brand Asset Decisions (`OMD-022`–`OMD-026`):** Maps `Doc03` §17 #1–#6 + Phase/Gate/Sequence reconciliations.

---

### OMD-001 — Missing Role Catalogue, Logical Groups & Approval Matrix (`GAP-001` / `DB-006`)
1. **What needs to be decided:** Supply the missing *"Document 07 — User Roles, Access Control & Approval Matrix"* referenced in `Doc04` §9.3, or authorise creating it during Phase 3 alongside reconciling `Doc01`/`Doc02`'s 11 internal `ACCESS_GROUPS` with `Doc06`'s `ROLES`/`PERMISSIONS`/`APPROVAL_MATRIX` schema.
2. **Why it matters:** Without approved role-to-portal-to-action mappings (`View`, `Create`, `Edit`, `Submit`, `Approve`, `Reject`, `Export`, `Administer`) and approval thresholds, `AccessService` and `00_MASTER_CONTROL` cannot be built under default-deny rules.
3. **Available options:**
   - *Option A:* BALSONS provides the existing Role & Approval Matrix document into `d:\BALSONS NEW SYSTEM 2027`.
   - *Option B:* Author a proposed Unified Role, Group & Approval Matrix in Phase 2/3 combining the 11 groups (`Doc01`), 11 operational roles (`Doc04`), and field-level sensitivity tags (`Doc06`) for explicit BALSONS sign-off before coding `00_MASTER_CONTROL`.
4. **Recommendation:** **Option B** (unless BALSONS already holds the referenced file externally, in which case **Option A** takes precedence).
5. **Impact of each option:** *Option A* accelerates Phase 3 if the matrix already exists; *Option B* adds one design-review cycle in Phase 2/3 but guarantees alignment with Option A workbooks and zero missing field-level permissions.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-002 — Exact Record ID Prefixes, Category Codes, Sequence Length & Reset Rules (`DB-001`, `DB-002`)
1. **What needs to be decided:** Confirm category codes, sequence zero-padding length (e.g., 5 digits `00001` vs 6 digits), and reset policy (`Annual` vs `Continuous`) under the mandated `BHLS-YY-SEQUENCE` format (`Doc06` §4.2–4.3).
2. **Why it matters:** Record IDs are permanent primary keys (`ID_CONFIG`), cannot change after creation, and must never reintroduce `JTRWF` (`Doc06` line 169).
3. **Available options:**
   - *Option A:* `BHLS-<CAT>-YY-NNNNN` (e.g., `BHLS-GE-26-00001`, 5-digit sequence, annual reset per `YY`) for high-volume transactions and continuous sequences for master IDs (`BHLS-EMP-00001`).
   - *Option B:* Strict 2-segment `BHLS-YY-NNNNNN` (global sequence across categories or per-workbook).
4. **Recommendation:** **Option A** (category-tagged `BHLS-<CAT>-YY-NNNNN` for transactions and `BHLS-<CAT>-NNNNN` for permanent masters).
5. **Impact of each option:** *Option A* makes every ID human-identifiable by portal/entity and avoids sequence collisions across sheets; *Option B* matches the literal example string in `Doc06` line 165 (`BHLS-26-00001`) but cannot tell entity types apart by sight.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-003 — `CONTRACTOR_MASTER` Ownership & Contractor Eligibility Rules (`DB-003`, `DB-004`)
1. **What needs to be decided:** Whether `02_HR` or `01_GATE_ENTRY` owns `CONTRACTOR_MASTER` and `CONTRACTOR_WORKERS`, and what exact checks define valid contractor eligibility.
2. **Why it matters:** `Doc06` places `CONTRACTOR_MASTER` in both workbooks; dual ownership breaks source-of-truth integrity and risks unverified workers entering the site.
3. **Available options:**
   - *Option A:* `02_HR` owns `CONTRACTOR_MASTER` and `CONTRACTOR_WORKERS` (workforce compliance); `01_GATE_ENTRY` consumes read-only eligibility status + `07_SAFETY` clearance.
   - *Option B:* `01_GATE_ENTRY` owns contractor company/worker registers directly and HR only manages direct BALSONS employees.
4. **Recommendation:** **Option A** (`02_HR` owns all personnel/contractor masters; `01_GATE_ENTRY` owns physical entry/exit logs), unless HR does not administer contractor labour at JTRWF.
5. **Impact of each option:** *Option A* centralises labour compliance & documents cleanly in HR; *Option B* matches current Gate-centric operations if HR tracks only payroll employees.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-004 — Safety Qualification Ownership, Permit Types & Clearance Sharing (`DB-005`)
1. **What needs to be decided:** Confirm whether `07_SAFETY` or `02_HR` owns safety training/qualifications, confirm the exact list of work permit types & approvers, and confirm which qualification/clearance fields are exposed to `01_GATE_ENTRY` and `06_OPERATIONS`.
2. **Why it matters:** Safety clearances fail closed (`Doc04` §10.4); conflicting qualification records between `02_HR.TRAINING_RECORDS` and `07_SAFETY.TRAINING_REGISTER` will break gate/work-order validation.
3. **Available options:**
   - *Option A:* `02_HR` owns general employment/skill qualifications; `07_SAFETY` owns safety inductions, safety trainings, PPE, and Permit-to-Work records, publishing read-only boolean/expiry clearance status to Gate & Operations.
   - *Option B:* `02_HR` owns all training/qualification records and Safety consumes from HR, owning only Permits/Incidents/Hazards.
4. **Recommendation:** **Option A**.
5. **Impact of each option:** *Option A* gives Safety Managers autonomous authority over safety compliance and permit readiness; *Option B* avoids two training sheets but couples safety holds to HR updates.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-005 — Master Control Access Schema Reconciliation (`CON-006`)
1. **What needs to be decided:** Confirm reconciling `Doc01`/`Doc02`'s 5 group sheets (`ACCESS_GROUPS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX`, `ACCESS_AUDIT_LOG`, `ACCESS_CONFIG`) with `Doc06`'s 12 role/config sheets (`USERS`, `ROLES`, `PERMISSIONS`, `APPROVAL_MATRIX`, `AUDIT_LOG`, etc.).
2. **Why it matters:** `00_MASTER_CONTROL` is the first workbook built (Phase 3/4) and cannot have conflicting table names.
3. **Available options:**
   - *Option A:* Unified `00_MASTER_CONTROL` schema retaining `USERS`, `ACCESS_GROUPS` (11 groups), `GROUP_MEMBERS`, `ROLES`, `PORTAL_ACCESS_MATRIX` / `PERMISSIONS`, `APPROVAL_MATRIX`, `ACCESS_CONFIG`, `SYSTEM_CONFIG`, `PORTAL_REGISTER`, `ID_CONFIG`, `LOOKUP_MASTER`, `INTEGRATION_REGISTER`, `SCHEMA_REGISTER`, `AUDIT_LOG`, `CHANGE_REGISTER`.
   - *Option B:* Strict 12-sheet `Doc06` schema (encoding the 11 groups as `ROLES`).
4. **Recommendation:** **Option A** (satisfies both FRD/PSRS group semantics and MDAD governance registries cleanly).
5. **Impact of each option:** *Option A* satisfies `Doc01`–`Doc06` with zero lost functionality; *Option B* has fewer sheets but deviates from literal `Doc01` §4.1 names.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-006 — Payroll Statutory Rules, Wages, Overtime & Calculation Logic (`DB-007`)
1. **What needs to be decided:** Confirm exact daily-wage vs monthly salary structures, attendance/overtime rules, statutory deductions (PF, ESIC, PT, TDS), allowances, rounding rules, and approval hierarchy before building `03_PAYROLL`.
2. **Why it matters:** `Doc04` §5.4 and `Doc06` §8 explicitly forbid inventing statutory or payroll calculation rules without management and legal confirmation.
3. **Available options:**
   - *Option A:* Provide BALSONS's approved salary components & statutory calculation spec before Phase 2/4 Payroll design.
   - *Option B:* Build configurable formula tables in `PAYROLL_CONFIG` + `SALARY_MASTER` with mandatory pre-UAT legal/finance verification of sample calculations.
4. **Recommendation:** **Both (Option A spec feeding Option B configurable engine)**.
5. **Impact of each option:** Prevents hardcoded statutory rates that fail legal/audit checks when rates or rules change.
6. **Whether management approval is required:** **Yes — Approval Status: APPROVED (`Option B` configurable `PAYROLL_CONFIG` engine authorised by BALSONS on 2026-12-14; zero hardcoded statutory rates; `LEGAL_APPROVED_BY` verification of live `PAYROLL_CONFIG` formulas required prior to UAT).**

### OMD-007 — Store Approved Category Codes, Item IDs & Negative-Stock Policy (`GAP-007`)
1. **What needs to be decided:** Supply existing approved Store category codes/item IDs (`Doc04` §5.5 line 367, `Doc06` §9 line 493), define tool return inspection rules, and confirm whether negative stock is strictly blocked everywhere (`Doc06` line 492).
2. **Why it matters:** Preserves continuity with BALSONS's physical store coding and prevents silent stock corruption.
3. **Available options:**
   - *Option A:* Supply approved legacy Store category/tool codes (read-only import into new clean-slate `04_STORE`) + strict zero-negative-stock block.
   - *Option B:* Define fresh `BHLS` item/tool categories with explicit emergency-override approval workflow for negative stock.
4. **Recommendation:** **Option A** (preserve existing approved category codes inside clean-slate DB; keep negative stock strictly blocked).
5. **Impact of each option:** *Option A* avoids re-labeling physical bins/tools at site while enforcing strict inventory integrity.
6. **Whether management approval is required:** **Yes — Approval Status: APPROVED (`Option A` approved by BALSONS on 2026-12-14: preserve approved legacy Store category/tool codes cleanly inside greenfield `04_STORE` + strict zero-negative-stock block enforced everywhere).**

### OMD-008 — Operations Work Areas, Equipment Categories & Units (`GAP-008`)
1. **What needs to be decided:** Confirm approved BALSONS project/work-area list, heavy-lift/shift equipment categories, capacity units, shift codes, and work-order status enums (`Doc04` §5.7, `Doc06` §11).
2. **Why it matters:** `Doc04` line 436 bars unvalidated equipment categories or operational assumptions.
3. **Available options:** *Option A:* BALSONS Operations Head supplies master list of equipment categories, areas, capacity units, and shift definitions. *Option B:* Defer enum freeze until `Step A` of `06_OPERATIONS` in Phase 4.
4. **Recommendation:** **Option A** before Phase 2 (`G2`) freeze, or **Option B** only if Operations is deferred past G2.
5. **Impact of each option:** Supplying before G2 keeps `LOOKUP_MASTER` consistent across Gate, Operations, and Safety from day one.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-009 — Gate Entry Business Rules, RGP/NRGP Sheets & Visitor PII Policy (`GAP-009`, `CON-008`)
1. **What needs to be decided:** Confirm overdue RGP alert threshold (days), Gate Exception approval workflow, whether `RGP`/`NRGP` are separate sheets or `PASS_TYPE` values in inward/outward/tool sheets, and whether visitor phone / `ID_LAST4` are mandatory (`Doc06` §6).
2. **Why it matters:** Resolves `Doc04` vs `Doc06` sheet divergence in `01_GATE_ENTRY` and ensures compliance with visitor privacy policy.
3. **Available options:**
   - *Option A:* Dedicated `GATE_PASS_REGISTER` (covering `RGP` & `NRGP` with due dates and reconciliation status) alongside `MATERIAL_INWARD`/`MATERIAL_OUTWARD`, keeping `ID_LAST4` + optional masked `PHONE` (no photo by default).
   - *Option B:* Embed `RGP`/`NRGP` directly as fields inside `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, and `TOOL_EQUIPMENT_MOVEMENT`.
4. **Recommendation:** **Option A** (dedicated pass register cleanly tracks open returnable obligations & overdue items).
5. **Impact of each option:** *Option A* makes overdue RGP alerts and Gate-to-Store reconciliation much simpler and faster.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-010 — Purchase Quotation Thresholds, Approval Tiers & PO Revision Policy (`GAP-010`)
1. **What needs to be decided:** Confirm minimum comparative quotations required (e.g., 3 quotes above value X), value-based approval hierarchy, and PO revision/amendment rules (`Doc01` §5.5, `Doc06` §10).
2. **Why it matters:** Governs `APPROVAL_MATRIX` and `PURCHASE_APPROVALS` business logic.
3. **Available options:** *Option A:* Tiered value approval matrix + mandatory 3-quote comparison above management-set rupee threshold + immutable PO revision numbering (`R0`, `R1`...). *Option B:* Single flat approval threshold without quote-count enforcement.
4. **Recommendation:** **Option A**.
5. **Impact of each option:** *Option A* enforces commercial governance and full auditability of price/quantity amendments.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-011 — Document Hub Categories, Access Tiers & Expiry Rules (`GAP-011`)
1. **What needs to be decided:** Confirm official document categories, access classification rules (`PUBLIC INTERNAL`/`INTERNAL`/`CONFIDENTIAL`/`RESTRICTED`), renewal/expiry reminder lead days, and broken Drive link escalation flow (`Doc06` §14).
2. **Why it matters:** Governs `09_DOCUMENT_HUB` metadata and Drive folder taxonomy.
3. **Available options:** *Option A:* Standardise 11 categories from `Doc04` §11.1 + 30/15/7-day expiry alerts + read-only broken-reference report in `DOCUMENT_AUDIT`. *Option B:* Custom department-defined categories.
4. **Recommendation:** **Option A** as baseline for management review.
5. **Impact of each option:** Aligns Document Hub directly with the `BALSONS/` Drive tree (`Doc02` §8).
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-012 — Complete 110-Sheet Field-Level Data Dictionary Completion (`DB-010`, `GAP-002`)
1. **What needs to be decided:** Approve expanding `Doc06` in Phase 2 so all **92 currently un-columned sheets** (out of 110 total, plus any reconciled additions like `RGP` or `ACCESS_GROUPS`) have exact columns, types, constraints, system audit columns, and enum values frozen before Phase 3/4.
2. **Why it matters:** Prevents ad-hoc column additions during coding that cause schema drift and broken cross-portal reads.
3. **Available options:** *Option A:* Freeze all 110+ sheet schemas globally in Phase 2 (`G2`). *Option B:* Freeze Master Control + shared schemas in `G2` and freeze each operational portal's secondary sheets at `Step B` before building that portal.
4. **Recommendation:** **Option A** (full logical freeze at `G2`, with formal Change Request if a portal needs refinement at `Step B`).
5. **Impact of each option:** *Option A* protects cross-portal contracts (`08_REPORTS_MIS` especially); *Option B* is faster at `G2` but risks late schema changes.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-013 — Data Retention, Archival & Purge Policy (`DB-008`, `Doc02` §17 #6)
1. **What needs to be decided:** Confirm active Google Sheets retention window (e.g., financial-year rollover / row ceiling before archival to `99_BACKUP_ARCHIVE/`) and legal retention durations for Gate, HR, Payroll, Store, Purchase, Operations, Safety, and Audit logs.
2. **Why it matters:** Google Sheets degrades when sheets accumulate tens of thousands of rows; `Doc06` line 898 forbids inventing retention periods.
3. **Available options:** *Option A:* Annual/FY archival of closed operational rows after management/statutory retention confirmation (preserving all IDs and read-only archive copies in `99_BACKUP_ARCHIVE/`). *Option B:* Retain all rows live until row-count performance threshold (e.g., 25,000 rows) triggers approved archival.
4. **Recommendation:** **Option A** paired with a performance-alert threshold.
5. **Impact of each option:** Preserves fast Google Sheets response times while honoring statutory audit retention.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

---

### OMD-014 — Actual Google Account Type & Identity-Detection Method (`Doc02` §17 #2)
1. **What needs to be decided:** Confirm the exact Google account type BALSONS will use in production (standard free `@gmail.com` accounts vs Google Workspace) and approve empirical identity testing (`Session.getActiveUser()` vs OAuth/container-bound script context) in Phase 1/3.
2. **Why it matters:** `Doc02` §6.1 and `Master Prompt` §9 warn that `Session.getActiveUser()` may return blank (`""`) depending on account type and Apps Script deployment settings—if blank, fail-closed rules deny all protected operations!
3. **Available options:**
   - *Option A:* Personal/consumer Google Accounts owned by BALSONS + container-bound script identity verification (tested empirically with non-admin test accounts; fallback signed token/explicit user-verified flow ONLY if Google API fails to return email under bound execution—subject to security review).
   - *Option B:* BALSONS provides Google Workspace Business accounts so domain-scoped `Session.getActiveUser().getEmail()` is guaranteed.
4. **Recommendation:** Test **Option A** empirically in Phase 1 (`G1`) first; escalate to **Option B** only if consumer Apps Script identity proves technically unavailable for multi-user container-bound execution.
5. **Impact of each option:** *Option A* preserves zero subscription cost (`Doc01` §2(9)); *Option B* guarantees reliable email identity and Workspace controls at recurring license cost.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-015 — Apps Script Project Topology & Deployment Structure (`Doc02` §17 #1 & #9)
1. **What needs to be decided:** Confirm whether Apps Script code is deployed as (a) 10 container-bound Apps Script projects consuming 1 shared Apps Script Library (`BALSONS_CORE`), or (b) standalone web/library scripts, plus confirm the exact `clasp` + GitHub release procedure.
2. **Why it matters:** Affects script ownership, version pinning, quota isolation, rollback speed, and HTML Service sidebar invocation inside each workbook.
3. **Available options:**
   - *Option A:* **1 Shared Core Apps Script Library** (`Config`, `Identity`, `Auth`, `Access`, `Validation`, `DB`, `ID`, `Audit`, `Integration`, `Error`, `UI Core`) + **10 thin container-bound portal scripts** (each owning its triggers, menus, portal business logic, and HTML views), all synced via private GitHub + `clasp`.
   - *Option B:* Copy shared modules directly into all 10 projects via build bundling without Apps Script Libraries.
4. **Recommendation:** **Option A** (or Option B build-bundle if library cold-start latency hurts mobile responsiveness—benchmarked in Phase 1/3).
5. **Impact of each option:** *Option A* gives single-source patching of security/core fixes; *Option B* executes slightly faster in V8 without library overhead and supports single-command `clasp push` per portal.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-016 — Google Drive Folder Sharing Model & Upload Limits (`DB-011`, `Doc02` §17 #3, `Master Prompt` §12)
1. **What needs to be decided:** Approve the exact manual Google Drive ACL map across `BALSONS/00`–`09` + `99_BACKUP_ARCHIVE/`, allowed upload file types (e.g., PDF, JPG, PNG, DOCX, XLSX), max file size, and filename convention.
2. **Why it matters:** Application permissions do not protect Drive files; `02_HR` and `03_PAYROLL` folders contain Restricted PII/salary files.
3. **Available options:** *Option A:* Strict least-privilege folder ACLs managed manually by BALSONS Super Admin (auto Drive ACL changes strictly `OFF`), max upload 10 MB, PDF/PNG/JPG/Office allowlist, naming `<RECORD_ID>_<DOC_TYPE>_v<REV>.ext`. *Option B:* Enable automated Drive ACL sync after Phase 3/6 security validation.
4. **Recommendation:** **Option A** throughout initial deployment (`Doc02` §7.4 mandates auto ACLs OFF until all 9 verification gates pass and management explicitly signs off).
5. **Impact of each option:** *Option A* eliminates accidental file-exposure bugs in Apps Script while keeping Drive folders tightly restricted.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-017 — Cross-Portal Integration Interfaces, Triggers & Sync Frequencies (`DB-009`, `Doc02` §17 #4–#5)
1. **What needs to be decided:** Confirm sync mode (on-demand/on-submit vs scheduled time-driven triggers), refresh intervals, trigger owner account, and `HR -> Store` inclusion (`CON-010`).
2. **Why it matters:** Governs data freshness in Gate Entry, Payroll, Store, and Reports & MIS, and controls Apps Script trigger quota consumption.
3. **Available options:**
   - *Option A:* Event-driven/on-read fresh verification for critical checks (`01_GATE_ENTRY` eligibility, `07_SAFETY` permits, `05_PURCHASE` POs) + scheduled hourly/daily batch sync for `08_REPORTS_MIS` (with explicit refresh timestamp & stale warning), including `HR -> Store`.
   - *Option B:* Scheduled batch-only sync across all portals.
4. **Recommendation:** **Option A**.
5. **Impact of each option:** *Option A* prevents stale safety clearances (`Doc04` §10.4 fail-closed rule) while staying well within Apps Script trigger limits for MIS reporting.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-018 — Backup Frequency, Storage Ownership, RPO & RTO (`DB-012`, `Doc02` §17 #7)
1. **What needs to be decided:** Approve Recovery Point Objective (RPO), Recovery Time Objective (RTO), scheduled backup frequency for the 10 workbooks and Drive documents, and isolated backup storage account/folder (`99_BACKUP_ARCHIVE/`).
2. **Why it matters:** `Doc02` §12 and `Doc05` §15 prohibit declaring backups reliable or inventing RPO/RTO without management approval and restore testing.
3. **Available options:**
   - *Option A:* Daily automated snapshot backups of all 10 workbooks after operational hours (`RPO <= 24h`, `RTO <= 4h`), weekly Drive archive verification, monthly isolated restore drill.
   - *Option B:* Twice-daily snapshots (`RPO <= 12h`, `RTO <= 2h`) for high-volume portals (`01_GATE_ENTRY`, `04_STORE`).
4. **Recommendation:** **Option B** for `01_GATE_ENTRY` & `04_STORE`, **Option A** for all remaining workbooks.
5. **Impact of each option:** Minimal added script runtime while sharply reducing potential gate/store data loss during outages.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-019 — Performance, Cell Volume & Concurrency Thresholds (`Doc02` §17 #8)
1. **What needs to be decided:** Confirm expected daily/monthly transaction volumes and maximum concurrent users per portal (especially Gate Entry shift changes and Store issue peaks) and escalation thresholds for moving off Google Sheets if exceeded.
2. **Why it matters:** `Doc02` §13 and `Master Prompt` §7 warn that Sheets + `LockService` have practical concurrency and cell/execution ceilings.
3. **Available options:** *Option A:* Baseline synthetic load test targets: e.g., ≤20 concurrent writers per workbook, ≤25,000 active rows per transactional sheet before annual archive, ≤5s UI sidebar action target. *Option B:* Higher concurrency limits requiring pre-build sharding or database backend evaluation.
4. **Recommendation:** Confirm actual BALSONS JTRWF headcount & daily gate/store transaction estimates in Phase 1 (`G1`) and benchmark **Option A** thresholds with synthetic datasets (`Doc04` §16).
5. **Impact of each option:** Prevents deploying Sheets into a bottleneck that requires emergency redesign after go-live.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-020 — Environment Provisioning & Release/Rollback Governance (`Doc02` §17 #9, `Doc05` §9)
1. **What needs to be decided:** Confirm the BALSONS-owned Google Account(s) and BALSONS private GitHub organisation/repo that will host `Development`, `Testing/QA`, and `Production` workbooks, scripts, and release tags, plus who signs release approvals (`G8`).
2. **Why it matters:** `Doc04` §21 forbids any production dependency remaining under a developer's personal account.
3. **Available options:** *Option A:* BALSONS creates dedicated official Google Account(s) + private GitHub repo prior to Phase 3 (`G3`) and grants revocable collaborator access to developers. *Option B:* Initial sandbox in isolated dev copies followed by mandatory ownership transfer verification before `G3`/`G8`.
4. **Recommendation:** **Option A** from Phase 3 onward (zero developer-owned production assets at any stage).
5. **Impact of each option:** Guarantees 100% BALSONS legal and technical ownership throughout delivery.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-021 — Offline Capture Policy (`Doc04` §13, `Master Prompt` §11)
1. **What needs to be decided:** Confirm whether Phase 1–4 should remain **100% Online-Only** (using manual gate log sheets + delayed entry exception workflow during internet outages) OR whether a constrained browser-local offline draft queue is required for routine Gate Entry capture.
2. **Why it matters:** Apps Script `google.script.run` cannot execute offline; `Doc04` §13.2 prohibits offline approvals, payroll, safety clearances, permits, sensitive docs, and final dispatch approvals.
3. **Available options:**
   - *Option A (Online-Only + Controlled Exception Entry):* All portals require connectivity; during site internet outage, Gate uses physical contingency log and enters verified exception-tagged records once restored.
   - *Option B (Restricted Draft Queue for `01_GATE_ENTRY` Only):* Client-side `localStorage` queue for basic entry timestamps with UUID idempotency keys and online reconciliation—excluding clearances, approvals, and sensitive data.
4. **Recommendation:** **Option A** for initial rollout (simpler, zero stale-identity risk, zero local sensitive caching); consider **Option B** only if JTRWF gate connectivity drops frequently.
5. **Impact of each option:** *Option A* cuts complexity and security surface; *Option B* adds client-side sync conflict engineering and recovery testing scope.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

---

### OMD-022 — Reconciled Governance Standards: Precedence, Registers, Statuses & Gate `G7`/`G8` (`CON-007`, `CON-012`, `CON-013`, `CON-014`)
1. **What needs to be decided:** Approve the reconciled governance conventions uniting `Doc04 v2.0`, `Doc05`, `Doc06`, `Doc07`, and `Master Prompt`:
   - 9-tier `Doc07` authority order (with `Doc04 v2.0` superseding `v1.1`).
   - 4-tier data classification (`PUBLIC INTERNAL`, `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED` per `Doc06`).
   - All 16 registers (`Doc07` §8 + `Doc05`'s `Conflict Register` & `Known Limitations Register`).
   - Unified Gate `G7` (**UAT & Operational Readiness**) and `G8` (**Controlled Production Release**).
2. **Why it matters:** Eliminates conflicting terminology across project control documents before Phase 1 begins.
3. **Available options:** *Option A:* Adopt the unified reconciled baseline proposed in `01_Document_Audit_and_Reconciliation_Report.md`. *Option B:* Revise `Doc05`/`Doc07` source files manually before G0.
4. **Recommendation:** **Option A** (record in G0 Architecture Decision Register without altering historical reference docs).
5. **Impact of each option:** Preserves immutability of original governing documents while giving all subsequent phases one unambiguous rulebook.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-023 — Standardised Apps Script Service List & Playwright Test Strategy (`CON-016`)
1. **What needs to be decided:** Confirm the 14-module logical service structure (`Config`..`Error/Notification`) and approve testing embedded HTML Service UI via standalone HTML component tests (Playwright/DOM) + Apps Script unit/integration harnesses rather than automating live Google Sheets DOM.
2. **Why it matters:** Google Sheets login/anti-bot barriers prevent reliable headless Playwright execution directly against live Google Sheets frames.
3. **Available options:** *Option A:* Automated unit/contract tests for backend logic + Playwright/browser tests against decoupled HTML UI test harness + structured manual UAT checklists inside live Google Sheets. *Option B:* Manual testing only for HTML sidebars inside Google Sheets.
4. **Recommendation:** **Option A**.
5. **Impact of each option:** Delivers genuine automated UI regression coverage without brittle hacks against Google authentication walls.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-024 — Portal Build Sequence Confirmation (`01_GATE_ENTRY` vs `02_HR` First) (`CON-015`)
1. **What needs to be decided:** Confirm whether Phase 4 follows the literal sequence in `Doc04`/`Doc05`/`Doc07` (`Master Control` → `01_GATE_ENTRY` → `02_HR` → `03_PAYROLL` → ...) using controlled read-interface stubs for Gate Entry until HR/Safety complete, OR builds `02_HR` before `01_GATE_ENTRY`.
2. **Why it matters:** Gate Entry consumes employee active status from `02_HR` and safety clearances from `07_SAFETY`.
3. **Available options:**
   - *Option A:* Keep literal `Doc07` sequence (`Master Control` → `01_GATE_ENTRY` → `02_HR`...) with explicit IntegrationService stub contracts for employee/clearance lookups completed in Phase 5.
   - *Option B:* Swap `02_HR` before `01_GATE_ENTRY` (`Master Control` → `02_HR` → `01_GATE_ENTRY` → `03_PAYROLL`...).
4. **Recommendation:** **Option B** technically (zero Gate Entry stubbing for HR employees), or **Option A** if business urgency requires Gate Entry live first.
5. **Impact of each option:** *Option B* removes employee-lookup rework in Gate Entry; *Option A* strictly matches the literal numbering in Docs 04/05/07.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-025 — Official BALSONS Brand Assets & Legal Naming (`Doc03` §17 #1–#6, `GAP-018`)
1. **What needs to be decided:** Supply/confirm: (1) official BALSONS logo master artwork, (2) light/dark logo variants, (3) `Aptos` / `Arial` font licensing & fallback decision, (4) approved industrial (non-crane-default) photography, (5) official legal entity name for external documents, and (6) final portal icon set.
2. **Why it matters:** `Doc03` §2 & §17 prohibit invented/AI-generated brand assets or depicting BALSONS primarily as a crane supplier.
3. **Available options:** *Option A:* BALSONS supplies master assets prior to Phase 3 UI template freeze. *Option B:* Use clean typographic header (`BALSONS HEAVY LIFT & SHIFT` + `Arial`/`system-ui` fallback) without imagery/external SVG icons until official artwork is supplied.
4. **Recommendation:** **Option A** (with **Option B** only as a clearly tagged interim dev/test placeholder, never production).
5. **Impact of each option:** Ensures 100% brand compliance across all 10 portals before `G3`/`G4`.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**

### OMD-026 — Optional Dark Mode Inclusion Scope (`Doc03` §12)
1. **What needs to be decided:** Confirm whether initial v1.0 portal delivery uses **Premium Light mode only** (`Doc03` default) or includes the optional Dark Mode toggle in initial scope.
2. **Why it matters:** `Doc03` §12 requires dark mode to undergo full contrast, status visibility, input readability, and logo variant testing before release.
3. **Available options:** *Option A:* Deliver **Premium Light** for v1.0 across all 10 workbooks; defer Dark Mode to post-go-live CR. *Option B:* Build and test both Light and Dark themes in Phase 3 Shared UI Components.
4. **Recommendation:** **Option A** (reduces Phase 3/4 UI surface and QA burden while strictly complying with `Doc03` §12).
5. **Impact of each option:** Faster, lower-defect delivery of core operational portals in light mode.
6. **Whether management approval is required:** **Yes — Approval Status: AWAITING APPROVAL.**
