<#
.SYNOPSIS
  Links BALSONS Enterprise OS dist bundles (`00_master_control`, `01_gate_entry`, `02_hr`)
  to Google Sheets + bound Apps Script projects via `clasp` and pushes Apps Script V8 code.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action BuildOnly
  powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action CreateAndPush -EnvLabel QA
  powershell -ExecutionPolicy Bypass -File "d:\BALSONS NEW SYSTEM 2027\scripts\link-google-sheets.ps1" -Action LinkAndPush -McScriptId "abc" -GeScriptId "def" -HrScriptId "ghi"
#>
param(
  [ValidateSet('BuildOnly', 'LoginCheck', 'CreateAndPush', 'LinkAndPush')]
  [string]$Action = 'BuildOnly',
  [string]$EnvLabel = 'QA',
  [string]$McScriptId = '',
  [string]$GeScriptId = '',
  [string]$HrScriptId = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Write-Host "1. Rebuilding clean Apps Script dist/ bundles..." -ForegroundColor Cyan
node "$root\scripts\build-clasp-bundles.js"
if ($LASTEXITCODE -ne 0) { throw "Bundle build failed" }

node "$root\tests\clasp_bundle_verify.js"
if ($LASTEXITCODE -ne 0) { throw "Pure GAS bundle verification failed" }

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
  @{ Key = '02_hr';             Title = "02_HR_$EnvLabel";             ScriptId = $HrScriptId }
)

foreach ($p in $portals) {
  $bundleDir = Join-Path "$root\dist" $p.Key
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
      }
    } elseif ($Action -eq 'LinkAndPush') {
      if (-not $p.ScriptId) {
        Write-Host "Skipping $($p.Key): no ScriptId provided." -ForegroundColor Yellow
        continue
      }
      $claspJson = @{ scriptId = $p.ScriptId; rootDir = '.' } | ConvertTo-Json
      [System.IO.File]::WriteAllText((Join-Path $bundleDir '.clasp.json'), $claspJson, [System.Text.UTF8Encoding]::new($false))
      Write-Host "Linked $($p.Key) -> scriptId=$($p.ScriptId)" -ForegroundColor Cyan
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

Write-Host "`nNext inside each Google Sheet -> Extensions -> Apps Script:" -ForegroundColor Cyan
Write-Host "1. Run function setupPortalWorkbook() once per workbook to create all canonical tabs & headers."
Write-Host "2. Project Settings -> Script Properties: set ENV_NAME=$EnvLabel and MASTER_CONTROL_ID, WB_01_GATE_ENTRY_ID, WB_02_HR_ID."
Write-Host "3. In 00_MASTER_CONTROL run seedBaselineData() and mcApi_bootstrapSuperAdmin() from Owner account."
