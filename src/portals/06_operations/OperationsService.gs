/**
 * OperationsService — Portal 06 (06_OPERATIONS) Equipment, Work Order & Daily Execution Service
 * Implements OMD-008 configurable equipment category/unit lookup validation (no invented categories),
 * fail-closed Permit-to-Work enforcement (INT-011), active HR verification (INT-005),
 * equipment meter/downtime invariants, dual-control BHLS-APR-00011 WO release/completion,
 * and append-only OPERATIONS_AUDIT logging.
 */

var _ErrOp = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbOp = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdOp = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccOp = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValOp = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _WfOp = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _BkpOp = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _OpSch = typeof OperationsSchema !== 'undefined' ? OperationsSchema : require('./OperationsSchema.gs').OperationsSchema;

var OperationsService = (function () {
  var PORTAL_ID = 'PORTAL_06';
  var SCHEMA_VER = '1.0.0';

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrOp.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name); }
    return sh;
  }

  function opsSheet(opsWb, name) {
    var sh = opsWb && typeof opsWb.getSheetByName === 'function' ? opsWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrOp.createAppError('ERR_SYS_CONFIG', 'Missing 06_OPERATIONS sheet: ' + name); }
    return sh;
  }

  function authorizeOps(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = {
      users: _DbOp.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbOp.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbOp.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbOp.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbOp.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccOp.authorize({
      ctx: ctx, portalId: PORTAL_ID, moduleName: moduleName, action: action, targetRecord: targetRecord,
      users: tables.users, accessGroups: tables.accessGroups, groupMembers: tables.groupMembers,
      permissions: tables.permissions, auditSink: auditSheet
    });
    return { auth: auth, tables: tables, auditSheet: auditSheet };
  }

  function withSysCols(row, userId, nowIso) {
    return Object.assign({}, row, {
      RECORD_STATUS: row.RECORD_STATUS || 'ACTIVE',
      CREATED_AT: row.CREATED_AT || nowIso, CREATED_BY: row.CREATED_BY || userId,
      UPDATED_AT: nowIso, UPDATED_BY: userId, SOURCE_PORTAL: PORTAL_ID, SCHEMA_VERSION: SCHEMA_VER
    });
  }

  function logOpsAudit(mcWb, opsWb, sec, entityName, recordId, action, summary, corrId) {
    var sheet = opsSheet(opsWb, 'OPERATIONS_AUDIT');
    var opuId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'OPU', sheet, 'OPS_AUDIT_ID');
    _DbOp.appendRowVerified(sheet, {
      OPS_AUDIT_ID: opuId, EVENT_TIME: new Date().toISOString(), USER_ID: sec.auth.user.userId,
      ENTITY_NAME: entityName, RECORD_ID: recordId, ACTION: action,
      SUMMARY: String(summary || ''), CORRELATION_ID: corrId || _ErrOp.createCorrelationId()
    }, 'OPS_AUDIT_ID');
    return opuId;
  }

  function findRow(rows, keyCol, keyVal) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][keyCol]) === String(keyVal)) { return rows[i]; }
    }
    return null;
  }

  function assertApprovedLookup(mcWb, category, code, label) {
    var rows = _DbOp.readSheetAsObjects(mcSheet(mcWb, 'LOOKUP_MASTER')).rows;
    var activeSet = {};
    var count = 0;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].DOMAIN || '').toUpperCase() === category && rows[i].ACTIVE !== false) {
        count++;
        activeSet[String(rows[i].CODE || '').trim().toUpperCase()] = true;
      }
    }
    if (count === 0) {
      throw _ErrOp.createAppError('ERR_SYS_CONFIG', 'Approved ' + category + ' master entries must be seeded in LOOKUP_MASTER per OMD-008.');
    }
    var val = String(code || '').trim().toUpperCase();
    if (!activeSet[val]) {
      throw _ErrOp.createAppError('ERR_VAL_ENUM', 'Unapproved ' + label + ': ' + val);
    }
    return val;
  }

  function verifyHrEmployee(empId, options) {
    var cleanId = String(empId || '').trim();
    if (!cleanId) { throw _ErrOp.createAppError('ERR_VAL_REQUIRED', 'Employee ID is required.'); }
    var opts = options || {};
    var rows = Array.isArray(opts.hrEmployees) ? opts.hrEmployees
      : (opts.hrWb && opts.hrWb.getSheetByName && opts.hrWb.getSheetByName('EMPLOYEE_MASTER')
        ? _DbOp.readSheetAsObjects(opts.hrWb.getSheetByName('EMPLOYEE_MASTER')).rows : null);
    if (rows) {
      var m = findRow(rows, 'EMPLOYEE_ID', cleanId);
      if (!m || String(m.EMPLOYMENT_STATUS || '').toUpperCase() !== 'ACTIVE') {
        throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Employee unavailable or not ACTIVE in 02_HR (INT-005): ' + cleanId);
      }
      return m;
    }
    if (opts.requireLiveHr === true) {
      throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', '02_HR source required for INT-005.');
    }
    if (!/^BHLS-EMP-\d+$/.test(cleanId)) {
      throw _ErrOp.createAppError('ERR_VAL_FK_INVALID', 'Invalid employee ID format: ' + cleanId);
    }
    return null;
  }

  /**
   * INT-011 Fail-Closed Safety Permit Verification.
   */
  function verifySafetyPermitFailClosed(permitId, areaId, options, nowDate) {
    var opts = options || {};
    var permits = Array.isArray(opts.safetyPermits) ? opts.safetyPermits
      : (opts.safetyWb && opts.safetyWb.getSheetByName && opts.safetyWb.getSheetByName('PERMIT_REGISTER')
        ? _DbOp.readSheetAsObjects(opts.safetyWb.getSheetByName('PERMIT_REGISTER')).rows : null);
    if (!permits) {
      throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', '07_SAFETY permit registry unavailable (INT-011 fail-closed).');
    }
    var p = findRow(permits, 'PERMIT_ID', permitId);
    if (!p || p.PERMIT_STATUS !== 'APPROVED_ACTIVE') {
      throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Safety permit missing or not APPROVED_ACTIVE: ' + permitId);
    }
    if (areaId && p.AREA_ID !== areaId) {
      throw _ErrOp.createAppError('ERR_VAL_FK_INVALID', 'Safety permit AREA_ID does not match Work Order AREA_ID.');
    }
    var nowMs = (nowDate || new Date()).getTime();
    if (p.VALID_FROM && nowMs < Date.parse(p.VALID_FROM)) {
      throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Safety permit not yet active.');
    }
    if (p.VALID_TO && nowMs > Date.parse(p.VALID_TO)) {
      throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Safety permit expired (fail-closed block).');
    }
    return p;
  }

  /**
   * 1. Equipment Master & Status Transitions
   */
  function registerEquipment(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'EQUIPMENT_MASTER', 'CREATE');
    _ValOp.validateRecord({
      fields: [
        { name: 'EQUIPMENT_NAME', type: 'TEXT', required: true },
        { name: 'EQUIPMENT_CATEGORY', type: 'TEXT', required: true },
        { name: 'CAPACITY', type: 'DECIMAL', required: false, min: 0.0001 }
      ]
    }, payload);

    var cat = assertApprovedLookup(mcWb, 'EQUIPMENT_CATEGORY', payload.EQUIPMENT_CATEGORY, 'EQUIPMENT_CATEGORY');
    var capUnit = '';
    if (payload.CAPACITY_UNIT) {
      capUnit = assertApprovedLookup(mcWb, 'CAPACITY_UNIT', payload.CAPACITY_UNIT, 'CAPACITY_UNIT');
    }

    var sheet = opsSheet(opsWb, 'EQUIPMENT_MASTER');
    var eqpNo = String(payload.EQUIPMENT_NUMBER || '').trim().toUpperCase();
    if (eqpNo) {
      var rows = _DbOp.readSheetAsObjects(sheet).rows;
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i].EQUIPMENT_NUMBER || '').toUpperCase() === eqpNo) {
          throw _ErrOp.createAppError('ERR_VAL_UNIQUE_ID', 'Duplicate EQUIPMENT_NUMBER: ' + eqpNo);
        }
      }
    }

    var eqpId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EQP', sheet, 'EQUIPMENT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      EQUIPMENT_ID: eqpId, EQUIPMENT_NAME: String(payload.EQUIPMENT_NAME).trim(),
      EQUIPMENT_CATEGORY: cat, EQUIPMENT_NUMBER: eqpNo,
      CAPACITY: payload.CAPACITY !== undefined && payload.CAPACITY !== '' ? Number(payload.CAPACITY) : '',
      CAPACITY_UNIT: capUnit, EQUIPMENT_STATUS: 'AVAILABLE', HOME_AREA_ID: payload.HOME_AREA_ID || ''
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sheet, rec, 'EQUIPMENT_ID');
    logOpsAudit(mcWb, opsWb, sec, 'EQUIPMENT_MASTER', eqpId, 'CREATE', 'Registered ' + cat + ': ' + rec.EQUIPMENT_NAME);
    return rec;
  }

  function updateEquipmentStatus(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'EQUIPMENT_STATUS', 'EDIT');
    _ValOp.validateRecord({
      fields: [
        { name: 'EQUIPMENT_ID', type: 'TEXT', required: true },
        { name: 'NEW_STATUS', type: 'ENUM', required: true, enumValues: ['AVAILABLE', 'DEPLOYED', 'MAINTENANCE', 'BREAKDOWN', 'RETIRED'] },
        { name: 'FITNESS_VALID_UNTIL', type: 'DATE', required: false }
      ]
    }, payload);

    var mSheet = opsSheet(opsWb, 'EQUIPMENT_MASTER');
    var eqp = findRow(_DbOp.readSheetAsObjects(mSheet).rows, 'EQUIPMENT_ID', payload.EQUIPMENT_ID);
    if (!eqp) { throw _ErrOp.createAppError('ERR_VAL_FK_INVALID', 'Equipment not found.'); }
    if (eqp.EQUIPMENT_STATUS === 'RETIRED') {
      throw _ErrOp.createAppError('ERR_VAL_STATE', 'RETIRED equipment cannot transition.');
    }

    var sSheet = opsSheet(opsWb, 'EQUIPMENT_STATUS');
    var eqsId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EQS', sSheet, 'EQP_STATUS_ID');
    var nowIso = new Date().toISOString();
    var hist = withSysCols({
      EQP_STATUS_ID: eqsId, EQUIPMENT_ID: eqp.EQUIPMENT_ID, STATUS_DATE: nowIso,
      PREVIOUS_STATUS: eqp.EQUIPMENT_STATUS, NEW_STATUS: payload.NEW_STATUS,
      FITNESS_VALID_UNTIL: payload.FITNESS_VALID_UNTIL || '', UPDATED_BY_USER: sec.auth.user.userId,
      REMARKS: String(payload.REMARKS || '')
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sSheet, hist, 'EQP_STATUS_ID');
    _DbOp.updateRowVerified(mSheet, 'EQUIPMENT_ID', eqp.EQUIPMENT_ID, {
      EQUIPMENT_STATUS: payload.NEW_STATUS, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logOpsAudit(mcWb, opsWb, sec, 'EQUIPMENT_STATUS', eqsId, 'UPDATE', eqp.EQUIPMENT_ID + ' ' + eqp.EQUIPMENT_STATUS + '->' + payload.NEW_STATUS);
    return hist;
  }

  /**
   * 2. Work Order Register, Tasks & Fail-Closed Permit Activation (BHLS-APR-00011 + INT-011)
   */
  function createWorkOrder(mcWb, opsWb, ctx, payload, options) {
    var sec = authorizeOps(mcWb, ctx, 'WORK_ORDER_REGISTER', 'CREATE');
    var woSheet = opsSheet(opsWb, 'WORK_ORDER_REGISTER');
    var existing = _DbOp.readSheetAsObjects(woSheet).rows;
    if (payload.IDEMPOTENCY_KEY) {
      var dup = findRow(existing, 'IDEMPOTENCY_KEY', payload.IDEMPOTENCY_KEY);
      if (dup) { return dup; }
    }

    _ValOp.validateRecord({
      fields: [
        { name: 'WORK_DESCRIPTION', type: 'TEXT', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'RESPONSIBLE_PERSON_ID', type: 'TEXT', required: true },
        { name: 'PROJECT_NAME', type: 'TEXT', required: true },
        { name: 'PERMIT_REQUIRED', type: 'BOOLEAN', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true },
        { name: 'PLANNED_START', type: 'DATE', required: false },
        { name: 'PLANNED_END', type: 'DATE', required: false }
      ],
      datePairs: (payload.PLANNED_START && payload.PLANNED_END) ? [['PLANNED_START', 'PLANNED_END']] : []
    }, payload);

    verifyHrEmployee(payload.RESPONSIBLE_PERSON_ID, options);
    var approvedAreaIds = (options && Array.isArray(options.approvedAreaIds)) ? options.approvedAreaIds : null;
    if (!approvedAreaIds && options && options.safetyWb && options.safetyWb.getSheetByName && options.safetyWb.getSheetByName('AREA_MASTER')) {
      var safAreas = _DbOp.readSheetAsObjects(options.safetyWb.getSheetByName('AREA_MASTER')).rows;
      approvedAreaIds = [];
      for (var ar = 0; ar < safAreas.length; ar++) {
        if (safAreas[ar].ACTIVE === true || String(safAreas[ar].ACTIVE).toUpperCase() === 'TRUE') {
          approvedAreaIds.push(safAreas[ar].AREA_ID);
        }
      }
    }
    if (approvedAreaIds && approvedAreaIds.indexOf(payload.AREA_ID) === -1) {
      throw _ErrOp.createAppError('ERR_VAL_FK_INVALID', 'Invalid AREA_ID (INT-010): ' + payload.AREA_ID);
    }

    var woId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'WO', woSheet, 'WORK_ORDER_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      WORK_ORDER_ID: woId, WORK_DESCRIPTION: String(payload.WORK_DESCRIPTION).trim(),
      AREA_ID: payload.AREA_ID, PLANNED_START: payload.PLANNED_START || '', PLANNED_END: payload.PLANNED_END || '',
      RESPONSIBLE_PERSON_ID: payload.RESPONSIBLE_PERSON_ID, WORK_STATUS: 'PLANNED', COMPLETION_DATE: '',
      PROJECT_NAME: String(payload.PROJECT_NAME).trim(),
      PERMIT_REQUIRED: payload.PERMIT_REQUIRED === true || String(payload.PERMIT_REQUIRED).toUpperCase() === 'TRUE',
      SAFETY_PERMIT_ID: payload.SAFETY_PERMIT_ID || '', IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(woSheet, rec, 'WORK_ORDER_ID');
    logOpsAudit(mcWb, opsWb, sec, 'WORK_ORDER_REGISTER', woId, 'CREATE', 'Planned WO at ' + rec.AREA_ID);
    return rec;
  }

  function addWorkOrderTask(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'WORK_ORDER_TASKS', 'CREATE');
    _ValOp.validateRecord({
      fields: [
        { name: 'WORK_ORDER_ID', type: 'TEXT', required: true },
        { name: 'TASK_NAME', type: 'TEXT', required: true },
        { name: 'SEQUENCE_NO', type: 'INTEGER', required: true, min: 1 },
        { name: 'PLANNED_QTY', type: 'DECIMAL', required: false, min: 0 }
      ]
    }, payload);

    var wo = findRow(_DbOp.readSheetAsObjects(opsSheet(opsWb, 'WORK_ORDER_REGISTER')).rows, 'WORK_ORDER_ID', payload.WORK_ORDER_ID);
    if (!wo) { throw _ErrOp.createAppError('ERR_VAL_FK_INVALID', 'Work Order not found.'); }

    var sheet = opsSheet(opsWb, 'WORK_ORDER_TASKS');
    var wotId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'WOT', sheet, 'TASK_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      TASK_ID: wotId, WORK_ORDER_ID: wo.WORK_ORDER_ID, TASK_NAME: String(payload.TASK_NAME).trim(),
      SEQUENCE_NO: Number(payload.SEQUENCE_NO), PLANNED_QTY: payload.PLANNED_QTY !== undefined ? Number(payload.PLANNED_QTY) : 0,
      UNIT: String(payload.UNIT || ''), PERMIT_ID: payload.PERMIT_ID || '', TASK_STATUS: 'PENDING'
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sheet, rec, 'TASK_ID');
    return rec;
  }

  function decideWorkOrder(mcWb, opsWb, ctx, payload, options) {
    var woSheet = opsSheet(opsWb, 'WORK_ORDER_REGISTER');
    var wo = findRow(_DbOp.readSheetAsObjects(woSheet).rows, 'WORK_ORDER_ID', payload.WORK_ORDER_ID);
    if (!wo) { throw _ErrOp.createAppError('ERR_VAL_FK_INVALID', 'Work Order not found.'); }

    var targetStatus = payload.TARGET_STATUS;
    var action = payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT';
    var sec = authorizeOps(mcWb, ctx, 'WORK_ORDER_REGISTER', action, { CREATED_BY: wo.CREATED_BY, RECORD_ID: wo.WORK_ORDER_ID });

    if (targetStatus === 'ACTIVE' && (wo.WORK_STATUS === 'COMPLETED' || wo.WORK_STATUS === 'CANCELLED')) {
      throw _ErrOp.createAppError('ERR_VAL_STATE', 'Completed or cancelled WO cannot be reactivated.');
    }
    if (targetStatus === 'COMPLETED' && wo.WORK_STATUS !== 'ACTIVE') {
      throw _ErrOp.createAppError('ERR_VAL_STATE', 'Only ACTIVE work order can transition to COMPLETED.');
    }

    var permitToCheck = payload.SAFETY_PERMIT_ID || wo.SAFETY_PERMIT_ID;
    if (targetStatus === 'ACTIVE' && (wo.PERMIT_REQUIRED === true || String(wo.PERMIT_REQUIRED).toUpperCase() === 'TRUE')) {
      if (!permitToCheck) {
        throw _ErrOp.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'PERMIT_REQUIRED=TRUE blocks WO activation without SAFETY_PERMIT_ID.');
      }
      verifySafetyPermitFailClosed(permitToCheck, wo.AREA_ID, options);
    }

    var wf = _WfOp.processDecision({
      ctx: ctx, portalId: PORTAL_ID, moduleName: 'WORK_ORDER_REGISTER', workflowType: 'WORK_ORDER_RELEASE',
      targetRecord: { RECORD_ID: wo.WORK_ORDER_ID, CREATED_BY: wo.CREATED_BY },
      decision: payload.DECISION, reason: payload.REASON, amountValue: 0,
      users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
    });

    var appSheet = opsSheet(opsWb, 'OPERATIONS_APPROVALS');
    var opaId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'OPA', appSheet, 'OPS_APPROVAL_ID');
    var nowIso = new Date().toISOString();
    _DbOp.appendRowVerified(appSheet, withSysCols({
      OPS_APPROVAL_ID: opaId, ENTITY_TYPE: targetStatus === 'COMPLETED' ? 'COMPLETION' : 'WORK_ORDER',
      ENTITY_ID: wo.WORK_ORDER_ID, INITIATING_USER: wf.INITIATING_USER, APPROVING_USER: wf.APPROVING_USER,
      DECISION: wf.DECISION, DECISION_TIME: wf.DECISION_TIME, REASON: wf.REASON
    }, sec.auth.user.userId, nowIso), 'OPS_APPROVAL_ID');

    var finalStatus = payload.DECISION === 'APPROVED' ? targetStatus : 'CANCELLED';
    var res = _DbOp.updateRowVerified(woSheet, 'WORK_ORDER_ID', wo.WORK_ORDER_ID, {
      WORK_STATUS: finalStatus,
      SAFETY_PERMIT_ID: permitToCheck || wo.SAFETY_PERMIT_ID,
      COMPLETION_DATE: finalStatus === 'COMPLETED' ? nowIso.slice(0, 10) : wo.COMPLETION_DATE,
      UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logOpsAudit(mcWb, opsWb, sec, 'WORK_ORDER_REGISTER', wo.WORK_ORDER_ID, finalStatus === 'COMPLETED' ? 'COMPLETE' : 'APPROVE', 'WO -> ' + finalStatus);
    return res.record;
  }

  /**
   * 3. Equipment Deployment, Daily Progress, Manpower, Meter Logs & Downtime
   */
  function deployEquipment(mcWb, opsWb, ctx, payload, options) {
    var sec = authorizeOps(mcWb, ctx, 'EQUIPMENT_DEPLOYMENT', 'CREATE');
    _ValOp.validateRecord({
      fields: [
        { name: 'EQUIPMENT_ID', type: 'TEXT', required: true },
        { name: 'WORK_ORDER_ID', type: 'TEXT', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'DEPLOYED_FROM', type: 'DATETIME', required: true }
      ]
    }, payload);

    var mSheet = opsSheet(opsWb, 'EQUIPMENT_MASTER');
    var eqp = findRow(_DbOp.readSheetAsObjects(mSheet).rows, 'EQUIPMENT_ID', payload.EQUIPMENT_ID);
    if (!eqp || eqp.EQUIPMENT_STATUS !== 'AVAILABLE') {
      throw _ErrOp.createAppError('ERR_VAL_STATE', 'Equipment must be AVAILABLE for deployment.');
    }
    var wo = findRow(_DbOp.readSheetAsObjects(opsSheet(opsWb, 'WORK_ORDER_REGISTER')).rows, 'WORK_ORDER_ID', payload.WORK_ORDER_ID);
    if (!wo || wo.WORK_STATUS !== 'ACTIVE') {
      throw _ErrOp.createAppError('ERR_VAL_STATE', 'Equipment deployment requires ACTIVE Work Order.');
    }
    if (payload.OPERATOR_EMPLOYEE_ID) { verifyHrEmployee(payload.OPERATOR_EMPLOYEE_ID, options); }

    var dSheet = opsSheet(opsWb, 'EQUIPMENT_DEPLOYMENT');
    var eqdId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EQD', dSheet, 'EQP_DEPLOY_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      EQP_DEPLOY_ID: eqdId, EQUIPMENT_ID: eqp.EQUIPMENT_ID, WORK_ORDER_ID: wo.WORK_ORDER_ID,
      AREA_ID: payload.AREA_ID, OPERATOR_EMPLOYEE_ID: payload.OPERATOR_EMPLOYEE_ID || '',
      DEPLOYED_FROM: payload.DEPLOYED_FROM, RELEASED_AT: '', DEPLOYMENT_STATUS: 'ACTIVE'
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(dSheet, rec, 'EQP_DEPLOY_ID');
    _DbOp.updateRowVerified(mSheet, 'EQUIPMENT_ID', eqp.EQUIPMENT_ID, { EQUIPMENT_STATUS: 'DEPLOYED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId });
    logOpsAudit(mcWb, opsWb, sec, 'EQUIPMENT_DEPLOYMENT', eqdId, 'DEPLOY', 'Deployed ' + eqp.EQUIPMENT_ID + ' on ' + wo.WORK_ORDER_ID);
    return rec;
  }

  function releaseEquipmentDeployment(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'EQUIPMENT_DEPLOYMENT', 'EDIT');
    _ValOp.validateRecord({
      fields: [{ name: 'EQP_DEPLOY_ID', type: 'TEXT', required: true }, { name: 'RELEASED_AT', type: 'DATETIME', required: true }]
    }, payload);

    var dSheet = opsSheet(opsWb, 'EQUIPMENT_DEPLOYMENT');
    var dep = findRow(_DbOp.readSheetAsObjects(dSheet).rows, 'EQP_DEPLOY_ID', payload.EQP_DEPLOY_ID);
    if (!dep || dep.DEPLOYMENT_STATUS !== 'ACTIVE') {
      throw _ErrOp.createAppError('ERR_VAL_STATE', 'Active deployment not found.');
    }
    if (Date.parse(payload.RELEASED_AT) < Date.parse(dep.DEPLOYED_FROM)) {
      throw _ErrOp.createAppError('ERR_VAL_DATE_ORDER', 'RELEASED_AT cannot precede DEPLOYED_FROM.');
    }

    var nowIso = new Date().toISOString();
    var upd = _DbOp.updateRowVerified(dSheet, 'EQP_DEPLOY_ID', dep.EQP_DEPLOY_ID, {
      RELEASED_AT: payload.RELEASED_AT, DEPLOYMENT_STATUS: 'RELEASED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    _DbOp.updateRowVerified(opsSheet(opsWb, 'EQUIPMENT_MASTER'), 'EQUIPMENT_ID', dep.EQUIPMENT_ID, {
      EQUIPMENT_STATUS: 'AVAILABLE', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    return upd.record;
  }

  function recordDailyProgress(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'DAILY_PROGRESS', 'CREATE');
    var sheet = opsSheet(opsWb, 'DAILY_PROGRESS');
    if (payload.IDEMPOTENCY_KEY) {
      var dup = findRow(_DbOp.readSheetAsObjects(sheet).rows, 'IDEMPOTENCY_KEY', payload.IDEMPOTENCY_KEY);
      if (dup) { return dup; }
    }
    _ValOp.validateRecord({
      fields: [
        { name: 'WORK_ORDER_ID', type: 'TEXT', required: true },
        { name: 'PROGRESS_DATE', type: 'DATE', required: true },
        { name: 'SHIFT_CODE', type: 'ENUM', required: true, enumValues: ['SHIFT_A', 'SHIFT_B', 'SHIFT_C', 'GENERAL'] },
        { name: 'PERCENT_COMPLETE', type: 'DECIMAL', required: true, min: 0, max: 100 },
        { name: 'MANPOWER_COUNT', type: 'INTEGER', required: true, min: 0 },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    var dprId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DPR', sheet, 'PROGRESS_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      PROGRESS_ID: dprId, WORK_ORDER_ID: payload.WORK_ORDER_ID, TASK_ID: payload.TASK_ID || '',
      PROGRESS_DATE: payload.PROGRESS_DATE, SHIFT_CODE: payload.SHIFT_CODE,
      COMPLETED_QTY: payload.COMPLETED_QTY !== undefined ? Number(payload.COMPLETED_QTY) : 0,
      PERCENT_COMPLETE: Number(payload.PERCENT_COMPLETE), MANPOWER_COUNT: Number(payload.MANPOWER_COUNT),
      REPORTED_BY: sec.auth.user.userId, REMARKS: String(payload.REMARKS || ''), IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sheet, rec, 'PROGRESS_ID');
    return rec;
  }

  function recordManpowerDeployment(mcWb, opsWb, ctx, payload, options) {
    var sec = authorizeOps(mcWb, ctx, 'MANPOWER_DEPLOYMENT', 'CREATE');
    _ValOp.validateRecord({
      fields: [
        { name: 'WORK_ORDER_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'DEPLOY_DATE', type: 'DATE', required: true },
        { name: 'SHIFT_CODE', type: 'ENUM', required: true, enumValues: ['SHIFT_A', 'SHIFT_B', 'SHIFT_C', 'GENERAL'] },
        { name: 'ROLE_ON_JOB', type: 'TEXT', required: true },
        { name: 'HOURS_WORKED', type: 'DECIMAL', required: true, min: 0.1, max: 24 }
      ]
    }, payload);
    verifyHrEmployee(payload.EMPLOYEE_ID, options);

    var sheet = opsSheet(opsWb, 'MANPOWER_DEPLOYMENT');
    var mpdId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MPD', sheet, 'MP_DEPLOY_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      MP_DEPLOY_ID: mpdId, WORK_ORDER_ID: payload.WORK_ORDER_ID, EMPLOYEE_ID: payload.EMPLOYEE_ID,
      DEPLOY_DATE: payload.DEPLOY_DATE, SHIFT_CODE: payload.SHIFT_CODE,
      ROLE_ON_JOB: String(payload.ROLE_ON_JOB).trim(), HOURS_WORKED: Number(payload.HOURS_WORKED),
      SUPERVISOR_ID: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sheet, rec, 'MP_DEPLOY_ID');
    return rec;
  }

  function recordEquipmentLog(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'EQUIPMENT_LOG', 'CREATE');
    _ValOp.validateRecord({
      fields: [
        { name: 'EQUIPMENT_ID', type: 'TEXT', required: true },
        { name: 'LOG_DATE', type: 'DATE', required: true },
        { name: 'START_METER', type: 'DECIMAL', required: true, min: 0 },
        { name: 'END_METER', type: 'DECIMAL', required: true, min: 0 },
        { name: 'FUEL_CONSUMED_LTR', type: 'DECIMAL', required: false, min: 0 }
      ]
    }, payload);
    if (Number(payload.END_METER) < Number(payload.START_METER)) {
      throw _ErrOp.createAppError('ERR_VAL_RANGE', 'END_METER cannot be less than START_METER.');
    }

    var sheet = opsSheet(opsWb, 'EQUIPMENT_LOG');
    var eqlId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EQL', sheet, 'EQP_LOG_ID');
    var runHours = Math.round((Number(payload.END_METER) - Number(payload.START_METER)) * 100) / 100;
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      EQP_LOG_ID: eqlId, EQUIPMENT_ID: payload.EQUIPMENT_ID, WORK_ORDER_ID: payload.WORK_ORDER_ID || '',
      LOG_DATE: payload.LOG_DATE, START_METER: Number(payload.START_METER), END_METER: Number(payload.END_METER),
      RUNNING_HOURS: runHours, FUEL_CONSUMED_LTR: Number(payload.FUEL_CONSUMED_LTR || 0), LOGGED_BY: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sheet, rec, 'EQP_LOG_ID');
    return rec;
  }

  function recordDowntime(mcWb, opsWb, ctx, payload) {
    var sec = authorizeOps(mcWb, ctx, 'DOWNTIME_REGISTER', 'CREATE');
    _ValOp.validateRecord({
      fields: [
        { name: 'EQUIPMENT_ID', type: 'TEXT', required: true },
        { name: 'DOWNTIME_START', type: 'DATETIME', required: true },
        { name: 'DOWNTIME_END', type: 'DATETIME', required: false },
        { name: 'REASON_CATEGORY', type: 'ENUM', required: true, enumValues: ['MECHANICAL', 'ELECTRICAL', 'MAINTENANCE', 'SAFETY_HOLD', 'WEATHER', 'CLIENT_HOLD'] },
        { name: 'DESCRIPTION', type: 'TEXT', required: true }
      ]
    }, payload);
    var hours = 0;
    if (payload.DOWNTIME_END) {
      var diffMs = Date.parse(payload.DOWNTIME_END) - Date.parse(payload.DOWNTIME_START);
      if (diffMs < 0) { throw _ErrOp.createAppError('ERR_VAL_DATE_ORDER', 'DOWNTIME_END cannot precede DOWNTIME_START.'); }
      hours = Math.round((diffMs / 3600000) * 100) / 100;
    }

    var sheet = opsSheet(opsWb, 'DOWNTIME_REGISTER');
    var dwtId = _IdOp.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DWT', sheet, 'DOWNTIME_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DOWNTIME_ID: dwtId, EQUIPMENT_ID: payload.EQUIPMENT_ID, WORK_ORDER_ID: payload.WORK_ORDER_ID || '',
      DOWNTIME_START: payload.DOWNTIME_START, DOWNTIME_END: payload.DOWNTIME_END || '',
      DOWNTIME_HOURS: hours, REASON_CATEGORY: payload.REASON_CATEGORY, DESCRIPTION: String(payload.DESCRIPTION).trim()
    }, sec.auth.user.userId, nowIso);
    _DbOp.appendRowVerified(sheet, rec, 'DOWNTIME_ID');
    return rec;
  }

  function getOperationsSummary(mcWb, opsWb, ctx) {
    var sec = authorizeOps(mcWb, opsWb ? ctx : ctx, 'WORK_ORDER_REGISTER', 'VIEW');
    var eqps = _DbOp.readSheetAsObjects(opsSheet(opsWb, 'EQUIPMENT_MASTER')).rows;
    var wos = _DbOp.readSheetAsObjects(opsSheet(opsWb, 'WORK_ORDER_REGISTER')).rows;
    var dwt = _DbOp.readSheetAsObjects(opsSheet(opsWb, 'DOWNTIME_REGISTER')).rows;

    var activeWos = 0, deployedEqp = 0, downtimeHrs = 0;
    for (var w = 0; w < wos.length; w++) { if (wos[w].WORK_STATUS === 'ACTIVE') { activeWos++; } }
    for (var e = 0; e < eqps.length; e++) { if (eqps[e].EQUIPMENT_STATUS === 'DEPLOYED') { deployedEqp++; } }
    for (var d = 0; d < dwt.length; d++) { downtimeHrs += Number(dwt[d].DOWNTIME_HOURS || 0); }

    return {
      portalCode: '06_OPERATIONS', user: sec.auth.user, refreshedAt: new Date().toISOString(),
      metrics: {
        totalEquipment: eqps.length, deployedEquipment: deployedEqp,
        activeWorkOrders: activeWos, totalDowntimeHours: Math.round(downtimeHrs * 100) / 100
      }
    };
  }

  function createBackupManifest(mcWb, opsWb, ctx, snapshotFileId) {
    authorizeOps(mcWb, ctx, 'WORK_ORDER_REGISTER', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_OpSch.OPERATIONS_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = opsWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpOp.buildBackupManifest('06_OPERATIONS', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    registerEquipment: registerEquipment,
    updateEquipmentStatus: updateEquipmentStatus,
    createWorkOrder: createWorkOrder,
    addWorkOrderTask: addWorkOrderTask,
    decideWorkOrder: decideWorkOrder,
    deployEquipment: deployEquipment,
    releaseEquipmentDeployment: releaseEquipmentDeployment,
    recordDailyProgress: recordDailyProgress,
    recordManpowerDeployment: recordManpowerDeployment,
    recordEquipmentLog: recordEquipmentLog,
    recordDowntime: recordDowntime,
    getOperationsSummary: getOperationsSummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { OperationsService: OperationsService };
}
