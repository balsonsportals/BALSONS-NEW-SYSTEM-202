# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 06 (`06_OPERATIONS`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_06` — `06_OPERATIONS`  
**Doc07 Coverage:** Steps A & B + Deliverable #1  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. DESIGN CONTROLS
1. **`OMD-008` Configurable Taxonomy:** `EQUIPMENT_CATEGORY` and `CAPACITY_UNIT` validate against active `00_MASTER_CONTROL.LOOKUP_MASTER` rows (`ERR_SYS_CONFIG` fail-closed if unseeded; zero unapproved hardcoded crane types).
2. **`INT-011` Fail-Closed Permit Gate:** `decideWorkOrder(..., TARGET_STATUS='ACTIVE')` blocks starting any `PERMIT_REQUIRED=TRUE` Work Order unless linked `07_SAFETY.PERMIT_REGISTER` permit is `APPROVED_ACTIVE`, matches `AREA_ID`, and falls within `[VALID_FROM, VALID_TO]`.
3. **Meter & Manpower Ranges:** Enforces `END_METER >= START_METER` (server-calculated `RUNNING_HOURS`), `DOWNTIME_END >= DOWNTIME_START`, `HOURS_WORKED` in `(0, 24]`, and `INT-005` active HR employee verification.
