# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 08 (`08_REPORTS_MIS`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_08` — `08_REPORTS_MIS` (`v1.0.0-mis`)  
**Doc07 Coverage:** Step H Deliverables #2, #3, #8, #9  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. RUNBOOK
1. Seed `13` ID categories (`RPT`, `MSRC`, `EVT`..`DQ`) via `MisSchema.seedMisControlMetadata`.
2. Enforce read-only Drive/Protected Range locks across all 13 tabs (`Doc04` L506) — only `MisService` / scheduled Apps Script batch runs write snapshot rows.
3. Deploy `dist/08_reports_mis`, run `setupPortalWorkbook()`, set `MASTER_CONTROL_ID` + `WB_01..WB_08_ID` Script Properties, and snapshot via `MisService.createBackupManifest`.
