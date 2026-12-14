/**
 * Phase 4 Portal 02 (02_HR) Functional, Privacy, Security, UI & Independent Verification Suite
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
const hrDir = path.join(rootDir, 'src', 'portals', '02_hr');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const mockCtrl = installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_02_HR_ID: 'qa-hr-wb' },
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
const { HRSchema } = require(path.join(hrDir, 'HRSchema.gs'));
const { HRService } = require(path.join(hrDir, 'HRService.gs'));

function buildMcAndHrWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const hrSheets = {};
  for (const [name, headers] of Object.entries(HRSchema.HR_HEADERS)) {
    hrSheets[name] = createMockSheet(name, headers, []);
  }
  const hrWb = createMockWorkbook(hrSheets);
  hrWb.getOwner = () => ({ getEmail: () => ownerEmail });

  return { mcWb, hrWb };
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
runTest('HR-STAT-01', 'Step F/Static', () => {
  for (const f of ['HRSchema.gs', 'HRService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(hrDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\b(addEditor|addViewer|removeEditor|removeViewer)\b/.test(code));
  }
  assert.strictEqual(Object.keys(HRSchema.HR_HEADERS).length, 11);
  assert.strictEqual(HRSchema.HR_HEADERS.HR_CHANGE_LOG.length, 8);
  for (const cat of HRSchema.HR_ID_CATEGORIES) {
    assert(cat.ID_PREFIX.startsWith('BHLS-'));
    assert(!cat.ID_PREFIX.includes('JTRWF'));
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(hrDir, 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifest.timeZone, 'Asia/Kolkata');
  assert.strictEqual(manifest.runtimeVersion, 'V8');
  assert(!manifest.oauthScopes.some(s => s.includes('/auth/drive')));
});

runTest('HR-STAT-02', 'Step F/UI', () => {
  const sidebar = fs.readFileSync(path.join(hrDir, 'HRSidebar.html'), 'utf8');
  const reqDlg = fs.readFileSync(path.join(hrDir, 'HRRequestDialog.html'), 'utf8');
  for (const b of ['btn-refresh-hr', 'btn-onboard-emp', 'btn-save-ctr', 'btn-save-doc', 'btn-separate-emp']) {
    assert(sidebar.includes(`id="${b}"`), `Missing button ${b}`);
    assert(sidebar.includes(`getElementById('${b}').addEventListener`), `Unbound button ${b}`);
  }
  assert(reqDlg.includes('id="btn-submit-hrq"') && reqDlg.includes(`getElementById('btn-submit-hrq').addEventListener`));
  for (const opt of ['-- Select Employment Type --', '-- Select Compliance Status --', '-- Select Document Type --', '-- Select Separation Reason --']) {
    assert(sidebar.includes(opt), `Missing blank select prompt: ${opt}`);
  }
  assert(reqDlg.includes('-- Select Request Type --'));
  assert(sidebar.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  assert(!/SALARY_MASTER|NET_PAY|BASIC_OR_DAILY_RATE/i.test(sidebar + reqDlg));
});

// ---------- SETUP SHARED QA ENVIRONMENT ----------
const { mcWb, hrWb } = buildMcAndHrWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const hrMgrCtx = { activeEmail: 'hrmgr@balsons.example' };
const hrAppCtx = { activeEmail: 'hrapprover@balsons.example' };
const mgmtCtx = { activeEmail: 'mgmt@balsons.example' };
const gateCtx = { activeEmail: 'gateop@balsons.example' };

runTest('HR-FUNC-01', 'Step F/Seed&RBACSetup', () => {
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner Admin',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });

  const seed = HRSchema.seedHrControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(seed.ID_CONFIG, 11);
  assert.strictEqual(seed.APPROVAL_MATRIX, 1);
  assert.strictEqual(HRSchema.seedHrControlMetadata(mcWb, 'BHLS-USR-00001').ID_CONFIG, 0);
  assert.strictEqual(HRSchema.assertHrWorkbookStructure(hrWb), true);

  const uHrMgr = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'hrmgr@balsons.example', DISPLAY_NAME: 'HR Mgr', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_02' });
  const uHrApp = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'hrapprover@balsons.example', DISPLAY_NAME: 'HR Approver', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_02' });
  const uMgmt = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'mgmt@balsons.example', DISPLAY_NAME: 'Exec Mgmt', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08' });
  const uGate = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'gateop@balsons.example', DISPLAY_NAME: 'Gate Op', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_01' });

  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uHrMgr.USER_ID, GROUP_ID: 'BHLS-GRP-004', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uHrApp.USER_ID, GROUP_ID: 'BHLS-GRP-004', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uMgmt.USER_ID, GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uGate.USER_ID, GROUP_ID: 'BHLS-GRP-003', EFFECTIVE_FROM: '2026-01-01' });

  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-004', ROLE_ID: 'BHLS-ROL-006', PORTAL_ID: 'PORTAL_02', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true
  });
  // SUPER_ADMIN receives PORTAL_02 Config/Infra V, D only (no operational HR PII edit/approve unless HR_MANAGER)
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_02', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_ADMINISTER: true
  });
  // MANAGEMENT gets summary VIEW ONLY (no EMPLOYEE_MASTER PII access)
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_02', MODULE_NAME: 'HR_SUMMARY', CAN_VIEW: true
  });
});

let dep1 = '';
let dep2 = '';
let dsg1 = '';
let emp1 = '';
let emp2 = '';

runTest('HR-FUNC-02', 'Step F/DeptDesigOnboard', () => {
  const d1 = HRService.createDepartment(mcWb, hrWb, hrMgrCtx, { DEPARTMENT_CODE: 'OPS', DEPARTMENT_NAME: 'Operations' });
  const d2 = HRService.createDepartment(mcWb, hrWb, hrMgrCtx, { DEPARTMENT_CODE: 'SAF', DEPARTMENT_NAME: 'Safety' });
  dep1 = d1.DEPARTMENT_ID;
  dep2 = d2.DEPARTMENT_ID;
  assert.strictEqual(dep1, 'BHLS-DEP-001');
  assert.throws(() => HRService.createDepartment(mcWb, hrWb, hrMgrCtx, { DEPARTMENT_CODE: 'OPS', DEPARTMENT_NAME: 'Dup' }), /already exists/);

  const g1 = HRService.createDesignation(mcWb, hrWb, hrMgrCtx, { DESIGNATION_CODE: 'RIG', DESIGNATION_NAME: 'Senior Rigger', JOB_GRADE: 'L3' });
  dsg1 = g1.DESIGNATION_ID;
  assert.strictEqual(dsg1, 'BHLS-DSG-001');

  const e1 = HRService.onboardEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_NAME: 'Sarat Mohanty', EMPLOYMENT_TYPE: 'PERMANENT', DEPARTMENT_ID: dep1, DESIGNATION_ID: dsg1,
    DATE_OF_JOINING: '2025-04-01', EMPLOYMENT_STATUS: 'ACTIVE', MOBILE_NUMBER: '9876543210', EMAIL: 'sarat@balsons.example', WORK_LOCATION: 'JTRWF Khordha'
  });
  emp1 = e1.EMPLOYEE_ID;
  assert.strictEqual(emp1, 'BHLS-EMP-00001');

  const e2 = HRService.onboardEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_NAME: 'Bikash Panda', EMPLOYMENT_TYPE: 'DAILY_WAGE', DEPARTMENT_ID: dep1, DESIGNATION_ID: dsg1,
    DATE_OF_JOINING: '2026-01-10', EMPLOYMENT_STATUS: 'ACTIVE', REPORTING_MANAGER_ID: emp1, WORK_LOCATION: 'JTRWF Khordha'
  });
  emp2 = e2.EMPLOYEE_ID;

  // Onboarding appends EMPLOYMENT_HISTORY event cleanly
  const hist = DatabaseService.readSheetAsObjects(hrWb.getSheetByName('EMPLOYMENT_HISTORY')).rows;
  assert.strictEqual(hist.length, 2);
  assert.strictEqual(hist[0].EVENT_TYPE, 'ONBOARDING');
});

runTest('HR-FUNC-03', 'Step F/TransferAndNonDeleteSeparation', () => {
  // Self-referencing manager rejected
  assert.throws(() => HRService.transferEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp2, DEPARTMENT_ID: dep2, DESIGNATION_ID: dsg1, REPORTING_MANAGER_ID: emp2, EFFECTIVE_DATE: '2026-12-01', REMARKS: 'Test'
  }), /cannot self-reference/);

  const tr = HRService.transferEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp2, DEPARTMENT_ID: dep2, DESIGNATION_ID: dsg1, EFFECTIVE_DATE: '2026-12-01', REMARKS: 'Safety dept move'
  });
  assert.strictEqual(tr.DEPARTMENT_ID, dep2);

  // Separation date < DOJ rejected
  assert.throws(() => HRService.separateEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp2, EMPLOYMENT_STATUS: 'RESIGNED', SEPARATION_DATE: '2025-01-01', REMARKS: 'Bad date'
  }), /failed server validation/);

  const sep = HRService.separateEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp2, EMPLOYMENT_STATUS: 'RESIGNED', SEPARATION_DATE: '2026-12-10', REMARKS: 'Voluntary resignation'
  });
  assert.strictEqual(sep.EMPLOYMENT_STATUS, 'RESIGNED');
  // Employee row retained permanently & separated transfer blocked
  assert.strictEqual(DatabaseService.readSheetAsObjects(hrWb.getSheetByName('EMPLOYEE_MASTER')).rows.length, 2);
  assert.throws(() => HRService.transferEmployee(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp2, DEPARTMENT_ID: dep1, DESIGNATION_ID: dsg1, EFFECTIVE_DATE: '2026-12-12', REMARKS: 'Post exit'
  }), /separated employee/);
});

let ctrId = '';
runTest('HR-FUNC-04', 'Step F/ContractorsDocsTrainQual', () => {
  const ctr = HRService.registerContractor(mcWb, hrWb, hrMgrCtx, {
    CONTRACTOR_NAME: 'Kalinga Rigging', CONTACT_PERSON: 'D. Patnaik', CONTACT_PHONE: '9988776655', CONTRACT_REF: 'WO-2026-09',
    VALID_FROM: '2026-01-01', VALID_TO: '2027-03-31', COMPLIANCE_STATUS: 'ELIGIBLE'
  });
  ctrId = ctr.CONTRACTOR_ID;
  assert.strictEqual(ctrId, 'BHLS-CTR-0001');

  const ctw = HRService.registerContractorWorker(mcWb, hrWb, hrMgrCtx, {
    CONTRACTOR_ID: ctrId, WORKER_NAME: 'Manas Jena', SKILL_TRADE: 'Rigger', ID_PROOF_TYPE: 'AADHAAR_MASKED',
    ID_LAST4: '7712', SAFETY_INDUCTION_DONE: true, ELIGIBLE_FROM: '2026-01-01', ELIGIBLE_TO: '2027-03-31', WORKER_STATUS: 'ACTIVE'
  });
  assert.strictEqual(ctw.CONTRACTOR_WORKER_ID, 'BHLS-CTW-00001');

  // Verify Drive File Ref detection: broken ref fails with ERR_FILE_BROKEN_REF, valid file ref passes
  const prevDrive = global.DriveApp;
  global.DriveApp = {
    getFileById: (id) => {
      if (id === 'broken-id') { return { isTrashed: () => true }; }
      return { isTrashed: () => false, getName: () => 'EMP1_ID.pdf' };
    }
  };
  try {
    assert.throws(() => HRService.addEmployeeDocument(mcWb, hrWb, hrMgrCtx, {
      EMPLOYEE_ID: emp1, DOC_TYPE: 'ID_PROOF', DRIVE_FILE_ID: 'broken-id'
    }), /target Google Drive file was not found/);

    const doc = HRService.addEmployeeDocument(mcWb, hrWb, hrMgrCtx, {
      EMPLOYEE_ID: emp1, DOC_TYPE: 'ID_PROOF', DRIVE_FILE_ID: 'drv-emp1-id', VERIFIED_STATUS: 'VERIFIED'
    });
    assert.strictEqual(doc.VERIFIED_STATUS, 'VERIFIED');
  } finally {
    global.DriveApp = prevDrive;
  }

  const trn = HRService.addTrainingRecord(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp1, PROGRAM_NAME: 'Rigging Level 2', TRAINING_TYPE: 'TECHNICAL_SKILL',
    COMPLETION_DATE: '2026-05-01', VALID_UNTIL: '2028-05-01', RESULT: 'PASSED'
  });
  assert.strictEqual(trn.HR_TRAINING_ID, 'BHLS-HTR-26-00001');

  const qlf = HRService.addQualificationRecord(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp1, QUALIFICATION_NAME: 'ITI Fitter', INSTITUTION: 'Govt ITI Cuttack', YEAR_OBTAINED: 2018, VERIFIED: true
  });
  assert.strictEqual(qlf.QUALIFICATION_ID, 'BHLS-QLF-00001');
});

runTest('HR-FUNC-05', 'Step F/HrRequestDualControl', () => {
  const req = HRService.submitHrRequest(mcWb, hrWb, hrMgrCtx, {
    EMPLOYEE_ID: emp1, REQUEST_TYPE: 'PROFILE_CORRECTION',
    REQUEST_PAYLOAD_JSON: { WORK_LOCATION: 'JTRWF Yard 2' }, IDEMPOTENCY_KEY: 'hrq-1'
  });
  assert.strictEqual(req.HR_REQUEST_ID, 'BHLS-HRQ-26-00001');

  // Self-approval blocked
  assert.throws(() => HRService.decideHrRequest(mcWb, hrWb, hrMgrCtx, {
    HR_REQUEST_ID: req.HR_REQUEST_ID, DECISION: 'APPROVED'
  }), /cannot approve or reject your own/);

  // Rejection without reason blocked
  assert.throws(() => HRService.decideHrRequest(mcWb, hrWb, hrAppCtx, {
    HR_REQUEST_ID: req.HR_REQUEST_ID, DECISION: 'REJECTED', REJECTION_REASON: ''
  }), /Reason is mandatory/);

  const app = HRService.decideHrRequest(mcWb, hrWb, hrAppCtx, {
    HR_REQUEST_ID: req.HR_REQUEST_ID, DECISION: 'APPROVED', REJECTION_REASON: ''
  });
  assert.strictEqual(app.REQUEST_STATUS, 'APPROVED');
});

runTest('HR-FUNC-06', 'Step F/MinimisedFeedsAndPrivacyIsolation', () => {
  // Minimised feed exposes ZERO mobile/email/document refs
  const feed = HRService.getMinimisedEmployeeFeed(mcWb, hrWb, hrMgrCtx);
  assert.strictEqual(feed.length, 2);
  assert.strictEqual(feed[0].MOBILE_NUMBER, undefined);
  assert.strictEqual(feed[0].EMAIL, undefined);

  // Contractor eligibility feed from HR integrates cleanly into Portal 01 cache without CONTACT_PHONE
  const ctrFeed = HRService.getContractorEligibilityFeed(mcWb, hrWb, hrMgrCtx, ctrId);
  assert.strictEqual(ctrFeed.ELIGIBILITY_STATUS, 'ELIGIBLE');
  assert.strictEqual(ctrFeed.CONTACT_PHONE, undefined);

  const geWorkbooks = (() => {
    const geSheets = {};
    for (const [name, headers] of Object.entries(GateEntrySchema.GATE_ENTRY_HEADERS)) {
      geSheets[name] = createMockSheet(name, headers, []);
    }
    return createMockWorkbook(geSheets);
  })();
  GateEntrySchema.seedGateControlMetadata(mcWb, 'BHLS-USR-00001');
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_01', MODULE_NAME: 'CONTRACTOR_ELIGIBILITY_CACHE',
    CAN_VIEW: true, CAN_ADMINISTER: true
  });
  const synced = GateEntryService.syncContractorEligibility(mcWb, geWorkbooks, ownerCtx, ctrFeed);
  assert.strictEqual(synced.ELIGIBILITY_STATUS, 'ELIGIBLE');

  // MANAGEMENT can read non-PII HR_SUMMARY but is BLOCKED from raw EMPLOYEE_MASTER feed & onboarding
  const sum = HRService.getDashboardAndSummary(mcWb, hrWb, mgmtCtx);
  assert.strictEqual(sum.metrics.activeEmployees, 1);
  assert.strictEqual(sum.metrics.separatedEmployees, 1);
  assert.throws(() => HRService.getMinimisedEmployeeFeed(mcWb, hrWb, mgmtCtx), /Permission denied/);

  // GATE_OPERATOR is completely blocked from PORTAL_02
  assert.throws(() => HRService.getDashboardAndSummary(mcWb, hrWb, gateCtx), /Permission denied/);
});

runTest('HR-FUNC-07', 'Step F/Dashboard&BackupManifest', () => {
  // SUPER_ADMIN (V, D only) can build structural backup manifest, but is DENIED editing HR PII records
  assert.throws(() => HRService.onboardEmployee(mcWb, hrWb, ownerCtx, {
    EMPLOYEE_NAME: 'Super Admin Attempt', EMPLOYMENT_TYPE: 'PERMANENT', DEPARTMENT_ID: dep1, DESIGNATION_ID: dsg1,
    DATE_OF_JOINING: '2026-12-01', EMPLOYMENT_STATUS: 'ACTIVE', WORK_LOCATION: 'Yard'
  }), /Permission denied/);

  const bkp = HRService.createBackupManifest(mcWb, hrWb, ownerCtx, 'drv-hr-snap-1');
  assert.strictEqual(bkp.WORKBOOK_CODE, '02_HR');
  assert.strictEqual(bkp.RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
  assert.strictEqual(JSON.parse(bkp.ROW_COUNTS_JSON).EMPLOYEE_MASTER, 2);
});

runTest('HR-FUNC-08', 'Step F/CodeGsRpcWrappers', () => {
  const codeSrc = fs.readFileSync(path.join(hrDir, 'Code.gs'), 'utf8');
  const prevGetActiveSs = global.SpreadsheetApp.getActiveSpreadsheet;
  const prevOpenById = global.SpreadsheetApp.openById;
  global.SpreadsheetApp.getActiveSpreadsheet = () => hrWb;
  global.SpreadsheetApp.openById = (id) => (id === 'qa-mc-wb' ? mcWb : hrWb);

  const sandbox = {
    ErrorService, ConfigService, DatabaseService, IDService, IdentityService, AuditService,
    AuthService, BootstrapService, AccessService, ValidationService, WorkflowService,
    IntegrationService, FileService, BackupService, ReportService, HRSchema, HRService,
    SpreadsheetApp: global.SpreadsheetApp
  };
  vm.createContext(sandbox);
  vm.runInContext(codeSrc, sandbox);

  try {
    mockCtrl.setSessionEmail('hrmgr@balsons.example');
    const dashRes = sandbox.hrApi_getDashboardAndSummary();
    assert.strictEqual(dashRes.ok, true);
    assert.strictEqual(dashRes.data.metrics.activeEmployees, 1);

    const depRes = sandbox.hrApi_createDepartment({ DEPARTMENT_CODE: 'STR', DEPARTMENT_NAME: 'Store & Logistics' });
    assert.strictEqual(depRes.ok, true);

    mockCtrl.setSessionEmail('rogue@balsons.example');
    const rogueRes = sandbox.hrApi_getDashboardAndSummary();
    assert.strictEqual(rogueRes.ok, false);
    assert.strictEqual(rogueRes.code, 'ERR_AUTH_USER_NOT_REGISTERED');

    mockCtrl.setSessionEmail('gateop@balsons.example');
    const gateRes = sandbox.hrApi_onboardEmployee({ EMPLOYEE_NAME: 'X', EMPLOYMENT_TYPE: 'PERMANENT', DEPARTMENT_ID: dep1, DESIGNATION_ID: dsg1, DATE_OF_JOINING: '2026-12-01', EMPLOYMENT_STATUS: 'ACTIVE', WORK_LOCATION: 'Yard' });
    assert.strictEqual(gateRes.ok, false);
    assert.strictEqual(gateRes.code, 'ERR_PERM_DENIED');
  } finally {
    mockCtrl.setSessionEmail('owner@balsons.example');
    global.SpreadsheetApp.getActiveSpreadsheet = prevGetActiveSs;
    global.SpreadsheetApp.openById = prevOpenById;
  }
});

// ---------- STEP G: INDEPENDENT VERIFICATION ON FRESH DATASET ----------
runTest('HR-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildMcAndHrWorkbooks('ind.owner@balsons.example');
  MasterControlService.seedBaselineData(ind.mcWb);
  const indOwner = { activeEmail: 'ind.owner@balsons.example' };
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indOwner, ownerEmail: 'ind.owner@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  HRSchema.seedHrControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  MasterControlService.grantPortalPermission(ind.mcWb, indOwner, {
    GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_02', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });

  // Blank email fails closed
  assert.throws(() => HRService.getDashboardAndSummary(ind.mcWb, ind.hrWb, { activeEmail: '' }), /could not be verified/);

  const dep = HRService.createDepartment(ind.mcWb, ind.hrWb, indOwner, { DEPARTMENT_CODE: 'FIN', DEPARTMENT_NAME: 'Finance' });
  const dsg = HRService.createDesignation(ind.mcWb, ind.hrWb, indOwner, { DESIGNATION_CODE: 'ACC', DESIGNATION_NAME: 'Accountant' });
  const emp = HRService.onboardEmployee(ind.mcWb, ind.hrWb, indOwner, {
    EMPLOYEE_NAME: 'N. Nayak', EMPLOYMENT_TYPE: 'PERMANENT', DEPARTMENT_ID: dep.DEPARTMENT_ID, DESIGNATION_ID: dsg.DESIGNATION_ID,
    DATE_OF_JOINING: '2026-06-01', EMPLOYMENT_STATUS: 'ACTIVE', WORK_LOCATION: 'Khordha Office'
  });

  const mgr2 = MasterControlService.registerUser(ind.mcWb, indOwner, {
    GOOGLE_EMAIL: 'ind.hr@balsons.example', DISPLAY_NAME: 'Ind HR', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_02'
  });
  MasterControlService.assignGroupMember(ind.mcWb, indOwner, { USER_ID: mgr2.USER_ID, GROUP_ID: 'BHLS-GRP-004', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(ind.mcWb, indOwner, {
    GROUP_ID: 'BHLS-GRP-004', ROLE_ID: 'BHLS-ROL-006', PORTAL_ID: 'PORTAL_02', MODULE_NAME: 'HR_REQUESTS',
    CAN_VIEW: true, CAN_CREATE: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true
  });

  const req = HRService.submitHrRequest(ind.mcWb, ind.hrWb, { activeEmail: 'ind.hr@balsons.example' }, {
    EMPLOYEE_ID: emp.EMPLOYEE_ID, REQUEST_TYPE: 'TRANSFER', REQUEST_PAYLOAD_JSON: { DEPARTMENT_ID: dep.DEPARTMENT_ID }, IDEMPOTENCY_KEY: 'ind-hrq-1'
  });
  const rej = HRService.decideHrRequest(ind.mcWb, ind.hrWb, indOwner, {
    HR_REQUEST_ID: req.HR_REQUEST_ID, DECISION: 'REJECTED', REJECTION_REASON: 'Missing dept head sign-off'
  });
  assert.strictEqual(rej.REQUEST_STATUS, 'REJECTED');
  assert(DatabaseService.readSheetAsObjects(ind.hrWb.getSheetByName('HR_CHANGE_LOG')).rows.length >= 1);
});

const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL');
for (const r of results) {
  console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`);
}
console.log(`HR_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed.length}`);
if (failed.length > 0) { process.exit(1); }
