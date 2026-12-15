# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 04 (`04_STORE`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_04` — `04_STORE`  
**Doc07 Coverage:** Step H Deliverables #2 (User Guide), #3 (Administrator Guide), and #8–#9 (Deployment & Backup/Recovery Instructions)  
**Version:** `v1.0.0-st` (QA Baseline Candidate)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. STORE OPERATOR & STORE MANAGER USER GUIDE

1. **Accessing Portal 04:** Open `04_STORE` from a `GRP_STORE` account (`STORE_OPERATOR` or `STORE_MANAGER`), then choose **`BALSONS Store`** menu:
   - **`Open Store Workbench`** (`420` px sidebar) — Category/Item registration, Receipts, Issues (`INT-004` checked), Tool Custody & Returns, Physical Reconciliation, and Search.
   - **`Open Store Manager Console`** (`StoreApprovalDialog.html`) — Authorised `STORE_MANAGER` dual-control Stock Adjustment approvals (`BHLS-APR-00007`) and Repair/Inspection clearance.
2. **Stock & Tool Operating Rules (`OMD-007` Option A):**
   - Never modify derived stock levels manually: ledger balances compute automatically from Opening + Receipts + `USABLE` Returns - Issues +/- Approved Active Adjustments.
   - Negative stock is **strictly blocked everywhere** (`ERR_VAL_RANGE`). Record valid Receipts or Opening Stock before issuing consumables/spares.
   - Damaged/Scrap stock returns are recorded for traceability without adding unusable quantities back into available inventory.
   - Tool returns require `RETURN_CONDITION`, `INSPECTION_STATUS`, and `INSPECTED_BY`; tools marked `DAMAGED`, `MISSING_PARTS`, or `FAILED_REPAIR` automatically lock in `UNDER_REPAIR` until cleared in the Store Manager Console.

---

## 2. ADMINISTRATOR & SEGREGATION GUIDE (`SEC-05`)

1. **Seed Control Metadata in `00_MASTER_CONTROL`:** Execute `StoreSchema.seedStoreControlMetadata(mcWb, actorUserId)` once to register all `13` `ID_CONFIG` prefixes (`ITM`..`SAU`) and `BHLS-APR-00007`.
2. **Purchase ≠ Store Separation (`Doc01` L228):**
   - Never assign `PURCHASE_MANAGER` (`BHLS-GRP-007`) to `GRP_STORE` (`BHLS-GRP-006`) or grant custody/adjustment permissions on `PORTAL_04`.
   - Store `04_STORE` inside `BALSONS/04_STORE/` separately from `BALSONS/05_PURCHASE/`, and lock `OPENING_STOCK`, `STOCK_ADJUSTMENTS`, and `STORE_AUDIT` via Google Sheets Protected Ranges (`AUTO_DRIVE_PERMISSIONS = OFF`).

---

## 3. DEPLOYMENT (`clasp` / QA & PROD) & BACKUP RECOVERY (`TRSK-009`)

1. Rebuild bundles: `node "d:\BALSONS NEW SYSTEM 2027\scripts\build-clasp-bundles.js"` and verify `node "d:\BALSONS NEW SYSTEM 2027\tests\clasp_bundle_verify.js"`.
2. Push `dist/04_store/` to Google Apps Script (`clasp create --type sheets --title 04_STORE_QA --rootDir .` or via [link-google-sheets.ps1](../../scripts/link-google-sheets.ps1)).
3. Run `setupPortalWorkbook()` once inside `04_STORE_QA` to build all 13 canonical tabs and headers, then configure Script Properties: `ENV_NAME=QA`, `MASTER_CONTROL_ID`, `WB_02_HR_ID`, and `WB_04_STORE_ID`.
4. **Backup & Restore:** Capture snapshots in `99_BACKUP_ARCHIVE/04_STORE/` via `StoreService.createBackupManifest` (`RESTORE_UNTESTED` until DR verified) and reconcile `ID_CONFIG` (`ITM`..`SAU`) post-restore per `TRSK-009`.
