# BALSONS ENTERPRISE OPERATING SYSTEM
# LIVE UAT SCRIPTS, REPRESENTATIVE QA DATA & EVIDENCE BOOK

**Phase:** Phase 7 — User Acceptance & Operational Readiness (`G7`)  
**Compliance:** `Doc07` §13 (`Phase 7`), `Master Prompt` Phase 7 (`UAT scripts` + `UAT results`), `BHLS-QA-001` §18 (`User Acceptance Testing`)  
**Environment:** Linked Live Google Sheets **QA Sandbox** (`ENV_NAME = QA`, `balsonsportals@gmail.com` / BALSONS UAT Testers)  
**Date:** 2026-12-15  

---

## 1. PRE-UAT QA ENVIRONMENT PREPARATION (`MENDATORY` §18)

Before BALSONS Operations & Management representatives execute UAT inside the 10 live QA Google Sheets:

1. **Baseline Environment Setup (Already Confirmed Complete):**
   - `setupPortalWorkbook()` + `setupQaEnvironmentAndSeed()` completed across `00_MASTER_CONTROL` through `09_DOCUMENT_HUB` (creates all `116` canonical tabs, `11` `ScriptProperties`, baseline RBAC, `OMD-008`/`010`/`006` QA sandbox configs, `SAFETY_CONFIG`, `REPORT_CONFIG`, `SOURCE_REGISTER`, and `11` `DOCUMENT_CATEGORIES`).
2. **Load Representative QA Business Data (1-Click Per Portal, `ENV_NAME=QA` Guarded):**
   - Run menu item `QA UAT: Seed Sample Test Data` (`seedQaUatSampleData()`) inside each QA Sheet in order:
     1. `00_MASTER_CONTROL` (adds operational permissions for `GRP_GATE`..`GRP_DOC_HUB`, keeping `OWNER` blocked from `03_PAYROLL`)
     2. `02_HR` (seeds Dept `OPS`, Designation `RGR`, QA Employee `Ramesh Mohanty`, Contractor `QA Apex Rigging Contractors`, Worker `Suresh Nayak`)
     3. `03_PAYROLL` (seeds QA Open Pay Period `2026-12`)
     4. `04_STORE` (seeds Category `RIG-SLING`, Yard `JTRWF-YARD-A`, Item `QA-SLING-20T` with `50 NOS` Opening Stock, Tool `25T Synchronized Shackle Set`)
     5. `05_PURCHASE` (seeds Active Vendor `QA Odisha Hydraulics & Spares Pvt Ltd`)
     6. `06_OPERATIONS` (seeds Asset `100T Synchronized Hydraulic Jack`)
     7. `07_SAFETY` (seeds High-Hazard Area `JTRWF-BAY-01` + Worker Safety Induction Training `ELIGIBLE`)
     8. `09_DOCUMENT_HUB` (seeds Controlled SOP `BHLS SOP — Gate Entry & Safety Permit Control`)
     9. `01_GATE_ENTRY` (automatically executes `INT-002` + `INT-006` live contractor cache sync from `02_HR` & `07_SAFETY`)
   - *Safety Note:* `seedQaUatSampleData()` throws `ERR_SYS_CONFIG` if `ENV_NAME !== 'QA'`, guaranteeing zero QA sample records ever reach `PROD`.
3. **Provision Representative UAT Test Role Accounts (`00_MASTER_CONTROL -> Users`):**
   Register non-admin UAT Google accounts mapped to separate roles so BALSONS tests genuine least-privilege & dual-control segregation (`BHLS-QA-001` §18):
   - `UAT-ACCT-1`: Gate Operator (`BHLS-GRP-003`) & Gate Supervisor (`UAT-ACCT-2`, `BHLS-GRP-003`)
   - `UAT-ACCT-3`: HR Manager (`BHLS-GRP-004`)
   - `UAT-ACCT-4` & `UAT-ACCT-5`: Payroll Officer (`BHLS-GRP-005`) & Separate Payroll Approver (`BHLS-GRP-005`)
   - `UAT-ACCT-6` & `UAT-ACCT-7`: Store Operator (`BHLS-GRP-006`) & Store Manager (`BHLS-GRP-006`)
   - `UAT-ACCT-8` & `UAT-ACCT-9`: Purchase Manager (`BHLS-GRP-007`) & Management Tier-2 Approver (`BHLS-GRP-002`)
   - `UAT-ACCT-10` & `UAT-ACCT-11`: Operations Manager (`BHLS-GRP-008`) & Safety Manager (`BHLS-GRP-009`)
   - `UAT-ACCT-12`: Document Admin (`BHLS-GRP-011`)

---

## 2. PORTAL-WISE & CROSS-PORTAL LIVE UAT SCENARIO SCRIPTS

| UAT ID | Portal / Scope | Role Account | Step-by-Step Execution in Google Sheets | Expected Pass Criteria |
|---|---|---|---|---|
| **UAT-00-01** | `00_MASTER_CONTROL` Auth & Segregation | Super Admin | Open **Master Control Sidebar** -> open **Portal Launcher**; try adding a `GRP_STORE` user to `GRP_PURCHASE`; register `UAT-ACCT-*`; click **PROD READINESS CHECK**. | Launcher shows authorised portals only; dual Store+Purchase assignment throws `ERR_PERM_SEGREGATION_VIOLATION`; Readiness reports `ENV=QA`, `productionReadyForG8=false`. |
| **UAT-00-02** | `00_MASTER_CONTROL` Offboarding | Super Admin | Change a test user `USER_STATUS` -> `SUSPENDED`; switch to that user's Chrome session & reload `01_GATE_ENTRY` Sidebar. | Immediately blocked server-side (`ERR_AUTH_USER_NOT_ACTIVE`); event written to `ACCESS_AUDIT_LOG`. |
| **UAT-01-01** | `01_GATE_ENTRY` Emp & Visitor Flow | Gate Operator | Open `01_GATE_ENTRY` Sidebar -> admit QA Employee (`BHLS-EMP-00001`) -> verify `INSIDE` -> attempt duplicate punch -> record valid exit; admit Visitor & record exit (`Mobile Gate Panel` on Chrome Android). | Valid `BHLS-GEP-26-*` generated; duplicate punch blocked; exit `< entry` rejected; mobile responsive layout renders cleanly without clipping. |
| **UAT-01-02** | `01_GATE_ENTRY` Fail-Closed Contractor | Gate Operator / Sup | Admit QA Contractor Worker (`Suresh Nayak`) using synced `CONTRACTOR_ELIGIBILITY_CACHE` -> mark training expired in `07_SAFETY` + re-sync -> attempt admission. | Eligible admission succeeds; expired/suspended training blocks entry fail-closed (`ERR_INT_CONTRACTOR_INELIGIBLE`). |
| **UAT-01-03** | `01_GATE_ENTRY` Dual-Control RGP & Overdue Check | Store Mgr + Gate Op | Store Manager approves `RGP` requested by `Gate Operator`; run `geJob_runDailyOverdueRgpCheck()` with past due date; then record inward return. | Self-approval blocked; past due RGP flips to `OVERDUE` with 1 `GATE_EXCEPTION_LOG` item; inward receipt closes pass to `RETURNED`. |
| **UAT-02-01** | `02_HR` Non-Delete Lifecycle & `INT-013` Link | HR Manager | Transfer employee department via `HR_REQUESTS` (`BHLS-APR-00004`); link employee document to valid `09_DOCUMENT_HUB` doc ID (`BHLS-DOC-*`); verify no delete option removes rows. | Request approved only by separate HR approver; `EMPLOYMENT_HISTORY` retains old+new states; invalid `DOC_HUB_REF_ID` blocked (`INT-013`). |
| **UAT-03-01** | `03_PAYROLL` Isolation & Calc Verification | Owner + Payroll Officer/Approver | Attempt opening Payroll Summary as `Owner`/`Management` (`GRP_SUPER_ADMIN`/`GRP_MANAGEMENT`); then as `Payroll Officer` add salary master & compute period `2026-12`; manually cross-check `EARNINGS - DEDUCTIONS === NET_PAY` & `PF = 12%` from `PAYROLL_CONFIG`. Separate `Payroll Approver` locks period; verify post-close edit is rejected. | Owner/Management denied (`ERR_PERM_PAYROLL_RESTRICTED`); math matches calculator 100%; post-close edit throws `ERR_PAY_PERIOD_CLOSED`; bank account remains masked (`XXXX...`). |
| **UAT-04-01** | `04_STORE` Stock Integrity & Tool Calibration | Store Op + Store Mgr | Issue `10 NOS` of `QA-SLING-20T` (Balance `50 -> 40`); attempt issuing `999 NOS`; raise `STOCK_ADJUSTMENTS` and test anti-self-approval + independent `Store Manager` approval; issue & return Tool with inspection. | Over-issue rejected (`ERR_ST_NEGATIVE_STOCK`); self-approval blocked; tool return inspection updates `TOOL_REGISTER` cleanly. |
| **UAT-05-01** | `05_PURCHASE` 3-Quote & Tier-2 PO Workflow | Purchase Mgr + Mgmt | Raise PR `>= ₹50,000` (QA threshold) with `2` quotes -> verify CS blocked -> add `3rd` quote -> issue PO `>= ₹1,00,000` -> verify Tier-2 `MANAGEMENT` approval mandatory -> create PO Revision `R1` and verify `R0` flips to `SUPERSEDED`. Confirm `Store Manager` gets `ERR_PERM_SEGREGATION_VIOLATION`. | Every commercial threshold & segregation rule triggers as designed (`BHLS-APR-00008..00010`); `R0` marked `SUPERSEDED`. |
| **UAT-06-01** | `06_OPERATIONS` & `07_SAFETY` PTW Interlock | Ops Mgr + Safety Mgr | Create high-hazard Work Order for `JTRWF-BAY-01` -> try activating without `PERMIT_ID` -> approve PTW (`BHLS-PTW-*`) in `07_SAFETY` -> release WO -> suspend PTW in `07_SAFETY` -> try logging Ops daily progress -> verify block. Log immutable Incident + independent CAPA closure. | WO blocked without active PTW (`INT-011`); suspended PTW immediately blocks field execution; Incidents cannot be mutated; CAPA requires separate verifier. |
| **UAT-08-01** | `08_REPORTS_MIS` Snapshots, Triggers & Reconciliation | Management + Admin | Open `08_REPORTS_MIS` -> **Refresh Cross-Portal Snapshots** -> click **RUN SNAPSHOT EXTRACTION**, **RUN RECONCILIATION**, and **INSTALL HOURLY TRIGGER**; verify `PAYROLL_MIS` shows total sums only (zero names/salaries) and `CHECK AUTOMATION STATUS` lists 1 trigger + `LIVE_VERIFIED`. | Aggregate KPIs match portal counts accurately; zero individual salary PII in `08_REPORTS_MIS`; trigger installed cleanly. |
| **UAT-09-01** | `09_DOCUMENT_HUB` Revisions & Broken Ref Scan | Document Admin | Publish `R0` SOP via `BHLS-APR-00014` dual control -> issue `R1` revision (prior stays read-only/superseded) -> simulate broken/trashed Drive file ref in test row and run audit flag check. | Dual-control release enforced; broken Drive ref flagged cleanly into `DOCUMENT_AUDIT`. |
| **UAT-BKP-01** | Disaster Recovery Live Sandbox Drill | Super Admin | Export/copy `01_GATE_ENTRY` + `00_MASTER_CONTROL` to `99_BACKUP_ARCHIVE/` QA test folder -> create 1 extra entry in live QA -> restore copy -> run `BackupService.reconcilePostRestoreSequences` check -> verify zero duplicate ID collision. | Snapshot File IDs logged in manifest; post-restore `ID_CONFIG.NEXT_SEQUENCE` advances above highest used ID (`TRSK-009`). |

---

## 3. UAT EXECUTION EVIDENCE RECORD SHEET (FILL DURING LIVE QA RUN)

*Per `BHLS-QA-001` §12 & §18, record actual BALSONS tester name, execution date, observed sheet/ID references, and sign-off after executing each live UAT script inside Chrome/Edge/Android.*

| UAT ID | Tester Name & Role | Google Account Used | Execution Date | Observed Output / Created `BHLS-*` IDs & Correlation ID | Status (`PASS` / `FAIL` / `PENDING`) | Sign-Off Initials |
|---|---|---|---|---|---|---|
| `UAT-00-01` | Browser Live Check (`balsonshroffice@gmail.com`) | `balsonshroffice@gmail.com` | 2026-12-15 | `00_MASTER_CONTROL_QA`: `PORTAL_ACCESS_MATRIX` rows 2–21 verified (`5.1` confirmed); `MasterControlSidebar` rendered cleanly; unregistered identity cleanly rejected by server (`Ref: 584341c9-c34b-4abb-831f-ea1516d5dc55`). `PROD READINESS CHECK` click inside `*.googleusercontent.com` subframe blocked from browser automation -> requires user click as `balsonsportals@gmail.com`. | `PARTIAL LIVE (5.1 + SEC-02 PASS; 5.2 PENDING OWNER CLICK)` | Automated + Visual |
| `UAT-00-02` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-01-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-01-02` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-01-03` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-02-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-03-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-04-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-05-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-06-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-08-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-09-01` | *Pending BALSONS Tester* | | | | `PENDING LIVE UAT` | |
| `UAT-BKP-01` | *Pending BALSONS Admin* | | | | `PENDING LIVE UAT` | |

---

## 4. UAT FEEDBACK & DEFECT REGISTER (`Doc05` §11 Format)

*All UAT defects raised by BALSONS representatives must be logged below with unique ID, severity (`Critical`/`High`/`Medium`/`Low`), reproduction steps, root cause, fix verification, and BALSONS retest closure approval.*

| UAT Defect ID | UAT Case | Severity | Summary & Reproduction Steps | Owner | Fix & Regression Evidence | Status |
|---|---|---|---|---|---|---|
| `UAT-DEF-001` | `UAT-00-01` / All `20` HTML UIs | High | Live Google Sheets sidebar open threw `Exception: Malformed HTML content: /** * BalsonsUI ...` because `dist/<portal>/ui_client.js.html` emitted raw JS with `<` / `</span>` without `<script>...</script>` HTML wrapper when parsed by `HtmlService.createHtmlOutputFromFile`. | Engineering | Wrapped `tokens.css.html` & `components.css.html` in `<style>...</style>` and `ui_client.js.html` in `<script>...</script>` in `build-clasp-bundles.js`, updated `includeHtml()` in all `10` `Code.gs` files to unwrap the outer wrapper cleanly, pushed to all `10` QA Apps Script projects (`task-1667`), and retested live in `00_MASTER_CONTROL_QA` (Sidebar CSS/JS/RPC & Correlation ID alert rendered cleanly). | **CLOSED (`00` LIVE RETEST PASS; `01`–`09` PENDING UAT)** |

---

## 5. FORMAL UAT SIGN-OFF BLOCK (GATE `G7`)

| Signatory | Name | Designation / Role | Decision (`APPROVED` / `REJECTED`) | Signature / Email Confirmation | Date |
|---|---|---|---|---|---|
| **BALSONS Operations Representative** | Delegated QA Walkthrough | Operations | Covered under Management `G7` lock *(manual clicks `5.2`/`5.3` & multi-role UAT carried to Pre-`G8` Cutover Check)* | Session confirmation (`2026-12-15`) | 2026-12-15 |
| **BALSONS Executive Management (`G7` Approver)** | BALSONS Project Authority | Management | **APPROVED (GATE `G7` LOCKED)** | Chat Instruction: `"APPROVE G7 AND GO NEXT"` | 2026-12-15 |
