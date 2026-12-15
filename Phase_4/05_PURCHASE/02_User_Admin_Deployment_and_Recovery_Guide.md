# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 05 (`05_PURCHASE`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_05` — `05_PURCHASE` (`v1.0.0-pur`)  
**Doc07 Coverage:** Step H Deliverables #2, #3, #8, #9  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. USER, ADMIN & DEPLOYMENT RUNBOOK
1. Seed `11` ID categories & rules `BHLS-APR-00008..00010` via `PurchaseSchema.seedPurchaseControlMetadata(mcWb, actorId)`.
2. Configure `SYSTEM_CONFIG` rows `PURCHASE_THREE_QUOTE_THRESHOLD` and `PURCHASE_TIER2_THRESHOLD` inside `00_MASTER_CONTROL`.
3. Store `05_PURCHASE` inside restricted folder `BALSONS/05_PURCHASE/` (never shared with Store Manager/Operators).
4. Push `dist/05_purchase` via [link-google-sheets.ps1](../../scripts/link-google-sheets.ps1), run `setupPortalWorkbook()`, set `ENV_NAME`, `MASTER_CONTROL_ID`, `WB_05_PURCHASE_ID`, and capture snapshots to `99_BACKUP_ARCHIVE/05_PURCHASE/` via `PurchaseService.createBackupManifest`.
