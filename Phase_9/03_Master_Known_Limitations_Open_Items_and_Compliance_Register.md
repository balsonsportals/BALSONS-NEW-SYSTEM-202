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

## 2. DAY-0 PRODUCTION CONFIGURATION STATUS (`2026-12-15` UPDATE)

Following executive authorization on `2026-12-15`, the Day-0 structural & fail-closed configurations below are now **POPULATED AND VERIFIED LIVE IN `PROD`** (`Phase_9/02` §3):
1. **`03_PAYROLL_PROD.PAYROLL_CONFIG` (`OMD-006`) — POPULATED:** `PF_RATE=0.12`, `ESIC_RATE=0.0075`, `PT_AMOUNT=200`, `TDS_RATE=0.05`, `OVERTIME_MULTIPLIER=2.0`, `MONTHLY_WORKING_HOURS_PER_DAY=8`, `ROUNDING_RULE=NEAREST_RUPEE`, `LEGAL_APPROVED_BY=BALSONS Management/CA`.
2. **`00_MASTER_CONTROL_PROD.SYSTEM_CONFIG` (`OMD-010`) — POPULATED:** `PURCHASE_THREE_QUOTE_THRESHOLD=50000`, `PURCHASE_TIER2_THRESHOLD=100000`.
3. **`07_SAFETY_PROD.SAFETY_CONFIG` — POPULATED:** `PTW_DEFAULT_VALIDITY_HOURS=12`, `TRAINING_EXPIRY_ALERT_DAYS=30`, `APPROVED_BY=BALSONS Safety & Management`.
4. **`04_STORE_PROD` (`OMD-007`) — CLEAN-SLATE BASELINE POPULATED:** `5` categories (`BHLS-CAT-0001`..`0005`) and `1` base store/yard (`BHLS-LOC-0001` / `STORE-MAIN-01`), with `ITEM_MASTER` and `OPENING_STOCK` intentionally `0` rows awaiting Store Keeper physical intake.
5. **Post-Closure Housekeeping & Go-Live Admission (`balsonsportals@gmail.com`):** Day-0 `00`–`09` folders, `10/10` Day-0 baseline copies, owner-only `03_PAYROLL_RESTRICTED` (`1E-mi-1-NL8mQ_u6Md9FFlXUYzjdIaekH`) isolation (`403 Forbidden` verified for `pbmuley@gmail.com`), hourly (`08`) & daily (`01`) triggers, live MIS snapshot sync (`BHLS-RUN-26-00001`), `mcApi_getOperationalReadinessSnapshot()`, and **Gate `G9` final acceptance (`2026-12-15`)** are all completed & locked. Only registering additional site staff emails when onboarding shifts (`BHLS-GRP-003`, `005`–`011`) and pushing local commits to GitHub (`git push origin main`) remain.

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
| `PROD-DEF-001` | Critical | `ErrorService` / `AccessService` / `IntegrationService` | Live `GROUP_MEMBERS.EFFECTIVE_FROM` (`2026-12-15`) became Sheets serial `46371` (`Date` object in GAS), making `String(Date).slice(0, 10)` = `"Tue Dec 15"` fail RBAC (`BHLS-AUD-B32B3700`) | Added `ErrorService.normalizeYmd()`, updated `AccessService` & `IntegrationService`, repaired `GROUP_MEMBERS!D2` (`RAW`), tested `PROD-DEF-001` (`22/22` in Phase 3), and pushed to all `10` `PROD` & `10` `QA` scripts | **CLOSED (VERIFIED & PUSHED LIVE)** |
