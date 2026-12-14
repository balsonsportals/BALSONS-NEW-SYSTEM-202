# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 3 — ENTERPRISE USER, LOGICAL GROUP, ROLE & APPROVAL AUTHORITY MATRIX

**Phase:** Phase 3 — Enterprise Governance & Security Foundation  
**Target Gate:** G3 — Shared Foundation Approval  
**Status:** APPROVED (Gate `G3` Approved on 2026-12-14 — Resolves Missing `Document 07`)  
**Governing References:** `BHLS-FRD-001` (§4, §7, §8), `BHLS-PSRS-001` (§7), `BAL-MPB-001 v2.0` (§9), `BHLS-MDAD-001` (§5 & §20), `BHLS-MER-001` (§5 Phase 3 Deliverables #1–#2)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. ELEVEN INTERNAL LOGICAL GROUPS (`00_MASTER_CONTROL.ACCESS_GROUPS`)

*Explicitly logical application groups inside Master Control—**NOT Google Groups** and **NOT automatic Google Drive permissions** (`Doc01` §4.2, `Doc02` §7.2).*

| Group ID | Group Code | Official Name | Scope | Default Portal |
|---|---|---|---|---|
| `BHLS-GRP-001` | `GRP_SUPER_ADMIN` | System Administration & Security | Global (`00`–`09`) | `PORTAL_00` |
| `BHLS-GRP-002` | `GRP_MANAGEMENT` | BALSONS Executive Management | Enterprise Non-Payroll (`01`–`02`, `04`–`09`) | `PORTAL_08` |
| `BHLS-GRP-003` | `GRP_GATE` | Gate Security & Movement Control | `01_GATE_ENTRY` | `PORTAL_01` |
| `BHLS-GRP-004` | `GRP_HR` | Human Resources Administration | `02_HR` | `PORTAL_02` |
| `BHLS-GRP-005` | `GRP_PAYROLL` | Restricted Payroll Operations | `03_PAYROLL` *(Isolated)* | `PORTAL_03` |
| `BHLS-GRP-006` | `GRP_STORE` | Inventory, Store & Tool Custody | `04_STORE` *(Mutually exclusive vs Purchase)* | `PORTAL_04` |
| `BHLS-GRP-007` | `GRP_PURCHASE` | Procurement & Vendor Management | `05_PURCHASE` *(Mutually exclusive vs Store)* | `PORTAL_05` |
| `BHLS-GRP-008` | `GRP_OPERATIONS` | Site Operations & Equipment | `06_OPERATIONS` | `PORTAL_06` |
| `BHLS-GRP-009` | `GRP_SAFETY` | Workplace Safety & Permits | `07_SAFETY` | `PORTAL_07` |
| `BHLS-GRP-010` | `GRP_MIS` | Management Information & Reports | `08_REPORTS_MIS` *(Non-individual Payroll)* | `PORTAL_08` |
| `BHLS-GRP-011` | `GRP_DOC_HUB` | Controlled Document Governance | `09_DOCUMENT_HUB` | `PORTAL_09` |

---

## 2. ROLE CATALOGUE (`00_MASTER_CONTROL.ROLES`)

*Unifies the 7 functional tiers (`Doc01` §7) with the 11 operational titles (`Doc04` §9.3) + dual-control Payroll separation.*

| Role ID | Role Code | Tier (`Doc01` §7) | Functional Responsibility & Segregation Constraints |
|---|---|---|---|
| `BHLS-ROL-001` | `SUPER_ADMIN` | 1 (`SUPER-ADMIN`) | Enterprise configuration, user/group provisioning, schema/integration governance, audit inspection (`00_MASTER_CONTROL`). Cannot approve operational payroll/POs unless separately authorised. |
| `BHLS-ROL-002` | `MANAGEMENT` | 2 (`MANAGEMENT`) | Executive dashboards, operational visibility, high-value purchase & CR approvals. **Strictly blocked from viewing individual `03_PAYROLL` salary rows** (`Doc01` L185). |
| `BHLS-ROL-003` | `DEPT_HEAD` | 3 (`Department Head`) | Department-level oversight, PR initiation/review, departmental MIS. |
| `BHLS-ROL-004` | `GATE_SUPERVISOR` | 5 (`Supervisor`) | Gate exception review, RGP overdue resolution, contractor/clearance verification. |
| `BHLS-ROL-005` | `GATE_OPERATOR` | 6 (`Operator`) | Routine employee/visitor/vehicle/material gate logging (`no exception/clearance override`). |
| `BHLS-ROL-006` | `HR_MANAGER` | 4 (`Portal Manager`) | Full `02_HR` master lifecycle, onboarding, transfers, separations, contractor registry. |
| `BHLS-ROL-007` | `PAYROLL_OFFICER` | 4 (`Portal Manager`) | Restricted payroll preparation, attendance verification, calculation, payslip generation. Cannot self-approve own payroll run. |
| `BHLS-ROL-008` | `PAYROLL_APPROVER` | 2 (`MANAGEMENT` Restricted) | Named director/finance approver specifically authorised for `03_PAYROLL` period approval & closing. |
| `BHLS-ROL-009` | `STORE_MANAGER` | 4 (`Portal Manager`) | Full `04_STORE` inventory/tool custody & reconciliations. **Strictly blocked from `05_PURCHASE` approvals/quotes** (`Doc01` L228). |
| `BHLS-ROL-010` | `STORE_OPERATOR` | 6 (`Operator`) | Routine store receipts, issues, returns, and tool check-in/out (`cannot approve stock adjustments`). |
| `BHLS-ROL-011` | `PURCHASE_MANAGER` | 4 (`Portal Manager`) | Full `05_PURCHASE` sourcing, quotations, comparative statements, PO issuance. **Strictly blocked from `04_STORE` stock adjustments/custody**. |
| `BHLS-ROL-012` | `OPERATIONS_MANAGER` | 4 (`Portal Manager`) | `06_OPERATIONS` work orders, equipment/manpower deployment, progress approvals. |
| `BHLS-ROL-013` | `OPS_SUPERVISOR` | 5 (`Supervisor`) | Daily progress, equipment logs, downtime entry (`06_OPERATIONS`). |
| `BHLS-ROL-014` | `SAFETY_MANAGER` | 4 (`Portal Manager`) | Permit-to-Work approvals, incident investigation closure, CAPA verification, safety clearance status (`07_SAFETY`). |
| `BHLS-ROL-015` | `SAFETY_OFFICER` | 5 (`Supervisor`) | Safety inspections, hazard logging, toolbox talks, PPE & training recording (`07_SAFETY`). |
| `BHLS-ROL-016` | `REPORTS_USER` | 7 (`Viewer` / MIS) | Read/refresh authorised `08_REPORTS_MIS` dashboards (`PAYROLL_MIS` aggregate only if explicitly granted). |
| `BHLS-ROL-017` | `DOCUMENT_ADMIN` | 4 (`Portal Manager`) | Document registration, revision control, classification, expiry tracking (`09_DOCUMENT_HUB`). |
| `BHLS-ROL-018` | `VIEWER` | 7 (`Viewer`) | Read-only access to assigned non-sensitive portal summaries (`never 03_PAYROLL`, `02_HR` PII, or `05_PURCHASE` quotes). |

---

## 3. PORTAL-TO-ROLE ACTION PERMISSION MATRIX (`PORTAL_ACCESS_MATRIX`)

*Default policy: **`DENY`**. Only explicit `TRUE` rights listed below are permitted (`V`=View, `C`=Create, `E`=Edit, `S`=Submit, `A`=Approve, `R`=Reject, `X`=Export, `D`=Administer).*

| Role Code | `00` Master Control | `01` Gate Entry | `02` HR | `03` Payroll | `04` Store | `05` Purchase | `06` Operations | `07` Safety | `08` Reports & MIS | `09` Doc Hub |
|---|---|---|---|---|---|---|---|---|---|---|
| `SUPER_ADMIN` | `V,C,E,S,A,R,X,D` | `V,D` | `V,D` *(Config only)* | `D` *(Infra only; salary masked)* | `V,D` | `V,D` | `V,D` | `V,D` | `V,X,D` | `V,D` |
| `MANAGEMENT` | `V` *(Audit/CR)* | `V,X` | `V` *(Summaries)* | **DENY** *(Individual)* | `V,X` | `V,A,R,X` | `V,A,R,X` | `V,A,R,X` | `V,X` | `V,A,R,X` |
| `DEPT_HEAD` | **DENY** | `V` | `V` *(Dept only)* | **DENY** | `V` | `V,C,S` *(PR only)* | `V,C,E,S` | `V` | `V` *(Dept MIS)* | `V` |
| `GATE_SUPERVISOR` | **DENY** | `V,C,E,S,A,R,X` | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(Gate MIS)* | `V` *(Gate SOPs)* |
| `GATE_OPERATOR` | **DENY** | `V,C,S` | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(Gate SOPs)* |
| `HR_MANAGER` | **DENY** | `V` *(Emp entry)* | `V,C,E,S,A,R,X` | **DENY** *(Salary)* | **DENY** | **DENY** | `V` *(Manpower)* | `V` *(Training)* | `V` *(HR MIS)* | `V,C,S` *(HR Docs)* |
| `PAYROLL_OFFICER` | **DENY** | **DENY** | `V` *(Approved ID/name)* | `V,C,E,S,X` | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(Pay MIS)* | `V` *(Pay Docs)* |
| `PAYROLL_APPROVER` | **DENY** | **DENY** | **DENY** | `V,A,R,X` | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(Pay MIS)* | **DENY** |
| `STORE_MANAGER` | **DENY** | `V` *(Inward/RGP)* | **DENY** | **DENY** | `V,C,E,S,A,R,X` | **DENY** *(Quotes/POs)* | `V` *(WOs)* | **DENY** | `V` *(Store MIS)* | `V` *(Store SOPs)* |
| `STORE_OPERATOR` | **DENY** | **DENY** | **DENY** | **DENY** | `V,C,S` | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(Store SOPs)* |
| `PURCHASE_MANAGER` | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** *(Adjust/Custody)* | `V,C,E,S,A,R,X` | **DENY** | **DENY** | `V` *(Pur MIS)* | `V,C,S` *(PO Docs)* |
| `OPERATIONS_MANAGER` | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(Tools)* | `V,C,S` *(PR)* | `V,C,E,S,A,R,X` | `V` *(Permits)* | `V` *(Ops MIS)* | `V` *(Tech Docs)* |
| `OPS_SUPERVISOR` | **DENY** | **DENY** | **DENY** | **DENY** | `V` | **DENY** | `V,C,E,S` | `V,C,S` *(PTW req)* | **DENY** | `V` *(Tech Docs)* |
| `SAFETY_MANAGER` | **DENY** | `V` *(Clearance)* | **DENY** | **DENY** | **DENY** | **DENY** | `V` *(WOs)* | `V,C,E,S,A,R,X` | `V` *(Safety MIS)* | `V,C,S` *(Safety)* |
| `SAFETY_OFFICER` | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | `V` | `V,C,E,S` | **DENY** | `V` *(Safety)* |
| `REPORTS_USER` | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | `V,X` *(Non-Payroll)* | `V` *(Public/Int)* |
| `DOCUMENT_ADMIN` | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | **DENY** | `V,C,E,S,A,R,X` |
| `VIEWER` | **DENY** | `V` *(Assigned)* | **DENY** | **DENY** | `V` *(Assigned)* | **DENY** | `V` *(Assigned)* | `V` *(Assigned)* | `V` *(Assigned)* | `V` *(Public Int)* |

---

## 4. APPROVAL AUTHORITY MATRIX (`00_MASTER_CONTROL.APPROVAL_MATRIX`)

*All workflows enforce `DISALLOW_SELF_APPROVAL = TRUE` and log the 6 mandatory approval fields (`Doc01` §8).*

| Rule ID | Portal | Workflow Type | Step | Value / Scope Condition | Initiating Role(s) | Required Approver Role | Self-Approval Blocked? |
|---|---|---|---|---|---|---|---|
| `BHLS-APR-00001` | `00_MASTER_CONTROL` | `CHANGE_REQUEST` / Schema | 1 | All baseline, schema, or Drive-ACL unlock changes | `SUPER_ADMIN` | `MANAGEMENT` *(BALSONS Owner)* | **Yes** |
| `BHLS-APR-00002` | `01_GATE_ENTRY` | `GATE_EXCEPTION` / Contingency | 1 | Missing exit, overdue RGP, back-dated outage entry | `GATE_OPERATOR` | `GATE_SUPERVISOR` | **Yes** |
| `BHLS-APR-00003` | `01_GATE_ENTRY` | `RGP_NRGP_OUTWARD` | 1 | Outward returnable / non-returnable gate pass | `STORE_OPERATOR` / `OPS_SUPERVISOR` | `STORE_MANAGER` / `OPERATIONS_MANAGER` | **Yes** |
| `BHLS-APR-00004` | `02_HR` | `HR_LIFECYCLE_REQUEST` | 1 | Onboarding, transfer, status change, separation | `HR_MANAGER` / `DEPT_HEAD` | `HR_MANAGER` *(or `MANAGEMENT` for Dept Heads)* | **Yes** |
| `BHLS-APR-00005` | `03_PAYROLL` | `PAYROLL_ADJUSTMENT` | 1 | Manual additions, arrears, recoveries | `PAYROLL_OFFICER` | `PAYROLL_APPROVER` | **Yes** |
| `BHLS-APR-00006` | `03_PAYROLL` | `PAYROLL_PERIOD_CLOSE` | 1 | Monthly / Daily-wage payroll period approval & lock | `PAYROLL_OFFICER` | `PAYROLL_APPROVER` | **Yes** |
| `BHLS-APR-00007` | `04_STORE` | `STOCK_ADJUSTMENT` | 1 | Reconciliation variance or write-off adjustment | `STORE_OPERATOR` | `STORE_MANAGER` | **Yes** |
| `BHLS-APR-00008` | `05_PURCHASE` | `PR_APPROVAL` | 1 | Purchase requisition validation before sourcing | `DEPT_HEAD` / `OPERATIONS_MANAGER` | `PURCHASE_MANAGER` *(Dept Head if self)* | **Yes** |
| `BHLS-APR-00009` | `05_PURCHASE` | `CS_AND_PO_APPROVAL` | 1 | Tier 1 POs (`<=` management threshold `OMD-010`) | `PURCHASE_MANAGER` | `PURCHASE_MANAGER` *(non-self)* / `MANAGEMENT` | **Yes** |
| `BHLS-APR-00010` | `05_PURCHASE` | `CS_AND_PO_APPROVAL` | 2 | Tier 2 High-Value POs (`>` management threshold `OMD-010`) | `PURCHASE_MANAGER` | `MANAGEMENT` | **Yes** |
| `BHLS-APR-00011` | `06_OPERATIONS` | `WORK_ORDER_RELEASE` | 1 | Work order activation & completion closure | `OPS_SUPERVISOR` | `OPERATIONS_MANAGER` | **Yes** |
| `BHLS-APR-00012` | `07_SAFETY` | `PERMIT_TO_WORK` | 1 | Hazardous work permit issuance & closure | `OPS_SUPERVISOR` / `SAFETY_OFFICER` | `SAFETY_MANAGER` | **Yes** |
| `BHLS-APR-00013` | `07_SAFETY` | `INCIDENT_CAPA_CLOSURE` | 1 | Incident investigation & CAPA verification closure | `SAFETY_OFFICER` | `SAFETY_MANAGER` *(+ `MANAGEMENT` if Major/Critical)* | **Yes** |
| `BHLS-APR-00014` | `09_DOCUMENT_HUB` | `DOCUMENT_RELEASE` | 1 | New controlled document or revision approval | `DOCUMENT_ADMIN` / `DEPT_HEAD` | `DOCUMENT_ADMIN` / Portal Owner (`non-self`) | **Yes** |
