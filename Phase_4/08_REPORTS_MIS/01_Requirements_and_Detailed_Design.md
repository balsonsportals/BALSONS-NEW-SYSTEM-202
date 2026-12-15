# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 08 (`08_REPORTS_MIS`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_08` — `08_REPORTS_MIS`  
**Doc07 Coverage:** Steps A & B + Deliverable #1  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. DESIGN CONTROLS
1. **Strict Salary Privacy Isolation (`Doc01` L185, `INT-012`):** `refreshAllSnapshots` extracts ONLY aggregate payroll headcount & gross/deduction/net totals into `PAYROLL_MIS`; zero employee names, employee IDs, or individual net salaries ever enter `08_REPORTS_MIS`.
2. **Genuine Freshness & Sync Reconciliation (`Doc01` L291):** Stamps `LIVE_VERIFIED` / `PARTIAL` / `STALE` via `ReportService.stampMisFreshness`; tracks deduplication and `DEAD_LETTER` sync alerts in `SYNC_REGISTER` & `DATA_QUALITY_LOG`.
3. **`ID_CONFIG` Prefix Isolation:** `SOURCE_REGISTER` uses `ID_CATEGORY: 'MSRC'` with `ID_PREFIX: 'BHLS-SRC'` (`BHLS-SRC-NNN`) preventing PK collision against `04_STORE`'s `'SRC'` (`BHLS-SRC-YY-NNNNN`).
