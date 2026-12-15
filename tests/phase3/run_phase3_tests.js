/**
 * Phase 3 Automated Test Suite — Shared Governance, Security & Core Services
 * Executes Level 1 Static, Level 2 Unit, Level 3 Component, and Level 5 Security tests
 * locally in Node.js without touching Google production accounts or sheets.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const Module = require('module');

// Allow Node.js require() to load .gs files natively
Module._extensions['.gs'] = Module._extensions['.js'];

const rootDir = path.resolve(__dirname, '../..');
const coreDir = path.join(rootDir, 'src', 'core');
const uiDir = path.join(rootDir, 'src', 'ui_shared');
const { createMockSheet, installGasMocks } = require('../helpers/gas_mock');

// Pre-install clean baseline GAS mocks
const mockCtrl = installGasMocks({
  properties: {
    ENV_NAME: 'QA',
    MASTER_CONTROL_ID: 'qa-mc-sheet-id',
    WB_01_GATE_ENTRY_ID: 'qa-ge-sheet-id'
  },
  sessionEmail: 'admin@balsons.example',
  driveFiles: {
    'drv-valid-01': { name: 'BHLS-SOP-01_v1.pdf', trashed: false },
    'drv-trashed-02': { name: 'old.pdf', trashed: true }
  }
});

// Load all core modules cleanly
const { ErrorService, NotificationService } = require(path.join(coreDir, 'ErrorService.gs'));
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
const { BalsonsUI } = require(path.join(uiDir, 'ui_client.js'));

const results = [];
function runTest(id, category, fn) {
  try {
    fn();
    results.push({ id, category, status: 'PASS', error: null });
  } catch (err) {
    results.push({ id, category, status: 'FAIL', error: err.message });
  }
}

// ---------- LEVEL 1: STATIC VERIFICATION ----------
runTest('PH3-STAT-01', 'Static', () => {
  const gsFiles = fs.readdirSync(coreDir).filter(f => f.endsWith('.gs'));
  assert.strictEqual(gsFiles.length, 14, 'Expected 14 .gs files in src/core');
  for (const file of gsFiles) {
    const code = fs.readFileSync(path.join(coreDir, file), 'utf8');
    new vm.Script(code, { filename: file });
    assert(!/\b(addEditor|addViewer|removeEditor|removeViewer|setSharing)\b/.test(code), `Disallowed Drive ACL mutation in ${file}`);
    assert(!/AIza[0-9A-Za-z\-_]{30,}/.test(code), `Hardcoded key pattern in ${file}`);
  }
  assert.strictEqual(Object.keys(MasterControlFoundation.MASTER_CONTROL_HEADERS).length, 16, 'Expected 16 Master Control sheet schemas');
});

runTest('PH3-STAT-02', 'Static-UI', () => {
  const tokensCss = fs.readFileSync(path.join(uiDir, 'tokens.css'), 'utf8');
  for (const hex of ['#0097B2', '#E64646', '#17313A', '#FFFFFF', '#EAF5F7', '#D8E2E5', '#62757B']) {
    assert(tokensCss.includes(hex), `Missing official brand color ${hex}`);
  }
  const html = fs.readFileSync(path.join(uiDir, 'ui_shell.html'), 'utf8');
  assert(html.includes('Difficult We Do Easily, Impossible Takes Little Time...!'), 'Missing official slogan');
  assert(!/crane supplier/i.test(html), 'Forbidden crane supplier portrayal');
  assert(BalsonsUI.escapeHtml('<script>alert(1)</script>') === '&lt;script&gt;alert(1)&lt;/script&gt;');
});

// ---------- SHARED FIXTURES FOR LEVEL 2/3/5 ----------
const groups = [
  { GROUP_ID: 'BHLS-GRP-001', GROUP_CODE: 'GRP_SUPER_ADMIN', ACTIVE_STATUS: true, RECORD_STATUS: 'ACTIVE' },
  { GROUP_ID: 'BHLS-GRP-002', GROUP_CODE: 'GRP_MANAGEMENT', ACTIVE_STATUS: true, RECORD_STATUS: 'ACTIVE' },
  { GROUP_ID: 'BHLS-GRP-005', GROUP_CODE: 'GRP_PAYROLL', ACTIVE_STATUS: true, RECORD_STATUS: 'ACTIVE' },
  { GROUP_ID: 'BHLS-GRP-006', GROUP_CODE: 'GRP_STORE', ACTIVE_STATUS: true, RECORD_STATUS: 'ACTIVE' },
  { GROUP_ID: 'BHLS-GRP-007', GROUP_CODE: 'GRP_PURCHASE', ACTIVE_STATUS: true, RECORD_STATUS: 'ACTIVE' },
  { GROUP_ID: 'BHLS-GRP-003', GROUP_CODE: 'GRP_GATE', ACTIVE_STATUS: true, RECORD_STATUS: 'ACTIVE' }
];
const users = [
  { USER_ID: 'BHLS-USR-00001', GOOGLE_EMAIL: 'admin@balsons.example', DISPLAY_NAME: 'Admin', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: true, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00002', GOOGLE_EMAIL: 'director@balsons.example', DISPLAY_NAME: 'Director', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00003', GOOGLE_EMAIL: 'store@balsons.example', DISPLAY_NAME: 'Store Mgr', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00004', GOOGLE_EMAIL: 'purchase@balsons.example', DISPLAY_NAME: 'Purchase Mgr', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00005', GOOGLE_EMAIL: 'payroll@balsons.example', DISPLAY_NAME: 'Payroll Officer', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00006', GOOGLE_EMAIL: 'inactive@balsons.example', DISPLAY_NAME: 'Former User', USER_STATUS: 'INACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00007', GOOGLE_EMAIL: 'conflict@balsons.example', DISPLAY_NAME: 'Conflict User', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' },
  { USER_ID: 'BHLS-USR-00008', GOOGLE_EMAIL: 'gate@balsons.example', DISPLAY_NAME: 'Gate Op', USER_STATUS: 'ACTIVE', IS_SUPER_ADMIN: false, RECORD_STATUS: 'ACTIVE' }
];
const memberships = [
  { MEMBERSHIP_ID: 'M1', USER_ID: 'BHLS-USR-00001', GROUP_ID: 'BHLS-GRP-001', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M2', USER_ID: 'BHLS-USR-00002', GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M3', USER_ID: 'BHLS-USR-00003', GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M4', USER_ID: 'BHLS-USR-00004', GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M5', USER_ID: 'BHLS-USR-00005', GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M6', USER_ID: 'BHLS-USR-00007', GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M7', USER_ID: 'BHLS-USR-00007', GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' },
  { MEMBERSHIP_ID: 'M8', USER_ID: 'BHLS-USR-00008', GROUP_ID: 'BHLS-GRP-003', EFFECTIVE_FROM: '2026-01-01', EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' }
];
const perms = [
  { PERMISSION_ID: 'P1', GROUP_ID: 'BHLS-GRP-001', PORTAL_ID: 'PORTAL_00', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_ADMINISTER: true, RECORD_STATUS: 'ACTIVE' },
  { PERMISSION_ID: 'P2', GROUP_ID: 'BHLS-GRP-002', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true, CAN_APPROVE: true, CAN_REJECT: true, RECORD_STATUS: 'ACTIVE' },
  { PERMISSION_ID: 'P3', GROUP_ID: 'BHLS-GRP-002', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*', CAN_VIEW: true, RECORD_STATUS: 'ACTIVE' }, // Even if mistakenly granted in matrix, AccessService MUST still isolate Payroll!
  { PERMISSION_ID: 'P4', GROUP_ID: 'BHLS-GRP-005', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, RECORD_STATUS: 'ACTIVE' },
  { PERMISSION_ID: 'P5', GROUP_ID: 'BHLS-GRP-006', PORTAL_ID: 'PORTAL_04', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_APPROVE: true, RECORD_STATUS: 'ACTIVE' },
  { PERMISSION_ID: 'P6', GROUP_ID: 'BHLS-GRP-007', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_APPROVE: true, CAN_REJECT: true, RECORD_STATUS: 'ACTIVE' },
  { PERMISSION_ID: 'P7', GROUP_ID: 'BHLS-GRP-003', PORTAL_ID: 'PORTAL_01', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, RECORD_STATUS: 'ACTIVE' }
];
const approvalMatrix = [
  { RULE_ID: 'BHLS-APR-00009', PORTAL_ID: 'PORTAL_05', WORKFLOW_TYPE: 'PO_APPROVAL', MIN_VALUE: 0, MAX_VALUE: 50000, APPROVER_ROLE_ID: 'BHLS-ROL-011', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
];

// ---------- LEVEL 2/3 UNIT & COMPONENT TESTS ----------
runTest('PH3-UNIT-01', 'ConfigService', () => {
  const env = ConfigService.validateEnvironmentConfig();
  assert.strictEqual(env.envName, 'QA');
  assert.strictEqual(ConfigService.getWorkbookId('01_GATE_ENTRY'), 'qa-ge-sheet-id');
  assert.throws(() => ConfigService.parseAccessConfig([{ SETTING_KEY: 'DEFAULT_ACCESS', SETTING_VALUE: 'ALLOW' }]), /DENY/);
});

runTest('PH3-UNIT-02', 'ErrorService', () => {
  const safeRes = ErrorService.executeSafely(() => { throw new Error('secret-spreadsheet-id-xyz'); });
  assert.strictEqual(safeRes.ok, false);
  assert.strictEqual(safeRes.code, 'ERR_SYS_UNEXPECTED');
  assert(!safeRes.userMessage.includes('secret-spreadsheet-id-xyz'), 'Internal exception leaked to UI');
  const alert = NotificationService.buildAlert('Admin@BALSONS.example', 'Test', 'Body', false);
  assert.strictEqual(alert.recipient, 'admin@balsons.example');
});

runTest('PH3-UNIT-03', 'Database&IDService', () => {
  const idCfgSheet = createMockSheet('ID_CONFIG', ['ID_CATEGORY', 'ID_PREFIX', 'YEAR_FORMAT', 'SEQUENCE_LENGTH', 'RESET_RULE', 'NEXT_SEQUENCE', 'ACTIVE', 'UPDATED_AT'], [
    { ID_CATEGORY: 'GEP', ID_PREFIX: 'BHLS-GEP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'BAD', ID_PREFIX: 'JTRWF-GEP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ]);
  const personSheet = createMockSheet('PERSON_ENTRY', ['ENTRY_ID', 'PERSON_NAME'], [{ ENTRY_ID: 'BHLS-GEP-26-00001', PERSON_NAME: 'Existing' }]);
  const id1 = IDService.generateNextId(idCfgSheet, 'GEP', personSheet, 'ENTRY_ID', new Date('2026-12-14T10:00:00Z'));
  assert.strictEqual(id1, 'BHLS-GEP-26-00002', 'Should skip colliding 00001 and issue 00002');
  const afterCfg = DatabaseService.readSheetAsObjects(idCfgSheet).rows[0];
  assert.strictEqual(afterCfg.NEXT_SEQUENCE, 3);
  assert.throws(() => IDService.generateNextId(idCfgSheet, 'BAD', personSheet, 'ENTRY_ID'), /prefix|JTRWF/i);

  mockCtrl.setLockBusy(true);
  assert.throws(() => DatabaseService.withLock(() => 'never'), /ERR_LOCK_TIMEOUT|System busy/);
  mockCtrl.setLockBusy(false);
});

runTest('PH3-UNIT-04', 'ValidationService', () => {
  const schema = {
    fields: [
      { name: 'ITEM_ID', type: 'TEXT', required: true, fkSet: { 'BHLS-ITM-00001': true } },
      { name: 'QUANTITY', type: 'DECIMAL', required: true, gt: 0 },
      { name: 'ENTRY_TIME', type: 'DATETIME', required: true },
      { name: 'EXIT_TIME', type: 'DATETIME', required: false },
      { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
    ],
    datePairs: [['ENTRY_TIME', 'EXIT_TIME']],
    idempotencyCol: 'IDEMPOTENCY_KEY',
    existingRows: [{ IDEMPOTENCY_KEY: 'dup-1' }]
  };
  ValidationService.validateRecord(schema, { ITEM_ID: 'BHLS-ITM-00001', QUANTITY: 5, ENTRY_TIME: '2026-12-14T08:00:00Z', EXIT_TIME: '2026-12-14T17:00:00Z', IDEMPOTENCY_KEY: 'new-1' });
  assert.throws(() => ValidationService.validateRecord(schema, { ITEM_ID: 'MISSING', QUANTITY: -1, ENTRY_TIME: '2026-12-14T10:00:00Z', EXIT_TIME: '2026-12-14T08:00:00Z', IDEMPOTENCY_KEY: 'new-2' }));
  assert.throws(() => ValidationService.validateRecord(schema, { ITEM_ID: 'BHLS-ITM-00001', QUANTITY: 2, ENTRY_TIME: '2026-12-14T08:00:00Z', IDEMPOTENCY_KEY: 'dup-1' }), /Duplicate/);
  assert.throws(() => ValidationService.validateStateTransition('PERSON_ENTRY', 'EXITED', 'INSIDE'), /Invalid state transition/);
  ValidationService.validateStateTransition('PURCHASE_REQUESTS', 'SUBMITTED', 'APPROVED');
});

runTest('PH3-UNIT-05', 'WorkflowService', () => {
  const sink = { rows: [] };
  assert.throws(() => WorkflowService.processDecision({
    ctx: { activeEmail: 'purchase@balsons.example' }, portalId: 'PORTAL_05', workflowType: 'PO_APPROVAL',
    decision: 'REJECTED', reason: '', targetRecord: { RECORD_ID: 'BHLS-PO-26-00001', CREATED_BY: 'BHLS-USR-00002' },
    users, accessGroups: groups, groupMembers: memberships, permissions: perms, approvalMatrix, auditSink: sink
  }), /Reason is mandatory/);

  const approved = WorkflowService.processDecision({
    ctx: { activeEmail: 'purchase@balsons.example' }, portalId: 'PORTAL_05', workflowType: 'PO_APPROVAL',
    decision: 'APPROVED', targetRecord: { RECORD_ID: 'BHLS-PO-26-00001', CREATED_BY: 'BHLS-USR-00002' },
    stateEntity: 'PURCHASE_ORDERS', fromState: 'PENDING_APPROVAL', toState: 'APPROVED',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms, approvalMatrix, auditSink: sink
  });
  assert.strictEqual(approved.APPROVING_USER, 'BHLS-USR-00004');
  assert.strictEqual(sink.rows.length, 1);
});

runTest('PH3-UNIT-06', 'IntegrationService', () => {
  const evt = IntegrationService.buildSyncEvent({ interfaceId: 'INT-008', sourcePortal: 'PORTAL_05', targetPortal: 'PORTAL_04', entityType: 'PO', sourceRecordId: 'BHLS-PO-26-00001' });
  const reg = [];
  const res1 = IntegrationService.consumeSyncEvent(evt, reg, () => 'WRITTEN');
  assert.strictEqual(res1.status, 'ACKNOWLEDGED');
  reg.push(Object.assign({}, evt));
  const res2 = IntegrationService.consumeSyncEvent(evt, reg, () => { throw new Error('Should not re-apply'); });
  assert.strictEqual(res2.duplicateSkipped, true);

  const failingEvt = IntegrationService.buildSyncEvent({ interfaceId: 'INT-008', sourcePortal: 'PORTAL_05', targetPortal: 'PORTAL_04', entityType: 'PO', sourceRecordId: 'BHLS-PO-26-00002' });
  IntegrationService.consumeSyncEvent(failingEvt, [], () => { throw new Error('boom'); });
  IntegrationService.consumeSyncEvent(failingEvt, [], () => { throw new Error('boom'); });
  const res3 = IntegrationService.consumeSyncEvent(failingEvt, [], () => { throw new Error('boom'); });
  assert.strictEqual(res3.status, 'DEAD_LETTER');

  assert.throws(() => IntegrationService.verifyFailClosedEligibility({ ELIGIBILITY_STATUS: 'ELIGIBLE', SOURCE_SYNCED_AT: '2026-12-14T00:00:00Z' }, 60, new Date('2026-12-14T05:00:00Z')), /stale/);
  assert.throws(() => IntegrationService.verifyFailClosedEligibility({ ELIGIBILITY_STATUS: 'EXPIRED', SOURCE_SYNCED_AT: '2026-12-14T04:55:00Z' }, 60, new Date('2026-12-14T05:00:00Z')), /EXPIRED/);
  assert.strictEqual(IntegrationService.verifyFailClosedEligibility({ ELIGIBILITY_STATUS: 'ELIGIBLE', CONTRACT_VALID_TO: '2026-12-31', SOURCE_SYNCED_AT: '2026-12-14T04:55:00Z' }, 60, new Date('2026-12-14T05:00:00Z')).eligible, true);
});

runTest('PH3-UNIT-07', 'File&Backup&Report&UI', () => {
  assert.strictEqual(FileService.validateUploadMeta('permit.pdf', 'application/pdf', 1024).valid, true);
  assert.throws(() => FileService.validateUploadMeta('hack.exe', 'application/octet-stream', 500), /disallowed/);
  assert.strictEqual(FileService.verifyDriveFileReference('drv-valid-01').status, 'VERIFIED');
  assert.strictEqual(FileService.verifyDriveFileReference('drv-trashed-02').status, 'BROKEN_REF');

  const adj = BackupService.reconcilePostRestoreSequences([{ ID_CATEGORY: 'GEP', NEXT_SEQUENCE: 10 }], { GEP: 25 });
  assert.strictEqual(adj[0].safeNextSequence, 26);
  assert.strictEqual(BackupService.buildBackupManifest('01_GATE_ENTRY', 'drv-valid-01', { PERSON_ENTRY: 12 }).RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
  assert.strictEqual(ReportService.stampMisFreshness('2026-12-14', '2026-12-14T00:00:00Z', 60, false, new Date('2026-12-14T03:00:00Z')).DATA_FRESHNESS, 'STALE');

  const launcher = MasterControlFoundation.getLauncherPortalList({
    ctx: { activeEmail: 'director@balsons.example' },
    users, accessGroups: groups, groupMembers: memberships, permissions: perms,
    portalRegister: [
      { PORTAL_ID: 'PORTAL_03', PORTAL_CODE: '03_PAYROLL', PORTAL_NAME: 'Payroll', SPREADSHEET_URL: 'https://sheets.example/pay', PORTAL_STATUS: 'LIVE' },
      { PORTAL_ID: 'PORTAL_05', PORTAL_CODE: '05_PURCHASE', PORTAL_NAME: 'Purchase', SPREADSHEET_URL: 'https://sheets.example/pur', PORTAL_STATUS: 'LIVE' }
    ]
  });
  assert.strictEqual(launcher.find(x => x.portalId === 'PORTAL_03').authorized, false);
  assert.strictEqual(launcher.find(x => x.portalId === 'PORTAL_03').spreadsheetUrl, '');
  assert.strictEqual(launcher.find(x => x.portalId === 'PORTAL_05').authorized, true);

  let btn = { disabled: false };
  let rpcErr = null;
  BalsonsUI.submitAction({ serverFn: 'saveGate', payload: { PERSON_NAME: '' }, requiredFields: ['PERSON_NAME'], buttonEl: btn, onError: e => { rpcErr = e; } });
  assert.strictEqual(rpcErr.code, 'ERR_VAL_REQUIRED');
});

// ---------- LEVEL 5: SECURITY TESTS (SEC-01 .. SEC-12) ----------
runTest('SEC-01', 'Security-Identity', () => {
  const sink = { rows: [] };
  assert.throws(() => AuthService.authenticate({ activeEmail: '' }, users, sink), /could not be verified/);
  assert.throws(() => IdentityService.resolveIdentity({ activeEmail: null }), /could not be verified/);
  assert.strictEqual(sink.rows[0].RESULT, 'FAILURE');
});

runTest('SEC-02', 'Security-UnregisteredInactive', () => {
  assert.throws(() => AuthService.authenticate({ activeEmail: 'stranger@balsons.example' }, users), /not registered/);
  assert.throws(() => AuthService.authenticate({ activeEmail: 'inactive@balsons.example' }, users), /inactive/);
});

runTest('SEC-03', 'Security-DefaultDeny', () => {
  assert.throws(() => AccessService.authorize({
    ctx: { activeEmail: 'gate@balsons.example' }, portalId: 'PORTAL_05', moduleName: '*', action: 'CREATE',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  }), /Permission denied/);
});

runTest('SEC-04', 'Security-Revocation', () => {
  const localUsers = JSON.parse(JSON.stringify(users));
  AccessService.authorize({ ctx: { activeEmail: 'gate@balsons.example' }, portalId: 'PORTAL_01', moduleName: '*', action: 'CREATE', users: localUsers, accessGroups: groups, groupMembers: memberships, permissions: perms });
  localUsers.find(u => u.USER_ID === 'BHLS-USR-00008').USER_STATUS = 'INACTIVE';
  assert.throws(() => AccessService.authorize({ ctx: { activeEmail: 'gate@balsons.example' }, portalId: 'PORTAL_01', moduleName: '*', action: 'CREATE', users: localUsers, accessGroups: groups, groupMembers: memberships, permissions: perms }), /inactive/);
});

runTest('SEC-05', 'Security-PurchaseVsStore', () => {
  assert.throws(() => AccessService.authorize({
    ctx: { activeEmail: 'conflict@balsons.example' }, portalId: 'PORTAL_04', moduleName: '*', action: 'VIEW',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  }), /Store and Purchase/);
  assert.throws(() => AccessService.authorize({
    ctx: { activeEmail: 'store@balsons.example' }, portalId: 'PORTAL_05', moduleName: '*', action: 'APPROVE',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  }), /Permission denied/);
});

runTest('SEC-06', 'Security-PayrollIsolation', () => {
  assert.throws(() => AccessService.authorize({
    ctx: { activeEmail: 'director@balsons.example' }, portalId: 'PORTAL_03', moduleName: '*', action: 'VIEW',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  }), /Payroll records are restricted/);
  const payOk = AccessService.authorize({
    ctx: { activeEmail: 'payroll@balsons.example' }, portalId: 'PORTAL_03', moduleName: '*', action: 'CREATE',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  });
  assert.strictEqual(payOk.user.userId, 'BHLS-USR-00005');
});

runTest('SEC-07', 'Security-AntiSelfApproval', () => {
  assert.throws(() => AccessService.authorize({
    ctx: { activeEmail: 'purchase@balsons.example' }, portalId: 'PORTAL_05', moduleName: '*', action: 'APPROVE',
    targetRecord: { RECORD_ID: 'BHLS-PO-26-00009', CREATED_BY: 'BHLS-USR-00004' },
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  }), /own submitted request/);
});

runTest('SEC-08', 'Security-BootstrapLock', () => {
  const usersSheet = createMockSheet('USERS', MasterControlFoundation.MASTER_CONTROL_HEADERS.USERS, []);
  const memSheet = createMockSheet('GROUP_MEMBERS', MasterControlFoundation.MASTER_CONTROL_HEADERS.GROUP_MEMBERS, []);
  const cfgSheet = createMockSheet('ACCESS_CONFIG', MasterControlFoundation.MASTER_CONTROL_HEADERS.ACCESS_CONFIG, [
    { SETTING_KEY: 'DEFAULT_ACCESS', SETTING_VALUE: 'DENY' },
    { SETTING_KEY: 'AUTO_DRIVE_PERMISSIONS', SETTING_VALUE: 'OFF' },
    { SETTING_KEY: 'BOOTSTRAPPED', SETTING_VALUE: 'FALSE' }
  ]);
  const auditSheet = createMockSheet('ACCESS_AUDIT_LOG', MasterControlFoundation.MASTER_CONTROL_HEADERS.ACCESS_AUDIT_LOG, []);
  assert.throws(() => BootstrapService.bootstrapInitialSuperAdmin({
    ctx: { activeEmail: 'attacker@balsons.example' }, ownerEmail: 'owner@balsons.example',
    accessConfigRows: DatabaseService.readSheetAsObjects(cfgSheet).rows
  }), /owner/);
  const boot = BootstrapService.bootstrapInitialSuperAdmin({
    ctx: { activeEmail: 'owner@balsons.example' }, ownerEmail: 'owner@balsons.example',
    accessConfigRows: DatabaseService.readSheetAsObjects(cfgSheet).rows,
    usersSheet, groupMembersSheet: memSheet, accessConfigSheet: cfgSheet, accessAuditSheet: auditSheet
  });
  assert.strictEqual(boot.bootstrapped, true);
  assert.throws(() => BootstrapService.bootstrapInitialSuperAdmin({
    ctx: { activeEmail: 'owner@balsons.example' }, ownerEmail: 'owner@balsons.example',
    accessConfigRows: DatabaseService.readSheetAsObjects(cfgSheet).rows
  }), /already been initialised/);
});

runTest('SEC-09', 'Security-PrivilegeEscalation', () => {
  assert.throws(() => AccessService.authorize({
    ctx: { activeEmail: 'director@balsons.example' }, portalId: 'PORTAL_00', moduleName: 'USERS', action: 'CREATE',
    users, accessGroups: groups, groupMembers: memberships, permissions: perms
  }), /Permission denied/);
});

runTest('SEC-10', 'Security-AuditMasking', () => {
  const logSink = { rows: [] };
  const row = AuditService.logEvent(logSink, {
    userId: 'BHLS-USR-00005', portalId: 'PORTAL_03', entityName: 'SALARY_MASTER', recordId: 'BHLS-SAL-00001',
    action: 'UPDATE', fieldName: 'NET_PAY', oldValue: 45000, newValue: 52000
  });
  assert.strictEqual(row.OLD_VALUE, '[REDACTED]');
  assert.strictEqual(row.NEW_VALUE, '[REDACTED]');
  assert.strictEqual(AuditService.sanitizeAuditValue('API_TOKEN', 'secret-123'), '[REDACTED]');
});

runTest('SEC-11', 'Security-IDLockAndPrefix', () => {
  assert.throws(() => IDService.formatIdFromConfig({ ID_CATEGORY: 'X', ID_PREFIX: 'JTRWF-X', ACTIVE: true }, 1), /forbidden/i);
  assert.strictEqual(IDService.formatIdFromConfig({ ID_CATEGORY: 'EMP', ID_PREFIX: 'BHLS-EMP', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, ACTIVE: true }, 7), 'BHLS-EMP-00007');
});

runTest('SEC-12', 'Security-AutoDriveLock', () => {
  const diff = FileService.previewDriveAclDiff([{ SETTING_KEY: 'AUTO_DRIVE_PERMISSIONS', SETTING_VALUE: 'OFF' }], ['a@x.com'], ['b@x.com']);
  assert.strictEqual(diff.mode, 'PREVIEW_ONLY');
  assert.strictEqual(diff.applied, false);
  assert.deepStrictEqual(diff.toGrant, ['b@x.com']);
  assert.deepStrictEqual(diff.toRevoke, ['a@x.com']);
  assert.throws(() => FileService.previewDriveAclDiff([{ SETTING_KEY: 'AUTO_DRIVE_PERMISSIONS', SETTING_VALUE: 'ON' }], [], []), /must remain OFF/);
});

runTest('PROD-DEF-001', 'Security-DateObjectMembership', () => {
  const dateMemberships = [
    { MEMBERSHIP_ID: 'M_DATE', USER_ID: 'BHLS-USR-00001', GROUP_ID: 'BHLS-GRP-001', EFFECTIVE_FROM: new Date(2026, 11, 15, 0, 0, 0), EFFECTIVE_TO: '', RECORD_STATUS: 'ACTIVE' }
  ];
  const authRes = AccessService.authorize({
    ctx: { activeEmail: 'admin@balsons.example' },
    portalId: 'PORTAL_00',
    moduleName: 'DASHBOARD',
    action: 'VIEW',
    users,
    accessGroups: groups,
    groupMembers: dateMemberships,
    permissions: perms,
    refDateYmd: '2026-12-15'
  });
  assert.strictEqual(authRes.user.userId, 'BHLS-USR-00001');
  assert.strictEqual(ErrorService.normalizeYmd(new Date(2026, 11, 15, 0, 0, 0)), '2026-12-15');
  assert.throws(() => IntegrationService.verifyFailClosedEligibility({
    ELIGIBILITY_STATUS: 'ELIGIBLE',
    CONTRACT_VALID_TO: new Date(2026, 11, 14, 0, 0, 0),
    SOURCE_SYNCED_AT: '2026-12-15T08:00:00Z'
  }, 60, new Date('2026-12-15T08:10:00Z')), /expired/);
});

// Summary output
const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL');
for (const r of results) {
  console.log(`${r.status} | ${r.id} (${r.category})${r.error ? ' -> ' + r.error : ''}`);
}
console.log(`TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed.length}`);
if (failed.length > 0) {
  process.exit(1);
}
