/**
 * Builds clean, load-order-independent Google Apps Script V8 clasp bundles into dist/<portal>/
 * - Converts top-level Node compat `require(...)` aliases directly to global GAS symbols
 * - Removes `module.exports` blocks so Apps Script V8 stays pure
 * - Converts `src/ui_shared/{tokens.css, components.css, ui_client.js}` -> `*.html` for HtmlService includeHtml()
 * - Emits SetupWorkbookTabs.gs (`setupPortalWorkbook()`) for safe 1-click canonical tab & header creation
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const coreDir = path.join(rootDir, 'src', 'core');
const uiDir = path.join(rootDir, 'src', 'ui_shared');
const distRoot = path.join(rootDir, 'dist');

const PORTALS = [
  {
    key: '00_master_control',
    portalCode: '00_MASTER_CONTROL',
    headerSource: 'MasterControlFoundation.MASTER_CONTROL_HEADERS',
    includeFiles: []
  },
  {
    key: '01_gate_entry',
    portalCode: '01_GATE_ENTRY',
    headerSource: 'GateEntrySchema.GATE_ENTRY_HEADERS',
    includeFiles: []
  },
  {
    key: '02_hr',
    portalCode: '02_HR',
    headerSource: 'HRSchema.HR_HEADERS',
    includeFiles: []
  }
];

function transformGsForAppsScript(source) {
  const aliasMap = [];
  const reqLineRe = /^var\s+(_[A-Za-z0-9_]+)\s*=\s*typeof\s+([A-Za-z0-9_]+)\s*!==\s*'undefined'\s*\?\s*\2\s*:\s*require\([^)]+\)\.([A-Za-z0-9_]+);\r?\n?/gm;

  let transformed = source.replace(reqLineRe, (_m, alias, _globalSym, exportName) => {
    aliasMap.push({ alias, target: exportName });
    return '';
  });

  for (const { alias, target } of aliasMap) {
    const wordRe = new RegExp(`\\b${alias}\\b`, 'g');
    transformed = transformed.replace(wordRe, target);
  }

  transformed = transformed.replace(
    /\r?\nif\s*\(\s*typeof\s+module\s*!==\s*'undefined'\s*&&\s*module\.exports\s*\)\s*\{[\s\S]*?\}\s*$/,
    '\n'
  );

  return transformed;
}

function buildSetupHelperGs(portalCfg) {
  return `/**
 * SetupWorkbookTabs — Auto-generated Apps Script initializer for ${portalCfg.portalCode}
 * Safely creates any missing canonical tabs and writes Row 1 headers ONLY if Row 1 is empty.
 * Applies BHLS-VDBSS-001 Teal header formatting (#0097B2 background, #FFFFFF bold text).
 * Never overwrites or deletes existing operational rows.
 */
function setupPortalWorkbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script bound to the ${portalCfg.portalCode} Google Sheet.');
  }
  var headerMap = ${portalCfg.headerSource};
  var sheetNames = Object.keys(headerMap);
  var created = [];
  var initialized = [];

  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    var cols = headerMap[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      created.push(name);
    }
    if (sheet.getLastRow() === 0) {
      var headerRange = sheet.getRange(1, 1, 1, cols.length);
      headerRange.setValues([cols]);
      headerRange.setBackground('#0097B2');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
      // Force text format (@) on column A (Primary Key) so IDs never auto-parse
      sheet.getRange(1, 1, Math.max(2, sheet.getMaxRows()), 1).setNumberFormat('@');
      initialized.push(name);
    }
  }

  SpreadsheetApp.flush();
  return {
    portalCode: '${portalCfg.portalCode}',
    totalCanonicalSheets: sheetNames.length,
    createdTabs: created,
    initializedHeaderTabs: initialized
  };
}
`;
}

function cleanDir(dirPath) {
  // Preserve linked .clasp.json files inside dist/<portal>/ across clean rebuilds
  const preservedClasp = {};
  for (const p of PORTALS) {
    const claspFile = path.join(dirPath, p.key, '.clasp.json');
    if (fs.existsSync(claspFile)) {
      preservedClasp[p.key] = fs.readFileSync(claspFile, 'utf8');
    }
  }
  fs.rmSync(dirPath, { recursive: true, force: true });
  fs.mkdirSync(dirPath, { recursive: true });
  for (const [key, raw] of Object.entries(preservedClasp)) {
    const pDir = path.join(dirPath, key);
    fs.mkdirSync(pDir, { recursive: true });
    fs.writeFileSync(path.join(pDir, '.clasp.json'), raw, 'utf8');
  }
}

function buildBundles() {
  cleanDir(distRoot);
  const coreFiles = fs.readdirSync(coreDir).filter(f => f.endsWith('.gs')).sort();

  const summary = [];
  for (const portal of PORTALS) {
    const outDir = path.join(distRoot, portal.key);
    fs.mkdirSync(outDir, { recursive: true });

    // 1. Transform & copy all core services prefixed cleanly
    for (const cf of coreFiles) {
      const src = fs.readFileSync(path.join(coreDir, cf), 'utf8');
      fs.writeFileSync(path.join(outDir, 'Core_' + cf), transformGsForAppsScript(src), 'utf8');
    }

    // 2. Transform shared CSS/JS UI partials into HtmlService-compatible .html files
    const uiAssets = [
      { srcName: 'tokens.css', destName: 'tokens.css.html' },
      { srcName: 'components.css', destName: 'components.css.html' },
      { srcName: 'ui_client.js', destName: 'ui_client.js.html' }
    ];
    for (const u of uiAssets) {
      const content = fs.readFileSync(path.join(uiDir, u.srcName), 'utf8');
      fs.writeFileSync(path.join(outDir, u.destName), content, 'utf8');
    }

    // 3. Copy & transform portal .gs, .html, appsscript.json, and .clasp.json.example
    const portalDir = path.join(rootDir, 'src', 'portals', portal.key);
    const pFiles = fs.readdirSync(portalDir);
    for (const pf of pFiles) {
      if (pf.endsWith('.gs')) {
        const src = fs.readFileSync(path.join(portalDir, pf), 'utf8');
        fs.writeFileSync(path.join(outDir, pf), transformGsForAppsScript(src), 'utf8');
      } else if (pf.endsWith('.html') || pf === 'appsscript.json' || pf === '.clasp.json.example') {
        fs.copyFileSync(path.join(portalDir, pf), path.join(outDir, pf));
      }
    }

    // 4. Add SetupWorkbookTabs.gs initializer
    fs.writeFileSync(path.join(outDir, 'SetupWorkbookTabs.gs'), buildSetupHelperGs(portal), 'utf8');

    summary.push({ portal: portal.key, files: fs.readdirSync(outDir).length, outDir });
  }

  return summary;
}

if (require.main === module) {
  const res = buildBundles();
  for (const item of res) {
    console.log(`BUILT | ${item.portal} -> ${item.files} files in ${item.outDir}`);
  }
}

module.exports = { buildBundles, transformGsForAppsScript };
