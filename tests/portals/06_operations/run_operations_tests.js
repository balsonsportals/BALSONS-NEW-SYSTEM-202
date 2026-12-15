/**
 * Portal 06 (06_OPERATIONS) Functional, OMD-008 Lookup Validation, INT-011 Fail-Closed Permit Gate,
 * Meter/Downtime Validation & Independent Verification Test Suite (Doc07 Steps F & G).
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
const opsDir = path.join(rootDir, 'src', 'portals', '06_operations');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_06_OPERATIONS_ID: 'qa-ops-wb' },
  sessionEmail: 'opssup@balsons.example'
});

const { ErrorService } = require(path.join(coreDir, 'ErrorService.gs'));
const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));
const { OperationsSchema } = require(path.join(opsDir, 'OperationsSchema.gs'));
const { OperationsService } = require(path.join(opsDir, 'OperationsService.gs'));

function buildWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const opsSheets = {};
  for (const [name, headers] of Object.entries(OperationsSchema.OPERATIONS_HEADERS)) {
    opsSheets[name] = createMockSheet(name, headers, []);
  }
  const opsWb = createMockWorkbook(opsSheets);
  opsWb.getOwner = () => ({ getEmail: () => ownerEmail });
  return { mcWb, opsWb };
}

const results = [];
function runTest(id, stage, fn) {
  try { fn(); results.push({ id, stage, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, stage, status: 'FAIL', error: err.message }); }
}

runTest('OP-STAT-01', 'Step F/Static', () => {
  for (const f of ['OperationsSchema.gs', 'OperationsService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(opsDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\.(addEditor|addViewer|setSharing)\s*\(/.test(code));
  }
  assert.strictEqual(Object.keys(OperationsSchema.OPERATIONS_HEADERS).length, 11);
  assert.strictEqual(OperationsSchema.OPERATIONS_HEADERS.OPERATIONS_AUDIT.length, 8);
  assert.strictEqual(OperationsSchema.OPS_ID_CATEGORIES.length, 11);
});

runTest('OP-STAT-02', 'Step F/UI', () => {
  const sb = fs.readFileSync(path.join(opsDir, 'OperationsSidebar.html'), 'utf8');
  const dl = fs.readFileSync(path.join(opsDir, 'OperationsApprovalDialog.html'), 'utf8');
  for (const id of ['btn-refresh-op', 'btn-create-wo', 'btn-save-eql', 'btn-save-dpr']) { assert(sb.includes(id)); }
  assert(dl.includes('btn-dec-wo'));
  assert(sb.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
});

const { mcWb, opsWb } = buildWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const supCtx = { activeEmail: 'opssup@balsons.example' };
const mgrCtx = { activeEmail: 'opsmgr@balsons.example' };

runTest('OP-FUNC-01', 'Step F/Omd008CategoryAndInt011PermitGate', () => {
  assert.strictEqual(OperationsSchema.assertOperationsWorkbookStructure(opsWb), true);
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  OperationsSchema.seedOperationsControlMetadata(mcWb, 'BHLS-USR-00001');

  const supU = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'opssup@balsons.example', DISPLAY_NAME: 'Ops Sup', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_06' });
  const mgrU = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'opsmgr@balsons.example', DISPLAY_NAME: 'Ops Mgr', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_06' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: supU.USER_ID, GROUP_ID: 'BHLS-GRP-008', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: mgrU.USER_ID, GROUP_ID: 'BHLS-GRP-008', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-008', ROLE_ID: 'BHLS-ROL-012', PORTAL_ID: 'PORTAL_06', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });

  // Fails closed without LOOKUP_MASTER OMD-008 categories
  assert.throws(() => OperationsService.registerEquipment(mcWb, opsWb, mgrCtx, {
    EQUIPMENT_NAME: 'Crawler Crane 150T', EQUIPMENT_CATEGORY: 'CRANE', CAPACITY: 150, CAPACITY_UNIT: 'TON'
  }), e => e.code === 'ERR_SYS_CONFIG');

  // Seed approved BALSONS OMD-008 categories & capacity units
  MasterControlService.addLookupValue(mcWb, ownerCtx, { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'CRANE', LABEL: 'Mobile / Crawler Crane', SORT_ORDER: 1, ACTIVE: true });
  MasterControlService.addLookupValue(mcWb, ownerCtx, { DOMAIN: 'CAPACITY_UNIT', CODE: 'TON', LABEL: 'Metric Tonnes', SORT_ORDER: 1, ACTIVE: true });

  const eqp = OperationsService.registerEquipment(mcWb, opsWb, mgrCtx, {
    EQUIPMENT_NAME: 'Crawler Crane 150T', EQUIPMENT_CATEGORY: 'CRANE', EQUIPMENT_NUMBER: 'OD-02-CR-01', CAPACITY: 150, CAPACITY_UNIT: 'TON'
  });
  assert.strictEqual(eqp.EQUIPMENT_ID, 'BHLS-EQP-0001');

  const wo = OperationsService.createWorkOrder(mcWb, opsWb, supCtx, {
    WORK_DESCRIPTION: 'Boiler Module Heavy Lift', AREA_ID: 'BHLS-ARE-0001', RESPONSIBLE_PERSON_ID: 'BHLS-EMP-00001',
    PROJECT_NAME: 'JTRWF Phase 2', PERMIT_REQUIRED: true, SAFETY_PERMIT_ID: 'BHLS-PTW-26-00001', IDEMPOTENCY_KEY: 'wo-1'
  });

  // INT-011 fail-closed block if safety permit is SUSPENDED or unavailable
  assert.throws(() => OperationsService.decideWorkOrder(mcWb, opsWb, mgrCtx, {
    WORK_ORDER_ID: wo.WORK_ORDER_ID, TARGET_STATUS: 'ACTIVE', DECISION: 'APPROVED', REASON: 'Try activate'
  }, { safetyPermits: [{ PERMIT_ID: 'BHLS-PTW-26-00001', AREA_ID: 'BHLS-ARE-0001', PERMIT_STATUS: 'SUSPENDED' }] }), e => e.code === 'ERR_SYNC_SOURCE_UNVERIFIED');

  // Active safety permit unlocks activation!
  const activeWo = OperationsService.decideWorkOrder(mcWb, opsWb, mgrCtx, {
    WORK_ORDER_ID: wo.WORK_ORDER_ID, TARGET_STATUS: 'ACTIVE', DECISION: 'APPROVED', REASON: 'Permit active'
  }, { safetyPermits: [{ PERMIT_ID: 'BHLS-PTW-26-00001', AREA_ID: 'BHLS-ARE-0001', PERMIT_STATUS: 'APPROVED_ACTIVE', VALID_FROM: '2026-01-01T00:00:00Z', VALID_TO: '2027-12-31T23:59:59Z' }] });
  assert.strictEqual(activeWo.WORK_STATUS, 'ACTIVE');

  // Equipment deployment + log meter check + downtime
  const dep = OperationsService.deployEquipment(mcWb, opsWb, supCtx, {
    EQUIPMENT_ID: eqp.EQUIPMENT_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID, AREA_ID: 'BHLS-ARE-0001', DEPLOYED_FROM: '2026-12-14T08:00:00Z'
  });
  assert.throws(() => OperationsService.recordEquipmentLog(mcWb, opsWb, supCtx, {
    EQUIPMENT_ID: eqp.EQUIPMENT_ID, LOG_DATE: '2026-12-14', START_METER: 100, END_METER: 90
  }), e => e.code === 'ERR_VAL_RANGE');

  const log = OperationsService.recordEquipmentLog(mcWb, opsWb, supCtx, {
    EQUIPMENT_ID: eqp.EQUIPMENT_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID, LOG_DATE: '2026-12-14', START_METER: 100, END_METER: 108.5, FUEL_CONSUMED_LTR: 45
  });
  assert.strictEqual(log.RUNNING_HOURS, 8.5);
  OperationsService.releaseEquipmentDeployment(mcWb, opsWb, mgrCtx, { EQP_DEPLOY_ID: dep.EQP_DEPLOY_ID, RELEASED_AT: '2026-12-14T18:00:00Z' });
  OperationsService.recordDowntime(mcWb, opsWb, supCtx, {
    EQUIPMENT_ID: eqp.EQUIPMENT_ID, DOWNTIME_START: '2026-12-14T18:00:00Z', DOWNTIME_END: '2026-12-14T20:00:00Z', REASON_CATEGORY: 'MAINTENANCE', DESCRIPTION: 'Routine grease'
  });
  const sum = OperationsService.getOperationsSummary(mcWb, opsWb, mgrCtx);
  assert.strictEqual(sum.metrics.totalDowntimeHours, 2);
});

runTest('OP-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildWorkbooks('ind.ops@balsons.example');
  const indCtx = { activeEmail: 'ind.ops@balsons.example' };
  MasterControlService.seedBaselineData(ind.mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indCtx, ownerEmail: 'ind.ops@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  OperationsSchema.seedOperationsControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  assert.throws(() => OperationsService.getOperationsSummary(ind.mcWb, ind.opsWb, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');
});

for (const r of results) { console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`); }
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`OP_TOTAL=${results.length} | PASSED=${results.length - failed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
