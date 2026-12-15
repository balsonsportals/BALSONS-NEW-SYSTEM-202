# BALSONS Enterprise Operating System (`BALSONS-NEW-SYSTEM-202`)

**Project Scope:** `d:\BALSONS NEW SYSTEM 2027`  
**Verified Baseline:** All **10 Portals (`00_MASTER_CONTROL` through `09_DOCUMENT_HUB`, `116` sheets)** built and verified across Pure GAS V8 bundles + offline regression suites.

---

## 1. Quick Start — Build Deployable Apps Script Bundles
Generates clean Google Apps Script V8 bundles (`dist/00_master_control` through `dist/09_document_hub`) with zero `require()` runtime calls, HTML Service partials (`tokens.css.html`, `components.css.html`, `ui_client.js.html`), and `setupPortalWorkbook()` initializers:

```powershell
node "d:\BALSONS NEW SYSTEM 2027\scripts\build-clasp-bundles.js"
node "d:\BALSONS NEW SYSTEM 2027\tests\clasp_bundle_verify.js"
```

---

## 2. Link `clasp` to Google Account & Google Sheets
Run from PowerShell inside `d:\BALSONS NEW SYSTEM 2027`:

```powershell
# Option A: Create QA Google Sheets + bound Apps Script projects for unlinked portals (skips existing .clasp.json) and push all 10 bundles:
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action CreateAndPush -EnvLabel QA

# Option B: Link existing Script IDs and push code:
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action LinkAndPush -McScriptId "<MC_ID>" -GeScriptId "<GE_ID>" -HrScriptId "<HR_ID>" -PayScriptId "<PAY_ID>" -StoreScriptId "<ST_ID>" -PurScriptId "<PUR_ID>" -OpsScriptId "<OPS_ID>" -SafScriptId "<SAF_ID>" -MisScriptId "<MIS_ID>" -DocScriptId "<DOC_ID>"
```

After pushing:
1. Open each Google Sheet (start with `00_MASTER_CONTROL`, then `01`–`09`) and click menu **`BALSONS <Portal> -> QA Setup: Script Properties & Seed`** (`setupQaEnvironmentAndSeed()`) once to set `ScriptProperties`, bootstrap Owner Super Admin, seed `ID_CONFIG`/`APPROVAL_MATRIX`/`INTEGRATION_REGISTER`, and initialize QA configs.
2. For Live QA UAT Walkthroughs (`Phase_7`), optionally click **`QA UAT: Seed Sample Test Data`** (`seedQaUatSampleData()`, blocked automatically outside `ENV_NAME=QA`) in order `00`, `02`, `03`, `04`, `05`, `06`, `07`, `09`, `01` and follow [03_Live_UAT_Scripts_Representative_Data_and_Evidence_Book.md](./Phase_7/03_Live_UAT_Scripts_Representative_Data_and_Evidence_Book.md).
3. Verify all `16` suites cleanly offline:
   - `tests/phase3/run_phase3_tests.js` (`22/22`)
   - `tests/portals/00..09/*` (`81/81`)
   - `tests/phase5/run_phase5_tests.js` (`6/6` Integration)
   - `tests/phase6/run_phase6_tests.js` (`7/7` Enterprise QA)
   - `tests/phase7/run_phase7_tests.js` (`5/5` Automation Triggers & Operational Readiness)
   - `tests/phase8/run_phase8_tests.js` (`3/3` Clean `--env PROD` Isolation & Cutover)
   - `tests/clasp_bundle_verify.js` (`10` QA GAS V8 bundles + QA setup/UAT sample verification)

---

## 2b. Controlled Production Deployment (`--env PROD`, Guarded by `-ConfirmProdRelease`)
Copy [deploy/prod_config.example.json](./deploy/prod_config.example.json) to `deploy/prod_config.json` (gitignored), populate executive-signed `OMD-006`/`008`/`010` values, verify `clasp show-authorized-user`, and run:

```powershell
# Build & verify zero-QA-hook dist_prod/ bundles cleanly without touching Google:
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action BuildOnly -EnvLabel PROD

# Provision live PROD workbooks ONLY after written Gate G8 approval:
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action CreateAndPush -EnvLabel PROD -ConfirmProdRelease
```

---

## 3. Private GitHub Remote Sync
`.gitignore` automatically protects `.clasp.json`, `.clasprc.json`, `dist/`, `dist_prod/`, and `deploy/prod_config.json`. Commit & push updates to `origin/main`:

```powershell
cd "d:\BALSONS NEW SYSTEM 2027"
git add -A
git commit -m "BALSONS Enterprise OS: Gate G7 lock, Phase 8 Isolated PROD Cutover Pipeline & Runbooks"
git push origin main
```

---

## 4. Phase Gate & Operational Documentation Index
- **Phases 0–4:** [Phase_0](./Phase_0/05_Assumptions_Risk_and_Project_Status_Registers.md), [Phase_1](./Phase_1/06_Phase0_and_Phase1_Independent_Verification_Report.md), [Phase_2](./Phase_2/01_Master_Database_Architecture_and_Registers.md), [Phase_3](./Phase_3/01_Enterprise_User_Role_and_Approval_Matrix.md), [Phase_4](./Phase_4/00_Phase0_to_Phase4_Verification_Report.md) (`G0`–`G4` **APPROVED**)
- **Phase 5 & 6:** [Phase_5 G5 Report](./Phase_5/00_Phase5_Completion_and_G5_Report.md), [Phase_6 G6 Report](./Phase_6/00_Phase6_Completion_and_G6_Report.md) (`G5`–`G6` **APPROVED**)
- **Phase 7 (Operational Readiness & UAT):** [Phase_7 G7 Report](./Phase_7/00_Phase7_Completion_and_G7_Readiness_Report.md) (`G7` **APPROVED**), [Role User Guides & SOPs](./Phase_7/01_Role_Specific_User_Guides_and_Portal_SOPs.md), [Admin Training & Escalation](./Phase_7/02_Administrator_Training_Support_and_Escalation_Guide.md), [Live UAT Book](./Phase_7/03_Live_UAT_Scripts_Representative_Data_and_Evidence_Book.md), [Deployment & Rollback Plan](./Phase_7/04_Deployment_Checklist_Rollback_Plan_and_Operational_Readiness.md)
- **Phase 8 (Controlled Production Cutover):** [Phase_8 G8 Cutover Readiness Report](./Phase_8/00_Phase8_Cutover_Readiness_and_G8_Approval_Report.md) (`G8` **APPROVED & PROVISIONED**), [Production Cutover Runbook](./Phase_8/01_Production_Cutover_Runbook_and_Config_Spec.md), [Resource Ownership & Rollback Record](./Phase_8/02_Production_Resource_Ownership_Release_and_Rollback_Record.md)
- **Phase 9 (Final Handover & Closure):** [Phase_9 G9 Final Handover Report](./Phase_9/00_Phase9_Final_Handover_and_G9_Closure_Report.md) (`G9` **APPROVED & CLOSED**), [Master Technical Compendium](./Phase_9/01_Master_Technical_Architecture_and_Source_Code_Compendium.md), [Ownership Transfer & Day-0 PROD Activation](./Phase_9/02_Resource_Ownership_Transfer_and_Operations_Handover_Record.md), [Known Limitations & Open Items Register](./Phase_9/03_Master_Known_Limitations_Open_Items_and_Compliance_Register.md)
