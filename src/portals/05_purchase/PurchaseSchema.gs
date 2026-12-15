/**
 * PurchaseSchema — Portal 05 (05_PURCHASE) Canonical 11-Sheet Schema & Control Seeder
 * Implements all 11 Phase 2 approved sheets for 05_PURCHASE (CONFIDENTIAL domain),
 * hard Store != Purchase segregation boundaries, 11 BHLS-* ID_CONFIG prefixes (VND..PUU),
 * and BHLS-APR-00008..00010 inside 00_MASTER_CONTROL.
 */

var _ErrPurSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbPurSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var PurchaseSchema = (function () {
  var PORTAL_ID = 'PORTAL_05';
  var PORTAL_CODE = '05_PURCHASE';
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

  var PURCHASE_HEADERS = {
    VENDOR_MASTER: ['VENDOR_ID', 'VENDOR_NAME', 'GSTIN', 'CONTACT_PERSON', 'CONTACT_PHONE', 'CONTACT_EMAIL', 'ADDRESS', 'VENDOR_CATEGORY', 'VENDOR_STATUS'].concat(SYSTEM_COLS),
    PURCHASE_REQUESTS: ['PR_ID', 'REQUEST_DATE', 'REQUESTED_BY', 'DEPARTMENT_ID', 'PURPOSE', 'PRIORITY', 'PR_STATUS', 'APPROVAL_REFERENCE', 'REQUIRED_BY_DATE', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    PR_ITEMS: ['PR_ITEM_ID', 'PR_ID', 'ITEM_ID', 'DESCRIPTION', 'QUANTITY', 'UNIT_OF_MEASURE', 'ESTIMATED_UNIT_COST'].concat(SYSTEM_COLS),
    QUOTATION_REGISTER: ['QUOTATION_ID', 'PR_ID', 'VENDOR_ID', 'VENDOR_QUOTE_REF', 'QUOTE_DATE', 'VALID_UNTIL', 'TOTAL_AMOUNT', 'DRIVE_FILE_ID', 'QUOTE_STATUS'].concat(SYSTEM_COLS),
    QUOTATION_ITEMS: ['QUOTATION_ITEM_ID', 'QUOTATION_ID', 'PR_ITEM_ID', 'ITEM_ID', 'QUANTITY', 'UNIT_RATE', 'TAX_RATE', 'LINE_TOTAL'].concat(SYSTEM_COLS),
    COMPARATIVE_STATEMENT: ['CS_ID', 'PR_ID', 'QUOTATION_IDS_JSON', 'RECOMMENDED_QUOTATION_ID', 'SELECTION_JUSTIFICATION', 'CS_STATUS', 'APPROVED_BY'].concat(SYSTEM_COLS),
    PURCHASE_ORDERS: ['PO_ID', 'REVISION_NO', 'PARENT_PO_ID', 'PR_ID', 'CS_ID', 'VENDOR_ID', 'PO_DATE', 'EXPECTED_DELIVERY_DATE', 'TOTAL_VALUE', 'PO_STATUS', 'APPROVED_BY', 'APPROVED_AT', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    PO_ITEMS: ['PO_ITEM_ID', 'PO_ID', 'ITEM_ID', 'DESCRIPTION', 'QUANTITY', 'UNIT_RATE', 'TAX_RATE', 'LINE_TOTAL', 'UNIT_OF_MEASURE', 'DELIVERED_QTY'].concat(SYSTEM_COLS),
    DELIVERY_TRACKER: ['DELIVERY_ID', 'PO_ID', 'EXPECTED_DATE', 'ACTUAL_DATE', 'GATE_INWARD_ID', 'STORE_RECEIPT_ID', 'DELIVERY_STATUS'].concat(SYSTEM_COLS),
    PURCHASE_APPROVALS: ['PUR_APPROVAL_ID', 'ENTITY_TYPE', 'ENTITY_ID', 'INITIATING_USER', 'APPROVING_USER', 'DECISION', 'DECISION_TIME', 'REASON'].concat(SYSTEM_COLS),
    PURCHASE_AUDIT: ['PUR_AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'SUMMARY', 'CORRELATION_ID']
  };

  var PURCHASE_ID_CATEGORIES = [
    { ID_CATEGORY: 'VND', ID_PREFIX: 'BHLS-VND', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 4, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PR', ID_PREFIX: 'BHLS-PR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PRI', ID_PREFIX: 'BHLS-PRI', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'QTN', ID_PREFIX: 'BHLS-QTN', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'QTI', ID_PREFIX: 'BHLS-QTI', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CS', ID_PREFIX: 'BHLS-CS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PO', ID_PREFIX: 'BHLS-PO', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'POI', ID_PREFIX: 'BHLS-POI', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DLV', ID_PREFIX: 'BHLS-DLV', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PUA', ID_PREFIX: 'BHLS-PUA', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PUU', ID_PREFIX: 'BHLS-PUU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var PURCHASE_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00008', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'PR_APPROVAL', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-011', DISALLOW_SELF_APPROVAL: true, ACTIVE: true },
    { RULE_ID: 'BHLS-APR-00009', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'CS_AND_PO_APPROVAL', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-011', DISALLOW_SELF_APPROVAL: true, ACTIVE: true },
    { RULE_ID: 'BHLS-APR-00010', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'CS_AND_PO_APPROVAL', STEP_ORDER: 2, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-002', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  var REQUIRED_PURCHASE_CONFIG_KEYS = [
    'PURCHASE_THREE_QUOTE_THRESHOLD',
    'PURCHASE_TIER2_THRESHOLD'
  ];

  function assertPurchaseWorkbookStructure(purWb) {
    if (!purWb || typeof purWb.getSheetByName !== 'function') {
      throw _ErrPurSch.createAppError('ERR_SYS_CONFIG', 'Invalid 05_PURCHASE workbook reference.');
    }
    var sheetNames = Object.keys(PURCHASE_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = purWb.getSheetByName(name);
      if (!sh) {
        throw _ErrPurSch.createAppError('ERR_SYS_CONFIG', 'Missing required 05_PURCHASE sheet: ' + name);
      }
      var headers = _DbPurSch.readSheetAsObjects(sh).headers;
      _DbPurSch.assertHeaders(headers, PURCHASE_HEADERS[name]);
    }
    return true;
  }

  function seedPurchaseControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) {
        throw _ErrPurSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName);
      }
      var existing = _DbPurSch.readSheetAsObjects(sheet).rows;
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
          _DbPurSch.appendRowVerified(sheet, fullRow, pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', PURCHASE_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', PURCHASE_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    PURCHASE_HEADERS: PURCHASE_HEADERS,
    PURCHASE_ID_CATEGORIES: PURCHASE_ID_CATEGORIES,
    PURCHASE_APPROVAL_RULES: PURCHASE_APPROVAL_RULES,
    REQUIRED_PURCHASE_CONFIG_KEYS: REQUIRED_PURCHASE_CONFIG_KEYS,
    assertPurchaseWorkbookStructure: assertPurchaseWorkbookStructure,
    seedPurchaseControlMetadata: seedPurchaseControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PurchaseSchema: PurchaseSchema };
}
