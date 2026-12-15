/**
 * DocHubSchema — Portal 09 (09_DOCUMENT_HUB) Canonical 8-Sheet Schema & Control Seeder
 * Implements all 8 Phase 2 approved sheets for 09_DOCUMENT_HUB (7-col DOCUMENT_AUDIT exact),
 * 8 BHLS-* ID_CONFIG prefixes (DOC..DAU), and BHLS-APR-00014 (DOCUMENT_RELEASE).
 */

var _ErrDhSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbDhSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var DocHubSchema = (function () {
  var PORTAL_ID = 'PORTAL_09';
  var PORTAL_CODE = '09_DOCUMENT_HUB';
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

  var DOCHUB_HEADERS = {
    DOCUMENT_REGISTER: ['DOCUMENT_ID', 'DOCUMENT_TITLE', 'DOCUMENT_CATEGORY', 'OWNER_DEPARTMENT', 'DOCUMENT_OWNER', 'CURRENT_REVISION', 'DOCUMENT_STATUS', 'DRIVE_FILE_ID', 'ISSUE_DATE', 'REVIEW_DATE', 'ACCESS_CLASSIFICATION', 'SUPERSEDED_BY_DOC_ID', 'LINK_HEALTH_STATUS'].concat(SYSTEM_COLS),
    DOCUMENT_CATEGORIES: ['DOC_CAT_ID', 'CATEGORY_CODE', 'CATEGORY_NAME', 'DEFAULT_CLASSIFICATION', 'TARGET_DRIVE_SUBFOLDER', 'ACTIVE'].concat(SYSTEM_COLS),
    DOCUMENT_REVISIONS: ['DOC_REV_ID', 'DOCUMENT_ID', 'REVISION_NUMBER', 'DRIVE_FILE_ID', 'CHANGE_SUMMARY', 'UPLOADED_BY', 'UPLOADED_AT', 'REV_STATUS'].concat(SYSTEM_COLS),
    DOCUMENT_ACCESS: ['DOC_ACCESS_ID', 'DOCUMENT_ID', 'GROUP_OR_ROLE_ID', 'CAN_VIEW', 'CAN_DOWNLOAD', 'CAN_REVISE'].concat(SYSTEM_COLS),
    DOCUMENT_DISTRIBUTION: ['DISTRIBUTION_ID', 'DOCUMENT_ID', 'REVISION_NUMBER', 'RECIPIENT_PORTAL_OR_USER', 'DISTRIBUTED_AT', 'ACKNOWLEDGED_AT'].concat(SYSTEM_COLS),
    DOCUMENT_EXPIRY: ['EXPIRY_TRACK_ID', 'DOCUMENT_ID', 'EXPIRY_DATE', 'REMINDER_DAYS_BEFORE', 'EXPIRY_STATUS', 'NOTIFIED_AT'].concat(SYSTEM_COLS),
    DOCUMENT_APPROVALS: ['DOC_APPROVAL_ID', 'DOCUMENT_ID', 'REVISION_NUMBER', 'INITIATING_USER', 'APPROVING_USER', 'DECISION', 'DECISION_TIME', 'REASON'].concat(SYSTEM_COLS),
    DOCUMENT_AUDIT: ['DOC_AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'DOCUMENT_ID', 'ACTION', 'SUMMARY', 'CORRELATION_ID']
  };

  var DOCHUB_ID_CATEGORIES = [
    { ID_CATEGORY: 'DOC', ID_PREFIX: 'BHLS-DOC', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DCT', ID_PREFIX: 'BHLS-DCT', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 3, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DRV', ID_PREFIX: 'BHLS-DRV', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DAC', ID_PREFIX: 'BHLS-DAC', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DDS', ID_PREFIX: 'BHLS-DDS', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DEX', ID_PREFIX: 'BHLS-DEX', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DAP', ID_PREFIX: 'BHLS-DAP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DAU', ID_PREFIX: 'BHLS-DAU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var DOCHUB_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00014', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'DOCUMENT_RELEASE', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-017', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  function assertDocHubWorkbookStructure(docWb) {
    if (!docWb || typeof docWb.getSheetByName !== 'function') {
      throw _ErrDhSch.createAppError('ERR_SYS_CONFIG', 'Invalid 09_DOCUMENT_HUB workbook reference.');
    }
    var sheetNames = Object.keys(DOCHUB_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = docWb.getSheetByName(name);
      if (!sh) { throw _ErrDhSch.createAppError('ERR_SYS_CONFIG', 'Missing required 09_DOCUMENT_HUB sheet: ' + name); }
      var headers = _DbDhSch.readSheetAsObjects(sh).headers;
      _DbDhSch.assertHeaders(headers, DOCHUB_HEADERS[name]);
    }
    return true;
  }

  function seedDocHubControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) { throw _ErrDhSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName); }
      var existing = _DbDhSch.readSheetAsObjects(sheet).rows;
      var seen = {};
      for (var i = 0; i < existing.length; i++) { seen[String(existing[i][pkCol] || '').trim()] = true; }
      var inserted = 0;
      for (var j = 0; j < rows.length; j++) {
        if (!seen[String(rows[j][pkCol])]) {
          _DbDhSch.appendRowVerified(sheet, Object.assign({}, rows[j], {
            RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: actor,
            UPDATED_AT: nowIso, UPDATED_BY: actor, SOURCE_PORTAL: PORTAL_ID, SCHEMA_VERSION: SCHEMA_VERSION
          }), pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', DOCHUB_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', DOCHUB_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    DOCHUB_HEADERS: DOCHUB_HEADERS,
    DOCHUB_ID_CATEGORIES: DOCHUB_ID_CATEGORIES,
    DOCHUB_APPROVAL_RULES: DOCHUB_APPROVAL_RULES,
    assertDocHubWorkbookStructure: assertDocHubWorkbookStructure,
    seedDocHubControlMetadata: seedDocHubControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DocHubSchema: DocHubSchema };
}
