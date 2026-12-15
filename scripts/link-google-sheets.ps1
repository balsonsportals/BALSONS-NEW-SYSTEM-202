<#
.SYNOPSIS
  Links BALSONS Enterprise OS dist bundles (`00_master_control` through `09_document_hub`)
  to Google Sheets + bound Apps Script projects via `clasp` and pushes Apps Script V8 code.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action BuildOnly
  powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action CreateAndPush -EnvLabel QA
  powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action LinkAndPush -McScriptId "abc" -GeScriptId "def" -HrScriptId "ghi" -PayScriptId "jkl"
#>
param(
  [ValidateSet('BuildOnly', 'LoginCheck', 'CreateAndPush', 'LinkAndPush')]
  [string]$Action = 'BuildOnly',
  [ValidateSet('QA', 'PROD')]
  [string]$EnvLabel = 'QA',
  [switch]$ConfirmProdRelease,
  [string]$McScriptId = '',
  [string]$GeScriptId = '',
  [string]$HrScriptId = '',
  [string]$PayScriptId = '',
  [string]$StoreScriptId = '',
  [string]$PurScriptId = '',
  [string]$OpsScriptId = '',
  [string]$SafScriptId = '',
  [string]$MisScriptId = '',
  [string]$DocScriptId = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$isProd = ($EnvLabel.ToUpper() -eq 'PROD')
$bundleRoot = if ($isProd) { Join-Path $root 'dist_prod' } else { Join-Path $root 'dist' }

if ($isProd -and ($Action -eq 'CreateAndPush' -or $Action -eq 'LinkAndPush')) {
  if (-not $ConfirmProdRelease) {
    throw "REFUSED: Production release disabled without -ConfirmProdRelease switch, signed deploy/prod_config.json, and BALSONS written Gate G8 approval."
  }
}

Write-Host "1. Rebuilding clean Apps Script bundles ($EnvLabel -> $bundleRoot)..." -ForegroundColor Cyan
node "$root\scripts\build-clasp-bundles.js" --env $EnvLabel
if ($LASTEXITCODE -ne 0) { throw "Bundle build failed" }

if ($isProd) {
  node "$root\tests\phase8\run_phase8_tests.js"
  if ($LASTEXITCODE -ne 0) { throw "Phase 8 Production bundle verification failed" }
} else {
  node "$root\tests\clasp_bundle_verify.js"
  if ($LASTEXITCODE -ne 0) { throw "Pure GAS bundle verification failed" }
}

if ($Action -eq 'BuildOnly') {
  Write-Host "Build & GAS verification succeeded. Ready for clasp LoginCheck / CreateAndPush / LinkAndPush." -ForegroundColor Green
  exit 0
}

$claspCmd = Get-Command clasp -ErrorAction SilentlyContinue
if (-not $claspCmd) {
  throw "clasp CLI not found on PATH. Install via: npm install -g @google/clasp"
}

Write-Host "2. Checking clasp authorization..." -ForegroundColor Cyan
$authOut = & clasp show-authorized-user 2>&1
if ($LASTEXITCODE -ne 0 -or ($authOut -match 'not logged in|Unknown user')) {
  Write-Host "Running interactive clasp login (sign in with your BALSONS Google Account)..." -ForegroundColor Yellow
  & clasp login
  if ($LASTEXITCODE -ne 0) { throw "clasp login failed" }
} else {
  Write-Host "Clasp Authorized Output: $authOut" -ForegroundColor Green
}

if ($Action -eq 'LoginCheck') { exit 0 }

$portals = @(
  @{ Key = '00_master_control'; Title = "00_MASTER_CONTROL_$EnvLabel"; ScriptId = $McScriptId },
  @{ Key = '01_gate_entry';     Title = "01_GATE_ENTRY_$EnvLabel";     ScriptId = $GeScriptId },
  @{ Key = '02_hr';             Title = "02_HR_$EnvLabel";             ScriptId = $HrScriptId },
  @{ Key = '03_payroll';        Title = "03_PAYROLL_$EnvLabel";        ScriptId = $PayScriptId },
  @{ Key = '04_store';          Title = "04_STORE_$EnvLabel";          ScriptId = $StoreScriptId },
  @{ Key = '05_purchase';       Title = "05_PURCHASE_$EnvLabel";       ScriptId = $PurScriptId },
  @{ Key = '06_operations';     Title = "06_OPERATIONS_$EnvLabel";     ScriptId = $OpsScriptId },
  @{ Key = '07_safety';         Title = "07_SAFETY_$EnvLabel";         ScriptId = $SafScriptId },
  @{ Key = '08_reports_mis';    Title = "08_REPORTS_MIS_$EnvLabel";    ScriptId = $MisScriptId },
  @{ Key = '09_document_hub';   Title = "09_DOCUMENT_HUB_$EnvLabel";   ScriptId = $DocScriptId }
)

$createdAny = $false
foreach ($p in $portals) {
  $bundleDir = Join-Path $bundleRoot $p.Key
  Push-Location $bundleDir
  try {
    if ($Action -eq 'CreateAndPush') {
      if (Test-Path (Join-Path $bundleDir '.clasp.json')) {
        Write-Host "$($p.Key) already has .clasp.json; pushing to existing project instead of duplicating Sheet..." -ForegroundColor Yellow
      } else {
        Write-Host "Creating Google Sheet + bound Apps Script project '$($p.Title)'..." -ForegroundColor Cyan
        $savedManifest = Get-Content (Join-Path $bundleDir 'appsscript.json') -Raw
        & clasp create --type sheets --title $p.Title --rootDir .
        if ($LASTEXITCODE -ne 0) { throw "clasp create failed for $($p.Key)" }
        # Restore exact BALSONS least-privilege appsscript.json without UTF-8 BOM
        [System.IO.File]::WriteAllText((Join-Path $bundleDir 'appsscript.json'), $savedManifest, [System.Text.UTF8Encoding]::new($false))
        $createdAny = $true
      }
    } elseif ($Action -eq 'LinkAndPush') {
      if (-not $p.ScriptId) {
        Write-Host "Skipping $($p.Key): no ScriptId provided." -ForegroundColor Yellow
        continue
      }
      $claspJson = @{ scriptId = $p.ScriptId; rootDir = '.' } | ConvertTo-Json
      [System.IO.File]::WriteAllText((Join-Path $bundleDir '.clasp.json'), $claspJson, [System.Text.UTF8Encoding]::new($false))
      Write-Host "Linked $($p.Key) -> scriptId=$($p.ScriptId)" -ForegroundColor Cyan
      $createdAny = $true
    }

    Write-Host "Pushing $($p.Key) to Google Apps Script..." -ForegroundColor Cyan
    & clasp push --force
    if ($LASTEXITCODE -ne 0) { throw "clasp push failed for $($p.Key)" }

    Write-Host "Configured project info for $($p.Key):" -ForegroundColor Green
    Get-Content (Join-Path $bundleDir '.clasp.json')
  } finally {
    Pop-Location
  }
}

if ($createdAny) {
  Write-Host "`n2b. Rebuilding & syncing complete 10-workbook ScriptProperties into SetupWorkbookTabs.gs..." -ForegroundColor Cyan
  node "$root\scripts\build-clasp-bundles.js" --env $EnvLabel
  if ($LASTEXITCODE -ne 0) { throw "Second-pass bundle build failed" }
  foreach ($p in $portals) {
    $bundleDir = Join-Path $bundleRoot $p.Key
    if (Test-Path (Join-Path $bundleDir '.clasp.json')) {
      Push-Location $bundleDir
      try {
        & clasp push --force
        if ($LASTEXITCODE -ne 0) { throw "Second-pass clasp push failed for $($p.Key)" }
      } finally { Pop-Location }
    }
  }
}

if ($isProd) {
  Write-Host "`nNext inside each PRODUCTION Google Sheet (start with 00_MASTER_CONTROL_PROD first, then 01 through 09):" -ForegroundColor Cyan
  Write-Host "1. Click BALSONS <Portal> -> 'Admin: Initialize Production Portal' (or run initializeProductionPortal in Apps Script)."
  Write-Host "2. Confirm McApi -> PROD READINESS CHECK reports environment=PROD and productionReadyForG8=true."
} else {
  Write-Host "`nNext inside each Google Sheet (start with 00_MASTER_CONTROL_QA first, then 01 through 09):" -ForegroundColor Cyan
  Write-Host "1. Open menu BALSONS <Portal> -> 'QA Setup: Script Properties & Seed' (or run setupQaEnvironmentAndSeed in Apps Script)."
  Write-Host "2. First run in 00_MASTER_CONTROL_QA writes Script Properties, seeds RBAC/IDs/OMD-008/010 QA configs, and bootstraps Owner Super Admin."
  Write-Host "3. Each subsequent click in 01..09 writes Script Properties, seeds ID_CONFIG + APPROVAL_MATRIX, and populates portal QA configs."
}
