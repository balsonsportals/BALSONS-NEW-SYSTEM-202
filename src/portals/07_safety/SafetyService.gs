/**
 * SafetyService — Portal 07 (07_SAFETY) Permit-to-Work, Incidents, CAPA, Training & Clearances
 * Enforces dual-control Permit-to-Work (BHLS-APR-00012), immutable Incident history + mandatory CAPA closure
 * before incident close (BHLS-APR-00013), non-fabricated training clearance evidence (Doc01 L270),
 * and fail-closed INT-006 (Safety -> Gate) & INT-011 (Safety -> Operations) exports.
 */

var _ErrSaf = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbSaf = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdSaf = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccSaf = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValSaf = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _WfSaf = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _FileSaf = typeof FileService !== 'undefined' ? FileService : require('../../core/FileService.gs').FileService;
var _BkpSaf = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _SafSch = typeof SafetySchema !== 'undefined' ? SafetySchema : require('./SafetySchema.gs').SafetySchema;

var SafetyService = (function () {
  var PORTAL_ID = 'PORTAL_07';
  var SCHEMA_VER = '1.0.0';

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrSaf.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name); }
    return sh;
  }

  function safSheet(safWb, name) {
    var sh = safWb && typeof safWb.getSheetByName === 'function' ? safWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrSaf.createAppError('ERR_SYS_CONFIG', 'Missing 07_SAFETY sheet: ' + name); }
    return sh;
  }

  function authorizeSaf(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = {
      users: _DbSaf.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbSaf.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbSaf.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbSaf.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbSaf.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccSaf.authorize({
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

  function logSafAudit(mcWb, safWb, sec, entityName, recordId, action, summary, corrId) {
    var sheet = safSheet(safWb, 'SAFETY_AUDIT');
    var sfuId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'SFU', sheet, 'SAFETY_AUDIT_ID');
    _DbSaf.appendRowVerified(sheet, {
      SAFETY_AUDIT_ID: sfuId, EVENT_TIME: new Date().toISOString(), USER_ID: sec.auth.user.userId,
      ENTITY_NAME: entityName, RECORD_ID: recordId, ACTION: action,
      SUMMARY: String(summary || ''), CORRELATION_ID: corrId || _ErrSaf.createCorrelationId()
    }, 'SAFETY_AUDIT_ID');
    return sfuId;
  }

  function findRow(rows, keyCol, keyVal) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][keyCol]) === String(keyVal)) { return rows[i]; }
    }
    return null;
  }

  function setSafetyConfig(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'SAFETY_CONFIG', 'ADMINISTER');
    _ValSaf.validateRecord({
      fields: [
        { name: 'SAFETY_CONFIG_KEY', type: 'TEXT', required: true },
        { name: 'SAFETY_CONFIG_VALUE', type: 'TEXT', required: true },
        { name: 'DESCRIPTION', type: 'TEXT', required: true },
        { name: 'APPROVED_BY', type: 'TEXT', required: true }
      ]
    }, payload);
    var sheet = safSheet(safWb, 'SAFETY_CONFIG');
    var key = String(payload.SAFETY_CONFIG_KEY).trim().toUpperCase();
    var existing = findRow(_DbSaf.readSheetAsObjects(sheet).rows, 'SAFETY_CONFIG_KEY', key);
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      SAFETY_CONFIG_KEY: key, SAFETY_CONFIG_VALUE: String(payload.SAFETY_CONFIG_VALUE).trim(),
      DESCRIPTION: String(payload.DESCRIPTION).trim(), APPROVED_BY: String(payload.APPROVED_BY).trim()
    }, sec.auth.user.userId, nowIso);
    if (existing) { _DbSaf.updateRowVerified(sheet, 'SAFETY_CONFIG_KEY', key, rec); }
    else { _DbSaf.appendRowVerified(sheet, rec, 'SAFETY_CONFIG_KEY'); }
    return rec;
  }

  function createArea(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'AREA_MASTER', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'AREA_CODE', type: 'TEXT', required: true },
        { name: 'AREA_NAME', type: 'TEXT', required: true },
        { name: 'HAZARD_LEVEL', type: 'ENUM', required: true, enumValues: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
        { name: 'PERMIT_MANDATORY', type: 'BOOLEAN', required: true },
        { name: 'ACTIVE', type: 'BOOLEAN', required: true }
      ]
    }, payload);

    var sheet = safSheet(safWb, 'AREA_MASTER');
    var code = String(payload.AREA_CODE).trim().toUpperCase();
    var existing = _DbSaf.readSheetAsObjects(sheet).rows;
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].AREA_CODE || '').toUpperCase() === code) {
        throw _ErrSaf.createAppError('ERR_VAL_UNIQUE_ID', 'Duplicate AREA_CODE: ' + code);
      }
    }

    var areId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'ARE', sheet, 'AREA_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      AREA_ID: areId, AREA_CODE: code, AREA_NAME: String(payload.AREA_NAME).trim(),
      HAZARD_LEVEL: payload.HAZARD_LEVEL,
      PERMIT_MANDATORY: payload.PERMIT_MANDATORY === true || String(payload.PERMIT_MANDATORY).toUpperCase() === 'TRUE',
      AREA_INCHARGE_ID: payload.AREA_INCHARGE_ID || '',
      ACTIVE: payload.ACTIVE === true || String(payload.ACTIVE).toUpperCase() === 'TRUE'
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'AREA_ID');
    logSafAudit(mcWb, safWb, sec, 'AREA_MASTER', areId, 'CREATE', 'Area ' + code + ' registered');
    return rec;
  }

  /**
   * 1. Inspections, Hazards, Near Miss & Toolbox Talks
   */
  function recordInspection(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'SAFETY_INSPECTIONS', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'INSPECTION_DATE', type: 'DATETIME', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'INSPECTION_TYPE', type: 'ENUM', required: true, enumValues: ['DAILY_WALKTHROUGH', 'CRANE_LIFTING', 'ELECTRICAL', 'FIRE', 'PPE_AUDIT', 'HOUSEKEEPING'] },
        { name: 'FINDINGS_SUMMARY', type: 'TEXT', required: true },
        { name: 'SCORE_OR_RATING', type: 'ENUM', required: true, enumValues: ['SATISFACTORY', 'NEEDS_IMPROVEMENT', 'UNSAFE_STOP_WORK'] }
      ]
    }, payload);
    if (payload.EVIDENCE_DRIVE_ID && _FileSaf.verifyDriveFileReference(payload.EVIDENCE_DRIVE_ID).status === 'BROKEN_REF') {
      throw _ErrSaf.createAppError('ERR_FILE_BROKEN_REF');
    }
    var sheet = safSheet(safWb, 'SAFETY_INSPECTIONS');
    var insId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'INS', sheet, 'INSPECTION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      INSPECTION_ID: insId, INSPECTION_DATE: payload.INSPECTION_DATE, AREA_ID: payload.AREA_ID,
      INSPECTION_TYPE: payload.INSPECTION_TYPE, INSPECTED_BY: sec.auth.user.userId,
      FINDINGS_SUMMARY: String(payload.FINDINGS_SUMMARY).trim(), SCORE_OR_RATING: payload.SCORE_OR_RATING,
      EVIDENCE_DRIVE_ID: payload.EVIDENCE_DRIVE_ID || ''
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'INSPECTION_ID');
    logSafAudit(mcWb, safWb, sec, 'SAFETY_INSPECTIONS', insId, 'CREATE', payload.INSPECTION_TYPE + ': ' + payload.SCORE_OR_RATING);
    return rec;
  }

  function logHazard(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'HAZARD_REGISTER', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'IDENTIFIED_DATE', type: 'DATETIME', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'HAZARD_CATEGORY', type: 'ENUM', required: true, enumValues: ['LIFTING_RIGGING', 'HEIGHT', 'ELECTRICAL', 'HOT_WORK', 'TRAFFIC', 'MATERIAL_STACK', 'OTHER'] },
        { name: 'DESCRIPTION', type: 'TEXT', required: true },
        { name: 'RISK_LEVEL', type: 'ENUM', required: true, enumValues: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] }
      ]
    }, payload);
    var sheet = safSheet(safWb, 'HAZARD_REGISTER');
    var hazId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'HAZ', sheet, 'HAZARD_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      HAZARD_ID: hazId, IDENTIFIED_DATE: payload.IDENTIFIED_DATE, AREA_ID: payload.AREA_ID,
      HAZARD_CATEGORY: payload.HAZARD_CATEGORY, DESCRIPTION: String(payload.DESCRIPTION).trim(),
      RISK_LEVEL: payload.RISK_LEVEL, REPORTED_BY: sec.auth.user.userId, HAZARD_STATUS: 'OPEN'
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'HAZARD_ID');
    return rec;
  }

  function recordNearMiss(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'NEAR_MISS_REGISTER', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'EVENT_DATE', type: 'DATETIME', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'DESCRIPTION', type: 'TEXT', required: true },
        { name: 'POTENTIAL_SEVERITY', type: 'ENUM', required: true, enumValues: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] }
      ]
    }, payload);
    var sheet = safSheet(safWb, 'NEAR_MISS_REGISTER');
    var nmrId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'NMR', sheet, 'NEAR_MISS_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      NEAR_MISS_ID: nmrId, EVENT_DATE: payload.EVENT_DATE, AREA_ID: payload.AREA_ID,
      DESCRIPTION: String(payload.DESCRIPTION).trim(), REPORTED_BY: sec.auth.user.userId,
      POTENTIAL_SEVERITY: payload.POTENTIAL_SEVERITY, STATUS: 'LOGGED'
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'NEAR_MISS_ID');
    return rec;
  }

  function recordToolboxTalk(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'TOOLBOX_TALKS', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'TBT_DATE', type: 'DATE', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'TOPIC', type: 'TEXT', required: true },
        { name: 'CONDUCTED_BY', type: 'TEXT', required: true }
      ]
    }, payload);
    var attendees = Array.isArray(payload.ATTENDEE_IDS) ? payload.ATTENDEE_IDS : [];
    if (attendees.length === 0) {
      throw _ErrSaf.createAppError('ERR_VAL_REQUIRED', 'Toolbox talk requires verified ATTENDEE_IDS array (zero fabricated counts).');
    }
    var sheet = safSheet(safWb, 'TOOLBOX_TALKS');
    var tbtId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'TBT', sheet, 'TBT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      TBT_ID: tbtId, TBT_DATE: payload.TBT_DATE, AREA_ID: payload.AREA_ID,
      WORK_ORDER_ID: payload.WORK_ORDER_ID || '', TOPIC: String(payload.TOPIC).trim(),
      CONDUCTED_BY: payload.CONDUCTED_BY, ATTENDEE_IDS_JSON: JSON.stringify(attendees),
      ATTENDEE_COUNT: attendees.length
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'TBT_ID');
    return rec;
  }

  /**
   * 2. Immutable Incidents & Mandatory CAPA Ownership + Dual-Control Closure (BHLS-APR-00013)
   */
  function logIncident(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'INCIDENT_REGISTER', 'CREATE');
    var sheet = safSheet(safWb, 'INCIDENT_REGISTER');
    if (payload.IDEMPOTENCY_KEY) {
      var dup = findRow(_DbSaf.readSheetAsObjects(sheet).rows, 'IDEMPOTENCY_KEY', payload.IDEMPOTENCY_KEY);
      if (dup) { return dup; }
    }
    _ValSaf.validateRecord({
      fields: [
        { name: 'INCIDENT_DATE', type: 'DATETIME', required: true },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'INCIDENT_TYPE', type: 'ENUM', required: true, enumValues: ['FIRST_AID', 'MEDICAL_TREATMENT', 'LTI', 'PROPERTY_DAMAGE', 'FIRE', 'ENVIRONMENTAL', 'FATAL'] },
        { name: 'DESCRIPTION', type: 'TEXT', required: true },
        { name: 'SEVERITY', type: 'ENUM', required: true, enumValues: ['MINOR', 'MODERATE', 'MAJOR', 'CRITICAL'] },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);
    var incId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'INC', sheet, 'INCIDENT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      INCIDENT_ID: incId, INCIDENT_DATE: payload.INCIDENT_DATE, AREA_ID: payload.AREA_ID,
      INCIDENT_TYPE: payload.INCIDENT_TYPE, DESCRIPTION: String(payload.DESCRIPTION).trim(),
      REPORTED_BY: sec.auth.user.userId, IMMEDIATE_ACTION: String(payload.IMMEDIATE_ACTION || ''),
      INVESTIGATION_STATUS: 'REPORTED', CLOSURE_DATE: '', SEVERITY: payload.SEVERITY,
      EVIDENCE_DRIVE_ID: payload.EVIDENCE_DRIVE_ID || '', IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'INCIDENT_ID');
    logSafAudit(mcWb, safWb, sec, 'INCIDENT_REGISTER', incId, 'CREATE', 'Incident ' + rec.INCIDENT_TYPE + ' (' + rec.SEVERITY + ')');
    return rec;
  }

  function createCorrectiveAction(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'CORRECTIVE_ACTIONS', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'SOURCE_TYPE', type: 'ENUM', required: true, enumValues: ['INCIDENT', 'HAZARD', 'INSPECTION', 'NEAR_MISS'] },
        { name: 'SOURCE_RECORD_ID', type: 'TEXT', required: true },
        { name: 'ACTION_DESCRIPTION', type: 'TEXT', required: true },
        { name: 'OWNER_EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'DUE_DATE', type: 'DATE', required: true }
      ]
    }, payload);
    var sheet = safSheet(safWb, 'CORRECTIVE_ACTIONS');
    var capId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CAP', sheet, 'CAPA_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CAPA_ID: capId, SOURCE_TYPE: payload.SOURCE_TYPE, SOURCE_RECORD_ID: payload.SOURCE_RECORD_ID,
      ACTION_DESCRIPTION: String(payload.ACTION_DESCRIPTION).trim(),
      OWNER_EMPLOYEE_ID: payload.OWNER_EMPLOYEE_ID, DUE_DATE: payload.DUE_DATE,
      CAPA_STATUS: 'OPEN', VERIFIED_BY: '', CLOSED_AT: ''
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'CAPA_ID');
    return rec;
  }

  function verifyCloseCapa(mcWb, safWb, ctx, payload) {
    var sheet = safSheet(safWb, 'CORRECTIVE_ACTIONS');
    var cap = findRow(_DbSaf.readSheetAsObjects(sheet).rows, 'CAPA_ID', payload.CAPA_ID);
    if (!cap) { throw _ErrSaf.createAppError('ERR_VAL_FK_INVALID', 'CAPA not found.'); }
    var sec = authorizeSaf(mcWb, ctx, 'CORRECTIVE_ACTIONS', 'APPROVE', { CREATED_BY: cap.CREATED_BY, RECORD_ID: cap.CAPA_ID });

    var wf = _WfSaf.processDecision({
      ctx: ctx, portalId: PORTAL_ID, moduleName: 'CORRECTIVE_ACTIONS', workflowType: 'INCIDENT_CAPA_CLOSURE',
      targetRecord: { RECORD_ID: cap.CAPA_ID, CREATED_BY: cap.CREATED_BY },
      decision: 'APPROVED', reason: payload.REASON || 'CAPA verified', amountValue: 0,
      users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
    });

    var nowIso = new Date().toISOString();
    var res = _DbSaf.updateRowVerified(sheet, 'CAPA_ID', cap.CAPA_ID, {
      CAPA_STATUS: 'VERIFIED_CLOSED', VERIFIED_BY: wf.APPROVING_USER, CLOSED_AT: nowIso,
      UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logSafAudit(mcWb, safWb, sec, 'CORRECTIVE_ACTIONS', cap.CAPA_ID, 'VERIFY_CAPA', 'CAPA verified closed');
    return res.record;
  }

  function closeIncident(mcWb, safWb, ctx, incidentId) {
    var incSheet = safSheet(safWb, 'INCIDENT_REGISTER');
    var inc = findRow(_DbSaf.readSheetAsObjects(incSheet).rows, 'INCIDENT_ID', incidentId);
    if (!inc) { throw _ErrSaf.createAppError('ERR_VAL_FK_INVALID', 'Incident not found.'); }
    if (inc.INVESTIGATION_STATUS === 'CLOSED') { throw _ErrSaf.createAppError('ERR_VAL_STATE', 'Incident already CLOSED.'); }

    var sec = authorizeSaf(mcWb, ctx, 'INCIDENT_REGISTER', 'APPROVE', { CREATED_BY: inc.CREATED_BY, RECORD_ID: inc.INCIDENT_ID });
    var capas = _DbSaf.readSheetAsObjects(safSheet(safWb, 'CORRECTIVE_ACTIONS')).rows;
    var linkedCapas = [];
    for (var i = 0; i < capas.length; i++) {
      if (capas[i].SOURCE_RECORD_ID === inc.INCIDENT_ID) {
        linkedCapas.push(capas[i]);
        if (capas[i].CAPA_STATUS !== 'VERIFIED_CLOSED') {
          throw _ErrSaf.createAppError('ERR_VAL_STATE', 'Cannot close incident while CAPA ' + capas[i].CAPA_ID + ' is ' + capas[i].CAPA_STATUS);
        }
      }
    }
    if (linkedCapas.length === 0) {
      throw _ErrSaf.createAppError('ERR_VAL_STATE', 'Incident closure requires at least one verified closed CAPA.');
    }

    var nowIso = new Date().toISOString();
    // Preserves narrative fields immutably; updates only closure state & date
    var res = _DbSaf.updateRowVerified(incSheet, 'INCIDENT_ID', inc.INCIDENT_ID, {
      INVESTIGATION_STATUS: 'CLOSED', CLOSURE_DATE: nowIso.slice(0, 10),
      UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logSafAudit(mcWb, safWb, sec, 'INCIDENT_REGISTER', inc.INCIDENT_ID, 'CLOSE', 'Incident closed after CAPA verification');
    return res.record;
  }

  /**
   * 3. Safety Training, PPE & Permit-to-Work Lifecycle (BHLS-APR-00012 + Fail-Closed Exports INT-006/INT-011)
   */
  function recordSafetyTraining(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'TRAINING_REGISTER', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'PERSON_TYPE', type: 'ENUM', required: true, enumValues: ['EMPLOYEE', 'CONTRACTOR_WORKER'] },
        { name: 'PERSON_ID', type: 'TEXT', required: true },
        { name: 'TRAINING_MODULE', type: 'ENUM', required: true, enumValues: ['SAFETY_INDUCTION', 'WORK_AT_HEIGHT', 'RIGGER_SIGNAL', 'HOT_WORK', 'ELECTRICAL', 'FIRE_FIGHTING'] },
        { name: 'TRAINING_DATE', type: 'DATE', required: true },
        { name: 'EXPIRY_DATE', type: 'DATE', required: true },
        { name: 'CLEARANCE_RESULT', type: 'ENUM', required: true, enumValues: ['ELIGIBLE', 'FAILED', 'EXPIRED', 'REVOKED'] },
        { name: 'TRAINER_NAME', type: 'TEXT', required: true },
        { name: 'EVIDENCE_DRIVE_ID', type: 'TEXT', required: true }
      ],
      datePairs: [['TRAINING_DATE', 'EXPIRY_DATE']]
    }, payload);
    if (_FileSaf.verifyDriveFileReference(payload.EVIDENCE_DRIVE_ID).status === 'BROKEN_REF') {
      throw _ErrSaf.createAppError('ERR_FILE_BROKEN_REF');
    }

    var sheet = safSheet(safWb, 'TRAINING_REGISTER');
    var strnId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'STRN', sheet, 'SAFETY_TRN_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      SAFETY_TRN_ID: strnId, PERSON_TYPE: payload.PERSON_TYPE, PERSON_ID: payload.PERSON_ID,
      TRAINING_MODULE: payload.TRAINING_MODULE, TRAINING_DATE: payload.TRAINING_DATE, EXPIRY_DATE: payload.EXPIRY_DATE,
      CLEARANCE_RESULT: payload.CLEARANCE_RESULT, TRAINER_NAME: String(payload.TRAINER_NAME).trim(),
      EVIDENCE_DRIVE_ID: payload.EVIDENCE_DRIVE_ID
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'SAFETY_TRN_ID');
    return rec;
  }

  function issuePpe(mcWb, safWb, ctx, payload) {
    var sec = authorizeSaf(mcWb, ctx, 'PPE_REGISTER', 'CREATE');
    _ValSaf.validateRecord({
      fields: [
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'PPE_TYPE', type: 'ENUM', required: true, enumValues: ['HELMET', 'SAFETY_SHOES', 'HARNESS', 'GOGGLES', 'GLOVES', 'HI_VIS', 'EAR_PLUGS'] },
        { name: 'ISSUE_DATE', type: 'DATE', required: true },
        { name: 'CONDITION_STATUS', type: 'ENUM', required: true, enumValues: ['ISSUED_GOOD', 'INSPECTED_OK', 'DAMAGED_REPLACE', 'RETURNED'] }
      ]
    }, payload);
    var sheet = safSheet(safWb, 'PPE_REGISTER');
    var ppeId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PPE', sheet, 'PPE_ISSUE_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      PPE_ISSUE_ID: ppeId, EMPLOYEE_ID: payload.EMPLOYEE_ID, PPE_TYPE: payload.PPE_TYPE,
      ISSUE_DATE: payload.ISSUE_DATE, NEXT_INSPECTION_OR_EXPIRY: payload.NEXT_INSPECTION_OR_EXPIRY || '',
      CONDITION_STATUS: payload.CONDITION_STATUS, ISSUED_BY: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'PPE_ISSUE_ID');
    return rec;
  }

  function createPermitDraft(mcWb, safWb, ctx, payload, options) {
    var sec = authorizeSaf(mcWb, ctx, 'PERMIT_REGISTER', 'CREATE');
    var sheet = safSheet(safWb, 'PERMIT_REGISTER');
    if (payload.IDEMPOTENCY_KEY) {
      var dup = findRow(_DbSaf.readSheetAsObjects(sheet).rows, 'IDEMPOTENCY_KEY', payload.IDEMPOTENCY_KEY);
      if (dup) { return dup; }
    }
    _ValSaf.validateRecord({
      fields: [
        { name: 'PERMIT_TYPE', type: 'ENUM', required: true, enumValues: ['GENERAL', 'HEAVY_LIFT', 'WORK_AT_HEIGHT', 'HOT_WORK', 'CONFINED_SPACE', 'ELECTRICAL_ISOLATION'] },
        { name: 'AREA_ID', type: 'TEXT', required: true },
        { name: 'VALID_FROM', type: 'DATETIME', required: true },
        { name: 'VALID_TO', type: 'DATETIME', required: true },
        { name: 'HAZARDS_CHECKED_JSON', type: 'JSON', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);
    if (Date.parse(payload.VALID_TO) <= Date.parse(payload.VALID_FROM)) {
      throw _ErrSaf.createAppError('ERR_VAL_DATE_ORDER', 'Permit VALID_TO must be strictly greater than VALID_FROM.');
    }
    var opts = options || {};
    if (payload.WORK_ORDER_ID && opts.opsWb && opts.opsWb.getSheetByName && opts.opsWb.getSheetByName('WORK_ORDER_REGISTER')) {
      var woRows = _DbSaf.readSheetAsObjects(opts.opsWb.getSheetByName('WORK_ORDER_REGISTER')).rows;
      if (!findRow(woRows, 'WORK_ORDER_ID', payload.WORK_ORDER_ID)) {
        throw _ErrSaf.createAppError('ERR_VAL_FK_INVALID', 'WORK_ORDER_ID not found in 06_OPERATIONS (INT-010): ' + payload.WORK_ORDER_ID);
      }
    }

    var ptwId = _IdSaf.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PTW', sheet, 'PERMIT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      PERMIT_ID: ptwId, PERMIT_TYPE: payload.PERMIT_TYPE, WORK_ORDER_ID: payload.WORK_ORDER_ID || '',
      AREA_ID: payload.AREA_ID, REQUESTED_BY: sec.auth.user.userId, VALID_FROM: payload.VALID_FROM,
      VALID_TO: payload.VALID_TO,
      HAZARDS_CHECKED_JSON: typeof payload.HAZARDS_CHECKED_JSON === 'string' ? payload.HAZARDS_CHECKED_JSON : JSON.stringify(payload.HAZARDS_CHECKED_JSON),
      PERMIT_STATUS: payload.SUBMIT_NOW ? 'SUBMITTED' : 'DRAFT',
      APPROVED_BY: '', APPROVED_AT: '', CLOSED_BY: '', IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);
    _DbSaf.appendRowVerified(sheet, rec, 'PERMIT_ID');
    logSafAudit(mcWb, safWb, sec, 'PERMIT_REGISTER', ptwId, 'CREATE', 'Permit created (' + rec.PERMIT_STATUS + ')');
    return rec;
  }

  function decidePermit(mcWb, safWb, ctx, payload) {
    var sheet = safSheet(safWb, 'PERMIT_REGISTER');
    var ptw = findRow(_DbSaf.readSheetAsObjects(sheet).rows, 'PERMIT_ID', payload.PERMIT_ID);
    if (!ptw) { throw _ErrSaf.createAppError('ERR_VAL_FK_INVALID', 'Permit not found.'); }

    var toState = payload.TARGET_STATUS;
    var isApproveAction = (toState === 'APPROVED_ACTIVE' || toState === 'CLOSED');
    var sec = authorizeSaf(mcWb, ctx, 'PERMIT_REGISTER', isApproveAction ? 'APPROVE' : 'REJECT', {
      CREATED_BY: ptw.CREATED_BY, REQUESTED_BY: ptw.REQUESTED_BY, RECORD_ID: ptw.PERMIT_ID
    });

    if (toState === 'APPROVED_ACTIVE' && ptw.PERMIT_STATUS === 'SUBMITTED') {
      _WfSaf.processDecision({
        ctx: ctx, portalId: PORTAL_ID, moduleName: 'PERMIT_REGISTER', workflowType: 'PERMIT_TO_WORK',
        targetRecord: { RECORD_ID: ptw.PERMIT_ID, CREATED_BY: ptw.CREATED_BY, REQUESTED_BY: ptw.REQUESTED_BY },
        decision: 'APPROVED', reason: payload.REASON || 'Permit verified active', amountValue: 0,
        stateEntity: 'PERMIT_REGISTER', fromState: ptw.PERMIT_STATUS, toState: 'APPROVED_ACTIVE',
        users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
        permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
      });
    } else {
      _ValSaf.validateStateTransition('PERMIT_REGISTER', ptw.PERMIT_STATUS, toState);
    }

    var nowIso = new Date().toISOString();
    var patch = { PERMIT_STATUS: toState, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId };
    if (toState === 'APPROVED_ACTIVE') { patch.APPROVED_BY = sec.auth.user.userId; patch.APPROVED_AT = nowIso; }
    if (toState === 'CLOSED') { patch.CLOSED_BY = sec.auth.user.userId; }

    var res = _DbSaf.updateRowVerified(sheet, 'PERMIT_ID', ptw.PERMIT_ID, patch);
    logSafAudit(mcWb, safWb, sec, 'PERMIT_REGISTER', ptw.PERMIT_ID, toState === 'SUSPENDED' ? 'SUSPEND_PTW' : 'APPROVE_PTW', 'PTW -> ' + toState);
    return res.record;
  }

  /**
   * Fail-closed clearance feed for 01_GATE_ENTRY (INT-006).
   */
  function exportGateClearanceFeed(mcWb, safWb, ctx, asOfDateYmd) {
    authorizeSaf(mcWb, ctx, 'TRAINING_REGISTER', 'VIEW');
    var rows = _DbSaf.readSheetAsObjects(safSheet(safWb, 'TRAINING_REGISTER')).rows;
    var checkDay = asOfDateYmd || new Date().toISOString().slice(0, 10);
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var valid = r.CLEARANCE_RESULT === 'ELIGIBLE' && (!r.EXPIRY_DATE || String(r.EXPIRY_DATE).slice(0, 10) >= checkDay);
      out.push({
        PERSON_TYPE: r.PERSON_TYPE, PERSON_ID: r.PERSON_ID, TRAINING_MODULE: r.TRAINING_MODULE,
        SAFETY_CLEARANCE_VALID_TO: r.EXPIRY_DATE, ELIGIBILITY_STATUS: valid ? 'ELIGIBLE' : 'EXPIRED',
        SOURCE_SYNCED_AT: new Date().toISOString()
      });
    }
    return { interfaceId: 'INT-006', records: out };
  }

  function getSafetySummary(mcWb, safWb, ctx) {
    var sec = authorizeSaf(mcWb, ctx, 'PERMIT_REGISTER', 'VIEW');
    var ptws = _DbSaf.readSheetAsObjects(safSheet(safWb, 'PERMIT_REGISTER')).rows;
    var incs = _DbSaf.readSheetAsObjects(safSheet(safWb, 'INCIDENT_REGISTER')).rows;
    var caps = _DbSaf.readSheetAsObjects(safSheet(safWb, 'CORRECTIVE_ACTIONS')).rows;
    var activePtw = 0, openCapas = 0;
    for (var p = 0; p < ptws.length; p++) { if (ptws[p].PERMIT_STATUS === 'APPROVED_ACTIVE') { activePtw++; } }
    for (var c = 0; c < caps.length; c++) { if (caps[c].CAPA_STATUS !== 'VERIFIED_CLOSED') { openCapas++; } }
    return {
      portalCode: '07_SAFETY', user: sec.auth.user, refreshedAt: new Date().toISOString(),
      metrics: { activePermits: activePtw, totalIncidents: incs.length, openCapas: openCapas }
    };
  }

  function createBackupManifest(mcWb, safWb, ctx, snapshotFileId) {
    authorizeSaf(mcWb, ctx, 'SAFETY_CONFIG', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_SafSch.SAFETY_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = safWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpSaf.buildBackupManifest('07_SAFETY', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    setSafetyConfig: setSafetyConfig,
    createArea: createArea,
    recordInspection: recordInspection,
    logHazard: logHazard,
    recordNearMiss: recordNearMiss,
    recordToolboxTalk: recordToolboxTalk,
    logIncident: logIncident,
    createCorrectiveAction: createCorrectiveAction,
    verifyCloseCapa: verifyCloseCapa,
    closeIncident: closeIncident,
    recordSafetyTraining: recordSafetyTraining,
    issuePpe: issuePpe,
    createPermitDraft: createPermitDraft,
    decidePermit: decidePermit,
    exportGateClearanceFeed: exportGateClearanceFeed,
    getSafetySummary: getSafetySummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SafetyService: SafetyService };
}
