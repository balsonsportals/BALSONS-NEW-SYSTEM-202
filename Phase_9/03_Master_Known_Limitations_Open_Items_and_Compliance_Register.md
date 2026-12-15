# BALSONS ENTERPRISE OPERATING SYSTEM
# MASTER KNOWN LIMITATIONS, OPEN ITEMS & DEFECT COMPLIANCE REGISTER

**Phase:** Phase 9 — Final Handover & Project Closure (`G9`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-15  

---

## 1. PLATFORM CONSTRAINTS & KNOWN SYSTEM LIMITATIONS (`Doc07` §10 / `BHLS-QA-001` §22)

| ID | Domain | Known Constraint / Limitation | Approved Operational Mitigation |
|---|---|---|---|
| **KL-001** | Google Sheets Scale (`TRSK-008`, `OMD-013`) | Google Sheets performance degrades past ~25,000 active transactional rows/tab (`~10M` cell cap per spreadsheet). | Execute annual Financial Year archival of closed `01_GATE_ENTRY` / `04_STORE` / `06_OPERATIONS` rows into read-only `99_BACKUP_ARCHIVE/` preserving all `BHLS-*` IDs (`P6-QA-PERF-01` verified clean at `2,000+` rows). |
| **KL-002** | Google Apps Script Quotas (`TRSK-004`) | Standard free Gmail / Workspace Apps Script enforces 6-min execution limit, daily trigger runtime quota, and `LockService` serialization per sheet (`30s` lock wait). | Batch MIS scans (`INT-012`) cleanly avoid heavy per-cell writes; hourly & daily triggers enforce non-colliding `tryLock` + explicit `DATA_QUALITY_LOG` failure logging. |
| **KL-003** | Consumer `@gmail.com` vs Google Workspace Identity (`OMD-014`) | Interactive `Session.getActiveUser().getEmail()` works inside container-bound sheets once each user grants one-time OAuth permission; time-driven background triggers run with blank active user and rely strictly on `Session.getEffectiveUser()` checked against `USERS`. | Enforced server-side fail-closed check in `IdentityService` & trigger resolvers; BALSONS Admin must install triggers exclusively from an active authorised admin account. |
| **KL-004** | Offline Site Operation (`OMD-021 Option A`) | Apps Script `google.script.run` cannot run without internet access. | Gate operates with physical paper contingency log during internet outages, followed by Supervisor online exception entry; Payroll, approvals, and PTW are strictly blocked offline. |
| **KL-005** | Manual Google Drive Permissions (`OMD-016`) | `AUTO_DRIVE_PERMISSIONS` is locked **`OFF`** to protect confidential/restricted `02_HR` and `03_PAYROLL` files from script bugs. | Super Admin previews ACL diffs via `mcApi_previewDriveAcl` and updates Google Drive sharing manually. |
| **KL-006** | Headless Browser Automation Boundary | Google Sheets wraps Apps Script sidebars/dialogs in cross-site `*.googleusercontent.com` iframes that restrict generic headless/browser agents (`NAVIGATION_BLOCKED`). | Automated VM verification covers V8 logic & HTML/RPC parity (`16` suites); final interactive button clicks & multi-user walkthroughs execute via authorised human users in Chrome/Edge/Android. |
| **KL-007** | Mobile Sheets UI Note (`Doc03` / `TRSK-010`) | Android Google Sheets native app does not natively render Apps Script custom menus & HTML sidebars cleanly. | Mobile operators open the Sheet URL inside Chrome Android using **Desktop Site** mode (templates adapt cleanly at `<= 600px` single-column responsive CSS). |

---

## 2. INTENTIONALLY UNPOPULATED PRE-LIVE ITEMS (`A2` MANAGEMENT DECISION)

Per explicit Management instruction (`2026-12-15`) and fail-closed architecture rules (`Doc04`/`Doc06`), the following production business data items were **not invented** and must be populated by BALSONS inside the `10` newly created `PROD` Sheets before operational use:
1. **`03_PAYROLL_PROD.PAYROLL_CONFIG` (`OMD-006`):** `PF_RATE`, `ESIC_RATE`, `PT_AMOUNT`, `TDS_RATE`, `OVERTIME_MULTIPLIER`, `MONTHLY_WORKING_HOURS_PER_DAY`, `ROUNDING_RULE`, `LEGAL_APPROVED_BY`.
2. **`00_MASTER_CONTROL_PROD.SYSTEM_CONFIG` (`OMD-010`):** `PURCHASE_THREE_QUOTE_THRESHOLD`, `PURCHASE_TIER2_THRESHOLD`.
3. **`07_SAFETY_PROD.SAFETY_CONFIG`:** `PTW_DEFAULT_VALIDITY_HOURS`, `TRAINING_EXPIRY_ALERT_DAYS`, `APPROVED_BY`.
4. **`04_STORE_PROD` (`OMD-007`):** Approved physical inventory `CATEGORY_MASTER`, `ITEM_MASTER`, and verified `OPENING_STOCK` counts.
5. **In-Sheet Day-0 Activation (`Phase_9/02` §3):** Manual run of `Admin: Initialize Production Portal` (`initializeProductionPortal()`), manual OAuth acceptance, Drive folder ACLs, user registration, hourly/daily trigger installation, and Day-0 baseline backups inside the `10` new `PROD` workbooks.

---

## 3. FINAL CONSOLIDATED ENTERPRISE DEFECT CLOSURE LEDGER (`0` OPEN CODE DEFECTS)

| Defect ID | Severity | Portal / Scope | Root Cause | Verification & Resolution | Status |
|---|---|---|---|---|---|
| `MC-DEF-001` | Medium | `00_MASTER_CONTROL` | Launcher draft returned unauthorized URLs | Filtered behind default-deny auth (`MC-FUNC-02`) | **CLOSED** |
| `GE-DEF-001` | High | `01_GATE_ENTRY` | Stale contractor cache defaulted leniently | Fail-closed `verifyFailClosedEligibility` (`GE-FUNC-03`) | **CLOSED** |
| `GE-DEF-002` | Medium | `01_GATE_ENTRY` | Overdue RGP scan duplicated open exceptions | Deduplicated open `GATE_EXCEPTION_LOG` scan (`GE-FUNC-07`) | **CLOSED** |
| `HR-DEF-001` | Medium | `02_HR` | Self-referencing reporting manager allowed | Explicit self-FK block (`HR-FUNC-03`) | **CLOSED** |
| `GEN-DEF-001` | Low | `README.md` | PowerShell appended UTF-16 NUL bytes | Clean UTF-8 re-encoding (`audit_phase0_to_4.js`) | **CLOSED** |
| `ST-DEF-001` | High | `04_STORE` | `isAllowedUom` checked wrong lookup column | Aligned to `LOOKUP_MASTER.DOMAIN`/`CODE` (`ST-FUNC-03`) | **CLOSED** |
| `ST-DEF-002` | Medium | `04_STORE` | Stock adjustment approval lacked inner lock | Wrapped inside `DatabaseService.withLock` (`ST-FUNC-05`) | **CLOSED** |
| `ST-DEF-003` | Medium | `04_STORE` | Audit helper lacked null guard | Added missing sheet guard (`ST-FUNC-01`) | **CLOSED** |
| `OP-DEF-001` | High | `06_OPERATIONS` | `assertApprovedLookup` checked wrong column | Aligned to `LOOKUP_MASTER.DOMAIN`/`CODE` (`OP-FUNC-01`) | **CLOSED** |
| `P5-DEF-001` | High | `IntegrationService` | `syncContractorGateCache` missed `CONTRACTOR_WORKER` safety training | Joined `CONTRACTOR_WORKERS` safety training (`P5-INT-01`) | **CLOSED** |
| `P5-DEF-002` | Critical | `DatabaseService` | Nested `withLock` threw / released outer lock early | Added `activeLockDepth` re-entrancy guard (`P5-INT-01`, `PH3-UNIT-03`) | **CLOSED** |
| `UAT-DEF-001` | High | All `20` HTML UIs | Live Apps Script threw `Malformed HTML content` on unwrapped `ui_client.js.html` | Wrapped CSS/JS partials in `<style>`/`<script>` + updated `includeHtml` across `00`–`09`; verified live on `00_MASTER_CONTROL_QA` Sidebar | **CLOSED (`00` LIVE PASS; `01`–`09` COVERED BY SHARED BUILD)** |
