/**
 * MisSchema — Portal 08 (08_REPORTS_MIS) Canonical 13-Sheet Schema & Control Seeder
 * Implements all 13 Phase 2 approved sheets for 08_REPORTS_MIS (read-only derived MIS snapshots
 * & Logical Sync Hub tracking). Uses MSRC category -> BHLS-SRC-NNN to avoid PK clash with 04_STORE SRC.
 */

var _ErrMisSch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbMisSch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var MisSchema = (function () {
  var PORTAL_ID = 'PORTAL_08';
  var PORTAL_CODE = '08_REPORTS_MIS';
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

  var MIS_HEADERS = {
    REPORT_CONFIG: ['REPORT_ID', 'REPORT_NAME', 'CADENCE', 'TARGET_SHEET', 'ALLOWED_ROLES_JSON', 'ACTIVE'].concat(SYSTEM_COLS),
    SOURCE_REGISTER: ['SOURCE_ID', 'PORTAL_ID', 'SOURCE_SHEET', 'INTERFACE_ID', 'MAX_AGE_MINUTES', 'EXCLUDE_PII_FIELDS'].concat(SYSTEM_COLS),
    SYNC_REGISTER: ['SYNC_EVENT_ID', 'INTERFACE_ID', 'IDEMPOTENCY_KEY', 'CORRELATION_ID', 'SOURCE_RECORD_ID', 'EVENT_TYPE', 'SYNC_STATUS', 'RETRY_COUNT', 'LAST_ATTEMPT_AT', 'ERROR_DETAIL'].concat(SYSTEM_COLS),
    DAILY_GATE_MIS: ['GATE_MIS_ID', 'REPORT_PERIOD', 'TOTAL_EMP_IN', 'TOTAL_CTR_IN', 'TOTAL_VISITORS', 'TOTAL_VEHICLES', 'OPEN_RGP_OVERDUE', 'GATE_EXCEPTIONS_OPEN', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    HR_MIS: ['HR_MIS_ID', 'REPORT_PERIOD', 'DEPARTMENT_ID', 'ACTIVE_HEADCOUNT', 'CONTRACTOR_HEADCOUNT', 'NEW_JOINERS_COUNT', 'SEPARATIONS_COUNT', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    PAYROLL_MIS: ['PAY_MIS_ID', 'REPORT_PERIOD', 'PAYROLL_MODE', 'HEADCOUNT_PROCESSED', 'TOTAL_GROSS_EARNINGS', 'TOTAL_DEDUCTIONS', 'TOTAL_NET_PAYABLE', 'APPROVAL_STATUS', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    STORE_MIS: ['STORE_MIS_ID', 'REPORT_PERIOD', 'TOTAL_ACTIVE_SKUS', 'LOW_STOCK_SKU_COUNT', 'RECEIPTS_TXN_COUNT', 'ISSUES_TXN_COUNT', 'TOOLS_ISSUED_COUNT', 'TOOLS_OVERDUE_INSPECTION', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    PURCHASE_MIS: ['PUR_MIS_ID', 'REPORT_PERIOD', 'OPEN_PR_COUNT', 'APPROVED_PO_COUNT', 'TOTAL_PO_VALUE', 'DELIVERIES_ON_TIME', 'DELIVERIES_DELAYED', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    OPERATIONS_MIS: ['OPS_MIS_ID', 'REPORT_PERIOD', 'ACTIVE_WORK_ORDERS', 'COMPLETED_WORK_ORDERS', 'EQUIPMENT_UTILISATION_PCT', 'TOTAL_DOWNTIME_HOURS', 'MANPOWER_DEPLOYED_SHIFTS', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    SAFETY_MIS: ['SAF_MIS_ID', 'REPORT_PERIOD', 'ACTIVE_PERMITS', 'TBT_CONDUCTED_COUNT', 'INSPECTIONS_COMPLETED', 'OPEN_HAZARDS', 'INCIDENTS_COUNT', 'NEAR_MISS_COUNT', 'OVERDUE_CAPA_COUNT', 'LAST_REFRESH_AT', 'DATA_FRESHNESS'].concat(SYSTEM_COLS),
    MANAGEMENT_DASHBOARD: ['DASHBOARD_ROW_ID', 'PORTAL_ID', 'KPI_CODE', 'KPI_LABEL', 'KPI_VALUE', 'KPI_UNIT', 'REPORT_PERIOD', 'LAST_REFRESH_AT', 'STATUS_INDICATOR'].concat(SYSTEM_COLS),
    REPORT_RUN_LOG: ['RUN_ID', 'REPORT_ID', 'STARTED_AT', 'COMPLETED_AT', 'TRIGGERED_BY', 'ROW_COUNT_PROCESSED', 'RUN_STATUS', 'ERROR_CODE'],
    DATA_QUALITY_LOG: ['DQ_ID', 'DETECTED_AT', 'PORTAL_ID', 'ISSUE_TYPE', 'AFFECTED_RECORD_ID', 'DESCRIPTION', 'RESOLUTION_STATUS', 'RESOLVED_BY']
  };

  var MIS_ID_CATEGORIES = [
    { ID_CATEGORY: 'RPT', ID_PREFIX: 'BHLS-RPT', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 3, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MSRC', ID_PREFIX: 'BHLS-SRC', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 3, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'EVT', ID_PREFIX: 'BHLS-EVT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MGE', ID_PREFIX: 'BHLS-MGE', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MHR', ID_PREFIX: 'BHLS-MHR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MPY', ID_PREFIX: 'BHLS-MPY', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MST', ID_PREFIX: 'BHLS-MST', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MPU', ID_PREFIX: 'BHLS-MPU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MOP', ID_PREFIX: 'BHLS-MOP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MSF', ID_PREFIX: 'BHLS-MSF', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'MDB', ID_PREFIX: 'BHLS-MDB', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'RUN', ID_PREFIX: 'BHLS-RUN', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'DQ', ID_PREFIX: 'BHLS-DQ', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  function assertMisWorkbookStructure(misWb) {
    if (!misWb || typeof misWb.getSheetByName !== 'function') {
      throw _ErrMisSch.createAppError('ERR_SYS_CONFIG', 'Invalid 08_REPORTS_MIS workbook reference.');
    }
    var sheetNames = Object.keys(MIS_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = misWb.getSheetByName(name);
      if (!sh) { throw _ErrMisSch.createAppError('ERR_SYS_CONFIG', 'Missing required 08_REPORTS_MIS sheet: ' + name); }
      var headers = _DbMisSch.readSheetAsObjects(sh).headers;
      _DbMisSch.assertHeaders(headers, MIS_HEADERS[name]);
    }
    return true;
  }

  function seedMisControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();
    var sheet = mcWb.getSheetByName('ID_CONFIG');
    if (!sheet) { throw _ErrMisSch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ID_CONFIG'); }
    var existing = _DbMisSch.readSheetAsObjects(sheet).rows;
    var seen = {};
    for (var i = 0; i < existing.length; i++) { seen[String(existing[i].ID_CATEGORY || '').trim()] = true; }
    var inserted = 0;
    for (var j = 0; j < MIS_ID_CATEGORIES.length; j++) {
      if (!seen[MIS_ID_CATEGORIES[j].ID_CATEGORY]) {
        _DbMisSch.appendRowVerified(sheet, Object.assign({}, MIS_ID_CATEGORIES[j], {
          RECORD_STATUS: 'ACTIVE', CREATED_AT: nowIso, CREATED_BY: actor,
          UPDATED_AT: nowIso, UPDATED_BY: actor, SOURCE_PORTAL: PORTAL_ID, SCHEMA_VERSION: SCHEMA_VERSION
        }), 'ID_CATEGORY');
        inserted += 1;
      }
    }
    return { ID_CONFIG: inserted, APPROVAL_MATRIX: 0 };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    MIS_HEADERS: MIS_HEADERS,
    MIS_ID_CATEGORIES: MIS_ID_CATEGORIES,
    assertMisWorkbookStructure: assertMisWorkbookStructure,
    seedMisControlMetadata: seedMisControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MisSchema: MisSchema };
}
