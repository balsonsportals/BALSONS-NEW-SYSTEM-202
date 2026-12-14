# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 01 (`01_GATE_ENTRY`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_01` — `01_GATE_ENTRY`  
**Doc07 Coverage:** Step H Deliverables #2 (User Guide), #3 (Administrator Guide), and #9 (Deployment & Backup/Recovery Instructions)  
**Version:** `v1.0.0-ge` (QA Baseline Candidate)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. GATE OPERATOR & SUPERVISOR USER GUIDE

### 1.1 Opening Portal 01 Interfaces
1. Open the **`01_GATE_ENTRY`** workbook with your registered active BALSONS Google Account (`GRP_GATE` / authorised portal role).
2. From the menu **`BALSONS Gate Entry`**:
   - **`Open Gate Entry Sidebar`** (`420` px) — full 5-tab workstation for `Muster`, `Person / Visitor`, `Vehicle / Mat.`, `RGP / Tools`, and `Clearance & Ex.`.
   - **`Open Quick Mobile Gate Panel`** (`MobileGateDialog.html`) — single-column touch-friendly panel (`44px+` buttons) for rapid check-out by `BHLS-GEP-*`, `BHLS-VIS-*`, or `BHLS-VEH-*` ID.

### 1.2 Routine Gate Workflows (`GATE_OPERATOR` — `V,C,S`)
- **Employee / Contractor Entry:** Select `Person Type *` (starts blank — no silent default), supply ID/name/purpose (plus `Contractor Company ID` for contractors). Contractor check-ins require a fresh valid entry in `CONTRACTOR_ELIGIBILITY_CACHE` — if expired, stale, or missing, the system blocks entry and displays `[!] Clearance blocked...`. Raise a `GATE_EXCEPTION_LOG` if escalation is needed.
- **Visitor Check-In:** Enter visitor name, company, host person, select `ID Type *`, enter exact 4 alphanumeric characters in `ID Last 4 Chars *`, and purpose (zero photo required by default).
- **Vehicle & Material Inward:** Log vehicle plate, type, driver, and purpose; for incoming materials, log Supplier, Challan/DC number, and summary (optionally referencing `GATE_PASS_ID` to return an open RGP pass).
- **Outward Material / Tool Movement:** Outward dispatches **must** supply an approved `OPEN` `GATE_PASS_ID` (`BHLS-GP-YY-NNNNN`). Tools/equipment outward stay flagged `STORE_ACK_STATUS = PENDING` until verified by Store.
- **Contingency Outage Back-Entry (`OMD-021`):** If site internet fails, record physical entries on the paper gate register, then log `CONTINGENCY_BACK_ENTRY` under `Clearance & Ex.` referencing the paper register page once online so a `GATE_SUPERVISOR` can approve.

### 1.3 Supervisor & Manager Responsibilities (`GATE_SUPERVISOR` / `STORE_MANAGER`)
- **Outward Gate Pass Issue (`BHLS-APR-00003`):** Only `STORE_MANAGER`, `OPERATIONS_MANAGER`, or authorised `PORTAL_01` approvers can approve `RGP`/`NRGP` outward passes via `issueApprovedGatePass` (requester self-approval is blocked).
- **Overdue RGP Scan:** Click `SCAN OVERDUE RGPs` to mark expired open RGP passes `OVERDUE` and raise high-severity alerts in `GATE_EXCEPTION_LOG`.
- **Manual Clearances & Exception Closure (`BHLS-APR-00002`):** Provide mandatory `EVIDENCE_REFERENCE` when verifying manual clearances and mandatory `RESOLUTION_NOTES` when resolving/rejecting exceptions raised by operators.

---

## 2. ADMINISTRATOR SETUP & HARDENING GUIDE

1. **Seed Portal 01 Metadata in `00_MASTER_CONTROL`:**
   - Once from `SUPER_ADMIN`, run `GateEntrySchema.seedGateControlMetadata(mcWb, actorUserId)` to idempotently add all 12 Gate ID categories (`GEP`..`GDS`) to `00.ID_CONFIG` and approval rules `BHLS-APR-00002` / `BHLS-APR-00003` to `00.APPROVAL_MATRIX`.
2. **Assign Gate Group & Permissions in Master Control:**
   - Assign Gate operators and supervisors to `BHLS-GRP-003` (`GRP_GATE`).
   - Grant `BHLS-ROL-005` (`GATE_OPERATOR`) `VIEW, CREATE, SUBMIT` on `PERSON_ENTRY`, `VISITOR_REGISTER`, `VEHICLE_REGISTER`, `MATERIAL_INWARD`, `MATERIAL_OUTWARD`, `TOOL_EQUIPMENT_MOVEMENT`, `GATE_EXCEPTION_LOG`, and `GATE_DAILY_SUMMARY` (**omit `APPROVE`, `REJECT`, `EDIT`, `ADMINISTER`**, and omit `CONTRACTOR_ELIGIBILITY_CACHE` write access).
   - Grant `BHLS-ROL-004` (`GATE_SUPERVISOR`) `VIEW, CREATE, EDIT, SUBMIT, APPROVE, REJECT, EXPORT` on `PORTAL_01`.
   - Grant `BHLS-ROL-009` (`STORE_MANAGER`) `VIEW, APPROVE, REJECT` on `PORTAL_01 / GATE_PASS_REGISTER` (RGP/NRGP outward pass sign-off).
3. **Google Sheets Protected Ranges (`RSK-002`):**
   - Protect `CONTRACTOR_ELIGIBILITY_CACHE`, `CLEARANCE_REGISTER`, `GATE_PASS_REGISTER`, `GATE_EXCEPTION_LOG`, and `GATE_DAILY_SUMMARY` on `01_GATE_ENTRY` against direct cell editing by operators so all writes pass server validation and audit logging.

---

## 3. DEPLOYMENT INSTRUCTIONS (`clasp` / QA & PROD)

1. Provision an isolated workbook `01_GATE_ENTRY_QA` inside `BALSONS_QA/` using a BALSONS-owned Google Account, containing the exact 12 tabs matching `GateEntrySchema.GATE_ENTRY_HEADERS`.
2. Prepare the deployment bundle containing:
   - All `14` shared files from `src/core/*.gs`
   - Shared UI assets (`tokens.css.html`, `components.css.html`, `ui_client.js.html` matching `includeHtml(...)` calls in staging)
   - Portal 01 files from `src/portals/01_gate_entry/`: `GateEntrySchema.gs`, `GateEntryService.gs`, `Code.gs`, `GateEntrySidebar.html`, `MobileGateDialog.html`, and `appsscript.json`.
3. Copy `.clasp.json.example` to `.clasp.json` (excluded from Git) with the QA bound `scriptId` and push via `clasp push --force`.
4. In Apps Script **Project Settings -> Script Properties**, set:
   - `ENV_NAME` = `QA`
   - `MASTER_CONTROL_ID` = `<QA_00_MASTER_CONTROL_SPREADSHEET_ID>`
   - `WB_01_GATE_ENTRY_ID` = `<QA_01_GATE_ENTRY_SPREADSHEET_ID>`
5. Reload `01_GATE_ENTRY_QA`, confirm the **`BALSONS Gate Entry`** menu loads, run `GateEntrySchema.seedGateControlMetadata` from Master Control, and execute Live Sandbox UAT (`LIVE-GE-01`..`05`) including Android Chrome vs Sheets App check (`ASM-006`).

---

## 4. BACKUP & RECOVERY GUIDE (`TRSK-009`)

1. Copy `01_GATE_ENTRY` daily (twice daily recommended in `OMD-018`) to `BALSONS/99_BACKUP_ARCHIVE/01_GATE_ENTRY/` and record `GateEntryService.createBackupManifest(mcWb, gateWb, ctx, snapshotFileId)` (`RESTORE_UNTESTED` until verified).
2. **Restoring After Incident (`TRSK-009`):** Before reopening Gate Entry after any snapshot restore, inspect maximum numeric suffixes across all 12 Gate tables (`GEP`, `VIS`, `CEC`, `GCL`, `VEH`, `MIN`, `MOT`, `GP`, `GTM`, `CLR`, `GEX`, `GDS`) and invoke `BackupService.reconcilePostRestoreSequences(...)` so `00_MASTER_CONTROL.ID_CONFIG.NEXT_SEQUENCE` advances past every previously issued Gate ID.
