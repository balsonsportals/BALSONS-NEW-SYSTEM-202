# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 1 — SECURITY, IDENTITY, RBAC & GOOGLE DRIVE ARCHITECTURE

**Phase:** Phase 1 — Enterprise Architecture & Technical Design  
**Target Gate:** G1 — Enterprise Architecture Approval  
**Status:** APPROVED (Gate `G1` Approved on 2026-12-14; Empirical `ID-TEST-01`–`04` & Role Matrix Due Phase 1/3)  
**Governing References:** `BHLS-FRD-001` (§4, §7, §8), `BHLS-PSRS-001` (§6–§8), `BAL-MPB-001 v2.0` (§9, §11, §17), `BHLS-PGCQAS-001` (§13), `BHLS-MDAD-001` (§5, §17, §20), `Master Prompt` (§4.3, §9, §12)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. IDENTITY & AUTHENTICATION ARCHITECTURE

### 1.1 Account Context & Platform Constraints (`ADR-005`)
- The system **must not assume a paid Google Workspace domain** (`Doc01` §2(9), `Doc02` §3, `Doc04` §9.4).
- Paid-Workspace-only APIs (**Google Groups API**, **Admin SDK Directory API**, domain-wide service-account delegation) are **strictly excluded** from the baseline.
- Because `Session.getActiveUser().getEmail()` in Google Apps Script behaves differently on consumer `@gmail.com` accounts versus Google Workspace accounts (and between simple triggers, installable triggers, container-bound menus/sidebars, and web apps), **identity detection MUST be empirically verified before Phase 3 freezes `IdentityService` (`OMD-014`)**.

### 1.2 Empirical Identity Verification Protocol (Mandatory Pre-Phase-3 Gate)
Before writing production authentication modules, run four controlled sandbox tests using at least two real non-Workspace Google accounts (Owner account + Standard Test Operator account):
1. **`ID-TEST-01` (Bound Sidebar RPC):** Sheet shared explicitly with Editor vs Viewer permissions → invoke `google.script.run` → observe `Session.getActiveUser().getEmail()` and `Session.getTemporaryActiveUserKey()`.
2. **`ID-TEST-02` (Installable `onOpen` / Menu Trigger):** Observe identity exposure under container-bound execution vs installable trigger context.
3. **`ID-TEST-03` (Spreadsheet-Level Permissions):** Verify whether users without Edit permission on a workbook can open or run bound Apps Script sidebars at all (crucial for Viewer/Operator separation).
4. **`ID-TEST-04` (Fallback Evaluation):** If consumer Google Accounts suppress `Session.getActiveUser().getEmail()` in bound scripts, halt (`Doc05` §19 Stop-Work rule) and submit formal options to BALSONS: (a) upgrade operational accounts to Google Workspace Starter, OR (b) use explicitly tested Google OAuth / `userinfo.email` verified token flow approved by Security review. **Never use spreadsheet password cells as authentication (`Doc06` line 237).**

### 1.3 Fail-Closed Identity Policy (`Doc02` §6.2)
Every protected server entrypoint denies execution immediately and logs an `AUDIT_LOG` failure event whenever the resolved user identity is:
- Blank (`""`) or `null`
- Unavailable from the execution context
- Unrecognised (not present in `00_MASTER_CONTROL.USERS`)
- Inactive (`STATUS != 'ACTIVE'`)
- Suspended, locked, or missing verified email linkage

### 1.4 Super Admin Bootstrap & Recovery (`Doc02` §6.3, `Doc05` §13)
1. **Owner-Only Bootstrap:** Initial Super Admin registration runs once from `00_MASTER_CONTROL` by the BALSONS-owned spreadsheet owner account.
2. **Verification & Lock:** Verifies live Google identity, inserts first `SUPER-ADMIN` record in `USERS`, assigns `SUPER-ADMIN` group/role, writes `BOOTSTRAPPED = TRUE` to `ACCESS_CONFIG` / `ScriptProperties`, and logs an immutable `AUDIT_LOG` event.
3. **Bootstrap Disable:** Once `BOOTSTRAPPED = TRUE`, any repeat invocation of the bootstrap routine fails closed (`ERR_PERM_BOOTSTRAP_LOCKED`).
4. **Administrative Recovery:** At least one named backup BALSONS director/owner account must hold documented recovery authority in `USERS` so a single lost account cannot lock out Master Control.

---

## 2. AUTHORISATION & RBAC PERMISSION ARCHITECTURE

### 2.1 Security Guard Pipeline (6-Check Server Enforcement)

```mermaid
flowchart LR
    Req["Public RPC Call"] --> C1["1. Verify Identity (Fail If Blank)"]
    C1 --> C2["2. Verify User Status = ACTIVE"]
    C2 --> C3["3. Verify Portal Access Permitted"]
    C3 --> C4["4. Verify Assigned Logical Group / Role"]
    C4 --> C5["5. Verify Action Permission (View..Administer)"]
    C5 --> C6["6. Verify Record Scope / Dept / Segregation"]
    C6 --> Allow["Execute Service + Audit Log"]
    C1 -->|Fail| Deny["ERR_AUTH_* / ERR_PERM_* + Audit Log"]
    C2 -->|Fail| Deny
    C3 -->|Fail| Deny
    C4 -->|Fail| Deny
    C5 -->|Fail| Deny
    C6 -->|Fail| Deny
```

### 2.2 Unified Group + Role Model Reconciling `Doc01`/`Doc02` & `Doc06` (`OMD-005`)
To bridge `Doc01`/`Doc02` (11 internal logical groups) and `Doc06` (`USERS`/`ROLES`/`PERMISSIONS`/`APPROVAL_MATRIX`) without missing the deferred `Document 07 (User Roles, Access Control & Approval Matrix)` (`GAP-001`), Master Control uses a **unified authorisation structure**:
- **`USERS`:** `USER_ID`, `EMPLOYEE_ID`, `GOOGLE_EMAIL`, `DISPLAY_NAME`, `USER_STATUS` (`ACTIVE`/`INACTIVE`/`SUSPENDED`), `IS_SUPER_ADMIN`, `PRIMARY_PORTAL`.
- **`ACCESS_GROUPS` (11 Internal Logical Groups):** Logical BALSONS groups (e.g., `GRP_SUPER_ADMIN`, `GRP_MANAGEMENT`, `GRP_GATE`, `GRP_HR`, `GRP_PAYROLL`, `GRP_STORE`, `GRP_PURCHASE`, `GRP_OPERATIONS`, `GRP_SAFETY`, `GRP_MIS`, `GRP_DOC_HUB` — exact 11 names finalised in Phase 3 Role Matrix). Explicitly **not Google Groups**.
- **`GROUP_MEMBERS`:** Many-to-many user-to-group assignments (`EFFECTIVE_FROM`, `EFFECTIVE_TO`, `ASSIGNED_BY`).
- **`ROLES` & `PORTAL_ACCESS_MATRIX` (`PERMISSIONS`):** Maps Group + Role (`SUPER-ADMIN`, `MANAGEMENT`, `Department Head`, `Portal Manager`, `Supervisor`, `Operator`, `Viewer` per `Doc01` §7 & `Doc04` §9.3) to explicit boolean action rights per portal & module:
  `CAN_VIEW`, `CAN_CREATE`, `CAN_EDIT`, `CAN_SUBMIT`, `CAN_APPROVE`, `CAN_REJECT`, `CAN_EXPORT`, `CAN_ADMINISTER`.
- **`APPROVAL_MATRIX`:** Defines multi-stage workflow rules (request type, portal, min/max value threshold, required approver role, disallow-self-approval flag).
- **`ACCESS_CONFIG`:** Global security toggles: `DEFAULT_ACCESS = DENY`, `AUTO_DRIVE_PERMISSIONS = OFF`, `DRIVE_ACL_MODE = PREVIEW_ONLY`, `REQUIRE_VERIFIED_IDENTITY = TRUE`.

### 2.3 Hard Segregation & Confidentiality Rules
1. **Default-Deny Policy:** Absence of an explicit `TRUE` permission row results in `DENY`.
2. **Purchase vs Store Segregation (`Doc01` §5.5, `Doc04` §5.5–5.6):** `AccessService` enforces a structural conflict-of-interest check preventing simultaneous assignment of `Store Manager` and `Purchase Manager` approval rights unless an audited, management-approved exception flag is set.
3. **Payroll Isolation (`Doc01` §5.3, `Doc02` §7.3):** `03_PAYROLL` access is denied even for `MANAGEMENT` and `Department Head` roles unless explicitly assigned to the restricted Payroll officer/approver permission set. `08_REPORTS_MIS` never extracts individual salary or bank fields.
4. **No Self-Privilege Escalation:** Users cannot edit `USERS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX`, or `APPROVAL_MATRIX` via UI or sheet edits unless verified as `SUPER-ADMIN`; Drive protection locks those tabs to the sheet-owner account so direct sheet edits by non-owners fail.
5. **Revocation Policy (`Doc02` §7.3):** `AccessService` reads live `USERS` and permission flags (or bypasses cache completely on write/approve/export/admin actions and limits read cache TTL to ≤60 seconds), ensuring deactivation in `USERS` takes effect within seconds.

---

## 3. DATA CLASSIFICATION & WORKBOOK PROTECTION MATRIX

Adopting the 4-tier classification from [Doc06](../Doc06%20BHLS-MDAD-001%20Database%20Architecture%20and%20Data%20Dictionary%20v1.0.md#L860-L882) (§20):

| Classification Tier | Covered Data & Workbooks | Application RBAC Rule | Google Sheets & Drive Protection Rule |
|---|---|---|---|
| **`PUBLIC INTERNAL`** | `PORTAL_REGISTER`, `LOOKUP_MASTER` non-sensitive enums, general company policy metadata | Readable by any active authenticated BALSONS user | Read-only sheets; editing restricted to Super Admin / Doc Admin |
| **`INTERNAL`** | `01_GATE_ENTRY` daily movements, `04_STORE` inventory/tools, `06_OPERATIONS` work logs, `07_SAFETY` inspections/TBTs, `08_REPORTS_MIS` general dashboards, `09_DOCUMENT_HUB` general index | Role-filtered per portal; Viewer/Operator/Supervisor/Manager separation | Workbook shared strictly with authorised portal staff; audit & system tabs locked via Google Sheets Protected Ranges |
| **`CONFIDENTIAL`** | `05_PURCHASE` (`VENDOR_MASTER`, quotations, comparative statements, PO prices), `00_MASTER_CONTROL` security configs & `AUDIT_LOG`, `07_SAFETY` incident investigations | Restricted to authorised procurement, audit, safety, or admin roles; Store Manager blocked from quote comparisons | Separate workbook & Drive folder; zero public links; viewer/editor lists strictly named BALSONS accounts |
| **`RESTRICTED`** | `02_HR` (`EMPLOYEE_MASTER`, personal contacts, disciplinary/exit docs), `03_PAYROLL` (`SALARY_MASTER`, `PAYROLL_REGISTER`, `PAYSLIP_REGISTER`, bank details) | Explicitly named HR / Payroll officers only; zero general management salary visibility | Isolated dedicated workbooks (`02_HR`, `03_PAYROLL`) and isolated Drive folders (`BALSONS/02_HR/`, `BALSONS/03_PAYROLL/`) accessible **only** to named HR/Payroll accounts |

---

## 4. GOOGLE DRIVE DOCUMENT ARCHITECTURE

### 4.1 Folder Hierarchy (`Doc02` §8)
```text
BALSONS/                               (Owner: BALSONS Official Master Account — Restricted Admin Only)
├── 00_MASTER_CONTROL/                 (Config exports, Governance registers, Super Admin only)
├── 01_GATE_ENTRY/                     (Challan scans, Gate pass attachments, Gate docs)
├── 02_HR/                             (RESTRICTED — Employee files, IDs, Offer/Exit docs; HR only)
├── 03_PAYROLL/                        (RESTRICTED — Salary sheets, Payslips, Bank advice; Payroll only)
├── 04_STORE/                          (GRNs, Tool calibration/handover signed slips)
├── 05_PURCHASE/                       (CONFIDENTIAL — Vendor quotes, PO PDFs, Comparative docs)
├── 06_OPERATIONS/                     (Work orders, Equipment fitness certificates, Site logs)
├── 07_SAFETY/                         (Permits, Inspection photos, Incident evidence, Training certs)
├── 08_REPORTS_MIS/                    (Generated PDF/Snapshot MIS archives — non-restricted)
├── 09_DOCUMENT_HUB/                   (Controlled SOPs, Manuals, Standards, Policies by revision)
└── 99_BACKUP_ARCHIVE/                 (RESTRICTED — Scheduled workbook snapshots & annual archives)
```

### 4.2 Drive Governance & File Rules (`Master Prompt` §12)
1. **Separation of Storage & Registry:** Google Drive stores actual files (`PDF`, `JPG`, `PNG`, `DOCX`, `XLSX` — blocked executables/scripts like `.exe`, `.bat`, `.sh`, `.js`, `.html`!). `09_DOCUMENT_HUB` stores metadata and `DRIVE_FILE_ID`.
2. **Upload Constraints (Proposed for `OMD-016`):** Maximum upload size `10 MB` per attachment via HTML Service; standard filename pattern `<RECORD_ID>_<DOC_CATEGORY>_v<REV>.<ext>`.
3. **Link Integrity & Access:** File links must never be set to *"Anyone with the link"*. Opening a file reference passes through `FileService` permission verification; a nightly/on-demand integrity check flags missing/trashed `DRIVE_FILE_ID` objects as broken references (`Doc06` line 723).

### 4.3 Drive Permission Automation Lock (`Doc02` §7.4)
- **Baseline State:** `AUTO_DRIVE_PERMISSIONS = OFF`, `PERMISSION_PREVIEW_MODE = PREVIEW_ONLY`.
- **Mandatory 9-Gate Unlock Checklist before ANY automated `DriveApp.addEditor`/`removeEditor` execution is ever enabled:**
  1. Empirical identity verification passed (`ID-TEST-01`–`04`).
  2. Super Admin bootstrap & recovery verified.
  3. Group/Role membership testing passed.
  4. Portal access matrix tests passed.
  5. Permission preview mode diff verified accurately against manual target state.
  6. Isolated test-folder permission grant verified.
  7. Isolated test-folder permission revocation verified.
  8. Failure & rollback recovery testing passed.
  9. Written BALSONS Management approval signed for enabling Drive ACL automation.
