# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 09 (`09_DOCUMENT_HUB`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_09` — `09_DOCUMENT_HUB` (`v1.0.0-dh`)  
**Doc07 Coverage:** Step H Deliverables #2, #3, #8, #9  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. RUNBOOK
1. Seed `8` ID categories (`DOC`..`DAU`) and rule `BHLS-APR-00014` (`DOCUMENT_RELEASE`) via `DocHubSchema.seedDocHubControlMetadata`.
2. Protect `DOCUMENT_REVISIONS` & `DOCUMENT_AUDIT` (7-col append-only) via Google Sheets Protected Ranges; manage physical folder permissions inside `BALSONS/` manually while `AUTO_DRIVE_PERMISSIONS = OFF`.
3. Deploy `dist/09_document_hub` via [link-google-sheets.ps1](../../scripts/link-google-sheets.ps1), run `setupPortalWorkbook()`, configure `MASTER_CONTROL_ID` + `WB_09_DOCUMENT_HUB_ID`, and capture snapshots via `DocHubService.createBackupManifest`.
