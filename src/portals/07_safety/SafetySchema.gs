/**
 * SafetySchema — Portal 07 (07_SAFETY) Canonical 12-Sheet Schema & Control Seeder
 * Implements all 12 Phase 2 approved sheets for 07_SAFETY (PTW, Immutable Incidents, CAPA,
 * Induction/Training clearance without fake defaults), 11 BHLS-* ID_CONFIG prefixes (ARE..SFU),
 * and BHLS-APR-00012..00013 inside 00_MASTER_CONTROL.
 */

var _ErrSafSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbSafSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var SafetySchema = (function () {
  var PORTAL_ID = 'PORTAL_07';
  var PORTAL_CODE = '07_SAFETY';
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

  var SAFETY_HEADERS = {
    SAFETY_CONFIG: ['SAFETY_CONFIG_KEY', 'SAFETY_CONFIG_VALUE', 'DESCRIPTION', 'APPROVED_BY'].concat(SYSTEM_COLS),
    AREA_MASTER: ['AREA_ID', 'AREA_CODE', 'AREA_NAME', 'HAZARD_LEVEL', 'PERMIT_MANDATORY', 'AREA_INCHARGE_ID', 'ACTIVE'].concat(SYSTEM_COLS),
    SAFETY_INSPECTIONS: ['INSPECTION_ID', 'INSPECTION_DATE', 'AREA_ID', 'INSPECTION_TYPE', 'INSPECTED_BY', 'FINDINGS_SUMMARY', 'SCORE_OR_RATING', 'EVIDENCE_DRIVE_ID'].concat(SYSTEM_COLS),
    HAZARD_REGISTER: ['HAZARD_ID', 'IDENTIFIED_DATE', 'AREA_ID', 'HAZARD_CATEGORY', 'DESCRIPTION', 'RISK_LEVEL', 'REPORTED_BY', 'HAZARD_STATUS'].concat(SYSTEM_COLS),
    INCIDENT_REGISTER: ['INCIDENT_ID', 'INCIDENT_DATE', 'AREA_ID', 'INCIDENT_TYPE', 'DESCRIPTION', 'REPORTED_BY', 'IMMEDIATE_ACTION', 'INVESTIGATION_STATUS', 'CLOSURE_DATE', 'SEVERITY', 'EVIDENCE_DRIVE_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    NEAR_MISS_REGISTER: ['NEAR_MISS_ID', 'EVENT_DATE', 'AREA_ID', 'DESCRIPTION', 'REPORTED_BY', 'POTENTIAL_SEVERITY', 'STATUS'].concat(SYSTEM_COLS),
    TOOLBOX_TALKS: ['TBT_ID', 'TBT_DATE', 'AREA_ID', 'WORK_ORDER_ID', 'TOPIC', 'CONDUCTED_BY', 'ATTENDEE_IDS_JSON', 'ATTENDEE_COUNT'].concat(SYSTEM_COLS),
    TRAINING_REGISTER: ['SAFETY_TRN_ID', 'PERSON_TYPE', 'PERSON_ID', 'TRAINING_MODULE', 'TRAINING_DATE', 'EXPIRY_DATE', 'CLEARANCE_RESULT', 'TRAINER_NAME', 'EVIDENCE_DRIVE_ID'].concat(SYSTEM_COLS),
    PPE_REGISTER: ['PPE_ISSUE_ID', 'EMPLOYEE_ID', 'PPE_TYPE', 'ISSUE_DATE', 'NEXT_INSPECTION_OR_EXPIRY', 'CONDITION_STATUS', 'ISSUED_BY'].concat(SYSTEM_COLS),
    PERMIT_REGISTER: ['PERMIT_ID', 'PERMIT_TYPE', 'WORK_ORDER_ID', 'AREA_ID', 'REQUESTED_BY', 'VALID_FROM', 'VALID_TO', 'HAZARDS_CHECKED_JSON', 'PERMIT_STATUS', 'APPROVED_BY', 'APPROVED_AT', 'CLOSED_BY', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    CORRECTIVE_ACTIONS: ['CAPA_ID', 'SOURCE_TYPE', 'SOURCE_RECORD_ID', 'ACTION_DESCRIPTION', 'OWNER_EMPLOYEE_ID', 'DUE_DATE', 'CAPA_STATUS', 'VERIFIED_BY', 'CLOSED_AT'].concat(SYSTEM_COLS),
    SAFETY_AUDIT: ['SAFETY_AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'SUMMARY', 'CORRELATION_ID']
  };

  var SAFETY_ID_CATEGORIES = [
    { ID_CATEGORY: 'ARE', ID_PREFIX: 'BHLS-ARE', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 4, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'INS', ID_PREFIX: 'BHLS-INS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'HAZ', ID_PREFIX: 'BHLS-HAZ', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'INC', ID_PREFIX: 'BHLS-INC', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'NMR', ID_PREFIX: 'BHLS-NMR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'TBT', ID_PREFIX: 'BHLS-TBT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'STRN', ID_PREFIX: 'BHLS-STRN', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PPE', ID_PREFIX: 'BHLS-PPE', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PTW', ID_PREFIX: 'BHLS-PTW', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CAP', ID_PREFIX: 'BHLS-CAP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'SFU', ID_PREFIX: 'BHLS-SFU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var SAFETY_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00012', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'PERMIT_TO_WORK', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-014', DISALLOW_SELF_APPROVAL: true, ACTIVE: true },
    { RULE_ID: 'BHLS-APR-00013', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'INCIDENT_CAPA_CLOSURE', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-014', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  function assertSafetyWorkbookStructure(safetyWb) {
    if (!safetyWb || typeof safetyWb.getSheetByName !== 'function') {
      throw _ErrSafSch.createAppError('ERR_SYS_CONFIG', 'Invalid 07_SAFETY workbook reference.');
    }
    var sheetNames = Object.keys(SAFETY_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = safetyWb.getSheetByName(name);
      if (!sh) { throw _ErrSafSch.createAppError('ERR_SYS_CONFIG', 'Missing required 07_SAFETY sheet: ' + name); }
      var headers = _DbSafSch.readSheetAsObjects(sh).headers;
      _DbSafSch.assertHeaders(headers, SAFETY_HEADERS[name]);
    }
    return true;
  }

  function seedSafetyControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) { throw _ErrSafSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName); }
      var existing = _DbSafSch.readSheetAsObjects(sheet).rows;
      var seen = {};
      for (var i = 0; i < existing.length; i++) { seen[String(existing[i][pkCol] || '').trim()] = true; }
      var inserted = 0;
      for (var j = 0; j < rows.length; j++) {
        if (!seen[String(rows[j][pkCol])]) {
          _DbSafSch.appendRowVerified(sheet, Object.assign({}, rows[j], {
            RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: actor,
            UPDATED_AT: nowIso, UPDATED_BY: actor, SOURCE_PORTAL: PORTAL_ID, SCHEMA_VERSION: SCHEMA_VERSION
          }), pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', SAFETY_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', SAFETY_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    SAFETY_HEADERS: SAFETY_HEADERS,
    SAFETY_ID_CATEGORIES: SAFETY_ID_CATEGORIES,
    SAFETY_APPROVAL_RULES: SAFETY_APPROVAL_RULES,
    assertSafetyWorkbookStructure: assertSafetyWorkbookStructure,
    seedSafetyControlMetadata: seedSafetyControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SafetySchema: SafetySchema };
}
