# BALSONS ENTERPRISE OPERATING SYSTEM
# INTEGRATION REGISTER & DATA EXCHANGE MATRIX

**Phase:** Phase 5 — Enterprise Cross-Portal Integration  
**Coverage:** `INT-001` through `INT-013` across all `10` workbooks (`00_MASTER_CONTROL`–`09_DOCUMENT_HUB`)  
**Date:** 2026-12-15  

---

## 1. INTEGRATION REGISTER & SOURCE-OF-TRUTH MATRIX

| Interface ID | Source Portal | Target Portal(s) | Authoritative Minimised Payload | Mode | Fail-Closed | Code Implementation | Verification Status |
|---|---|---|---|---|---|---|---|
| **`INT-001`** | `00_MASTER_CONTROL` | `01`–`09` | `USERS`, `ACCESS_GROUPS`, `GROUP_MEMBERS`, `PORTAL_ACCESS_MATRIX`, `ID_CONFIG`, `LOOKUP_MASTER`, `SYSTEM_CONFIG` | `LIVE_READ` | **Yes** | `AccessService`, `IDService`, `ConfigService` | **VERIFIED** (`PH3` + `P5-INT-01`) |
| **`INT-002`** | `02_HR` | `01_GATE_ENTRY` | `EMPLOYEE_ID`, `EMPLOYMENT_STATUS`, `CONTRACTOR_ID`, `COMPLIANCE_STATUS`, `VALID_TO`, active `CONTRACTOR_WORKERS` | `LIVE_READ` | **Yes** | [GateEntryService.gs](../src/portals/01_gate_entry/GateEntryService.gs), [IntegrationService.gs](../src/core/IntegrationService.gs) | **VERIFIED** (`P5-INT-01`, `P5-INT-06`) |
| **`INT-003`** | `02_HR` | `03_PAYROLL` | `EMPLOYEE_ID`, `EMPLOYMENT_STATUS`, `SEPARATION_DATE`, non-PII eligibility | `LIVE_READ` | **Yes** | [PayrollService.gs](../src/portals/03_payroll/PayrollService.gs#L270-L289), [Code.gs](../src/portals/03_payroll/Code.gs) | **VERIFIED** (`P5-INT-02`, `PAY-FUNC-04`) |
| **`INT-004`** | `02_HR` | `04_STORE` | `EMPLOYEE_ID`, active status (blocks issues/tools to separated staff) | `LIVE_READ` | **Yes** | [StoreService.gs](../src/portals/04_store/StoreService.gs), [Code.gs](../src/portals/04_store/Code.gs) | **VERIFIED** (`P5-INT-03`, `ST-FUNC-04`) |
| **`INT-005`** | `02_HR` | `06_OPERATIONS`, `07_SAFETY` | Active `EMPLOYEE_ID` check on Work Orders & Equipment Deployment | `LIVE_READ` | **Yes** | [OperationsService.gs](../src/portals/06_operations/OperationsService.gs#L97-L118) | **VERIFIED** (`P5-INT-04`) |
| **`INT-006`** | `07_SAFETY` | `01_GATE_ENTRY` | `TRAINING_REGISTER` `ELIGIBLE` induction & `EXPIRY_DATE` (direct + `CONTRACTOR_WORKER` rollup) | `LIVE_READ` | **Yes** | [SafetyService.gs](../src/portals/07_safety/SafetyService.gs#L480-L500), [IntegrationService.gs](../src/core/IntegrationService.gs#L154-L240) | **VERIFIED** (`P5-INT-01`, `P5-INT-06`) |
| **`INT-007`** | `04_STORE` | `05_PURCHASE` | Active `ITEM_MASTER` catalogue & current stock availability warning | `LIVE_READ` | No (warning on missing optional stock; FK check on live `storeWb`) | [PurchaseService.gs](../src/portals/05_purchase/PurchaseService.gs#L212-L270), [StoreService.gs](../src/portals/04_store/StoreService.gs) | **VERIFIED** (`P5-INT-03`, `ST-FUNC-07`) |
| **`INT-008`** | `05_PURCHASE` | `04_STORE` | Approved/Issued `PO_ID`, `VENDOR_ID`, line quantities (**commercial quotes excluded**) | `EVENT_PUSH` / `LIVE_READ` | **Yes** | [PurchaseService.gs](../src/portals/05_purchase/PurchaseService.gs#L679-L697), [StoreService.gs](../src/portals/04_store/StoreService.gs#L425-L445) | **VERIFIED** (`P5-INT-03`) |
| **`INT-009`** | `05_PURCHASE` / `04_STORE` | `01_GATE_ENTRY` / `04_STORE` | Approved `PO_ID` inward checks, `MATERIAL_INWARD` GRN FK checks, `GATE_PASS_REGISTER` RGP/NRGP | `EVENT_PUSH` | **Yes** | [GateEntryService.gs](../src/portals/01_gate_entry/GateEntryService.gs#L635-L660), [StoreService.gs](../src/portals/04_store/StoreService.gs#L425-L445) | **VERIFIED** (`P5-INT-03`, `GE-FUNC-05`) |
| **`INT-010`** | `07_SAFETY` <-> `06_OPERATIONS` | Mutual | Active `AREA_MASTER.AREA_ID` for Work Orders; valid `WORK_ORDER_ID` for Permits | `LIVE_READ` | **Yes** | [OperationsService.gs](../src/portals/06_operations/OperationsService.gs), [SafetyService.gs](../src/portals/07_safety/SafetyService.gs) | **VERIFIED** (`P5-INT-04`) |
| **`INT-011`** | `07_SAFETY` | `06_OPERATIONS` | Live `PERMIT_REGISTER` `APPROVED_ACTIVE` status, `AREA_ID` match, `[VALID_FROM, VALID_TO]` | `LIVE_READ` | **Yes** | [OperationsService.gs](../src/portals/06_operations/OperationsService.gs#L123-L146), [IntegrationService.gs](../src/core/IntegrationService.gs) | **VERIFIED** (`P5-INT-04`, `P5-INT-05`) |
| **`INT-012`** | `01`–`07` Portals | `08_REPORTS_MIS` | Aggregated KPI metrics & `PAYROLL_MIS` totals (**zero individual salary/PII**) | `SCHEDULED_BATCH` | Freshness (`STALE`/`PARTIAL` stamp) | [MisService.gs](../src/portals/08_reports_mis/MisService.gs), [BackupService.gs](../src/core/BackupService.gs#L86-L102) | **VERIFIED** (`P5-INT-05`, `P5-INT-06`) |
| **`INT-013`** | `09_DOCUMENT_HUB` | `00`–`08` Portals | `DOCUMENT_ID`, revision status, Drive link health check (**never bypasses RBAC**) | `LIVE_READ` | **Yes** | [DocHubService.gs](../src/portals/09_document_hub/DocHubService.gs#L338-L355), [HRService.gs](../src/portals/02_hr/HRService.gs#L457-L470) | **VERIFIED** (`P5-INT-05`, `DH-FUNC-01`) |
