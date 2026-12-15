/**
 * Portal 07 (07_SAFETY) Functional, Permit Dual-Control, Immutable Incident + Mandatory CAPA Closure,
 * Non-Fabricated Training Clearance (INT-006) & Independent Verification Test Suite.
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
const safDir = path.join(rootDir, 'src', 'portals', '07_safety');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_07_SAFETY_ID: 'qa-saf-wb' },
  sessionEmail: 'safoff@balsons.example',
  driveFiles: { '1ValidDriveCertFile123': { name: 'induction_cert.pdf', trashed: false } }
});

const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));
const { SafetySchema } = require(path.join(safDir, 'SafetySchema.gs'));
const { SafetyService } = require(path.join(safDir, 'SafetyService.gs'));

function buildWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const safSheets = {};
  for (const [name, headers] of Object.entries(SafetySchema.SAFETY_HEADERS)) {
    safSheets[name] = createMockSheet(name, headers, []);
  }
  const safWb = createMockWorkbook(safSheets);
  safWb.getOwner = () => ({ getEmail: () => ownerEmail });
  return { mcWb, safWb };
}

const results = [];
function runTest(id, stage, fn) {
  try { fn(); results.push({ id, stage, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, stage, status: 'FAIL', error: err.message }); }
}

runTest('SAF-STAT-01', 'Step F/Static', () => {
  for (const f of ['SafetySchema.gs', 'SafetyService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(safDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\.(addEditor|addViewer|setSharing)\s*\(/.test(code));
  }
  assert.strictEqual(Object.keys(SafetySchema.SAFETY_HEADERS).length, 12);
  assert.strictEqual(SafetySchema.SAFETY_HEADERS.SAFETY_AUDIT.length, 8);
  assert.strictEqual(SafetySchema.SAFETY_ID_CATEGORIES.length, 11);
});

runTest('SAF-STAT-02', 'Step F/UI', () => {
  const sb = fs.readFileSync(path.join(safDir, 'SafetySidebar.html'), 'utf8');
  const dl = fs.readFileSync(path.join(safDir, 'SafetyApprovalDialog.html'), 'utf8');
  for (const id of ['btn-refresh-saf', 'btn-submit-ptw', 'btn-log-inc']) { assert(sb.includes(id)); }
  for (const id of ['btn-dec-ptw', 'btn-close-capa']) { assert(dl.includes(id)); }
  assert(sb.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
});

const { mcWb, safWb } = buildWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const offCtx = { activeEmail: 'safoff@balsons.example' };
const mgrCtx = { activeEmail: 'safmgr@balsons.example' };

runTest('SAF-FUNC-01', 'Step F/PtwDualControlAndSuspend', () => {
  assert.strictEqual(SafetySchema.assertSafetyWorkbookStructure(safWb), true);
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  const seed = SafetySchema.seedSafetyControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(seed.ID_CONFIG, 11);
  assert.strictEqual(seed.APPROVAL_MATRIX, 2);

  const offU = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'safoff@balsons.example', DISPLAY_NAME: 'Safety Officer', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_07' });
  const mgrU = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'safmgr@balsons.example', DISPLAY_NAME: 'Safety Mgr', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_07' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: offU.USER_ID, GROUP_ID: 'BHLS-GRP-009', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: mgrU.USER_ID, GROUP_ID: 'BHLS-GRP-009', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-009', ROLE_ID: 'BHLS-ROL-014', PORTAL_ID: 'PORTAL_07', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });

  const area = SafetyService.createArea(mcWb, safWb, mgrCtx, { AREA_CODE: 'JTRWF-BAY1', AREA_NAME: 'Heavy Erection Bay 1', HAZARD_LEVEL: 'HIGH', PERMIT_MANDATORY: true, ACTIVE: true });
  assert.strictEqual(area.AREA_ID, 'BHLS-ARE-0001');

  const ptw = SafetyService.createPermitDraft(mcWb, safWb, offCtx, {
    PERMIT_TYPE: 'HEAVY_LIFT', AREA_ID: area.AREA_ID, WORK_ORDER_ID: 'BHLS-WO-26-00001',
    VALID_FROM: '2026-12-14T08:00:00Z', VALID_TO: '2026-12-14T18:00:00Z',
    HAZARDS_CHECKED_JSON: { riggingVerified: true }, SUBMIT_NOW: true, IDEMPOTENCY_KEY: 'ptw-1'
  });
  // Self-approval blocked
  assert.throws(() => SafetyService.decidePermit(mcWb, safWb, offCtx, { PERMIT_ID: ptw.PERMIT_ID, TARGET_STATUS: 'APPROVED_ACTIVE' }), e => e.code === 'ERR_PERM_SELF_APPROVAL');
  const act = SafetyService.decidePermit(mcWb, safWb, mgrCtx, { PERMIT_ID: ptw.PERMIT_ID, TARGET_STATUS: 'APPROVED_ACTIVE' });
  assert.strictEqual(act.PERMIT_STATUS, 'APPROVED_ACTIVE');

  const susp = SafetyService.decidePermit(mcWb, safWb, mgrCtx, { PERMIT_ID: ptw.PERMIT_ID, TARGET_STATUS: 'SUSPENDED' });
  assert.strictEqual(susp.PERMIT_STATUS, 'SUSPENDED');
});

runTest('SAF-FUNC-02', 'Step F/IncidentCapaClosureAndInt006Training', () => {
  const inc = SafetyService.logIncident(mcWb, safWb, offCtx, {
    INCIDENT_DATE: '2026-12-14T09:00:00Z', AREA_ID: 'BHLS-ARE-0001', INCIDENT_TYPE: 'PROPERTY_DAMAGE',
    DESCRIPTION: 'Sling abrasion noticed pre-lift', SEVERITY: 'MINOR', IDEMPOTENCY_KEY: 'inc-1'
  });

  // Cannot close incident without closed CAPA
  assert.throws(() => SafetyService.closeIncident(mcWb, safWb, mgrCtx, inc.INCIDENT_ID), e => e.code === 'ERR_VAL_STATE');

  const cap = SafetyService.createCorrectiveAction(mcWb, safWb, offCtx, {
    SOURCE_TYPE: 'INCIDENT', SOURCE_RECORD_ID: inc.INCIDENT_ID, ACTION_DESCRIPTION: 'Discard damaged sling & tag out',
    OWNER_EMPLOYEE_ID: 'BHLS-EMP-00001', DUE_DATE: '2026-12-15'
  });
  assert.throws(() => SafetyService.closeIncident(mcWb, safWb, mgrCtx, inc.INCIDENT_ID), e => e.code === 'ERR_VAL_STATE');

  SafetyService.verifyCloseCapa(mcWb, safWb, mgrCtx, { CAPA_ID: cap.CAPA_ID, REASON: 'Verified physically discarded' });
  const closedInc = SafetyService.closeIncident(mcWb, safWb, mgrCtx, inc.INCIDENT_ID);
  assert.strictEqual(closedInc.INVESTIGATION_STATUS, 'CLOSED');

  // Non-fabricated evidence ID required on training clearance (broken Drive ref fails closed)
  assert.throws(() => SafetyService.recordSafetyTraining(mcWb, safWb, mgrCtx, {
    PERSON_TYPE: 'CONTRACTOR_WORKER', PERSON_ID: 'BHLS-CTW-00001', TRAINING_MODULE: 'SAFETY_INDUCTION',
    TRAINING_DATE: '2026-12-01', EXPIRY_DATE: '2027-12-01', CLEARANCE_RESULT: 'ELIGIBLE',
    TRAINER_NAME: 'M. Panda', EVIDENCE_DRIVE_ID: 'missing-drive-id'
  }), e => e.code === 'ERR_FILE_BROKEN_REF');

  SafetyService.recordSafetyTraining(mcWb, safWb, mgrCtx, {
    PERSON_TYPE: 'CONTRACTOR_WORKER', PERSON_ID: 'BHLS-CTW-00001', TRAINING_MODULE: 'SAFETY_INDUCTION',
    TRAINING_DATE: '2026-12-01', EXPIRY_DATE: '2027-12-01', CLEARANCE_RESULT: 'ELIGIBLE',
    TRAINER_NAME: 'M. Panda', EVIDENCE_DRIVE_ID: '1ValidDriveCertFile123'
  });
  const gateFeed = SafetyService.exportGateClearanceFeed(mcWb, safWb, offCtx, '2026-12-14');
  assert.strictEqual(gateFeed.interfaceId, 'INT-006');
  assert.strictEqual(gateFeed.records[0].ELIGIBILITY_STATUS, 'ELIGIBLE');
});

runTest('SAF-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildWorkbooks('ind.saf@balsons.example');
  const indCtx = { activeEmail: 'ind.saf@balsons.example' };
  MasterControlService.seedBaselineData(ind.mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indCtx, ownerEmail: 'ind.saf@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  SafetySchema.seedSafetyControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  assert.throws(() => SafetyService.getSafetySummary(ind.mcWb, ind.safWb, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');
});

for (const r of results) { console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`); }
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`SAF_TOTAL=${results.length} | PASSED=${results.length - failed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
