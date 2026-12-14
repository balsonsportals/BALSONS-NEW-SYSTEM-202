# BALSONS Enterprise Operating System — Git + Clasp + Google Sheets Setup

**Project Scope:** `d:\BALSONS NEW SYSTEM 2027`  
**Paused After Portal:** `02_HR` (`00_MASTER_CONTROL` & `01_GATE_ENTRY` Approved at `G4`; `02_HR` Awaiting `G4`; `03_PAYROLL`–`09_DOCUMENT_HUB` `NOT STARTED`)

---

## 1. Quick Start — Build Deployable Apps Script Bundles
Generates clean Google Apps Script V8 bundles (`dist/00_master_control`, `dist/01_gate_entry`, `dist/02_hr`) with zero `require()` runtime calls, converted HTML Service partials (`tokens.css.html`, `components.css.html`, `ui_client.js.html`), and one-click `setupPortalWorkbook()` sheet initializers:

```powershell
node "d:\BALSONS NEW SYSTEM 2027\scripts\build-clasp-bundles.js"
node "d:\BALSONS NEW SYSTEM 2027\tests\clasp_bundle_verify.js"
```

---

## 2. Link `clasp` to Google Account & Google Sheets
Run the helper script from PowerShell inside `d:\BALSONS NEW SYSTEM 2027`:

```powershell
# Option A: Create 3 brand-new QA Google Sheets + bound Apps Script projects in your logged-in Google Drive and push code:
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action CreateAndPush -EnvLabel QA

# Option B: Link to 3 existing Google Sheets Script IDs and push code:
powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action LinkAndPush -McScriptId "<MC_SCRIPT_ID>" -GeScriptId "<GE_SCRIPT_ID>" -HrScriptId "<HR_SCRIPT_ID>"
```

After pushing:
1. Open each bound Apps Script project -> **Run `setupPortalWorkbook`** once to create all canonical Row-1 headers cleanly (`16` tabs in `00_MASTER_CONTROL`, `12` in `01_GATE_ENTRY`, `11` in `02_HR`).
2. Under **Project Settings -> Script Properties**, set:
   - `ENV_NAME` = `QA`
   - `MASTER_CONTROL_ID` = `<00_MASTER_CONTROL Google Sheet URL ID>` (in ALL 3 workbooks)
   - `WB_01_GATE_ENTRY_ID` = `<01_GATE_ENTRY Google Sheet URL ID>`
   - `WB_02_HR_ID` = `<02_HR Google Sheet URL ID>`
3. In `00_MASTER_CONTROL`, run `MasterControlService.seedBaselineData(SpreadsheetApp.getActiveSpreadsheet())` and then `mcApi_bootstrapSuperAdmin({ DISPLAY_NAME: '<Your Name>' })` from the spreadsheet Owner account.

---

## 3. Link Private GitHub Remote
`.gitignore` automatically protects `.clasp.json`, `.clasprc.json`, and `dist/`. To link this local Git repo to your private BALSONS GitHub repository:

```powershell
cd "d:\BALSONS NEW SYSTEM 2027"
git config user.name "<Your Name>"
git config user.email "<your-email@example.com>"
git add -A
git commit -m "BALSONS Enterprise OS baseline: Phases 0-3 + Portals 00-02 + clasp/git setup"
git remote add origin "<YOUR_PRIVATE_GITHUB_REPO_URL>"
git push -u origin main
```
