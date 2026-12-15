# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 07 (`07_SAFETY`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_07` — `07_SAFETY`  
**Doc07 Coverage:** Steps A & B + Deliverable #1  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. DESIGN CONTROLS
1. **Permit-to-Work Dual Control (`BHLS-APR-00012`):** `SUBMITTED -> APPROVED_ACTIVE` enforces anti-self-approval via `WorkflowService.processDecision`, validates `VALID_TO > VALID_FROM`, and allows instant `SUSPENDED` lockout blocking `06_OPERATIONS` (`INT-011`).
2. **Immutable Incidents & Mandatory CAPA (`Doc06` L642, `BHLS-APR-00013`):** Incident descriptions remain immutable; `closeIncident` blocks closure until every linked `CORRECTIVE_ACTIONS` row (requiring mandatory `OWNER_EMPLOYEE_ID` + `DUE_DATE`) is `VERIFIED_CLOSED` by an independent safety approver.
3. **Non-Fabricated Clearance Evidence (`Doc01` L270):** `TRAINING_REGISTER` requires valid non-trashed `EVIDENCE_DRIVE_ID` (`ERR_FILE_BROKEN_REF` on missing/trashed files) and powers fail-closed `exportGateClearanceFeed` (`INT-006`).
