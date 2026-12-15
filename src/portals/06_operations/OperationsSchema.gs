/**
 * OperationsSchema — Portal 06 (06_OPERATIONS) Canonical 11-Sheet Schema & Control Seeder
 * Implements all 11 Phase 2 approved sheets for 06_OPERATIONS (INTERNAL/CONFIDENTIAL domain),
 * 11 BHLS-* ID_CONFIG prefixes (EQP..OPU), and BHLS-APR-00011 (WORK_ORDER_RELEASE).
 */

var _ErrOpSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbOpSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var OperationsSchema = (function () {
  var PORTAL_ID = 'PORTAL_06';
  var PORTAL_CODE = '06_OPERATIONS';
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

  var OPERATIONS_HEADERS = {
    EQUIPMENT_MASTER: ['EQUIPMENT_ID', 'EQUIPMENT_NAME', 'EQUIPMENT_CATEGORY', 'EQUIPMENT_NUMBER', 'CAPACITY', 'CAPACITY_UNIT', 'EQUIPMENT_STATUS', 'HOME_AREA_ID'].concat(SYSTEM_COLS),
    EQUIPMENT_STATUS: ['EQP_STATUS_ID', 'EQUIPMENT_ID', 'STATUS_DATE', 'PREVIOUS_STATUS', 'NEW_STATUS', 'FITNESS_VALID_UNTIL', 'UPDATED_BY_USER', 'REMARKS'].concat(SYSTEM_COLS),
    EQUIPMENT_DEPLOYMENT: ['EQP_DEPLOY_ID', 'EQUIPMENT_ID', 'WORK_ORDER_ID', 'AREA_ID', 'OPERATOR_EMPLOYEE_ID', 'DEPLOYED_FROM', 'RELEASED_AT', 'DEPLOYMENT_STATUS'].concat(SYSTEM_COLS),
    WORK_ORDER_REGISTER: ['WORK_ORDER_ID', 'WORK_DESCRIPTION', 'AREA_ID', 'PLANNED_START', 'PLANNED_END', 'RESPONSIBLE_PERSON_ID', 'WORK_STATUS', 'COMPLETION_DATE', 'PROJECT_NAME', 'PERMIT_REQUIRED', 'SAFETY_PERMIT_ID', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    WORK_ORDER_TASKS: ['TASK_ID', 'WORK_ORDER_ID', 'TASK_NAME', 'SEQUENCE_NO', 'PLANNED_QTY', 'UNIT', 'PERMIT_ID', 'TASK_STATUS'].concat(SYSTEM_COLS),
    DAILY_PROGRESS: ['PROGRESS_ID', 'WORK_ORDER_ID', 'TASK_ID', 'PROGRESS_DATE', 'SHIFT_CODE', 'COMPLETED_QTY', 'PERCENT_COMPLETE', 'MANPOWER_COUNT', 'REPORTED_BY', 'REMARKS', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    MANPOWER_DEPLOYMENT: ['MP_DEPLOY_ID', 'WORK_ORDER_ID', 'EMPLOYEE_ID', 'DEPLOY_DATE', 'SHIFT_CODE', 'ROLE_ON_JOB', 'HOURS_WORKED', 'SUPERVISOR_ID'].concat(SYSTEM_COLS),
    EQUIPMENT_LOG: ['EQP_LOG_ID', 'EQUIPMENT_ID', 'WORK_ORDER_ID', 'LOG_DATE', 'START_METER', 'END_METER', 'RUNNING_HOURS', 'FUEL_CONSUMED_LTR', 'LOGGED_BY'].concat(SYSTEM_COLS),
    DOWNTIME_REGISTER: ['DOWNTIME_ID', 'EQUIPMENT_ID', 'WORK_ORDER_ID', 'DOWNTIME_START', 'DOWNTIME_END', 'DOWNTIME_HOURS', 'REASON_CATEGORY', 'DESCRIPTION'].concat(SYSTEM_COLS),
    OPERATIONS_APPROVALS: ['OPS_APPROVAL_ID', 'ENTITY_TYPE', 'ENTITY_ID', 'INITIATING_USER', 'APPROVING_USER', 'DECISION', 'DECISION_TIME', 'REASON'].concat(SYSTEM_COLS),
    OPERATIONS_AUDIT: ['OPS_AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'SUMMARY', 'CORRELATION_ID']
  };

  var OPS_ID_CATEGORIES = [
    { ID_CATEGORY: 'EQP', ID_PREFIX: 'BHLS-EQP', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 4, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'EQS', ID_PREFIX: 'BHLS-EQS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'EQD', ID_PREFIX: 'BHLS-EQD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'WO', ID_PREFIX: 'BHLS-WO', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'WOT', ID_PREFIX: 'BHLS-WOT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DPR', ID_PREFIX: 'BHLS-DPR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MPD', ID_PREFIX: 'BHLS-MPD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'EQL', ID_PREFIX: 'BHLS-EQL', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DWT', ID_PREFIX: 'BHLS-DWT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'OPA', ID_PREFIX: 'BHLS-OPA', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'OPU', ID_PREFIX: 'BHLS-OPU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var OPS_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00011', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'WORK_ORDER_RELEASE', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-012', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  function assertOperationsWorkbookStructure(opsWb) {
    if (!opsWb || typeof opsWb.getSheetByName !== 'function') {
      throw _ErrOpSch.createAppError('ERR_SYS_CONFIG', 'Invalid 06_OPERATIONS workbook reference.');
    }
    var sheetNames = Object.keys(OPERATIONS_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = opsWb.getSheetByName(name);
      if (!sh) {
        throw _ErrOpSch.createAppError('ERR_SYS_CONFIG', 'Missing required 06_OPERATIONS sheet: ' + name);
      }
      var headers = _DbOpSch.readSheetAsObjects(sh).headers;
      _DbOpSch.assertHeaders(headers, OPERATIONS_HEADERS[name]);
    }
    return true;
  }

  function seedOperationsControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) {
        throw _ErrOpSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName);
      }
      var existing = _DbOpSch.readSheetAsObjects(sheet).rows;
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
          _DbOpSch.appendRowVerified(sheet, fullRow, pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', OPS_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', OPS_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    OPERATIONS_HEADERS: OPERATIONS_HEADERS,
    OPS_ID_CATEGORIES: OPS_ID_CATEGORIES,
    OPS_APPROVAL_RULES: OPS_APPROVAL_RULES,
    assertOperationsWorkbookStructure: assertOperationsWorkbookStructure,
    seedOperationsControlMetadata: seedOperationsControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { OperationsSchema: OperationsSchema };
}
