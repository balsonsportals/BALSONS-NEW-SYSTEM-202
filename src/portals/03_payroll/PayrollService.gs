/**
 * PayrollService — Portal 03 (03_PAYROLL) Restricted Payroll Calculation & Approval Engine
 * Enforces hard GRP_PAYROLL isolation (SEC-06), zero hardcoded statutory rates (OMD-006 Option B),
 * fail-closed PAYROLL_CONFIG LEGAL_APPROVED_BY checks, server-only EARNINGS/DEDUCTIONS/NET_PAY/OT,
 * closed pay-period locks, masked bank refs, dual-control BHLS-APR-00005/00006, and redacted audits.
 */

var _ErrPay = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbPay = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdPay = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccPay = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValPay = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _AudPay = typeof AuditService !== 'undefined' ? AuditService : require('../../core/AuditService.gs').AuditService;
var _WfPay = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _FilePay = typeof FileService !== 'undefined' ? FileService : require('../../core/FileService.gs').FileService;
var _BkpPay = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _PaySch = typeof PayrollSchema !== 'undefined' ? PayrollSchema : require('./PayrollSchema.gs').PayrollSchema;

var PayrollService = (function () {
  var PORTAL_ID = 'PORTAL_03';
  var SCHEMA_VER = '1.0.0';
  var VALID_ROUNDING = { NEAREST_RUPEE: true, FLOOR: true, CEILING: true, TWO_DECIMALS: true };

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrPay.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name);
    }
    return sh;
  }

  function paySheet(payWb, name) {
    var sh = payWb && typeof payWb.getSheetByName === 'function' ? payWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrPay.createAppError('ERR_SYS_CONFIG', 'Missing 03_PAYROLL sheet: ' + name);
    }
    return sh;
  }

  function loadMcAuthTables(mcWb) {
    return {
      users: _DbPay.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbPay.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbPay.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbPay.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbPay.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
  }

  function authorizePay(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = loadMcAuthTables(mcWb);
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccPay.authorize({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: moduleName,
      action: action,
      targetRecord: targetRecord,
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      auditSink: auditSheet
    });
    return { auth: auth, tables: tables, auditSheet: auditSheet };
  }

  function withSysCols(row, userId, nowIso) {
    return Object.assign({}, row, {
      RECORD_STATUS: row.RECORD_STATUS || 'ACTIVE',
      CREATED_AT: row.CREATED_AT || nowIso,
      CREATED_BY: row.CREATED_BY || userId,
      UPDATED_AT: nowIso,
      UPDATED_BY: userId,
      SOURCE_PORTAL: PORTAL_ID,
      SCHEMA_VERSION: SCHEMA_VER
    });
  }

  function logPayAudit(mcWb, payWb, sec, entityName, recordId, action, summary, corrId, fieldName, oldVal, newVal) {
    var cid = corrId || _ErrPay.createCorrelationId();
    var pauSheet = paySheet(payWb, 'PAYROLL_AUDIT');
    var pauId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PAU', pauSheet, 'PAY_AUDIT_ID');
    var safeSummary = _AudPay.sanitizeAuditValue(fieldName || 'SALARY_SUMMARY', summary);
    _DbPay.appendRowVerified(pauSheet, {
      PAY_AUDIT_ID: pauId,
      EVENT_TIME: new Date().toISOString(),
      USER_ID: sec.auth.user.userId,
      ENTITY_NAME: entityName,
      RECORD_ID: recordId,
      ACTION: action,
      EVENT_SUMMARY: safeSummary,
      CORRELATION_ID: cid
    }, 'PAY_AUDIT_ID');

    _AudPay.logEvent(sec.auditSheet, {
      userId: sec.auth.user.userId,
      portalId: PORTAL_ID,
      entityName: entityName,
      recordId: recordId,
      action: action,
      fieldName: fieldName || 'SALARY_SUMMARY',
      oldValue: oldVal || '',
      newValue: newVal || '',
      correlationId: cid,
      result: 'SUCCESS'
    });
  }

  function applyRounding(amount, ruleName) {
    var val = Number(amount) || 0;
    if (ruleName === 'FLOOR') { return Math.floor(val); }
    if (ruleName === 'CEILING') { return Math.ceil(val); }
    if (ruleName === 'NEAREST_RUPEE') { return Math.round(val); }
    return Math.round(val * 100) / 100; // TWO_DECIMALS
  }

  /**
   * 1. Configurable Statutory Policy Store (OMD-006 Option B)
   * Requires explicit LEGAL_APPROVED_BY reference; zero defaults hardcoded.
   */
  function setPayrollConfig(mcWb, payWb, ctx, payload) {
    var sec = authorizePay(mcWb, ctx, 'PAYROLL_CONFIG', 'EDIT');
    var cfgSheet = paySheet(payWb, 'PAYROLL_CONFIG');
    var existing = _DbPay.readSheetAsObjects(cfgSheet).rows;

    _ValPay.validateRecord({
      fields: [
        { name: 'PAY_CONFIG_KEY', type: 'TEXT', required: true },
        { name: 'PAY_CONFIG_VALUE', type: 'TEXT', required: true },
        { name: 'EFFECTIVE_FROM', type: 'DATE', required: true },
        { name: 'LEGAL_APPROVED_BY', type: 'TEXT', required: true }
      ]
    }, payload);

    var key = String(payload.PAY_CONFIG_KEY).trim().toUpperCase();
    var valStr = String(payload.PAY_CONFIG_VALUE).trim();
    if (key === 'ROUNDING_RULE') {
      if (!VALID_ROUNDING[valStr.toUpperCase()]) {
        throw _ErrPay.createAppError('ERR_VAL_ENUM', 'ROUNDING_RULE must be NEAREST_RUPEE, FLOOR, CEILING, or TWO_DECIMALS.');
      }
      valStr = valStr.toUpperCase();
    } else if (_PaySch.REQUIRED_PAYROLL_CONFIG_KEYS.indexOf(key) !== -1) {
      var num = Number(valStr);
      if (isNaN(num) || !isFinite(num) || num < 0) {
        throw _ErrPay.createAppError('ERR_VAL_RANGE', key + ' must be a valid non-negative number.');
      }
      if ((key === 'OVERTIME_MULTIPLIER' || key === 'MONTHLY_WORKING_HOURS_PER_DAY') && num <= 0) {
        throw _ErrPay.createAppError('ERR_VAL_RANGE', key + ' must be > 0.');
      }
    }

    var nowIso = new Date().toISOString();
    var match = null;
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].PAY_CONFIG_KEY).toUpperCase() === key) { match = existing[i]; break; }
    }

    var saved;
    if (match) {
      saved = _DbPay.updateRowVerified(cfgSheet, 'PAY_CONFIG_KEY', match.PAY_CONFIG_KEY, {
        PAY_CONFIG_VALUE: valStr,
        EFFECTIVE_FROM: payload.EFFECTIVE_FROM,
        LEGAL_APPROVED_BY: String(payload.LEGAL_APPROVED_BY).trim(),
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      }).record;
    } else {
      saved = withSysCols({
        PAY_CONFIG_KEY: key,
        PAY_CONFIG_VALUE: valStr,
        EFFECTIVE_FROM: payload.EFFECTIVE_FROM,
        LEGAL_APPROVED_BY: String(payload.LEGAL_APPROVED_BY).trim()
      }, sec.auth.user.userId, nowIso);
      _DbPay.appendRowVerified(cfgSheet, saved, 'PAY_CONFIG_KEY');
    }

    logPayAudit(mcWb, payWb, sec, 'PAYROLL_CONFIG', key, match ? 'UPDATE' : 'CREATE', 'Approved statutory config ' + key, '', key, '', valStr);
    return saved;
  }

  /**
   * Resolves active legally approved statutory config rules as of periodEndDateYmd.
   * Fails closed if ANY required OMD-006 parameter or LEGAL_APPROVED_BY is absent.
   */
  function resolveApprovedStatutoryConfig(payWb, periodEndDateYmd) {
    var rows = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAYROLL_CONFIG')).rows;
    var map = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || String(r.RECORD_STATUS || 'ACTIVE') !== 'ACTIVE') { continue; }
      if (!r.PAY_CONFIG_KEY || !String(r.LEGAL_APPROVED_BY || '').trim()) { continue; }
      if (r.EFFECTIVE_FROM && String(r.EFFECTIVE_FROM).slice(0, 10) > periodEndDateYmd) { continue; }
      map[String(r.PAY_CONFIG_KEY).trim().toUpperCase()] = String(r.PAY_CONFIG_VALUE).trim();
    }

    for (var k = 0; k < _PaySch.REQUIRED_PAYROLL_CONFIG_KEYS.length; k++) {
      var reqKey = _PaySch.REQUIRED_PAYROLL_CONFIG_KEYS[k];
      if (!Object.prototype.hasOwnProperty.call(map, reqKey) || map[reqKey] === '') {
        throw _ErrPay.createAppError(
          'ERR_SYS_CONFIG',
          'Payroll calculation blocked: missing legally approved PAYROLL_CONFIG key ' + reqKey + ' (OMD-006).'
        );
      }
    }

    return {
      PF_RATE: Number(map.PF_RATE),
      ESIC_RATE: Number(map.ESIC_RATE),
      PT_AMOUNT: Number(map.PT_AMOUNT),
      TDS_RATE: Number(map.TDS_RATE),
      OVERTIME_MULTIPLIER: Number(map.OVERTIME_MULTIPLIER),
      MONTHLY_WORKING_HOURS_PER_DAY: Number(map.MONTHLY_WORKING_HOURS_PER_DAY),
      ROUNDING_RULE: map.ROUNDING_RULE
    };
  }

  /**
   * 2. Pay Period Lifecycle
   */
  function createPayPeriod(mcWb, payWb, ctx, payload) {
    var sec = authorizePay(mcWb, ctx, 'PAY_PERIODS', 'CREATE');
    var ppdSheet = paySheet(payWb, 'PAY_PERIODS');
    var existing = _DbPay.readSheetAsObjects(ppdSheet).rows;

    _ValPay.validateRecord({
      fields: [
        { name: 'PERIOD_CODE', type: 'TEXT', required: true },
        { name: 'PAYROLL_MODE', type: 'ENUM', required: true, enumValues: ['MONTHLY_SALARY', 'DAILY_WAGE'] },
        { name: 'START_DATE', type: 'DATE', required: true },
        { name: 'END_DATE', type: 'DATE', required: true },
        { name: 'CALENDAR_DAYS', type: 'INTEGER', required: true, min: 1, max: 31 }
      ],
      datePairs: [['START_DATE', 'END_DATE']]
    }, payload);

    var code = String(payload.PERIOD_CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].PERIOD_CODE).trim().toUpperCase() === code) {
        throw _ErrPay.createAppError('ERR_VAL_UNIQUE_ID', 'Pay period code already exists: ' + code);
      }
    }

    var ppdId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PPD', ppdSheet, 'PAY_PERIOD_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      PAY_PERIOD_ID: ppdId,
      PERIOD_CODE: code,
      PAYROLL_MODE: payload.PAYROLL_MODE,
      START_DATE: payload.START_DATE,
      END_DATE: payload.END_DATE,
      CALENDAR_DAYS: Number(payload.CALENDAR_DAYS),
      PERIOD_STATUS: 'OPEN',
      CLOSED_BY: '',
      CLOSED_AT: ''
    }, sec.auth.user.userId, nowIso);
    _DbPay.appendRowVerified(ppdSheet, rec, 'PAY_PERIOD_ID');
    logPayAudit(mcWb, payWb, sec, 'PAY_PERIODS', ppdId, 'CREATE', 'Opened period ' + code, '', 'PERIOD_STATUS', '', 'OPEN');
    return rec;
  }

  function getPeriodOrThrow(payWb, periodId) {
    var rows = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAY_PERIODS')).rows;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].PAY_PERIOD_ID === periodId) { return rows[i]; }
    }
    throw _ErrPay.createAppError('ERR_VAL_FK_INVALID', 'Pay period not found: ' + periodId);
  }

  function verifyHrEmployeeIfProvided(empId, options) {
    var opts = options || {};
    var hrRows = Array.isArray(opts.hrEmployees) ? opts.hrEmployees
      : (opts.hrWb && opts.hrWb.getSheetByName && opts.hrWb.getSheetByName('EMPLOYEE_MASTER')
        ? _DbPay.readSheetAsObjects(opts.hrWb.getSheetByName('EMPLOYEE_MASTER')).rows : null);
    if (Array.isArray(hrRows)) {
      var match = null;
      for (var i = 0; i < hrRows.length; i++) {
        if (String(hrRows[i].EMPLOYEE_ID) === String(empId)) { match = hrRows[i]; break; }
      }
      if (!match || String(match.EMPLOYMENT_STATUS || '').toUpperCase() === 'TERMINATED') {
        throw _ErrPay.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Employee unavailable or ineligible in authoritative 02_HR source.');
      }
      return match;
    }
    if (opts.requireLiveHr === true) {
      throw _ErrPay.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Live 02_HR employee verification source is required.');
    }
    return null;
  }

  /**
   * 3. Attendance Input & Salary Master (Masked Bank Refs; Zero Raw Bank Dumps)
   */
  function recordAttendanceInput(mcWb, payWb, ctx, payload, options) {
    var sec = authorizePay(mcWb, ctx, 'ATTENDANCE_INPUT', 'CREATE');
    var attSheet = paySheet(payWb, 'ATTENDANCE_INPUT');
    var period = getPeriodOrThrow(payWb, payload.PAY_PERIOD_ID);
    if (period.PERIOD_STATUS === 'CLOSED' || period.PERIOD_STATUS === 'APPROVED') {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Cannot modify attendance for locked/closed period.');
    }

    verifyHrEmployeeIfProvided(payload.EMPLOYEE_ID, options);

    _ValPay.validateRecord({
      fields: [
        { name: 'PAY_PERIOD_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'WORKING_DAYS', type: 'DECIMAL', required: true, min: 0 },
        { name: 'PRESENT_DAYS', type: 'DECIMAL', required: true, min: 0 },
        { name: 'PAID_LEAVE_DAYS', type: 'DECIMAL', required: true, min: 0 },
        { name: 'OVERTIME_HOURS', type: 'DECIMAL', required: true, min: 0 },
        { name: 'SOURCE_REF', type: 'TEXT', required: true },
        { name: 'VERIFIED_STATUS', type: 'ENUM', required: true, enumValues: ['PENDING', 'VERIFIED', 'REJECTED'] }
      ]
    }, payload);

    if (Number(payload.PRESENT_DAYS) > Number(payload.WORKING_DAYS)) {
      throw _ErrPay.createAppError('ERR_VAL_RANGE', 'PRESENT_DAYS cannot exceed WORKING_DAYS.');
    }

    var attId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'ATT', attSheet, 'ATTENDANCE_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      ATTENDANCE_ID: attId,
      PAY_PERIOD_ID: payload.PAY_PERIOD_ID,
      EMPLOYEE_ID: String(payload.EMPLOYEE_ID).trim(),
      WORKING_DAYS: Number(payload.WORKING_DAYS),
      PRESENT_DAYS: Number(payload.PRESENT_DAYS),
      PAID_LEAVE_DAYS: Number(payload.PAID_LEAVE_DAYS),
      OVERTIME_HOURS: Number(payload.OVERTIME_HOURS),
      SOURCE_REF: String(payload.SOURCE_REF).trim(),
      VERIFIED_STATUS: payload.VERIFIED_STATUS
    }, sec.auth.user.userId, nowIso);
    _DbPay.appendRowVerified(attSheet, rec, 'ATTENDANCE_ID');
    logPayAudit(mcWb, payWb, sec, 'ATTENDANCE_INPUT', attId, 'CREATE', 'Attendance logged for ' + rec.EMPLOYEE_ID, '', 'VERIFIED_STATUS', '', rec.VERIFIED_STATUS);
    return rec;
  }

  function upsertSalaryStructure(mcWb, payWb, ctx, payload, options) {
    var sec = authorizePay(mcWb, ctx, 'SALARY_MASTER', 'CREATE');
    var salSheet = paySheet(payWb, 'SALARY_MASTER');
    verifyHrEmployeeIfProvided(payload.EMPLOYEE_ID, options);

    _ValPay.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'PAY_TYPE', type: 'ENUM', required: true, enumValues: ['MONTHLY', 'DAILY_RATE'] },
        { name: 'BASIC_OR_DAILY_RATE', type: 'DECIMAL', required: true, gt: 0 },
        { name: 'ALLOWANCES_JSON', type: 'JSON', required: false },
        { name: 'DEDUCTION_RULES_JSON', type: 'JSON', required: false },
        { name: 'BANK_ACCOUNT_MASKED', type: 'TEXT', required: false },
        { name: 'EFFECTIVE_FROM', type: 'DATE', required: true },
        { name: 'EFFECTIVE_TO', type: 'DATE', required: false }
      ],
      datePairs: [['EFFECTIVE_FROM', 'EFFECTIVE_TO']]
    }, payload);

    if (payload.BANK_ACCOUNT_MASKED && !/^\*{4,}[A-Za-z0-9]{4}$/.test(String(payload.BANK_ACCOUNT_MASKED).trim())) {
      throw _ErrPay.createAppError('ERR_VAL_TYPE', 'BANK_ACCOUNT_MASKED must use masked format e.g. ******1234 (never unmasked account number).');
    }

    var salId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'SAL', salSheet, 'SALARY_STRUCTURE_ID');
    var nowIso = new Date().toISOString();
    var allowancesStr = payload.ALLOWANCES_JSON
      ? (typeof payload.ALLOWANCES_JSON === 'string' ? payload.ALLOWANCES_JSON : JSON.stringify(payload.ALLOWANCES_JSON))
      : '{}';
    var dedRulesStr = payload.DEDUCTION_RULES_JSON
      ? (typeof payload.DEDUCTION_RULES_JSON === 'string' ? payload.DEDUCTION_RULES_JSON : JSON.stringify(payload.DEDUCTION_RULES_JSON))
      : '{}';

    var rec = withSysCols({
      SALARY_STRUCTURE_ID: salId,
      EMPLOYEE_ID: String(payload.EMPLOYEE_ID).trim(),
      PAY_TYPE: payload.PAY_TYPE,
      BASIC_OR_DAILY_RATE: Number(payload.BASIC_OR_DAILY_RATE),
      ALLOWANCES_JSON: allowancesStr,
      DEDUCTION_RULES_JSON: dedRulesStr,
      BANK_ACCOUNT_MASKED: payload.BANK_ACCOUNT_MASKED ? String(payload.BANK_ACCOUNT_MASKED).trim() : '',
      EFFECTIVE_FROM: payload.EFFECTIVE_FROM,
      EFFECTIVE_TO: payload.EFFECTIVE_TO || '',
      APPROVED_BY: payload.APPROVED_BY || sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);
    _DbPay.appendRowVerified(salSheet, rec, 'SALARY_STRUCTURE_ID');
    // Audit explicitly redacts BANK_ACCOUNT and SALARY figures
    logPayAudit(mcWb, payWb, sec, 'SALARY_MASTER', salId, 'CREATE', 'Salary structure created for ' + rec.EMPLOYEE_ID, '', 'SALARY_RATE', '', rec.BASIC_OR_DAILY_RATE);
    return rec;
  }

  /**
   * 4. Server-Only Payroll Calculation Engine (Reads Legal Config + Salary Master + Verified Attendance + Approved Adjustments)
   */
  function calculatePayrollForPeriod(mcWb, payWb, ctx, payload, options) {
    var sec = authorizePay(mcWb, ctx, 'PAYROLL_REGISTER', 'CREATE');
    var period = getPeriodOrThrow(payWb, payload.PAY_PERIOD_ID);
    if (period.PERIOD_STATUS === 'CLOSED' || period.PERIOD_STATUS === 'APPROVED') {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Cannot calculate payroll on approved or closed period.');
    }

    // Fail-closed statutory config check (OMD-006 Opt B) BEFORE generating any ID
    var cfg = resolveApprovedStatutoryConfig(payWb, String(period.END_DATE).slice(0, 10));

    var salRows = _DbPay.readSheetAsObjects(paySheet(payWb, 'SALARY_MASTER')).rows;
    var attRows = _DbPay.readSheetAsObjects(paySheet(payWb, 'ATTENDANCE_INPUT')).rows;
    var adjRows = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAYROLL_ADJUSTMENTS')).rows;
    var regSheet = paySheet(payWb, 'PAYROLL_REGISTER');
    var existingReg = _DbPay.readSheetAsObjects(regSheet).rows;

    var att = null;
    for (var a = 0; a < attRows.length; a++) {
      if (attRows[a].PAY_PERIOD_ID === period.PAY_PERIOD_ID && attRows[a].EMPLOYEE_ID === payload.EMPLOYEE_ID &&
          attRows[a].VERIFIED_STATUS === 'VERIFIED') {
        att = attRows[a];
        break;
      }
    }
    if (!att) {
      throw _ErrPay.createAppError('ERR_VAL_FK_INVALID', 'No VERIFIED attendance record found for employee in period.');
    }

    verifyHrEmployeeIfProvided(payload.EMPLOYEE_ID, options);

    var sal = null;
    var pEnd = String(period.END_DATE).slice(0, 10);
    var pStart = String(period.START_DATE).slice(0, 10);
    for (var s = 0; s < salRows.length; s++) {
      var sr = salRows[s];
      var effFrom = String(sr.EFFECTIVE_FROM).slice(0, 10);
      var effTo = sr.EFFECTIVE_TO ? String(sr.EFFECTIVE_TO).slice(0, 10) : '';
      if (sr.EMPLOYEE_ID === payload.EMPLOYEE_ID && effFrom <= pEnd && (!effTo || effTo >= pStart)) {
        if (!sal || effFrom >= String(sal.EFFECTIVE_FROM).slice(0, 10)) {
          sal = sr;
        }
      }
    }
    if (!sal) {
      throw _ErrPay.createAppError('ERR_VAL_FK_INVALID', 'No active SALARY_MASTER structure found for employee.');
    }

    var idempKey = period.PAY_PERIOD_ID + ':' + payload.EMPLOYEE_ID;
    var returnedExisting = null;
    for (var e = 0; e < existingReg.length; e++) {
      if (existingReg[e].IDEMPOTENCY_KEY === idempKey) {
        if (existingReg[e].APPROVAL_STATUS === 'RETURNED') {
          returnedExisting = existingReg[e];
          break;
        }
        throw _ErrPay.createAppError('ERR_DUP_TXN', 'Payroll already calculated for ' + idempKey);
      }
    }

    // Server-side Earnings calculation
    var paidUnits = Number(att.PRESENT_DAYS) + Number(att.PAID_LEAVE_DAYS);
    var basePay = 0;
    var hourlyBase = 0;
    if (sal.PAY_TYPE === 'DAILY_RATE') {
      basePay = Number(sal.BASIC_OR_DAILY_RATE) * paidUnits;
      hourlyBase = Number(sal.BASIC_OR_DAILY_RATE) / cfg.MONTHLY_WORKING_HOURS_PER_DAY;
    } else {
      var denom = Number(att.WORKING_DAYS) || period.CALENDAR_DAYS;
      basePay = denom > 0 ? (Number(sal.BASIC_OR_DAILY_RATE) * (paidUnits / denom)) : 0;
      hourlyBase = denom > 0 ? ((Number(sal.BASIC_OR_DAILY_RATE) / denom) / cfg.MONTHLY_WORKING_HOURS_PER_DAY) : 0;
    }

    var allowancesObj = sal.ALLOWANCES_JSON ? JSON.parse(sal.ALLOWANCES_JSON) : {};
    var allowTotal = 0;
    for (var ak in allowancesObj) {
      if (Object.prototype.hasOwnProperty.call(allowancesObj, ak)) {
        allowTotal += Number(allowancesObj[ak]) || 0;
      }
    }

    var otPay = applyRounding((Number(att.OVERTIME_HOURS) || 0) * hourlyBase * cfg.OVERTIME_MULTIPLIER, cfg.ROUNDING_RULE);

    // Approved adjustments ONLY
    var adjAdd = 0;
    var adjDed = 0;
    for (var j = 0; j < adjRows.length; j++) {
      var aj = adjRows[j];
      if (aj.PAY_PERIOD_ID === period.PAY_PERIOD_ID && aj.EMPLOYEE_ID === payload.EMPLOYEE_ID && aj.APPROVAL_STATUS === 'APPROVED') {
        if (aj.ADJUSTMENT_TYPE === 'ADDITION' || aj.ADJUSTMENT_TYPE === 'ARREAR') { adjAdd += Number(aj.AMOUNT) || 0; }
        if (aj.ADJUSTMENT_TYPE === 'DEDUCTION' || aj.ADJUSTMENT_TYPE === 'ADVANCE_RECOVERY') { adjDed += Number(aj.AMOUNT) || 0; }
      }
    }

    var grossEarnings = applyRounding(basePay + allowTotal + otPay + adjAdd, cfg.ROUNDING_RULE);

    // Configured statutory deductions gated per SALARY_MASTER.DEDUCTION_RULES_JSON
    var dedFlags = sal.DEDUCTION_RULES_JSON ? JSON.parse(sal.DEDUCTION_RULES_JSON) : {};
    var pfDed = dedFlags.PF ? applyRounding(basePay * cfg.PF_RATE, cfg.ROUNDING_RULE) : 0;
    var esicDed = dedFlags.ESIC ? applyRounding(grossEarnings * cfg.ESIC_RATE, cfg.ROUNDING_RULE) : 0;
    var ptDed = dedFlags.PT ? applyRounding(cfg.PT_AMOUNT, cfg.ROUNDING_RULE) : 0;
    var tdsDed = dedFlags.TDS ? applyRounding(grossEarnings * cfg.TDS_RATE, cfg.ROUNDING_RULE) : 0;
    var totalDeductions = applyRounding(pfDed + esicDed + ptDed + tdsDed + adjDed, cfg.ROUNDING_RULE);
    var netPay = applyRounding(grossEarnings - totalDeductions, cfg.ROUNDING_RULE);

    if (netPay < 0) {
      throw _ErrPay.createAppError('ERR_VAL_RANGE', 'Calculated NET_PAY cannot be negative; review adjustments.');
    }

    var nowIso = new Date().toISOString();
    var breakup = {
      basePay: applyRounding(basePay, cfg.ROUNDING_RULE),
      allowances: allowTotal,
      overtimePay: otPay,
      adjAdditions: adjAdd,
      pf: pfDed,
      esic: esicDed,
      pt: ptDed,
      tds: tdsDed,
      adjDeductions: adjDed
    };

    var payId;
    var rec;
    if (returnedExisting) {
      payId = returnedExisting.PAYROLL_ID;
      rec = _DbPay.updateRowVerified(regSheet, 'PAYROLL_ID', payId, {
        WORKING_DAYS: att.WORKING_DAYS,
        PRESENT_DAYS: att.PRESENT_DAYS,
        EARNINGS: grossEarnings,
        DEDUCTIONS: totalDeductions,
        NET_PAY: netPay,
        APPROVAL_STATUS: 'CALCULATED',
        APPROVED_BY: '',
        APPROVED_AT: '',
        OVERTIME_HOURS: att.OVERTIME_HOURS,
        OVERTIME_PAY: otPay,
        STATUTORY_BREAKUP_JSON: JSON.stringify(breakup),
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      }).record;
    } else {
      payId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PAY', regSheet, 'PAYROLL_ID');
      rec = withSysCols({
        PAYROLL_ID: payId,
        EMPLOYEE_ID: payload.EMPLOYEE_ID,
        PAY_PERIOD_ID: period.PAY_PERIOD_ID,
        WORKING_DAYS: att.WORKING_DAYS,
        PRESENT_DAYS: att.PRESENT_DAYS,
        EARNINGS: grossEarnings,
        DEDUCTIONS: totalDeductions,
        NET_PAY: netPay,
        APPROVAL_STATUS: 'CALCULATED',
        APPROVED_BY: '',
        APPROVED_AT: '',
        PAYROLL_MODE: period.PAYROLL_MODE,
        OVERTIME_HOURS: att.OVERTIME_HOURS,
        OVERTIME_PAY: otPay,
        STATUTORY_BREAKUP_JSON: JSON.stringify(breakup),
        PAYMENT_STATUS: 'UNPAID',
        PAYMENT_DATE: '',
        IDEMPOTENCY_KEY: idempKey
      }, sec.auth.user.userId, nowIso);
      _DbPay.appendRowVerified(regSheet, rec, 'PAYROLL_ID');
    }

    if (period.PERIOD_STATUS === 'OPEN') {
      _DbPay.updateRowVerified(paySheet(payWb, 'PAY_PERIODS'), 'PAY_PERIOD_ID', period.PAY_PERIOD_ID, {
        PERIOD_STATUS: 'PROCESSING', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
      });
    }

    logPayAudit(mcWb, payWb, sec, 'PAYROLL_REGISTER', payId, 'CALCULATE', 'Calculated payroll row (amounts masked)', '', 'NET_PAY', '', netPay);
    return rec;
  }

  /**
   * 5. Adjustments & Dual-Control Workflows (BHLS-APR-00005 & BHLS-APR-00006)
   */
  function submitPayrollAdjustment(mcWb, payWb, ctx, payload) {
    var sec = authorizePay(mcWb, ctx, 'PAYROLL_ADJUSTMENTS', 'CREATE');
    var period = getPeriodOrThrow(payWb, payload.PAY_PERIOD_ID);
    if (period.PERIOD_STATUS === 'CLOSED' || period.PERIOD_STATUS === 'APPROVED') {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Cannot add adjustment to approved or closed period.');
    }

    _ValPay.validateRecord({
      fields: [
        { name: 'PAY_PERIOD_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'ADJUSTMENT_TYPE', type: 'ENUM', required: true, enumValues: ['ADDITION', 'DEDUCTION', 'ARREAR', 'ADVANCE_RECOVERY'] },
        { name: 'AMOUNT', type: 'DECIMAL', required: true, gt: 0 },
        { name: 'REASON', type: 'TEXT', required: true }
      ]
    }, payload);

    var padSheet = paySheet(payWb, 'PAYROLL_ADJUSTMENTS');
    var padId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PAD', padSheet, 'ADJUSTMENT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      ADJUSTMENT_ID: padId,
      PAY_PERIOD_ID: payload.PAY_PERIOD_ID,
      EMPLOYEE_ID: String(payload.EMPLOYEE_ID).trim(),
      ADJUSTMENT_TYPE: payload.ADJUSTMENT_TYPE,
      AMOUNT: Number(payload.AMOUNT),
      REASON: String(payload.REASON).trim(),
      APPROVAL_STATUS: 'SUBMITTED',
      APPROVED_BY: ''
    }, sec.auth.user.userId, nowIso);
    _DbPay.appendRowVerified(padSheet, rec, 'ADJUSTMENT_ID');
    logPayAudit(mcWb, payWb, sec, 'PAYROLL_ADJUSTMENTS', padId, 'CREATE', 'Submitted adjustment ' + rec.ADJUSTMENT_TYPE, '', 'DEDUCTIONS', '', rec.AMOUNT);
    return rec;
  }

  function decidePayrollAdjustment(mcWb, payWb, ctx, payload) {
    var tables = loadMcAuthTables(mcWb);
    var padSheet = paySheet(payWb, 'PAYROLL_ADJUSTMENTS');
    var rows = _DbPay.readSheetAsObjects(padSheet).rows;
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].ADJUSTMENT_ID === payload.ADJUSTMENT_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrPay.createAppError('ERR_VAL_FK_INVALID', 'Payroll adjustment not found.');
    }
    if (target.APPROVAL_STATUS !== 'SUBMITTED') {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Adjustment already decided.');
    }
    var period = getPeriodOrThrow(payWb, target.PAY_PERIOD_ID);
    if (period.PERIOD_STATUS === 'CLOSED') {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Cannot decide adjustment on closed period.');
    }

    var decision = String(payload.DECISION || '').trim().toUpperCase();
    var wf = _WfPay.processDecision({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: 'PAYROLL_ADJUSTMENTS',
      workflowType: 'PAYROLL_ADJUSTMENT',
      decision: decision,
      reason: payload.REASON,
      targetRecord: Object.assign({ RECORD_ID: target.ADJUSTMENT_ID }, target),
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      approvalMatrix: tables.approvalMatrix,
      auditSink: mcSheet(mcWb, 'AUDIT_LOG')
    });

    var nextStatus = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    var res = _DbPay.updateRowVerified(padSheet, 'ADJUSTMENT_ID', target.ADJUSTMENT_ID, {
      APPROVAL_STATUS: nextStatus,
      APPROVED_BY: wf.APPROVING_USER,
      UPDATED_AT: wf.DECISION_TIME,
      UPDATED_BY: wf.APPROVING_USER
    });
    return res.record;
  }

  function submitPeriodForApproval(mcWb, payWb, ctx, payPeriodId) {
    var sec = authorizePay(mcWb, ctx, 'PAY_PERIODS', 'SUBMIT');
    var period = getPeriodOrThrow(payWb, payPeriodId);
    _ValPay.validateStateTransition('PAY_PERIODS', period.PERIOD_STATUS, 'UNDER_REVIEW');

    var regSheet = paySheet(payWb, 'PAYROLL_REGISTER');
    var regRows = _DbPay.readSheetAsObjects(regSheet).rows;
    var count = 0;
    var nowIso = new Date().toISOString();
    for (var i = 0; i < regRows.length; i++) {
      if (regRows[i].PAY_PERIOD_ID === payPeriodId && regRows[i].APPROVAL_STATUS === 'CALCULATED') {
        _DbPay.updateRowVerified(regSheet, 'PAYROLL_ID', regRows[i].PAYROLL_ID, {
          APPROVAL_STATUS: 'SUBMITTED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
        });
        count += 1;
      }
    }
    if (count === 0) {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Cannot submit empty period without CALCULATED payroll rows.');
    }

    var res = _DbPay.updateRowVerified(paySheet(payWb, 'PAY_PERIODS'), 'PAY_PERIOD_ID', payPeriodId, {
      PERIOD_STATUS: 'UNDER_REVIEW',
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    logPayAudit(mcWb, payWb, sec, 'PAY_PERIODS', payPeriodId, 'UPDATE', 'Submitted ' + count + ' rows for approval', '', 'PERIOD_STATUS', period.PERIOD_STATUS, 'UNDER_REVIEW');
    return res.record;
  }

  function decidePayrollPeriod(mcWb, payWb, ctx, payload) {
    var tables = loadMcAuthTables(mcWb);
    var period = getPeriodOrThrow(payWb, payload.PAY_PERIOD_ID);
    var decision = String(payload.DECISION || '').trim().toUpperCase();
    var targetStatus = decision === 'APPROVED' ? 'APPROVED' : 'PROCESSING';
    _ValPay.validateStateTransition('PAY_PERIODS', period.PERIOD_STATUS, targetStatus);

    var wf = _WfPay.processDecision({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: 'PAY_PERIODS',
      workflowType: 'PAYROLL_PERIOD_CLOSE',
      decision: decision,
      reason: payload.REASON,
      targetRecord: { RECORD_ID: period.PAY_PERIOD_ID, CREATED_BY: period.UPDATED_BY || period.CREATED_BY },
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      approvalMatrix: tables.approvalMatrix,
      auditSink: mcSheet(mcWb, 'AUDIT_LOG')
    });

    var papSheet = paySheet(payWb, 'PAYROLL_APPROVALS');
    var papId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PAP', papSheet, 'PAY_APPROVAL_ID');
    _DbPay.appendRowVerified(papSheet, withSysCols({
      PAY_APPROVAL_ID: papId,
      PAY_PERIOD_ID: period.PAY_PERIOD_ID,
      INITIATED_BY: period.UPDATED_BY || period.CREATED_BY,
      APPROVING_USER: wf.APPROVING_USER,
      DECISION: decision,
      DECISION_TIME: wf.DECISION_TIME,
      REASON: wf.REASON || ''
    }, wf.APPROVING_USER, wf.DECISION_TIME), 'PAY_APPROVAL_ID');

    var regSheet = paySheet(payWb, 'PAYROLL_REGISTER');
    var regRows = _DbPay.readSheetAsObjects(regSheet).rows;
    var rowStatus = decision === 'APPROVED' ? 'APPROVED' : 'RETURNED';
    for (var i = 0; i < regRows.length; i++) {
      if (regRows[i].PAY_PERIOD_ID === period.PAY_PERIOD_ID && regRows[i].APPROVAL_STATUS === 'SUBMITTED') {
        _DbPay.updateRowVerified(regSheet, 'PAYROLL_ID', regRows[i].PAYROLL_ID, {
          APPROVAL_STATUS: rowStatus,
          APPROVED_BY: decision === 'APPROVED' ? wf.APPROVING_USER : '',
          APPROVED_AT: decision === 'APPROVED' ? wf.DECISION_TIME : '',
          UPDATED_AT: wf.DECISION_TIME,
          UPDATED_BY: wf.APPROVING_USER
        });
      }
    }

    var res = _DbPay.updateRowVerified(paySheet(payWb, 'PAY_PERIODS'), 'PAY_PERIOD_ID', period.PAY_PERIOD_ID, {
      PERIOD_STATUS: targetStatus, UPDATED_AT: wf.DECISION_TIME, UPDATED_BY: wf.APPROVING_USER
    });
    return res.record;
  }

  function closePayPeriod(mcWb, payWb, ctx, payPeriodId) {
    var sec = authorizePay(mcWb, ctx, 'PAY_PERIODS', 'APPROVE');
    var period = getPeriodOrThrow(payWb, payPeriodId);
    _ValPay.validateStateTransition('PAY_PERIODS', period.PERIOD_STATUS, 'CLOSED');
    var nowIso = new Date().toISOString();
    var res = _DbPay.updateRowVerified(paySheet(payWb, 'PAY_PERIODS'), 'PAY_PERIOD_ID', payPeriodId, {
      PERIOD_STATUS: 'CLOSED', CLOSED_BY: sec.auth.user.userId, CLOSED_AT: nowIso, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logPayAudit(mcWb, payWb, sec, 'PAY_PERIODS', payPeriodId, 'CLOSE', 'Closed payroll period cleanly', '', 'PERIOD_STATUS', 'APPROVED', 'CLOSED');
    return res.record;
  }

  /**
   * 6. Payslip Generation (Approved Payroll Rows Only) & Backup Manifest
   */
  function generatePayslip(mcWb, payWb, ctx, payload) {
    var sec = authorizePay(mcWb, ctx, 'PAYSLIP_REGISTER', 'CREATE');
    var regRows = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAYROLL_REGISTER')).rows;
    var reg = null;
    for (var i = 0; i < regRows.length; i++) {
      if (regRows[i].PAYROLL_ID === payload.PAYROLL_ID) { reg = regRows[i]; break; }
    }
    if (!reg) {
      throw _ErrPay.createAppError('ERR_VAL_FK_INVALID', 'Payroll record not found.');
    }
    if (reg.APPROVAL_STATUS !== 'APPROVED' && reg.APPROVAL_STATUS !== 'PAID') {
      throw _ErrPay.createAppError('ERR_VAL_STATE', 'Payslips can only be generated for APPROVED or PAID payroll rows.');
    }

    if (payload.DRIVE_FILE_ID) {
      var refCheck = _FilePay.verifyDriveFileReference(payload.DRIVE_FILE_ID);
      if (refCheck.status === 'BROKEN_REF') { throw _ErrPay.createAppError('ERR_FILE_BROKEN_REF'); }
    }

    var pslSheet = paySheet(payWb, 'PAYSLIP_REGISTER');
    var pslId = _IdPay.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PSL', pslSheet, 'PAYSLIP_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      PAYSLIP_ID: pslId,
      PAYROLL_ID: reg.PAYROLL_ID,
      EMPLOYEE_ID: reg.EMPLOYEE_ID,
      PAY_PERIOD_ID: reg.PAY_PERIOD_ID,
      DRIVE_FILE_ID: payload.DRIVE_FILE_ID || '',
      GENERATED_AT: nowIso,
      PAYSLIP_STATUS: payload.PAYSLIP_STATUS || 'GENERATED'
    }, sec.auth.user.userId, nowIso);
    _DbPay.appendRowVerified(pslSheet, rec, 'PAYSLIP_ID');
    logPayAudit(mcWb, payWb, sec, 'PAYSLIP_REGISTER', pslId, 'CREATE', 'Generated payslip for ' + reg.EMPLOYEE_ID, '', 'PAYSLIP_STATUS', '', rec.PAYSLIP_STATUS);
    return rec;
  }

  function getPayrollSummary(mcWb, payWb, ctx) {
    var sec = authorizePay(mcWb, ctx, 'PAY_PERIODS', 'VIEW');
    var periods = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAY_PERIODS')).rows;
    var regs = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAYROLL_REGISTER')).rows;
    var slips = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAYSLIP_REGISTER')).rows;
    var cfgs = _DbPay.readSheetAsObjects(paySheet(payWb, 'PAYROLL_CONFIG')).rows;

    return {
      portalCode: '03_PAYROLL',
      user: sec.auth.user,
      refreshedAt: new Date().toISOString(),
      metrics: {
        configuredRules: cfgs.length,
        payPeriods: periods.length,
        calculatedRows: regs.length,
        payslips: slips.length
      }
    };
  }

  function createBackupManifest(mcWb, payWb, ctx, snapshotFileId) {
    authorizePay(mcWb, ctx, 'PAYROLL_CONFIG', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_PaySch.PAYROLL_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = payWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpPay.buildBackupManifest('03_PAYROLL', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    setPayrollConfig: setPayrollConfig,
    resolveApprovedStatutoryConfig: resolveApprovedStatutoryConfig,
    createPayPeriod: createPayPeriod,
    recordAttendanceInput: recordAttendanceInput,
    upsertSalaryStructure: upsertSalaryStructure,
    calculatePayrollForPeriod: calculatePayrollForPeriod,
    submitPayrollAdjustment: submitPayrollAdjustment,
    decidePayrollAdjustment: decidePayrollAdjustment,
    submitPeriodForApproval: submitPeriodForApproval,
    decidePayrollPeriod: decidePayrollPeriod,
    closePayPeriod: closePayPeriod,
    generatePayslip: generatePayslip,
    getPayrollSummary: getPayrollSummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PayrollService: PayrollService };
}
