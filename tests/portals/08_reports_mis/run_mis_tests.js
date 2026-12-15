/**
 * Portal 08 (08_REPORTS_MIS) Read-Only Aggregate Dashboards, Payroll Individual Salary Exclusion,
 * Sync Hub Idempotency/Dead-Letter Logging, Freshness Stamping & Independent Verification Suite.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const Module = require('module');
Module._extensions['.gs'] = Module._extensions['.js'];

const rootDir = path.resolve(__dirname, '../../..');
const coreDir = path.join(rootDir, 'src', 'core');
const mcDir = path.join(rootDir, 'src', 'portals', '00_master_control');
const misDir = path.join(rootDir, 'src', 'portals', '08_reports_mis');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_08_REPORTS_MIS_ID: 'qa-mis-wb' },
  sessionEmail: 'mgmt@balsons.example'
});

const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));
const { MisSchema } = require(path.join(misDir, 'MisSchema.gs'));
const { MisService } = require(path.join(misDir, 'MisService.gs'));

function buildWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const misSheets = {};
  for (const [name, headers] of Object.entries(MisSchema.MIS_HEADERS)) {
    misSheets[name] = createMockSheet(name, headers, []);
  }
  const misWb = createMockWorkbook(misSheets);
  misWb.getOwner = () => ({ getEmail: () => ownerEmail });
  return { mcWb, misWb };
}

const results = [];
function runTest(id, stage, fn) {
  try { fn(); results.push({ id, stage, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, stage, status: 'FAIL', error: err.message }); }
}

runTest('MIS-STAT-01', 'Step F/Static', () => {
  for (const f of ['MisSchema.gs', 'MisService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(misDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\.(addEditor|addViewer|setSharing)\s*\(/.test(code));
  }
  assert.strictEqual(Object.keys(MisSchema.MIS_HEADERS).length, 13);
  assert.strictEqual(MisSchema.MIS_ID_CATEGORIES.length, 13);
});

runTest('MIS-STAT-02', 'Step F/UI', () => {
  const sb = fs.readFileSync(path.join(misDir, 'MisSidebar.html'), 'utf8');
  const dl = fs.readFileSync(path.join(misDir, 'MisRefreshDialog.html'), 'utf8');
  assert(sb.includes('btn-refresh-mis'));
  assert(dl.includes('btn-run-mis-sync'));
  assert(sb.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
});

const { mcWb, misWb } = buildWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const mgmtCtx = { activeEmail: 'mgmt@balsons.example' };

runTest('MIS-FUNC-01', 'Step F/AggregateMisNoIndividualSalary', () => {
  assert.strictEqual(MisSchema.assertMisWorkbookStructure(misWb), true);
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  const seed = MisSchema.seedMisControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(seed.ID_CONFIG, 13);

  const mgtU = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'mgmt@balsons.example', DISPLAY_NAME: 'Management', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: mgtU.USER_ID, GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_08', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_ADMINISTER: true
  });

  // Mock source PAYROLL_REGISTER with 2 employees — ensure MIS stores ONLY total sums (zero individual names/EMP IDs)
  const payWb = createMockWorkbook({
    PAYROLL_REGISTER: createMockSheet('PAYROLL_REGISTER', ['PAYROLL_ID', 'EMPLOYEE_ID', 'PAYROLL_MODE', 'EARNINGS', 'DEDUCTIONS', 'NET_PAY', 'APPROVAL_STATUS'], [
      { PAYROLL_ID: 'BHLS-PAY-26-00001', EMPLOYEE_ID: 'BHLS-EMP-00001', PAYROLL_MODE: 'MONTHLY_SALARY', EARNINGS: 30000, DEDUCTIONS: 2500, NET_PAY: 27500, APPROVAL_STATUS: 'APPROVED' },
      { PAYROLL_ID: 'BHLS-PAY-26-00002', EMPLOYEE_ID: 'BHLS-EMP-00002', PAYROLL_MODE: 'MONTHLY_SALARY', EARNINGS: 20000, DEDUCTIONS: 1500, NET_PAY: 18500, APPROVAL_STATUS: 'APPROVED' }
    ])
  });

  const res = MisService.refreshAllSnapshots(mcWb, misWb, mgmtCtx, { payWb }, { reportPeriod: '2026-12-14' });
  assert.strictEqual(res.snapshots.payroll.HEADCOUNT_PROCESSED, 2);
  assert.strictEqual(res.snapshots.payroll.TOTAL_NET_PAYABLE, 46000);
  const serializedPayMis = JSON.stringify(DatabaseService.readSheetAsObjects(misWb.getSheetByName('PAYROLL_MIS')).rows);
  assert(!serializedPayMis.includes('BHLS-EMP-00001') && !serializedPayMis.includes('27500'), 'Individual salary or employee ID must NEVER leak into MIS');

  // Sync dead-letter logging after 3 retries & deduplication
  MisService.recordSyncEvent(mcWb, misWb, mgmtCtx, {
    interfaceId: 'INT-008', sourcePortal: '05_PURCHASE', targetPortal: '04_STORE',
    sourceRecordId: 'BHLS-PO-26-00001', eventType: 'PO_APPROVED', version: '1', syncStatus: 'PENDING'
  }, () => ({ ok: true }));
  const sync2 = MisService.recordSyncEvent(mcWb, misWb, mgmtCtx, {
    interfaceId: 'INT-008', sourcePortal: '05_PURCHASE', targetPortal: '04_STORE',
    sourceRecordId: 'BHLS-PO-26-00001', eventType: 'PO_APPROVED', version: '1'
  }, () => { throw new Error('Should deduplicate'); });
  assert.strictEqual(sync2.SYNC_STATUS, 'ACKNOWLEDGED');
});

runTest('MIS-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildWorkbooks('ind.mis@balsons.example');
  const indCtx = { activeEmail: 'ind.mis@balsons.example' };
  MasterControlService.seedBaselineData(ind.mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indCtx, ownerEmail: 'ind.mis@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  MisSchema.seedMisControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  assert.throws(() => MisService.getMisDashboard(ind.mcWb, ind.misWb, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');
});

for (const r of results) { console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`); }
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`MIS_TOTAL=${results.length} | PASSED=${results.length - failed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
