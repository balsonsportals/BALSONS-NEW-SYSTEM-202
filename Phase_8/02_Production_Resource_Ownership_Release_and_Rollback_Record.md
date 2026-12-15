# BALSONS ENTERPRISE OPERATING SYSTEM
# PRODUCTION RESOURCE OWNERSHIP, RELEASE MANIFEST & LIVE ROLLBACK RECORD

**Phase:** Phase 8 — Controlled Production Deployment (`G8`)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-15  

---

## 1. RELEASE VERSION & CONFIGURATION MANIFEST

| Artifact | Value / Location | Notes |
|---|---|---|
| **Release Candidate Tag / Commit** | `main` (`2cdf50e` + Phase 8 commit on https://github.com/balsonsportals/BALSONS-NEW-SYSTEM-202.git) | Private BALSONS GitHub repository |
| **Bundle Environment Modes** | `QA` -> `dist/` (UAT helpers) \| `PROD` -> `dist_prod/` (Clean production build) | Strictly isolated outputs (both gitignored) |
| **APPS SCRIPT Runtime / TZ** | `V8`, `Asia/Kolkata`, `STACKDRIVER` logging | Enforced across all `10` `appsscript.json` manifests |
| **Executive Prod Config Spec** | [deploy/prod_config.example.json](../deploy/prod_config.example.json) -> `deploy/prod_config.json` (local gitignored) | Fails closed on any `REPLACE_WITH` placeholder |

---

## 2. VERIFIED QA SANDBOX VS PRODUCTION RESOURCE OWNERSHIP LEDGER

*All QA workbooks below are verified live under `balsonsportals@gmail.com`. Production rows remain `PENDING_G8_AUTH` until BALSONS authorizes live Production creation under `OMD-020`.*

| Portal | QA Sheet `parentId` (Verified) | QA Apps Script `scriptId` (Verified) | Production Account Owner (`OMD-020`) | Production Sheet / Script IDs |
|---|---|---|---|---|
| `00_MASTER_CONTROL` | `13YhdzrlHHAYCstw8laTIun8TEvFFJF_sXcAL3gJBfqk` | `1G1z1v6v7etMY8lSmbaX1dL6Tmif5o8UfUb8JlRyhdsOphRlGdY5xsRqX` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `01_GATE_ENTRY` | `1z6DRsT_5CFUWtTrOhrZRWn_MBdRujXn5df4fD-ZWKIY` | `1FDdAiXSCyFeDAMtdpD94oYau5mHV-n1CxNG9FgISNcK9yXJVec_EoTZZ` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `02_HR` | `1SZPfO0OhvnDcCCu3iyV9KSqS41OZxOwfg0nR2S_0z1A` | `1Z4kpiD4WVqSHETzuVDhYmTSFteIeoKuiaf_si9dmJX4Af2l4i6XSFNRb` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `03_PAYROLL` | `1l8vDUQePLKoog4j519QTcGbyIF_4xrY8aj82YMX3HS4` | `1RhX2_KdGzwMKHcG8iBZ_9R6crvnV1RdBMwJAeV9TCJbYpK5l33kKMZqI` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `04_STORE` | `17grJpuZXCgIo3R6qmds6ggm71yGxSGhCzLY-BJtciTI` | `1jS8Jx00Bdz1g4Ri1DG8pd2hK9-i1qTWuT_0IH8NJPL_zpyMTuZ5wyXPn` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `05_PURCHASE` | `13GCqAIaUiYcjjnkL6lHX_gXfG0DjSbq0vPZ2O5V04do` | `1Jwz83kyfimyEM6lE7Dd39O_IJgrKpdY0PUdJgSRWCfCzOmz6tTHheZpa` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `06_OPERATIONS` | `16a3-7j1Xgh38Xq8NlBAyuWNbb9aZui6nit4zvrEBr8k` | `1QQcFvshjAtYFY40LbQnK4mYX56xmNPI2XeCOw5Ou6WcHS00qUGkpJumQ` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `07_SAFETY` | `1x1qSxDtBozBgy-TRHdVVa2e6TDfC--1AWteVE1l5MKs` | `1HI8CROog8KbNaT0E8TR1x5AgHgsFT8UEYjiJl-2d_3LpWEsyhtMBq0zH` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `08_REPORTS_MIS` | `1iBCc75ENSyGs2bn3-STGv8PGQBa00pCzcTdwvcprxJ0` | `13rStsrCtYEW1E14RCnXhuACYcOM25fB3_Kx89V01FfDFOyaRR2ncV-PW` | *Pending Confirmation* | `PENDING_G8_AUTH` |
| `09_DOCUMENT_HUB` | `1TJwrNT9XFq790ozKQfswhbZjzfTWmUoItwQePKSEEhI` | `1qzPoCbynTh6scmOIEsGVMA42D47oEPt-vCA0qfCaQByutOtqUTCWd4xb` | *Pending Confirmation* | `PENDING_G8_AUTH` |

---

## 3. VENDOR & PLATFORM DEPENDENCY REGISTER (`Master Prompt` L747 / `Doc01` §2)

| Dependency | Role | Commercial / Subscription Tier | Fallback / Ownership Mitigation |
|---|---|---|---|
| **Google Workspace / Google Sheets & Drive** | Workbook storage & native Sheets UI | Standard BALSONS Google Accounts (`@gmail.com` / Workspace optional per `OMD-014`) | Native Drive manual ACLs + daily `99_BACKUP_ARCHIVE/` snapshots |
| **Google Apps Script V8 + `HtmlService` + `LockService` + `ScriptApp`** | Server business logic, triggers & web sidebars | Built into Google Sheets (Zero licence fee) | Offline paper Gate contingency log (`OMD-021 Opt A`) if site internet fails |
| **Git / Private GitHub Repository** | Engineering source version control | BALSONS private repo (`balsonsportals/BALSONS-NEW-SYSTEM-202`) | Local git mirror inside BALSONS admin workstation |
| **`@google/clasp` + Node.js + PowerShell** | Developer/Admin bundle & push tooling | Free open-source dev build tools | Direct Apps Script browser editor remains fallback if CLI unavailable |

---

## 4. DETERMINISTIC LIVE ROLLBACK & CONTINGENCY PROTOCOL (`Doc07` L538)

1. **Application Code Rollback (`<= 5 minutes`):** Check out prior verified commit/tag -> rebuild `node scripts/build-clasp-bundles.js --env PROD` -> verify `tests/phase8/run_phase8_tests.js` -> push targeted portal(s) cleanly via `link-google-sheets.ps1 -Action LinkAndPush -EnvLabel PROD -ConfirmProdRelease`.
2. **Data / Workbook Rollback (`<= 4 hours` RTO):** Stop active triggers (`misApi_removeHourlyTrigger`, `geApi_removeDailyRgpTrigger`) -> open clean recovery copy from `99_BACKUP_ARCHIVE/<DATE>/` -> verify schema via `assert*WorkbookStructure` -> restore verified rows cleanly -> immediately execute `BackupService.reconcilePostRestoreSequences` (`TRSK-009`) on `00_MASTER_CONTROL_PROD.ID_CONFIG` -> re-run `misApi_runCrossPortalReconciliation()`.
3. **Emergency Access Isolation:** Update `USERS.USER_STATUS = 'SUSPENDED'` in `00_MASTER_CONTROL_PROD` (instant server denial) and manually remove user sharing on Google Drive folders & Sheets.
