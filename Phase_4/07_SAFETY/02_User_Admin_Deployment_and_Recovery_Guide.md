# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 07 (`07_SAFETY`) — USER, ADMIN, DEPLOYMENT & RECOVERY GUIDE

**Portal:** `PORTAL_07` — `07_SAFETY` (`v1.0.0-saf`)  
**Doc07 Coverage:** Step H Deliverables #2, #3, #8, #9  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. RUNBOOK
1. Seed `11` ID categories (`ARE`..`SFU`) and rules `BHLS-APR-00012..00013` via `SafetySchema.seedSafetyControlMetadata`.
2. Protect `INCIDENT_REGISTER`, `PERMIT_REGISTER`, `TRAINING_REGISTER`, and `SAFETY_AUDIT` via Google Sheets Protected Ranges (`AUTO_DRIVE_PERMISSIONS = OFF`).
3. Push `dist/07_safety` via [link-google-sheets.ps1](../../scripts/link-google-sheets.ps1), run `setupPortalWorkbook()`, configure `MASTER_CONTROL_ID` & `WB_07_SAFETY_ID`, and capture snapshots via `SafetyService.createBackupManifest`.
