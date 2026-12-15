/**
 * HRService — Portal 02 (02_HR) Human Resources & Contractor Master Engine
 * Authoritative owner of EMPLOYEE_MASTER (non-deletable), EMPLOYMENT_HISTORY,
 * DEPARTMENT_MASTER, DESIGNATION_MASTER, CONTRACTOR_MASTER, CONTRACTOR_WORKERS,
 * EMPLOYEE_DOCUMENTS, TRAINING_RECORDS, QUALIFICATION_RECORDS, HR_REQUESTS
 * (BHLS-APR-00004 dual-control), and append-only HR_CHANGE_LOG (PII-masked).
 * Publishes strictly minimised non-PII integration feeds (INT-002..INT-005).
 */

var _ErrHr = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbHr = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdHr = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccHr = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValHr = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _AudHr = typeof AuditService !== 'undefined' ? AuditService : require('../../core/AuditService.gs').AuditService;
var _WfHr = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _FileHr = typeof FileService !== 'undefined' ? FileService : require('../../core/FileService.gs').FileService;
var _BkpHr = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _HrSch = typeof HRSchema !== 'undefined' ? HRSchema : require('./HRSchema.gs').HRSchema;

var HRService = (function () {
  var PORTAL_ID = 'PORTAL_02';
  var SCHEMA_VER = '1.0.0';
  var SEPARATED_STATUSES = { RESIGNED: true, TERMINATED: true, RETIRED: true };

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrHr.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name);
    }
    return sh;
  }

  function hrSheet(hrWb, name) {
    var sh = hrWb && typeof hrWb.getSheetByName === 'function' ? hrWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrHr.createAppError('ERR_SYS_CONFIG', 'Missing 02_HR sheet: ' + name);
    }
    return sh;
  }

  function loadMcAuthTables(mcWb) {
    return {
      users: _DbHr.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbHr.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbHr.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbHr.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbHr.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
  }

  function authorizeHr(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = loadMcAuthTables(mcWb);
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccHr.authorize({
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

  function buildActiveSet(rows, pkCol, boolActiveCol, allowedStatuses, statusCol) {
    var map = {};
    for (var i = 0; i < (rows || []).length; i++) {
      var r = rows[i];
      if (!r || !r[pkCol] || String(r.RECORD_STATUS || 'ACTIVE') !== 'ACTIVE') { continue; }
      if (boolActiveCol && r[boolActiveCol] !== true) { continue; }
      if (allowedStatuses && statusCol && allowedStatuses.indexOf(String(r[statusCol])) === -1) { continue; }
      map[String(r[pkCol])] = true;
    }
    return map;
  }

  function logHrAudit(mcWb, hrWb, sec, entityName, recordId, action, summary, corrId, fieldName, oldVal, newVal) {
    var cid = corrId || _ErrHr.createCorrelationId();
    var hrlSheet = hrSheet(hrWb, 'HR_CHANGE_LOG');
    var hrlId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'HRL', hrlSheet, 'HR_LOG_ID');
    var safeSummary = _AudHr.sanitizeAuditValue(fieldName || 'SUMMARY', summary);
    _DbHr.appendRowVerified(hrlSheet, {
      HR_LOG_ID: hrlId,
      EVENT_TIME: new Date().toISOString(),
      USER_ID: sec.auth.user.userId,
      ENTITY_NAME: entityName,
      RECORD_ID: recordId,
      ACTION: action,
      CHANGED_SUMMARY: safeSummary,
      CORRELATION_ID: cid
    }, 'HR_LOG_ID');

    _AudHr.logEvent(sec.auditSheet, {
      userId: sec.auth.user.userId,
      portalId: PORTAL_ID,
      entityName: entityName,
      recordId: recordId,
      action: action,
      fieldName: fieldName || '',
      oldValue: oldVal || '',
      newValue: newVal || '',
      correlationId: cid,
      result: 'SUCCESS'
    });
  }

  function appendHistoryRow(mcWb, hrWb, actorUserId, empId, eventType, effectiveDate, fromVal, toVal, remarks, approvedBy) {
    var emhSheet = hrSheet(hrWb, 'EMPLOYMENT_HISTORY');
    var emhId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EMH', emhSheet, 'HISTORY_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      HISTORY_ID: emhId,
      EMPLOYEE_ID: empId,
      EVENT_TYPE: eventType,
      EFFECTIVE_DATE: effectiveDate,
      FROM_VALUE: fromVal || '',
      TO_VALUE: toVal,
      REMARKS: remarks || '',
      APPROVED_BY: approvedBy || actorUserId
    }, actorUserId, nowIso);
    _DbHr.appendRowVerified(emhSheet, rec, 'HISTORY_ID');
    return rec;
  }

  /**
   * 1. Department & Designation Masters
   */
  function createDepartment(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'DEPARTMENT_MASTER', 'CREATE');
    var deptSheet = hrSheet(hrWb, 'DEPARTMENT_MASTER');
    var existing = _DbHr.readSheetAsObjects(deptSheet).rows;

    _ValHr.validateRecord({
      fields: [
        { name: 'DEPARTMENT_CODE', type: 'TEXT', required: true },
        { name: 'DEPARTMENT_NAME', type: 'TEXT', required: true }
      ]
    }, payload);

    var code = String(payload.DEPARTMENT_CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].DEPARTMENT_CODE).trim().toUpperCase() === code) {
        throw _ErrHr.createAppError('ERR_VAL_UNIQUE_ID', 'Department code already exists: ' + code);
      }
    }

    var deptId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DEP', deptSheet, 'DEPARTMENT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DEPARTMENT_ID: deptId,
      DEPARTMENT_CODE: code,
      DEPARTMENT_NAME: String(payload.DEPARTMENT_NAME).trim(),
      HEAD_EMPLOYEE_ID: payload.HEAD_EMPLOYEE_ID || '',
      ACTIVE: payload.ACTIVE !== false
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(deptSheet, rec, 'DEPARTMENT_ID');
    logHrAudit(mcWb, hrWb, sec, 'DEPARTMENT_MASTER', deptId, 'CREATE', 'Department ' + code, '', 'DEPARTMENT_CODE', '', code);
    return rec;
  }

  function createDesignation(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'DESIGNATION_MASTER', 'CREATE');
    var dsgSheet = hrSheet(hrWb, 'DESIGNATION_MASTER');
    var existing = _DbHr.readSheetAsObjects(dsgSheet).rows;

    _ValHr.validateRecord({
      fields: [
        { name: 'DESIGNATION_CODE', type: 'TEXT', required: true },
        { name: 'DESIGNATION_NAME', type: 'TEXT', required: true }
      ]
    }, payload);

    var code = String(payload.DESIGNATION_CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].DESIGNATION_CODE).trim().toUpperCase() === code) {
        throw _ErrHr.createAppError('ERR_VAL_UNIQUE_ID', 'Designation code already exists: ' + code);
      }
    }

    var dsgId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DSG', dsgSheet, 'DESIGNATION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DESIGNATION_ID: dsgId,
      DESIGNATION_CODE: code,
      DESIGNATION_NAME: String(payload.DESIGNATION_NAME).trim(),
      JOB_GRADE: payload.JOB_GRADE || '',
      ACTIVE: payload.ACTIVE !== false
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(dsgSheet, rec, 'DESIGNATION_ID');
    logHrAudit(mcWb, hrWb, sec, 'DESIGNATION_MASTER', dsgId, 'CREATE', 'Designation ' + code, '', 'DESIGNATION_CODE', '', code);
    return rec;
  }

  /**
   * 2. Employee Master & Non-Deletable Lifecycle (Onboarding, Transfer, Separation)
   */
  function onboardEmployee(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'EMPLOYEE_MASTER', 'CREATE');
    var empSheet = hrSheet(hrWb, 'EMPLOYEE_MASTER');
    var depts = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'DEPARTMENT_MASTER')).rows;
    var desigs = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'DESIGNATION_MASTER')).rows;
    var emps = _DbHr.readSheetAsObjects(empSheet).rows;

    var deptSet = buildActiveSet(depts, 'DEPARTMENT_ID', 'ACTIVE');
    var dsgSet = buildActiveSet(desigs, 'DESIGNATION_ID', 'ACTIVE');
    var mgrSet = buildActiveSet(emps, 'EMPLOYEE_ID');

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_NAME', type: 'TEXT', required: true },
        { name: 'EMPLOYMENT_TYPE', type: 'ENUM', required: true, enumValues: ['PERMANENT', 'FIXED_TERM', 'DAILY_WAGE', 'PROBATION', 'TRAINEE'] },
        { name: 'DEPARTMENT_ID', type: 'TEXT', required: true, fkSet: deptSet },
        { name: 'DESIGNATION_ID', type: 'TEXT', required: true, fkSet: dsgSet },
        { name: 'DATE_OF_JOINING', type: 'DATE', required: true },
        { name: 'EMPLOYMENT_STATUS', type: 'ENUM', required: true, enumValues: ['ACTIVE', 'ON_LEAVE', 'SUSPENDED'] },
        { name: 'REPORTING_MANAGER_ID', type: 'TEXT', required: false, fkSet: mgrSet },
        { name: 'WORK_LOCATION', type: 'TEXT', required: true }
      ]
    }, payload);

    if (payload.EMAIL && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.EMAIL).trim())) {
      throw _ErrHr.createAppError('ERR_VAL_TYPE', 'Invalid employee email format.', { EMAIL: 'Invalid email' });
    }
    if (payload.MOBILE_NUMBER && !/^\d{10}$/.test(String(payload.MOBILE_NUMBER).trim())) {
      throw _ErrHr.createAppError('ERR_VAL_TYPE', 'MOBILE_NUMBER must be 10 digits.', { MOBILE_NUMBER: 'Expected 10 digits' });
    }

    var empId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EMP', empSheet, 'EMPLOYEE_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      EMPLOYEE_ID: empId,
      EMPLOYEE_NAME: String(payload.EMPLOYEE_NAME).trim(),
      EMPLOYMENT_TYPE: payload.EMPLOYMENT_TYPE,
      DEPARTMENT_ID: payload.DEPARTMENT_ID,
      DESIGNATION_ID: payload.DESIGNATION_ID,
      DATE_OF_JOINING: payload.DATE_OF_JOINING,
      EMPLOYMENT_STATUS: payload.EMPLOYMENT_STATUS,
      MOBILE_NUMBER: payload.MOBILE_NUMBER ? String(payload.MOBILE_NUMBER).trim() : '',
      EMAIL: payload.EMAIL ? String(payload.EMAIL).trim().toLowerCase() : '',
      REPORTING_MANAGER_ID: payload.REPORTING_MANAGER_ID || '',
      SEPARATION_DATE: '',
      WORK_LOCATION: String(payload.WORK_LOCATION).trim()
    }, sec.auth.user.userId, nowIso);

    _DbHr.appendRowVerified(empSheet, rec, 'EMPLOYEE_ID');
    appendHistoryRow(mcWb, hrWb, sec.auth.user.userId, empId, 'ONBOARDING', rec.DATE_OF_JOINING, '', rec.DEPARTMENT_ID + '/' + rec.EMPLOYMENT_STATUS, 'Initial onboarding', sec.auth.user.userId);
    logHrAudit(mcWb, hrWb, sec, 'EMPLOYEE_MASTER', empId, 'CREATE', 'Onboarded employee ' + rec.EMPLOYMENT_TYPE, '', 'EMPLOYMENT_STATUS', '', rec.EMPLOYMENT_STATUS);
    return rec;
  }

  function transferEmployee(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'EMPLOYEE_MASTER', 'EDIT');
    var empSheet = hrSheet(hrWb, 'EMPLOYEE_MASTER');
    var depts = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'DEPARTMENT_MASTER')).rows;
    var desigs = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'DESIGNATION_MASTER')).rows;
    var emps = _DbHr.readSheetAsObjects(empSheet).rows;

    var deptSet = buildActiveSet(depts, 'DEPARTMENT_ID', 'ACTIVE');
    var dsgSet = buildActiveSet(desigs, 'DESIGNATION_ID', 'ACTIVE');
    var mgrSet = buildActiveSet(emps, 'EMPLOYEE_ID');

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'DEPARTMENT_ID', type: 'TEXT', required: true, fkSet: deptSet },
        { name: 'DESIGNATION_ID', type: 'TEXT', required: true, fkSet: dsgSet },
        { name: 'REPORTING_MANAGER_ID', type: 'TEXT', required: false, fkSet: mgrSet },
        { name: 'EFFECTIVE_DATE', type: 'DATE', required: true },
        { name: 'REMARKS', type: 'TEXT', required: true }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < emps.length; i++) {
      if (emps[i].EMPLOYEE_ID === payload.EMPLOYEE_ID) { target = emps[i]; break; }
    }
    if (!target) {
      throw _ErrHr.createAppError('ERR_VAL_FK_INVALID', 'Employee not found: ' + payload.EMPLOYEE_ID);
    }
    if (SEPARATED_STATUSES[target.EMPLOYMENT_STATUS]) {
      throw _ErrHr.createAppError('ERR_VAL_STATE', 'Cannot transfer separated employee.');
    }
    if (payload.REPORTING_MANAGER_ID && payload.REPORTING_MANAGER_ID === target.EMPLOYEE_ID) {
      throw _ErrHr.createAppError('ERR_VAL_FK_INVALID', 'REPORTING_MANAGER_ID cannot self-reference employee.');
    }

    var nowIso = new Date().toISOString();
    var oldVal = target.DEPARTMENT_ID + '/' + target.DESIGNATION_ID;
    var newVal = payload.DEPARTMENT_ID + '/' + payload.DESIGNATION_ID;
    var res = _DbHr.updateRowVerified(empSheet, 'EMPLOYEE_ID', target.EMPLOYEE_ID, {
      DEPARTMENT_ID: payload.DEPARTMENT_ID,
      DESIGNATION_ID: payload.DESIGNATION_ID,
      REPORTING_MANAGER_ID: payload.REPORTING_MANAGER_ID || target.REPORTING_MANAGER_ID,
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    appendHistoryRow(mcWb, hrWb, sec.auth.user.userId, target.EMPLOYEE_ID, 'TRANSFER', payload.EFFECTIVE_DATE, oldVal, newVal, payload.REMARKS, sec.auth.user.userId);
    logHrAudit(mcWb, hrWb, sec, 'EMPLOYEE_MASTER', target.EMPLOYEE_ID, 'UPDATE', 'Transfer ' + oldVal + ' -> ' + newVal, '', 'DEPARTMENT_ID', oldVal, newVal);
    return res.record;
  }

  function separateEmployee(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'EMPLOYEE_MASTER', 'EDIT');
    var empSheet = hrSheet(hrWb, 'EMPLOYEE_MASTER');
    var emps = _DbHr.readSheetAsObjects(empSheet).rows;

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYMENT_STATUS', type: 'ENUM', required: true, enumValues: ['RESIGNED', 'TERMINATED', 'RETIRED'] },
        { name: 'SEPARATION_DATE', type: 'DATE', required: true },
        { name: 'REMARKS', type: 'TEXT', required: true }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < emps.length; i++) {
      if (emps[i].EMPLOYEE_ID === payload.EMPLOYEE_ID) { target = emps[i]; break; }
    }
    if (!target) {
      throw _ErrHr.createAppError('ERR_VAL_FK_INVALID', 'Employee not found: ' + payload.EMPLOYEE_ID);
    }
    if (SEPARATED_STATUSES[target.EMPLOYMENT_STATUS]) {
      throw _ErrHr.createAppError('ERR_VAL_STATE', 'Employee is already separated.');
    }

    _ValHr.validateRecord({
      fields: [{ name: 'DATE_OF_JOINING', type: 'DATE', required: true }, { name: 'SEPARATION_DATE', type: 'DATE', required: true }],
      datePairs: [['DATE_OF_JOINING', 'SEPARATION_DATE']]
    }, { DATE_OF_JOINING: target.DATE_OF_JOINING, SEPARATION_DATE: payload.SEPARATION_DATE });

    var nowIso = new Date().toISOString();
    var res = _DbHr.updateRowVerified(empSheet, 'EMPLOYEE_ID', target.EMPLOYEE_ID, {
      EMPLOYMENT_STATUS: payload.EMPLOYMENT_STATUS,
      SEPARATION_DATE: payload.SEPARATION_DATE,
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    appendHistoryRow(mcWb, hrWb, sec.auth.user.userId, target.EMPLOYEE_ID, 'SEPARATION', payload.SEPARATION_DATE, target.EMPLOYMENT_STATUS, payload.EMPLOYMENT_STATUS, payload.REMARKS, sec.auth.user.userId);
    logHrAudit(mcWb, hrWb, sec, 'EMPLOYEE_MASTER', target.EMPLOYEE_ID, 'UPDATE', 'Separation recorded (record retained permanently)', '', 'EMPLOYMENT_STATUS', target.EMPLOYMENT_STATUS, payload.EMPLOYMENT_STATUS);
    return res.record;
  }

  /**
   * 3. Contractor Master & Contractor Workers (Authoritative HR Registry per OMD-003)
   */
  function registerContractor(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'CONTRACTOR_MASTER', 'CREATE');
    var ctrSheet = hrSheet(hrWb, 'CONTRACTOR_MASTER');

    _ValHr.validateRecord({
      fields: [
        { name: 'CONTRACTOR_NAME', type: 'TEXT', required: true },
        { name: 'CONTACT_PERSON', type: 'TEXT', required: true },
        { name: 'CONTRACT_REF', type: 'TEXT', required: true },
        { name: 'VALID_FROM', type: 'DATE', required: true },
        { name: 'VALID_TO', type: 'DATE', required: true },
        { name: 'COMPLIANCE_STATUS', type: 'ENUM', required: true, enumValues: ['ELIGIBLE', 'EXPIRED', 'SUSPENDED', 'BLACKLISTED'] }
      ],
      datePairs: [['VALID_FROM', 'VALID_TO']]
    }, payload);

    var ctrId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CTR', ctrSheet, 'CONTRACTOR_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CONTRACTOR_ID: ctrId,
      CONTRACTOR_NAME: String(payload.CONTRACTOR_NAME).trim(),
      CONTACT_PERSON: String(payload.CONTACT_PERSON).trim(),
      CONTACT_PHONE: payload.CONTACT_PHONE || '',
      CONTRACT_REF: String(payload.CONTRACT_REF).trim(),
      VALID_FROM: payload.VALID_FROM,
      VALID_TO: payload.VALID_TO,
      COMPLIANCE_STATUS: payload.COMPLIANCE_STATUS
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(ctrSheet, rec, 'CONTRACTOR_ID');
    logHrAudit(mcWb, hrWb, sec, 'CONTRACTOR_MASTER', ctrId, 'CREATE', 'Registered contractor ' + rec.COMPLIANCE_STATUS, '', 'COMPLIANCE_STATUS', '', rec.COMPLIANCE_STATUS);
    return rec;
  }

  function registerContractorWorker(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'CONTRACTOR_WORKERS', 'CREATE');
    var ctrRows = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'CONTRACTOR_MASTER')).rows;
    var ctrSet = buildActiveSet(ctrRows, 'CONTRACTOR_ID', null, ['ELIGIBLE'], 'COMPLIANCE_STATUS');

    _ValHr.validateRecord({
      fields: [
        { name: 'CONTRACTOR_ID', type: 'TEXT', required: true, fkSet: ctrSet },
        { name: 'WORKER_NAME', type: 'TEXT', required: true },
        { name: 'SKILL_TRADE', type: 'TEXT', required: true },
        { name: 'ID_PROOF_TYPE', type: 'ENUM', required: true, enumValues: ['AADHAAR_MASKED', 'DL', 'PAN', 'VOTER_ID', 'PASSPORT', 'COMPANY_ID'] },
        { name: 'ID_LAST4', type: 'TEXT', required: true },
        { name: 'ELIGIBLE_FROM', type: 'DATE', required: true },
        { name: 'ELIGIBLE_TO', type: 'DATE', required: true },
        { name: 'WORKER_STATUS', type: 'ENUM', required: true, enumValues: ['ACTIVE', 'INACTIVE', 'EXPIRED', 'BLOCKED'] }
      ],
      datePairs: [['ELIGIBLE_FROM', 'ELIGIBLE_TO']]
    }, payload);

    if (!/^[A-Za-z0-9]{4}$/.test(String(payload.ID_LAST4).trim())) {
      throw _ErrHr.createAppError('ERR_VAL_TYPE', 'ID_LAST4 must contain exactly 4 alphanumeric characters.');
    }

    var ctwSheet = hrSheet(hrWb, 'CONTRACTOR_WORKERS');
    var ctwId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CTW', ctwSheet, 'CONTRACTOR_WORKER_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CONTRACTOR_WORKER_ID: ctwId,
      CONTRACTOR_ID: payload.CONTRACTOR_ID,
      WORKER_NAME: String(payload.WORKER_NAME).trim(),
      SKILL_TRADE: String(payload.SKILL_TRADE).trim(),
      ID_PROOF_TYPE: payload.ID_PROOF_TYPE,
      ID_LAST4: String(payload.ID_LAST4).trim().toUpperCase(),
      SAFETY_INDUCTION_DONE: payload.SAFETY_INDUCTION_DONE === true,
      ELIGIBLE_FROM: payload.ELIGIBLE_FROM,
      ELIGIBLE_TO: payload.ELIGIBLE_TO,
      WORKER_STATUS: payload.WORKER_STATUS
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(ctwSheet, rec, 'CONTRACTOR_WORKER_ID');
    logHrAudit(mcWb, hrWb, sec, 'CONTRACTOR_WORKERS', ctwId, 'CREATE', 'Registered contractor worker for ' + rec.CONTRACTOR_ID, '', 'WORKER_STATUS', '', rec.WORKER_STATUS);
    return rec;
  }

  /**
   * 4. Employee Documents (with Broken Drive Ref Check), Training & Qualifications
   */
  function addEmployeeDocument(mcWb, hrWb, ctx, payload, options) {
    var sec = authorizeHr(mcWb, ctx, 'EMPLOYEE_DOCUMENTS', 'CREATE');
    var emps = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_MASTER')).rows;
    var empSet = buildActiveSet(emps, 'EMPLOYEE_ID');

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true, fkSet: empSet },
        { name: 'DOC_TYPE', type: 'ENUM', required: true, enumValues: ['ID_PROOF', 'JOINING_FORM', 'QUALIFICATION_CERT', 'MEDICAL', 'EXIT_LETTER'] },
        { name: 'DRIVE_FILE_ID', type: 'TEXT', required: true },
        { name: 'EXPIRY_DATE', type: 'DATE', required: false }
      ]
    }, payload);

    var opts = options || {};
    if (payload.DOC_HUB_REF_ID && opts.docWb && opts.docWb.getSheetByName && opts.docWb.getSheetByName('DOCUMENT_REGISTER')) {
      var docRows = _DbHr.readSheetAsObjects(opts.docWb.getSheetByName('DOCUMENT_REGISTER')).rows;
      var hubDoc = null;
      for (var dh = 0; dh < docRows.length; dh++) {
        if (String(docRows[dh].DOCUMENT_ID) === String(payload.DOC_HUB_REF_ID).trim()) { hubDoc = docRows[dh]; break; }
      }
      if (!hubDoc || hubDoc.DOCUMENT_STATUS === 'SUPERSEDED' || hubDoc.LINK_HEALTH_STATUS === 'BROKEN_REF') {
        throw _ErrHr.createAppError('ERR_VAL_FK_INVALID', 'DOC_HUB_REF_ID missing, superseded, or broken in 09_DOCUMENT_HUB (INT-013).');
      }
    }

    var refCheck = _FileHr.verifyDriveFileReference(payload.DRIVE_FILE_ID);
    if (refCheck.status === 'BROKEN_REF') {
      throw _ErrHr.createAppError('ERR_FILE_BROKEN_REF');
    }
    var derivedStatus = refCheck.status === 'VERIFIED' ? (payload.VERIFIED_STATUS || 'PENDING') : 'PENDING';

    var edcSheet = hrSheet(hrWb, 'EMPLOYEE_DOCUMENTS');
    var edcId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EDC', edcSheet, 'EMP_DOC_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      EMP_DOC_ID: edcId,
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      DOC_TYPE: payload.DOC_TYPE,
      DRIVE_FILE_ID: String(payload.DRIVE_FILE_ID).trim(),
      DOC_HUB_REF_ID: payload.DOC_HUB_REF_ID || '',
      EXPIRY_DATE: payload.EXPIRY_DATE || '',
      VERIFIED_STATUS: derivedStatus
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(edcSheet, rec, 'EMP_DOC_ID');
    logHrAudit(mcWb, hrWb, sec, 'EMPLOYEE_DOCUMENTS', edcId, 'CREATE', 'Document ref linked (' + rec.DOC_TYPE + ')', '', 'VERIFIED_STATUS', '', derivedStatus);
    return rec;
  }

  function addTrainingRecord(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'TRAINING_RECORDS', 'CREATE');
    var emps = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_MASTER')).rows;
    var empSet = buildActiveSet(emps, 'EMPLOYEE_ID');

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true, fkSet: empSet },
        { name: 'PROGRAM_NAME', type: 'TEXT', required: true },
        { name: 'TRAINING_TYPE', type: 'ENUM', required: true, enumValues: ['HR_INDUCTION', 'TECHNICAL_SKILL', 'EQUIPMENT_CERT'] },
        { name: 'COMPLETION_DATE', type: 'DATE', required: true },
        { name: 'VALID_UNTIL', type: 'DATE', required: false },
        { name: 'RESULT', type: 'ENUM', required: true, enumValues: ['PASSED', 'FAILED', 'ATTENDED'] }
      ],
      datePairs: [['COMPLETION_DATE', 'VALID_UNTIL']]
    }, payload);

    var htrSheet = hrSheet(hrWb, 'TRAINING_RECORDS');
    var htrId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'HTR', htrSheet, 'HR_TRAINING_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      HR_TRAINING_ID: htrId,
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      PROGRAM_NAME: String(payload.PROGRAM_NAME).trim(),
      TRAINING_TYPE: payload.TRAINING_TYPE,
      COMPLETION_DATE: payload.COMPLETION_DATE,
      VALID_UNTIL: payload.VALID_UNTIL || '',
      RESULT: payload.RESULT,
      EVIDENCE_DRIVE_ID: payload.EVIDENCE_DRIVE_ID || ''
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(htrSheet, rec, 'HR_TRAINING_ID');
    logHrAudit(mcWb, hrWb, sec, 'TRAINING_RECORDS', htrId, 'CREATE', 'Training ' + rec.PROGRAM_NAME, '', 'RESULT', '', rec.RESULT);
    return rec;
  }

  function addQualificationRecord(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'QUALIFICATION_RECORDS', 'CREATE');
    var emps = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_MASTER')).rows;
    var empSet = buildActiveSet(emps, 'EMPLOYEE_ID');

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true, fkSet: empSet },
        { name: 'QUALIFICATION_NAME', type: 'TEXT', required: true },
        { name: 'YEAR_OBTAINED', type: 'INTEGER', required: false, min: 1950, max: 2100 }
      ]
    }, payload);

    var qlfSheet = hrSheet(hrWb, 'QUALIFICATION_RECORDS');
    var qlfId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'QLF', qlfSheet, 'QUALIFICATION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      QUALIFICATION_ID: qlfId,
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      QUALIFICATION_NAME: String(payload.QUALIFICATION_NAME).trim(),
      INSTITUTION: payload.INSTITUTION || '',
      YEAR_OBTAINED: payload.YEAR_OBTAINED ? Number(payload.YEAR_OBTAINED) : '',
      VERIFIED: payload.VERIFIED === true
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(qlfSheet, rec, 'QUALIFICATION_ID');
    logHrAudit(mcWb, hrWb, sec, 'QUALIFICATION_RECORDS', qlfId, 'CREATE', 'Qualification recorded', '', 'QUALIFICATION_NAME', '', rec.QUALIFICATION_NAME);
    return rec;
  }

  /**
   * 5. HR Lifecycle Request Workflow (BHLS-APR-00004 + Anti-Self-Approval)
   */
  function submitHrRequest(mcWb, hrWb, ctx, payload) {
    var sec = authorizeHr(mcWb, ctx, 'HR_REQUESTS', 'CREATE');
    var hrqSheet = hrSheet(hrWb, 'HR_REQUESTS');
    var emps = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_MASTER')).rows;
    var empSet = buildActiveSet(emps, 'EMPLOYEE_ID');
    var existing = _DbHr.readSheetAsObjects(hrqSheet).rows;

    _ValHr.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true, fkSet: empSet },
        { name: 'REQUEST_TYPE', type: 'ENUM', required: true, enumValues: ['ONBOARDING', 'TRANSFER', 'STATUS_UPDATE', 'SEPARATION', 'PROFILE_CORRECTION'] },
        { name: 'REQUEST_PAYLOAD_JSON', type: 'JSON', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    var hrqId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'HRQ', hrqSheet, 'HR_REQUEST_ID');
    var nowIso = new Date().toISOString();
    var jsonStr = typeof payload.REQUEST_PAYLOAD_JSON === 'string' ? payload.REQUEST_PAYLOAD_JSON : JSON.stringify(payload.REQUEST_PAYLOAD_JSON);
    var rec = withSysCols({
      HR_REQUEST_ID: hrqId,
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      REQUEST_TYPE: payload.REQUEST_TYPE,
      REQUEST_PAYLOAD_JSON: jsonStr,
      REQUESTED_BY: sec.auth.user.userId,
      REQUEST_STATUS: 'SUBMITTED',
      APPROVED_BY: '',
      APPROVED_AT: '',
      REJECTION_REASON: '',
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbHr.appendRowVerified(hrqSheet, rec, 'HR_REQUEST_ID');
    logHrAudit(mcWb, hrWb, sec, 'HR_REQUESTS', hrqId, 'CREATE', 'Submitted HR request ' + rec.REQUEST_TYPE, '', 'REQUEST_STATUS', '', 'SUBMITTED');
    return rec;
  }

  function decideHrRequest(mcWb, hrWb, ctx, payload) {
    var tables = loadMcAuthTables(mcWb);
    var hrqSheet = hrSheet(hrWb, 'HR_REQUESTS');
    var rows = _DbHr.readSheetAsObjects(hrqSheet).rows;
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].HR_REQUEST_ID === payload.HR_REQUEST_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrHr.createAppError('ERR_VAL_FK_INVALID', 'HR request not found.');
    }
    if (target.REQUEST_STATUS !== 'SUBMITTED') {
      throw _ErrHr.createAppError('ERR_VAL_STATE', 'Only SUBMITTED HR requests can be decided.');
    }

    var decision = String(payload.DECISION || '').trim().toUpperCase();
    var wf = _WfHr.processDecision({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: 'HR_REQUESTS',
      workflowType: 'HR_LIFECYCLE_REQUEST',
      decision: decision,
      reason: payload.REJECTION_REASON,
      targetRecord: Object.assign({ RECORD_ID: target.HR_REQUEST_ID }, target),
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      approvalMatrix: tables.approvalMatrix,
      auditSink: mcSheet(mcWb, 'AUDIT_LOG')
    });

    var nextStatus = decision === 'APPROVED' ? 'APPROVED' : (decision === 'RETURNED' ? 'RETURNED' : 'REJECTED');
    var res = _DbHr.updateRowVerified(hrqSheet, 'HR_REQUEST_ID', target.HR_REQUEST_ID, {
      REQUEST_STATUS: nextStatus,
      APPROVED_BY: wf.APPROVING_USER,
      APPROVED_AT: wf.DECISION_TIME,
      REJECTION_REASON: decision === 'APPROVED' ? '' : String(payload.REJECTION_REASON || '').trim(),
      UPDATED_AT: wf.DECISION_TIME,
      UPDATED_BY: wf.APPROVING_USER
    });

    var hrlSheet = hrSheet(hrWb, 'HR_CHANGE_LOG');
    var hrlId = _IdHr.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'HRL', hrlSheet, 'HR_LOG_ID');
    _DbHr.appendRowVerified(hrlSheet, {
      HR_LOG_ID: hrlId,
      EVENT_TIME: wf.DECISION_TIME,
      USER_ID: wf.APPROVING_USER,
      ENTITY_NAME: 'HR_REQUESTS',
      RECORD_ID: target.HR_REQUEST_ID,
      ACTION: decision === 'APPROVED' ? 'APPROVE' : 'REJECT',
      CHANGED_SUMMARY: 'Request ' + nextStatus + (wf.REASON ? ': ' + wf.REASON : ''),
      CORRELATION_ID: _ErrHr.createCorrelationId()
    }, 'HR_LOG_ID');

    return res.record;
  }

  /**
   * 6. Minimised Integration Feeds (INT-002..INT-005) — Strictly Non-PII & Non-Salary
   */
  function getMinimisedEmployeeFeed(mcWb, hrWb, ctx) {
    authorizeHr(mcWb, ctx, 'EMPLOYEE_MASTER', 'VIEW');
    var emps = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_MASTER')).rows;
    return emps.map(function (e) {
      return {
        EMPLOYEE_ID: e.EMPLOYEE_ID,
        EMPLOYEE_NAME: e.EMPLOYEE_NAME,
        EMPLOYMENT_TYPE: e.EMPLOYMENT_TYPE,
        DEPARTMENT_ID: e.DEPARTMENT_ID,
        DESIGNATION_ID: e.DESIGNATION_ID,
        DATE_OF_JOINING: e.DATE_OF_JOINING,
        EMPLOYMENT_STATUS: e.EMPLOYMENT_STATUS,
        WORK_LOCATION: e.WORK_LOCATION
      };
    });
  }

  function getContractorEligibilityFeed(mcWb, hrWb, ctx, contractorId) {
    authorizeHr(mcWb, ctx, 'CONTRACTOR_MASTER', 'VIEW');
    var ctrs = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'CONTRACTOR_MASTER')).rows;
    var target = null;
    for (var i = 0; i < ctrs.length; i++) {
      if (ctrs[i].CONTRACTOR_ID === contractorId) { target = ctrs[i]; break; }
    }
    if (!target) {
      throw _ErrHr.createAppError('ERR_VAL_FK_INVALID', 'Contractor not found: ' + contractorId);
    }
    return {
      CONTRACTOR_ID: target.CONTRACTOR_ID,
      CONTRACTOR_NAME: target.CONTRACTOR_NAME,
      CONTRACT_VALID_TO: target.VALID_TO,
      ELIGIBILITY_STATUS: target.COMPLIANCE_STATUS === 'ELIGIBLE' ? 'ELIGIBLE' : 'SUSPENDED',
      SOURCE_SYNCED_AT: new Date().toISOString()
    };
  }

  /**
   * 7. Non-Fabricated HR Summary Dashboard & Backup Manifest
   */
  function getDashboardAndSummary(mcWb, hrWb, ctx) {
    var sec = authorizeHr(mcWb, ctx, 'HR_SUMMARY', 'VIEW');
    var emps = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_MASTER')).rows;
    var ctrs = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'CONTRACTOR_MASTER')).rows;
    var workers = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'CONTRACTOR_WORKERS')).rows;
    var reqs = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'HR_REQUESTS')).rows;
    var docs = _DbHr.readSheetAsObjects(hrSheet(hrWb, 'EMPLOYEE_DOCUMENTS')).rows;

    var activeEmp = 0;
    var sepEmp = 0;
    for (var e = 0; e < emps.length; e++) {
      if (emps[e].EMPLOYMENT_STATUS === 'ACTIVE') { activeEmp += 1; }
      if (SEPARATED_STATUSES[emps[e].EMPLOYMENT_STATUS]) { sepEmp += 1; }
    }
    var pendingReq = 0;
    for (var q = 0; q < reqs.length; q++) {
      if (reqs[q].REQUEST_STATUS === 'SUBMITTED') { pendingReq += 1; }
    }

    return {
      portalCode: '02_HR',
      user: sec.auth.user,
      refreshedAt: new Date().toISOString(),
      metrics: {
        totalEmployees: emps.length,
        activeEmployees: activeEmp,
        separatedEmployees: sepEmp,
        totalContractors: ctrs.length,
        totalContractorWorkers: workers.length,
        pendingHrRequests: pendingReq,
        linkedDocuments: docs.length
      }
    };
  }

  function createBackupManifest(mcWb, hrWb, ctx, snapshotFileId) {
    authorizeHr(mcWb, ctx, 'EMPLOYEE_MASTER', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_HrSch.HR_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = hrWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpHr.buildBackupManifest('02_HR', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    createDepartment: createDepartment,
    createDesignation: createDesignation,
    onboardEmployee: onboardEmployee,
    transferEmployee: transferEmployee,
    separateEmployee: separateEmployee,
    registerContractor: registerContractor,
    registerContractorWorker: registerContractorWorker,
    addEmployeeDocument: addEmployeeDocument,
    addTrainingRecord: addTrainingRecord,
    addQualificationRecord: addQualificationRecord,
    submitHrRequest: submitHrRequest,
    decideHrRequest: decideHrRequest,
    getMinimisedEmployeeFeed: getMinimisedEmployeeFeed,
    getContractorEligibilityFeed: getContractorEligibilityFeed,
    getDashboardAndSummary: getDashboardAndSummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HRService: HRService };
}
