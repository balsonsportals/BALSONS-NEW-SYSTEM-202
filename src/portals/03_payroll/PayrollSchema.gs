/**
 * PayrollSchema — Portal 03 (03_PAYROLL) Canonical 9-Sheet Schema & Control Seeder
 * Strictly isolated RESTRICTED domain. Zero hardcoded statutory tax/PF/ESIC rates (OMD-006 Opt B).
 * Seeds 8 BHLS-* ID_CONFIG categories (PPD..PAU) & BHLS-APR-00005/00006 in 00_MASTER_CONTROL.
 */

var _ErrPaySch = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbPaySch = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;

var PayrollSchema = (function () {
  var PORTAL_ID = 'PORTAL_03';
  var PORTAL_CODE = '03_PAYROLL';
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

  var PAYROLL_HEADERS = {
    PAYROLL_CONFIG: ['PAY_CONFIG_KEY', 'PAY_CONFIG_VALUE', 'EFFECTIVE_FROM', 'LEGAL_APPROVED_BY'].concat(SYSTEM_COLS),
    PAY_PERIODS: ['PAY_PERIOD_ID', 'PERIOD_CODE', 'PAYROLL_MODE', 'START_DATE', 'END_DATE', 'CALENDAR_DAYS', 'PERIOD_STATUS', 'CLOSED_BY', 'CLOSED_AT'].concat(SYSTEM_COLS),
    ATTENDANCE_INPUT: ['ATTENDANCE_ID', 'PAY_PERIOD_ID', 'EMPLOYEE_ID', 'WORKING_DAYS', 'PRESENT_DAYS', 'PAID_LEAVE_DAYS', 'OVERTIME_HOURS', 'SOURCE_REF', 'VERIFIED_STATUS'].concat(SYSTEM_COLS),
    SALARY_MASTER: ['SALARY_STRUCTURE_ID', 'EMPLOYEE_ID', 'PAY_TYPE', 'BASIC_OR_DAILY_RATE', 'ALLOWANCES_JSON', 'DEDUCTION_RULES_JSON', 'BANK_ACCOUNT_MASKED', 'EFFECTIVE_FROM', 'EFFECTIVE_TO', 'APPROVED_BY'].concat(SYSTEM_COLS),
    PAYROLL_REGISTER: ['PAYROLL_ID', 'EMPLOYEE_ID', 'PAY_PERIOD_ID', 'WORKING_DAYS', 'PRESENT_DAYS', 'EARNINGS', 'DEDUCTIONS', 'NET_PAY', 'APPROVAL_STATUS', 'APPROVED_BY', 'APPROVED_AT', 'PAYROLL_MODE', 'OVERTIME_HOURS', 'OVERTIME_PAY', 'STATUTORY_BREAKUP_JSON', 'PAYMENT_STATUS', 'PAYMENT_DATE', 'IDEMPOTENCY_KEY'].concat(SYSTEM_COLS),
    PAYROLL_ADJUSTMENTS: ['ADJUSTMENT_ID', 'PAY_PERIOD_ID', 'EMPLOYEE_ID', 'ADJUSTMENT_TYPE', 'AMOUNT', 'REASON', 'APPROVAL_STATUS', 'APPROVED_BY'].concat(SYSTEM_COLS),
    PAYROLL_APPROVALS: ['PAY_APPROVAL_ID', 'PAY_PERIOD_ID', 'INITIATED_BY', 'APPROVING_USER', 'DECISION', 'DECISION_TIME', 'REASON'].concat(SYSTEM_COLS),
    PAYSLIP_REGISTER: ['PAYSLIP_ID', 'PAYROLL_ID', 'EMPLOYEE_ID', 'PAY_PERIOD_ID', 'DRIVE_FILE_ID', 'GENERATED_AT', 'PAYSLIP_STATUS'].concat(SYSTEM_COLS),
    PAYROLL_AUDIT: ['PAY_AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'EVENT_SUMMARY', 'CORRELATION_ID']
  };

  var PAYROLL_ID_CATEGORIES = [
    { ID_CATEGORY: 'PPD', ID_PREFIX: 'BHLS-PPD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 4, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'ATT', ID_PREFIX: 'BHLS-ATT', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'SAL', ID_PREFIX: 'BHLS-SAL', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PAY', ID_PREFIX: 'BHLS-PAY', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PAD', ID_PREFIX: 'BHLS-PAD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PAP', ID_PREFIX: 'BHLS-PAP', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PSL', ID_PREFIX: 'BHLS-PSL', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
    { ID_CATEGORY: 'PAU', ID_PREFIX: 'BHLS-PAU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
  ];

  var PAYROLL_APPROVAL_RULES = [
    { RULE_ID: 'BHLS-APR-00005', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'PAYROLL_ADJUSTMENT', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-008', DISALLOW_SELF_APPROVAL: true, ACTIVE: true },
    { RULE_ID: 'BHLS-APR-00006', PORTAL_ID: PORTAL_ID, WORKFLOW_TYPE: 'PAYROLL_PERIOD_CLOSE', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-008', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
  ];

  var REQUIRED_PAYROLL_CONFIG_KEYS = [
    'PF_RATE',
    'ESIC_RATE',
    'PT_AMOUNT',
    'TDS_RATE',
    'OVERTIME_MULTIPLIER',
    'MONTHLY_WORKING_HOURS_PER_DAY',
    'ROUNDING_RULE'
  ];

  function assertPayrollWorkbookStructure(payWb) {
    if (!payWb || typeof payWb.getSheetByName !== 'function') {
      throw _ErrPaySch.createAppError('ERR_SYS_CONFIG', 'Invalid 03_PAYROLL workbook reference.');
    }
    var sheetNames = Object.keys(PAYROLL_HEADERS);
    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var sh = payWb.getSheetByName(name);
      if (!sh) {
        throw _ErrPaySch.createAppError('ERR_SYS_CONFIG', 'Missing required 03_PAYROLL sheet: ' + name);
      }
      var headers = _DbPaySch.readSheetAsObjects(sh).headers;
      _DbPaySch.assertHeaders(headers, PAYROLL_HEADERS[name]);
    }
    return true;
  }

  function seedPayrollControlMetadata(mcWb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedMissing(sheetName, pkCol, rows) {
      var sheet = mcWb.getSheetByName(sheetName);
      if (!sheet) {
        throw _ErrPaySch.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + sheetName);
      }
      var existing = _DbPaySch.readSheetAsObjects(sheet).rows;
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
          _DbPaySch.appendRowVerified(sheet, fullRow, pkCol);
          inserted += 1;
        }
      }
      return inserted;
    }

    return {
      ID_CONFIG: seedMissing('ID_CONFIG', 'ID_CATEGORY', PAYROLL_ID_CATEGORIES),
      APPROVAL_MATRIX: seedMissing('APPROVAL_MATRIX', 'RULE_ID', PAYROLL_APPROVAL_RULES)
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    PORTAL_CODE: PORTAL_CODE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYSTEM_COLS: SYSTEM_COLS,
    PAYROLL_HEADERS: PAYROLL_HEADERS,
    PAYROLL_ID_CATEGORIES: PAYROLL_ID_CATEGORIES,
    PAYROLL_APPROVAL_RULES: PAYROLL_APPROVAL_RULES,
    REQUIRED_PAYROLL_CONFIG_KEYS: REQUIRED_PAYROLL_CONFIG_KEYS,
    assertPayrollWorkbookStructure: assertPayrollWorkbookStructure,
    seedPayrollControlMetadata: seedPayrollControlMetadata
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PayrollSchema: PayrollSchema };
}
