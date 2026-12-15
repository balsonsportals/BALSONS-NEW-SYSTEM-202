/**
 * Portal 05 (05_PURCHASE) Functional, OMD-010 Configurable Threshold, Store!=Purchase Segregation,
 * Immutable PO Revisions & Independent Verification Test Suite (Doc07 Steps F & G).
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
const purDir = path.join(rootDir, 'src', 'portals', '05_purchase');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const mockCtrl = installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_05_PURCHASE_ID: 'qa-pur-wb' },
  sessionEmail: 'puroff@balsons.example'
});

const { ErrorService } = require(path.join(coreDir, 'ErrorService.gs'));
const { ConfigService } = require(path.join(coreDir, 'ConfigService.gs'));
const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { IDService } = require(path.join(coreDir, 'IDService.gs'));
const { AuthService, BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { AccessService } = require(path.join(coreDir, 'AccessService.gs'));
const { ValidationService } = require(path.join(coreDir, 'ValidationService.gs'));
const { WorkflowService } = require(path.join(coreDir, 'WorkflowService.gs'));
const { BackupService } = require(path.join(coreDir, 'BackupService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));
const { PurchaseSchema } = require(path.join(purDir, 'PurchaseSchema.gs'));
const { PurchaseService } = require(path.join(purDir, 'PurchaseService.gs'));

function buildWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const purSheets = {};
  for (const [name, headers] of Object.entries(PurchaseSchema.PURCHASE_HEADERS)) {
    purSheets[name] = createMockSheet(name, headers, []);
  }
  const purWb = createMockWorkbook(purSheets);
  purWb.getOwner = () => ({ getEmail: () => ownerEmail });
  return { mcWb, purWb };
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

runTest('PUR-STAT-01', 'Step F/Static', () => {
  for (const f of ['PurchaseSchema.gs', 'PurchaseService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(purDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\.(addEditor|addViewer|setSharing)\s*\(/.test(code));
  }
  assert.strictEqual(Object.keys(PurchaseSchema.PURCHASE_HEADERS).length, 11);
  assert.strictEqual(PurchaseSchema.PURCHASE_HEADERS.PURCHASE_AUDIT.length, 8);
  assert.strictEqual(PurchaseSchema.PURCHASE_ID_CATEGORIES.length, 11);
  const manifest = JSON.parse(fs.readFileSync(path.join(purDir, 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifest.timeZone, 'Asia/Kolkata');
  assert(!manifest.oauthScopes.some(s => s.includes('drive')));
});

runTest('PUR-STAT-02', 'Step F/UI', () => {
  const sidebar = fs.readFileSync(path.join(purDir, 'PurchaseSidebar.html'), 'utf8');
  const dialog = fs.readFileSync(path.join(purDir, 'PurchaseApprovalDialog.html'), 'utf8');
  for (const id of ['btn-refresh-pur', 'btn-save-vnd', 'btn-create-pr', 'btn-track-dlv']) { assert(sidebar.includes(id)); }
  for (const id of ['btn-dec-pr', 'btn-dec-po']) { assert(dialog.includes(id)); }
  assert.strictEqual((sidebar.match(/<option value="">--/g) || []).length, 3);
  assert.strictEqual((dialog.match(/<option value="">--/g) || []).length, 1);
  assert(sidebar.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
});

const { mcWb, purWb } = buildWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const offCtx = { activeEmail: 'puroff@balsons.example' };
const mgrCtx = { activeEmail: 'purmgr@balsons.example' };
const mgmtCtx = { activeEmail: 'mgmt@balsons.example' };
const storeCtx = { activeEmail: 'storemgr@balsons.example' };

runTest('PUR-FUNC-01', 'Step F/Seed&IsolationSetup', () => {
  assert.strictEqual(PurchaseSchema.assertPurchaseWorkbookStructure(purWb), true);
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'BALSONS Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  const seed = PurchaseSchema.seedPurchaseControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(seed.ID_CONFIG, 11);
  assert.strictEqual(seed.APPROVAL_MATRIX, 3);

  const offUsr = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'puroff@balsons.example', DISPLAY_NAME: 'Purchase Officer', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_05' });
  const mgrUsr = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'purmgr@balsons.example', DISPLAY_NAME: 'Purchase Manager', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_05' });
  const mgtUsr = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'mgmt@balsons.example', DISPLAY_NAME: 'Management', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_08' });
  const stUsr = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'storemgr@balsons.example', DISPLAY_NAME: 'Store Manager', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_04' });

  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: offUsr.USER_ID, GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: mgrUsr.USER_ID, GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: mgtUsr.USER_ID, GROUP_ID: 'BHLS-GRP-002', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: stUsr.USER_ID, GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01' });

  for (const r of [{ g: 'BHLS-GRP-007', role: 'BHLS-ROL-011' }, { g: 'BHLS-GRP-002', role: 'BHLS-ROL-002' }]) {
    MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
      GROUP_ID: r.g, ROLE_ID: r.role, PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*',
      CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: true
    });
  }
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-009', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true
  });
});

let vndId, prRes, q1, q2, q3;
runTest('PUR-FUNC-02', 'Step F/StoreSegregationAndOmd010FailClosed', () => {
  // Store Manager barred from Purchase records even with test matrix override
  assert.throws(() => PurchaseService.getPurchaseSummary(mcWb, purWb, storeCtx), e => e.code === 'ERR_PERM_SEGREGATION_VIOLATION');

  const vnd = PurchaseService.createVendor(mcWb, purWb, offCtx, {
    VENDOR_NAME: 'Kalinga Hydraulics Pvt Ltd', GSTIN: '21ABCDE1234F1Z5', CONTACT_PERSON: 'R. Nayak',
    CONTACT_PHONE: '9876543210', ADDRESS: 'Khordha Industrial Estate', VENDOR_CATEGORY: 'SPARES', VENDOR_STATUS: 'ACTIVE'
  });
  vndId = vnd.VENDOR_ID;
  assert.strictEqual(vndId, 'BHLS-VND-0001');

  prRes = PurchaseService.createPurchaseRequest(mcWb, purWb, offCtx, {
    REQUEST_DATE: '2026-12-14', DEPARTMENT_ID: 'BHLS-DEP-001', PURPOSE: 'Crane Hydraulic Kit', PRIORITY: 'HIGH',
    ITEMS: [{ DESCRIPTION: 'Hydraulic Pump Kit', QUANTITY: 2, UNIT_OF_MEASURE: 'SET', ESTIMATED_UNIT_COST: 60000 }],
    IDEMPOTENCY_KEY: 'pr-1'
  });
  assert.strictEqual(prRes.pr.PR_ID, 'BHLS-PR-26-00001');

  // Cannot create PO from DRAFT PR
  assert.throws(() => PurchaseService.createPurchaseOrder(mcWb, purWb, offCtx, {
    PR_ID: prRes.pr.PR_ID, VENDOR_ID: vndId, PO_DATE: '2026-12-14', EXPECTED_DELIVERY_DATE: '2026-12-20',
    ITEMS: [{ DESCRIPTION: 'Pump', QUANTITY: 1, UNIT_RATE: 1000, UNIT_OF_MEASURE: 'NOS' }], IDEMPOTENCY_KEY: 'po-draft-block'
  }), e => e.code === 'ERR_VAL_STATE');

  PurchaseService.submitPurchaseRequest(mcWb, purWb, offCtx, prRes.pr.PR_ID);
  // Self-approval blocked
  assert.throws(() => PurchaseService.decidePurchaseRequest(mcWb, purWb, offCtx, { PR_ID: prRes.pr.PR_ID, DECISION: 'APPROVED' }), e => e.code === 'ERR_PERM_SELF_APPROVAL');
  PurchaseService.decidePurchaseRequest(mcWb, purWb, mgrCtx, { PR_ID: prRes.pr.PR_ID, DECISION: 'APPROVED', REASON: 'Approved PR' });

  q1 = PurchaseService.recordQuotation(mcWb, purWb, offCtx, {
    PR_ID: prRes.pr.PR_ID, VENDOR_ID: vndId, VENDOR_QUOTE_REF: 'Q-01', QUOTE_DATE: '2026-12-14',
    ITEMS: [{ PR_ITEM_ID: prRes.items[0].PR_ITEM_ID, QUANTITY: 2, UNIT_RATE: 50000, TAX_RATE: 18 }]
  });
  assert.strictEqual(q1.TOTAL_AMOUNT, 118000);

  // Fails closed before SYSTEM_CONFIG OMD-010 thresholds configured
  assert.throws(() => PurchaseService.submitComparativeStatement(mcWb, purWb, offCtx, {
    PR_ID: prRes.pr.PR_ID, RECOMMENDED_QUOTATION_ID: q1.QUOTATION_ID, SELECTION_JUSTIFICATION: 'Single quote', QUOTATION_IDS: [q1.QUOTATION_ID]
  }), e => e.code === 'ERR_SYS_CONFIG');
});

let csRec, poRes;
runTest('PUR-FUNC-03', 'Step F/ThreeQuoteAndTier2ManagementFlow', () => {
  const sysSheet = mcWb.getSheetByName('SYSTEM_CONFIG');
  const nowIso = new Date().toISOString();
  DatabaseService.appendRowVerified(sysSheet, {
    CONFIG_KEY: 'PURCHASE_THREE_QUOTE_THRESHOLD', CONFIG_VALUE: '50000', CONFIG_CATEGORY: 'GENERAL',
    DESCRIPTION: '3-quote rule', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01', RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: 'BHLS-USR-00001'
  }, 'CONFIG_KEY');
  DatabaseService.appendRowVerified(sysSheet, {
    CONFIG_KEY: 'PURCHASE_TIER2_THRESHOLD', CONFIG_VALUE: '100000', CONFIG_CATEGORY: 'GENERAL',
    DESCRIPTION: 'Mgmt Tier2 PO threshold', IS_SENSITIVE: false, EFFECTIVE_FROM: '2026-01-01', RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: 'BHLS-USR-00001'
  }, 'CONFIG_KEY');

  // Above 50,000 with <3 quotes blocked
  assert.throws(() => PurchaseService.submitComparativeStatement(mcWb, purWb, offCtx, {
    PR_ID: prRes.pr.PR_ID, RECOMMENDED_QUOTATION_ID: q1.QUOTATION_ID, SELECTION_JUSTIFICATION: 'Only 1 quote', QUOTATION_IDS: [q1.QUOTATION_ID]
  }), e => e.code === 'ERR_VAL_RANGE');

  q2 = PurchaseService.recordQuotation(mcWb, purWb, offCtx, { PR_ID: prRes.pr.PR_ID, VENDOR_ID: vndId, VENDOR_QUOTE_REF: 'Q-02', QUOTE_DATE: '2026-12-14', ITEMS: [{ PR_ITEM_ID: prRes.items[0].PR_ITEM_ID, QUANTITY: 2, UNIT_RATE: 55000, TAX_RATE: 18 }] });
  q3 = PurchaseService.recordQuotation(mcWb, purWb, offCtx, { PR_ID: prRes.pr.PR_ID, VENDOR_ID: vndId, VENDOR_QUOTE_REF: 'Q-03', QUOTE_DATE: '2026-12-14', ITEMS: [{ PR_ITEM_ID: prRes.items[0].PR_ITEM_ID, QUANTITY: 2, UNIT_RATE: 58000, TAX_RATE: 18 }] });

  csRec = PurchaseService.submitComparativeStatement(mcWb, purWb, offCtx, {
    PR_ID: prRes.pr.PR_ID, RECOMMENDED_QUOTATION_ID: q1.QUOTATION_ID,
    SELECTION_JUSTIFICATION: 'Lowest competitive quote among 3 bidders', QUOTATION_IDS: [q1.QUOTATION_ID, q2.QUOTATION_ID, q3.QUOTATION_ID]
  });

  // Value 118,000 > Tier2 (100,000) -> Purchase Manager alone blocked; Management (BHLS-ROL-002) approves!
  assert.throws(() => PurchaseService.approveComparativeStatement(mcWb, purWb, mgrCtx, { CS_ID: csRec.CS_ID, DECISION: 'APPROVED' }), e => e.code === 'ERR_PERM_APPROVAL');
  PurchaseService.approveComparativeStatement(mcWb, purWb, mgmtCtx, { CS_ID: csRec.CS_ID, DECISION: 'APPROVED', REASON: 'Tier 2 Management Approval' });

  poRes = PurchaseService.createPurchaseOrder(mcWb, purWb, offCtx, {
    PR_ID: prRes.pr.PR_ID, CS_ID: csRec.CS_ID, VENDOR_ID: vndId, PO_DATE: '2026-12-14', EXPECTED_DELIVERY_DATE: '2026-12-22',
    ITEMS: [{ DESCRIPTION: 'Hydraulic Pump Kit', QUANTITY: 2, UNIT_RATE: 50000, TAX_RATE: 18, UNIT_OF_MEASURE: 'SET', ITEM_ID: 'BHLS-ITM-00001' }],
    IDEMPOTENCY_KEY: 'po-1'
  });
  assert.strictEqual(poRes.po.TOTAL_VALUE, 118000);
  PurchaseService.decidePurchaseOrder(mcWb, purWb, mgmtCtx, { PO_ID: poRes.po.PO_ID, DECISION: 'APPROVED', ISSUE_IMMEDIATELY: true, REASON: 'Approved PO' });
});

runTest('PUR-FUNC-04', 'Step F/PoRevisionDeliveryInt008AndBackup', () => {
  // Revising preserves original as SUPERSEDED
  const rev = PurchaseService.revisePurchaseOrder(mcWb, purWb, offCtx, {
    PARENT_PO_ID: poRes.po.PO_ID, EXPECTED_DELIVERY_DATE: '2026-12-24',
    ITEMS: [{ DESCRIPTION: 'Hydraulic Pump Kit Rev1', QUANTITY: 2, UNIT_RATE: 48000, TAX_RATE: 18, UNIT_OF_MEASURE: 'SET', ITEM_ID: 'BHLS-ITM-00001' }],
    IDEMPOTENCY_KEY: 'po-rev-1'
  });
  assert.strictEqual(rev.po.REVISION_NO, 1);
  assert.strictEqual(rev.po.PARENT_PO_ID, poRes.po.PO_ID);
  const oldPo = DatabaseService.readSheetAsObjects(purWb.getSheetByName('PURCHASE_ORDERS')).rows.find(p => p.PO_ID === poRes.po.PO_ID);
  assert.strictEqual(oldPo.PO_STATUS, 'SUPERSEDED');

  PurchaseService.decidePurchaseOrder(mcWb, purWb, mgmtCtx, { PO_ID: rev.po.PO_ID, DECISION: 'APPROVED', ISSUE_IMMEDIATELY: true, REASON: 'Rev1 approved' });
  PurchaseService.trackDelivery(mcWb, purWb, offCtx, { PO_ID: rev.po.PO_ID, EXPECTED_DATE: '2026-12-24', ACTUAL_DATE: '2026-12-24', STORE_RECEIPT_ID: 'BHLS-STR-26-00001', DELIVERY_STATUS: 'RECEIVED' });

  const feed = PurchaseService.exportApprovedPoFeedForStore(mcWb, purWb, offCtx);
  assert.strictEqual(feed.interfaceId, 'INT-008');

  const bkp = PurchaseService.createBackupManifest(mcWb, purWb, mgrCtx, 'snap-pur-1');
  assert.strictEqual(bkp.WORKBOOK_CODE, '05_PURCHASE');
});

runTest('PUR-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildWorkbooks('ind.pur@balsons.example');
  const indCtx = { activeEmail: 'ind.pur@balsons.example' };
  MasterControlService.seedBaselineData(ind.mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indCtx, ownerEmail: 'ind.pur@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  PurchaseSchema.seedPurchaseControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  assert.throws(() => PurchaseService.getPurchaseSummary(ind.mcWb, ind.purWb, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');
});

for (const r of results) { console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`); }
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`PUR_TOTAL=${results.length} | PASSED=${results.length - failed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
