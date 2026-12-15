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

*All QA workbooks and all `10` Production workbooks below are created and owned under `balsonsportals@gmail.com`.*

| Portal | QA Sheet `parentId` (Verified) | QA Apps Script `scriptId` (Verified) | Production Account Owner (`OMD-020`) | Production Sheet `parentId` & Script `scriptId` (`Live 2026-12-15`) |
|---|---|---|---|---|
| `00_MASTER_CONTROL` | `13YhdzrlHHAYCstw8laTIun8TEvFFJF_sXcAL3gJBfqk` | `1G1z1v6v7etMY8lSmbaX1dL6Tmif5o8UfUb8JlRyhdsOphRlGdY5xsRqX` | `balsonsportals@gmail.com` | Sheet: `1e8-wkh3A-UZLhP62mmLqIb398gkxtz8vlWzNton5PBQ` / Script: `1u9InhxhLwuA2_41_4t36WMrgK9wgttfcIwfcjZQq32HxVCQT0WS12c3f` |
| `01_GATE_ENTRY` | `1z6DRsT_5CFUWtTrOhrZRWn_MBdRujXn5df4fD-ZWKIY` | `1FDdAiXSCyFeDAMtdpD94oYau5mHV-n1CxNG9FgISNcK9yXJVec_EoTZZ` | `balsonsportals@gmail.com` | Sheet: `1STee4rx3VTln-ygS0-RTiHkDE_zTgh5GYJI8VTP7Njg` / Script: `1plFVDl9yocFWDrdB7PZvi-k88nSAJraO02Y8dih9M7uzmpLzQ8MyJDRa` |
| `02_HR` | `1SZPfO0OhvnDcCCu3iyV9KSqS41OZxOwfg0nR2S_0z1A` | `1Z4kpiD4WVqSHETzuVDhYmTSFteIeoKuiaf_si9dmJX4Af2l4i6XSFNRb` | `balsonsportals@gmail.com` | Sheet: `19RZ6TiDXJtR2fHIkDJRKXAMWtWgO2kcRlAYNUHsmHDE` / Script: `13wSXaSfZ5JA9wJXo3vqPTB78iBdv2712smsBnq7OHmiXeRedDhS1_qCE` |
| `03_PAYROLL` | `1l8vDUQePLKoog4j519QTcGbyIF_4xrY8aj82YMX3HS4` | `1RhX2_KdGzwMKHcG8iBZ_9R6crvnV1RdBMwJAeV9TCJbYpK5l33kKMZqI` | `balsonsportals@gmail.com` | Sheet: `1myNTOeZsxTEk0VI96wL8ri_vq2_RnhP3Zb_pWoR1LZc` / Script: `102ivrnARTQAy4S69Xn3NmEKO2FhwvNX-dYq63ISG87onNqAlvf5oTrfC` |
| `04_STORE` | `17grJpuZXCgIo3R6qmds6ggm71yGxSGhCzLY-BJtciTI` | `1jS8Jx00Bdz1g4Ri1DG8pd2hK9-i1qTWuT_0IH8NJPL_zpyMTuZ5wyXPn` | `balsonsportals@gmail.com` | Sheet: `1ATT1llze7aTOVI3CIznJWtD9iofsI2WWaNiyxIQRlWE` / Script: `1hwPwxigWnmaBgpFh1EbwlJMGB2zTTjRHAjRWii24LLtXYfkr8eiW3LyR` |
| `05_PURCHASE` | `13GCqAIaUiYcjjnkL6lHX_gXfG0DjSbq0vPZ2O5V04do` | `1Jwz83kyfimyEM6lE7Dd39O_IJgrKpdY0PUdJgSRWCfCzOmz6tTHheZpa` | `balsonsportals@gmail.com` | Sheet: `1HQ7kELWhweQXQ41hZdfmHOgnWhg0SEAJ8HFe9NWV_SY` / Script: `1A2rFYYiOpheFpMatSeTnLZf_lUcLvHmeZGM-lTZdp7ZtBbLLgbWsp1PX` |
| `06_OPERATIONS` | `16a3-7j1Xgh38Xq8NlBAyuWNbb9aZui6nit4zvrEBr8k` | `1QQcFvshjAtYFY40LbQnK4mYX56xmNPI2XeCOw5Ou6WcHS00qUGkpJumQ` | `balsonsportals@gmail.com` | Sheet: `1RSH8hBvZS2EouWw9JTGxz8-AMPWVyPDmy6onYHyhpdw` / Script: `1OXbqYdPt2u_phvLpDgoKLYfTlwHyTzuld8SNMUxKTGhVvzOJmq5CYfMQ` |
| `07_SAFETY` | `1x1qSxDtBozBgy-TRHdVVa2e6TDfC--1AWteVE1l5MKs` | `1HI8CROog8KbNaT0E8TR1x5AgHgsFT8UEYjiJl-2d_3LpWEsyhtMBq0zH` | `balsonsportals@gmail.com` | Sheet: `1rc1PyJFq4m-bz2OeRwlmbcq-zovEQIJbHGEz37GwUGI` / Script: `1BbF5ZeFXlvGZyMHEP_bb93CBTy3lNvEdHl48GwLcenbupO39hGplTCPq` |
| `08_REPORTS_MIS` | `1iBCc75ENSyGs2bn3-STGv8PGQBa00pCzcTdwvcprxJ0` | `13rStsrCtYEW1E14RCnXhuACYcOM25fB3_Kx89V01FfDFOyaRR2ncV-PW` | `balsonsportals@gmail.com` | Sheet: `1mIUTyuu1ne83l6xcmnxaJq0aBq00i60_Yapa9g6CZyE` / Script: `11TsXpTs_9-M0L_-Apq1XD8rZpCdKrLR482HQo1hV5B6Z6H3Z6HcNE_iP` |
| `09_DOCUMENT_HUB` | `1TJwrNT9XFq790ozKQfswhbZjzfTWmUoItwQePKSEEhI` | `1qzPoCbynTh6scmOIEsGVMA42D47oEPt-vCA0qfCaQByutOtqUTCWd4xb` | `balsonsportals@gmail.com` | Sheet: `17V8cDNAWTiLJULYR0D7CpFqkLgk544wpwiPL0pwuJzI` / Script: `1pwlzHL073TJv-3G_ncB6B5G2r7IG9azyEBPbB_uqFe0DpI9roMB7Gdl1` |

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
