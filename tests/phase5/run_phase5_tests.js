/**
 * Phase 5 Automated Integration Test Suite — Enterprise Cross-Portal Integration (INT-001..INT-013)
 * Verifies live cross-workbook ownership, fail-closed HR/Safety gates, Purchase <-> Store <-> Gate chains,
 * Operations <-> Safety PTW locks, Document Hub INT-013 checks, MIS reconciliation, duplicate event
 * prevention, retry/dead-letter failure recovery, and Code.gs cross-workbook wiring.
 */

const path = require('path');
const assert = require('assert');
const Module = require('module');
Module._extensions['.gs'] = Module._extensions['.js'];

const rootDir = path.resolve(__dirname, '../..');
const coreDir = path.join(rootDir, 'src', 'core');
const portalsDir = path.join(rootDir, 'src', 'portals');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../helpers/gas_mock');

const workbooksMap = {};
const mockCtrl = installGasMocks({
  properties: {
    ENV_NAME: 'QA',
    MASTER_CONTROL_ID: 'p5-mc',
    WB_01_GATE_ENTRY_ID: 'p5-ge',
    WB_02_HR_ID: 'p5-hr',
    WB_03_PAYROLL_ID: 'p5-pay',
    WB_04_STORE_ID: 'p5-store',
    WB_05_PURCHASE_ID: 'p5-pur',
    WB_06_OPERATIONS_ID: 'p5-ops',
    WB_07_SAFETY_ID: 'p5-saf',
    WB_08_REPORTS_MIS_ID: 'p5-mis',
    WB_09_DOCUMENT_HUB_ID: 'p5-dh'
  },
  sessionEmail: 'owner@balsons.example',
  driveFiles: {
    '1HrDocDriveValid': { name: 'emp_id.pdf', trashed: false },
    '1SafetyTrainCert': { name: 'induction.pdf', trashed: false },
    '1SopDocDriveValid': { name: 'rigging_sop.pdf', trashed: false },
    '1QuoteDrivePdf001': { name: 'qtn1.pdf', trashed: false },
    '1QuoteDrivePdf002': { name: 'qtn2.pdf', trashed: false },
    '1QuoteDrivePdf003': { name: 'qtn3.pdf', trashed: false }
  },
  workbooks: workbooksMap
});

// Load Shared Core
const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { IntegrationService } = require(path.join(coreDir, 'IntegrationService.gs'));
const { BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));

// Load All 10 Portals
const { MasterControlService } = require(path.join(portalsDir, '00_master_control', 'MasterControlService.gs'));
const { GateEntrySchema } = require(path.join(portalsDir, '01_gate_entry', 'GateEntrySchema.gs'));
const { GateEntryService } = require(path.join(portalsDir, '01_gate_entry', 'GateEntryService.gs'));
const { HRSchema } = require(path.join(portalsDir, '02_hr', 'HRSchema.gs'));
const { HRService } = require(path.join(portalsDir, '02_hr', 'HRService.gs'));
const { PayrollSchema } = require(path.join(portalsDir, '03_payroll', 'PayrollSchema.gs'));
const { PayrollService } = require(path.join(portalsDir, '03_payroll', 'PayrollService.gs'));
const { StoreSchema } = require(path.join(portalsDir, '04_store', 'StoreSchema.gs'));
const { StoreService } = require(path.join(portalsDir, '04_store', 'StoreService.gs'));
const { PurchaseSchema } = require(path.join(portalsDir, '05_purchase', 'PurchaseSchema.gs'));
const { PurchaseService } = require(path.join(portalsDir, '05_purchase', 'PurchaseService.gs'));
const { OperationsSchema } = require(path.join(portalsDir, '06_operations', 'OperationsSchema.gs'));
const { OperationsService } = require(path.join(portalsDir, '06_operations', 'OperationsService.gs'));
const { SafetySchema } = require(path.join(portalsDir, '07_safety', 'SafetySchema.gs'));
const { SafetyService } = require(path.join(portalsDir, '07_safety', 'SafetyService.gs'));
const { MisSchema } = require(path.join(portalsDir, '08_reports_mis', 'MisSchema.gs'));
const { MisService } = require(path.join(portalsDir, '08_reports_mis', 'MisService.gs'));
const { DocHubSchema } = require(path.join(portalsDir, '09_document_hub', 'DocHubSchema.gs'));
const { DocHubService } = require(path.join(portalsDir, '09_document_hub', 'DocHubService.gs'));

function makeWb(headersObj, ownerEmail) {
  const sheets = {};
  for (const [name, cols] of Object.entries(headersObj)) {
    sheets[name] = createMockSheet(name, cols, []);
  }
  const wb = createMockWorkbook(sheets);
  wb.getOwner = () => ({ getEmail: () => ownerEmail });
  return wb;
}

const ownerEmail = 'owner@balsons.example';
const ownerCtx = { activeEmail: ownerEmail };

const wbs = {
  mc: makeWb(MasterControlFoundation.MASTER_CONTROL_HEADERS, ownerEmail),
  ge: makeWb(GateEntrySchema.GATE_ENTRY_HEADERS, ownerEmail),
  hr: makeWb(HRSchema.HR_HEADERS, ownerEmail),
  pay: makeWb(PayrollSchema.PAYROLL_HEADERS, ownerEmail),
  store: makeWb(StoreSchema.STORE_HEADERS, ownerEmail),
  pur: makeWb(PurchaseSchema.PURCHASE_HEADERS, ownerEmail),
  ops: makeWb(OperationsSchema.OPERATIONS_HEADERS, ownerEmail),
  saf: makeWb(SafetySchema.SAFETY_HEADERS, ownerEmail),
  mis: makeWb(MisSchema.MIS_HEADERS, ownerEmail),
  dh: makeWb(DocHubSchema.DOCHUB_HEADERS, ownerEmail)
};
Object.assign(workbooksMap, {
  'p5-mc': wbs.mc, 'p5-ge': wbs.ge, 'p5-hr': wbs.hr, 'p5-pay': wbs.pay, 'p5-store': wbs.store,
  'p5-pur': wbs.pur, 'p5-ops': wbs.ops, 'p5-saf': wbs.saf, 'p5-mis': wbs.mis, 'p5-dh': wbs.dh
});

// Seed baseline & role fixtures across 00_MASTER_CONTROL
MasterControlService.seedBaselineData(wbs.mc);
BootstrapService.bootstrapInitialSuperAdmin({
  ctx: ownerCtx, ownerEmail, displayName: 'BALSONS Super Admin',
  accessConfigRows: DatabaseService.readSheetAsObjects(wbs.mc.getSheetByName('ACCESS_CONFIG')).rows,
  usersSheet: wbs.mc.getSheetByName('USERS'), groupMembersSheet: wbs.mc.getSheetByName('GROUP_MEMBERS'),
  accessConfigSheet: wbs.mc.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: wbs.mc.getSheetByName('ACCESS_AUDIT_LOG')
});
for (const seeder of [
  GateEntrySchema.seedGateControlMetadata, HRSchema.seedHrControlMetadata, PayrollSchema.seedPayrollControlMetadata,
  StoreSchema.seedStoreControlMetadata, PurchaseSchema.seedPurchaseControlMetadata, OperationsSchema.seedOperationsControlMetadata,
  SafetySchema.seedSafetyControlMetadata, MisSchema.seedMisControlMetadata, DocHubSchema.seedDocHubControlMetadata
]) {
  seeder(wbs.mc, 'BHLS-USR-00001');
}

// Seed INT-002 / INT-006 / INT-012 health rows & OMD-008/OMD-010 configs
const nowIsoSeed = new Date().toISOString();
for (const cfg of [
  { CONFIG_KEY: 'PURCHASE_THREE_QUOTE_THRESHOLD', CONFIG_VALUE: '50000', CONFIG_CATEGORY: 'PURCHASE', DESCRIPTION: '3-quote', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01' },
  { CONFIG_KEY: 'PURCHASE_TIER2_THRESHOLD', CONFIG_VALUE: '100000', CONFIG_CATEGORY: 'PURCHASE', DESCRIPTION: 'Tier-2', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01' },
  { CONFIG_KEY: 'GATE_CACHE_MAX_STALE_MINUTES', CONFIG_VALUE: '60', CONFIG_CATEGORY: 'GATE', DESCRIPTION: 'Cache TTL', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01' }
]) {
  DatabaseService.appendRowVerified(wbs.mc.getSheetByName('SYSTEM_CONFIG'), Object.assign(cfg, {
    RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIsoSeed, CREATED_BY: 'SYSTEM', UPDATED_AT: nowIsoSeed, UPDATED_BY: 'SYSTEM', SOURCE_PORTAL: 'PORTAL_00', SCHEMA_VERSION: '1.0.0'
  }), 'CONFIG_KEY');
}
for (const intId of ['INT-002', 'INT-006', 'INT-012']) {
  DatabaseService.appendRowVerified(wbs.mc.getSheetByName('INTEGRATION_REGISTER'), {
    INTERFACE_ID: intId, SOURCE_PORTAL: 'PORTAL_00', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '[]',
    SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY',
    RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIsoSeed, CREATED_BY: 'SYSTEM', UPDATED_AT: nowIsoSeed, UPDATED_BY: 'SYSTEM', SOURCE_PORTAL: 'PORTAL_00', SCHEMA_VERSION: '1.0.0'
  }, 'INTERFACE_ID');
}
MasterControlService.addLookupValue(wbs.mc, ownerCtx, { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'HYDRAULIC_JACK', LABEL: 'Hydraulic Jacking', SORT_ORDER: 1, ACTIVE: true });
MasterControlService.addLookupValue(wbs.mc, ownerCtx, { DOMAIN: 'CAPACITY_UNIT', CODE: 'TON', LABEL: 'Tonnes', SORT_ORDER: 1, ACTIVE: true });

// Register dedicated domain actors (never violate Store != Purchase or Payroll isolation)
function addActor(email, name, grpId, roleId, portalId, canAdmin) {
  const u = MasterControlService.registerUser(wbs.mc, ownerCtx, { GOOGLE_EMAIL: email, DISPLAY_NAME: name, USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: portalId });
  MasterControlService.assignGroupMember(wbs.mc, ownerCtx, { USER_ID: u.USER_ID, GROUP_ID: grpId, EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(wbs.mc, ownerCtx, {
    GROUP_ID: grpId, ROLE_ID: roleId, PORTAL_ID: portalId, MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: !!canAdmin
  });
  return { ctx: { activeEmail: email }, user: u };
}

const hrMgr = addActor('hrmgr@balsons.example', 'HR Mgr', 'BHLS-GRP-004', 'BHLS-ROL-006', 'PORTAL_02', true);
const gateOp = addActor('gateop@balsons.example', 'Gate Op', 'BHLS-GRP-003', 'BHLS-ROL-005', 'PORTAL_01', false);
const gateSup = addActor('gatesup@balsons.example', 'Gate Sup', 'BHLS-GRP-003', 'BHLS-ROL-004', 'PORTAL_01', true);
const payOff = addActor('payoff@balsons.example', 'Pay Officer', 'BHLS-GRP-005', 'BHLS-ROL-007', 'PORTAL_03', true);
const payApp = addActor('payapp@balsons.example', 'Pay Approver', 'BHLS-GRP-005', 'BHLS-ROL-008', 'PORTAL_03', false);
const stMgr = addActor('stmgr@balsons.example', 'Store Mgr', 'BHLS-GRP-006', 'BHLS-ROL-009', 'PORTAL_04', true);
const purMgr = addActor('purmgr@balsons.example', 'Purchase Mgr', 'BHLS-GRP-007', 'BHLS-ROL-011', 'PORTAL_05', true);
const purApp = addActor('purapp@balsons.example', 'Purchase Approver', 'BHLS-GRP-007', 'BHLS-ROL-011', 'PORTAL_05', false);
const mgmtExec = addActor('mgmt@balsons.example', 'Mgmt Exec', 'BHLS-GRP-002', 'BHLS-ROL-002', 'PORTAL_05', false);
const opsSup = addActor('opssup@balsons.example', 'Ops Sup', 'BHLS-GRP-008', 'BHLS-ROL-013', 'PORTAL_06', false);
const opsMgr = addActor('opsmgr@balsons.example', 'Ops Mgr', 'BHLS-GRP-008', 'BHLS-ROL-012', 'PORTAL_06', true);
const safOff = addActor('safoff@balsons.example', 'Safety Off', 'BHLS-GRP-009', 'BHLS-ROL-015', 'PORTAL_07', false);
const safMgr = addActor('safmgr@balsons.example', 'Safety Mgr', 'BHLS-GRP-009', 'BHLS-ROL-014', 'PORTAL_07', true);
const misUsr = addActor('mis@balsons.example', 'MIS User', 'BHLS-GRP-010', 'BHLS-ROL-016', 'PORTAL_08', true);
const docAdm = addActor('docadm@balsons.example', 'Doc Admin', 'BHLS-GRP-011', 'BHLS-ROL-017', 'PORTAL_09', true);

const results = [];
function runTest(id, category, fn) {
  try { fn(); results.push({ id, category, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, category, status: 'FAIL', error: err.message }); }
}

// ---------- SHARED SEED ENTITIES ACROSS PORTALS ----------
let empActive, empSeparated, ctrValid, ctrNoSafety, area1, item1;

runTest('P5-INT-01', 'INT-001/002/006 HR+Safety->Gate', () => {
  const dept = HRService.createDepartment(wbs.mc, wbs.hr, hrMgr.ctx, { DEPARTMENT_CODE: 'RIG', DEPARTMENT_NAME: 'Heavy Rigging', ACTIVE: true });
  const dsg = HRService.createDesignation(wbs.mc, wbs.hr, hrMgr.ctx, { DESIGNATION_CODE: 'ENG', DESIGNATION_NAME: 'Site Engineer', JOB_GRADE: 'M1', ACTIVE: true });
  empActive = HRService.onboardEmployee(wbs.mc, wbs.hr, hrMgr.ctx, {
    EMPLOYEE_NAME: 'Ramesh Nair', EMPLOYMENT_TYPE: 'PERMANENT', EMPLOYMENT_STATUS: 'ACTIVE', DEPARTMENT_ID: dept.DEPARTMENT_ID,
    DESIGNATION_ID: dsg.DESIGNATION_ID, DATE_OF_JOINING: '2026-01-10', WORK_LOCATION: 'JTRWF Khordha'
  });
  empSeparated = HRService.onboardEmployee(wbs.mc, wbs.hr, hrMgr.ctx, {
    EMPLOYEE_NAME: 'Ex Worker', EMPLOYMENT_TYPE: 'FIXED_TERM', EMPLOYMENT_STATUS: 'ACTIVE', DEPARTMENT_ID: dept.DEPARTMENT_ID,
    DESIGNATION_ID: dsg.DESIGNATION_ID, DATE_OF_JOINING: '2026-01-10', WORK_LOCATION: 'JTRWF Khordha'
  });
  HRService.separateEmployee(wbs.mc, wbs.hr, hrMgr.ctx, {
    EMPLOYEE_ID: empSeparated.EMPLOYEE_ID, EMPLOYMENT_STATUS: 'TERMINATED', SEPARATION_DATE: '2026-10-01', REMARKS: 'Contract ended'
  });

  // Live HR employee check at Gate (INT-002 via hrWb)
  const geEmpOk = GateEntryService.recordPersonEntry(wbs.mc, wbs.ge, gateOp.ctx, {
    PERSON_TYPE: 'EMPLOYEE', PERSON_ID: empActive.EMPLOYEE_ID, PERSON_NAME: empActive.EMPLOYEE_NAME,
    PURPOSE: 'Shift Start', ENTRY_TIME: '2026-12-15T08:00:00Z', IDEMPOTENCY_KEY: 'p5-ge-emp1'
  }, { hrWb: wbs.hr });
  assert.strictEqual(geEmpOk.ENTRY_STATUS, 'INSIDE');

  assert.throws(() => GateEntryService.recordPersonEntry(wbs.mc, wbs.ge, gateOp.ctx, {
    PERSON_TYPE: 'EMPLOYEE', PERSON_ID: empSeparated.EMPLOYEE_ID, PERSON_NAME: empSeparated.EMPLOYEE_NAME,
    PURPOSE: 'Try enter', ENTRY_TIME: '2026-12-15T08:05:00Z', IDEMPOTENCY_KEY: 'p5-ge-emp2'
  }, { hrWb: wbs.hr }), e => e.code === 'ERR_SYNC_SOURCE_UNVERIFIED');

  // Contractor INT-002 + INT-006 fail-closed sync
  ctrValid = HRService.registerContractor(wbs.mc, wbs.hr, hrMgr.ctx, {
    CONTRACTOR_NAME: 'Kalinga Riggers LLP', CONTACT_PERSON: 'B. Das', CONTRACT_REF: 'CNT-01',
    VALID_FROM: '2026-01-01', VALID_TO: '2027-01-01', COMPLIANCE_STATUS: 'ELIGIBLE'
  });
  ctrNoSafety = HRService.registerContractor(wbs.mc, wbs.hr, hrMgr.ctx, {
    CONTRACTOR_NAME: 'Uninducted Co', CONTACT_PERSON: 'X.Y', CONTRACT_REF: 'CNT-02',
    VALID_FROM: '2026-01-01', VALID_TO: '2027-01-01', COMPLIANCE_STATUS: 'ELIGIBLE'
  });
  const ctwSafe = HRService.registerContractorWorker(wbs.mc, wbs.hr, hrMgr.ctx, {
    CONTRACTOR_ID: ctrValid.CONTRACTOR_ID, WORKER_NAME: 'Bikash Sen', SKILL_TRADE: 'RIGGER',
    ID_PROOF_TYPE: 'AADHAAR_MASKED', ID_LAST4: '4321', ELIGIBLE_FROM: '2026-01-01', ELIGIBLE_TO: '2027-01-01', WORKER_STATUS: 'ACTIVE'
  });
  area1 = SafetyService.createArea(wbs.mc, wbs.saf, safMgr.ctx, {
    AREA_CODE: 'JTRWF-B2', AREA_NAME: 'Boiler Lift Bay 2', HAZARD_LEVEL: 'HIGH', PERMIT_MANDATORY: true, ACTIVE: true
  });
  SafetyService.recordSafetyTraining(wbs.mc, wbs.saf, safMgr.ctx, {
    PERSON_TYPE: 'CONTRACTOR_WORKER', PERSON_ID: ctwSafe.CONTRACTOR_WORKER_ID, TRAINING_MODULE: 'SAFETY_INDUCTION',
    TRAINING_DATE: '2026-12-01', EXPIRY_DATE: '2027-12-01', CLEARANCE_RESULT: 'ELIGIBLE',
    TRAINER_NAME: 'Chief HSE', EVIDENCE_DRIVE_ID: '1SafetyTrainCert'
  });

  const syncRes = GateEntryService.syncContractorsFromSources(wbs.mc, wbs.ge, gateSup.ctx, wbs.hr, wbs.saf, '2026-12-15');
  assert.strictEqual(syncRes.syncedCount, 2);
  const c1 = syncRes.records.find(r => r.CONTRACTOR_ID === ctrValid.CONTRACTOR_ID);
  const c2 = syncRes.records.find(r => r.CONTRACTOR_ID === ctrNoSafety.CONTRACTOR_ID);
  assert.strictEqual(c1.ELIGIBILITY_STATUS, 'ELIGIBLE');
  assert.strictEqual(c2.ELIGIBILITY_STATUS, 'SUSPENDED'); // Fail-closed without safety induction!

  const entryNowIso = new Date().toISOString();
  assert.throws(() => GateEntryService.recordPersonEntry(wbs.mc, wbs.ge, gateOp.ctx, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: 'BHLS-CTW-99999', PERSON_NAME: 'No Safety',
    COMPANY_ID: ctrNoSafety.CONTRACTOR_ID, PURPOSE: 'Work', ENTRY_TIME: entryNowIso, IDEMPOTENCY_KEY: 'p5-ge-ctr-block'
  }), e => e.code === 'ERR_SYNC_SOURCE_UNVERIFIED');

  const geCtrOk = GateEntryService.recordPersonEntry(wbs.mc, wbs.ge, gateOp.ctx, {
    PERSON_TYPE: 'CONTRACTOR', PERSON_ID: ctwSafe.CONTRACTOR_WORKER_ID, PERSON_NAME: ctwSafe.WORKER_NAME,
    COMPANY_ID: ctrValid.CONTRACTOR_ID, PURPOSE: 'Rigging', ENTRY_TIME: entryNowIso, IDEMPOTENCY_KEY: 'p5-ge-ctr-ok'
  });
  assert.strictEqual(geCtrOk.ENTRY_STATUS, 'INSIDE');
});

runTest('P5-INT-02', 'INT-003 HR->Payroll & Aggregate MIS Isolation', () => {
  for (const [k, v] of [['PF_RATE', '0.12'], ['ESIC_RATE', '0.0075'], ['PT_AMOUNT', '200'], ['TDS_RATE', '0.10'], ['OVERTIME_MULTIPLIER', '2'], ['MONTHLY_WORKING_HOURS_PER_DAY', '8'], ['ROUNDING_RULE', 'NEAREST_RUPEE']]) {
    PayrollService.setPayrollConfig(wbs.mc, wbs.pay, payOff.ctx, { PAY_CONFIG_KEY: k, PAY_CONFIG_VALUE: v, EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'P5_QA_LEGAL' });
  }
  const pp = PayrollService.createPayPeriod(wbs.mc, wbs.pay, payOff.ctx, { PERIOD_CODE: '2026-12-M', PAYROLL_MODE: 'MONTHLY_SALARY', START_DATE: '2026-12-01', END_DATE: '2026-12-31', CALENDAR_DAYS: 31 });

  // Terminated employee blocked via INT-003 hrWb check
  assert.throws(() => PayrollService.recordAttendanceInput(wbs.mc, wbs.pay, payOff.ctx, {
    PAY_PERIOD_ID: pp.PAY_PERIOD_ID, EMPLOYEE_ID: empSeparated.EMPLOYEE_ID,
    WORKING_DAYS: 26, PRESENT_DAYS: 10, PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 0, SOURCE_REF: 'P5', VERIFIED_STATUS: 'VERIFIED'
  }, { hrWb: wbs.hr }), e => e.code === 'ERR_SYNC_SOURCE_UNVERIFIED');

  PayrollService.upsertSalaryStructure(wbs.mc, wbs.pay, payOff.ctx, {
    EMPLOYEE_ID: empActive.EMPLOYEE_ID, PAY_TYPE: 'MONTHLY', BASIC_OR_DAILY_RATE: 30000,
    DEDUCTION_RULES_JSON: { PF: true, PT: true }, BANK_ACCOUNT_MASKED: '******8899', EFFECTIVE_FROM: '2026-12-01'
  }, { hrWb: wbs.hr });
  PayrollService.recordAttendanceInput(wbs.mc, wbs.pay, payOff.ctx, {
    PAY_PERIOD_ID: pp.PAY_PERIOD_ID, EMPLOYEE_ID: empActive.EMPLOYEE_ID,
    WORKING_DAYS: 26, PRESENT_DAYS: 26, PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 4, SOURCE_REF: 'GATE_SHIFT', VERIFIED_STATUS: 'VERIFIED'
  }, { hrWb: wbs.hr });
  const payRow = PayrollService.calculatePayrollForPeriod(wbs.mc, wbs.pay, payOff.ctx, {
    PAY_PERIOD_ID: pp.PAY_PERIOD_ID, EMPLOYEE_ID: empActive.EMPLOYEE_ID
  }, { hrWb: wbs.hr });
  assert(payRow.NET_PAY > 0);
});

runTest('P5-INT-03', 'INT-004/007/008/009 Store<->Purchase<->Gate Chain', () => {
  const cat = StoreService.createCategory(wbs.mc, wbs.store, stMgr.ctx, { CATEGORY_CODE: 'SLING', CATEGORY_NAME: 'Wire Rope Slings', ASSET_CLASS: 'CONSUMABLE', ACTIVE: true });
  const loc = StoreService.createLocation(wbs.mc, wbs.store, stMgr.ctx, { LOCATION_CODE: 'YARD-A', LOCATION_NAME: 'Central Store', SITE_AREA: 'JTRWF', ACTIVE: true });
  item1 = StoreService.createItem(wbs.mc, wbs.store, stMgr.ctx, {
    ITEM_CODE: 'SHK-25T', ITEM_NAME: 'Bow Shackle 25T', CATEGORY_ID: cat.CATEGORY_ID, UNIT_OF_MEASURE: 'NOS', ACTIVE_STATUS: true, REORDER_LEVEL: 5, DEFAULT_LOCATION_ID: loc.LOCATION_ID
  });

  // INT-007: Purchase validates inactive/unknown ITEM_ID when storeWb attached
  assert.throws(() => PurchaseService.createPurchaseRequest(wbs.mc, wbs.pur, purMgr.ctx, {
    REQUEST_DATE: '2026-12-15', DEPARTMENT_ID: 'BHLS-DEP-001', PURPOSE: 'Bad item', PRIORITY: 'NORMAL', IDEMPOTENCY_KEY: 'p5-pr-bad',
    ITEMS: [{ ITEM_ID: 'BHLS-ITM-99999', DESCRIPTION: 'Ghost', QUANTITY: 5, UNIT_OF_MEASURE: 'NOS' }]
  }, { storeWb: wbs.store }), e => e.code === 'ERR_VAL_FK_INVALID');

  const vnd = PurchaseService.createVendor(wbs.mc, wbs.pur, purMgr.ctx, {
    VENDOR_NAME: 'Odisha Rigging Supply', CONTACT_PERSON: 'S. Rout', CONTACT_PHONE: '9988776655',
    ADDRESS: 'Khordha', VENDOR_CATEGORY: 'SLINGS', VENDOR_STATUS: 'ACTIVE'
  });
  const prRes = PurchaseService.createPurchaseRequest(wbs.mc, wbs.pur, purMgr.ctx, {
    REQUEST_DATE: '2026-12-15', DEPARTMENT_ID: 'BHLS-DEP-001', PURPOSE: 'Restock 25T shackles', PRIORITY: 'HIGH', IDEMPOTENCY_KEY: 'p5-pr-1',
    ITEMS: [{ ITEM_ID: item1.ITEM_ID, DESCRIPTION: 'Bow Shackle 25T', QUANTITY: 10, UNIT_OF_MEASURE: 'NOS', ESTIMATED_UNIT_COST: 2500 }]
  }, { storeWb: wbs.store });
  PurchaseService.submitPurchaseRequest(wbs.mc, wbs.pur, purMgr.ctx, prRes.pr.PR_ID);
  PurchaseService.decidePurchaseRequest(wbs.mc, wbs.pur, purApp.ctx, { PR_ID: prRes.pr.PR_ID, DECISION: 'APPROVED', REASON: 'Approved PR' });

  const poRes = PurchaseService.createPurchaseOrder(wbs.mc, wbs.pur, purMgr.ctx, {
    PR_ID: prRes.pr.PR_ID, VENDOR_ID: vnd.VENDOR_ID, PO_DATE: '2026-12-15', EXPECTED_DELIVERY_DATE: '2026-12-20',
    IDEMPOTENCY_KEY: 'p5-po-1', ITEMS: [{ ITEM_ID: item1.ITEM_ID, DESCRIPTION: 'Bow Shackle 25T', QUANTITY: 10, UNIT_RATE: 2400, TAX_RATE: 18, UNIT_OF_MEASURE: 'NOS' }]
  });
  const appPo = PurchaseService.decidePurchaseOrder(wbs.mc, wbs.pur, purApp.ctx, {
    PO_ID: poRes.po.PO_ID, DECISION: 'APPROVED', ISSUE_IMMEDIATELY: true, REASON: 'Approved PO'
  });

  // Gate Material Inward validates PO against purWb (INT-008/009)
  const geIn = GateEntryService.recordMaterialInward(wbs.mc, wbs.ge, gateOp.ctx, {
    PO_ID: appPo.PO_ID, CHALLAN_NO: 'CH-2026-01', SUPPLIER_NAME: 'Odisha Rigging Supply',
    MATERIAL_SUMMARY: '10x Bow Shackle 25T', INWARD_TIME: '2026-12-15T10:00:00Z', IDEMPOTENCY_KEY: 'p5-min-1'
  }, { purWb: wbs.pur });

  // Store GRN Receipt validates PO against purWb & Inward against gateWb (INT-008/009)
  const rcpt = StoreService.recordStockReceipt(wbs.mc, wbs.store, stMgr.ctx, {
    ITEM_ID: item1.ITEM_ID, LOCATION_ID: loc.LOCATION_ID, QUANTITY: 10, UNIT_OF_MEASURE: 'NOS',
    PO_ID: appPo.PO_ID, GATE_INWARD_ID: geIn.INWARD_ID, CHALLAN_NO: 'CH-2026-01',
    RECEIPT_DATE: '2026-12-15T10:30:00Z', IDEMPOTENCY_KEY: 'p5-str-1'
  }, { purWb: wbs.pur, gateWb: wbs.ge });
  assert.strictEqual(rcpt.QUANTITY, 10);

  // Store Stock Issue validates active employee against hrWb (INT-004)
  const iss = StoreService.recordStockIssue(wbs.mc, wbs.store, stMgr.ctx, {
    ITEM_ID: item1.ITEM_ID, QUANTITY: 2, UNIT_OF_MEASURE: 'NOS', ISSUE_TO: empActive.EMPLOYEE_ID,
    ISSUE_DATE: '2026-12-15T11:00:00Z', LOCATION_ID: loc.LOCATION_ID, IDEMPOTENCY_KEY: 'p5-sti-1'
  }, { hrWb: wbs.hr });
  assert.strictEqual(iss.QUANTITY, 2);
});

runTest('P5-INT-04', 'INT-010/011 Operations<->Safety Permit Lock', () => {
  assert.throws(() => OperationsService.createWorkOrder(wbs.mc, wbs.ops, opsSup.ctx, {
    WORK_DESCRIPTION: 'Wrong Area', AREA_ID: 'BHLS-ARE-9999', RESPONSIBLE_PERSON_ID: empActive.EMPLOYEE_ID,
    PROJECT_NAME: 'JTRWF', PERMIT_REQUIRED: true, IDEMPOTENCY_KEY: 'p5-wo-bad'
  }, { hrWb: wbs.hr, safetyWb: wbs.saf }), e => e.code === 'ERR_VAL_FK_INVALID');

  const wo = OperationsService.createWorkOrder(wbs.mc, wbs.ops, opsSup.ctx, {
    WORK_DESCRIPTION: 'Vessel Alignment Lift', AREA_ID: area1.AREA_ID, RESPONSIBLE_PERSON_ID: empActive.EMPLOYEE_ID,
    PROJECT_NAME: 'JTRWF', PERMIT_REQUIRED: true, IDEMPOTENCY_KEY: 'p5-wo-1'
  }, { hrWb: wbs.hr, safetyWb: wbs.saf });

  const ptw = SafetyService.createPermitDraft(wbs.mc, wbs.saf, safOff.ctx, {
    PERMIT_TYPE: 'HEAVY_LIFT', AREA_ID: area1.AREA_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID,
    VALID_FROM: '2026-12-15T00:00:00Z', VALID_TO: '2026-12-16T23:59:59Z',
    HAZARDS_CHECKED_JSON: { groundBearingOk: true }, SUBMIT_NOW: true, IDEMPOTENCY_KEY: 'p5-ptw-1'
  }, { opsWb: wbs.ops });

  // Blocked while permit is SUBMITTED
  assert.throws(() => OperationsService.decideWorkOrder(wbs.mc, wbs.ops, opsMgr.ctx, {
    WORK_ORDER_ID: wo.WORK_ORDER_ID, TARGET_STATUS: 'ACTIVE', DECISION: 'APPROVED', SAFETY_PERMIT_ID: ptw.PERMIT_ID, REASON: 'Start'
  }, { safetyWb: wbs.saf }), e => e.code === 'ERR_SYNC_SOURCE_UNVERIFIED');

  // Approved permit unblocks WO activation
  SafetyService.decidePermit(wbs.mc, wbs.saf, safMgr.ctx, { PERMIT_ID: ptw.PERMIT_ID, TARGET_STATUS: 'APPROVED_ACTIVE', REASON: 'Site inspected' });
  const activeWo = OperationsService.decideWorkOrder(wbs.mc, wbs.ops, opsMgr.ctx, {
    WORK_ORDER_ID: wo.WORK_ORDER_ID, TARGET_STATUS: 'ACTIVE', DECISION: 'APPROVED', SAFETY_PERMIT_ID: ptw.PERMIT_ID, REASON: 'Start'
  }, { safetyWb: wbs.saf });
  assert.strictEqual(activeWo.WORK_STATUS, 'ACTIVE');

  // Now simulate subsequent Safety suspension — sets up INT-011 reconciliation alarm in P5-INT-05!
  SafetyService.decidePermit(wbs.mc, wbs.saf, safMgr.ctx, { PERMIT_ID: ptw.PERMIT_ID, TARGET_STATUS: 'SUSPENDED', REASON: 'High wind stop' });
});

runTest('P5-INT-05', 'INT-012/013 Sync Hub Retry/Dead-Letter, DocHub Link & Reconciliation', () => {
  // 1. Document Hub INT-013 link + superseded check
  const dCat = DocHubService.createDocumentCategory(wbs.mc, wbs.dh, docAdm.ctx, {
    CATEGORY_CODE: 'POL', CATEGORY_NAME: 'Policies and procedures', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB', ACTIVE: true
  });
  const doc = DocHubService.registerDocument(wbs.mc, wbs.dh, docAdm.ctx, {
    DOCUMENT_TITLE: 'Heavy Lift SOP', DOCUMENT_CATEGORY: dCat.DOC_CAT_ID, OWNER_DEPARTMENT: 'BHLS-DEP-001',
    CURRENT_REVISION: 'v1.0', ACCESS_CLASSIFICATION: 'INTERNAL', DRIVE_FILE_ID: '1SopDocDriveValid', SUBMIT_FOR_REVIEW: true
  });
  const hrDocOk = HRService.addEmployeeDocument(wbs.mc, wbs.hr, hrMgr.ctx, {
    EMPLOYEE_ID: empActive.EMPLOYEE_ID, DOC_TYPE: 'JOINING_FORM', DRIVE_FILE_ID: '1HrDocDriveValid', DOC_HUB_REF_ID: doc.DOCUMENT_ID
  }, { docWb: wbs.dh });
  assert.strictEqual(hrDocOk.DOC_HUB_REF_ID, doc.DOCUMENT_ID);

  // 2. Sync Hub idempotent deduplication + 3-retry DEAD_LETTER recovery
  const evt1 = MisService.recordSyncEvent(wbs.mc, wbs.mis, misUsr.ctx, {
    interfaceId: 'INT-008', sourcePortal: 'PORTAL_05', targetPortal: 'PORTAL_04',
    entityType: 'PO', sourceRecordId: 'BHLS-PO-26-00001', eventType: 'PO_APPROVED', idempotencyKey: 'evt-p5-dup'
  }, () => true);
  assert.strictEqual(evt1.SYNC_STATUS, 'ACKNOWLEDGED');
  const evtDup = MisService.recordSyncEvent(wbs.mc, wbs.mis, misUsr.ctx, {
    interfaceId: 'INT-008', sourcePortal: 'PORTAL_05', targetPortal: 'PORTAL_04',
    entityType: 'PO', sourceRecordId: 'BHLS-PO-26-00001', eventType: 'PO_APPROVED', idempotencyKey: 'evt-p5-dup'
  }, () => { throw new Error('Should not re-execute on duplicate!'); });
  assert.strictEqual(evtDup.SYNC_EVENT_ID, evt1.SYNC_EVENT_ID);

  const failEvt = IntegrationService.buildSyncEvent({
    interfaceId: 'INT-012', sourcePortal: 'PORTAL_06', targetPortal: 'PORTAL_08',
    entityType: 'WO', sourceRecordId: 'WO-FAIL', eventType: 'WO_SYNC', idempotencyKey: 'evt-p5-retry'
  });
  const r1 = IntegrationService.consumeSyncEvent(failEvt, [], () => { throw { code: 'ERR_TEMP_NET' }; });
  assert.strictEqual(r1.status, 'FAILED_RETRYABLE');
  const r2 = IntegrationService.retryFailedSyncEvent(r1.event, () => { throw { code: 'ERR_TEMP_NET' }; });
  assert.strictEqual(r2.status, 'FAILED_RETRYABLE');
  const r3 = IntegrationService.retryFailedSyncEvent(r2.event, () => { throw { code: 'ERR_PERM_NET' }; });
  assert.strictEqual(r3.status, 'DEAD_LETTER');
  assert.strictEqual(r3.event.RETRY_COUNT, 3);

  // 3. MIS Refresh across all 7 portals (INT-012 aggregate payroll isolation verified)
  const misSnap = MisService.refreshAllSnapshots(wbs.mc, wbs.mis, misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf
  }, { reportPeriod: '2026-12-15' });
  assert(misSnap.snapshots.payroll && misSnap.snapshots.payroll.TOTAL_NET_PAYABLE > 0);
  assert(!Object.prototype.hasOwnProperty.call(misSnap.snapshots.payroll, 'EMPLOYEE_ID'));

  // 4. Cross-portal Reconciliation detects active WO whose safety permit became SUSPENDED (from P5-INT-04)
  const recon = MisService.runCrossPortalReconciliation(wbs.mc, wbs.mis, misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf, docWb: wbs.dh
  });
  assert(recon.totalMismatches >= 1);
  assert(recon.discrepancies.some(d => d.ISSUE_TYPE === 'PERMIT_SUSPENDED_ON_ACTIVE_WO'));
  assert(recon.newlyLoggedDqCount >= 1);
  // Idempotent re-run does not duplicate open DQ issues
  const recon2 = MisService.runCrossPortalReconciliation(wbs.mc, wbs.mis, misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf, docWb: wbs.dh
  });
  assert.strictEqual(recon2.newlyLoggedDqCount, 0);
});

runTest('P5-INT-06', 'Pure GAS V8 Code.gs Cross-Portal Wiring (01-08)', () => {
  const vm = require('vm');
  const fs = require('fs');
  const { buildBundles } = require(path.join(rootDir, 'scripts', 'build-clasp-bundles.js'));
  buildBundles();
  const emailBox = { email: 'gatesup@balsons.example' };
  const gasProps = {
    ENV_NAME: 'QA', MASTER_CONTROL_ID: 'p5-mc', WB_01_GATE_ENTRY_ID: 'p5-ge', WB_02_HR_ID: 'p5-hr',
    WB_03_PAYROLL_ID: 'p5-pay', WB_04_STORE_ID: 'p5-store', WB_05_PURCHASE_ID: 'p5-pur',
    WB_06_OPERATIONS_ID: 'p5-ops', WB_07_SAFETY_ID: 'p5-saf', WB_08_REPORTS_MIS_ID: 'p5-mis', WB_09_DOCUMENT_HUB_ID: 'p5-dh'
  };
  function bootVm(portalKey, activeWb) {
    const dir = path.join(rootDir, 'dist', portalKey);
    const ctx = {
      Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite, console,
      Session: { getActiveUser: () => ({ getEmail: () => emailBox.email }) },
      LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
      PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => gasProps[k] || null }) },
      Utilities: { getUuid: () => '00000000-0000-4000-8000-000000000999' },
      SpreadsheetApp: { getActiveSpreadsheet: () => activeWb, openById: (id) => workbooksMap[id] || null, flush: () => {}, getUi: () => ({ createMenu: () => ({ addItem: () => this, addSeparator: () => this, addToUi: () => {} }) }) },
      DriveApp: global.DriveApp
    };
    vm.createContext(ctx);
    for (const gf of fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort()) {
      vm.runInContext(fs.readFileSync(path.join(dir, gf), 'utf8'), ctx, { filename: gf });
    }
    return ctx;
  }

  const geVm = bootVm('01_gate_entry', wbs.ge);
  const liveSync = geVm.geApi_syncContractorsLive({});
  assert.strictEqual(liveSync.ok, true);
  assert.strictEqual(liveSync.data.syncedCount, 2);

  emailBox.email = 'mis@balsons.example';
  const misVm = bootVm('08_reports_mis', wbs.mis);
  const reconRpc = misVm.misApi_runCrossPortalReconciliation();
  assert.strictEqual(reconRpc.ok, true);
  assert.strictEqual(reconRpc.data.checksRun.length, 6);
});

let passed = 0;
let failed = 0;
for (const r of results) {
  if (r.status === 'PASS') { passed += 1; console.log(`PASS | ${r.id} (${r.category})`); }
  else { failed += 1; console.error(`FAIL | ${r.id} (${r.category}) -> ${r.error}`); }
}
console.log(`PHASE5_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
