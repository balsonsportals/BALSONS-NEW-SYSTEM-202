# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 06 (`06_OPERATIONS`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_06` — `06_OPERATIONS` (`v1.0.0-ops`)  
**Doc07 Coverage:** Step H Deliverables #2, #3, #8, #9  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. RUNBOOK
1. Seed `11` ID categories & rule `BHLS-APR-00011` (`WORK_ORDER_RELEASE`) via `OperationsSchema.seedOperationsControlMetadata`.
2. Add BALSONS-approved `EQUIPMENT_CATEGORY` and `CAPACITY_UNIT` entries in `00_MASTER_CONTROL.LOOKUP_MASTER`.
3. Deploy `dist/06_operations`, run `setupPortalWorkbook()`, configure Script Properties (`MASTER_CONTROL_ID`, `WB_02_HR_ID`, `WB_07_SAFETY_ID`, `WB_06_OPERATIONS_ID`), and capture snapshots via `OperationsService.createBackupManifest`.
