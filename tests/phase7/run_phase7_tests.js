/**
 * Phase 7 Automation Trigger, Operational Readiness & UAT Verification Suite
 * Tests Pure GAS V8 compiled dist/ bundles for:
 *  - P7-OPS-01: Master Control operational readiness & Production release disabled guard
 *  - P7-TRG-01: MIS hourly trigger install/dedup/remove & Admin authorization
 *  - P7-TRG-02: Time-driven trigger execution with blank getActiveUser() + failure logging
 *  - P7-TRG-03: Gate Entry daily overdue RGP trigger idempotency (zero duplicate exceptions)
 *  - P7-UI-01: Master Control & MIS UI controls <-> Code.gs endpoint parity
 */

const fs = require('fs');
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

function createTriggerMockStore() {
  const store = [];
  let seq = 0;
  return {
    _store: store,
    api: {
      getProjectTriggers: () => [...store],
      deleteTrigger: (t) => {
        const idx = store.indexOf(t);
        if (idx !== -1) { store.splice(idx, 1); }
      },
      newTrigger: (handlerName) => ({
        timeBased: () => {
          const trig = {
            getHandlerFunction: () => handlerName,
            getUniqueId: () => `TRG-${++seq}`,
            _cadence: null
          };
          const builder = {
            everyHours: (h) => { trig._cadence = `EVERY_${h}_HOURS`; return builder; },
            everyDays: (d) => { trig._cadence = `EVERY_${d}_DAYS`; return builder; },
            atHour: (hr) => { trig._cadence += `_AT_${hr}`; return builder; },
            create: () => { store.push(trig); return trig; }
          };
          return builder;
        }
      })
    }
  };
}

function bootDistPortal(portalKey, activeWb, props, wbsById, sessionState, trigMock) {
  const dir = path.join(rootDir, 'dist', portalKey);
  const ctx = {
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite,
    console,
    Session: {
      getActiveUser: () => ({ getEmail: () => sessionState.activeEmail }),
      getEffectiveUser: () => ({ getEmail: () => sessionState.effectiveEmail })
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
      _n: 0,
      getUuid: () => `00000000-0000-4000-9000-${String(++ctx.Utilities._n).padStart(12, '0')}`
    },
    ScriptApp: trigMock ? trigMock.api : undefined,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => activeWb,
      openById: (id) => wbsById[id] || activeWb,
      flush: () => {},
      getUi: () => ({ createMenu: () => ({ addItem: function () { return this; }, addSeparator: function () { return this; }, addToUi: () => {} }), alert: () => 'OK', ButtonSet: { OK: 'OK' } })
    },
    HtmlService: {
      createHtmlOutputFromFile: (name) => {
        const p = path.join(dir, name + '.html');
        return { getContent: () => fs.readFileSync(fs.existsSync(p) ? p : path.join(dir, name), 'utf8') };
      }
    }
  };
  vm.createContext(ctx);
  for (const gf of fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(dir, gf), 'utf8'), ctx, { filename: gf });
  }
  return ctx;
}

buildBundles();

const props = {
  ENV_NAME: 'QA',
  MASTER_CONTROL_ID: 'p7-mc',
  WB_01_GATE_ENTRY_ID: 'p7-ge',
  WB_02_HR_ID: 'p7-hr',
  WB_03_PAYROLL_ID: 'p7-pay',
  WB_04_STORE_ID: 'p7-st',
  WB_05_PURCHASE_ID: 'p7-pur',
  WB_06_OPERATIONS_ID: 'p7-ops',
  WB_07_SAFETY_ID: 'p7-saf',
  WB_08_REPORTS_MIS_ID: 'p7-mis',
  WB_09_DOCUMENT_HUB_ID: 'p7-doc'
};

const ownerEmail = 'owner@balsons.example';
const wbs = {
  'p7-mc': createWb(ownerEmail),
  'p7-ge': createWb(ownerEmail),
  'p7-hr': createWb(ownerEmail),
  'p7-pay': createWb(ownerEmail),
  'p7-st': createWb(ownerEmail),
  'p7-pur': createWb(ownerEmail),
  'p7-ops': createWb(ownerEmail),
  'p7-saf': createWb(ownerEmail),
  'p7-mis': createWb(ownerEmail),
  'p7-doc': createWb(ownerEmail)
};
const keyToShort = {
  '00_master_control': 'p7-mc', '01_gate_entry': 'p7-ge', '02_hr': 'p7-hr', '03_payroll': 'p7-pay',
  '04_store': 'p7-st', '05_purchase': 'p7-pur', '06_operations': 'p7-ops', '07_safety': 'p7-saf',
  '08_reports_mis': 'p7-mis', '09_document_hub': 'p7-doc'
};
for (const [pKey, shortKey] of Object.entries(keyToShort)) {
  const claspFile = path.join(rootDir, 'dist', pKey, '.clasp.json');
  if (fs.existsSync(claspFile)) {
    const pid = JSON.parse(fs.readFileSync(claspFile, 'utf8')).parentId;
    if (pid) { wbs[pid] = wbs[shortKey]; }
  }
}
const sessionState = { activeEmail: ownerEmail, effectiveEmail: ownerEmail };
const misTrigMock = createTriggerMockStore();
const geTrigMock = createTriggerMockStore();

const mcCtx = bootDistPortal('00_master_control', wbs['p7-mc'], props, wbs, sessionState);
const geCtx = bootDistPortal('01_gate_entry', wbs['p7-ge'], props, wbs, sessionState, geTrigMock);
const hrCtx = bootDistPortal('02_hr', wbs['p7-hr'], props, wbs, sessionState);
const misCtx = bootDistPortal('08_reports_mis', wbs['p7-mis'], props, wbs, sessionState, misTrigMock);

// Initialize via 1-click setup + UAT representative sample
mcCtx.setupQaEnvironmentAndSeed();
mcCtx.seedQaUatSampleData();
geCtx.setupQaEnvironmentAndSeed();
hrCtx.setupQaEnvironmentAndSeed();
hrCtx.seedQaUatSampleData();
misCtx.setupQaEnvironmentAndSeed();

const results = [];
function runTest(id, fn) {
  try { fn(); results.push({ id, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, status: 'FAIL', error: err.message }); }
}

runTest('P7-OPS-01 (Operational Readiness & Production Release Disabled Guard)', () => {
  const snap = mcCtx.mcApi_getOperationalReadinessSnapshot();
  assert.strictEqual(snap.ok, true);
  assert.strictEqual(snap.data.environment, 'QA');
  assert.strictEqual(snap.data.bootstrapped, true);
  assert.strictEqual(snap.data.autoDrivePermissions, 'OFF');
  assert.strictEqual(snap.data.allWorkbooksLinked, true);
  assert.strictEqual(snap.data.productionReadyForG8, false, 'Production must stay blocked while in QA with QA_SANDBOX configs');
  assert(snap.data.productionBlockers.some(b => b.includes('ENV_NAME=QA')));
  assert(snap.data.qaConfigMarkers.includes('PURCHASE_THREE_QUOTE_THRESHOLD'));

  sessionState.activeEmail = 'unknown.user@balsons.example';
  const denied = mcCtx.mcApi_getOperationalReadinessSnapshot();
  assert.strictEqual(denied.ok, false);
  assert.strictEqual(denied.code, 'ERR_AUTH_USER_NOT_REGISTERED');
  sessionState.activeEmail = ownerEmail;
});

runTest('P7-TRG-01 (MIS Hourly Automation Trigger Lifecycle & Dedup)', () => {
  // Unregistered viewer cannot install trigger
  sessionState.activeEmail = 'intruder@balsons.example';
  const badInstall = misCtx.misApi_installHourlyTrigger();
  assert.strictEqual(badInstall.ok, false);
  assert.strictEqual(misTrigMock._store.length, 0);

  // Authorized admin installs trigger; repeated install deduplicates cleanly
  sessionState.activeEmail = ownerEmail;
  const i1 = misCtx.misApi_installHourlyTrigger();
  assert.strictEqual(i1.ok, true);
  assert.strictEqual(i1.data.installed, true);
  assert.strictEqual(i1.data.removedPrevious, 0);
  assert.strictEqual(misTrigMock._store.length, 1);

  const i2 = misCtx.misApi_installHourlyTrigger();
  assert.strictEqual(i2.ok, true);
  assert.strictEqual(i2.data.removedPrevious, 1);
  assert.strictEqual(misTrigMock._store.length, 1);

  const statusRes = misCtx.misApi_getAutomationStatus();
  assert.strictEqual(statusRes.ok, true);
  assert.strictEqual(statusRes.data.activeTriggers.length, 1);
  assert.strictEqual(statusRes.data.activeTriggers[0].handler, 'misJob_runHourlySyncAndReconcile');

  const remRes = misCtx.misApi_removeHourlyTrigger();
  assert.strictEqual(remRes.ok, true);
  assert.strictEqual(remRes.data.removed, 1);
  assert.strictEqual(misTrigMock._store.length, 0);
});

runTest('P7-TRG-02 (Time-Driven Job Execution Under Blank ActiveUser & Failure Logging)', () => {
  // Simulate Google Apps Script time-driven trigger environment (blank active user, owner effective user)
  sessionState.activeEmail = '';
  sessionState.effectiveEmail = ownerEmail;

  // Interactive RPC MUST remain strictly fail-closed when activeEmail is blank
  const interactiveDenied = misCtx.misApi_getMisDashboard();
  assert.strictEqual(interactiveDenied.ok, false);
  assert.strictEqual(interactiveDenied.code, 'ERR_AUTH_IDENTITY_UNAVAILABLE');

  // Time-driven job resolves trigger owner cleanly and updates MIS + Reconciliation
  const jobRes = misCtx.misJob_runHourlySyncAndReconcile();
  assert.strictEqual(jobRes.ok, true);
  assert(jobRes.checksRun.length >= 1);

  // Non-authorized effective trigger user must fail AND record explicit AUTOMATION_FAILURE in DATA_QUALITY_LOG
  sessionState.effectiveEmail = 'unauthorized.trigger@balsons.example';
  assert.throws(() => misCtx.misJob_runHourlySyncAndReconcile(), (err) => err && err.code === 'ERR_AUTH_USER_NOT_REGISTERED');
  const dqRows = misCtx.DatabaseService.readSheetAsObjects(wbs['p7-mis'].getSheetByName('DATA_QUALITY_LOG')).rows;
  assert(dqRows.some(r => r.ISSUE_TYPE === 'AUTOMATION_FAILURE' && r.RESOLUTION_STATUS === 'OPEN'), 'Trigger failure must not fail silently');

  sessionState.activeEmail = ownerEmail;
  sessionState.effectiveEmail = ownerEmail;
});

runTest('P7-TRG-03 (Gate Entry Daily Overdue RGP Trigger Idempotency)', () => {
  const gpInst = geCtx.geApi_installDailyRgpTrigger();
  assert.strictEqual(gpInst.ok, true);
  assert.strictEqual(geTrigMock._store.length, 1);

  const overduePass = geCtx.geApi_issueApprovedGatePass({
    PASS_TYPE: 'RGP', ISSUING_PORTAL: 'STORE', ISSUE_DATE: '2026-12-01', EXPECTED_RETURN_DATE: '2026-12-05',
    PARTY_NAME: 'Bhubaneswar Calib Lab', REQUESTED_BY: 'BHLS-USR-00002', IDEMPOTENCY_KEY: 'p7-rgp-due-1'
  });
  assert.strictEqual(overduePass.ok, true);

  sessionState.activeEmail = '';
  sessionState.effectiveEmail = ownerEmail;
  const run1 = geCtx.geJob_runDailyOverdueRgpCheck();
  assert.strictEqual(run1.ok, true);
  assert.strictEqual(run1.newlyFlaggedCount, 1);

  // Second daily trigger execution must NOT duplicate open exception log entries
  const run2 = geCtx.geJob_runDailyOverdueRgpCheck();
  assert.strictEqual(run2.ok, true);
  assert.strictEqual(run2.newlyFlaggedCount, 0);
  const excRows = geCtx.DatabaseService.readSheetAsObjects(wbs['p7-ge'].getSheetByName('GATE_EXCEPTION_LOG')).rows;
  assert.strictEqual(excRows.filter(e => e.RELATED_RECORD_ID === overduePass.data.GATE_PASS_ID).length, 1);

  sessionState.activeEmail = ownerEmail;
  const gpRem = geCtx.geApi_removeDailyRgpTrigger();
  assert.strictEqual(gpRem.ok, true);
  assert.strictEqual(geTrigMock._store.length, 0);
});

runTest('P7-UI-01 (Phase 7 UI Trigger & Readiness Controls Parity)', () => {
  const mcHtml = fs.readFileSync(path.join(rootDir, 'src/portals/00_master_control/MasterControlSidebar.html'), 'utf8');
  const misHtml = fs.readFileSync(path.join(rootDir, 'src/portals/08_reports_mis/MisRefreshDialog.html'), 'utf8');
  assert(mcHtml.includes('btn-check-readiness') && mcHtml.includes('mcApi_getOperationalReadinessSnapshot'));
  for (const fn of ['misApi_runCrossPortalReconciliation', 'misApi_installHourlyTrigger', 'misApi_removeHourlyTrigger', 'misApi_getAutomationStatus']) {
    assert(misHtml.includes(fn), `Missing UI call to ${fn}`);
  }
  assert(!JSON.parse(fs.readFileSync(path.join(rootDir, 'src/portals/08_reports_mis/appsscript.json'), 'utf8')).oauthScopes.some(s => /drive/.test(s)));
  assert(!JSON.parse(fs.readFileSync(path.join(rootDir, 'src/portals/01_gate_entry/appsscript.json'), 'utf8')).oauthScopes.some(s => /drive/.test(s)));
});

for (const r of results) {
  console.log(`${r.status} | ${r.id}${r.error ? ' :: ' + r.error : ''}`);
}
const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`PHASE7_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed}`);
process.exit(failed > 0 ? 1 : 0);
