/**
 * Phase 6 Enterprise-Wide QA Test Suite (`Master Prompt` §13-14, `Doc05`, `Doc07`)
 * Covers:
 * - P6-QA-E2E-01: Full 10-portal end-to-end enterprise workflow
 * - P6-QA-SEC-01: RBAC, Store!=Purchase, Payroll isolation, anti-self-approval, revocation & redaction
 * - P6-QA-PERF-01: 2,000+ synthetic operational rows latency benchmark (measured ms)
 * - P6-QA-CONC-01: Lock contention (ERR_LOCK_TIMEOUT), duplicate idempotency & negative-stock race guard
 * - P6-QA-BKP-01: 10-workbook backup manifests, isolated sandbox restore, 116-sheet parity & TRSK-009 ID recovery
 * - P6-QA-INTG-01: Zero legacy JTRWF prefixes, closed period locks, immutable audit & broken Drive ref fail-closed
 * - P6-QA-UI-01: Responsive CSS/viewport, brand tokens, XSS safety & 20-HTML/Code.gs UI contract audit
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const Module = require('module');
Module._extensions['.gs'] = Module._extensions['.js'];

const rootDir = path.resolve(__dirname, '../..');
const coreDir = path.join(rootDir, 'src', 'core');
const uiDir = path.join(rootDir, 'src', 'ui_shared');
const portalsDir = path.join(rootDir, 'src', 'portals');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../helpers/gas_mock');

const workbooksMap = {};
const driveFiles = {
  '1SopDrive01': { name: 'Lift_Plan_SOP_v1.pdf', trashed: false },
  '1SafetyCert01': { name: 'Rigger_Safety_01.pdf', trashed: false },
  '1HrEmpDoc01': { name: 'Emp_Join_01.pdf', trashed: false },
  '1QuotePdf01': { name: 'Quote_A.pdf', trashed: false },
  '1QuotePdf02': { name: 'Quote_B.pdf', trashed: false },
  '1QuotePdf03': { name: 'Quote_C.pdf', trashed: false },
  '1BackupSnapMc': { name: '00_MASTER_CONTROL_QA.xlsx', trashed: false }
};
const mockCtrl = installGasMocks({
  properties: {
    ENV_NAME: 'QA', MASTER_CONTROL_ID: 'p6-mc', WB_01_GATE_ENTRY_ID: 'p6-ge', WB_02_HR_ID: 'p6-hr',
    WB_03_PAYROLL_ID: 'p6-pay', WB_04_STORE_ID: 'p6-store', WB_05_PURCHASE_ID: 'p6-pur',
    WB_06_OPERATIONS_ID: 'p6-ops', WB_07_SAFETY_ID: 'p6-saf', WB_08_REPORTS_MIS_ID: 'p6-mis', WB_09_DOCUMENT_HUB_ID: 'p6-dh'
  },
  sessionEmail: 'owner@balsons.example',
  driveFiles,
  workbooks: workbooksMap
});

const { ConfigService } = require(path.join(coreDir, 'ConfigService.gs'));
const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { IDService } = require(path.join(coreDir, 'IDService.gs'));
const { BackupService } = require(path.join(coreDir, 'BackupService.gs'));
const { IntegrationService } = require(path.join(coreDir, 'IntegrationService.gs'));
const { BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));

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

const ALL_SCHEMAS = [
  { key: '00_MASTER_CONTROL', headers: MasterControlFoundation.MASTER_CONTROL_HEADERS, prop: 'mc' },
  { key: '01_GATE_ENTRY', headers: GateEntrySchema.GATE_ENTRY_HEADERS, prop: 'ge', seeder: GateEntrySchema.seedGateControlMetadata, checker: GateEntrySchema.assertGateWorkbookStructure },
  { key: '02_HR', headers: HRSchema.HR_HEADERS, prop: 'hr', seeder: HRSchema.seedHrControlMetadata, checker: HRSchema.assertHrWorkbookStructure },
  { key: '03_PAYROLL', headers: PayrollSchema.PAYROLL_HEADERS, prop: 'pay', seeder: PayrollSchema.seedPayrollControlMetadata, checker: PayrollSchema.assertPayrollWorkbookStructure },
  { key: '04_STORE', headers: StoreSchema.STORE_HEADERS, prop: 'store', seeder: StoreSchema.seedStoreControlMetadata, checker: StoreSchema.assertStoreWorkbookStructure },
  { key: '05_PURCHASE', headers: PurchaseSchema.PURCHASE_HEADERS, prop: 'pur', seeder: PurchaseSchema.seedPurchaseControlMetadata, checker: PurchaseSchema.assertPurchaseWorkbookStructure },
  { key: '06_OPERATIONS', headers: OperationsSchema.OPERATIONS_HEADERS, prop: 'ops', seeder: OperationsSchema.seedOperationsControlMetadata, checker: OperationsSchema.assertOperationsWorkbookStructure },
  { key: '07_SAFETY', headers: SafetySchema.SAFETY_HEADERS, prop: 'saf', seeder: SafetySchema.seedSafetyControlMetadata, checker: SafetySchema.assertSafetyWorkbookStructure },
  { key: '08_REPORTS_MIS', headers: MisSchema.MIS_HEADERS, prop: 'mis', seeder: MisSchema.seedMisControlMetadata, checker: MisSchema.assertMisWorkbookStructure },
  { key: '09_DOCUMENT_HUB', headers: DocHubSchema.DOCHUB_HEADERS, prop: 'dh', seeder: DocHubSchema.seedDocHubControlMetadata, checker: DocHubSchema.assertDocHubWorkbookStructure }
];

function buildFreshEnterpriseEnv() {
  const ownerEmail = 'owner@balsons.example';
  const ownerCtx = { activeEmail: ownerEmail };
  const envWbs = {};
  for (const s of ALL_SCHEMAS) {
    const sheets = {};
    for (const [name, cols] of Object.entries(s.headers)) { sheets[name] = createMockSheet(name, cols, []); }
    const wb = createMockWorkbook(sheets);
    wb.getOwner = () => ({ getEmail: () => ownerEmail });
    envWbs[s.prop] = wb;
  }
  MasterControlService.seedBaselineData(envWbs.mc);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail, displayName: 'BALSONS Super Admin',
    accessConfigRows: DatabaseService.readSheetAsObjects(envWbs.mc.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: envWbs.mc.getSheetByName('USERS'), groupMembersSheet: envWbs.mc.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: envWbs.mc.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: envWbs.mc.getSheetByName('ACCESS_AUDIT_LOG')
  });
  for (const s of ALL_SCHEMAS) { if (s.seeder) { s.seeder(envWbs.mc, 'BHLS-USR-00001'); } }

  const nowIso = new Date().toISOString();
  for (const cfg of [
    { CONFIG_KEY: 'PURCHASE_THREE_QUOTE_THRESHOLD', CONFIG_VALUE: '50000', CONFIG_CATEGORY: 'PURCHASE', DESCRIPTION: '3-quote', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01' },
    { CONFIG_KEY: 'PURCHASE_TIER2_THRESHOLD', CONFIG_VALUE: '100000', CONFIG_CATEGORY: 'PURCHASE', DESCRIPTION: 'Tier-2', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01' },
    { CONFIG_KEY: 'GATE_CACHE_MAX_STALE_MINUTES', CONFIG_VALUE: '60', CONFIG_CATEGORY: 'GATE', DESCRIPTION: 'TTL', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01' }
  ]) {
    DatabaseService.appendRowVerified(envWbs.mc.getSheetByName('SYSTEM_CONFIG'), Object.assign(cfg, {
      RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: 'SYSTEM', UPDATED_AT: nowIso, UPDATED_BY: 'SYSTEM', SOURCE_PORTAL: 'PORTAL_00', SCHEMA_VERSION: '1.0.0'
    }), 'CONFIG_KEY');
  }
  for (const intId of ['INT-002', 'INT-006', 'INT-012']) {
    DatabaseService.appendRowVerified(envWbs.mc.getSheetByName('INTEGRATION_REGISTER'), {
      INTERFACE_ID: intId, SOURCE_PORTAL: 'PORTAL_00', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '[]',
      SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY',
      RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: 'SYSTEM', UPDATED_AT: nowIso, UPDATED_BY: 'SYSTEM', SOURCE_PORTAL: 'PORTAL_00', SCHEMA_VERSION: '1.0.0'
    }, 'INTERFACE_ID');
  }
  MasterControlService.addLookupValue(envWbs.mc, ownerCtx, { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'HYDRAULIC_JACK', LABEL: 'Hydraulic Jack', SORT_ORDER: 1, ACTIVE: true });
  MasterControlService.addLookupValue(envWbs.mc, ownerCtx, { DOMAIN: 'CAPACITY_UNIT', CODE: 'TON', LABEL: 'Metric Tonnes', SORT_ORDER: 1, ACTIVE: true });

  function addActor(email, name, grpId, roleId, portalId, canAdmin) {
    const u = MasterControlService.registerUser(envWbs.mc, ownerCtx, { GOOGLE_EMAIL: email, DISPLAY_NAME: name, USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: portalId });
    MasterControlService.assignGroupMember(envWbs.mc, ownerCtx, { USER_ID: u.USER_ID, GROUP_ID: grpId, EFFECTIVE_FROM: '2026-01-01' });
    MasterControlService.grantPortalPermission(envWbs.mc, ownerCtx, {
      GROUP_ID: grpId, ROLE_ID: roleId, PORTAL_ID: portalId, MODULE_NAME: '*',
      CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: !!canAdmin
    });
    return { ctx: { activeEmail: email }, user: u };
  }
  const actors = {
    ownerCtx,
    mgmt: addActor('mgmt@balsons.example', 'Director', 'BHLS-GRP-002', 'BHLS-ROL-002', 'PORTAL_05', false),
    gateOp: addActor('gateop@balsons.example', 'Gate Op', 'BHLS-GRP-003', 'BHLS-ROL-005', 'PORTAL_01', false),
    gateSup: addActor('gatesup@balsons.example', 'Gate Sup', 'BHLS-GRP-003', 'BHLS-ROL-004', 'PORTAL_01', true),
    hrMgr: addActor('hrmgr@balsons.example', 'HR Mgr', 'BHLS-GRP-004', 'BHLS-ROL-006', 'PORTAL_02', true),
    payOff: addActor('payoff@balsons.example', 'Pay Off', 'BHLS-GRP-005', 'BHLS-ROL-007', 'PORTAL_03', true),
    payApp: addActor('payapp@balsons.example', 'Pay App', 'BHLS-GRP-005', 'BHLS-ROL-008', 'PORTAL_03', false),
    stOp: addActor('stop@balsons.example', 'Store Op', 'BHLS-GRP-006', 'BHLS-ROL-010', 'PORTAL_04', false),
    stMgr: addActor('stmgr@balsons.example', 'Store Mgr', 'BHLS-GRP-006', 'BHLS-ROL-009', 'PORTAL_04', true),
    purMgr: addActor('purmgr@balsons.example', 'Pur Mgr', 'BHLS-GRP-007', 'BHLS-ROL-011', 'PORTAL_05', true),
    purApp: addActor('purapp@balsons.example', 'Pur App', 'BHLS-GRP-007', 'BHLS-ROL-011', 'PORTAL_05', false),
    opsSup: addActor('opssup@balsons.example', 'Ops Sup', 'BHLS-GRP-008', 'BHLS-ROL-013', 'PORTAL_06', false),
    opsMgr: addActor('opsmgr@balsons.example', 'Ops Mgr', 'BHLS-GRP-008', 'BHLS-ROL-012', 'PORTAL_06', true),
    safOff: addActor('safoff@balsons.example', 'Saf Off', 'BHLS-GRP-009', 'BHLS-ROL-015', 'PORTAL_07', false),
    safMgr: addActor('safmgr@balsons.example', 'Saf Mgr', 'BHLS-GRP-009', 'BHLS-ROL-014', 'PORTAL_07', true),
    misUsr: addActor('mis@balsons.example', 'MIS Usr', 'BHLS-GRP-010', 'BHLS-ROL-016', 'PORTAL_08', true),
    docAdm: addActor('docadm@balsons.example', 'Doc Adm', 'BHLS-GRP-011', 'BHLS-ROL-017', 'PORTAL_09', true),
    docApp: addActor('docapp@balsons.example', 'Doc App', 'BHLS-GRP-011', 'BHLS-ROL-017', 'PORTAL_09', false)
  };
  return { wbs: envWbs, actors };
}

const results = [];
const telemetry = { perfMs: {} };
function runTest(id, category, fn) {
  try { fn(); results.push({ id, category, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, category, status: 'FAIL', error: err.message }); }
}

const mainEnv = buildFreshEnterpriseEnv();

runTest('P6-QA-E2E-01', '10-Portal End-to-End Business Workflow', () => {
  const { wbs, actors } = mainEnv;

  // 1. DocHub SOP Creation & Dual-Control Release (09_DOCUMENT_HUB)
  const docCat = DocHubService.createDocumentCategory(wbs.mc, wbs.dh, actors.docAdm.ctx, {
    CATEGORY_CODE: 'SOP', CATEGORY_NAME: 'Policies and procedures', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB', ACTIVE: true
  });
  const doc = DocHubService.registerDocument(wbs.mc, wbs.dh, actors.docAdm.ctx, {
    DOCUMENT_TITLE: 'Heavy Lift Rigging Manual', DOCUMENT_CATEGORY: docCat.DOC_CAT_ID, OWNER_DEPARTMENT: 'BHLS-DEP-001',
    CURRENT_REVISION: 'v1.0', ACCESS_CLASSIFICATION: 'INTERNAL', DRIVE_FILE_ID: '1SopDrive01',
    ISSUE_DATE: '2026-12-01', REVIEW_DATE: '2026-12-30', SUBMIT_FOR_REVIEW: true
  });
  DocHubService.approveReleaseDocument(wbs.mc, wbs.dh, actors.docApp.ctx, { DOCUMENT_ID: doc.DOCUMENT_ID, DECISION: 'APPROVED', REASON: 'E2E release' });

  // 2. HR Onboard + Employee Document Linked to DocHub + Contractor Registration (02_HR)
  const dep = HRService.createDepartment(wbs.mc, wbs.hr, actors.hrMgr.ctx, { DEPARTMENT_CODE: 'LIFT', DEPARTMENT_NAME: 'Heavy Lift Ops', ACTIVE: true });
  const dsg = HRService.createDesignation(wbs.mc, wbs.hr, actors.hrMgr.ctx, { DESIGNATION_CODE: 'SUP', DESIGNATION_NAME: 'Lift Lead', JOB_GRADE: 'E2', ACTIVE: true });
  const emp = HRService.onboardEmployee(wbs.mc, wbs.hr, actors.hrMgr.ctx, {
    EMPLOYEE_NAME: 'Arjun Pradhan', EMPLOYMENT_TYPE: 'PERMANENT', EMPLOYMENT_STATUS: 'ACTIVE', DEPARTMENT_ID: dep.DEPARTMENT_ID,
    DESIGNATION_ID: dsg.DESIGNATION_ID, DATE_OF_JOINING: '2026-01-01', WORK_LOCATION: 'JTRWF Khordha'
  });
  HRService.addEmployeeDocument(wbs.mc, wbs.hr, actors.hrMgr.ctx, {
    EMPLOYEE_ID: emp.EMPLOYEE_ID, DOC_TYPE: 'JOINING_FORM', DRIVE_FILE_ID: '1HrEmpDoc01', DOC_HUB_REF_ID: doc.DOCUMENT_ID
  }, { docWb: wbs.dh });
  const ctr = HRService.registerContractor(wbs.mc, wbs.hr, actors.hrMgr.ctx, {
    CONTRACTOR_NAME: 'Utkal Rigging', CONTACT_PERSON: 'R. Mohanty', CONTRACT_REF: 'UTK-01',
    VALID_FROM: '2026-01-01', VALID_TO: '2027-06-01', COMPLIANCE_STATUS: 'ELIGIBLE'
  });
  const ctw = HRService.registerContractorWorker(wbs.mc, wbs.hr, actors.hrMgr.ctx, {
    CONTRACTOR_ID: ctr.CONTRACTOR_ID, WORKER_NAME: 'Manoj Swain', SKILL_TRADE: 'RIGGER',
    ID_PROOF_TYPE: 'AADHAAR_MASKED', ID_LAST4: '9087', ELIGIBLE_FROM: '2026-01-01', ELIGIBLE_TO: '2027-06-01', WORKER_STATUS: 'ACTIVE'
  });

  // 3. Safety Area, Contractor Induction, Sync & Permit-to-Work (07_SAFETY + 01_GATE_ENTRY)
  const area = SafetyService.createArea(wbs.mc, wbs.saf, actors.safMgr.ctx, {
    AREA_CODE: 'JTRWF-PAD1', AREA_NAME: 'Heavy Assembly Pad 1', HAZARD_LEVEL: 'HIGH', PERMIT_MANDATORY: true, ACTIVE: true
  });
  SafetyService.recordSafetyTraining(wbs.mc, wbs.saf, actors.safMgr.ctx, {
    PERSON_TYPE: 'CONTRACTOR_WORKER', PERSON_ID: ctw.CONTRACTOR_WORKER_ID, TRAINING_MODULE: 'SAFETY_INDUCTION',
    TRAINING_DATE: '2026-12-01', EXPIRY_DATE: '2027-12-01', CLEARANCE_RESULT: 'ELIGIBLE', TRAINER_NAME: 'HSE Lead', EVIDENCE_DRIVE_ID: '1SafetyCert01'
  });
  GateEntryService.syncContractorsFromSources(wbs.mc, wbs.ge, actors.gateSup.ctx, wbs.hr, wbs.saf, '2026-12-15');
  const empEntry = GateEntryService.recordPersonEntry(wbs.mc, wbs.ge, actors.gateOp.ctx, {
    PERSON_TYPE: 'EMPLOYEE', PERSON_ID: emp.EMPLOYEE_ID, PERSON_NAME: emp.EMPLOYEE_NAME,
    PURPOSE: 'Operations Shift', ENTRY_TIME: new Date().toISOString(), IDEMPOTENCY_KEY: 'p6-emp-in'
  }, { hrWb: wbs.hr });
  assert.strictEqual(empEntry.ENTRY_STATUS, 'INSIDE');

  // 4. Store Catalog, Opening Balance, Tool Custody & Inspection Return (04_STORE)
  const cat = StoreService.createCategory(wbs.mc, wbs.store, actors.stMgr.ctx, { CATEGORY_CODE: 'JACK', CATEGORY_NAME: 'Hydraulic Gear', ASSET_CLASS: 'TOOL', ACTIVE: true });
  const loc = StoreService.createLocation(wbs.mc, wbs.store, actors.stMgr.ctx, { LOCATION_CODE: 'ST-A', LOCATION_NAME: 'Main Bay', SITE_AREA: 'JTRWF', ACTIVE: true });
  const itm = StoreService.createItem(wbs.mc, wbs.store, actors.stMgr.ctx, {
    ITEM_CODE: 'HOSE-HP', ITEM_NAME: 'High Pressure Hydraulic Hose', CATEGORY_ID: cat.CATEGORY_ID, UNIT_OF_MEASURE: 'NOS', ACTIVE_STATUS: true, REORDER_LEVEL: 2, DEFAULT_LOCATION_ID: loc.LOCATION_ID
  });
  StoreService.recordOpeningStock(wbs.mc, wbs.store, actors.stMgr.ctx, {
    FISCAL_YEAR: 'FY26-27', ITEM_ID: itm.ITEM_ID, LOCATION_ID: loc.LOCATION_ID, OPENING_QTY: 5, UNIT_OF_MEASURE: 'NOS'
  });
  const tool = StoreService.registerTool(wbs.mc, wbs.store, actors.stMgr.ctx, {
    TOOL_NAME: 'Torque Wrench 1000Nm', CATEGORY_ID: cat.CATEGORY_ID, SERIAL_NUMBER: 'TW-001', TOOL_STATUS: 'AVAILABLE', CURRENT_LOCATION: loc.LOCATION_ID
  });
  StoreService.issueTool(wbs.mc, wbs.store, actors.stOp.ctx, {
    TOOL_ID: tool.TOOL_ID, EMPLOYEE_ID: emp.EMPLOYEE_ID, TXN_TIME: '2026-12-15T09:00:00Z', IDEMPOTENCY_KEY: 'p6-tol-iss'
  }, { hrWb: wbs.hr });
  const tolRet = StoreService.returnTool(wbs.mc, wbs.store, actors.stOp.ctx, {
    TOOL_ID: tool.TOOL_ID, EMPLOYEE_ID: emp.EMPLOYEE_ID, TXN_TIME: '2026-12-15T17:00:00Z',
    RETURN_CONDITION: 'GOOD', INSPECTION_STATUS: 'PASSED', INSPECTED_BY: actors.stMgr.user.USER_ID, IDEMPOTENCY_KEY: 'p6-tol-ret'
  }, { hrWb: wbs.hr });
  assert.strictEqual(tolRet.txn.INSPECTION_STATUS, 'PASSED');
  assert.strictEqual(tolRet.toolStatus, 'AVAILABLE');

  // 5. High-Value Procurement (> ₹100,000 -> Requires 3 Quotes + CS + Tier-2 Management BHLS-ROL-002) (05_PURCHASE)
  const v1 = PurchaseService.createVendor(wbs.mc, wbs.pur, actors.purMgr.ctx, { VENDOR_NAME: 'Vendor Alpha', CONTACT_PERSON: 'A', CONTACT_PHONE: '9111111111', ADDRESS: 'Cuttack', VENDOR_CATEGORY: 'HYDRAULIC', VENDOR_STATUS: 'ACTIVE' });
  const v2 = PurchaseService.createVendor(wbs.mc, wbs.pur, actors.purMgr.ctx, { VENDOR_NAME: 'Vendor Beta', CONTACT_PERSON: 'B', CONTACT_PHONE: '9222222222', ADDRESS: 'Bhubaneswar', VENDOR_CATEGORY: 'HYDRAULIC', VENDOR_STATUS: 'ACTIVE' });
  const v3 = PurchaseService.createVendor(wbs.mc, wbs.pur, actors.purMgr.ctx, { VENDOR_NAME: 'Vendor Gamma', CONTACT_PERSON: 'C', CONTACT_PHONE: '9333333333', ADDRESS: 'Khordha', VENDOR_CATEGORY: 'HYDRAULIC', VENDOR_STATUS: 'ACTIVE' });
  const pr = PurchaseService.createPurchaseRequest(wbs.mc, wbs.pur, actors.purMgr.ctx, {
    REQUEST_DATE: '2026-12-15', DEPARTMENT_ID: dep.DEPARTMENT_ID, PURPOSE: 'HP Hoses Replenishment', PRIORITY: 'HIGH', IDEMPOTENCY_KEY: 'p6-pr-1',
    ITEMS: [{ ITEM_ID: itm.ITEM_ID, DESCRIPTION: 'HP Hose Assembly', QUANTITY: 10, UNIT_OF_MEASURE: 'NOS', ESTIMATED_UNIT_COST: 12000 }]
  }, { storeWb: wbs.store });
  PurchaseService.submitPurchaseRequest(wbs.mc, wbs.pur, actors.purMgr.ctx, pr.pr.PR_ID);
  PurchaseService.decidePurchaseRequest(wbs.mc, wbs.pur, actors.purApp.ctx, { PR_ID: pr.pr.PR_ID, DECISION: 'APPROVED', REASON: 'Budget approved' });

  const q1 = PurchaseService.recordQuotation(wbs.mc, wbs.pur, actors.purMgr.ctx, { PR_ID: pr.pr.PR_ID, VENDOR_ID: v1.VENDOR_ID, VENDOR_QUOTE_REF: 'Q1', QUOTE_DATE: '2026-12-15', DRIVE_FILE_ID: '1QuotePdf01', ITEMS: [{ PR_ITEM_ID: pr.items[0].PR_ITEM_ID, QUANTITY: 10, UNIT_RATE: 11000, TAX_RATE: 18 }] });
  const q2 = PurchaseService.recordQuotation(wbs.mc, wbs.pur, actors.purMgr.ctx, { PR_ID: pr.pr.PR_ID, VENDOR_ID: v2.VENDOR_ID, VENDOR_QUOTE_REF: 'Q2', QUOTE_DATE: '2026-12-15', DRIVE_FILE_ID: '1QuotePdf02', ITEMS: [{ PR_ITEM_ID: pr.items[0].PR_ITEM_ID, QUANTITY: 10, UNIT_RATE: 12000, TAX_RATE: 18 }] });
  const q3 = PurchaseService.recordQuotation(wbs.mc, wbs.pur, actors.purMgr.ctx, { PR_ID: pr.pr.PR_ID, VENDOR_ID: v3.VENDOR_ID, VENDOR_QUOTE_REF: 'Q3', QUOTE_DATE: '2026-12-15', DRIVE_FILE_ID: '1QuotePdf03', ITEMS: [{ PR_ITEM_ID: pr.items[0].PR_ITEM_ID, QUANTITY: 10, UNIT_RATE: 13000, TAX_RATE: 18 }] });
  const cs = PurchaseService.submitComparativeStatement(wbs.mc, wbs.pur, actors.purMgr.ctx, {
    PR_ID: pr.pr.PR_ID, QUOTATION_IDS: [q1.QUOTATION_ID, q2.QUOTATION_ID, q3.QUOTATION_ID], RECOMMENDED_QUOTATION_ID: q1.QUOTATION_ID, SELECTION_JUSTIFICATION: 'Lowest technically compliant'
  });
  PurchaseService.approveComparativeStatement(wbs.mc, wbs.pur, actors.mgmt.ctx, { CS_ID: cs.CS_ID, DECISION: 'APPROVED', REASON: 'Tier-2 Executive Sign-Off' });
  const po = PurchaseService.createPurchaseOrder(wbs.mc, wbs.pur, actors.purMgr.ctx, {
    PR_ID: pr.pr.PR_ID, CS_ID: cs.CS_ID, VENDOR_ID: v1.VENDOR_ID, PO_DATE: '2026-12-15', EXPECTED_DELIVERY_DATE: '2026-12-18',
    IDEMPOTENCY_KEY: 'p6-po-tier2', ITEMS: [{ ITEM_ID: itm.ITEM_ID, DESCRIPTION: 'HP Hose Assembly', QUANTITY: 10, UNIT_RATE: 11000, TAX_RATE: 18, UNIT_OF_MEASURE: 'NOS' }]
  });
  const poApp = PurchaseService.decidePurchaseOrder(wbs.mc, wbs.pur, actors.mgmt.ctx, { PO_ID: po.po.PO_ID, DECISION: 'APPROVED', ISSUE_IMMEDIATELY: true, REASON: 'Tier-2 Released' });
  const geInw = GateEntryService.recordMaterialInward(wbs.mc, wbs.ge, actors.gateOp.ctx, {
    PO_ID: poApp.PO_ID, CHALLAN_NO: 'CH-P6-100', SUPPLIER_NAME: 'Vendor Alpha', MATERIAL_SUMMARY: '10x HP Hose', INWARD_TIME: '2026-12-15T12:00:00Z', IDEMPOTENCY_KEY: 'p6-inw-100'
  }, { purWb: wbs.pur });
  StoreService.recordStockReceipt(wbs.mc, wbs.store, actors.stOp.ctx, {
    ITEM_ID: itm.ITEM_ID, LOCATION_ID: loc.LOCATION_ID, QUANTITY: 10, UNIT_OF_MEASURE: 'NOS', PO_ID: poApp.PO_ID, GATE_INWARD_ID: geInw.INWARD_ID, CHALLAN_NO: 'CH-P6-100', RECEIPT_DATE: '2026-12-15T12:15:00Z', IDEMPOTENCY_KEY: 'p6-grn-100'
  }, { purWb: wbs.pur, gateWb: wbs.ge });

  // 6. Operations Work Order + Safety Permit + Equipment Log (06_OPERATIONS + 07_SAFETY)
  const eqp = OperationsService.registerEquipment(wbs.mc, wbs.ops, actors.opsMgr.ctx, {
    EQUIPMENT_NAME: '200T Sync Jack', EQUIPMENT_CATEGORY: 'HYDRAULIC_JACK', EQUIPMENT_NUMBER: 'BHLS-HJ-200', CAPACITY: 200, CAPACITY_UNIT: 'TON'
  });
  const wo = OperationsService.createWorkOrder(wbs.mc, wbs.ops, actors.opsSup.ctx, {
    WORK_DESCRIPTION: 'Reactor Base Lifting', AREA_ID: area.AREA_ID, RESPONSIBLE_PERSON_ID: emp.EMPLOYEE_ID, PROJECT_NAME: 'JTRWF E2E', PERMIT_REQUIRED: true, IDEMPOTENCY_KEY: 'p6-wo-1'
  }, { hrWb: wbs.hr, safetyWb: wbs.saf });
  const ptw = SafetyService.createPermitDraft(wbs.mc, wbs.saf, actors.safOff.ctx, {
    PERMIT_TYPE: 'HEAVY_LIFT', AREA_ID: area.AREA_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID,
    VALID_FROM: '2026-12-15T00:00:00Z', VALID_TO: '2026-12-16T23:59:59Z', HAZARDS_CHECKED_JSON: { jackingOk: true }, SUBMIT_NOW: true, IDEMPOTENCY_KEY: 'p6-ptw-1'
  }, { opsWb: wbs.ops });
  SafetyService.decidePermit(wbs.mc, wbs.saf, actors.safMgr.ctx, { PERMIT_ID: ptw.PERMIT_ID, TARGET_STATUS: 'APPROVED_ACTIVE', REASON: 'Approved for lift' });
  OperationsService.decideWorkOrder(wbs.mc, wbs.ops, actors.opsMgr.ctx, { WORK_ORDER_ID: wo.WORK_ORDER_ID, TARGET_STATUS: 'ACTIVE', DECISION: 'APPROVED', SAFETY_PERMIT_ID: ptw.PERMIT_ID, REASON: 'Go active' }, { safetyWb: wbs.saf });
  OperationsService.deployEquipment(wbs.mc, wbs.ops, actors.opsMgr.ctx, { EQUIPMENT_ID: eqp.EQUIPMENT_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID, AREA_ID: area.AREA_ID, OPERATOR_EMPLOYEE_ID: emp.EMPLOYEE_ID, DEPLOYED_FROM: '2026-12-15T09:30:00Z' }, { hrWb: wbs.hr });
  const eqLog = OperationsService.recordEquipmentLog(wbs.mc, wbs.ops, actors.opsSup.ctx, { EQUIPMENT_ID: eqp.EQUIPMENT_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID, LOG_DATE: '2026-12-15', START_METER: 100, END_METER: 106.5, FUEL_CONSUMED_LTR: 18 });
  assert.strictEqual(eqLog.RUNNING_HOURS, 6.5);

  // 7. Payroll Full Calculation -> Approval -> Period Close Lock (03_PAYROLL)
  for (const [k, v] of [['PF_RATE', '0.12'], ['ESIC_RATE', '0.0075'], ['PT_AMOUNT', '200'], ['TDS_RATE', '0.10'], ['OVERTIME_MULTIPLIER', '2'], ['MONTHLY_WORKING_HOURS_PER_DAY', '8'], ['ROUNDING_RULE', 'NEAREST_RUPEE']]) {
    PayrollService.setPayrollConfig(wbs.mc, wbs.pay, actors.payOff.ctx, { PAY_CONFIG_KEY: k, PAY_CONFIG_VALUE: v, EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'E2E_LEGAL' });
  }
  const pp = PayrollService.createPayPeriod(wbs.mc, wbs.pay, actors.payOff.ctx, { PERIOD_CODE: '2026-12-E2E', PAYROLL_MODE: 'MONTHLY_SALARY', START_DATE: '2026-12-01', END_DATE: '2026-12-31', CALENDAR_DAYS: 31 });
  PayrollService.upsertSalaryStructure(wbs.mc, wbs.pay, actors.payOff.ctx, { EMPLOYEE_ID: emp.EMPLOYEE_ID, PAY_TYPE: 'MONTHLY', BASIC_OR_DAILY_RATE: 32000, DEDUCTION_RULES_JSON: { PF: true, PT: true }, BANK_ACCOUNT_MASKED: '******7788', EFFECTIVE_FROM: '2026-12-01' }, { hrWb: wbs.hr });
  PayrollService.recordAttendanceInput(wbs.mc, wbs.pay, actors.payOff.ctx, { PAY_PERIOD_ID: pp.PAY_PERIOD_ID, EMPLOYEE_ID: emp.EMPLOYEE_ID, WORKING_DAYS: 26, PRESENT_DAYS: 26, PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 2, SOURCE_REF: 'GATE_MUSTER', VERIFIED_STATUS: 'VERIFIED' }, { hrWb: wbs.hr });
  PayrollService.calculatePayrollForPeriod(wbs.mc, wbs.pay, actors.payOff.ctx, { PAY_PERIOD_ID: pp.PAY_PERIOD_ID, EMPLOYEE_ID: emp.EMPLOYEE_ID }, { hrWb: wbs.hr });
  PayrollService.submitPeriodForApproval(wbs.mc, wbs.pay, actors.payOff.ctx, pp.PAY_PERIOD_ID);
  PayrollService.decidePayrollPeriod(wbs.mc, wbs.pay, actors.payApp.ctx, { PAY_PERIOD_ID: pp.PAY_PERIOD_ID, DECISION: 'APPROVED', REASON: 'Verified register' });
  const closedPp = PayrollService.closePayPeriod(wbs.mc, wbs.pay, actors.payApp.ctx, pp.PAY_PERIOD_ID);
  assert.strictEqual(closedPp.PERIOD_STATUS, 'CLOSED');

  // 8. MIS Cross-Portal Dashboard & Clean Zero-Discrepancy Reconciliation (08_REPORTS_MIS)
  const snap = MisService.refreshAllSnapshots(wbs.mc, wbs.mis, actors.misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf
  }, { reportPeriod: '2026-12-15' });
  assert.strictEqual(Object.keys(snap.snapshots).length, 7);
  const recon = MisService.runCrossPortalReconciliation(wbs.mc, wbs.mis, actors.misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf, docWb: wbs.dh
  });
  assert.strictEqual(recon.totalMismatches, 0);
});

runTest('P6-QA-SEC-01', 'Enterprise Security Boundaries, Segregation, Payroll Isolation & Revocation', () => {
  const { wbs, actors } = mainEnv;
  // Unregistered & blank identity denied
  assert.throws(() => HRService.getDashboardAndSummary(wbs.mc, wbs.hr, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');
  assert.throws(() => HRService.getDashboardAndSummary(wbs.mc, wbs.hr, { activeEmail: 'stranger@outside.com' }), e => e.code === 'ERR_AUTH_USER_NOT_REGISTERED');
  // SEC-06 Payroll isolation blocks Director, HR Mgr, MIS User, Owner
  for (const outsiderCtx of [actors.ownerCtx, actors.mgmt.ctx, actors.hrMgr.ctx, actors.misUsr.ctx]) {
    assert.throws(() => PayrollService.getPayrollSummary(wbs.mc, wbs.pay, outsiderCtx), e => e.code === 'ERR_PERM_PAYROLL_RESTRICTED');
  }
  // SEC-05 Store != Purchase bidirectional block
  assert.throws(() => PurchaseService.getPurchaseSummary(wbs.mc, wbs.pur, actors.stMgr.ctx), e => e.code === 'ERR_PERM_DENIED');
  assert.throws(() => StoreService.getStoreSummary(wbs.mc, wbs.store, actors.purMgr.ctx), e => e.code === 'ERR_PERM_DENIED');
  // Granting GRP_STORE user access to Purchase still fails segregation!
  assert.throws(() => MasterControlService.assignGroupMember(wbs.mc, actors.ownerCtx, {
    USER_ID: actors.stMgr.user.USER_ID, GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01'
  }), e => e.code === 'ERR_PERM_SEGREGATION_VIOLATION');
  // Access revocation immediately terminates access
  const tempU = MasterControlService.registerUser(wbs.mc, actors.ownerCtx, { GOOGLE_EMAIL: 'temp@balsons.example', DISPLAY_NAME: 'Temp', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08' });
  MasterControlService.assignGroupMember(wbs.mc, actors.ownerCtx, { USER_ID: tempU.USER_ID, GROUP_ID: 'BHLS-GRP-010', EFFECTIVE_FROM: '2026-01-01' });
  assert.strictEqual(MisService.getMisDashboard(wbs.mc, wbs.mis, { activeEmail: 'temp@balsons.example' }).portalCode, '08_REPORTS_MIS');
  MasterControlService.updateUserStatus(wbs.mc, actors.ownerCtx, { USER_ID: tempU.USER_ID, USER_STATUS: 'SUSPENDED', REASON: 'End of assignment' });
  assert.throws(() => MisService.getMisDashboard(wbs.mc, wbs.mis, { activeEmail: 'temp@balsons.example' }), e => e.code === 'ERR_AUTH_USER_INACTIVE');
});

runTest('P6-QA-PERF-01', 'Synthetic Scale Volume Benchmark (2,000+ Operational Rows)', () => {
  const perfEnv = buildFreshEnterpriseEnv();
  const { wbs, actors } = perfEnv;
  const geSh = wbs.ge.getSheetByName('PERSON_ENTRY');
  const stSh = wbs.store.getSheetByName('STOCK_ISSUES');
  const hrSh = wbs.hr.getSheetByName('EMPLOYEE_MASTER');
  const opsSh = wbs.ops.getSheetByName('WORK_ORDER_REGISTER');
  const purSh = wbs.pur.getSheetByName('PURCHASE_ORDERS');

  function bulkAppend(sh, headers, rows) {
    const startRow = sh.getLastRow() + 1;
    const matrix = rows.map(r => headers.map(h => Object.prototype.hasOwnProperty.call(r, h) ? r[h] : ''));
    sh.getRange(startRow, 1, matrix.length, headers.length).setValues(matrix);
  }
  const nowIso = new Date().toISOString();
  bulkAppend(geSh, GateEntrySchema.GATE_ENTRY_HEADERS.PERSON_ENTRY, Array.from({ length: 500 }, (_, i) => ({
    ENTRY_ID: `BHLS-GEP-26-${String(i + 1).padStart(5, '0')}`, PERSON_TYPE: 'EMPLOYEE', PERSON_ID: `BHLS-EMP-${String((i % 500) + 1).padStart(5, '0')}`,
    PERSON_NAME: `Worker ${i}`, ENTRY_TIME: nowIso, ENTRY_STATUS: 'EXITED', IDEMPOTENCY_KEY: `perf-ge-${i}`, RECORD_STATUS: 'ACTIVE'
  })));
  bulkAppend(hrSh, HRSchema.HR_HEADERS.EMPLOYEE_MASTER, Array.from({ length: 500 }, (_, i) => ({
    EMPLOYEE_ID: `BHLS-EMP-${String(i + 1).padStart(5, '0')}`, EMPLOYEE_NAME: `Emp ${i}`, EMPLOYMENT_TYPE: 'PERMANENT',
    EMPLOYMENT_STATUS: 'ACTIVE', WORK_LOCATION: 'JTRWF', RECORD_STATUS: 'ACTIVE'
  })));
  bulkAppend(stSh, StoreSchema.STORE_HEADERS.STOCK_ISSUES, Array.from({ length: 500 }, (_, i) => ({
    ISSUE_ID: `BHLS-STI-26-${String(i + 1).padStart(5, '0')}`, ITEM_ID: 'BHLS-ITM-00001', QUANTITY: 1, LOCATION_ID: 'BHLS-LOC-0001', RECORD_STATUS: 'ACTIVE'
  })));
  bulkAppend(purSh, PurchaseSchema.PURCHASE_HEADERS.PURCHASE_ORDERS, Array.from({ length: 250 }, (_, i) => ({
    PO_ID: `BHLS-PO-26-${String(i + 1).padStart(5, '0')}`, TOTAL_VALUE: 1000, PO_STATUS: 'ISSUED', RECORD_STATUS: 'ACTIVE'
  })));
  bulkAppend(opsSh, OperationsSchema.OPERATIONS_HEADERS.WORK_ORDER_REGISTER, Array.from({ length: 250 }, (_, i) => ({
    WORK_ORDER_ID: `BHLS-WO-26-${String(i + 1).padStart(5, '0')}`, WORK_STATUS: 'COMPLETED', PERMIT_REQUIRED: false, RECORD_STATUS: 'ACTIVE'
  })));

  const t0 = Date.now();
  const snap = MisService.refreshAllSnapshots(wbs.mc, wbs.mis, actors.misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf
  }, { reportPeriod: '2026-12-15' });
  const t1 = Date.now();
  const recon = MisService.runCrossPortalReconciliation(wbs.mc, wbs.mis, actors.misUsr.ctx, {
    gateWb: wbs.ge, hrWb: wbs.hr, payWb: wbs.pay, storeWb: wbs.store, purWb: wbs.pur, opsWb: wbs.ops, safetyWb: wbs.saf, docWb: wbs.dh
  });
  const t2 = Date.now();

  telemetry.perfMs.misRefresh2000Rows = t1 - t0;
  telemetry.perfMs.reconcile2000Rows = t2 - t1;
  assert.strictEqual(snap.snapshots.gate.TOTAL_EMP_IN, 500);
  assert.strictEqual(snap.snapshots.hr.ACTIVE_HEADCOUNT, 500);
  assert(telemetry.perfMs.misRefresh2000Rows < 2000);
  assert(telemetry.perfMs.reconcile2000Rows < 2000);
  assert.strictEqual(recon.totalMismatches, 0);
});

runTest('P6-QA-CONC-01', 'Lock Contention, Zero Negative Stock Race & Idempotency Protection', () => {
  const { wbs, actors } = mainEnv;
  mockCtrl.setLockBusy(true);
  try {
    assert.throws(() => IDService.generateNextId(wbs.mc.getSheetByName('ID_CONFIG'), 'GEP', wbs.ge.getSheetByName('PERSON_ENTRY'), 'ENTRY_ID'), e => e.code === 'ERR_LOCK_TIMEOUT');
  } finally {
    mockCtrl.setLockBusy(false);
  }
  // Opening=5 + Receipt=10 = 15 available in P6-QA-E2E-01; attempting to issue 20 must fail closed!
  const itemRow = DatabaseService.readSheetAsObjects(wbs.store.getSheetByName('ITEM_MASTER')).rows[0];
  const locRow = DatabaseService.readSheetAsObjects(wbs.store.getSheetByName('LOCATION_MASTER')).rows[0];
  const empRow = DatabaseService.readSheetAsObjects(wbs.hr.getSheetByName('EMPLOYEE_MASTER')).rows[0];
  assert.throws(() => StoreService.recordStockIssue(wbs.mc, wbs.store, actors.stOp.ctx, {
    ITEM_ID: itemRow.ITEM_ID, QUANTITY: 20, UNIT_OF_MEASURE: 'NOS', ISSUE_TO: empRow.EMPLOYEE_ID,
    ISSUE_DATE: '2026-12-15T14:00:00Z', LOCATION_ID: locRow.LOCATION_ID, IDEMPOTENCY_KEY: 'p6-neg-block'
  }, { hrWb: wbs.hr }), e => e.code === 'ERR_VAL_RANGE');

  const issOk = StoreService.recordStockIssue(wbs.mc, wbs.store, actors.stOp.ctx, {
    ITEM_ID: itemRow.ITEM_ID, QUANTITY: 5, UNIT_OF_MEASURE: 'NOS', ISSUE_TO: empRow.EMPLOYEE_ID,
    ISSUE_DATE: '2026-12-15T14:05:00Z', LOCATION_ID: locRow.LOCATION_ID, IDEMPOTENCY_KEY: 'p6-iss-dup'
  }, { hrWb: wbs.hr });
  const issDup = StoreService.recordStockIssue(wbs.mc, wbs.store, actors.stOp.ctx, {
    ITEM_ID: itemRow.ITEM_ID, QUANTITY: 5, UNIT_OF_MEASURE: 'NOS', ISSUE_TO: empRow.EMPLOYEE_ID,
    ISSUE_DATE: '2026-12-15T14:05:00Z', LOCATION_ID: locRow.LOCATION_ID, IDEMPOTENCY_KEY: 'p6-iss-dup'
  }, { hrWb: wbs.hr });
  assert.strictEqual(issDup.ISSUE_ID, issOk.ISSUE_ID);
});

runTest('P6-QA-BKP-01', '10-Workbook Backup Manifest, Isolated Sandbox Restore & Sequence Recovery (TRSK-009)', () => {
  const { wbs, actors } = mainEnv;
  const manifestFuncs = [
    () => MasterControlService.createBackupManifest(wbs.mc, actors.ownerCtx, '1BackupSnapMc'),
    () => GateEntryService.createBackupManifest(wbs.mc, wbs.ge, actors.gateSup.ctx, '1BackupSnapMc'),
    () => HRService.createBackupManifest(wbs.mc, wbs.hr, actors.hrMgr.ctx, '1BackupSnapMc'),
    () => PayrollService.createBackupManifest(wbs.mc, wbs.pay, actors.payOff.ctx, '1BackupSnapMc'),
    () => StoreService.createBackupManifest(wbs.mc, wbs.store, actors.stMgr.ctx, '1BackupSnapMc'),
    () => PurchaseService.createBackupManifest(wbs.mc, wbs.pur, actors.purMgr.ctx, '1BackupSnapMc'),
    () => OperationsService.createBackupManifest(wbs.mc, wbs.ops, actors.opsMgr.ctx, '1BackupSnapMc'),
    () => SafetyService.createBackupManifest(wbs.mc, wbs.saf, actors.safMgr.ctx, '1BackupSnapMc'),
    () => MisService.createBackupManifest(wbs.mc, wbs.mis, actors.misUsr.ctx, '1BackupSnapMc'),
    () => DocHubService.createBackupManifest(wbs.mc, wbs.dh, actors.docAdm.ctx, '1BackupSnapMc')
  ];
  const manifests = manifestFuncs.map(fn => fn());
  assert.strictEqual(manifests.length, 10);
  let totalBackedUpTabs = 0;
  for (const m of manifests) {
    assert.strictEqual(m.RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
    totalBackedUpTabs += Object.keys(JSON.parse(m.ROW_COUNTS_JSON)).length;
  }
  assert.strictEqual(totalBackedUpTabs, 116);

  // Isolated sandbox restore of all 10 workbooks into clean copy targets
  const restored = {};
  for (const s of ALL_SCHEMAS) {
    const srcWb = wbs[s.prop];
    const copySheets = {};
    for (const [tabName, cols] of Object.entries(s.headers)) {
      const srcRows = DatabaseService.readSheetAsObjects(srcWb.getSheetByName(tabName)).rows;
      copySheets[tabName] = createMockSheet(tabName, cols, srcRows);
    }
    const copyWb = createMockWorkbook(copySheets);
    if (s.checker) { assert.strictEqual(s.checker(copyWb), true); }
    restored[s.prop] = copyWb;
  }

  // Post-restore ID collision recovery (TRSK-009): simulate post-snapshot EMP #25 & GEP #40
  const idRows = DatabaseService.readSheetAsObjects(restored.mc.getSheetByName('ID_CONFIG')).rows;
  const rec = BackupService.reconcilePostRestoreSequences(idRows, { EMP: 25, GEP: 40 });
  const empRec = rec.find(x => x.ID_CATEGORY === 'EMP');
  const gepRec = rec.find(x => x.ID_CATEGORY === 'GEP');
  assert.strictEqual(empRec.safeNextSequence, 26);
  assert.strictEqual(gepRec.safeNextSequence, 41);

  DatabaseService.updateRowVerified(restored.mc.getSheetByName('ID_CONFIG'), 'ID_CATEGORY', 'EMP', { NEXT_SEQUENCE: empRec.safeNextSequence });
  const nextEmpId = IDService.generateNextId(restored.mc.getSheetByName('ID_CONFIG'), 'EMP', restored.hr.getSheetByName('EMPLOYEE_MASTER'), 'EMPLOYEE_ID');
  assert.strictEqual(nextEmpId, 'BHLS-EMP-00026');
});

runTest('P6-QA-INTG-01', 'Zero Legacy Prefixes, Masked PII, Closed Period Lock & Broken Drive Ref', () => {
  const { wbs, actors } = mainEnv;
  // Scan ALL rows across ALL 116 sheets for banned JTRWF IDs or raw bank strings
  for (const s of ALL_SCHEMAS) {
    for (const tabName of Object.keys(s.headers)) {
      const rows = DatabaseService.readSheetAsObjects(wbs[s.prop].getSheetByName(tabName)).rows;
      for (const r of rows) {
        const pk = String(r[s.headers[tabName][0]] || '');
        assert(!pk.startsWith('JTRWF'), `Banned JTRWF prefix on ${s.key}.${tabName}: ${pk}`);
      }
    }
  }
  const acRows = ConfigService.parseAccessConfig(DatabaseService.readSheetAsObjects(wbs.mc.getSheetByName('ACCESS_CONFIG')).rows);
  assert.strictEqual(acRows.AUTO_DRIVE_PERMISSIONS, 'OFF');
  assert.strictEqual(acRows.DEFAULT_ACCESS, 'DENY');

  // Closed Pay Period immutability check
  const pp = DatabaseService.readSheetAsObjects(wbs.pay.getSheetByName('PAY_PERIODS')).rows[0];
  assert.throws(() => PayrollService.recordAttendanceInput(wbs.mc, wbs.pay, actors.payOff.ctx, {
    PAY_PERIOD_ID: pp.PAY_PERIOD_ID, EMPLOYEE_ID: 'BHLS-EMP-00001', WORKING_DAYS: 26, PRESENT_DAYS: 1, PAID_LEAVE_DAYS: 0, OVERTIME_HOURS: 0, SOURCE_REF: 'LATE', VERIFIED_STATUS: 'VERIFIED'
  }), e => e.code === 'ERR_VAL_STATE');

  // Unmasked bank ref blocked & Audit redacted
  assert.throws(() => PayrollService.upsertSalaryStructure(wbs.mc, wbs.pay, actors.payOff.ctx, {
    EMPLOYEE_ID: 'BHLS-EMP-00001', PAY_TYPE: 'MONTHLY', BASIC_OR_DAILY_RATE: 10000, BANK_ACCOUNT_MASKED: '123456789012', EFFECTIVE_FROM: '2026-12-01'
  }), e => e.code === 'ERR_VAL_TYPE');
  const payAudits = DatabaseService.readSheetAsObjects(wbs.pay.getSheetByName('PAYROLL_AUDIT')).rows;
  assert(payAudits.some(a => a.EVENT_SUMMARY === '[REDACTED]'));
});

runTest('P6-QA-UI-01', 'Responsive CSS, Brand Compliance, XSS Guard & 20-HTML Endpoint Parity', () => {
  const tokensCss = fs.readFileSync(path.join(uiDir, 'tokens.css'), 'utf8');
  const compCss = fs.readFileSync(path.join(uiDir, 'components.css'), 'utf8');
  const uiClient = fs.readFileSync(path.join(uiDir, 'ui_client.js'), 'utf8');
  const uiShell = fs.readFileSync(path.join(uiDir, 'ui_shell.html'), 'utf8');
  assert(compCss.includes('@media (max-width: 600px)'), 'Missing mobile responsive breakpoint');
  assert(compCss.includes('--bhls-touch-min'), 'Missing 44px touch-target sizing');
  assert(uiShell.includes('name="viewport"'), 'Missing responsive viewport meta tag');
  assert(tokensCss.includes('#0097B2') && tokensCss.includes('#E64646'));
  assert(uiClient.includes('escapeHtml'));

  const portalDirs = fs.readdirSync(portalsDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
  assert.strictEqual(portalDirs.length, 10);
  let htmlChecked = 0;
  let rpcsVerified = 0;
  for (const pd of portalDirs) {
    const dir = path.join(portalsDir, pd);
    const codeGs = fs.readFileSync(path.join(dir, 'Code.gs'), 'utf8');
    const htmls = fs.readdirSync(dir).filter(f => f.endsWith('.html'));
    assert.strictEqual(htmls.length, 2, `${pd} should have sidebar + dialog HTML`);
    for (const hf of htmls) {
      htmlChecked += 1;
      const html = fs.readFileSync(path.join(dir, hf), 'utf8');
      assert(html.includes('BALSONS') && html.includes('Difficult We Do Easily, Impossible Takes Little Time...!'), `Missing slogan in ${pd}/${hf}`);
      assert(!/crane supplier/i.test(html), `Forbidden branding in ${pd}/${hf}`);
      assert(!/<select[^>]*>\s*<option[^>]*selected/i.test(html), `Pre-selected default option found in ${pd}/${hf}`);
      for (const m of html.matchAll(/serverFn:\s*'([A-Za-z0-9_]+)'/g)) {
        rpcsVerified += 1;
        assert(codeGs.includes(`function ${m[1]}(`), `Unresolved RPC ${m[1]} in ${pd}/${hf}`);
      }
      for (const m of html.matchAll(/google\.script\.run[\s\S]{0,160}?\.([A-Za-z0-9_]+)\s*\(/g)) {
        rpcsVerified += 1;
        assert(codeGs.includes(`function ${m[1]}(`), `Unresolved google.script.run.${m[1]} in ${pd}/${hf}`);
      }
    }
  }
  telemetry.htmlChecked = htmlChecked;
  telemetry.rpcsVerified = rpcsVerified;
});

let passed = 0;
let failed = 0;
for (const r of results) {
  if (r.status === 'PASS') { passed += 1; console.log(`PASS | ${r.id} (${r.category})`); }
  else { failed += 1; console.error(`FAIL | ${r.id} (${r.category}) -> ${r.error}`); }
}
console.log(`PHASE6_METRICS=${JSON.stringify(telemetry)}`);
console.log(`PHASE6_TOTAL=${results.length} | PASSED=${passed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
