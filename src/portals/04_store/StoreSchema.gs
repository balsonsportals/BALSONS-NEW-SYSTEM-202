/**
 * StoreSchema — Portal 04 (04_STORE) Canonical 13-Sheet Schema & Control Seeder
 * Enforces OMD-007 Option A (approved legacy category/item codes preserved cleanly +
 * strict zero-negative-stock enforcement). Seeds 13 BHLS-* ID_CONFIG prefixes (ITM..SAU)
 * and BHLS-APR-00007 (STOCK_ADJUSTMENT) inside 00_MASTER_CONTROL.
 */

var _ErrStSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbStSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var StoreSchema = (function () {
  var PORTAL_ID = 'PORTAL_04';
  var PORTAL_CODE = '04_STORE';
  var SCHEMA_VERSION = '1.0.0';

  var SYSTEM_COLS = [
    'RECORD_STATUS',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY',
    'SOURCE_PORTAL',
    'SCHEMA_VERSION'
  ];

  var STORE_HEADERS = {
    ITEM_MASTER: ['ITEM_ID', 'ITEM_CODE', 'ITEM_NAME', 'CATEGORY_ID', 'UNIT_OF_MEASURE', 'DESCRIPTION', 'ACTIVE_STATUS', 'REORDER_LEVEL', 'DEFAULT_LOCATION_ID'].concat(SYSTEM_COLS),
    CATEGORY_MASTER: ['CATEGORY_ID', 'CATEGORY_CODE', 'CATEGORY_NAME', 'ASSET_CLASS', 'ACTIVE'].concat(SYSTEM_COLS),
    LOCATION_MASTER: ['LOCATION_ID', 'LOCATION_CODE', 'LOCATION_NAME', 'SITE_AREA', 'ACTIVE'].concat(SYSTEM_COLS),
    OPENING_STOCK: ['OPENING_ID', 'FISCAL_YEAR', 'ITEM_ID', 'LOCATION_ID', 'OPENING_QTY', 'UNIT_OF_MEASURE', 'VERIFIED_BY'].concat(SYSTEM_COLS),
    STOCK_RECEIPTS: ['RECEIPT_ID', 'ITEM_ID', 'LOCATION_ID', 'QUANTITY', 'UNIT_OF_MEASURE', 'PO_ID', 'GATE_INWARD_ID', 'CHALLAN_NO', 'RECEIPT_DATE', 'RECEIVED_BY', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    STOCK_ISSUES: ['ISSUE_ID', 'ITEM_ID', 'QUANTITY', 'UNIT_OF_MEASURE', 'ISSUE_TO', 'ISSUE_DATE', 'ISSUED_BY', 'APPROVAL_REFERENCE', 'LOCATION_ID', 'WORK_ORDER_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    STOCK_RETURNS: ['RETURN_ID', 'ORIGINAL_ISSUE_ID', 'ITEM_ID', 'LOCATION_ID', 'QUANTITY', 'CONDITION_STATUS', 'RETURNED_BY', 'RECEIVED_BY', 'RETURN_DATE', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    STOCK_ADJUSTMENTS: ['ADJUSTMENT_ID', 'ITEM_ID', 'LOCATION_ID', 'ADJUSTMENT_TYPE', 'QUANTITY_DELTA', 'REASON', 'RECON_REF_ID', 'APPROVED_BY', 'APPROVED_AT', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    TOOL_REGISTER: ['TOOL_ID', 'TOOL_NAME', 'CATEGORY_ID', 'SERIAL_NUMBER', 'TOOL_STATUS', 'CURRENT_LOCATION', 'PURCHASE_REFERENCE', 'CALIBRATION_DUE_DATE'].concat(SYSTEM_COLS),
    TOOL_ALLOCATION: ['ALLOCATION_ID', 'TOOL_ID', 'EMPLOYEE_ID', 'WORK_ORDER_ID', 'ALLOCATED_FROM', 'EXPECTED_RETURN_DATE', 'ALLOCATION_STATUS', 'ALLOCATED_BY'].concat(SYSTEM_COLS),
    TOOL_ISSUE_RETURN: ['TOOL_TXN_ID', 'TOOL_ID', 'TXN_TYPE', 'EMPLOYEE_ID', 'TXN_TIME', 'HANDLED_BY', 'RETURN_CONDITION', 'INSPECTION_STATUS', 'INSPECTED_BY', 'GATE_MOVEMENT_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    STOCK_RECONCILIATION: ['RECON_ID', 'RECON_DATE', 'ITEM_ID', 'LOCATION_ID', 'SYSTEM_BOOK_QTY', 'PHYSICAL_COUNT_QTY', 'VARIANCE_QTY', 'RECON_STATUS', 'VERIFIED_BY'].concat(SYSTEM_COLS),
    STORE_AUDIT: ['STORE_AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'DELTA_SUMMARY', 'CORRELATION_ID']
  };

  var STORE_ID_CATEGORIES = [
    { ID_CATEGORY: 'ITM', ID_PREFIX: 'BHLS-ITM', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CAT', ID_PREFIX: 'BHLS-CAT', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 4, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'LOC', ID_PREFIX: 'BHLS-LOC', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 4, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'OPS', ID_PREFIX: 'BHLS-OPS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'STR', ID_PREFIX: 'BHLS-STR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'STI', ID_PREFIX: 'BHLS-STI', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'SRT', ID_PREFIX: 'BHLS-SRT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'SAD', ID_PREFIX: 'BHLS-SAD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'TOL', ID_PREFIX: 'BHLS-TOL', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'TAL', ID_PREFIX: 'BHLS-TAL', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'TTX', ID_PREFIX: 'BHLS-TTX', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'SRC', ID_PREFIX: 'BHLS-SRC', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'SAU', ID_PREFIX: 'BHLS-SAU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var STORE_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00007', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'STOCK_ADJUSTMENT', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-009', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  function assertStoreWorkbookStructure(storeWb) {
    if (!storeWb || typeof storeWb.getSheetByName !== 'function') {
      throw _ErrStSch.createAppError('ERR_SYS_CONFIG', 'Invalid 04_STORE workbook reference.');
    }
    var sheetNames = Object.keys(STORE_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = storeWb.getSheetByName(name);
      if (!sh) {
        throw _ErrStSch.createAppError('ERR_SYS_CONFIG', 'Missing required 04_STORE sheet: ' + name);
      }
      var headers = _DbStSch.readSheetAsObjects(sh).headers;
      _DbStSch.assertHeaders(headers, STORE_HEADERS[name]);
    }
    return true;
  }

  /**
   * Idempotently seeds Portal 04 BHLS-* ID_CONFIG prefixes & BHLS-APR-00007 inside 00_MASTER_CONTROL.
   */
  function seedStoreControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) {
        throw _ErrStSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName);
      }
      var existing = _DbStSch.readSheetAsObjects(sheet).rows;
      var seen = {};
      for (var i = 0; i < existing.length; i++) {
        seen[String(existing[i][pkCol] || '').trim()] = true;
      }
      var inserted = 0;
      for (var j = 0; j < rows.length; j++) {
        if (!seen[String(rows[j][pkCol])]) {
          var fullRow = Object.assign({}, rows[j], {
            RECORD_STATUS: 'ACTIVE',
            CREATED_AT: nowIso,
            CREATED_BY: actor,
            UPDATED_AT: nowIso,
            UPDATED_BY: actor,
            SOURCE_PORTAL: PORTAL_ID,
            SCHEMA_VERSION: SCHEMA_VERSION
          });
          _DbStSch.appendRowVerified(sheet, fullRow, pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', STORE_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', STORE_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    STORE_HEADERS: STORE_HEADERS,
    STORE_ID_CATEGORIES: STORE_ID_CATEGORIES,
    STORE_APPROVAL_RULES: STORE_APPROVAL_RULES,
    assertStoreWorkbookStructure: assertStoreWorkbookStructure,
    seedStoreControlMetadata: seedStoreControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { StoreSchema: StoreSchema };
}
