/**
 * Phase 8 Production Bundle Isolation, Placeholder Guardrail & Cutover Readiness Suite
 * Executes locally in Pure GAS V8 VM without creating live Google Sheets or touching PROD:
 *  - P8-PROD-01: Clean --env PROD bundle build, zero QA menus/hooks/placeholders, forward+reverse GAS V8 load
 *  - P8-PROD-02: Fail-closed rejection of template REPLACE_WITH_* configs & non-PROD workbook overwrite protection
 *  - P8-PROD-03: Full executive-configured PROD 10-workbook initialization, Payroll/Purchase/MIS & G8 Readiness=true
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const rootDir = path.resolve(__dirname, '../..');
const { buildBundles } = require(path.join(rootDir, 'scripts', 'build-clasp-bundles.js'));

function createSheet(name) {
  let grid = [];
  return {
    getName: () => name,
    getLastRow: () => grid.length,
    getLastColumn: () => (grid[0] ? grid[0].length : 0),
    getMaxRows: () => Math.max(100, grid.length),
    setFrozenRows: () => {},
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => {
        const out = [];
        for (let rr = r - 1; rr < r - 1 + nr; rr++) {
          const row = [];
          for (let cc = c - 1; cc < c - 1 + nc; cc++) {
            row.push(grid[rr] && grid[rr][cc] !== undefined ? grid[rr][cc] : '');
          }
          out.push(row);
        }
        return out;
      },
      getValue: () => (grid[r - 1] && grid[r - 1][c - 1] !== undefined ? grid[r - 1][c - 1] : ''),
      setValues: (vals) => {
        for (let i = 0; i < vals.length; i++) {
          const rr = r - 1 + i;
          if (!grid[rr]) { grid[rr] = []; }
          for (let j = 0; j < vals[i].length; j++) {
            grid[rr][c - 1 + j] = vals[i][j];
          }
        }
      },
      setBackground: () => {},
      setFontColor: () => {},
      setFontWeight: () => {},
      setNumberFormat: () => {}
    })
  };
}

function createWb(ownerEmail) {
  const sheets = {};
  return {
    getOwner: () => ({ getEmail: () => ownerEmail }),
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => { sheets[n] = createSheet(n); return sheets[n]; }
  };
}

function bootProdVm(portalDir, activeWb, props, wbsById, sessionEmailState, orderFn) {
  const menuItems = [];
  function makeMenu() {
    const ch = { addItem: (t) => { menuItems.push(t); return ch; }, addSeparator: () => ch, addToUi: () => {} };
    return ch;
  }
  const trigStore = [];
  const ctx = {
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite,
    console,
    Session: {
      getActiveUser: () => ({ getEmail: () => sessionEmailState.email }),
      getEffectiveUser: () => ({ getEmail: () => sessionEmailState.email })
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (props[k] !== undefined ? props[k] : null),
        setProperty: (k, v) => { props[k] = String(v); },
        setProperties: (obj) => { for (const [k, v] of Object.entries(obj || {})) { props[k] = String(v); } }
      })
    },
    Utilities: {
      _seq: 0,
      getUuid: () => `00000000-0000-4000-a000-${String(++ctx.Utilities._seq).padStart(12, '0')}`
    },
    ScriptApp: {
      getProjectTriggers: () => [...trigStore],
      deleteTrigger: (t) => { const idx = trigStore.indexOf(t); if (idx !== -1) { trigStore.splice(idx, 1); } },
      newTrigger: (fn) => ({
        timeBased: () => {
          const trg = { getHandlerFunction: () => fn, getUniqueId: () => `PROD-TRG-${trigStore.length + 1}`, _c: '' };
          const b = { everyHours: () => b, everyDays: () => b, atHour: () => b, create: () => { trigStore.push(trg); return trg; } };
          return b;
        }
      })
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => activeWb,
      openById: (id) => wbsById[id] || activeWb,
      flush: () => {},
      getUi: () => ({ createMenu: () => makeMenu(), alert: () => 'OK', ButtonSet: { OK: 'OK' } })
    },
    HtmlService: {
      createHtmlOutputFromFile: (name) => {
        const p = path.join(portalDir, name + '.html');
        return { getContent: () => fs.readFileSync(fs.existsSync(p) ? p : path.join(portalDir, name), 'utf8') };
      }
    },
    _menuItems: menuItems,
    _trigStore: trigStore
  };
  vm.createContext(ctx);
  let gsFiles = fs.readdirSync(portalDir).filter(f => f.endsWith('.gs')).sort();
  if (orderFn) { gsFiles = orderFn(gsFiles); }
  for (const gf of gsFiles) {
    vm.runInContext(fs.readFileSync(path.join(portalDir, gf), 'utf8'), ctx, { filename: gf });
  }
  return ctx;
}

const results = [];
function runTest(id, fn) {
  try { fn(); results.push({ id, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, status: 'FAIL', error: err.message }); }
}

const tmpProdOut = fs.mkdtempSync(path.join(os.tmpdir(), 'bhls-prod-test-'));
process.on('exit', () => { try { fs.rmSync(tmpProdOut, { recursive: true, force: true }); } catch (_e) {} });

runTest('P8-PROD-01 (Clean PROD Build, Zero QA Hooks/Placeholders & Forward+Reverse V8 Load)', () => {
  const tplConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'deploy', 'prod_config.example.json'), 'utf8'));
  const built = buildBundles({ env: 'PROD', outDir: tmpProdOut, prodConfig: tplConfig });
  assert.strictEqual(built.length, 10);

  for (const item of built) {
    assert.strictEqual(item.env, 'PROD');
    const dirFiles = fs.readdirSync(item.outDir);
    for (const f of dirFiles) {
      if (!f.endsWith('.gs') && !f.endsWith('.html')) { continue; }
      const content = fs.readFileSync(path.join(item.outDir, f), 'utf8');
      assert(!/QA Setup:|QA UAT:|seedQaUatSampleData|setupQaEnvironmentAndSeed/.test(content), `Disallowed QA hook leaked into PROD bundle ${item.portal}/${f}`);
      assert(!/QA_SANDBOX_ONLY|PURCHASE_QA_SANDBOX|GATE_ENTRY_QA_SANDBOX|QA_SETUP_SEED|REPLACE_WITH/.test(content), `QA placeholder or REPLACE_WITH leaked into PROD ${item.portal}/${f}`);
      if (f === 'SetupWorkbookTabs.gs' || f === 'Code.gs') {
        assert(!/QA_SANDBOX/.test(content), `QA_SANDBOX leaked into PROD setup file ${item.portal}/${f}`);
      }
      assert(!/JTRWF-/.test(content), `Legacy JTRWF- prefix in PROD ${item.portal}/${f}`);
      if (f.endsWith('.gs')) {
        assert(!/\brequire\s*\(/.test(content), `require() in PROD ${item.portal}/${f}`);
        assert(!/\bmodule\.exports\b/.test(content), `module.exports in PROD ${item.portal}/${f}`);
      }
    }

    for (const order of [(a) => a, (a) => [...a].reverse()]) {
      const dummyWb = createWb('prod.owner@balsons.example');
      const ctx = bootProdVm(item.outDir, dummyWb, { ENV_NAME: 'PROD' }, {}, { email: 'prod.owner@balsons.example' }, order);
      ctx.onOpen();
      assert(ctx._menuItems.includes('Admin: Initialize Production Portal'), `Missing Prod init menu in ${item.portal}`);
      assert(!ctx._menuItems.some(m => /QA /i.test(m)), `QA menu found in PROD ${item.portal}`);
    }
  }
});

runTest('P8-PROD-02 (Fail-Closed Placeholder Rejection & Non-PROD Environment Protection)', () => {
  // 1. Refuse initializeProductionPortal if workbook still carries ENV_NAME=QA
  const mcQaGuardWb = createWb('prod.owner@balsons.example');
  const qaGuardCtx = bootProdVm(path.join(tmpProdOut, '00_master_control'), mcQaGuardWb, { ENV_NAME: 'QA' }, {}, { email: 'prod.owner@balsons.example' });
  assert.throws(() => qaGuardCtx.initializeProductionPortal(), (e) => e && e.code === 'ERR_SYS_CONFIG');

  // 2. With template REPLACE_WITH placeholders, unapproved SYSTEM_CONFIG & PAYROLL_CONFIG are skipped -> fail-closed runtime stays blocked!
  const propsTpl = {
    ENV_NAME: 'PROD',
    MASTER_CONTROL_ID: 'prod-mc',
    WB_01_GATE_ENTRY_ID: 'prod-ge',
    WB_02_HR_ID: 'prod-hr',
    WB_03_PAYROLL_ID: 'prod-pay',
    WB_04_STORE_ID: 'prod-st',
    WB_05_PURCHASE_ID: 'prod-pur',
    WB_06_OPERATIONS_ID: 'prod-ops',
    WB_07_SAFETY_ID: 'prod-saf',
    WB_08_REPORTS_MIS_ID: 'prod-mis',
    WB_09_DOCUMENT_HUB_ID: 'prod-doc'
  };
  const owner = 'prod.owner@balsons.example';
  const wbs = {
    'prod-mc': createWb(owner), 'prod-pay': createWb(owner)
  };
  const mcCtx = bootProdVm(path.join(tmpProdOut, '00_master_control'), wbs['prod-mc'], propsTpl, wbs, { email: owner });
  const initMc = mcCtx.initializeProductionPortal();
  assert.strictEqual(initMc.env, 'PROD');
  assert.strictEqual(initMc.skippedPlaceholderConfigs, 2, 'Two OMD-010 placeholder thresholds must be skipped');

  const payCtx = bootProdVm(path.join(tmpProdOut, '03_payroll'), wbs['prod-pay'], propsTpl, wbs, { email: owner });
  payCtx.initializeProductionPortal();
  const sysRows = payCtx.DatabaseService.readSheetAsObjects(wbs['prod-pay'].getSheetByName('PAYROLL_CONFIG')).rows;
  assert.strictEqual(sysRows.length, 0, 'Placeholder PAYROLL_CONFIG rows must NOT be seeded into PROD');

  const snap = mcCtx.mcApi_getOperationalReadinessSnapshot();
  assert.strictEqual(snap.data.qaConfigMarkers.length, 0);
  assert.strictEqual(snap.data.productionReadyForG8, true, 'PROD technical posture passes without QA markers');
});

runTest('P8-PROD-03 (Executive-Configured PROD 10-Portal Cutover, Payroll & Readiness=TRUE)', () => {
  const approvedProdConfig = {
    systemConfig: [
      { CONFIG_KEY: 'PURCHASE_THREE_QUOTE_THRESHOLD', CONFIG_VALUE: '50000', CONFIG_CATEGORY: 'PURCHASE', DESCRIPTION: 'BALSONS Approved INR Threshold', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-12-15' },
      { CONFIG_KEY: 'PURCHASE_TIER2_THRESHOLD', CONFIG_VALUE: '250000', CONFIG_CATEGORY: 'PURCHASE', DESCRIPTION: 'BALSONS Approved Tier-2 Threshold', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-12-15' },
      { CONFIG_KEY: 'GATE_CACHE_MAX_STALE_MINUTES', CONFIG_VALUE: '60', CONFIG_CATEGORY: 'GATE_ENTRY', DESCRIPTION: 'Fail-closed gate cache window', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-12-15' }
    ],
    lookups: [
      { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'HYDRAULIC_JACK', LABEL: 'Hydraulic Jacking System', SORT_ORDER: 1, ACTIVE: true },
      { DOMAIN: 'CAPACITY_UNIT', CODE: 'TON', LABEL: 'Metric Tonnes', SORT_ORDER: 1, ACTIVE: true },
      { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'NOS', LABEL: 'Numbers', SORT_ORDER: 1, ACTIVE: true }
    ],
    payrollConfig: [
      { PAY_CONFIG_KEY: 'PF_RATE', PAY_CONFIG_VALUE: '0.12', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' },
      { PAY_CONFIG_KEY: 'ESIC_RATE', PAY_CONFIG_VALUE: '0.0075', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' },
      { PAY_CONFIG_KEY: 'PT_AMOUNT', PAY_CONFIG_VALUE: '200', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' },
      { PAY_CONFIG_KEY: 'TDS_RATE', PAY_CONFIG_VALUE: '0.05', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' },
      { PAY_CONFIG_KEY: 'OVERTIME_MULTIPLIER', PAY_CONFIG_VALUE: '2.0', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' },
      { PAY_CONFIG_KEY: 'MONTHLY_WORKING_HOURS_PER_DAY', PAY_CONFIG_VALUE: '8', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' },
      { PAY_CONFIG_KEY: 'ROUNDING_RULE', PAY_CONFIG_VALUE: 'NEAREST_RUPEE', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'BALSONS CA & Director Ref #2026-01' }
    ],
    safetyConfig: [
      { SAFETY_CONFIG_KEY: 'PTW_DEFAULT_VALIDITY_HOURS', SAFETY_CONFIG_VALUE: '12', DESCRIPTION: 'Default shift PTW validity', APPROVED_BY: 'BALSONS Safety Head Ref #2026-01' },
      { SAFETY_CONFIG_KEY: 'TRAINING_EXPIRY_ALERT_DAYS', SAFETY_CONFIG_VALUE: '30', DESCRIPTION: 'Reminder lead days', APPROVED_BY: 'BALSONS Safety Head Ref #2026-01' }
    ]
  };

  buildBundles({ env: 'PROD', outDir: tmpProdOut, prodConfig: approvedProdConfig });
  const owner = 'prod.owner@balsons.example';
  const sessionState = { email: owner };
  const props = {
    ENV_NAME: 'PROD',
    MASTER_CONTROL_ID: 'prod-mc',
    WB_01_GATE_ENTRY_ID: 'prod-ge', WB_02_HR_ID: 'prod-hr', WB_03_PAYROLL_ID: 'prod-pay',
    WB_04_STORE_ID: 'prod-st', WB_05_PURCHASE_ID: 'prod-pur', WB_06_OPERATIONS_ID: 'prod-ops',
    WB_07_SAFETY_ID: 'prod-saf', WB_08_REPORTS_MIS_ID: 'prod-mis', WB_09_DOCUMENT_HUB_ID: 'prod-doc'
  };
  const wbs = {
    'prod-mc': createWb(owner), 'prod-ge': createWb(owner), 'prod-hr': createWb(owner),
    'prod-pay': createWb(owner), 'prod-st': createWb(owner), 'prod-pur': createWb(owner),
    'prod-ops': createWb(owner), 'prod-saf': createWb(owner), 'prod-mis': createWb(owner),
    'prod-doc': createWb(owner)
  };
  const propKeys = ['MASTER_CONTROL_ID', 'WB_01_GATE_ENTRY_ID', 'WB_02_HR_ID', 'WB_03_PAYROLL_ID', 'WB_04_STORE_ID', 'WB_05_PURCHASE_ID', 'WB_06_OPERATIONS_ID', 'WB_07_SAFETY_ID', 'WB_08_REPORTS_MIS_ID', 'WB_09_DOCUMENT_HUB_ID'];
  const keys = ['00_master_control', '01_gate_entry', '02_hr', '03_payroll', '04_store', '05_purchase', '06_operations', '07_safety', '08_reports_mis', '09_document_hub'];

  const ctxs = {};
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    ctxs[k] = bootProdVm(path.join(tmpProdOut, k), wbs[props[propKeys[i]]], props, wbs, sessionState);
    const res1 = ctxs[k].initializeProductionPortal();
    assert.strictEqual(res1.env, 'PROD');
    assert.strictEqual(res1.skippedPlaceholderConfigs, 0);
    // Strict idempotency check
    const res2 = ctxs[k].initializeProductionPortal();
    if (k === '00_master_control') { assert.strictEqual(res2.systemConfig, 0); assert.strictEqual(res2.operationalPermissions, 0); }
    if (k === '03_payroll') { assert.strictEqual(res2.payrollConfig, 0); }
    if (k === '08_reports_mis') { assert.strictEqual(res2.reportConfig, 0); }
    if (k === '09_document_hub') { assert.strictEqual(res2.docCategories, 0); }
  }

  // Confirm PROD Readiness returns productionReadyForG8=true & zero blockers
  const ready = ctxs['00_master_control'].mcApi_getOperationalReadinessSnapshot();
  assert.strictEqual(ready.ok, true);
  assert.strictEqual(ready.data.environment, 'PROD');
  assert.strictEqual(ready.data.productionReadyForG8, true);
  assert.strictEqual(ready.data.productionBlockers.length, 0);

  // Confirm Super Admin stays blocked from individual 03_PAYROLL records even in PROD
  const superAdminPayAttempt = ctxs['03_payroll'].payApi_getPayrollSummary();
  assert.strictEqual(superAdminPayAttempt.ok, false);
  assert.strictEqual(superAdminPayAttempt.code, 'ERR_PERM_PAYROLL_RESTRICTED');

  // Confirm PORTAL_REGISTER transitions cleanly to ACTIVE
  const prRows = ctxs['00_master_control'].DatabaseService.readSheetAsObjects(wbs['prod-mc'].getSheetByName('PORTAL_REGISTER')).rows;
  assert.strictEqual(prRows.length, 10);
  assert(prRows.every(r => r.PORTAL_STATUS === 'ACTIVE'));
});

for (const r of results) {
  console.log(`${r.status} | ${r.id}${r.error ? ' :: ' + r.error : ''}`);
}
const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`PHASE8_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed}`);
process.exit(failed > 0 ? 1 : 0);
