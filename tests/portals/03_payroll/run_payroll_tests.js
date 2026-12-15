/**
 * Phase 4 Portal 03 (03_PAYROLL) Functional, Isolation, OMD-006 Configurable Math, Workflow & Independent Verification Suite
 * Covers Doc07 Step F & Step G offline in Node.js.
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
const payDir = path.join(rootDir, 'src', 'portals', '03_payroll');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const mockCtrl = installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_03_PAYROLL_ID: 'qa-pay-wb' },
  sessionEmail: 'payofficer@balsons.example'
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
const { PayrollSchema } = require(path.join(payDir, 'PayrollSchema.gs'));
const { PayrollService } = require(path.join(payDir, 'PayrollService.gs'));

function buildMcAndPayrollWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const paySheets = {};
  for (const [name, headers] of Object.entries(PayrollSchema.PAYROLL_HEADERS)) {
    paySheets[name] = createMockSheet(name, headers, []);
  }
  const payWb = createMockWorkbook(paySheets);
  payWb.getOwner = () => ({ getEmail: () => ownerEmail });

  return { mcWb, payWb };
}

function seedConfigurableOmd006TestRules(mcWb, payWb, actorCtx) {
  // Synthetic QA test parameters configured explicitly via PAYROLL_CONFIG (zero hardcoded defaults inside PayrollService)
  const rules = [
    ['PF_RATE', '0.10', '2026-01-01'],
    ['ESIC_RATE', '0.02', '2026-01-01'],
    ['PT_AMOUNT', '200', '2026-01-01'],
    ['TDS_RATE', '0.05', '2026-01-01'],
    ['OVERTIME_MULTIPLIER', '1.5', '2026-01-01'],
    ['MONTHLY_WORKING_HOURS_PER_DAY', '8', '2026-01-01'],
    ['ROUNDING_RULE', 'NEAREST_RUPEE', '2026-01-01']
  ];
  for (const [k, v, d] of rules) {
    PayrollService.setPayrollConfig(mcWb, payWb, actorCtx, {
      PAY_CONFIG_KEY: k, PAY_CONFIG_VALUE: v, EFFECTIVE_FROM: d, LEGAL_APPROVED_BY: 'TEST_QA_LEGAL_REF'
    });
  }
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
runTest('PAY-STAT-01', 'Step F/Static', () => {
  for (const f of ['PayrollSchema.gs', 'PayrollService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(payDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\b(addEditor|addViewer|removeEditor|removeViewer)\b/.test(code));
  }
  assert.strictEqual(Object.keys(PayrollSchema.PAYROLL_HEADERS).length, 9);
  assert.strictEqual(PayrollSchema.PAYROLL_HEADERS.PAYROLL_AUDIT.length, 8);
  for (const cat of PayrollSchema.PAYROLL_ID_CATEGORIES) {
    assert(cat.ID_PREFIX.startsWith('BHLS-'));
    assert(!cat.ID_PREFIX.includes('JTRWF'));
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(payDir, 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifest.timeZone, 'Asia/Kolkata');
  assert.strictEqual(manifest.runtimeVersion, 'V8');
  assert(!manifest.oauthScopes.some(s => s.includes('/auth/drive')));
});

runTest('PAY-STAT-02', 'Step F/UI', () => {
  const sidebar = fs.readFileSync(path.join(payDir, 'PayrollSidebar.html'), 'utf8');
  const appDlg = fs.readFileSync(path.join(payDir, 'PayrollApprovalDialog.html'), 'utf8');
  for (const b of ['btn-refresh-pay', 'btn-save-cfg', 'btn-save-period', 'btn-save-sal', 'btn-run-calc', 'btn-submit-period', 'btn-gen-payslip']) {
    assert(sidebar.includes(`id="${b}"`), `Missing button ${b}`);
    assert(sidebar.includes(`getElementById('${b}').addEventListener`), `Unbound button ${b}`);
  }
  for (const b of ['btn-dec-period', 'btn-close-period']) {
    assert(appDlg.includes(`id="${b}"`), `Missing dialog button ${b}`);
    assert(appDlg.includes(`getElementById('${b}').addEventListener`), `Unbound dialog button ${b}`);
  }
  for (const opt of ['-- Select Rule Key --', '-- Select Payroll Mode --', '-- Select Pay Type --']) {
    assert(sidebar.includes(opt), `Missing blank select prompt: ${opt}`);
  }
  assert(appDlg.includes('-- Select Decision --'));
  assert(sidebar.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  // Zero client-input Net Pay / Earnings override inputs
  assert(!sidebar.includes('id="reg-net-pay"') && !sidebar.includes('id="reg-earnings"'));
});

// ---------- SETUP SHARED QA ENVIRONMENT ----------
const { mcWb, payWb } = buildMcAndPayrollWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const offCtx = { activeEmail: 'payofficer@balsons.example' };
const appCtx = { activeEmail: 'payapprover@balsons.example' };
const mgmtCtx = { activeEmail: 'mgmt@balsons.example' };
const hrCtx = { activeEmail: 'hrmgr@balsons.example' };

runTest('PAY-FUNC-01', 'Step F/Seed&IsolationSetup', () => {
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner Admin',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });

  const seed = PayrollSchema.seedPayrollControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(seed.ID_CONFIG, 8);
  assert.strictEqual(seed.APPROVAL_MATRIX, 2);
  assert.strictEqual(PayrollSchema.seedPayrollControlMetadata(mcWb, 'BHLS-USR-00001').ID_CONFIG, 0);
  assert.strictEqual(PayrollSchema.assertPayrollWorkbookStructure(payWb), true);

  const uOff = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'payofficer@balsons.example', DISPLAY_NAME: 'Payroll Officer', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_03' });
  const uApp = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'payapprover@balsons.example', DISPLAY_NAME: 'Payroll Approver', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_03' });
  const uMgmt = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'mgmt@balsons.example', DISPLAY_NAME: 'Exec Director', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08' });
  const uHr = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'hrmgr@balsons.example', DISPLAY_NAME: 'HR Mgr', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_02' });

  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uOff.USER_ID, GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uApp.USER_ID, GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uMgmt.USER_ID, GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: uHr.USER_ID, GROUP_ID: 'BHLS-GRP-004', EFFECTIVE_FROM: '2026-01-01' });

  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-005', ROLE_ID: 'BHLS-ROL-007', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_EXPORT: true, CAN_ADMINISTER: true
  });
  // Attempt to grant PORTAL_03 to MANAGEMENT MUST fail at Master Control layer too
  assert.throws(() => MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*', CAN_VIEW: true
  }), /Payroll records are restricted/);
});

runTest('PAY-FUNC-02', 'Step F/HardIsolationCheck', () => {
  // MANAGEMENT, HR_MANAGER, and non-Payroll SUPER_ADMIN strictly blocked everywhere on PORTAL_03
  for (const deniedCtx of [mgmtCtx, hrCtx, ownerCtx]) {
    assert.throws(() => PayrollService.getPayrollSummary(mcWb, payWb, deniedCtx), /Payroll records are restricted/);
  }
});

let monthlyPpdId = '';
let dailyPpdId = '';
runTest('PAY-FUNC-03', 'Step F/Omd006FailClosedConfig', () => {
  // Missing LEGAL_APPROVED_BY fails validation
  assert.throws(() => PayrollService.setPayrollConfig(mcWb, payWb, offCtx, {
    PAY_CONFIG_KEY: 'PF_RATE', PAY_CONFIG_VALUE: '0.10', EFFECTIVE_FROM: '2026-01-01', LEGAL_APPROVED_BY: ''
  }), /failed server validation/);

  // Non-positive OT multiplier rejected
  assert.throws(() => PayrollService.setPayrollConfig(mcWb, payWb, offCtx, {
    PAY_CONFIG_KEY: 'OVERTIME_MULTIPLIER', PAY_CONFIG_VALUE: '0', EFFECTIVE_FROM: '2026-01-01', LEGAL_APPROVED_BY: 'REF-1'
  }), /must be > 0/);

  // Create pay periods, attendance & salary before seeding full OMD-006 config -> calculatePayrollForPeriod FAILS CLOSED
  const ppd = PayrollService.createPayPeriod(mcWb, payWb, offCtx, {
    PERIOD_CODE: '2026-12-MONTHLY', PAYROLL_MODE: 'MONTHLY_SALARY', START_DATE: '2026-12-01', END_DATE: '2026-12-31', CALENDAR_DAYS: 31
  });
  monthlyPpdId = ppd.PAY_PERIOD_ID;
  dailyPpdId = PayrollService.createPayPeriod(mcWb, payWb, offCtx, {
    PERIOD_CODE: '2026-12-DAILY', PAYROLL_MODE: 'DAILY_WAGE', START_DATE: '2026-12-01', END_DATE: '2026-12-15', CALENDAR_DAYS: 15
  }).PAY_PERIOD_ID;

  // Unmasked bank account blocked
  assert.throws(() => PayrollService.upsertSalaryStructure(mcWb, payWb, offCtx, {
    EMPLOYEE_ID: 'BHLS-EMP-00001', PAY_TYPE: 'MONTHLY', BASIC_OR_DAILY_RATE: 26000,
    BANK_ACCOUNT_MASKED: '123456789012', EFFECTIVE_FROM: '2026-01-01'
  }), /masked format/);

  PayrollService.upsertSalaryStructure(mcWb, payWb, offCtx, {
    EMPLOYEE_ID: 'BHLS-EMP-00001', PAY_TYPE: 'MONTHLY', BASIC_OR_DAILY_RATE: 26000,
    ALLOWANCES_JSON: { HRA: 4000 }, DEDUCTION_RULES_JSON: { PF: true, ESIC: false, PT: true, TDS: false },
    BANK_ACCOUNT_MASKED: '******7890', EFFECTIVE_FROM: '2026-01-01'
  });
  PayrollService.recordAttendanceInput(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001', WORKING_DAYS: 26, PRESENT_DAYS: 26,
    PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 8, SOURCE_REF: 'ATT-SHEET-DEC', VERIFIED_STATUS: 'VERIFIED'
  });

  // Fail closed when PAYROLL_CONFIG keys are not yet configured (zero hardcoded statutory assumptions!)
  assert.throws(() => PayrollService.calculatePayrollForPeriod(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001'
  }), /missing legally approved PAYROLL_CONFIG key/);
});

let monthlyPayId = '';
let adjId = '';
runTest('PAY-FUNC-04', 'Step F/MonthlyAndDailyCalculationAndRedaction', () => {
  seedConfigurableOmd006TestRules(mcWb, payWb, offCtx);

  // Separated HR employee blocked fail-closed (INT-003)
  assert.throws(() => PayrollService.recordAttendanceInput(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00099', WORKING_DAYS: 26, PRESENT_DAYS: 20,
    PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 0, SOURCE_REF: 'ATT', VERIFIED_STATUS: 'VERIFIED'
  }, { hrEmployees: [{ EMPLOYEE_ID: 'BHLS-EMP-00099', EMPLOYMENT_STATUS: 'TERMINATED' }] }), /unavailable or ineligible/);

  // Present > working days rejected
  assert.throws(() => PayrollService.recordAttendanceInput(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001', WORKING_DAYS: 26, PRESENT_DAYS: 28,
    PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 0, SOURCE_REF: 'ATT', VERIFIED_STATUS: 'VERIFIED'
  }), /cannot exceed WORKING_DAYS/);

  // Calculate monthly salary using ONLY configured rules:
  // base=26000, allow=4000, hourlyBase=(26000/26)/8=125, OT=8*125*1.5=1500 => gross=31500
  // PF=26000*0.10=2600, PT=200 => deductions=2800 => NET=28700
  const mRow = PayrollService.calculatePayrollForPeriod(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001'
  }, { hrEmployees: [{ EMPLOYEE_ID: 'BHLS-EMP-00001', EMPLOYMENT_STATUS: 'ACTIVE' }] });
  monthlyPayId = mRow.PAYROLL_ID;
  assert.strictEqual(mRow.EARNINGS, 31500);
  assert.strictEqual(mRow.OVERTIME_PAY, 1500);
  assert.strictEqual(mRow.DEDUCTIONS, 2800);
  assert.strictEqual(mRow.NET_PAY, 28700);

  // Duplicate calculation in same period blocked
  assert.throws(() => PayrollService.calculatePayrollForPeriod(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001'
  }), /already calculated/);

  // Daily-wage worker with latest salary increment & ESIC+TDS flags
  PayrollService.upsertSalaryStructure(mcWb, payWb, offCtx, {
    EMPLOYEE_ID: 'BHLS-EMP-00002', PAY_TYPE: 'DAILY_RATE', BASIC_OR_DAILY_RATE: 800,
    DEDUCTION_RULES_JSON: { ESIC: true, TDS: true }, EFFECTIVE_FROM: '2026-01-01'
  });
  PayrollService.recordAttendanceInput(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: dailyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00002', WORKING_DAYS: 15, PRESENT_DAYS: 10,
    PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 4, SOURCE_REF: 'ATT-DW-DEC', VERIFIED_STATUS: 'VERIFIED'
  });
  // base=8000, hourly=100, OT=4*100*1.5=600 => gross=8600; ESIC=8600*0.02=172, TDS=8600*0.05=430 => ded=602 => net=7998
  const dRow = PayrollService.calculatePayrollForPeriod(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: dailyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00002'
  });
  assert.strictEqual(dRow.EARNINGS, 8600);
  assert.strictEqual(dRow.DEDUCTIONS, 602);
  assert.strictEqual(dRow.NET_PAY, 7998);

  // Verify shared 00.AUDIT_LOG redacted raw salary figures
  const mcAudits = DatabaseService.readSheetAsObjects(mcWb.getSheetByName('AUDIT_LOG')).rows;
  assert(mcAudits.some(a => a.PORTAL_ID === 'PORTAL_03' && a.NEW_VALUE === '[REDACTED]'));
});

runTest('PAY-FUNC-05', 'Step F/DualControlAdjAndReturnRecalc', () => {
  // Grant APPROVE / REJECT inside GRP_PAYROLL (PAYROLL_APPROVER cannot be same user as initiator)
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-005', ROLE_ID: 'BHLS-ROL-008', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true
  });

  // Officer submits adjustment; CANNOT self-approve
  const adj = PayrollService.submitPayrollAdjustment(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: dailyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00002', ADJUSTMENT_TYPE: 'ARREAR', AMOUNT: 500, REASON: 'Shift allowance arrear'
  });
  adjId = adj.ADJUSTMENT_ID;
  assert.throws(() => PayrollService.decidePayrollAdjustment(mcWb, payWb, offCtx, {
    ADJUSTMENT_ID: adjId, DECISION: 'APPROVED'
  }), /cannot approve or reject your own/);

  const appAdj = PayrollService.decidePayrollAdjustment(mcWb, payWb, appCtx, {
    ADJUSTMENT_ID: adjId, DECISION: 'APPROVED', REASON: 'Verified shift log'
  });
  assert.strictEqual(appAdj.APPROVAL_STATUS, 'APPROVED');

  // Officer submits monthly period; CANNOT self-approve; approver returns with reason -> officer recalculates
  PayrollService.submitPeriodForApproval(mcWb, payWb, offCtx, monthlyPpdId);
  assert.throws(() => PayrollService.decidePayrollPeriod(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, DECISION: 'APPROVED'
  }), /cannot approve or reject your own/);

  const ret = PayrollService.decidePayrollPeriod(mcWb, payWb, appCtx, {
    PAY_PERIOD_ID: monthlyPpdId, DECISION: 'RETURNED', REASON: 'Verify OT register sign-off'
  });
  assert.strictEqual(ret.PERIOD_STATUS, 'PROCESSING');

  const recalced = PayrollService.calculatePayrollForPeriod(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001'
  });
  assert.strictEqual(recalced.PAYROLL_ID, monthlyPayId);
  assert.strictEqual(recalced.APPROVAL_STATUS, 'CALCULATED');
});

runTest('PAY-FUNC-06', 'Step F/ApprovePayslipAndPeriodCloseLock', () => {
  // Payslip MUST fail before period & row are APPROVED
  assert.throws(() => PayrollService.generatePayslip(mcWb, payWb, offCtx, { PAYROLL_ID: monthlyPayId }), /only be generated for APPROVED/);

  PayrollService.submitPeriodForApproval(mcWb, payWb, offCtx, monthlyPpdId);
  const appPpd = PayrollService.decidePayrollPeriod(mcWb, payWb, appCtx, {
    PAY_PERIOD_ID: monthlyPpdId, DECISION: 'APPROVED', REASON: 'OT verified & approved'
  });
  assert.strictEqual(appPpd.PERIOD_STATUS, 'APPROVED');

  const slip = PayrollService.generatePayslip(mcWb, payWb, offCtx, { PAYROLL_ID: monthlyPayId });
  assert.strictEqual(slip.PAYSLIP_ID, 'BHLS-PSL-26-00001');

  const closed = PayrollService.closePayPeriod(mcWb, payWb, appCtx, monthlyPpdId);
  assert.strictEqual(closed.PERIOD_STATUS, 'CLOSED');

  // Closed period blocks ALL subsequent attendance, adjustment & calculation edits
  assert.throws(() => PayrollService.recordAttendanceInput(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00002', WORKING_DAYS: 26, PRESENT_DAYS: 20,
    PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 0, SOURCE_REF: 'LATE', VERIFIED_STATUS: 'VERIFIED'
  }), /locked\/closed/);
  assert.throws(() => PayrollService.submitPayrollAdjustment(mcWb, payWb, offCtx, {
    PAY_PERIOD_ID: monthlyPpdId, EMPLOYEE_ID: 'BHLS-EMP-00001', ADJUSTMENT_TYPE: 'ADDITION', AMOUNT: 100, REASON: 'Late'
  }), /approved or closed/);
});

runTest('PAY-FUNC-07', 'Step F/SummaryAndBackupManifest', () => {
  const sum = PayrollService.getPayrollSummary(mcWb, payWb, offCtx);
  assert.strictEqual(sum.metrics.configuredRules, 7);
  assert.strictEqual(sum.metrics.payPeriods, 2);
  assert.strictEqual(sum.metrics.payslips, 1);

  const bkp = PayrollService.createBackupManifest(mcWb, payWb, offCtx, 'drv-pay-snap-1');
  assert.strictEqual(bkp.WORKBOOK_CODE, '03_PAYROLL');
  assert.strictEqual(bkp.RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
  assert.strictEqual(JSON.parse(bkp.ROW_COUNTS_JSON).PAYSLIP_REGISTER, 1);
});

runTest('PAY-FUNC-08', 'Step F/CodeGsRpcWrappers', () => {
  const codeSrc = fs.readFileSync(path.join(payDir, 'Code.gs'), 'utf8');
  const prevGetActiveSs = global.SpreadsheetApp.getActiveSpreadsheet;
  const prevOpenById = global.SpreadsheetApp.openById;
  global.SpreadsheetApp.getActiveSpreadsheet = () => payWb;
  global.SpreadsheetApp.openById = (id) => (id === 'qa-mc-wb' ? mcWb : payWb);

  const sandbox = {
    ErrorService, ConfigService, DatabaseService, IDService, IdentityService, AuditService,
    AuthService, BootstrapService, AccessService, ValidationService, WorkflowService,
    IntegrationService, FileService, BackupService, ReportService, PayrollSchema, PayrollService,
    SpreadsheetApp: global.SpreadsheetApp
  };
  vm.createContext(sandbox);
  vm.runInContext(codeSrc, sandbox);

  try {
    mockCtrl.setSessionEmail('payofficer@balsons.example');
    const sumRes = sandbox.payApi_getPayrollSummary();
    assert.strictEqual(sumRes.ok, true);
    assert.strictEqual(sumRes.data.metrics.payslips, 1);

    mockCtrl.setSessionEmail('mgmt@balsons.example');
    const mgmtRes = sandbox.payApi_getPayrollSummary();
    assert.strictEqual(mgmtRes.ok, false);
    assert.strictEqual(mgmtRes.code, 'ERR_PERM_PAYROLL_RESTRICTED');

    mockCtrl.setSessionEmail('rogue@balsons.example');
    const rogueRes = sandbox.payApi_getPayrollSummary();
    assert.strictEqual(rogueRes.ok, false);
    assert.strictEqual(rogueRes.code, 'ERR_AUTH_USER_NOT_REGISTERED');
  } finally {
    mockCtrl.setSessionEmail('payofficer@balsons.example');
    global.SpreadsheetApp.getActiveSpreadsheet = prevGetActiveSs;
    global.SpreadsheetApp.openById = prevOpenById;
  }
});

// ---------- STEP G: INDEPENDENT VERIFICATION ON FRESH DATASET ----------
runTest('PAY-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildMcAndPayrollWorkbooks('ind.owner@balsons.example');
  MasterControlService.seedBaselineData(ind.mcWb);
  const indOwner = { activeEmail: 'ind.owner@balsons.example' };
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indOwner, ownerEmail: 'ind.owner@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  PayrollSchema.seedPayrollControlMetadata(ind.mcWb, 'BHLS-USR-00001');

  const pOff = MasterControlService.registerUser(ind.mcWb, indOwner, { GOOGLE_EMAIL: 'ind.po@balsons.example', DISPLAY_NAME: 'Ind PO', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_03' });
  const pApp = MasterControlService.registerUser(ind.mcWb, indOwner, { GOOGLE_EMAIL: 'ind.pa@balsons.example', DISPLAY_NAME: 'Ind PA', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_03' });
  MasterControlService.assignGroupMember(ind.mcWb, indOwner, { USER_ID: pOff.USER_ID, GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(ind.mcWb, indOwner, { USER_ID: pApp.USER_ID, GROUP_ID: 'BHLS-GRP-005', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(ind.mcWb, indOwner, {
    GROUP_ID: 'BHLS-GRP-005', ROLE_ID: 'BHLS-ROL-007', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true
  });

  // Blank email fails closed
  assert.throws(() => PayrollService.getPayrollSummary(ind.mcWb, ind.payWb, { activeEmail: '' }), /could not be verified/);

  const poCtx = { activeEmail: 'ind.po@balsons.example' };
  const paCtx = { activeEmail: 'ind.pa@balsons.example' };
  seedConfigurableOmd006TestRules(ind.mcWb, ind.payWb, poCtx);
  const ppd = PayrollService.createPayPeriod(ind.mcWb, ind.payWb, poCtx, {
    PERIOD_CODE: 'IND-DEC', PAYROLL_MODE: 'DAILY_WAGE', START_DATE: '2026-12-01', END_DATE: '2026-12-15', CALENDAR_DAYS: 15
  });
  PayrollService.upsertSalaryStructure(ind.mcWb, ind.payWb, poCtx, {
    EMPLOYEE_ID: 'BHLS-EMP-100', PAY_TYPE: 'DAILY_RATE', BASIC_OR_DAILY_RATE: 500, EFFECTIVE_FROM: '2026-01-01'
  });
  PayrollService.recordAttendanceInput(ind.mcWb, ind.payWb, poCtx, {
    PAY_PERIOD_ID: ppd.PAY_PERIOD_ID, EMPLOYEE_ID: 'BHLS-EMP-100', WORKING_DAYS: 10, PRESENT_DAYS: 2,
    PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 0, SOURCE_REF: 'ATT', VERIFIED_STATUS: 'VERIFIED'
  });
  // Excessive advance recovery exceeding gross earnings throws ERR_VAL_RANGE (no negative net pay)
  const badAdj = PayrollService.submitPayrollAdjustment(ind.mcWb, ind.payWb, poCtx, {
    PAY_PERIOD_ID: ppd.PAY_PERIOD_ID, EMPLOYEE_ID: 'BHLS-EMP-100', ADJUSTMENT_TYPE: 'ADVANCE_RECOVERY', AMOUNT: 5000, REASON: 'Test over-recovery'
  });
  PayrollService.decidePayrollAdjustment(ind.mcWb, ind.payWb, paCtx, {
    ADJUSTMENT_ID: badAdj.ADJUSTMENT_ID, DECISION: 'APPROVED', REASON: 'Testing negative check'
  });
  assert.throws(() => PayrollService.calculatePayrollForPeriod(ind.mcWb, ind.payWb, poCtx, {
    PAY_PERIOD_ID: ppd.PAY_PERIOD_ID, EMPLOYEE_ID: 'BHLS-EMP-100'
  }), /cannot be negative/);
  assert(DatabaseService.readSheetAsObjects(ind.payWb.getSheetByName('PAYROLL_AUDIT')).rows.length >= 1);
});

const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL');
for (const r of results) {
  console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`);
}
console.log(`PAY_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed.length}`);
if (failed.length > 0) { process.exit(1); }
