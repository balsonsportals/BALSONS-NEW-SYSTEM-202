/**
 * Phase 4 Portal 00 (00_MASTER_CONTROL) Functional, Security, UI & Independent Verification Suite
 * Covers Doc07 Step F (Functional Testing) & Step G (Independent Verification) offline in Node.js.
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
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const mockCtrl = installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb' },
  sessionEmail: 'owner@balsons.example'
});

const { ErrorService } = require(path.join(coreDir, 'ErrorService.gs'));
const { ConfigService } = require(path.join(coreDir, 'ConfigService.gs'));
const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { IDService } = require(path.join(coreDir, 'IDService.gs'));
const { IdentityService } = require(path.join(coreDir, 'IdentityService.gs'));
const { AuditService } = require(path.join(coreDir, 'AuditService.gs'));
const { AuthService, BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { AccessService } = require(path.join(coreDir, 'AccessService.gs'));
const { ValidationService } = require(path.join(coreDir, 'ValidationService.gs'));
const { WorkflowService } = require(path.join(coreDir, 'WorkflowService.gs'));
const { IntegrationService } = require(path.join(coreDir, 'IntegrationService.gs'));
const { FileService } = require(path.join(coreDir, 'FileService.gs'));
const { BackupService, ReportService } = require(path.join(coreDir, 'BackupService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));

function buildFreshMcWorkbook(ownerEmail) {
  const sheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    sheets[name] = createMockSheet(name, headers, []);
  }
  const wb = createMockWorkbook(sheets);
  wb.getOwner = () => ({ getEmail: () => ownerEmail });
  return wb;
}

const results = [];
function runTest(id, stage, fn) {
  try {
    fn();
    results.push({ id, stage, status: 'PASS', error: null });
  } catch (err) {
    results.push({ id, stage, status: 'FAIL', error: err.message });
  }
}

// ---------- STATIC & UI CHECKS ----------
runTest('MC-STAT-01', 'Step F/Static', () => {
  for (const f of ['MasterControlService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(mcDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\b(addEditor|addViewer|removeEditor|removeViewer)\b/.test(code));
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(mcDir, 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifest.timeZone, 'Asia/Kolkata');
  assert.strictEqual(manifest.runtimeVersion, 'V8');
  assert(!manifest.oauthScopes.some(s => s.includes('/auth/drive')), 'Auto Drive scope must not be enabled');
});

runTest('MC-STAT-02', 'Step F/UI', () => {
  const sidebar = fs.readFileSync(path.join(mcDir, 'MasterControlSidebar.html'), 'utf8');
  const launcher = fs.readFileSync(path.join(mcDir, 'PortalLauncherDialog.html'), 'utf8');
  for (const btnId of ['btn-refresh-health', 'btn-save-user', 'btn-reset-user', 'btn-save-lookup', 'btn-save-cr', 'btn-load-audit']) {
    assert(sidebar.includes(`id="${btnId}"`), `Missing button ${btnId}`);
    assert(sidebar.includes(`getElementById('${btnId}').addEventListener`), `Dead button without handler: ${btnId}`);
  }
  assert(sidebar.includes('<option value="">-- Select Primary Portal --</option>'), 'Missing non-default blank option');
  assert(sidebar.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  assert(launcher.includes('BALSONS ENTERPRISE PORTAL LAUNCHER'));
});

// ---------- SHARED WORKBOOK FOR FUNCTIONAL SUITE ----------
const wb = buildFreshMcWorkbook('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };

runTest('MC-FUNC-01', 'Step F/Seed&Bootstrap', () => {
  const seeded = MasterControlService.seedBaselineData(wb);
  assert.strictEqual(seeded.ACCESS_GROUPS, 11);
  assert.strictEqual(seeded.ROLES, 18);
  assert.strictEqual(seeded.PORTAL_REGISTER, 10);
  const boot = BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx,
    ownerEmail: 'owner@balsons.example',
    displayName: 'BALSONS Director Admin',
    accessConfigRows: DatabaseService.readSheetAsObjects(wb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: wb.getSheetByName('USERS'),
    groupMembersSheet: wb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: wb.getSheetByName('ACCESS_CONFIG'),
    accessAuditSheet: wb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  assert.strictEqual(boot.superAdminUserId, 'BHLS-USR-00001');
  // Second seed must be idempotent (0 duplicates)
  assert.strictEqual(MasterControlService.seedBaselineData(wb).ACCESS_GROUPS, 0);
});

runTest('MC-FUNC-02', 'Step F/Health&Launcher', () => {
  const dash = MasterControlService.getDashboardAndHealth(wb, ownerCtx);
  assert.strictEqual(dash.metrics.activeUsers, 1);
  assert.strictEqual(dash.metrics.logicalGroups, 11);
  assert.strictEqual(dash.securityPosture.autoDrivePermissions, 'OFF');
  const launcher = MasterControlService.getLauncherForUser(wb, ownerCtx);
  assert.strictEqual(launcher.length, 10);
  assert.strictEqual(launcher.find(x => x.portalId === 'PORTAL_00').authorized, true);
  assert.strictEqual(launcher.find(x => x.portalId === 'PORTAL_03').authorized, false);
});

let mgmtUserId = '';
let storeUserId = '';
runTest('MC-FUNC-03', 'Step F/UserLifecycle', () => {
  const uMgmt = MasterControlService.registerUser(wb, ownerCtx, {
    GOOGLE_EMAIL: 'mgmt@balsons.example', DISPLAY_NAME: 'Exec Director', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08'
  });
  mgmtUserId = uMgmt.USER_ID;
  assert.strictEqual(mgmtUserId, 'BHLS-USR-00002');
  const uStore = MasterControlService.registerUser(wb, ownerCtx, {
    GOOGLE_EMAIL: 'storemgr@balsons.example', DISPLAY_NAME: 'Store Head', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_04'
  });
  storeUserId = uStore.USER_ID;

  // Duplicate email & bad email rejected
  assert.throws(() => MasterControlService.registerUser(wb, ownerCtx, {
    GOOGLE_EMAIL: 'mgmt@balsons.example', DISPLAY_NAME: 'Dup', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08'
  }), /already exists/);
  assert.throws(() => MasterControlService.registerUser(wb, ownerCtx, {
    GOOGLE_EMAIL: 'not-an-email', DISPLAY_NAME: 'Bad', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08'
  }), /Invalid Google email/);

  // Deactivate & reactivate
  const off = MasterControlService.updateUserStatus(wb, ownerCtx, { USER_ID: storeUserId, USER_STATUS: 'SUSPENDED', REASON: 'Audit check' });
  assert.strictEqual(off.USER_STATUS, 'SUSPENDED');
  const on = MasterControlService.updateUserStatus(wb, ownerCtx, { USER_ID: storeUserId, USER_STATUS: 'ACTIVE', REASON: 'Cleared' });
  assert.strictEqual(on.USER_STATUS, 'ACTIVE');
});

runTest('MC-FUNC-04', 'Step F/Groups&Segregation', () => {
  MasterControlService.assignGroupMember(wb, ownerCtx, {
    USER_ID: mgmtUserId, GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: ''
  });
  MasterControlService.assignGroupMember(wb, ownerCtx, {
    USER_ID: storeUserId, GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: ''
  });
  // Assigning GRP_PURCHASE to GRP_STORE member MUST fail immediately!
  assert.throws(() => MasterControlService.assignGroupMember(wb, ownerCtx, {
    USER_ID: storeUserId, GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: ''
  }), /Store and Purchase/);
  // Inverted dates rejected
  assert.throws(() => MasterControlService.assignGroupMember(wb, ownerCtx, {
    USER_ID: storeUserId, GROUP_ID: 'BHLS-GRP-008', EFFECTIVE_FROM: '2026-12-10', EFFECTIVE_TO: '2026-12-01'
  }), /failed server validation/);
});

runTest('MC-FUNC-05', 'Step F/Permissions&PayrollBlock', () => {
  const pMgmt = MasterControlService.grantPortalPermission(wb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_00', MODULE_NAME: 'CHANGE_REGISTER',
    CAN_VIEW: true, CAN_APPROVE: true, CAN_REJECT: true
  });
  assert.strictEqual(pMgmt.PORTAL_ID, 'PORTAL_00');
  // Attempting to grant PORTAL_03 Payroll access to GRP_MANAGEMENT MUST fail!
  assert.throws(() => MasterControlService.grantPortalPermission(wb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*', CAN_VIEW: true
  }), /Payroll records are restricted/);
});

runTest('MC-FUNC-06', 'Step F/IdConfig&Lookups', () => {
  const gep = MasterControlService.registerIdCategory(wb, ownerCtx, {
    ID_CATEGORY: 'GEP', ID_PREFIX: 'BHLS-GEP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1
  });
  assert.strictEqual(gep.ID_PREFIX, 'BHLS-GEP');
  assert.throws(() => MasterControlService.registerIdCategory(wb, ownerCtx, {
    ID_CATEGORY: 'BAD', ID_PREFIX: 'JTRWF-BAD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1
  }), /forbidden|BHLS/i);

  const lkp = MasterControlService.addLookupValue(wb, ownerCtx, { DOMAIN: 'UOM', CODE: 'NOS', LABEL: 'Numbers', SORT_ORDER: 1 });
  assert.strictEqual(lkp.LOOKUP_ID, 'BHLS-LKP-00001');
  assert.throws(() => MasterControlService.addLookupValue(wb, ownerCtx, { DOMAIN: 'UOM', CODE: 'NOS', LABEL: 'Dup', SORT_ORDER: 2 }), /already exists/);
});

runTest('MC-FUNC-07', 'Step F/ChangeRequestWorkflow', () => {
  const cr = MasterControlService.createChangeRequest(wb, ownerCtx, {
    AFFECTED_PORTAL: 'PORTAL_01', EXISTING_BASELINE: 'Baseline', PROPOSED_CHANGE: 'Add shift', IMPACT_ASSESSMENT: 'Low', ROLLBACK_PLAN: 'Revert'
  });
  assert.strictEqual(cr.CHANGE_ID, 'BHLS-CR-26-0001');
  // Self-approval by creator (ownerCtx) blocked
  assert.throws(() => MasterControlService.decideChangeRequest(wb, ownerCtx, {
    CHANGE_ID: cr.CHANGE_ID, DECISION: 'APPROVED'
  }), /own submitted request/);

  // Non-authoritative Store Mgr blocked
  assert.throws(() => MasterControlService.decideChangeRequest(wb, { activeEmail: 'storemgr@balsons.example' }, {
    CHANGE_ID: cr.CHANGE_ID, DECISION: 'APPROVED'
  }), /Permission denied/);

  // Rejection without reason blocked
  const mgmtCtx = { activeEmail: 'mgmt@balsons.example' };
  assert.throws(() => MasterControlService.decideChangeRequest(wb, mgmtCtx, {
    CHANGE_ID: cr.CHANGE_ID, DECISION: 'REJECTED', REASON: ''
  }), /Reason is mandatory/);

  // Valid approval by separate MANAGEMENT user
  const approved = MasterControlService.decideChangeRequest(wb, mgmtCtx, {
    CHANGE_ID: cr.CHANGE_ID, DECISION: 'APPROVED', REASON: 'Approved for Gate'
  });
  assert.strictEqual(approved.CR_STATUS, 'APPROVED');
  assert.strictEqual(approved.APPROVED_BY, mgmtUserId);
});

runTest('MC-FUNC-08', 'Step F/Audit&DrivePreview&Backup', () => {
  const logs = MasterControlService.queryAuditLogs(wb, ownerCtx, 5);
  assert(logs.length > 0 && logs.length <= 5);
  const diff = MasterControlService.previewDriveAcl(wb, ownerCtx, ['old@balsons.example'], ['new@balsons.example']);
  assert.strictEqual(diff.mode, 'PREVIEW_ONLY');
  assert.strictEqual(diff.applied, false);
  const bkp = MasterControlService.createBackupManifest(wb, ownerCtx, 'drv-snap-1');
  assert.strictEqual(bkp.WORKBOOK_CODE, '00_MASTER_CONTROL');
  assert.strictEqual(bkp.RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
});

runTest('MC-FUNC-09', 'Step F/CodeGsRpcWrapper', () => {
  const codeSrc = fs.readFileSync(path.join(mcDir, 'Code.gs'), 'utf8');
  const prevGetActiveSs = global.SpreadsheetApp.getActiveSpreadsheet;
  global.SpreadsheetApp.getActiveSpreadsheet = () => wb;
  const sandbox = {
    ErrorService, ConfigService, DatabaseService, IDService, IdentityService, AuditService,
    AuthService, BootstrapService, AccessService, ValidationService, WorkflowService,
    IntegrationService, FileService, BackupService, ReportService, MasterControlFoundation, MasterControlService,
    SpreadsheetApp: { openById: () => wb, getActiveSpreadsheet: () => wb, flush: () => {} },
    Session: { getActiveUser: () => ({ getEmail: () => 'owner@balsons.example' }) }
  };
  vm.createContext(sandbox);
  vm.runInContext(codeSrc, sandbox);

  try {
    const dashRes = sandbox.mcApi_getDashboardAndHealth();
    assert.strictEqual(dashRes.ok, true);
    assert.strictEqual(dashRes.data.metrics.logicalGroups, 11);

    const launchRes = sandbox.mcApi_getLauncherPortals();
    assert.strictEqual(launchRes.ok, true);
    assert.strictEqual(launchRes.data.length, 10);

    const usersRes = sandbox.mcApi_listUsers();
    assert.strictEqual(usersRes.ok, true);
    assert(usersRes.data.length >= 3);

    const auditRes = sandbox.mcApi_queryAuditLogs({ limit: 3 });
    assert.strictEqual(auditRes.ok, true);
    assert.strictEqual(auditRes.data.length, 3);

    // Unauthorised user hitting RPC wrapper fails safely with user-friendly envelope
    mockCtrl.setSessionEmail('rogue@balsons.example');
    const deniedRes = sandbox.mcApi_registerUser({ GOOGLE_EMAIL: 'x@y.com', DISPLAY_NAME: 'X', PRIMARY_PORTAL: 'PORTAL_01', USER_STATUS: 'ACTIVE' });
    assert.strictEqual(deniedRes.ok, false);
    assert.strictEqual(deniedRes.code, 'ERR_AUTH_USER_NOT_REGISTERED');
  } finally {
    mockCtrl.setSessionEmail('owner@balsons.example');
    global.SpreadsheetApp.getActiveSpreadsheet = prevGetActiveSs;
  }
});

// ---------- STEP G: INDEPENDENT VERIFICATION ON SEPARATE FRESH DATASET ----------
runTest('MC-IND-01', 'Step G/IndependentDataset', () => {
  const indWb = buildFreshMcWorkbook('ind.owner@balsons.example');
  MasterControlService.seedBaselineData(indWb);
  const indOwner = { activeEmail: 'ind.owner@balsons.example' };
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indOwner, ownerEmail: 'ind.owner@balsons.example', displayName: 'Independent Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(indWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: indWb.getSheetByName('USERS'), groupMembersSheet: indWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: indWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: indWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  const op = MasterControlService.registerUser(indWb, indOwner, {
    GOOGLE_EMAIL: 'ind.gate@balsons.example', DISPLAY_NAME: 'Ind Gate', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_01'
  });
  // Unassigned active user still denied everywhere (default-deny)
  assert.throws(() => MasterControlService.getDashboardAndHealth(indWb, { activeEmail: 'ind.gate@balsons.example' }), /Permission denied/);
  // CR rejection workflow with reason verified end-to-end
  const dir = MasterControlService.registerUser(indWb, indOwner, {
    GOOGLE_EMAIL: 'ind.dir@balsons.example', DISPLAY_NAME: 'Ind Dir', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08'
  });
  MasterControlService.assignGroupMember(indWb, indOwner, { USER_ID: dir.USER_ID, GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(indWb, indOwner, {
    GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_00', MODULE_NAME: 'CHANGE_REGISTER', CAN_VIEW: true, CAN_APPROVE: true, CAN_REJECT: true
  });
  const cr = MasterControlService.createChangeRequest(indWb, indOwner, {
    AFFECTED_PORTAL: 'PORTAL_04', EXISTING_BASELINE: 'Old', PROPOSED_CHANGE: 'New', IMPACT_ASSESSMENT: 'Med', ROLLBACK_PLAN: 'Undo'
  });
  const rej = MasterControlService.decideChangeRequest(indWb, { activeEmail: 'ind.dir@balsons.example' }, {
    CHANGE_ID: cr.CHANGE_ID, DECISION: 'REJECTED', REASON: 'Incomplete impact details'
  });
  assert.strictEqual(rej.CR_STATUS, 'REJECTED');
  // Blank identity still fails closed
  assert.throws(() => MasterControlService.listUsers(indWb, { activeEmail: '' }), /could not be verified/);
  // Suppress unused variable lint
  assert(op.USER_ID === 'BHLS-USR-00002');
});

const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL');
for (const r of results) {
  console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`);
}
console.log(`MC_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed.length}`);
if (failed.length > 0) { process.exit(1); }
