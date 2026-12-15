/**
 * Phase 4 Portal 04 (04_STORE) Functional, Segregation, OMD-007 Negative-Stock Block,
 * Tool Custody/Inspection & Independent Verification Suite (Doc07 Step F & Step G).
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
const storeDir = path.join(rootDir, 'src', 'portals', '04_store');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const mockCtrl = installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_04_STORE_ID: 'qa-store-wb' },
  sessionEmail: 'storeop@balsons.example'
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
const { BackupService } = require(path.join(coreDir, 'BackupService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));
const { StoreSchema } = require(path.join(storeDir, 'StoreSchema.gs'));
const { StoreService } = require(path.join(storeDir, 'StoreService.gs'));

function buildMcAndStoreWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const storeSheets = {};
  for (const [name, headers] of Object.entries(StoreSchema.STORE_HEADERS)) {
    storeSheets[name] = createMockSheet(name, headers, []);
  }
  const storeWb = createMockWorkbook(storeSheets);
  storeWb.getOwner = () => ({ getEmail: () => ownerEmail });

  return { mcWb, storeWb };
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
runTest('ST-STAT-01', 'Step F/Static', () => {
  for (const f of ['StoreSchema.gs', 'StoreService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(storeDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\.(addEditor|addViewer|setSharing)\s*\(/.test(code), 'Disallowed Drive ACL call in ' + f);
  }
  assert.strictEqual(Object.keys(StoreSchema.STORE_HEADERS).length, 13);
  assert.strictEqual(StoreSchema.STORE_HEADERS.STORE_AUDIT.length, 8);
  assert.strictEqual(StoreSchema.STORE_ID_CATEGORIES.length, 13);
  for (const c of StoreSchema.STORE_ID_CATEGORIES) {
    assert(c.ID_PREFIX.startsWith('BHLS-'), 'ID prefix must use BHLS');
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(storeDir, 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifest.timeZone, 'Asia/Kolkata');
  assert.strictEqual(manifest.runtimeVersion, 'V8');
  assert(!manifest.oauthScopes.some(s => s.includes('drive')), 'Drive OAuth scope prohibited');
});

runTest('ST-STAT-02', 'Step F/UI', () => {
  const sidebar = fs.readFileSync(path.join(storeDir, 'StoreSidebar.html'), 'utf8');
  const dialog = fs.readFileSync(path.join(storeDir, 'StoreApprovalDialog.html'), 'utf8');
  for (const id of ['btn-refresh-st', 'btn-save-cat', 'btn-save-item', 'btn-stock-receipt', 'btn-stock-issue', 'btn-tool-issue', 'btn-tool-return', 'btn-record-recon', 'btn-st-search']) {
    assert(sidebar.includes(id), 'Missing handler for ' + id);
  }
  for (const id of ['btn-adj-decide', 'btn-tool-clear']) {
    assert(dialog.includes(id), 'Missing dialog handler ' + id);
  }
  assert.strictEqual((sidebar.match(/<option value="">--/g) || []).length, 4);
  assert.strictEqual((dialog.match(/<option value="">--/g) || []).length, 2);
  assert(sidebar.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  assert(dialog.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
  assert(!/Crane\s+Rental|Crane\s+Supplier/i.test(sidebar + dialog));
  assert(!/id="st-current-balance-edit"/i.test(sidebar), 'Stock balance must be derived server-side');
});

// ---------- SHARED TEST WORKBOOK SETUP ----------
const { mcWb, storeWb } = buildMcAndStoreWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const opCtx = { activeEmail: 'storeop@balsons.example' };
const mgrCtx = { activeEmail: 'storemgr@balsons.example' };
const purCtx = { activeEmail: 'purmgr@balsons.example' };

const hrEmployees = [
  { EMPLOYEE_ID: 'BHLS-EMP-00001', EMPLOYEE_NAME: 'Kiran Das', EMPLOYMENT_STATUS: 'ACTIVE' },
  { EMPLOYEE_ID: 'BHLS-EMP-00099', EMPLOYEE_NAME: 'Ex Worker', EMPLOYMENT_STATUS: 'TERMINATED' }
];

runTest('ST-FUNC-01', 'Step F/Seed&StructureCheck', () => {
  assert.strictEqual(StoreSchema.assertStoreWorkbookStructure(storeWb), true);
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'BALSONS Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });

  const s1 = StoreSchema.seedStoreControlMetadata(mcWb, 'BHLS-USR-00001');
  const s2 = StoreSchema.seedStoreControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(s1.ID_CONFIG, 13);
  assert.strictEqual(s1.APPROVAL_MATRIX, 1);
  assert.strictEqual(s2.ID_CONFIG, 0);
  assert.strictEqual(s2.APPROVAL_MATRIX, 0);

  const opUsr = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'storeop@balsons.example', DISPLAY_NAME: 'Store Operator', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_04'
  });
  const mgrUsr = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'storemgr@balsons.example', DISPLAY_NAME: 'Store Manager', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_04'
  });
  const purUsr = MasterControlService.registerUser(mcWb, ownerCtx, {
    GOOGLE_EMAIL: 'purmgr@balsons.example', DISPLAY_NAME: 'Purchase Manager', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_05'
  });

  // Note: BHLS-GRP-006 = GRP_STORE, BHLS-GRP-007 = GRP_PURCHASE
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: opUsr.USER_ID, GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: mgrUsr.USER_ID, GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: purUsr.USER_ID, GROUP_ID: 'BHLS-GRP-007', EFFECTIVE_FROM: '2026-01-01' });

  // Store permissions for Operator (no APPROVE/ADMINISTER) and Manager (full)
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-010', PORTAL_ID: 'PORTAL_04', MODULE_NAME: 'CATEGORY_MASTER',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true
  });
  for (const mod of ['LOCATION_MASTER', 'ITEM_MASTER', 'OPENING_STOCK', 'STOCK_RECEIPTS', 'STOCK_ISSUES', 'STOCK_RETURNS', 'STOCK_ADJUSTMENTS', 'TOOL_REGISTER', 'TOOL_ALLOCATION', 'TOOL_ISSUE_RETURN', 'STOCK_RECONCILIATION', 'ITEM_CATALOG_FEED']) {
    MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
      GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-009', PORTAL_ID: 'PORTAL_04', MODULE_NAME: mod,
      CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
    });
  }
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-007', ROLE_ID: 'BHLS-ROL-011', PORTAL_ID: 'PORTAL_04', MODULE_NAME: 'ITEM_CATALOG_FEED',
    CAN_VIEW: true
  });

  // Negative check on incomplete workbook
  const broken = createMockWorkbook({});
  assert.throws(() => StoreSchema.assertStoreWorkbookStructure(broken), e => e.code === 'ERR_SYS_CONFIG');
});

runTest('ST-FUNC-02', 'Step F/PurchaseVsStoreSegregation', () => {
  // Assigning Purchase user into GRP_STORE must fail closed (SEC-05)
  const purUser = DatabaseService.readSheetAsObjects(mcWb.getSheetByName('USERS')).rows.find(u => u.GOOGLE_EMAIL === 'purmgr@balsons.example');
  assert.throws(() => MasterControlService.assignGroupMember(mcWb, ownerCtx, {
    USER_ID: purUser.USER_ID, GROUP_ID: 'BHLS-GRP-006', EFFECTIVE_FROM: '2026-01-01'
  }), e => e.code === 'ERR_PERM_SEGREGATION_VIOLATION');

  // Even if someone granted STOCK_ADJUSTMENTS to GRP_PURCHASE, StoreService explicitly blocks GRP_PURCHASE from Store custody/adjustments
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-007', ROLE_ID: 'BHLS-ROL-011', PORTAL_ID: 'PORTAL_04', MODULE_NAME: 'ITEM_MASTER',
    CAN_CREATE: true, CAN_VIEW: true
  });
  assert.throws(() => StoreService.createItem(mcWb, storeWb, purCtx, {
    ITEM_CODE: 'BAD-PUR', ITEM_NAME: 'Blocked Item', CATEGORY_ID: 'BHLS-CAT-0001', UNIT_OF_MEASURE: 'NOS', ACTIVE_STATUS: true
  }), e => e.code === 'ERR_PERM_SEGREGATION_VIOLATION');
});

let catId, locId, itemId;
runTest('ST-FUNC-03', 'Step F/Omd007LegacyCodesAndUom', () => {
  const cat = StoreService.createCategory(mcWb, storeWb, opCtx, {
    CATEGORY_CODE: 'HYD-SPARE', CATEGORY_NAME: 'Hydraulic Spares', ASSET_CLASS: 'SPARE_PART', ACTIVE: true
  });
  catId = cat.CATEGORY_ID;
  assert.strictEqual(catId, 'BHLS-CAT-0001');
  assert.strictEqual(cat.CATEGORY_CODE, 'HYD-SPARE');
  assert.throws(() => StoreService.createCategory(mcWb, storeWb, opCtx, {
    CATEGORY_CODE: 'HYD-SPARE', CATEGORY_NAME: 'Dup', ASSET_CLASS: 'TOOL', ACTIVE: true
  }), e => e.code === 'ERR_VAL_UNIQUE_ID');

  const toolCat = StoreService.createCategory(mcWb, storeWb, opCtx, {
    CATEGORY_CODE: 'HYD-TOOLS', CATEGORY_NAME: 'Heavy Torque Tools', ASSET_CLASS: 'TOOL', ACTIVE: true
  });
  assert.strictEqual(toolCat.CATEGORY_ID, 'BHLS-CAT-0002');

  const loc = StoreService.createLocation(mcWb, storeWb, mgrCtx, {
    LOCATION_CODE: 'RACK-A1', LOCATION_NAME: 'Hydraulic Rack A1', SITE_AREA: 'JTRWF Main Store', ACTIVE: true
  });
  locId = loc.LOCATION_ID;
  assert.strictEqual(locId, 'BHLS-LOC-0001');

  // Invalid UOM rejected
  assert.throws(() => StoreService.createItem(mcWb, storeWb, mgrCtx, {
    ITEM_CODE: 'BELT-999', ITEM_NAME: 'Invalid Unit Item', CATEGORY_ID: catId, UNIT_OF_MEASURE: 'TON', ACTIVE_STATUS: true
  }), e => e.code === 'ERR_VAL_ENUM');

  const item = StoreService.createItem(mcWb, storeWb, mgrCtx, {
    ITEM_CODE: 'HOSE-25MM', ITEM_NAME: 'Hydraulic High Pressure Hose', CATEGORY_ID: catId, UNIT_OF_MEASURE: 'MTR',
    ACTIVE_STATUS: true, REORDER_LEVEL: 10, DEFAULT_LOCATION_ID: locId
  });
  itemId = item.ITEM_ID;
  assert.strictEqual(itemId, 'BHLS-ITM-00001');

  // Duplicate approved legacy item code rejected
  assert.throws(() => StoreService.createItem(mcWb, storeWb, mgrCtx, {
    ITEM_CODE: 'HOSE-25MM', ITEM_NAME: 'Duplicate Code', CATEGORY_ID: catId, UNIT_OF_MEASURE: 'MTR', ACTIVE_STATUS: true
  }), e => e.code === 'ERR_VAL_UNIQUE_ID');
});

let issueId;
runTest('ST-FUNC-04', 'Step F/ZeroNegativeStockAndInt004', () => {
  // Mismatched UOM blocked
  assert.throws(() => StoreService.recordOpeningStock(mcWb, storeWb, mgrCtx, {
    FISCAL_YEAR: '2026-27', ITEM_ID: itemId, LOCATION_ID: locId, OPENING_QTY: 10, UNIT_OF_MEASURE: 'NOS'
  }), e => e.code === 'ERR_VAL_ENUM');

  const ops = StoreService.recordOpeningStock(mcWb, storeWb, mgrCtx, {
    FISCAL_YEAR: '2026-27', ITEM_ID: itemId, LOCATION_ID: locId, OPENING_QTY: 10, UNIT_OF_MEASURE: 'MTR'
  });
  assert.strictEqual(ops.OPENING_ID, 'BHLS-OPS-26-00001');

  // Duplicate opening blocked
  assert.throws(() => StoreService.recordOpeningStock(mcWb, storeWb, mgrCtx, {
    FISCAL_YEAR: '2026-27', ITEM_ID: itemId, LOCATION_ID: locId, OPENING_QTY: 5, UNIT_OF_MEASURE: 'MTR'
  }), e => e.code === 'ERR_DUP_TXN');

  const r1 = StoreService.recordStockReceipt(mcWb, storeWb, mgrCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 15, UNIT_OF_MEASURE: 'MTR', CHALLAN_NO: 'CH-101', RECEIPT_DATE: '2026-12-14T10:00:00.000Z', IDEMPOTENCY_KEY: 'rcpt-1'
  });
  // Idempotent replay returns exact same RECEIPT_ID without inflating balance
  const rDup = StoreService.recordStockReceipt(mcWb, storeWb, mgrCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 15, UNIT_OF_MEASURE: 'MTR', CHALLAN_NO: 'CH-101', RECEIPT_DATE: '2026-12-14T10:00:00.000Z', IDEMPOTENCY_KEY: 'rcpt-1'
  });
  assert.strictEqual(rDup.RECEIPT_ID, r1.RECEIPT_ID);
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 25);

  // OMD-007 Option A: Issue > available (25 < 30) MUST FAIL CLOSED
  assert.throws(() => StoreService.recordStockIssue(mcWb, storeWb, mgrCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 30, UNIT_OF_MEASURE: 'MTR', ISSUE_TO: 'BHLS-EMP-00001',
    ISSUE_DATE: '2026-12-14T11:00:00.000Z', IDEMPOTENCY_KEY: 'iss-fail'
  }, { hrEmployees }), e => e.code === 'ERR_VAL_RANGE');

  // INT-004 Fail-Closed HR check blocks terminated worker
  assert.throws(() => StoreService.recordStockIssue(mcWb, storeWb, mgrCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 5, UNIT_OF_MEASURE: 'MTR', ISSUE_TO: 'BHLS-EMP-00099',
    ISSUE_DATE: '2026-12-14T11:05:00.000Z', IDEMPOTENCY_KEY: 'iss-term'
  }, { hrEmployees }), e => e.code === 'ERR_SYNC_SOURCE_UNVERIFIED');

  // Valid issue 18 -> balance = 7
  const iss = StoreService.recordStockIssue(mcWb, storeWb, mgrCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 18, UNIT_OF_MEASURE: 'MTR', ISSUE_TO: 'BHLS-EMP-00001',
    ISSUE_DATE: '2026-12-14T11:10:00.000Z', WORK_ORDER_ID: 'BHLS-WO-26-00001', IDEMPOTENCY_KEY: 'iss-1'
  }, { hrEmployees });
  issueId = iss.ISSUE_ID;
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 7);

  // Damaged return does NOT increment usable balance
  StoreService.recordStockReturn(mcWb, storeWb, mgrCtx, {
    ORIGINAL_ISSUE_ID: issueId, ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 2, CONDITION_STATUS: 'DAMAGED',
    RETURNED_BY: 'BHLS-EMP-00001', RETURN_DATE: '2026-12-14T12:00:00.000Z', IDEMPOTENCY_KEY: 'ret-dmg-1'
  }, { hrEmployees });
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 7);

  // Usable return increments usable balance (7 + 3 = 10)
  StoreService.recordStockReturn(mcWb, storeWb, mgrCtx, {
    ORIGINAL_ISSUE_ID: issueId, ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 3, CONDITION_STATUS: 'USABLE',
    RETURNED_BY: 'BHLS-EMP-00001', RETURN_DATE: '2026-12-14T12:05:00.000Z', IDEMPOTENCY_KEY: 'ret-ok-1'
  }, { hrEmployees });
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 10);

  // Returning more than original issued balance (2+3+15 > 18) rejected
  assert.throws(() => StoreService.recordStockReturn(mcWb, storeWb, mgrCtx, {
    ORIGINAL_ISSUE_ID: issueId, ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 15, CONDITION_STATUS: 'USABLE',
    RETURNED_BY: 'BHLS-EMP-00001', RETURN_DATE: '2026-12-14T12:10:00.000Z', IDEMPOTENCY_KEY: 'ret-over'
  }, { hrEmployees }), e => e.code === 'ERR_VAL_RANGE');
});

runTest('ST-FUNC-05', 'Step F/DualControlAdjAndRaceNegativeBlock', () => {
  // Give operator STOCK_ADJUSTMENTS view/submit (no approve) to test dual-control cleanly
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-010', PORTAL_ID: 'PORTAL_04', MODULE_NAME: 'STOCK_ADJUSTMENTS',
    CAN_VIEW: true, CAN_CREATE: true, CAN_SUBMIT: true
  });

  // Positive delta rejected on DECREASE
  assert.throws(() => StoreService.submitStockAdjustment(mcWb, storeWb, opCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, ADJUSTMENT_TYPE: 'DECREASE', QUANTITY_DELTA: 2, REASON: 'Bad sign', IDEMPOTENCY_KEY: 'adj-sign'
  }), e => e.code === 'ERR_VAL_RANGE');

  // Operator submits -4 decrease while balance=10 -> stays pending (balance remains 10)
  const pendingAdj = StoreService.submitStockAdjustment(mcWb, storeWb, opCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, ADJUSTMENT_TYPE: 'DECREASE', QUANTITY_DELTA: -4, REASON: 'Leakage trim', IDEMPOTENCY_KEY: 'adj-1'
  });
  assert.strictEqual(pendingAdj.RECORD_STATUS, 'INACTIVE');
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 10);

  // Self-approval blocked
  assert.throws(() => StoreService.approveStockAdjustment(mcWb, storeWb, opCtx, {
    ADJUSTMENT_ID: pendingAdj.ADJUSTMENT_ID, DECISION: 'APPROVED', REASON: 'Self try'
  }), e => e.code === 'ERR_PERM_SELF_APPROVAL');

  // Simulate concurrent issue consuming 7 units -> balance becomes 3
  StoreService.recordStockIssue(mcWb, storeWb, mgrCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, QUANTITY: 7, UNIT_OF_MEASURE: 'MTR', ISSUE_TO: 'BHLS-EMP-00001',
    ISSUE_DATE: '2026-12-14T13:00:00.000Z', IDEMPOTENCY_KEY: 'iss-concurrent'
  }, { hrEmployees });
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 3);

  // Approving -4 when live balance is 3 MUST FAIL CLOSED inside lock (3 - 4 = -1 < 0)
  assert.throws(() => StoreService.approveStockAdjustment(mcWb, storeWb, mgrCtx, {
    ADJUSTMENT_ID: pendingAdj.ADJUSTMENT_ID, DECISION: 'APPROVED', REASON: 'Mgr approve'
  }), e => e.code === 'ERR_VAL_RANGE');

  // Valid -2 adjustment succeeds -> balance = 1
  const validAdj = StoreService.submitStockAdjustment(mcWb, storeWb, opCtx, {
    ITEM_ID: itemId, LOCATION_ID: locId, ADJUSTMENT_TYPE: 'DAMAGE_WRITE_OFF', QUANTITY_DELTA: -2, REASON: 'End trim', IDEMPOTENCY_KEY: 'adj-2'
  });
  const approved = StoreService.approveStockAdjustment(mcWb, storeWb, mgrCtx, {
    ADJUSTMENT_ID: validAdj.ADJUSTMENT_ID, DECISION: 'APPROVED', REASON: 'Verified variance'
  });
  assert.strictEqual(approved.RECORD_STATUS, 'ACTIVE');
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 1);
});

let toolId;
runTest('ST-FUNC-06', 'Step F/ToolLifecycleAndReturnInspection', () => {
  const tool = StoreService.registerTool(mcWb, storeWb, mgrCtx, {
    TOOL_NAME: 'Hydraulic Torque Wrench 2000Nm', CATEGORY_ID: 'BHLS-CAT-0002', SERIAL_NUMBER: 'HTW-9988', CURRENT_LOCATION: locId, CALIBRATION_DUE_DATE: '2027-06-30'
  });
  toolId = tool.TOOL_ID;
  assert.strictEqual(toolId, 'BHLS-TOL-00001');

  assert.throws(() => StoreService.registerTool(mcWb, storeWb, mgrCtx, {
    TOOL_NAME: 'Dup Serial Tool', CATEGORY_ID: 'BHLS-CAT-0002', SERIAL_NUMBER: 'HTW-9988', CURRENT_LOCATION: locId
  }), e => e.code === 'ERR_VAL_UNIQUE_ID');

  const alloc = StoreService.allocateTool(mcWb, storeWb, mgrCtx, {
    TOOL_ID: toolId, EMPLOYEE_ID: 'BHLS-EMP-00001', ALLOCATED_FROM: '2026-12-14', EXPECTED_RETURN_DATE: '2026-12-20'
  }, { hrEmployees });
  assert.strictEqual(alloc.ALLOCATION_ID, 'BHLS-TAL-26-00001');

  const issueTxn = StoreService.issueTool(mcWb, storeWb, mgrCtx, {
    TOOL_ID: toolId, EMPLOYEE_ID: 'BHLS-EMP-00001', TXN_TIME: '2026-12-14T14:00:00.000Z', IDEMPOTENCY_KEY: 'tl-iss-1'
  }, { hrEmployees });
  assert.strictEqual(issueTxn.TOOL_TXN_ID, 'BHLS-TTX-26-00001');

  // Double issue blocked
  assert.throws(() => StoreService.issueTool(mcWb, storeWb, mgrCtx, {
    TOOL_ID: toolId, EMPLOYEE_ID: 'BHLS-EMP-00001', TXN_TIME: '2026-12-14T14:05:00.000Z', IDEMPOTENCY_KEY: 'tl-iss-dup'
  }, { hrEmployees }), e => e.code === 'ERR_VAL_STATE');

  // Return DAMAGED + FAILED_REPAIR -> UNDER_REPAIR (blocks re-issue)
  const retDamaged = StoreService.returnTool(mcWb, storeWb, mgrCtx, {
    TOOL_ID: toolId, EMPLOYEE_ID: 'BHLS-EMP-00001', TXN_TIME: '2026-12-14T15:00:00.000Z',
    RETURN_CONDITION: 'DAMAGED', INSPECTION_STATUS: 'FAILED_REPAIR', INSPECTED_BY: 'BHLS-USR-00003', IDEMPOTENCY_KEY: 'tl-ret-1'
  }, { hrEmployees });
  assert.strictEqual(retDamaged.toolStatus, 'UNDER_REPAIR');

  assert.throws(() => StoreService.issueTool(mcWb, storeWb, mgrCtx, {
    TOOL_ID: toolId, EMPLOYEE_ID: 'BHLS-EMP-00001', TXN_TIME: '2026-12-14T15:05:00.000Z', IDEMPOTENCY_KEY: 'tl-iss-repair'
  }, { hrEmployees }), e => e.code === 'ERR_VAL_STATE');

  // Complete inspection -> AVAILABLE
  const cleared = StoreService.completeToolInspection(mcWb, storeWb, mgrCtx, {
    TOOL_ID: toolId, TARGET_STATUS: 'AVAILABLE', CURRENT_LOCATION: locId
  });
  assert.strictEqual(cleared.TOOL_STATUS, 'AVAILABLE');
});

runTest('ST-FUNC-07', 'Step F/ReconSearchInt007FeedAndBackup', () => {
  // Book qty = 1, Physical = 0 -> VARIANCE_OPEN (-1) without mutating ledger
  const recon = StoreService.recordStockReconciliation(mcWb, storeWb, mgrCtx, {
    RECON_DATE: '2026-12-14', ITEM_ID: itemId, LOCATION_ID: locId, PHYSICAL_COUNT_QTY: 0
  });
  assert.strictEqual(recon.SYSTEM_BOOK_QTY, 1);
  assert.strictEqual(recon.VARIANCE_QTY, -1);
  assert.strictEqual(recon.RECON_STATUS, 'VARIANCE_OPEN');
  assert.strictEqual(StoreService.computeLedgerBalance(storeWb, itemId, locId), 1);

  const search = StoreService.searchItemsAndTools(mcWb, storeWb, mgrCtx, 'HOSE');
  assert.strictEqual(search.items.length, 1);
  assert.strictEqual(search.items[0].AVAILABLE_QTY, 1);

  // INT-007 feed readable by Purchase Manager (catalog + qty + low-stock only)
  const feed = StoreService.exportPurchaseCatalogFeed(mcWb, storeWb, purCtx);
  assert.strictEqual(feed.interfaceId, 'INT-007');
  assert.strictEqual(feed.items[0].ITEM_CODE, 'HOSE-25MM');
  assert.strictEqual(feed.items[0].LOW_STOCK, true);

  const sum = StoreService.getStoreSummary(mcWb, storeWb, mgrCtx);
  assert.strictEqual(sum.metrics.activeItems, 1);
  assert.strictEqual(sum.metrics.lowStockItems, 1);

  const bkp = StoreService.createBackupManifest(mcWb, storeWb, mgrCtx, 'snap-st-01');
  assert.strictEqual(bkp.WORKBOOK_CODE, '04_STORE');
  assert.strictEqual(bkp.RESTORE_VERIFICATION_STATUS, 'RESTORE_UNTESTED');
});

runTest('ST-FUNC-08', 'Step F/CodeGsRpcWrappers', () => {
  const codeSrc = fs.readFileSync(path.join(storeDir, 'Code.gs'), 'utf8');
  const sandbox = {
    ErrorService, ConfigService, DatabaseService, StoreService,
    SpreadsheetApp: globalThis.SpreadsheetApp,
    PropertiesService: globalThis.PropertiesService,
    HtmlService: { createTemplateFromFile: () => ({ evaluate: () => ({ setTitle: () => ({ setWidth: () => ({}) }), setWidth: () => ({ setHeight: () => ({}) }) }) }) }
  };
  vm.createContext(sandbox);
  vm.runInContext(codeSrc, sandbox);

  const origOpenById = globalThis.SpreadsheetApp.openById;
  const origGetActive = globalThis.SpreadsheetApp.getActiveSpreadsheet;
  try {
    globalThis.SpreadsheetApp.openById = (id) => (id === 'qa-mc-wb' ? mcWb : storeWb);
    globalThis.SpreadsheetApp.getActiveSpreadsheet = () => storeWb;

    mockCtrl.setSessionEmail('storemgr@balsons.example');
    const okRes = sandbox.storeApi_getStoreSummary();
    assert.strictEqual(okRes.ok, true);
    assert.strictEqual(okRes.data.metrics.activeItems, 1);

    mockCtrl.setSessionEmail('purmgr@balsons.example');
    const purIssueDenied = sandbox.storeApi_recordStockIssue({ ITEM_ID: itemId });
    assert.strictEqual(purIssueDenied.ok, false);
    assert.strictEqual(purIssueDenied.code, 'ERR_PERM_DENIED');

    const purItemDenied = sandbox.storeApi_createItem({ ITEM_CODE: 'BLK', ITEM_NAME: 'Blocked', CATEGORY_ID: catId, UNIT_OF_MEASURE: 'MTR', ACTIVE_STATUS: true });
    assert.strictEqual(purItemDenied.ok, false);
    assert.strictEqual(purItemDenied.code, 'ERR_PERM_SEGREGATION_VIOLATION');

    mockCtrl.setSessionEmail('rogue@external.example');
    const rogue = sandbox.storeApi_getStoreSummary();
    assert.strictEqual(rogue.ok, false);
    assert.strictEqual(rogue.code, 'ERR_AUTH_USER_NOT_REGISTERED');
  } finally {
    globalThis.SpreadsheetApp.openById = origOpenById;
    globalThis.SpreadsheetApp.getActiveSpreadsheet = origGetActive;
    mockCtrl.setSessionEmail('storeop@balsons.example');
  }
});

// ---------- INDEPENDENT VERIFICATION ON FRESH ISOLATED DATASET ----------
runTest('ST-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildMcAndStoreWorkbooks('ind.store@balsons.example');
  const indCtx = { activeEmail: 'ind.store@balsons.example' };
  MasterControlService.seedBaselineData(ind.mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indCtx, ownerEmail: 'ind.store@balsons.example', displayName: 'Independent Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  StoreSchema.seedStoreControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  MasterControlService.grantPortalPermission(ind.mcWb, indCtx, {
    GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_04', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });

  // Blank identity fail-closed
  assert.throws(() => StoreService.getStoreSummary(ind.mcWb, ind.storeWb, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');

  const c = StoreService.createCategory(ind.mcWb, ind.storeWb, indCtx, { CATEGORY_CODE: 'PPE-GEN', CATEGORY_NAME: 'PPE', ASSET_CLASS: 'PPE', ACTIVE: true });
  const l = StoreService.createLocation(ind.mcWb, ind.storeWb, indCtx, { LOCATION_CODE: 'BIN-1', LOCATION_NAME: 'PPE Bin', SITE_AREA: 'Site', ACTIVE: true });
  const it = StoreService.createItem(ind.mcWb, ind.storeWb, indCtx, { ITEM_CODE: 'HELM-01', ITEM_NAME: 'Safety Helmet', CATEGORY_ID: c.CATEGORY_ID, UNIT_OF_MEASURE: 'NOS', ACTIVE_STATUS: true });

  // Issue from zero stock strictly blocked even on clean slate
  assert.throws(() => StoreService.recordStockIssue(ind.mcWb, ind.storeWb, indCtx, {
    ITEM_ID: it.ITEM_ID, LOCATION_ID: l.LOCATION_ID, QUANTITY: 1, UNIT_OF_MEASURE: 'NOS', ISSUE_TO: 'BHLS-EMP-00001',
    ISSUE_DATE: '2026-12-14T16:00:00.000Z', IDEMPOTENCY_KEY: 'ind-neg'
  }), e => e.code === 'ERR_VAL_RANGE');

  const sauRows = DatabaseService.readSheetAsObjects(ind.storeWb.getSheetByName('STORE_AUDIT')).rows;
  assert(sauRows.length >= 3);
  assert(sauRows.every(r => r.STORE_AUDIT_ID.startsWith('BHLS-SAU-')));
});

for (const r of results) {
  console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`);
}
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`ST_TOTAL=${results.length} | PASSED=${results.length - failed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
