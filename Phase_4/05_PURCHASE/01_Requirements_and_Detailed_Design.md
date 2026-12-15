# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 05 (`05_PURCHASE`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_05` — `05_PURCHASE` (`CONFIDENTIAL` Domain)  
**Doc07 Coverage:** Steps A & B + Deliverable #1  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. ARCHITECTURAL & GOVERNANCE CONTROLS
1. **Store ≠ Purchase Segregation (`Doc01` L228, `SEC-05`):** `authorizePur` blocks any `GRP_STORE` member (`ERR_PERM_SEGREGATION_VIOLATION`) from reading or mutating Purchase quotes, comparative statements, or POs.
2. **`OMD-010` Configurable Threshold Engine:** Zero hardcoded rupee thresholds. `resolvePurchaseThresholds(mcWb)` reads `PURCHASE_THREE_QUOTE_THRESHOLD` & `PURCHASE_TIER2_THRESHOLD` from `00_MASTER_CONTROL.SYSTEM_CONFIG` and fails closed (`ERR_SYS_CONFIG`) if unconfigured.
3. **Immutable Revisions (`Doc06` L549):** `revisePurchaseOrder` creates a new `PO_ID` (`REVISION_NO + 1`, `PARENT_PO_ID = oldPoId`) and transitions the prior PO immutably to `SUPERSEDED`.
4. **Minimised `INT-008` Feed:** `exportApprovedPoFeedForStore` omits comparative quotes/rates and exports only approved delivery expectations (`PO_ID`, `VENDOR_ID`, `EXPECTED_DELIVERY_DATE`, quantities).
