/**
 * Phase 4 Portal 01 (01_GATE_ENTRY) Functional, Security, UI & Independent Verification Suite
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
const geDir = path.join(rootDir, 'src', 'portals', '01_gate_entry');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const mockCtrl = installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_01_GATE_ENTRY_ID: 'qa-ge-wb' },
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
const { GateEntrySchema } = require(path.join(geDir, 'GateEntrySchema.gs'));
const { GateEntryService } = require(path.join(geDir, 'GateEntryService.gs'));

function buildMcAndGateWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const geSheets = {};
  for (const [name, headers] of Object.entries(GateEntrySchema.GATE_ENTRY_HEADERS)) {
    geSheets[name] = createMockSheet(name, headers, []);
  }
  const gateWb = createMockWorkbook(geSheets);
  gateWb.getOwner = () => ({ getEmail: () => ownerEmail });

  return { mcWb, gateWb };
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
runTest('GE-STAT-01', 'Step F/Static', () => {
  for (const f of ['GateEntrySchema.gs', 'GateEntryService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(geDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\b(addEditor|addViewer|removeEditor|removeViewer)\b/.test(code));
  }
  assert.strictEqual(Object.keys(GateEntrySchema.GATE_ENTRY_HEADERS).length, 12);
  for (const cat of GateEntrySchema.GATE_ID_CATEGORIES) {
    assert(cat.ID_PREFIX.startsWith('BHLS-'));
    assert(!cat.ID_PREFIX.includes('JTRWF'));
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(geDir, 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifest.timeZone, 'Asia/Kolkata');
  assert.strictEqual(manifest.runtimeVersion, 'V8');
  assert(!manifest.oauthScopes.some(s => s.includes('/auth/drive')));
});

runTest('GE-STAT-02', 'Step F/UI', () => {
  const sidebar = fs.readFileSync(path.join(geDir, 'GateEntrySidebar.html'), 'utf8');
  const mob = fs.readFileSync(path.join(geDir, 'MobileGateDialog.html'), 'utf8');
  const btns = [
    'btn-refresh-muster', 'btn-save-summary', 'btn-save-person-in', 'btn-save-visitor-in',
    'btn-save-vehicle-in', 'btn-save-mat-in', 'btn-save-tool', 'btn-flag-overdue', 'btn-save-exception'
  ];
  for (const b of btns) {
    assert(sidebar.includes(`id="${b}"`), `Missing button ${b}`);
    assert(sidebar.includes(`getElementById('${b}').addEventListener`), `Unbound button ${b}`);
  }
  for (const blankOpt of ['-- Select Person Type --', '-- Select ID Type --', '-- Select Vehicle Type --', '-- Select Direction --', '-- Select Exception Type --']) {
    assert(sidebar.includes(blankOpt), `Missing blank select prompt: ${blankOpt}`);
  }
  assert(mob.includes('if (!kind)'), 'Missing blank category guard in MobileGateDialog');
  assert(sidebar.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  assert(mob.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  assert(!/crane supplier/i.test(sidebar + mob));
});

// ---------- SETUP SHARED QA ENVIRONMENT ----------
const { mcWb, gateWb } = buildMcAndGateWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const opCtx = { activeEmail: 'gateop@balsons.example' };
const supCtx = { activeEmail: 'gatesup@balsons.example' };
const storeMgrCtx = { activeEmail: 'storemgr@balsons.example' };
const payCtx = { activeEmail: 'payroll@balsons.example' };
let supUserId = '';

runTest('GE-FUNC-01', 'Step F/Seed&AuthSetup', () => {
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner Admin',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });

  const geSeed = GateEntrySchema.seedGateControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(geSeed.ID_CONFIG, 12);
  assert.strictEqual(geSeed.APPROVAL_MATRIX, 2);
  // Idempotent second run inserts 0 rows
  assert.strictEqual(GateEntrySchema.seedGateControlMetadata(mcWb, 'BHLS-USR-00001').ID_CONFIG, 0);
  assert.strictEqual(GateEntrySchema.assertGateWorkbookStructure(gateWb), true);

  // Register Gate Operator (V,C,S), Gate Supervisor (full), Store Manager, Payroll Officer
  const opU = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'gateop@balsons.example', DISPLAY_NAME: 'Gate Op', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_01'
  });
  const supU = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'gatesup@balsons.example', DISPLAY_NAME: 'Gate Sup', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_01'
  });
  supUserId = supU.USER_ID;
  const strU = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'storemgr@balsons.example', DISPLAY_NAME: 'Store Mgr', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_04'
  });
  const payU = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'payroll@balsons.example', DISPLAY_NAME: 'Payroll Officer', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_03'
  });

  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: opU.USER_ID, GROUP_ID: 'BHLS-GRP-003', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: supU.USER_ID, GROUP_ID: 'BHLS-GRP-003', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: strU.USER_ID, GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: payU.USER_ID, GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01' });

  // Grant least-privilege module rules in PORTAL_ACCESS_MATRIX
  for (const m of ['PERSON_ENTRY', 'VISITOR_REGISTER', 'VEHICLE_REGISTER', 'MATERIAL_INWARD', 'MATERIAL_OUTWARD', 'TOOL_EQUIPMENT_MOVEMENT', 'GATE_EXCEPTION_LOG', 'GATE_DAILY_SUMMARY']) {
    MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
      GROUP_ID: 'BHLS-GRP-003', ROLE_ID: 'BHLS-ROL-005', PORTAL_ID: 'PORTAL_01', MODULE_NAME: m,
      CAN_VIEW: true, CAN_CREATE: true, CAN_SUBMIT: true
    });
  }
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_01', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });
  // Store Manager can approve RGP/NRGP outward passes (GRP_STORE -> PORTAL_01 GATE_PASS_REGISTER)
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-009', PORTAL_ID: 'PORTAL_01', MODULE_NAME: 'GATE_PASS_REGISTER',
    CAN_VIEW: true, CAN_APPROVE: true, CAN_REJECT: true
  });
});

let empEntryId = '';
runTest('GE-FUNC-02', 'Step F/PersonEntry&Exit', () => {
  // With injected active 02_HR employee directory -> verifies HR_ACTIVE
  const hrSnapshot = [
    { EMPLOYEE_ID: 'BHLS-EMP-00010', EMPLOYMENT_STATUS: 'ACTIVE' },
    { EMPLOYEE_ID: 'BHLS-EMP-00011', EMPLOYMENT_STATUS: 'TERMINATED' }
  ];
  const e1 = GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'EMPLOYEE', PERSON_ID: 'BHLS-EMP-00010', PERSON_NAME: 'Ramesh Swain', PURPOSE: 'Morning Shift',
    ENTRY_TIME: '2026-12-14T08:00:00.000Z', SHIFT_CODE: 'SHIFT_A', IDEMPOTENCY_KEY: 'pe-1'
  }, { hrEmployees: hrSnapshot });
  empEntryId = e1.ENTRY_ID;
  assert.strictEqual(empEntryId, 'BHLS-GEP-26-00001');
  assert.strictEqual(e1.ENTRY_STATUS, 'INSIDE');

  // Terminated HR employee rejected fail-closed
  assert.throws(() => GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'EMPLOYEE', PERSON_ID: 'BHLS-EMP-00011', PERSON_NAME: 'Separated Worker', PURPOSE: 'Shift',
    ENTRY_TIME: '2026-12-14T08:05:00.000Z', IDEMPOTENCY_KEY: 'pe-2'
  }, { hrEmployees: hrSnapshot }), /unverified or separated/);

  // Duplicate active INSIDE punch blocked
  assert.throws(() => GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'EMPLOYEE', PERSON_ID: 'BHLS-EMP-00010', PERSON_NAME: 'Ramesh Swain', PURPOSE: 'Double punch',
    ENTRY_TIME: '2026-12-14T08:10:00.000Z', IDEMPOTENCY_KEY: 'pe-3'
  }), /already logged INSIDE/);

  // Exit before entry rejected
  assert.throws(() => GateEntryService.recordPersonExit(mcWb, gateWb, opCtx, {
    ENTRY_ID: empEntryId, EXIT_TIME: '2026-12-14T07:00:00.000Z'
  }), /failed server validation/);

  // Valid exit transitions INSIDE -> EXITED
  const ex = GateEntryService.recordPersonExit(mcWb, gateWb, opCtx, {
    ENTRY_ID: empEntryId, EXIT_TIME: '2026-12-14T17:00:00.000Z'
  });
  assert.strictEqual(ex.ENTRY_STATUS, 'EXITED');

  // Double exit blocked by state machine
  assert.throws(() => GateEntryService.recordPersonExit(mcWb, gateWb, opCtx, {
    ENTRY_ID: empEntryId, EXIT_TIME: '2026-12-14T18:00:00.000Z'
  }), /Invalid state transition/);
});

runTest('GE-FUNC-03', 'Step F/ContractorFailClosed', () => {
  // Missing contractor cache blocks contractor entry fail-closed
  assert.throws(() => GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: 'BHLS-CTW-00001', PERSON_NAME: 'Vikram Das', COMPANY_ID: 'BHLS-CTR-0001',
    PURPOSE: 'Rigging job', ENTRY_TIME: '2026-12-14T09:00:00.000Z', IDEMPOTENCY_KEY: 'ctr-miss'
  }), /verification is unavailable or stale/);

  // Ordinary Gate Operator denied ADMINISTER sync of eligibility cache
  assert.throws(() => GateEntryService.syncContractorEligibility(mcWb, gateWb, opCtx, {
    CONTRACTOR_ID: 'BHLS-CTR-0001', CONTRACTOR_NAME: 'Kalinga Rigging', CONTRACT_VALID_TO: '2027-03-31',
    SAFETY_CLEARANCE_VALID_TO: '2027-03-31', ELIGIBILITY_STATUS: 'ELIGIBLE', SOURCE_SYNCED_AT: '2026-12-14T08:00:00.000Z'
  }), /Permission denied/);

  // Authorised admin/sync seeds valid eligibility cache -> Contractor entry succeeds & logs GCL + CLR
  GateEntryService.syncContractorEligibility(mcWb, gateWb, ownerCtx, {
    CONTRACTOR_ID: 'BHLS-CTR-0001', CONTRACTOR_NAME: 'Kalinga Rigging', CONTRACT_VALID_TO: '2027-03-31',
    SAFETY_CLEARANCE_VALID_TO: '2027-03-31', ELIGIBILITY_STATUS: 'ELIGIBLE', SOURCE_SYNCED_AT: '2026-12-14T08:00:00.000Z'
  });
  const okCtr = GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: 'BHLS-CTW-00001', PERSON_NAME: 'Vikram Das', COMPANY_ID: 'BHLS-CTR-0001',
    PURPOSE: 'Rigging job', ENTRY_TIME: '2026-12-14T09:00:00.000Z', IDEMPOTENCY_KEY: 'ctr-ok'
  });
  assert.strictEqual(okCtr.ENTRY_STATUS, 'INSIDE');

  // Expired safety clearance fails closed
  GateEntryService.syncContractorEligibility(mcWb, gateWb, ownerCtx, {
    CONTRACTOR_ID: 'BHLS-CTR-0002', CONTRACTOR_NAME: 'Expired Co', CONTRACT_VALID_TO: '2027-03-31',
    SAFETY_CLEARANCE_VALID_TO: '2026-12-01', ELIGIBILITY_STATUS: 'ELIGIBLE', SOURCE_SYNCED_AT: '2026-12-14T08:00:00.000Z'
  });
  assert.throws(() => GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: 'BHLS-CTW-00002', PERSON_NAME: 'Suresh', COMPANY_ID: 'BHLS-CTR-0002',
    PURPOSE: 'Electrical', ENTRY_TIME: '2026-12-14T09:30:00.000Z', IDEMPOTENCY_KEY: 'ctr-exp'
  }), /safety clearance expired/);

  // Stale cache timestamp (>24h) fails closed even if status is ELIGIBLE
  GateEntryService.syncContractorEligibility(mcWb, gateWb, ownerCtx, {
    CONTRACTOR_ID: 'BHLS-CTR-0003', CONTRACTOR_NAME: 'Stale Co', CONTRACT_VALID_TO: '2027-03-31',
    SAFETY_CLEARANCE_VALID_TO: '2027-03-31', ELIGIBILITY_STATUS: 'ELIGIBLE', SOURCE_SYNCED_AT: '2026-12-10T08:00:00.000Z'
  });
  assert.throws(() => GateEntryService.recordPersonEntry(mcWb, gateWb, opCtx, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: 'BHLS-CTW-00003', PERSON_NAME: 'Manoj', COMPANY_ID: 'BHLS-CTR-0003',
    PURPOSE: 'Welding', ENTRY_TIME: '2026-12-14T09:30:00.000Z', IDEMPOTENCY_KEY: 'ctr-stale'
  }), /cache is stale/);
});

let visId = '';
let vehId = '';
runTest('GE-FUNC-04', 'Step F/Visitor&Vehicle', () => {
  assert.throws(() => GateEntryService.recordVisitorEntry(mcWb, gateWb, opCtx, {
    VISITOR_NAME: 'A. Tripathy', COMPANY_NAME: 'Vendor Corp', HOST_PERSON: 'Ops Head',
    ID_TYPE: 'AADHAAR_MASKED', ID_LAST4: '123456', PURPOSE: 'Meeting', ENTRY_TIME: '2026-12-14T10:00:00.000Z', IDEMPOTENCY_KEY: 'v-bad'
  }), /4 alphanumeric/);

  const v = GateEntryService.recordVisitorEntry(mcWb, gateWb, opCtx, {
    VISITOR_NAME: 'A. Tripathy', COMPANY_NAME: 'Vendor Corp', HOST_PERSON: 'Ops Head', PHONE: '9876543210',
    ID_TYPE: 'AADHAAR_MASKED', ID_LAST4: '4821', PURPOSE: 'Inspection', ENTRY_TIME: '2026-12-14T10:00:00.000Z', IDEMPOTENCY_KEY: 'v-1'
  });
  visId = v.VISITOR_ID;
  assert.strictEqual(visId, 'BHLS-VIS-26-00001');
  const vOut = GateEntryService.recordVisitorExit(mcWb, gateWb, opCtx, { VISITOR_ID: visId, EXIT_TIME: '2026-12-14T12:00:00.000Z' });
  assert.strictEqual(vOut.VISITOR_STATUS, 'EXITED');

  const vh = GateEntryService.recordVehicleEntry(mcWb, gateWb, opCtx, {
    VEHICLE_NUMBER: 'od 02 ab 1234', VEHICLE_TYPE: 'TRAILER', DRIVER_NAME: 'Babu Naik',
    PURPOSE: 'Beam transport', ENTRY_TIME: '2026-12-14T10:30:00.000Z', IDEMPOTENCY_KEY: 'veh-1'
  });
  vehId = vh.VEHICLE_ENTRY_ID;
  assert.strictEqual(vh.VEHICLE_NUMBER, 'OD02AB1234');
});

let rgpId = '';
let nrgpId = '';
runTest('GE-FUNC-05', 'Step F/GatePassDualControl', () => {
  // Ordinary Gate Operator denied issuing outward RGP/NRGP
  assert.throws(() => GateEntryService.issueApprovedGatePass(mcWb, gateWb, opCtx, {
    PASS_TYPE: 'RGP', ISSUING_PORTAL: 'STORE', ISSUE_DATE: '2026-12-10', EXPECTED_RETURN_DATE: '2026-12-12',
    PARTY_NAME: 'Repair Shop', IDEMPOTENCY_KEY: 'gp-deny'
  }), /Permission denied/);

  // Store Manager cannot self-approve a pass requested by themselves
  assert.throws(() => GateEntryService.issueApprovedGatePass(mcWb, gateWb, storeMgrCtx, {
    PASS_TYPE: 'RGP', ISSUING_PORTAL: 'STORE', ISSUE_DATE: '2026-12-10', EXPECTED_RETURN_DATE: '2026-12-12',
    PARTY_NAME: 'Repair Shop', REQUESTED_BY: 'BHLS-USR-00004', IDEMPOTENCY_KEY: 'gp-self'
  }), /cannot approve or reject your own/);

  // Store Manager approves an RGP initiated by another user (BHLS-USR-00002)
  const rgp = GateEntryService.issueApprovedGatePass(mcWb, gateWb, storeMgrCtx, {
    PASS_TYPE: 'RGP', ISSUING_PORTAL: 'STORE', ISSUE_DATE: '2026-12-10', EXPECTED_RETURN_DATE: '2026-12-12',
    PARTY_NAME: 'Calib Lab', REQUESTED_BY: 'BHLS-USR-00002', IDEMPOTENCY_KEY: 'gp-rgp-1'
  });
  rgpId = rgp.GATE_PASS_ID;
  assert.strictEqual(rgpId, 'BHLS-GP-26-00001');

  const nrgp = GateEntryService.issueApprovedGatePass(mcWb, gateWb, storeMgrCtx, {
    PASS_TYPE: 'NRGP', ISSUING_PORTAL: 'STORE', ISSUE_DATE: '2026-12-14',
    PARTY_NAME: 'Scrap Buyer', REQUESTED_BY: 'BHLS-USR-00002', IDEMPOTENCY_KEY: 'gp-nrgp-1'
  });
  nrgpId = nrgp.GATE_PASS_ID;
  assert.strictEqual(nrgpId, 'BHLS-GP-26-00002');
});

runTest('GE-FUNC-06', 'Step F/Material&Tools', () => {
  // Outward without Gate Pass ID fails
  assert.throws(() => GateEntryService.recordMaterialOutward(mcWb, gateWb, opCtx, {
    GATE_PASS_ID: 'BHLS-GP-INVALID', RECIPIENT_NAME: 'X', MATERIAL_SUMMARY: 'Wire ropes',
    OUTWARD_TIME: '2026-12-14T11:00:00.000Z', IDEMPOTENCY_KEY: 'mot-bad'
  }), /failed server validation/);

  // Tool outward requires valid Gate Pass & leaves Store Ack = PENDING
  const gtm = GateEntryService.recordToolEquipmentMovement(mcWb, gateWb, opCtx, {
    DIRECTION: 'OUTWARD', ASSET_REF_TYPE: 'STORE_TOOL', ASSET_ID: 'BHLS-TOL-00001', ASSET_NAME: 'Torque Wrench',
    GATE_PASS_ID: rgpId, CARRIER_NAME: 'Babu', MOVEMENT_TIME: '2026-12-14T11:05:00.000Z', IDEMPOTENCY_KEY: 'gtm-1'
  });
  assert.strictEqual(gtm.STORE_ACK_STATUS, 'PENDING');

  // Outward using NRGP closes pass to CLOSED_NRGP so reuse is blocked
  const mot = GateEntryService.recordMaterialOutward(mcWb, gateWb, opCtx, {
    GATE_PASS_ID: nrgpId, VEHICLE_ENTRY_ID: vehId, RECIPIENT_NAME: 'Scrap Buyer', MATERIAL_SUMMARY: 'Scrap steel 200kg',
    OUTWARD_TIME: '2026-12-14T11:30:00.000Z', IDEMPOTENCY_KEY: 'mot-nrgp-1'
  });
  assert.strictEqual(mot.OUTWARD_STATUS, 'DISPATCHED');
  assert.throws(() => GateEntryService.recordMaterialOutward(mcWb, gateWb, opCtx, {
    GATE_PASS_ID: nrgpId, RECIPIENT_NAME: 'Scrap Buyer', MATERIAL_SUMMARY: 'Reuse attempt',
    OUTWARD_TIME: '2026-12-14T12:00:00.000Z', IDEMPOTENCY_KEY: 'mot-nrgp-dup'
  }), /failed server validation/);
});

runTest('GE-FUNC-07', 'Step F/OverdueRgp&Clearance&Exceptions', () => {
  // Scan overdue RGPs as of 2026-12-14 (rgpId expected return was 2026-12-12)
  const scan = GateEntryService.flagOverdueGatePasses(mcWb, gateWb, ownerCtx, '2026-12-14');
  assert.strictEqual(scan.flaggedCount, 1);
  assert.strictEqual(scan.overduePassIds[0], rgpId);

  // Returning overdue RGP via MATERIAL_INWARD closes RGP -> RETURNED
  GateEntryService.recordMaterialInward(mcWb, gateWb, opCtx, {
    VEHICLE_ENTRY_ID: vehId, GATE_PASS_ID: rgpId, CHALLAN_NO: 'DC-881', SUPPLIER_NAME: 'Calib Lab',
    MATERIAL_SUMMARY: 'Calibrated Load Cell returned', INWARD_TIME: '2026-12-14T15:00:00.000Z', IDEMPOTENCY_KEY: 'min-1'
  });
  const gpUpdated = DatabaseService.readSheetAsObjects(gateWb.getSheetByName('GATE_PASS_REGISTER')).rows.find(r => r.GATE_PASS_ID === rgpId);
  assert.strictEqual(gpUpdated.PASS_STATUS, 'RETURNED');

  // Checkbox-only / blank evidence on manual CLEARANCE_REGISTER blocked (Doc06 L322) & Gate Operator blocked
  const firstClrId = DatabaseService.readSheetAsObjects(gateWb.getSheetByName('CLEARANCE_REGISTER')).rows[0].CLEARANCE_ID;
  assert.throws(() => GateEntryService.verifyManualClearance(mcWb, gateWb, opCtx, {
    CLEARANCE_ID: firstClrId, CLEARANCE_STATUS: 'VERIFIED', EVIDENCE_REFERENCE: 'DOC-1'
  }), /Permission denied/);
  assert.throws(() => GateEntryService.verifyManualClearance(mcWb, gateWb, ownerCtx, {
    CLEARANCE_ID: firstClrId, CLEARANCE_STATUS: 'VERIFIED', EVIDENCE_REFERENCE: ''
  }), /failed server validation/);
  const verifiedClr = GateEntryService.verifyManualClearance(mcWb, gateWb, ownerCtx, {
    CLEARANCE_ID: firstClrId, CLEARANCE_STATUS: 'VERIFIED', EVIDENCE_REFERENCE: 'HR-EMP-CONFIRMED-01'
  });
  assert.strictEqual(verifiedClr.CLEARANCE_STATUS, 'VERIFIED');

  // Gate Operator raises contingency back-entry exception; Supervisor (ownerCtx) resolves after blocking self/empty notes
  const ex = GateEntryService.raiseGateException(mcWb, gateWb, opCtx, {
    RELATED_RECORD_ID: empEntryId, EXCEPTION_TYPE: 'CONTINGENCY_BACK_ENTRY', SEVERITY: 'MEDIUM',
    DESCRIPTION: 'Router offline 15 mins; entered from paper gate register', ESCALATED_TO: supUserId
  });
  assert.throws(() => GateEntryService.resolveGateException(mcWb, gateWb, ownerCtx, {
    EXCEPTION_ID: ex.EXCEPTION_ID, DECISION: 'APPROVED', RESOLUTION_NOTES: ''
  }), /RESOLUTION_NOTES is mandatory/);
  const resolved = GateEntryService.resolveGateException(mcWb, gateWb, ownerCtx, {
    EXCEPTION_ID: ex.EXCEPTION_ID, DECISION: 'APPROVED', RESOLUTION_NOTES: 'Matched physical gate book #4'
  });
  assert.strictEqual(resolved.RESOLUTION_STATUS, 'RESOLVED');
});

runTest('GE-FUNC-08', 'Step F/MusterSummary&Backup', () => {
  const dash = GateEntryService.getDashboardAndMuster(mcWb, gateWb, opCtx);
  assert.strictEqual(dash.metrics.employeesInside, 0);
  assert.strictEqual(dash.metrics.contractorsInside, 1);
  assert.strictEqual(dash.metrics.visitorsInside, 0);
  assert.strictEqual(dash.metrics.vehiclesInside, 1);

  const sum = GateEntryService.generateDailySummary(mcWb, gateWb, opCtx, '2026-12-14');
  assert.strictEqual(sum.SUMMARY_ID, 'BHLS-GDS-26-00001');
  assert.strictEqual(sum.OPEN_EXITS_COUNT, 1);

  const bkp = GateEntryService.createBackupManifest(mcWb, gateWb, ownerCtx, 'drv-ge-snap-1');
  assert.strictEqual(bkp.WORKBOOK_CODE, '01_GATE_ENTRY');
  assert.strictEqual(bkp.RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
});

runTest('GE-FUNC-09', 'Step F/CodeGsRpcWrappers', () => {
  const codeSrc = fs.readFileSync(path.join(geDir, 'Code.gs'), 'utf8');
  const prevGetActiveSs = global.SpreadsheetApp.getActiveSpreadsheet;
  const prevOpenById = global.SpreadsheetApp.openById;
  global.SpreadsheetApp.getActiveSpreadsheet = () => gateWb;
  global.SpreadsheetApp.openById = (id) => (id === 'qa-mc-wb' ? mcWb : gateWb);

  const sandbox = {
    ErrorService, ConfigService, DatabaseService, IDService, IdentityService, AuditService,
    AuthService, BootstrapService, AccessService, ValidationService, WorkflowService,
    IntegrationService, FileService, BackupService, ReportService, GateEntrySchema, GateEntryService,
    SpreadsheetApp: global.SpreadsheetApp
  };
  vm.createContext(sandbox);
  vm.runInContext(codeSrc, sandbox);

  try {
    mockCtrl.setSessionEmail('gateop@balsons.example');
    const dashRes = sandbox.geApi_getDashboardAndMuster();
    assert.strictEqual(dashRes.ok, true);
    assert.strictEqual(dashRes.data.metrics.contractorsInside, 1);

    const pRes = sandbox.geApi_recordPersonEntry({
      PERSON_TYPE: 'OTHER', PERSON_NAME: 'Temp Driver', PURPOSE: 'Site Escort',
      ENTRY_TIME: '2026-12-14T16:00:00.000Z', IDEMPOTENCY_KEY: 'rpc-gep-1'
    });
    assert.strictEqual(pRes.ok, true);

    const exitRes = sandbox.geApi_recordPersonExit({
      ENTRY_ID: pRes.data.ENTRY_ID, EXIT_TIME: '2026-12-14T16:30:00.000Z'
    });
    assert.strictEqual(exitRes.ok, true);
    assert.strictEqual(exitRes.data.ENTRY_STATUS, 'EXITED');

    // Unregistered user hitting Gate Entry RPC fails closed cleanly
    mockCtrl.setSessionEmail('rogue@balsons.example');
    const rogueRes = sandbox.geApi_getDashboardAndMuster();
    assert.strictEqual(rogueRes.ok, false);
    assert.strictEqual(rogueRes.code, 'ERR_AUTH_USER_NOT_REGISTERED');

    // Payroll user lacks PORTAL_01 rights -> default-deny ERR_PERM_DENIED
    mockCtrl.setSessionEmail('payroll@balsons.example');
    const payRes = sandbox.geApi_recordVisitorEntry({
      VISITOR_NAME: 'X', COMPANY_NAME: 'Y', HOST_PERSON: 'Z', ID_TYPE: 'PAN', ID_LAST4: '1234',
      PURPOSE: 'Test', ENTRY_TIME: '2026-12-14T16:40:00.000Z', IDEMPOTENCY_KEY: 'pay-block'
    });
    assert.strictEqual(payRes.ok, false);
    assert.strictEqual(payRes.code, 'ERR_PERM_DENIED');
  } finally {
    mockCtrl.setSessionEmail('owner@balsons.example');
    global.SpreadsheetApp.getActiveSpreadsheet = prevGetActiveSs;
    global.SpreadsheetApp.openById = prevOpenById;
  }
});

// ---------- STEP G: INDEPENDENT VERIFICATION ON FRESH DATASET ----------
runTest('GE-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildMcAndGateWorkbooks('ind.owner@balsons.example');
  MasterControlService.seedBaselineData(ind.mcWb);
  const indOwner = { activeEmail: 'ind.owner@balsons.example' };
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indOwner, ownerEmail: 'ind.owner@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  GateEntrySchema.seedGateControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  MasterControlService.grantPortalPermission(ind.mcWb, indOwner, {
    GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_01', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });

  // 1. Blank identity fails closed everywhere
  assert.throws(() => GateEntryService.getDashboardAndMuster(ind.mcWb, ind.gateWb, { activeEmail: '' }), /could not be verified/);
  // 2. Contractor fails closed with empty cache
  assert.throws(() => GateEntryService.recordPersonEntry(ind.mcWb, ind.gateWb, indOwner, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: 'BHLS-CTW-00099', PERSON_NAME: 'Unverified', COMPANY_ID: 'BHLS-CTR-9999',
    PURPOSE: 'Test', ENTRY_TIME: '2026-12-14T10:00:00.000Z', IDEMPOTENCY_KEY: 'ind-ctr'
  }), /unavailable or stale/);
  // 3. Separate supervisor rejects uncorroborated back-entry exception
  const gop = MasterControlService.registerUser(ind.mcWb, indOwner, {
    GOOGLE_EMAIL: 'ind.op@balsons.example', DISPLAY_NAME: 'Ind Op', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_01'
  });
  MasterControlService.assignGroupMember(ind.mcWb, indOwner, { USER_ID: gop.USER_ID, GROUP_ID: 'BHLS-GRP-003', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(ind.mcWb, indOwner, {
    GROUP_ID: 'BHLS-GRP-003', ROLE_ID: 'BHLS-ROL-005', PORTAL_ID: 'PORTAL_01', MODULE_NAME: 'GATE_EXCEPTION_LOG',
    CAN_VIEW: true, CAN_CREATE: true, CAN_SUBMIT: true
  });
  const ex = GateEntryService.raiseGateException(ind.mcWb, ind.gateWb, { activeEmail: 'ind.op@balsons.example' }, {
    EXCEPTION_TYPE: 'CONTINGENCY_BACK_ENTRY', SEVERITY: 'HIGH', DESCRIPTION: 'Claimed outage', ESCALATED_TO: 'BHLS-USR-00001'
  });
  // Op cannot self-reject/approve
  assert.throws(() => GateEntryService.resolveGateException(ind.mcWb, ind.gateWb, { activeEmail: 'ind.op@balsons.example' }, {
    EXCEPTION_ID: ex.EXCEPTION_ID, DECISION: 'REJECTED', RESOLUTION_NOTES: 'Self attempt'
  }), /Permission denied/);
  const rej = GateEntryService.resolveGateException(ind.mcWb, ind.gateWb, indOwner, {
    EXCEPTION_ID: ex.EXCEPTION_ID, DECISION: 'REJECTED', RESOLUTION_NOTES: 'No paper register signature found'
  });
  assert.strictEqual(rej.RESOLUTION_STATUS, 'REJECTED');
});

const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL');
for (const r of results) {
  console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`);
}
console.log(`GE_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed.length}`);
if (failed.length > 0) { process.exit(1); }
