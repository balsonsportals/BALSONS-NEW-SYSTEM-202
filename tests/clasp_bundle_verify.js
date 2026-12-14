/**
 * Pure Google Apps Script V8 Runtime & Load-Order Simulator
 * Verifies every built dist/<portal>/ bundle loads in both forward & reverse alphabetical order
 * WITHOUT Node.js require/module/exports, executes setupPortalWorkbook(), includeHtml(),
 * and real end-to-end portal RPC workflows inside a pure GAS-like VM sandbox.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const rootDir = path.resolve(__dirname, '..');
const { buildBundles } = require(path.join(rootDir, 'scripts', 'build-clasp-bundles.js'));
const { createMockSheet, createMockWorkbook } = require(path.join(rootDir, 'tests', 'helpers', 'gas_mock.js'));

function createSheetWithSetupSupport(name) {
  let grid = [];
  let frozen = 0;
  return {
    getName: () => name,
    getLastRow: () => grid.length,
    getLastColumn: () => (grid[0] ? grid[0].length : 0),
    getMaxRows: () => Math.max(100, grid.length),
    setFrozenRows: (n) => { frozen = n; },
    getFrozenRows: () => frozen,
    getRange: (r, c, numRows = 1, numCols = 1) => ({
      getValues: () => {
        const out = [];
        for (let rr = r - 1; rr < r - 1 + numRows; rr++) {
          const row = [];
          for (let cc = c - 1; cc < c - 1 + numCols; cc++) {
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

function createExpandableWorkbook(ownerEmail) {
  const sheets = {};
  const wb = {
    getOwner: () => ({ getEmail: () => ownerEmail }),
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => {
      sheets[n] = createSheetWithSetupSupport(n);
      return sheets[n];
    },
    getSheets: () => Object.values(sheets)
  };
  return wb;
}

function createGasContext(portalDir, activeWb, props, workbooksById, sessionEmailState) {
  const menuItems = [];
  const context = {
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite,
    console,
    Session: { getActiveUser: () => ({ getEmail: () => sessionEmailState.email }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null }) },
    Utilities: {
      _seq: 0,
      getUuid: () => {
        context.Utilities._seq += 1;
        return `00000000-0000-4000-8000-${String(context.Utilities._seq).padStart(12, '0')}`;
      }
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => activeWb,
      openById: (id) => workbooksById[id] || activeWb,
      flush: () => {},
      getUi: () => ({
        createMenu: () => ({ addItem: (t) => { menuItems.push(t); return { addItem: (t2) => { menuItems.push(t2); return { addToUi: () => {} }; } }; } }),
        showSidebar: () => {},
        showModalDialog: () => {}
      })
    },
    HtmlService: {
      createHtmlOutputFromFile: (name) => {
        const candidates = [path.join(portalDir, name + '.html'), path.join(portalDir, name)];
        for (const p of candidates) {
          if (fs.existsSync(p)) { return { getContent: () => fs.readFileSync(p, 'utf8') }; }
        }
        throw new Error('HtmlService file not found: ' + name);
      },
      createTemplateFromFile: () => ({ evaluate: () => ({ setTitle: () => ({ setWidth: () => ({}) }), setWidth: () => ({ setHeight: () => ({}) }) }) })
    },
    _menuItems: menuItems
  };
  vm.createContext(context);
  return context;
}

const built = buildBundles();
assert.strictEqual(built.length, 3);

const props = {
  ENV_NAME: 'QA',
  MASTER_CONTROL_ID: 'qa-mc-id',
  WB_01_GATE_ENTRY_ID: 'qa-ge-id',
  WB_02_HR_ID: 'qa-hr-id'
};

const mcWb = createExpandableWorkbook('owner@balsons.example');
const geWb = createExpandableWorkbook('owner@balsons.example');
const hrWb = createExpandableWorkbook('owner@balsons.example');
const workbooksById = { 'qa-mc-id': mcWb, 'qa-ge-id': geWb, 'qa-hr-id': hrWb };
const sessionState = { email: 'owner@balsons.example' };

// 1. Validate static bundle rules + BOTH alphabetical and reverse load orders
for (const b of built) {
  const gsFiles = fs.readdirSync(b.outDir).filter(f => f.endsWith('.gs')).sort();
  assert(fs.existsSync(path.join(b.outDir, 'tokens.css.html')));
  assert(fs.existsSync(path.join(b.outDir, 'components.css.html')));
  assert(fs.existsSync(path.join(b.outDir, 'ui_client.js.html')));
  assert(fs.existsSync(path.join(b.outDir, 'appsscript.json')));

  for (const gf of gsFiles) {
    const code = fs.readFileSync(path.join(b.outDir, gf), 'utf8');
    assert(!/\brequire\s*\(/.test(code), `Disallowed require() in GAS bundle ${b.portal}/${gf}`);
    assert(!/\bmodule\.exports\b/.test(code), `Disallowed module.exports in GAS bundle ${b.portal}/${gf}`);
  }

  for (const order of [gsFiles, [...gsFiles].reverse()]) {
    const wb = b.portal === '00_master_control' ? createExpandableWorkbook('owner@balsons.example')
      : (b.portal === '01_gate_entry' ? createExpandableWorkbook('owner@balsons.example') : createExpandableWorkbook('owner@balsons.example'));
    const ctx = createGasContext(b.outDir, wb, props, workbooksById, sessionState);
    for (const gf of order) {
      vm.runInContext(fs.readFileSync(path.join(b.outDir, gf), 'utf8'), ctx, { filename: gf });
    }
    ctx.onOpen();
    assert.strictEqual(ctx._menuItems.length, 2);
    assert(ctx.includeHtml('tokens.css').includes('#0097B2'));
    assert(ctx.includeHtml('ui_client.js').includes('BalsonsUI'));
  }
}

// 2. Run real cross-portal setup & execution inside pure GAS V8 contexts
function bootPortalVm(portalKey, targetWb) {
  const dir = path.join(rootDir, 'dist', portalKey);
  const ctx = createGasContext(dir, targetWb, props, workbooksById, sessionState);
  for (const gf of fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(dir, gf), 'utf8'), ctx, { filename: gf });
  }
  return ctx;
}

const mcCtx = bootPortalVm('00_master_control', mcWb);
const mcSetup = mcCtx.setupPortalWorkbook();
assert.strictEqual(mcSetup.totalCanonicalSheets, 16);
assert.strictEqual(mcCtx.setupPortalWorkbook().createdTabs.length, 0); // idempotent setup
mcCtx.MasterControlService.seedBaselineData(mcWb);
const bootRes = mcCtx.mcApi_bootstrapSuperAdmin({ DISPLAY_NAME: 'BALSONS Owner' });
assert.strictEqual(bootRes.ok, true);
assert.strictEqual(bootRes.data.superAdminUserId, 'BHLS-USR-00001');
const mcDash = mcCtx.mcApi_getDashboardAndHealth();
assert.strictEqual(mcDash.ok, true);
assert.strictEqual(mcDash.data.metrics.logicalGroups, 11);

// Gate Entry pure GAS VM
const geCtx = bootPortalVm('01_gate_entry', geWb);
const geSetup = geCtx.setupPortalWorkbook();
assert.strictEqual(geSetup.totalCanonicalSheets, 12);
geCtx.GateEntrySchema.seedGateControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_01', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
});
const geEntry = geCtx.geApi_recordPersonEntry({
  PERSON_TYPE: 'OTHER', PERSON_NAME: 'Gas Sim Visitor', PURPOSE: 'Audit',
  ENTRY_TIME: '2026-12-14T10:00:00.000Z', IDEMPOTENCY_KEY: 'gas-ge-1'
});
assert.strictEqual(geEntry.ok, true);
assert.strictEqual(geEntry.data.ENTRY_ID, 'BHLS-GEP-26-00001');

// HR pure GAS VM
const hrCtx = bootPortalVm('02_hr', hrWb);
const hrSetup = hrCtx.setupPortalWorkbook();
assert.strictEqual(hrSetup.totalCanonicalSheets, 11);
hrCtx.HRSchema.seedHrControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_02', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
});
const depRes = hrCtx.hrApi_createDepartment({ DEPARTMENT_CODE: 'OPS', DEPARTMENT_NAME: 'Operations' });
assert.strictEqual(depRes.ok, true);
assert.strictEqual(depRes.data.DEPARTMENT_ID, 'BHLS-DEP-001');

console.log('CLASP_PURE_GAS_V8_VERIFY=PASS | BUNDLES=3 | LOAD_ORDERS=FORWARD+REVERSE | END_TO_END_RPC=PASS');
