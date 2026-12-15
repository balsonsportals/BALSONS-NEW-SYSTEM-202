# BALSONS ENTERPRISE OPERATING SYSTEM
# ROLE-SPECIFIC USER GUIDES, PORTAL SOPs & EXCEPTION-HANDLING MANUAL

**Phase:** Phase 7 — User Acceptance & Operational Readiness (`G7`)  
**Target Audience:** All BALSONS Site Operators, Supervisors, Managers, Payroll Officers, Safety Officers, Document Admins & Executive Management  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only (`BHLS` Standard, JTRWF Khordha Context)  
**Date:** 2026-12-15  

---

## 1. SYSTEM LOGIN, BRAND WORKSPACE & ACCESS RULES (`Doc01` / `Doc03`)

1. **Accessing a Portal:** Always open the assigned BALSONS Google Sheet from the central **Enterprise Portal Launcher** inside `00_MASTER_CONTROL` (`BALSONS Master Control -> Open Portal Launcher`) or your bookmarked Google Sheet URL.
2. **Fail-Closed Identity Rule (`SEC-01/02`):** Apps Script verifies your active Google Account email server-side before opening any screen or saving any record. Unregistered, `INACTIVE`, or `SUSPENDED` Google emails are denied (`ERR_AUTH_USER_NOT_REGISTERED`).
3. **Never Edit Protected Sheet Tabs Manually Unless Authorised:** Always perform operational transactions through each portal's **Sidebar** or **Dialog** menu (`BALSONS <Portal> -> Open ...`). Direct manual edits bypass server validation, `BHLS-*` sequential ID generation, anti-self-approval locks, and audit logs.
4. **Universal UI Conventions:**
   - Required inputs are marked with a red asterisk (`*`).
   - Primary buttons are **Teal `#0097B2`** (or **Coral `#E64646`** for critical security/freeze actions); alerts display exact server error messages and Correlation IDs (`CORR-...`) for support tickets.
   - Android / Mobile field users (`01_GATE_ENTRY`, `06_OPERATIONS`, `07_SAFETY`): open the Google Sheet in Chrome Mobile **Desktop Site** mode (or use standard Sheets app link + Desktop browser tab for HTML Sidebars/Modal Dialogs; single-column responsive layout adapts automatically at `<= 600px`).

---

## 2. ROLE-TO-PORTAL QUICK REFERENCE (`11` Groups / `18` Roles)

| Role Code | Group | Primary Portals | Permitted Actions & Operational Scope | Restricted Boundaries |
|---|---|---|---|---|
| `SUPER_ADMIN` (`BHLS-ROL-001`) | `GRP_SUPER_ADMIN` | `00` (plus QA ops except Payroll) | User registration, group/role mapping, IDs, CRs, operational readiness | **Blocked from individual `03_PAYROLL` sheets (`ERR_PERM_PAYROLL_RESTRICTED`)** |
| `MANAGEMENT` (`BHLS-ROL-002`) | `GRP_MANAGEMENT` | `08`, `05` (Tier-2), `00` | Tier-2 PO/CS approvals, Executive MIS dashboards, CR approvals | **Blocked from individual `03_PAYROLL` sheets; aggregate `PAYROLL_MIS` only** |
| `GATE_OPERATOR` (`BHLS-ROL-005`) | `GRP_GATE` | `01_GATE_ENTRY` | Person/visitor/vehicle entry & exit, inward/outward, tool movements | Cannot approve `GATE_EXCEPTION_LOG` or modify `02_HR`/`07_SAFETY` |
| `GATE_SUPERVISOR` (`BHLS-ROL-004`) | `GRP_GATE` | `01_GATE_ENTRY` | All Gate Operator actions + exception resolution & daily summary | Cannot edit HR employee status or safety permit approvals |
| `HR_MANAGER` (`BHLS-ROL-006`) | `GRP_HR` | `02_HR` | Departments, designations, employees, contractors, HR transfers/docs & requests | Non-delete policy (`TRANSFER`/`SEPARATION` only); no `03_PAYROLL` calc access |
| `PAYROLL_OFFICER` (`BHLS-ROL-007`) | `GRP_PAYROLL` | `03_PAYROLL` | Pay periods, salary master, monthly/daily wage calculation, adjustments, payslips | Must be in `GRP_PAYROLL`; cannot approve own payroll adjustments |
| `PAYROLL_APPROVER` (`BHLS-ROL-008`) | `GRP_PAYROLL` | `03_PAYROLL` | Dual-control approval of adjustments & closed monthly/daily pay periods | Must not self-approve own entries (`DISALLOW_SELF_APPROVAL=true`) |
| `STORE_OPERATOR` (`BHLS-ROL-010`) | `GRP_STORE` | `04_STORE` | Receipts, issues, returns, tool issues/returns (`>= 0` stock enforced) | **Strictly blocked from `05_PURCHASE` (`ERR_PERM_SEGREGATION_VIOLATION`)** |
| `STORE_MANAGER` (`BHLS-ROL-009`) | `GRP_STORE` | `04_STORE`, `01` (RGP) | Item/category/location/tool masters, stock recon, dual-control `STOCK_ADJUSTMENTS`, RGP approvals | **Strictly blocked from `05_PURCHASE`** |
| `PURCHASE_MANAGER` (`BHLS-ROL-011`) | `GRP_PURCHASE` | `05_PURCHASE` | Vendors, PR approval, Quotations, CS, PO creation/revisions, deliveries | **Strictly blocked from `04_STORE` custody (`Store != Purchase`)** |
| `OPS_SUPERVISOR` (`BHLS-ROL-013`) | `GRP_OPERATIONS` | `06_OPERATIONS` | Daily shift progress (`DAILY_PROGRESS`), manpower deployment, equipment logs & downtime | Cannot self-approve Work Order release |
| `OPERATIONS_MANAGER` (`BHLS-ROL-012`) | `GRP_OPERATIONS` | `06_OPERATIONS` | Equipment master, Work Orders (blocked without valid `07_SAFETY` PTW when required), WO release | Must hold valid Safety PTW before activating permit-mandatory WOs |
| `SAFETY_OFFICER` (`BHLS-ROL-015`) | `GRP_SAFETY` | `07_SAFETY` | Area inspections, hazards, TBT talks, incidents, training inductions, PPE issues | Cannot self-approve `PERMIT_REGISTER` or verify own CAPA closure |
| `SAFETY_MANAGER` (`BHLS-ROL-014`) | `GRP_SAFETY` | `07_SAFETY` | Dual-control Permit-to-Work (PTW) approvals/suspensions, incident investigation, CAPA sign-off | Cannot modify Operations work progress or HR employment records |
| `REPORTS_USER` (`BHLS-ROL-016`) | `GRP_MIS` | `08_REPORTS_MIS` | View dashboards & aggregate KPIs (`DAILY_GATE_MIS`, `HR_MIS`, `PAYROLL_MIS`, etc.) | Read-only; zero access to underlying transactional portals unless granted |
| `DOCUMENT_ADMIN` (`BHLS-ROL-017`) | `GRP_DOC_HUB` | `09_DOCUMENT_HUB` | Controlled doc registration, revision chains, distribution, expiry tracking, release approval | Drive file sharing permissions remain manually managed by Super Admin |

---

## 3. PORTAL-WISE STANDARD OPERATING PROCEDURES (`00`–`09`)

### SOP-00: `00_MASTER_CONTROL` — Governance, Launcher & User Provisioning
- **Menu:** `BALSONS Master Control -> Open Master Control Sidebar` / `Open Portal Launcher`.
- **Procedure — New User Onboarding:**
  1. Ensure user email is an authorised Google account.
  2. Open **Users** tab -> enter `Google Email`, `Display Name`, select `Primary Portal` -> click **SAVE RECORD** (`mcApi_registerUser`).
  3. Assign logical group (`GROUP_MEMBERS`) & review `PORTAL_ACCESS_MATRIX` (note: adding a `GRP_STORE` user to `GRP_PURCHASE` is automatically blocked).
- **Procedure — Pre-Release Readiness Check:** On the **Dashboard** tab, click **PROD READINESS CHECK** (`mcApi_getOperationalReadinessSnapshot`) to confirm linked workbook Script Properties, `AUTO_DRIVE_PERMISSIONS=OFF`, and any QA sandbox configuration blockers.

### SOP-01: `01_GATE_ENTRY` — Personnel, Contractor, Visitor, Vehicle & Material Control
- **Menu:** `BALSONS Gate Entry -> Open Gate Entry Sidebar` / `Open Quick Mobile Gate Panel`.
- **Daily Shift SOP:**
  1. **Employee Entry/Exit:** Enter `PERSON_ID` (`BHLS-EMP-*`), `ENTRY_TIME`, shift code, and unique idempotency ref -> `recordPersonEntry`. `01_GATE_ENTRY` automatically verifies `ACTIVE` HR status (`INT-002`) and blocks duplicate `INSIDE` punches. Record exit on departure (`EXIT_TIME >= ENTRY_TIME`).
  2. **Contractor Entry (`INT-002` + `INT-006` Fail-Closed):** Run `geApi_syncContractorsLive` (or QA menu setup) so `CONTRACTOR_ELIGIBILITY_CACHE` is current within `GATE_CACHE_MAX_STALE_MINUTES`. Unverified or expired safety clearance blocks entry automatically.
  3. **Material & Tool Outward (`BHLS-GP-*`):** Never allow outward material/tools without an approved `GATE_PASS_REGISTER` (`RGP` or `NRGP`). Store Manager approves `RGP`/`NRGP` for store items (dual control: `REQUESTED_BY !== APPROVED_BY`).
  4. **Overdue RGP Closure:** Daily automated check (`geJob_runDailyOverdueRgpCheck`) flags past-due unreturned RGPs to `OVERDUE` and logs one `GATE_EXCEPTION_LOG` item until return receipt (`INWARD_TIME`) closes the RGP.

### SOP-02: `02_HR` — Workforce Masters, Contractors & Transfers
- **Menu:** `BALSONS HR -> Open HR Portal Sidebar` / `Open HR Request & Approval Dialog`.
- **Procedure:** Maintain `DEPARTMENT_MASTER` & `DESIGNATION_MASTER`, onboard `EMPLOYEE_MASTER` (`BHLS-EMP-*`), onboard `CONTRACTOR_MASTER` & `CONTRACTOR_WORKERS` (`INT-002`), log `EMPLOYMENT_HISTORY` via transfers/promotions/separations (zero row deletion allowed), and verify `EMPLOYEE_DOCUMENTS` references against `09_DOCUMENT_HUB` (`INT-013`). Submit HR lifecycle requests for independent `HR_MANAGER` approval (`BHLS-APR-00004`).

### SOP-03: `03_PAYROLL` — Isolated Salary Structures, Runs & Period Locks
- **Menu:** `BALSONS Payroll -> Open Payroll Sidebar` / `Open Payroll Approval Dialog`.
- **Prerequisite (`OMD-006`):** `PAYROLL_CONFIG` must hold executive/legal-approved keys (`PF_RATE`, `ESIC_RATE`, `PT_AMOUNT`, `TDS_RATE`, `OVERTIME_MULTIPLIER`, `MONTHLY_WORKING_HOURS_PER_DAY`, `ROUNDING_RULE`) before payroll calculation runs.
- **Monthly / Daily-Wage SOP:**
  1. Open `PAY_PERIODS` -> verify period status is `OPEN`.
  2. Verify active employee status via `02_HR` (`INT-003` excludes terminated workers cleanly) and import/verify `ATTENDANCE_INPUT` + `SALARY_MASTER`.
  3. Run Payroll calculation (`DRAFT` -> `CALCULATED` -> `PAYROLL_APPROVER` sign-off on adjustments/period lock). Closed periods lock permanently against edits (`ERR_PAY_PERIOD_CLOSED`).
  4. `BANK_ACCOUNT_MASKED` keeps raw bank numbers masked (`XXXX1234`), and individual salaries never leave `03_PAYROLL`.

### SOP-04: `04_STORE` — Inventory Custody, Opening Stock & Tool Lifecycle
- **Menu:** `BALSONS Store -> Open Store Inventory Sidebar` / `Open Stock Adjustment Approval Dialog`.
- **SOP (`OMD-007` Zero Negative Stock):**
  1. Register `CATEGORY_MASTER`, `LOCATION_MASTER`, `ITEM_MASTER`, and verified `OPENING_STOCK`.
  2. Receive material against approved `05_PURCHASE` POs (`INT-008`) & `01_GATE_ENTRY` Material Inward (`INT-009`).
  3. Issue stock (`STOCK_ISSUES`): server strictly rejects any issue or adjustment that would drop book balance below `0` (`ERR_ST_NEGATIVE_STOCK`).
  4. Physical stock variances go to `STOCK_ADJUSTMENTS` and require a second `STORE_MANAGER` approver (`BHLS-APR-00007`).
  5. Track tools from `TOOL_REGISTER` -> `TOOL_ALLOCATION` -> `TOOL_ISSUE_RETURN` inspection on return.

### SOP-05: `05_PURCHASE` — Vendors, PRs, 3-Quote Comparison & PO Revisions
- **Menu:** `BALSONS Purchase -> Open Purchase Sidebar` / `Open Purchase Approval Dialog`.
- **SOP (`OMD-010`):**
  1. Register active `VENDOR_MASTER` (valid 15-char GSTIN validated server-side).
  2. Raise `PURCHASE_REQUESTS` + `PR_ITEMS` (cross-verifies item codes with `04_STORE.ITEM_MASTER`, `INT-007`). Separate approver signs off PR (`BHLS-APR-00008`).
  3. Capture vendor quotes (`QUOTATION_REGISTER` + Drive file ref). For total value `>= PURCHASE_THREE_QUOTE_THRESHOLD`, system requires `>= 3` quotations before creating `COMPARATIVE_STATEMENT`.
  4. Issue `PURCHASE_ORDERS` (`R0`). Values `>= PURCHASE_TIER2_THRESHOLD` enforce Tier-2 `MANAGEMENT` approval (`BHLS-APR-00010`) before PO issuance. Revisions (`R1`, `R2`...) supersede previous PO revisions immutably.

### SOP-06: `06_OPERATIONS` — Equipment Fleet, Work Orders & Shift Progress
- **Menu:** `BALSONS Operations -> Open Operations Sidebar` / `Open Work Order Approval Dialog`.
- **SOP (`INT-010`/`INT-011`):**
  1. Register fleet/rigging assets in `EQUIPMENT_MASTER` using master-approved `EQUIPMENT_CATEGORY` & `CAPACITY_UNIT` values (`OMD-008`).
  2. Create `WORK_ORDER_REGISTER` linked to an active `07_SAFETY.AREA_MASTER` site (`INT-010`). If `PERMIT_MANDATORY` / high hazard applies, activating or releasing a Work Order **requires an active approved Permit-to-Work (`PERMIT_ID`)** from `07_SAFETY` (`INT-011`, `ERR_SAF_PERMIT_REQUIRED`).
  3. Supervisors record shift `DAILY_PROGRESS`, `MANPOWER_DEPLOYMENT`, `EQUIPMENT_LOG` (hour meters/fuel), and `DOWNTIME_REGISTER`.

### SOP-07: `07_SAFETY` — PTW Approvals, Incidents, CAPA & Training Clearance
- **Menu:** `BALSONS Safety -> Open Safety Sidebar` / `Open PTW & CAPA Approval Dialog`.
- **SOP:**
  1. Maintain `AREA_MASTER`, conduct `SAFETY_INSPECTIONS` & `TOOLBOX_TALKS` (`TBT`), log `HAZARD_REGISTER` and `NEAR_MISS_REGISTER`.
  2. `PERMIT_REGISTER` (`PTW`): Supervisor/Safety Officer requests permit (`APPROVAL_PENDING`); `SAFETY_MANAGER` approves (`APPROVED_ACTIVE`, `BHLS-APR-00012`) or suspends (`SUSPENDED`) on unsafe conditions—immediately halting linked Operations work (`INT-011`).
  3. `INCIDENT_REGISTER` rows are immutable once logged; investigations create `CORRECTIVE_ACTIONS` (`CAPA`) requiring independent verification (`BHLS-APR-00013`) before closure.
  4. `TRAINING_REGISTER` stamps real expiry dates & clearance results consumed fail-closed by Gate Entry (`INT-006`).

### SOP-08: `08_REPORTS_MIS` — Executive Dashboards, Snapshots & Reconciliation
- **Menu:** `BALSONS Reports & MIS -> Open Executive MIS Sidebar` / `Refresh Cross-Portal Snapshots`.
- **SOP (`INT-012`):**
  1. Check the header freshness badge: `LIVE_VERIFIED`, `PARTIAL` (when `DATA_QUALITY_LOG` has open items), or `STALE` (`> 60 min`).
  2. Click **RUN SNAPSHOT EXTRACTION** (`misApi_refreshAllSnapshots`) or allow the hourly trigger (`misJob_runHourlySyncAndReconcile`) to extract aggregate KPIs (`PAYROLL_MIS` contains totals only, zero employee salaries).
  3. Click **RUN RECONCILIATION** (`misApi_runCrossPortalReconciliation`) to detect cross-portal breaks into `DATA_QUALITY_LOG`.

### SOP-09: `09_DOCUMENT_HUB` — Controlled Standards, Revisions & Link Audits
- **Menu:** `BALSONS Document Hub -> Open Document Hub Sidebar` / `Open Document Release Approval Dialog`.
- **SOP (`INT-013`):** Register documents with mandatory Drive File ID and classification (`PUBLIC INTERNAL`, `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED`), obtain independent `DOCUMENT_ADMIN` release approval (`BHLS-APR-00014`), publish superseding revisions rather than overwriting history, monitor `DOCUMENT_EXPIRY`, and flag broken/trashed Drive references via `DOCUMENT_AUDIT`.

---

## 4. END-TO-END BUSINESS PROCESS INSTRUCTIONS (`Doc07` L508)

1. **Contractor Deployment Cycle:** `02_HR` creates Contractor + Workers -> `07_SAFETY` logs induction in `TRAINING_REGISTER` (`ELIGIBLE`) -> `01_GATE_ENTRY` refreshes eligibility cache -> Gate Operator admits worker (`PERSON_ENTRY`).
2. **Procure-to-Pay Receipt Cycle:** `04_STORE` identifies reorder need -> `05_PURCHASE` approves PR -> collects `>= 3` Quotes (above threshold) -> approves CS & PO -> `01_GATE_ENTRY` logs Material Inward against `PO_ID` -> `04_STORE` receives verified stock (`STOCK_RECEIPTS`).
3. **Site Heavy-Lift Execution Cycle:** `07_SAFETY` activates Area + `PTW` (`APPROVED_ACTIVE`) -> `06_OPERATIONS` releases `WORK_ORDER_REGISTER` (`INT-011`) -> Supervisors log shift progress & equipment logs -> close PTW and WO cleanly.
4. **Month-End Payroll & MIS Cycle:** `02_HR` updates active/separated employees -> `03_PAYROLL` calculates (`PAYROLL_CONFIG`) & `PAYROLL_APPROVER` locks period -> `08_REPORTS_MIS` refreshes aggregate `PAYROLL_MIS` totals cleanly without exposing individual salaries.

---

## 5. EXCEPTION-HANDLING & CONTINGENCY INSTRUCTIONS (`Doc07` L509 & `OMD-021`)

| Exception / Block Message | Cause | Immediate Operator Action | Escalation Target |
|---|---|---|---|
| `ERR_AUTH_USER_NOT_REGISTERED` / `ERR_PERM_DENIED` | Account missing or lacks module permission | Confirm Google email logged into Chrome; request Super Admin group/role check in `00_MASTER_CONTROL` | Super Admin (`BHLS-ROL-001`) |
| `ERR_PERM_SEGREGATION_VIOLATION` | Store user accessing Purchase (or vice versa) | Do **not** request dual group membership; hand off action to respective independent Store/Purchase owner | BALSONS Management |
| `ERR_INT_CONTRACTOR_INELIGIBLE` / Stale Cache | Expired contract, missing safety training, or stale sync `> limit` | Keep contractor outside gate; run live contractor sync or verify `02_HR` & `07_SAFETY` records first | Gate Supervisor / HR / Safety |
| `ERR_ST_NEGATIVE_STOCK` | Issue/adjustment exceeds available book balance | Verify pending `STOCK_RECEIPTS` or raise physical `STOCK_RECONCILIATION` variance check | Store Manager (`BHLS-ROL-009`) |
| `ERR_SAF_PERMIT_REQUIRED` / `PTW` Suspended | Missing/expired/suspended Safety Permit on hazardous area WO | Halt site work immediately; obtain valid `APPROVED_ACTIVE` Permit-to-Work in `07_SAFETY` | Safety Manager (`BHLS-ROL-014`) |
| `ERR_WF_SELF_APPROVAL` | Same user tried to create and approve a workflow record | Submit normally and route to a separate qualified approver | Department Approver |
| **Internet Outage at Site Gate (`OMD-021 Option A`)** | Offline connectivity prevents `google.script.run` | Record paper contingency Gate Log timestamps + witness initials. Once online, Gate Supervisor enters delayed records tagged `CONTINGENCY_OFFLINE_ENTRY` with actual entry time (`OVERDUE`/exception check still audited). Never process offline payroll, approvals, or safety permits. | Gate Supervisor + IT Admin |
