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
  function makeMenuChain() {
    const chain = {
      addItem: (t) => { menuItems.push(t); return chain; },
      addSeparator: () => chain,
      addToUi: () => {}
    };
    return chain;
  }
  const context = {
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite,
    console,
    Session: { getActiveUser: () => ({ getEmail: () => sessionEmailState.email }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (props[k] !== undefined ? props[k] : null),
        setProperty: (k, v) => { props[k] = String(v); },
        setProperties: (obj, delAll) => {
          if (delAll) {
            for (const key of Object.keys(props)) { delete props[key]; }
          }
          for (const [k, v] of Object.entries(obj || {})) { props[k] = String(v); }
        }
      })
    },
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
        createMenu: () => makeMenuChain(),
        showSidebar: () => {},
        showModalDialog: () => {},
        alert: () => 'OK',
        ButtonSet: { OK: 'OK' }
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
assert.strictEqual(built.length, 10);

const props = {
  ENV_NAME: 'QA',
  MASTER_CONTROL_ID: 'qa-mc-id',
  WB_01_GATE_ENTRY_ID: 'qa-ge-id',
  WB_02_HR_ID: 'qa-hr-id',
  WB_03_PAYROLL_ID: 'qa-pay-id',
  WB_04_STORE_ID: 'qa-store-id',
  WB_05_PURCHASE_ID: 'qa-pur-id',
  WB_06_OPERATIONS_ID: 'qa-ops-id',
  WB_07_SAFETY_ID: 'qa-saf-id',
  WB_08_REPORTS_MIS_ID: 'qa-mis-id',
  WB_09_DOCUMENT_HUB_ID: 'qa-doc-id'
};

const mcWb = createExpandableWorkbook('owner@balsons.example');
const geWb = createExpandableWorkbook('owner@balsons.example');
const hrWb = createExpandableWorkbook('owner@balsons.example');
const payWb = createExpandableWorkbook('owner@balsons.example');
const storeWb = createExpandableWorkbook('owner@balsons.example');
const purWb = createExpandableWorkbook('owner@balsons.example');
const opsWb = createExpandableWorkbook('owner@balsons.example');
const safWb = createExpandableWorkbook('owner@balsons.example');
const misWb = createExpandableWorkbook('owner@balsons.example');
const docWb = createExpandableWorkbook('owner@balsons.example');
const workbooksById = {
  'qa-mc-id': mcWb, 'qa-ge-id': geWb, 'qa-hr-id': hrWb, 'qa-pay-id': payWb, 'qa-store-id': storeWb,
  'qa-pur-id': purWb, 'qa-ops-id': opsWb, 'qa-saf-id': safWb, 'qa-mis-id': misWb, 'qa-doc-id': docWb
};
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
    assert.strictEqual(ctx._menuItems.length, 4);
    assert(ctx._menuItems.includes('QA Setup: Script Properties & Seed'));
    assert(ctx._menuItems.includes('QA UAT: Seed Sample Test Data'));
    assert(ctx.includeHtml('tokens.css').includes('#0097B2'));
    assert(!/<style\b/i.test(ctx.includeHtml('tokens.css')), 'includeHtml(tokens.css) should unwrap outer <style>');
    assert(ctx.includeHtml('ui_client.js').includes('BalsonsUI'));
    assert(!/<script\b/i.test(ctx.includeHtml('ui_client.js')), 'includeHtml(ui_client.js) should unwrap outer <script>');
    assert(fs.readFileSync(path.join(b.outDir, 'ui_client.js.html'), 'utf8').trim().startsWith('<script>'));
    assert(fs.readFileSync(path.join(b.outDir, 'tokens.css.html'), 'utf8').trim().startsWith('<style>'));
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

// Payroll pure GAS VM (Isolated GRP_PAYROLL)
const payCtx = bootPortalVm('03_payroll', payWb);
const paySetup = payCtx.setupPortalWorkbook();
assert.strictEqual(paySetup.totalCanonicalSheets, 9);
payCtx.PayrollSchema.seedPayrollControlMetadata(mcWb, 'BHLS-USR-00001');
// Non-GRP_PAYROLL owner blocked from PORTAL_03
const ownerDeniedPay = payCtx.payApi_getPayrollSummary();
assert.strictEqual(ownerDeniedPay.ok, false);
assert.strictEqual(ownerDeniedPay.code, 'ERR_PERM_PAYROLL_RESTRICTED');

const poUsr = mcCtx.MasterControlService.registerUser(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GOOGLE_EMAIL: 'payoff@balsons.example', DISPLAY_NAME: 'Payroll Officer', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_03'
});
mcCtx.MasterControlService.assignGroupMember(mcWb, { activeEmail: 'owner@balsons.example' }, {
  USER_ID: poUsr.USER_ID, GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01'
});
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-005', ROLE_ID: 'BHLS-ROL-007', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true
});
sessionState.email = 'payoff@balsons.example';
const payCfgRes = payCtx.payApi_setPayrollConfig({
  PAY_CONFIG_KEY: 'PF_RATE', PAY_CONFIG_VALUE: '0.10', EFFECTIVE_FROM: '2026-01-01', LEGAL_APPROVED_BY: 'GAS_SIM_REF'
});
assert.strictEqual(payCfgRes.ok, true);
sessionState.email = 'owner@balsons.example';

// Store pure GAS VM
const storeCtx = bootPortalVm('04_store', storeWb);
const storeSetup = storeCtx.setupPortalWorkbook();
assert.strictEqual(storeSetup.totalCanonicalSheets, 13);
storeCtx.StoreSchema.seedStoreControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_04', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
});
const stCat = storeCtx.storeApi_createCategory({
  CATEGORY_CODE: 'GAS-CAT', CATEGORY_NAME: 'GAS Test Category', ASSET_CLASS: 'TOOL', ACTIVE: true
});
assert.strictEqual(stCat.ok, true);
assert.strictEqual(stCat.data.CATEGORY_ID, 'BHLS-CAT-0001');

// Purchase pure GAS VM
const purCtx = bootPortalVm('05_purchase', purWb);
assert.strictEqual(purCtx.setupPortalWorkbook().totalCanonicalSheets, 11);
purCtx.PurchaseSchema.seedPurchaseControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: true
});
const vndRes = purCtx.purApi_createVendor({
  VENDOR_NAME: 'GAS Test Vendor', CONTACT_PERSON: 'Admin', CONTACT_PHONE: '9999999999',
  ADDRESS: 'Khordha', VENDOR_CATEGORY: 'SPARES', VENDOR_STATUS: 'ACTIVE'
});
assert.strictEqual(vndRes.ok, true);

// Operations pure GAS VM
const opsCtx = bootPortalVm('06_operations', opsWb);
assert.strictEqual(opsCtx.setupPortalWorkbook().totalCanonicalSheets, 11);
opsCtx.OperationsSchema.seedOperationsControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_06', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
});
assert.strictEqual(opsCtx.opsApi_getOperationsSummary().ok, true);

// Safety pure GAS VM
const safCtx = bootPortalVm('07_safety', safWb);
assert.strictEqual(safCtx.setupPortalWorkbook().totalCanonicalSheets, 12);
safCtx.SafetySchema.seedSafetyControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_07', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
});
const areaRes = safCtx.safApi_createArea({ AREA_CODE: 'GAS-A1', AREA_NAME: 'Bay 1', HAZARD_LEVEL: 'HIGH', PERMIT_MANDATORY: true, ACTIVE: true });
assert.strictEqual(areaRes.ok, true);

// Reports MIS pure GAS VM
const misCtx = bootPortalVm('08_reports_mis', misWb);
assert.strictEqual(misCtx.setupPortalWorkbook().totalCanonicalSheets, 13);
misCtx.MisSchema.seedMisControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_08', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_ADMINISTER: true
});
assert.strictEqual(misCtx.misApi_getMisDashboard().ok, true);

// Document Hub pure GAS VM
const docCtx = bootPortalVm('09_document_hub', docWb);
assert.strictEqual(docCtx.setupPortalWorkbook().totalCanonicalSheets, 8);
docCtx.DocHubSchema.seedDocHubControlMetadata(mcWb, 'BHLS-USR-00001');
mcCtx.MasterControlService.grantPortalPermission(mcWb, { activeEmail: 'owner@balsons.example' }, {
  GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_09', MODULE_NAME: '*',
  CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
});
assert.strictEqual(docCtx.dhApi_getDocHubSummary().ok, true);

// 3. Verify 1-click setupQaEnvironmentAndSeed() across fresh 10-workbook QA environment + idempotency
const qaMcWb = createExpandableWorkbook('owner@balsons.example');
const qaPortalWbs = {
  '00_master_control': qaMcWb,
  '01_gate_entry': createExpandableWorkbook('owner@balsons.example'),
  '02_hr': createExpandableWorkbook('owner@balsons.example'),
  '03_payroll': createExpandableWorkbook('owner@balsons.example'),
  '04_store': createExpandableWorkbook('owner@balsons.example'),
  '05_purchase': createExpandableWorkbook('owner@balsons.example'),
  '06_operations': createExpandableWorkbook('owner@balsons.example'),
  '07_safety': createExpandableWorkbook('owner@balsons.example'),
  '08_reports_mis': createExpandableWorkbook('owner@balsons.example'),
  '09_document_hub': createExpandableWorkbook('owner@balsons.example')
};
const qaFreshProps = { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-fallback' };
const qaWorkbooksById = { 'qa-mc-fallback': qaMcWb };
for (const pKey of Object.keys(qaPortalWbs)) {
  const claspPath = path.join(rootDir, 'dist', pKey, '.clasp.json');
  if (fs.existsSync(claspPath)) {
    const pid = JSON.parse(fs.readFileSync(claspPath, 'utf8')).parentId;
    if (pid) { qaWorkbooksById[pid] = qaPortalWbs[pKey]; }
  }
}

function bootPortalCustom(portalKey, targetWb, customProps) {
  const dir = path.join(rootDir, 'dist', portalKey);
  const ctx = createGasContext(dir, targetWb, customProps, qaWorkbooksById, sessionState);
  for (const gf of fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(dir, gf), 'utf8'), ctx, { filename: gf });
  }
  return ctx;
}

const qaMcCtx = bootPortalCustom('00_master_control', qaMcWb, qaFreshProps);
const mcInit1 = qaMcCtx.setupQaEnvironmentAndSeed();
assert.strictEqual(mcInit1.systemConfig, 3);
assert.strictEqual(mcInit1.lookupMaster, 14);
assert.strictEqual(mcInit1.integrationRegister, 13);
assert.strictEqual(mcInit1.qaSuperAdminPerms, 8);
assert.strictEqual(mcInit1.bootstrap.superAdminUserId, 'BHLS-USR-00001');
// Re-running must be strictly idempotent (0 duplicates)
const mcInit2 = qaMcCtx.setupQaEnvironmentAndSeed();
assert.strictEqual(mcInit2.systemConfig, 0);
assert.strictEqual(mcInit2.lookupMaster, 0);
assert.strictEqual(mcInit2.integrationRegister, 0);
assert.strictEqual(mcInit2.qaSuperAdminPerms, 0);
assert.strictEqual(mcInit2.bootstrap, 'ALREADY_BOOTSTRAPPED');

for (const childKey of [
  '01_gate_entry', '02_hr', '03_payroll', '04_store', '05_purchase',
  '06_operations', '07_safety', '08_reports_mis', '09_document_hub'
]) {
  const childProps = Object.assign({}, qaFreshProps);
  const childCtx = bootPortalCustom(childKey, qaPortalWbs[childKey], childProps);
  const r1 = childCtx.setupQaEnvironmentAndSeed();
  assert(r1.controlMetadata.ID_CONFIG > 0, `${childKey} did not seed ID_CONFIG`);
  // Idempotent re-run adds 0 duplicate rows
  const r2 = childCtx.setupQaEnvironmentAndSeed();
  assert.strictEqual(r2.controlMetadata.ID_CONFIG, 0, `${childKey} duplicated ID_CONFIG on re-run`);
  assert.strictEqual(r2.controlMetadata.APPROVAL_MATRIX, 0, `${childKey} duplicated APPROVAL_MATRIX on re-run`);
  if (childKey === '03_payroll') {
    assert.strictEqual(r1.payrollConfigQa, 7);
    assert.strictEqual(r2.payrollConfigQa, 0);
  }
  if (childKey === '07_safety') {
    assert.strictEqual(r1.safetyConfigQa, 2);
    assert.strictEqual(r2.safetyConfigQa, 0);
  }
  if (childKey === '08_reports_mis') {
    assert.strictEqual(r1.reportConfigQa, 8);
    assert.strictEqual(r1.sourceRegisterQa, 7);
    assert.strictEqual(r2.reportConfigQa, 0);
    assert.strictEqual(r2.sourceRegisterQa, 0);
  }
  if (childKey === '09_document_hub') {
    assert.strictEqual(r1.docCategoriesQa, 11);
    assert.strictEqual(r2.docCategoriesQa, 0);
  }
}

// Confirm Operations OMD-008 QA lookups and Purchase OMD-010 QA thresholds resolve immediately after QA seed
const qaOpsCtx = bootPortalCustom('06_operations', qaPortalWbs['06_operations'], qaFreshProps);
const qaEqpRes = qaOpsCtx.opsApi_registerEquipment({
  EQUIPMENT_NAME: 'QA Jack 100T', EQUIPMENT_CATEGORY: 'HYDRAULIC_JACK', CAPACITY: 100, CAPACITY_UNIT: 'TON'
});
assert.strictEqual(qaEqpRes.ok, true);

const qaPurCtx = bootPortalCustom('05_purchase', qaPortalWbs['05_purchase'], qaFreshProps);
assert.strictEqual(qaPurCtx.purApi_getPurchaseSummary().ok, true);

// 4. Verify QA UAT representative sample seed idempotency & PROD safety block
for (const sampleKey of [
  '00_master_control', '02_hr', '03_payroll', '04_store', '05_purchase',
  '06_operations', '07_safety', '09_document_hub', '01_gate_entry', '08_reports_mis'
]) {
  const sCtx = bootPortalCustom(sampleKey, qaPortalWbs[sampleKey], qaFreshProps);
  const res1 = sCtx.seedQaUatSampleData();
  assert.strictEqual(res1.env, 'QA');
  // Re-running sample seed must add 0 duplicate rows
  const res2 = sCtx.seedQaUatSampleData();
  if (sampleKey === '00_master_control') { assert.strictEqual(res2.operationalPermissions, 0); }
  if (sampleKey === '02_hr') { assert.strictEqual(res2.seeded.employees, 0); assert.strictEqual(res2.seeded.workers, 0); }
  if (sampleKey === '04_store') { assert.strictEqual(res2.seeded.items, 0); assert.strictEqual(res2.seeded.openingStock, 0); }
}
// Verify ENV_NAME=PROD strictly blocks seedQaUatSampleData
const prodBlockedCtx = bootPortalCustom('00_master_control', qaMcWb, Object.assign({}, qaFreshProps, { ENV_NAME: 'PROD' }));
assert.throws(() => prodBlockedCtx.seedQaUatSampleData(), (err) => err && err.code === 'ERR_SYS_CONFIG');

console.log('CLASP_PURE_GAS_V8_VERIFY=PASS | BUNDLES=10 | LOAD_ORDERS=FORWARD+REVERSE | END_TO_END_RPC=PASS');
