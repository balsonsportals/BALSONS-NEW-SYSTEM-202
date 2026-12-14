/**
 * HRSchema — Portal 02 (02_HR) Canonical 11-Sheet Schema & Control Seeder
 * Defines all 11 Phase 2 approved sheets for 02_HR (Restricted HR Domain),
 * structure validator, and idempotent seeding of Portal 02 BHLS-* ID_CONFIG
 * categories and BHLS-APR-00004 (HR_LIFECYCLE_REQUEST) in 00_MASTER_CONTROL.
 */

var _ErrHrSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbHrSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var HRSchema = (function () {
  var PORTAL_ID = 'PORTAL_02';
  var PORTAL_CODE = '02_HR';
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

  var HR_HEADERS = {
    EMPLOYEE_MASTER: ['EMPLOYEE_ID', 'EMPLOYEE_NAME', 'EMPLOYMENT_TYPE', 'DEPARTMENT_ID', 'DESIGNATION_ID', 'DATE_OF_JOINING', 'EMPLOYMENT_STATUS', 'MOBILE_NUMBER', 'EMAIL', 'REPORTING_MANAGER_ID', 'SEPARATION_DATE', 'WORK_LOCATION'].concat(SYSTEM_COLS),
    EMPLOYMENT_HISTORY: ['HISTORY_ID', 'EMPLOYEE_ID', 'EVENT_TYPE', 'EFFECTIVE_DATE', 'FROM_VALUE', 'TO_VALUE', 'REMARKS', 'APPROVED_BY'].concat(SYSTEM_COLS),
    DEPARTMENT_MASTER: ['DEPARTMENT_ID', 'DEPARTMENT_CODE', 'DEPARTMENT_NAME', 'HEAD_EMPLOYEE_ID', 'ACTIVE'].concat(SYSTEM_COLS),
    DESIGNATION_MASTER: ['DESIGNATION_ID', 'DESIGNATION_CODE', 'DESIGNATION_NAME', 'JOB_GRADE', 'ACTIVE'].concat(SYSTEM_COLS),
    CONTRACTOR_MASTER: ['CONTRACTOR_ID', 'CONTRACTOR_NAME', 'CONTACT_PERSON', 'CONTACT_PHONE', 'CONTRACT_REF', 'VALID_FROM', 'VALID_TO', 'COMPLIANCE_STATUS'].concat(SYSTEM_COLS),
    CONTRACTOR_WORKERS: ['CONTRACTOR_WORKER_ID', 'CONTRACTOR_ID', 'WORKER_NAME', 'SKILL_TRADE', 'ID_PROOF_TYPE', 'ID_LAST4', 'SAFETY_INDUCTION_DONE', 'ELIGIBLE_FROM', 'ELIGIBLE_TO', 'WORKER_STATUS'].concat(SYSTEM_COLS),
    EMPLOYEE_DOCUMENTS: ['EMP_DOC_ID', 'EMPLOYEE_ID', 'DOC_TYPE', 'DRIVE_FILE_ID', 'DOC_HUB_REF_ID', 'EXPIRY_DATE', 'VERIFIED_STATUS'].concat(SYSTEM_COLS),
    TRAINING_RECORDS: ['HR_TRAINING_ID', 'EMPLOYEE_ID', 'PROGRAM_NAME', 'TRAINING_TYPE', 'COMPLETION_DATE', 'VALID_UNTIL', 'RESULT', 'EVIDENCE_DRIVE_ID'].concat(SYSTEM_COLS),
    QUALIFICATION_RECORDS: ['QUALIFICATION_ID', 'EMPLOYEE_ID', 'QUALIFICATION_NAME', 'INSTITUTION', 'YEAR_OBTAINED', 'VERIFIED'].concat(SYSTEM_COLS),
    HR_REQUESTS: ['HR_REQUEST_ID', 'EMPLOYEE_ID', 'REQUEST_TYPE', 'REQUEST_PAYLOAD_JSON', 'REQUESTED_BY', 'REQUEST_STATUS', 'APPROVED_BY', 'APPROVED_AT', 'REJECTION_REASON', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    HR_CHANGE_LOG: ['HR_LOG_ID', 'EVENT_TIME', 'USER_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'CHANGED_SUMMARY', 'CORRELATION_ID']
  };

  var HR_ID_CATEGORIES = [
    { ID_CATEGORY: 'EMP', ID_PREFIX: 'BHLS-EMP', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'EMH', ID_PREFIX: 'BHLS-EMH', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DEP', ID_PREFIX: 'BHLS-DEP', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 3, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DSG', ID_PREFIX: 'BHLS-DSG', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 3, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CTR', ID_PREFIX: 'BHLS-CTR', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 4, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'CTW', ID_PREFIX: 'BHLS-CTW', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'EDC', ID_PREFIX: 'BHLS-EDC', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'HTR', ID_PREFIX: 'BHLS-HTR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'QLF', ID_PREFIX: 'BHLS-QLF', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'HRQ', ID_PREFIX: 'BHLS-HRQ', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'HRL', ID_PREFIX: 'BHLS-HRL', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var HR_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00004', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'HR_LIFECYCLE_REQUEST', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-006', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  function assertHrWorkbookStructure(hrWb) {
    if (!hrWb || typeof hrWb.getSheetByName !== 'function') {
      throw _ErrHrSch.createAppError('ERR_SYS_CONFIG', 'Invalid 02_HR workbook reference.');
    }
    var sheetNames = Object.keys(HR_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = hrWb.getSheetByName(name);
      if (!sh) {
        throw _ErrHrSch.createAppError('ERR_SYS_CONFIG', 'Missing required 02_HR sheet: ' + name);
      }
      var headers = _DbHrSch.readSheetAsObjects(sh).headers;
      _DbHrSch.assertHeaders(headers, HR_HEADERS[name]);
    }
    return true;
  }

  function seedHrControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) {
        throw _ErrHrSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName);
      }
      var existing = _DbHrSch.readSheetAsObjects(sheet).rows;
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
          _DbHrSch.appendRowVerified(sheet, fullRow, pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', HR_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', HR_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    HR_HEADERS: HR_HEADERS,
    HR_ID_CATEGORIES: HR_ID_CATEGORIES,
    HR_APPROVAL_RULES: HR_APPROVAL_RULES,
    assertHrWorkbookStructure: assertHrWorkbookStructure,
    seedHrControlMetadata: seedHrControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HRSchema: HRSchema };
}
