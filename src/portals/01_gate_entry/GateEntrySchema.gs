/**
 * GateEntrySchema — Portal 01 (01_GATE_ENTRY) Canonical Schema & Control Seeder
 * Defines all 12 Phase 2 approved sheets for 01_GATE_ENTRY, idempotent structure checks,
 * and idempotent seeding of Portal 01 ID_CONFIG (BHLS prefix) & APPROVAL_MATRIX rules
 * inside 00_MASTER_CONTROL.
 */

var _ErrGeSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbGeSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var GateEntrySchema = (function () {
  var PORTAL_ID = 'PORTAL_01';
  var PORTAL_CODE = '01_GATE_ENTRY';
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

  var GATE_ENTRY_HEADERS = {
    PERSON_ENTRY: ['ENTRY_ID', 'PERSON_TYPE', 'PERSON_ID', 'PERSON_NAME', 'COMPANY_ID', 'PURPOSE', 'ENTRY_TIME', 'EXIT_TIME', 'ENTRY_STATUS', 'GATE_OPERATOR_ID', 'SHIFT_CODE', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    VISITOR_REGISTER: ['VISITOR_ID', 'VISITOR_NAME', 'COMPANY_NAME', 'HOST_PERSON', 'PHONE', 'ID_TYPE', 'ID_LAST4', 'PURPOSE', 'ENTRY_TIME', 'EXIT_TIME', 'VISITOR_BADGE_NO', 'VEHICLE_NUMBER', 'VISITOR_STATUS', 'GATE_OPERATOR_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    CONTRACTOR_ELIGIBILITY_CACHE: ['CACHE_ID', 'CONTRACTOR_ID', 'CONTRACTOR_NAME', 'CONTRACT_VALID_TO', 'SAFETY_CLEARANCE_VALID_TO', 'ELIGIBILITY_STATUS', 'SOURCE_SYNCED_AT'].concat(SYSTEM_COLS),
    GATE_CONTRACTOR_LOG: ['GATE_CTR_LOG_ID', 'CONTRACTOR_WORKER_ID', 'CONTRACTOR_ID', 'ENTRY_ID', 'ELIGIBILITY_VERIFIED', 'SAFETY_PASS_REF', 'GATE_OPERATOR_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    VEHICLE_REGISTER: ['VEHICLE_ENTRY_ID', 'VEHICLE_NUMBER', 'VEHICLE_TYPE', 'DRIVER_NAME', 'DRIVER_ID', 'COMPANY_ID', 'PURPOSE', 'ENTRY_TIME', 'EXIT_TIME', 'PO_REF', 'CHALLAN_REF', 'VEHICLE_STATUS', 'GATE_OPERATOR_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    MATERIAL_INWARD: ['INWARD_ID', 'VEHICLE_ENTRY_ID', 'GATE_PASS_ID', 'PO_ID', 'CHALLAN_NO', 'SUPPLIER_NAME', 'MATERIAL_SUMMARY', 'INWARD_TIME', 'HANDOVER_STATUS', 'GATE_OPERATOR_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    MATERIAL_OUTWARD: ['OUTWARD_ID', 'GATE_PASS_ID', 'VEHICLE_ENTRY_ID', 'RECIPIENT_NAME', 'MATERIAL_SUMMARY', 'AUTHORISED_BY', 'OUTWARD_TIME', 'OUTWARD_STATUS', 'GATE_OPERATOR_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    GATE_PASS_REGISTER: ['GATE_PASS_ID', 'PASS_TYPE', 'ISSUING_PORTAL', 'SOURCE_REF_ID', 'ISSUE_DATE', 'EXPECTED_RETURN_DATE', 'ACTUAL_RETURN_DATE', 'PARTY_NAME', 'APPROVED_BY', 'PASS_STATUS', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    TOOL_EQUIPMENT_MOVEMENT: ['MOVEMENT_ID', 'DIRECTION', 'ASSET_REF_TYPE', 'ASSET_ID', 'ASSET_NAME', 'GATE_PASS_ID', 'CARRIER_NAME', 'MOVEMENT_TIME', 'STORE_ACK_STATUS', 'GATE_OPERATOR_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    CLEARANCE_REGISTER: ['CLEARANCE_ID', 'ENTRY_ID', 'CLEARANCE_TYPE', 'REQUIRED', 'CLEARANCE_STATUS', 'VERIFIED_BY', 'VERIFIED_AT', 'EVIDENCE_REFERENCE', 'SOURCE_SYNCED_AT'].concat(SYSTEM_COLS),
    GATE_EXCEPTION_LOG: ['EXCEPTION_ID', 'RELATED_RECORD_ID', 'EXCEPTION_TYPE', 'SEVERITY', 'DESCRIPTION', 'RAISED_BY', 'ESCALATED_TO', 'RESOLUTION_STATUS', 'RESOLUTION_NOTES'].concat(SYSTEM_COLS),
    GATE_DAILY_SUMMARY: ['SUMMARY_ID', 'SUMMARY_DATE', 'EMPLOYEES_IN', 'CONTRACTORS_IN', 'VISITORS_IN', 'OPEN_EXITS_COUNT', 'VEHICLES_IN', 'OVERDUE_RGP_COUNT', 'OPEN_EXCEPTIONS_COUNT', 'GENERATED_AT'].concat(SYSTEM_COLS)
  };

  var GATE_ID_CATEGORIES = [
    { ID_CATEGORY: 'GEP', ID_PREFIX: 'BHLS-GEP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'VIS', ID_PREFIX: 'BHLS-VIS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CEC', ID_PREFIX: 'BHLS-CEC', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'GCL', ID_PREFIX: 'BHLS-GCL', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'VEH', ID_PREFIX: 'BHLS-VEH', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MIN', ID_PREFIX: 'BHLS-MIN', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MOT', ID_PREFIX: 'BHLS-MOT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'GP', ID_PREFIX: 'BHLS-GP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'GTM', ID_PREFIX: 'BHLS-GTM', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CLR', ID_PREFIX: 'BHLS-CLR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'GEX', ID_PREFIX: 'BHLS-GEX', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'GDS', ID_PREFIX: 'BHLS-GDS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var GATE_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00002', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'GATE_EXCEPTION', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-004', DISALLOW_SELF_APPROVAL: true, ACTIVE: true },
    { RULE_ID: 'BHLS-APR-00003', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'RGP_NRGP_OUTWARD', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-009', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  function assertGateWorkbookStructure(gateWb) {
    if (!gateWb || typeof gateWb.getSheetByName !== 'function') {
      throw _ErrGeSch.createAppError('ERR_SYS_CONFIG', 'Invalid 01_GATE_ENTRY workbook reference.');
    }
    var sheetNames = Object.keys(GATE_ENTRY_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = gateWb.getSheetByName(name);
      if (!sh) {
        throw _ErrGeSch.createAppError('ERR_SYS_CONFIG', 'Missing required 01_GATE_ENTRY sheet: ' + name);
      }
      var headers = _DbGeSch.readSheetAsObjects(sh).headers;
      _DbGeSch.assertHeaders(headers, GATE_ENTRY_HEADERS[name]);
    }
    return true;
  }

  /**
   * Idempotently ensures Portal 01 ID_CONFIG categories & APPROVAL_MATRIX rules
   * are registered inside 00_MASTER_CONTROL.
   */
  function seedGateControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) {
        throw _ErrGeSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName);
      }
      var existing = _DbGeSch.readSheetAsObjects(sheet).rows;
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
          _DbGeSch.appendRowVerified(sheet, fullRow, pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', GATE_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', GATE_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    GATE_ENTRY_HEADERS: GATE_ENTRY_HEADERS,
    GATE_ID_CATEGORIES: GATE_ID_CATEGORIES,
    GATE_APPROVAL_RULES: GATE_APPROVAL_RULES,
    assertGateWorkbookStructure: assertGateWorkbookStructure,
    seedGateControlMetadata: seedGateControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GateEntrySchema: GateEntrySchema };
}
