/**
 * GateEntryService — Portal 01 (01_GATE_ENTRY) Operational & Security Engine
 * Implements all 12 sheets of 01_GATE_ENTRY with centralized Master Control RBAC/ID/Audit,
 * fail-closed HR/Safety eligibility gates (Doc04 §10.4), dual-control RGP/NRGP outward passes,
 * manual clearance evidence enforcement (Doc06 L322), exception approvals (BHLS-APR-00002),
 * and non-fabricated live muster summaries.
 */

var _ErrGe = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbGe = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdGe = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccGe = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValGe = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _AudGe = typeof AuditService !== 'undefined' ? AuditService : require('../../core/AuditService.gs').AuditService;
var _WfGe = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _IntGe = typeof IntegrationService !== 'undefined' ? IntegrationService : require('../../core/IntegrationService.gs').IntegrationService;
var _BkpGe = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _GeSch = typeof GateEntrySchema !== 'undefined' ? GateEntrySchema : require('./GateEntrySchema.gs').GateEntrySchema;

var GateEntryService = (function () {
  var PORTAL_ID = 'PORTAL_01';
  var SCHEMA_VER = '1.0.0';
  var DEFAULT_MAX_STALE_MINUTES = 1440; // 24h fail-closed cache limit unless overridden

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrGe.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name);
    }
    return sh;
  }

  function geSheet(gateWb, name) {
    var sh = gateWb && typeof gateWb.getSheetByName === 'function' ? gateWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrGe.createAppError('ERR_SYS_CONFIG', 'Missing Gate Entry sheet: ' + name);
    }
    return sh;
  }

  function loadMcAuthTables(mcWb) {
    return {
      users: _DbGe.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbGe.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbGe.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbGe.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbGe.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows,
      systemConfig: _DbGe.readSheetAsObjects(mcSheet(mcWb, 'SYSTEM_CONFIG')).rows
    };
  }

  function authorizeGe(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = loadMcAuthTables(mcWb);
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccGe.authorize({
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

  function getMaxStaleMinutes(systemConfigRows) {
    for (var i = 0; i < (systemConfigRows || []).length; i++) {
      if (systemConfigRows[i].CONFIG_KEY === 'GATE_CACHE_MAX_STALE_MINUTES' && systemConfigRows[i].CONFIG_VALUE) {
        return Number(systemConfigRows[i].CONFIG_VALUE) || DEFAULT_MAX_STALE_MINUTES;
      }
    }
    return DEFAULT_MAX_STALE_MINUTES;
  }

  function buildPkSet(rows, pkCol, statusCol, allowedStatuses) {
    var map = {};
    for (var i = 0; i < (rows || []).length; i++) {
      var r = rows[i];
      if (!r || !r[pkCol] || String(r.RECORD_STATUS || 'ACTIVE') !== 'ACTIVE') { continue; }
      if (allowedStatuses && statusCol && allowedStatuses.indexOf(String(r[statusCol])) === -1) { continue; }
      map[String(r[pkCol])] = true;
    }
    return map;
  }

  function auditGe(sec, entityName, recordId, action, oldVal, newVal, reason) {
    _AudGe.logEvent(sec.auditSheet, {
      userId: sec.auth.user.userId,
      portalId: PORTAL_ID,
      entityName: entityName,
      recordId: recordId,
      action: action,
      oldValue: oldVal || '',
      newValue: newVal || '',
      reason: reason || '',
      result: 'SUCCESS'
    });
  }

  /** Helper: logs clear/fail record into CLEARANCE_REGISTER without raw checkbox bypass */
  function appendClearanceRecord(mcWb, gateWb, actorUserId, params) {
    var clrSheet = geSheet(gateWb, 'CLEARANCE_REGISTER');
    var clrId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CLR', clrSheet, 'CLEARANCE_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CLEARANCE_ID: clrId,
      ENTRY_ID: params.entryId,
      CLEARANCE_TYPE: params.clearanceType,
      REQUIRED: params.required === true,
      CLEARANCE_STATUS: params.status,
      VERIFIED_BY: params.verifiedBy || '',
      VERIFIED_AT: params.verifiedAt || '',
      EVIDENCE_REFERENCE: params.evidenceRef || '',
      SOURCE_SYNCED_AT: params.sourceSyncedAt || ''
    }, actorUserId, nowIso);
    _DbGe.appendRowVerified(clrSheet, rec, 'CLEARANCE_ID');
    return rec;
  }

  /**
   * 1. Contractor Eligibility Sync Consumer (INT-002 / INT-006)
   * Idempotently caches read-only contractor & safety clearance validity into 01_GATE_ENTRY.
   */
  function syncContractorEligibility(mcWb, gateWb, ctx, syncEventPayload) {
    var sec = authorizeGe(mcWb, ctx, 'CONTRACTOR_ELIGIBILITY_CACHE', 'ADMINISTER');
    var cacheSheet = geSheet(gateWb, 'CONTRACTOR_ELIGIBILITY_CACHE');
    var existing = _DbGe.readSheetAsObjects(cacheSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'CONTRACTOR_ID', type: 'TEXT', required: true },
        { name: 'CONTRACTOR_NAME', type: 'TEXT', required: true },
        { name: 'CONTRACT_VALID_TO', type: 'DATE', required: true },
        { name: 'SAFETY_CLEARANCE_VALID_TO', type: 'DATE', required: false },
        { name: 'ELIGIBILITY_STATUS', type: 'ENUM', required: true, enumValues: ['ELIGIBLE', 'EXPIRED', 'SUSPENDED', 'UNVERIFIED'] },
        { name: 'SOURCE_SYNCED_AT', type: 'DATETIME', required: true }
      ]
    }, syncEventPayload);

    var nowIso = new Date().toISOString();
    var match = null;
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].CONTRACTOR_ID) === String(syncEventPayload.CONTRACTOR_ID)) {
        match = existing[i];
        break;
      }
    }

    var saved;
    if (match) {
      saved = _DbGe.updateRowVerified(cacheSheet, 'CACHE_ID', match.CACHE_ID, {
        CONTRACTOR_NAME: String(syncEventPayload.CONTRACTOR_NAME).trim(),
        CONTRACT_VALID_TO: syncEventPayload.CONTRACT_VALID_TO,
        SAFETY_CLEARANCE_VALID_TO: syncEventPayload.SAFETY_CLEARANCE_VALID_TO || '',
        ELIGIBILITY_STATUS: syncEventPayload.ELIGIBILITY_STATUS,
        SOURCE_SYNCED_AT: syncEventPayload.SOURCE_SYNCED_AT,
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      }).record;
    } else {
      var cacheId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CEC', cacheSheet, 'CACHE_ID');
      saved = withSysCols({
        CACHE_ID: cacheId,
        CONTRACTOR_ID: String(syncEventPayload.CONTRACTOR_ID).trim(),
        CONTRACTOR_NAME: String(syncEventPayload.CONTRACTOR_NAME).trim(),
        CONTRACT_VALID_TO: syncEventPayload.CONTRACT_VALID_TO,
        SAFETY_CLEARANCE_VALID_TO: syncEventPayload.SAFETY_CLEARANCE_VALID_TO || '',
        ELIGIBILITY_STATUS: syncEventPayload.ELIGIBILITY_STATUS,
        SOURCE_SYNCED_AT: syncEventPayload.SOURCE_SYNCED_AT
      }, sec.auth.user.userId, nowIso);
      _DbGe.appendRowVerified(cacheSheet, saved, 'CACHE_ID');
    }

    auditGe(sec, 'CONTRACTOR_ELIGIBILITY_CACHE', saved.CACHE_ID, match ? 'UPDATE' : 'CREATE', '', saved.ELIGIBILITY_STATUS);
    return saved;
  }

  /**
   * 2. Person Entry & Fail-Closed Contractor / HR Clearance Verification
   */
  function recordPersonEntry(mcWb, gateWb, ctx, payload, options) {
    var sec = authorizeGe(mcWb, ctx, 'PERSON_ENTRY', 'CREATE');
    var opts = options || {};
    var personSheet = geSheet(gateWb, 'PERSON_ENTRY');
    var existingEntries = _DbGe.readSheetAsObjects(personSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'PERSON_TYPE', type: 'ENUM', required: true, enumValues: ['EMPLOYEE', 'CONTRACTOR', 'OTHER'] },
        { name: 'PERSON_ID', type: 'TEXT', required: payload.PERSON_TYPE !== 'OTHER' },
        { name: 'PERSON_NAME', type: 'TEXT', required: true },
        { name: 'COMPANY_ID', type: 'TEXT', required: payload.PERSON_TYPE === 'CONTRACTOR' },
        { name: 'PURPOSE', type: 'TEXT', required: true },
        { name: 'ENTRY_TIME', type: 'DATETIME', required: true },
        { name: 'SHIFT_CODE', type: 'ENUM', required: false, enumValues: ['SHIFT_A', 'SHIFT_B', 'SHIFT_C', 'GENERAL'] },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existingEntries
    }, payload);

    // Block double active punch INSIDE for the same identified worker
    if (payload.PERSON_ID) {
      var pid = String(payload.PERSON_ID).trim();
      for (var e = 0; e < existingEntries.length; e++) {
        if (String(existingEntries[e].PERSON_ID || '').trim() === pid && existingEntries[e].ENTRY_STATUS === 'INSIDE') {
          throw _ErrGe.createAppError('ERR_DUP_TXN', 'Person ' + pid + ' is already logged INSIDE without an exit record.');
        }
      }
    }

    var nowIso = new Date().toISOString();
    var entryDate = new Date(Date.parse(payload.ENTRY_TIME));
    var idCfgSheet = mcSheet(mcWb, 'ID_CONFIG');

    // Fail-closed CONTRACTOR eligibility & safety verification BEFORE recording entry
    var cacheRec = null;
    if (payload.PERSON_TYPE === 'CONTRACTOR') {
      var cacheRows = _DbGe.readSheetAsObjects(geSheet(gateWb, 'CONTRACTOR_ELIGIBILITY_CACHE')).rows;
      for (var c = 0; c < cacheRows.length; c++) {
        if (String(cacheRows[c].CONTRACTOR_ID) === String(payload.COMPANY_ID).trim() &&
            String(cacheRows[c].RECORD_STATUS || 'ACTIVE') === 'ACTIVE') {
          cacheRec = cacheRows[c];
          break;
        }
      }
      _IntGe.verifyFailClosedEligibility(cacheRec, getMaxStaleMinutes(sec.tables.systemConfig), entryDate);
    }

    // Authoritative EMPLOYEE HR status check when live 02_HR snapshot is connected (INT-002)
    var hrVerified = false;
    var hrEmployees = Array.isArray(opts.hrEmployees) ? opts.hrEmployees
      : (opts.hrWb && opts.hrWb.getSheetByName && opts.hrWb.getSheetByName('EMPLOYEE_MASTER')
        ? _DbGe.readSheetAsObjects(opts.hrWb.getSheetByName('EMPLOYEE_MASTER')).rows : null);
    if (payload.PERSON_TYPE === 'EMPLOYEE' && Array.isArray(hrEmployees)) {
      var empRow = null;
      for (var h = 0; h < hrEmployees.length; h++) {
        if (String(hrEmployees[h].EMPLOYEE_ID) === String(payload.PERSON_ID).trim()) {
          empRow = hrEmployees[h];
          break;
        }
      }
      if (!empRow || String(empRow.EMPLOYMENT_STATUS || '').toUpperCase() !== 'ACTIVE') {
        throw _ErrGe.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Employee gate entry blocked: HR active employee status unverified or separated.');
      }
      hrVerified = true;
    } else if (payload.PERSON_TYPE === 'EMPLOYEE' && opts.requireLiveHr === true) {
      throw _ErrGe.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Employee gate entry blocked: live 02_HR source unavailable.');
    }

    var entryId = _IdGe.generateNextId(idCfgSheet, 'GEP', personSheet, 'ENTRY_ID');
    var entryRec = withSysCols({
      ENTRY_ID: entryId,
      PERSON_TYPE: payload.PERSON_TYPE,
      PERSON_ID: payload.PERSON_ID ? String(payload.PERSON_ID).trim() : '',
      PERSON_NAME: String(payload.PERSON_NAME).trim(),
      COMPANY_ID: payload.COMPANY_ID ? String(payload.COMPANY_ID).trim() : '',
      PURPOSE: String(payload.PURPOSE).trim(),
      ENTRY_TIME: payload.ENTRY_TIME,
      EXIT_TIME: '',
      ENTRY_STATUS: 'INSIDE',
      GATE_OPERATOR_ID: sec.auth.user.userId,
      SHIFT_CODE: payload.SHIFT_CODE || 'GENERAL',
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(personSheet, entryRec, 'ENTRY_ID');

    if (payload.PERSON_TYPE === 'CONTRACTOR') {
      var gclSheet = geSheet(gateWb, 'GATE_CONTRACTOR_LOG');
      var gclId = _IdGe.generateNextId(idCfgSheet, 'GCL', gclSheet, 'GATE_CTR_LOG_ID');
      _DbGe.appendRowVerified(gclSheet, withSysCols({
        GATE_CTR_LOG_ID: gclId,
        CONTRACTOR_WORKER_ID: entryRec.PERSON_ID,
        CONTRACTOR_ID: entryRec.COMPANY_ID,
        ENTRY_ID: entryId,
        ELIGIBILITY_VERIFIED: true,
        SAFETY_PASS_REF: payload.SAFETY_PASS_REF || cacheRec.CACHE_ID,
        GATE_OPERATOR_ID: sec.auth.user.userId,
        IDEMPOTENCY_KEY: entryRec.IDEMPOTENCY_KEY + ':CTR'
      }, sec.auth.user.userId, nowIso), 'GATE_CTR_LOG_ID');

      appendClearanceRecord(mcWb, gateWb, sec.auth.user.userId, {
        entryId: entryId,
        clearanceType: 'CONTRACTOR_ELIGIBLE',
        required: true,
        status: 'VERIFIED',
        verifiedBy: sec.auth.user.userId,
        verifiedAt: nowIso,
        evidenceRef: cacheRec.CACHE_ID,
        sourceSyncedAt: cacheRec.SOURCE_SYNCED_AT
      });
    } else if (payload.PERSON_TYPE === 'EMPLOYEE') {
      appendClearanceRecord(mcWb, gateWb, sec.auth.user.userId, {
        entryId: entryId,
        clearanceType: 'HR_ACTIVE',
        required: true,
        status: hrVerified ? 'VERIFIED' : 'PENDING',
        verifiedBy: hrVerified ? sec.auth.user.userId : '',
        verifiedAt: hrVerified ? nowIso : '',
        evidenceRef: hrVerified ? 'INT-002-HR-ACTIVE' : 'AWAITING_02_HR_SYNC',
        sourceSyncedAt: hrVerified ? nowIso : ''
      });
    }

    auditGe(sec, 'PERSON_ENTRY', entryId, 'CREATE', '', entryRec.ENTRY_STATUS);
    return entryRec;
  }

  function recordPersonExit(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'PERSON_ENTRY', 'SUBMIT');
    var personSheet = geSheet(gateWb, 'PERSON_ENTRY');
    var rows = _DbGe.readSheetAsObjects(personSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'ENTRY_ID', type: 'TEXT', required: true },
        { name: 'EXIT_TIME', type: 'DATETIME', required: true }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].ENTRY_ID === payload.ENTRY_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrGe.createAppError('ERR_VAL_FK_INVALID', 'Person entry record not found.');
    }

    _ValGe.validateStateTransition('PERSON_ENTRY', target.ENTRY_STATUS, 'EXITED');
    _ValGe.validateRecord({
      fields: [
        { name: 'ENTRY_TIME', type: 'DATETIME', required: true },
        { name: 'EXIT_TIME', type: 'DATETIME', required: true }
      ],
      datePairs: [['ENTRY_TIME', 'EXIT_TIME']]
    }, { ENTRY_TIME: target.ENTRY_TIME, EXIT_TIME: payload.EXIT_TIME });

    var nowIso = new Date().toISOString();
    var res = _DbGe.updateRowVerified(personSheet, 'ENTRY_ID', target.ENTRY_ID, {
      EXIT_TIME: payload.EXIT_TIME,
      ENTRY_STATUS: 'EXITED',
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    auditGe(sec, 'PERSON_ENTRY', target.ENTRY_ID, 'UPDATE', target.ENTRY_STATUS, 'EXITED');
    return res.record;
  }

  /**
   * 3. Visitor Register (Masked/Last4 ID, Optional Phone, No Photo Default)
   */
  function recordVisitorEntry(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'VISITOR_REGISTER', 'CREATE');
    var visSheet = geSheet(gateWb, 'VISITOR_REGISTER');
    var existing = _DbGe.readSheetAsObjects(visSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'VISITOR_NAME', type: 'TEXT', required: true },
        { name: 'COMPANY_NAME', type: 'TEXT', required: true },
        { name: 'HOST_PERSON', type: 'TEXT', required: true },
        { name: 'ID_TYPE', type: 'ENUM', required: true, enumValues: ['AADHAAR_MASKED', 'DL', 'PAN', 'VOTER_ID', 'PASSPORT', 'COMPANY_ID'] },
        { name: 'ID_LAST4', type: 'TEXT', required: true },
        { name: 'PURPOSE', type: 'TEXT', required: true },
        { name: 'ENTRY_TIME', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    if (!/^[A-Za-z0-9]{4}$/.test(String(payload.ID_LAST4).trim())) {
      throw _ErrGe.createAppError('ERR_VAL_TYPE', 'ID_LAST4 must contain exactly 4 alphanumeric characters.', { ID_LAST4: 'Expected 4 chars' });
    }
    if (payload.PHONE && !/^\d{10}$/.test(String(payload.PHONE).trim())) {
      throw _ErrGe.createAppError('ERR_VAL_TYPE', 'Visitor PHONE must be a 10-digit number.', { PHONE: 'Expected 10 digits' });
    }

    var visId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'VIS', visSheet, 'VISITOR_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      VISITOR_ID: visId,
      VISITOR_NAME: String(payload.VISITOR_NAME).trim(),
      COMPANY_NAME: String(payload.COMPANY_NAME).trim(),
      HOST_PERSON: String(payload.HOST_PERSON).trim(),
      PHONE: payload.PHONE ? String(payload.PHONE).trim() : '',
      ID_TYPE: payload.ID_TYPE,
      ID_LAST4: String(payload.ID_LAST4).trim().toUpperCase(),
      PURPOSE: String(payload.PURPOSE).trim(),
      ENTRY_TIME: payload.ENTRY_TIME,
      EXIT_TIME: '',
      VISITOR_BADGE_NO: payload.VISITOR_BADGE_NO || '',
      VEHICLE_NUMBER: payload.VEHICLE_NUMBER ? String(payload.VEHICLE_NUMBER).trim().toUpperCase() : '',
      VISITOR_STATUS: 'INSIDE',
      GATE_OPERATOR_ID: sec.auth.user.userId,
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(visSheet, rec, 'VISITOR_ID');
    auditGe(sec, 'VISITOR_REGISTER', visId, 'CREATE', '', rec.COMPANY_NAME + ' / INSIDE');
    return rec;
  }

  function recordVisitorExit(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'VISITOR_REGISTER', 'SUBMIT');
    var visSheet = geSheet(gateWb, 'VISITOR_REGISTER');
    var rows = _DbGe.readSheetAsObjects(visSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'VISITOR_ID', type: 'TEXT', required: true },
        { name: 'EXIT_TIME', type: 'DATETIME', required: true }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].VISITOR_ID === payload.VISITOR_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrGe.createAppError('ERR_VAL_FK_INVALID', 'Visitor record not found.');
    }
    if (target.VISITOR_STATUS !== 'INSIDE') {
      throw _ErrGe.createAppError('ERR_VAL_STATE', 'Visitor is not currently INSIDE.');
    }
    _ValGe.validateRecord({
      fields: [{ name: 'ENTRY_TIME', type: 'DATETIME', required: true }, { name: 'EXIT_TIME', type: 'DATETIME', required: true }],
      datePairs: [['ENTRY_TIME', 'EXIT_TIME']]
    }, { ENTRY_TIME: target.ENTRY_TIME, EXIT_TIME: payload.EXIT_TIME });

    var nowIso = new Date().toISOString();
    var res = _DbGe.updateRowVerified(visSheet, 'VISITOR_ID', target.VISITOR_ID, {
      EXIT_TIME: payload.EXIT_TIME,
      VISITOR_STATUS: 'EXITED',
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    auditGe(sec, 'VISITOR_REGISTER', target.VISITOR_ID, 'UPDATE', target.VISITOR_STATUS, 'EXITED');
    return res.record;
  }

  /**
   * 4. Vehicle Register
   */
  function recordVehicleEntry(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'VEHICLE_REGISTER', 'CREATE');
    var vehSheet = geSheet(gateWb, 'VEHICLE_REGISTER');
    var existing = _DbGe.readSheetAsObjects(vehSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'VEHICLE_NUMBER', type: 'TEXT', required: true },
        { name: 'VEHICLE_TYPE', type: 'ENUM', required: true, enumValues: ['TRUCK', 'TRAILER', 'CRANE_CARRIER', 'PICKUP', 'CAR', 'TWO_WHEELER', 'OTHER'] },
        { name: 'DRIVER_NAME', type: 'TEXT', required: true },
        { name: 'PURPOSE', type: 'TEXT', required: true },
        { name: 'ENTRY_TIME', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    var vehNo = String(payload.VEHICLE_NUMBER).trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9-]{4,15}$/.test(vehNo)) {
      throw _ErrGe.createAppError('ERR_VAL_TYPE', 'Invalid vehicle registration format.');
    }

    var vehId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'VEH', vehSheet, 'VEHICLE_ENTRY_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      VEHICLE_ENTRY_ID: vehId,
      VEHICLE_NUMBER: vehNo,
      VEHICLE_TYPE: payload.VEHICLE_TYPE,
      DRIVER_NAME: String(payload.DRIVER_NAME).trim(),
      DRIVER_ID: payload.DRIVER_ID || '',
      COMPANY_ID: payload.COMPANY_ID || '',
      PURPOSE: String(payload.PURPOSE).trim(),
      ENTRY_TIME: payload.ENTRY_TIME,
      EXIT_TIME: '',
      PO_REF: payload.PO_REF || '',
      CHALLAN_REF: payload.CHALLAN_REF || '',
      VEHICLE_STATUS: 'INSIDE',
      GATE_OPERATOR_ID: sec.auth.user.userId,
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(vehSheet, rec, 'VEHICLE_ENTRY_ID');
    auditGe(sec, 'VEHICLE_REGISTER', vehId, 'CREATE', '', vehNo + ' / INSIDE');
    return rec;
  }

  function recordVehicleExit(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'VEHICLE_REGISTER', 'SUBMIT');
    var vehSheet = geSheet(gateWb, 'VEHICLE_REGISTER');
    var rows = _DbGe.readSheetAsObjects(vehSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'VEHICLE_ENTRY_ID', type: 'TEXT', required: true },
        { name: 'EXIT_TIME', type: 'DATETIME', required: true }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].VEHICLE_ENTRY_ID === payload.VEHICLE_ENTRY_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrGe.createAppError('ERR_VAL_FK_INVALID', 'Vehicle entry not found.');
    }
    if (target.VEHICLE_STATUS !== 'INSIDE') {
      throw _ErrGe.createAppError('ERR_VAL_STATE', 'Vehicle is not currently INSIDE.');
    }
    _ValGe.validateRecord({
      fields: [{ name: 'ENTRY_TIME', type: 'DATETIME', required: true }, { name: 'EXIT_TIME', type: 'DATETIME', required: true }],
      datePairs: [['ENTRY_TIME', 'EXIT_TIME']]
    }, { ENTRY_TIME: target.ENTRY_TIME, EXIT_TIME: payload.EXIT_TIME });

    var nowIso = new Date().toISOString();
    var res = _DbGe.updateRowVerified(vehSheet, 'VEHICLE_ENTRY_ID', target.VEHICLE_ENTRY_ID, {
      EXIT_TIME: payload.EXIT_TIME,
      VEHICLE_STATUS: 'EXITED',
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    auditGe(sec, 'VEHICLE_REGISTER', target.VEHICLE_ENTRY_ID, 'UPDATE', target.VEHICLE_STATUS, 'EXITED');
    return res.record;
  }

  /**
   * 5. Gate Pass Register (RGP / NRGP) — Dual-control approval enforced (BHLS-APR-00003)
   */
  function issueApprovedGatePass(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'GATE_PASS_REGISTER', 'APPROVE', {
      CREATED_BY: payload.REQUESTED_BY || ''
    });
    var rule = _WfGe.findApprovalRule(sec.tables.approvalMatrix, PORTAL_ID, 'RGP_NRGP_OUTWARD');
    var gpSheet = geSheet(gateWb, 'GATE_PASS_REGISTER');
    var existing = _DbGe.readSheetAsObjects(gpSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'PASS_TYPE', type: 'ENUM', required: true, enumValues: ['RGP', 'NRGP'] },
        { name: 'ISSUING_PORTAL', type: 'ENUM', required: true, enumValues: ['STORE', 'OPERATIONS', 'GATE_ENTRY'] },
        { name: 'ISSUE_DATE', type: 'DATE', required: true },
        { name: 'EXPECTED_RETURN_DATE', type: 'DATE', required: payload.PASS_TYPE === 'RGP' },
        { name: 'PARTY_NAME', type: 'TEXT', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      datePairs: [['ISSUE_DATE', 'EXPECTED_RETURN_DATE']],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    var gpId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'GP', gpSheet, 'GATE_PASS_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      GATE_PASS_ID: gpId,
      PASS_TYPE: payload.PASS_TYPE,
      ISSUING_PORTAL: payload.ISSUING_PORTAL,
      SOURCE_REF_ID: payload.SOURCE_REF_ID || '',
      ISSUE_DATE: payload.ISSUE_DATE,
      EXPECTED_RETURN_DATE: payload.PASS_TYPE === 'RGP' ? payload.EXPECTED_RETURN_DATE : '',
      ACTUAL_RETURN_DATE: '',
      PARTY_NAME: String(payload.PARTY_NAME).trim(),
      APPROVED_BY: sec.auth.user.userId,
      PASS_STATUS: 'OPEN',
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(gpSheet, rec, 'GATE_PASS_ID');
    auditGe(sec, 'GATE_PASS_REGISTER', gpId, 'APPROVE', '', rec.PASS_TYPE + ' / OPEN', (payload.APPROVAL_NOTES || 'Rule ' + rule.RULE_ID));
    return rec;
  }

  function flagOverdueGatePasses(mcWb, gateWb, ctx, asOfDateYmd) {
    var sec = authorizeGe(mcWb, ctx, 'GATE_PASS_REGISTER', 'EDIT');
    var todayYmd = (asOfDateYmd || new Date().toISOString()).slice(0, 10);
    var gpSheet = geSheet(gateWb, 'GATE_PASS_REGISTER');
    var gexSheet = geSheet(gateWb, 'GATE_EXCEPTION_LOG');
    var passes = _DbGe.readSheetAsObjects(gpSheet).rows;
    var existingEx = _DbGe.readSheetAsObjects(gexSheet).rows;

    var openOverdueMap = {};
    for (var x = 0; x < existingEx.length; x++) {
      if (existingEx[x].EXCEPTION_TYPE === 'OVERDUE_RGP' && existingEx[x].RESOLUTION_STATUS === 'OPEN') {
        openOverdueMap[existingEx[x].RELATED_RECORD_ID] = true;
      }
    }

    var updatedIds = [];
    var nowIso = new Date().toISOString();
    for (var i = 0; i < passes.length; i++) {
      var p = passes[i];
      if (p.PASS_TYPE === 'RGP' && (p.PASS_STATUS === 'OPEN' || p.PASS_STATUS === 'PARTIAL_RETURN') &&
          p.EXPECTED_RETURN_DATE && String(p.EXPECTED_RETURN_DATE).slice(0, 10) < todayYmd) {
        _DbGe.updateRowVerified(gpSheet, 'GATE_PASS_ID', p.GATE_PASS_ID, {
          PASS_STATUS: 'OVERDUE',
          UPDATED_AT: nowIso,
          UPDATED_BY: sec.auth.user.userId
        });
        updatedIds.push(p.GATE_PASS_ID);
        if (!openOverdueMap[p.GATE_PASS_ID]) {
          var gexId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'GEX', gexSheet, 'EXCEPTION_ID');
          _DbGe.appendRowVerified(gexSheet, withSysCols({
            EXCEPTION_ID: gexId,
            RELATED_RECORD_ID: p.GATE_PASS_ID,
            EXCEPTION_TYPE: 'OVERDUE_RGP',
            SEVERITY: 'HIGH',
            DESCRIPTION: 'RGP pass overdue beyond expected return date ' + p.EXPECTED_RETURN_DATE,
            RAISED_BY: sec.auth.user.userId,
            ESCALATED_TO: p.APPROVED_BY || sec.auth.user.userId,
            RESOLUTION_STATUS: 'OPEN',
            RESOLUTION_NOTES: ''
          }, sec.auth.user.userId, nowIso), 'EXCEPTION_ID');
        }
      }
    }
    return { asOfDate: todayYmd, flaggedCount: updatedIds.length, overduePassIds: updatedIds };
  }

  /**
   * 6. Material Inward & Outward (Outward enforces valid OPEN RGP/NRGP Gate Pass)
   */
  function recordMaterialInward(mcWb, gateWb, ctx, payload, options) {
    var sec = authorizeGe(mcWb, ctx, 'MATERIAL_INWARD', 'CREATE');
    var opts = options || {};
    if (payload.PO_ID && opts.purWb && opts.purWb.getSheetByName && opts.purWb.getSheetByName('PURCHASE_ORDERS')) {
      var poRows = _DbGe.readSheetAsObjects(opts.purWb.getSheetByName('PURCHASE_ORDERS')).rows;
      var poSet = buildPkSet(poRows, 'PO_ID', 'PO_STATUS', ['APPROVED', 'ISSUED', 'PARTIAL_DELIVERED']);
      if (!poSet[String(payload.PO_ID).trim()]) {
        throw _ErrGe.createAppError('ERR_VAL_FK_INVALID', 'PO_ID not found or not approved for Gate inward receipt: ' + payload.PO_ID);
      }
    }
    var inSheet = geSheet(gateWb, 'MATERIAL_INWARD');
    var gpSheet = geSheet(gateWb, 'GATE_PASS_REGISTER');
    var vehRows = _DbGe.readSheetAsObjects(geSheet(gateWb, 'VEHICLE_REGISTER')).rows;
    var gpRows = _DbGe.readSheetAsObjects(gpSheet).rows;
    var existing = _DbGe.readSheetAsObjects(inSheet).rows;

    var vehSet = buildPkSet(vehRows, 'VEHICLE_ENTRY_ID');
    var rgpSet = buildPkSet(gpRows, 'GATE_PASS_ID', 'PASS_STATUS', ['OPEN', 'PARTIAL_RETURN', 'OVERDUE']);

    _ValGe.validateRecord({
      fields: [
        { name: 'VEHICLE_ENTRY_ID', type: 'TEXT', required: false, fkSet: vehSet },
        { name: 'GATE_PASS_ID', type: 'TEXT', required: false, fkSet: rgpSet },
        { name: 'CHALLAN_NO', type: 'TEXT', required: true },
        { name: 'SUPPLIER_NAME', type: 'TEXT', required: true },
        { name: 'MATERIAL_SUMMARY', type: 'TEXT', required: true },
        { name: 'INWARD_TIME', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    var minId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MIN', inSheet, 'INWARD_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      INWARD_ID: minId,
      VEHICLE_ENTRY_ID: payload.VEHICLE_ENTRY_ID || '',
      GATE_PASS_ID: payload.GATE_PASS_ID || '',
      PO_ID: payload.PO_ID || '',
      CHALLAN_NO: String(payload.CHALLAN_NO).trim(),
      SUPPLIER_NAME: String(payload.SUPPLIER_NAME).trim(),
      MATERIAL_SUMMARY: String(payload.MATERIAL_SUMMARY).trim(),
      INWARD_TIME: payload.INWARD_TIME,
      HANDOVER_STATUS: payload.HANDOVER_STATUS || 'AT_GATE',
      GATE_OPERATOR_ID: sec.auth.user.userId,
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(inSheet, rec, 'INWARD_ID');

    if (rec.GATE_PASS_ID) {
      var retYmd = String(rec.INWARD_TIME).slice(0, 10);
      var nextPassStatus = payload.PARTIAL_RETURN === true ? 'PARTIAL_RETURN' : 'RETURNED';
      _DbGe.updateRowVerified(gpSheet, 'GATE_PASS_ID', rec.GATE_PASS_ID, {
        ACTUAL_RETURN_DATE: retYmd,
        PASS_STATUS: nextPassStatus,
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      });
    }

    auditGe(sec, 'MATERIAL_INWARD', minId, 'CREATE', '', rec.HANDOVER_STATUS);
    return rec;
  }

  function recordMaterialOutward(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'MATERIAL_OUTWARD', 'CREATE');
    var outSheet = geSheet(gateWb, 'MATERIAL_OUTWARD');
    var gpSheet = geSheet(gateWb, 'GATE_PASS_REGISTER');
    var vehRows = _DbGe.readSheetAsObjects(geSheet(gateWb, 'VEHICLE_REGISTER')).rows;
    var gpRows = _DbGe.readSheetAsObjects(gpSheet).rows;
    var existing = _DbGe.readSheetAsObjects(outSheet).rows;

    var openPassSet = buildPkSet(gpRows, 'GATE_PASS_ID', 'PASS_STATUS', ['OPEN', 'PARTIAL_RETURN']);
    var vehSet = buildPkSet(vehRows, 'VEHICLE_ENTRY_ID');

    _ValGe.validateRecord({
      fields: [
        { name: 'GATE_PASS_ID', type: 'TEXT', required: true, fkSet: openPassSet },
        { name: 'VEHICLE_ENTRY_ID', type: 'TEXT', required: false, fkSet: vehSet },
        { name: 'RECIPIENT_NAME', type: 'TEXT', required: true },
        { name: 'MATERIAL_SUMMARY', type: 'TEXT', required: true },
        { name: 'OUTWARD_TIME', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    var passObj = null;
    for (var i = 0; i < gpRows.length; i++) {
      if (gpRows[i].GATE_PASS_ID === payload.GATE_PASS_ID) { passObj = gpRows[i]; break; }
    }

    var motId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MOT', outSheet, 'OUTWARD_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      OUTWARD_ID: motId,
      GATE_PASS_ID: payload.GATE_PASS_ID,
      VEHICLE_ENTRY_ID: payload.VEHICLE_ENTRY_ID || '',
      RECIPIENT_NAME: String(payload.RECIPIENT_NAME).trim(),
      MATERIAL_SUMMARY: String(payload.MATERIAL_SUMMARY).trim(),
      AUTHORISED_BY: passObj.APPROVED_BY,
      OUTWARD_TIME: payload.OUTWARD_TIME,
      OUTWARD_STATUS: passObj.PASS_TYPE === 'RGP' ? 'RETURN_PENDING' : 'DISPATCHED',
      GATE_OPERATOR_ID: sec.auth.user.userId,
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(outSheet, rec, 'OUTWARD_ID');

    if (passObj.PASS_TYPE === 'NRGP') {
      _DbGe.updateRowVerified(gpSheet, 'GATE_PASS_ID', passObj.GATE_PASS_ID, {
        PASS_STATUS: 'CLOSED_NRGP',
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      });
    }

    auditGe(sec, 'MATERIAL_OUTWARD', motId, 'CREATE', '', rec.OUTWARD_STATUS);
    return rec;
  }

  /**
   * 7. Tool & Equipment Movement (Mandatory GATE_PASS_ID on OUTWARD; Store Ack stays PENDING)
   */
  function recordToolEquipmentMovement(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'TOOL_EQUIPMENT_MOVEMENT', 'CREATE');
    var gtmSheet = geSheet(gateWb, 'TOOL_EQUIPMENT_MOVEMENT');
    var gpRows = _DbGe.readSheetAsObjects(geSheet(gateWb, 'GATE_PASS_REGISTER')).rows;
    var existing = _DbGe.readSheetAsObjects(gtmSheet).rows;

    var openPassSet = buildPkSet(gpRows, 'GATE_PASS_ID', 'PASS_STATUS', ['OPEN', 'PARTIAL_RETURN', 'RETURNED', 'OVERDUE']);
    var isOutward = String(payload.DIRECTION || '').trim().toUpperCase() === 'OUTWARD';

    _ValGe.validateRecord({
      fields: [
        { name: 'DIRECTION', type: 'ENUM', required: true, enumValues: ['INWARD', 'OUTWARD'] },
        { name: 'ASSET_REF_TYPE', type: 'ENUM', required: true, enumValues: ['STORE_TOOL', 'OPS_EQUIPMENT', 'VENDOR_ASSET'] },
        { name: 'ASSET_ID', type: 'TEXT', required: payload.ASSET_REF_TYPE !== 'VENDOR_ASSET' },
        { name: 'ASSET_NAME', type: 'TEXT', required: true },
        { name: 'GATE_PASS_ID', type: 'TEXT', required: isOutward, fkSet: openPassSet },
        { name: 'CARRIER_NAME', type: 'TEXT', required: true },
        { name: 'MOVEMENT_TIME', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      idempotencyCol: 'IDEMPOTENCY_KEY',
      existingRows: existing
    }, payload);

    var gtmId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'GTM', gtmSheet, 'MOVEMENT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      MOVEMENT_ID: gtmId,
      DIRECTION: payload.DIRECTION,
      ASSET_REF_TYPE: payload.ASSET_REF_TYPE,
      ASSET_ID: payload.ASSET_ID || '',
      ASSET_NAME: String(payload.ASSET_NAME).trim(),
      GATE_PASS_ID: payload.GATE_PASS_ID || '',
      CARRIER_NAME: String(payload.CARRIER_NAME).trim(),
      MOVEMENT_TIME: payload.MOVEMENT_TIME,
      STORE_ACK_STATUS: 'PENDING',
      GATE_OPERATOR_ID: sec.auth.user.userId,
      IDEMPOTENCY_KEY: String(payload.IDEMPOTENCY_KEY).trim()
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(gtmSheet, rec, 'MOVEMENT_ID');
    auditGe(sec, 'TOOL_EQUIPMENT_MOVEMENT', gtmId, 'CREATE', '', rec.DIRECTION + ' / PENDING');
    return rec;
  }

  /**
   * 8. Manual Clearance Verification (Doc06 L322: Checkbox alone NEVER approves; evidence mandatory)
   */
  function verifyManualClearance(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'CLEARANCE_REGISTER', 'APPROVE');
    var clrSheet = geSheet(gateWb, 'CLEARANCE_REGISTER');
    var rows = _DbGe.readSheetAsObjects(clrSheet).rows;

    _ValGe.validateRecord({
      fields: [
        { name: 'CLEARANCE_ID', type: 'TEXT', required: true },
        { name: 'CLEARANCE_STATUS', type: 'ENUM', required: true, enumValues: ['VERIFIED', 'DENIED', 'EXPIRED'] },
        { name: 'EVIDENCE_REFERENCE', type: 'TEXT', required: payload.CLEARANCE_STATUS === 'VERIFIED' }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].CLEARANCE_ID === payload.CLEARANCE_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrGe.createAppError('ERR_VAL_FK_INVALID', 'Clearance record not found.');
    }

    var nowIso = new Date().toISOString();
    var res = _DbGe.updateRowVerified(clrSheet, 'CLEARANCE_ID', target.CLEARANCE_ID, {
      CLEARANCE_STATUS: payload.CLEARANCE_STATUS,
      VERIFIED_BY: sec.auth.user.userId,
      VERIFIED_AT: nowIso,
      EVIDENCE_REFERENCE: String(payload.EVIDENCE_REFERENCE || target.EVIDENCE_REFERENCE || '').trim(),
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    auditGe(sec, 'CLEARANCE_REGISTER', target.CLEARANCE_ID, 'APPROVE', target.CLEARANCE_STATUS, payload.CLEARANCE_STATUS, payload.EVIDENCE_REFERENCE);
    return res.record;
  }

  /**
   * 9. Gate Exception Log & Supervisor Approval (BHLS-APR-00002 + Anti-Self-Approval)
   */
  function raiseGateException(mcWb, gateWb, ctx, payload) {
    var sec = authorizeGe(mcWb, ctx, 'GATE_EXCEPTION_LOG', 'CREATE');
    var gexSheet = geSheet(gateWb, 'GATE_EXCEPTION_LOG');
    var userSet = buildPkSet(sec.tables.users, 'USER_ID', 'USER_STATUS', ['ACTIVE']);

    _ValGe.validateRecord({
      fields: [
        { name: 'RELATED_RECORD_ID', type: 'TEXT', required: false },
        { name: 'EXCEPTION_TYPE', type: 'ENUM', required: true, enumValues: ['MISSING_EXIT', 'OVERDUE_RGP', 'EXPIRED_CLEARANCE', 'UNREGISTERED_WORKER', 'CONTINGENCY_BACK_ENTRY'] },
        { name: 'SEVERITY', type: 'ENUM', required: true, enumValues: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
        { name: 'DESCRIPTION', type: 'TEXT', required: true },
        { name: 'ESCALATED_TO', type: 'TEXT', required: true, fkSet: userSet }
      ]
    }, payload);

    var gexId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'GEX', gexSheet, 'EXCEPTION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      EXCEPTION_ID: gexId,
      RELATED_RECORD_ID: payload.RELATED_RECORD_ID || '',
      EXCEPTION_TYPE: payload.EXCEPTION_TYPE,
      SEVERITY: payload.SEVERITY,
      DESCRIPTION: String(payload.DESCRIPTION).trim(),
      RAISED_BY: sec.auth.user.userId,
      ESCALATED_TO: payload.ESCALATED_TO,
      RESOLUTION_STATUS: 'OPEN',
      RESOLUTION_NOTES: ''
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(gexSheet, rec, 'EXCEPTION_ID');
    auditGe(sec, 'GATE_EXCEPTION_LOG', gexId, 'CREATE', '', rec.EXCEPTION_TYPE);
    return rec;
  }

  function resolveGateException(mcWb, gateWb, ctx, payload) {
    var tables = loadMcAuthTables(mcWb);
    var gexSheet = geSheet(gateWb, 'GATE_EXCEPTION_LOG');
    var rows = _DbGe.readSheetAsObjects(gexSheet).rows;
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].EXCEPTION_ID === payload.EXCEPTION_ID) { target = rows[i]; break; }
    }
    if (!target) {
      throw _ErrGe.createAppError('ERR_VAL_FK_INVALID', 'Gate Exception record not found.');
    }
    if (target.RESOLUTION_STATUS === 'RESOLVED' || target.RESOLUTION_STATUS === 'REJECTED') {
      throw _ErrGe.createAppError('ERR_VAL_STATE', 'Gate Exception is already closed.');
    }

    if (!String(payload.RESOLUTION_NOTES || '').trim()) {
      throw _ErrGe.createAppError('ERR_VAL_REQUIRED', 'RESOLUTION_NOTES is mandatory when closing an exception.');
    }

    var decision = String(payload.DECISION || '').trim().toUpperCase();
    var nextStatus = decision === 'APPROVED' ? 'RESOLVED' : (decision === 'REJECTED' ? 'REJECTED' : 'UNDER_REVIEW');
    var wf = _WfGe.processDecision({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: 'GATE_EXCEPTION_LOG',
      workflowType: 'GATE_EXCEPTION',
      decision: decision,
      reason: payload.RESOLUTION_NOTES,
      targetRecord: Object.assign({ RECORD_ID: target.EXCEPTION_ID }, target),
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      approvalMatrix: tables.approvalMatrix,
      auditSink: mcSheet(mcWb, 'AUDIT_LOG')
    });

    var res = _DbGe.updateRowVerified(gexSheet, 'EXCEPTION_ID', target.EXCEPTION_ID, {
      RESOLUTION_STATUS: nextStatus,
      RESOLUTION_NOTES: String(payload.RESOLUTION_NOTES).trim(),
      UPDATED_AT: wf.DECISION_TIME,
      UPDATED_BY: wf.APPROVING_USER
    });
    return res.record;
  }

  /**
   * 10. Live Open-Inside Muster Dashboard & Derived Daily Summary (Zero Invented Numbers)
   */
  function computeLiveMetrics(gateWb) {
    var people = _DbGe.readSheetAsObjects(geSheet(gateWb, 'PERSON_ENTRY')).rows;
    var visitors = _DbGe.readSheetAsObjects(geSheet(gateWb, 'VISITOR_REGISTER')).rows;
    var vehicles = _DbGe.readSheetAsObjects(geSheet(gateWb, 'VEHICLE_REGISTER')).rows;
    var passes = _DbGe.readSheetAsObjects(geSheet(gateWb, 'GATE_PASS_REGISTER')).rows;
    var exceptions = _DbGe.readSheetAsObjects(geSheet(gateWb, 'GATE_EXCEPTION_LOG')).rows;

    var empIn = 0;
    var ctrIn = 0;
    var visIn = 0;
    var vehIn = 0;
    var overdueRgp = 0;
    var openEx = 0;

    for (var i = 0; i < people.length; i++) {
      if (people[i].ENTRY_STATUS === 'INSIDE') {
        if (people[i].PERSON_TYPE === 'CONTRACTOR') { ctrIn += 1; } else { empIn += 1; }
      }
    }
    for (var v = 0; v < visitors.length; v++) {
      if (visitors[v].VISITOR_STATUS === 'INSIDE') { visIn += 1; }
    }
    for (var t = 0; t < vehicles.length; t++) {
      if (vehicles[t].VEHICLE_STATUS === 'INSIDE') { vehIn += 1; }
    }
    for (var p = 0; p < passes.length; p++) {
      if (passes[p].PASS_TYPE === 'RGP' && passes[p].PASS_STATUS === 'OVERDUE') { overdueRgp += 1; }
    }
    for (var x = 0; x < exceptions.length; x++) {
      if (exceptions[x].RESOLUTION_STATUS === 'OPEN' || exceptions[x].RESOLUTION_STATUS === 'UNDER_REVIEW') { openEx += 1; }
    }

    return {
      employeesInside: empIn,
      contractorsInside: ctrIn,
      visitorsInside: visIn,
      openExitsCount: empIn + ctrIn + visIn,
      vehiclesInside: vehIn,
      overdueRgpCount: overdueRgp,
      openExceptionsCount: openEx
    };
  }

  function getDashboardAndMuster(mcWb, gateWb, ctx) {
    var sec = authorizeGe(mcWb, ctx, 'GATE_DAILY_SUMMARY', 'VIEW');
    var people = _DbGe.readSheetAsObjects(geSheet(gateWb, 'PERSON_ENTRY')).rows;
    var visitors = _DbGe.readSheetAsObjects(geSheet(gateWb, 'VISITOR_REGISTER')).rows;
    var vehicles = _DbGe.readSheetAsObjects(geSheet(gateWb, 'VEHICLE_REGISTER')).rows;

    return {
      portalCode: '01_GATE_ENTRY',
      user: sec.auth.user,
      refreshedAt: new Date().toISOString(),
      metrics: computeLiveMetrics(gateWb),
      insidePeople: people.filter(function (r) { return r.ENTRY_STATUS === 'INSIDE'; }).slice(-20).reverse(),
      insideVisitors: visitors.filter(function (r) { return r.VISITOR_STATUS === 'INSIDE'; }).slice(-20).reverse(),
      insideVehicles: vehicles.filter(function (r) { return r.VEHICLE_STATUS === 'INSIDE'; }).slice(-20).reverse()
    };
  }

  function generateDailySummary(mcWb, gateWb, ctx, summaryDateYmd) {
    var sec = authorizeGe(mcWb, ctx, 'GATE_DAILY_SUMMARY', 'SUBMIT');
    var targetDate = (summaryDateYmd || new Date().toISOString()).slice(0, 10);
    var sumSheet = geSheet(gateWb, 'GATE_DAILY_SUMMARY');
    var existing = _DbGe.readSheetAsObjects(sumSheet).rows;
    var m = computeLiveMetrics(gateWb);
    var nowIso = new Date().toISOString();

    var match = null;
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].SUMMARY_DATE).slice(0, 10) === targetDate) { match = existing[i]; break; }
    }

    if (match) {
      return _DbGe.updateRowVerified(sumSheet, 'SUMMARY_ID', match.SUMMARY_ID, {
        EMPLOYEES_IN: m.employeesInside,
        CONTRACTORS_IN: m.contractorsInside,
        VISITORS_IN: m.visitorsInside,
        OPEN_EXITS_COUNT: m.openExitsCount,
        VEHICLES_IN: m.vehiclesInside,
        OVERDUE_RGP_COUNT: m.overdueRgpCount,
        OPEN_EXCEPTIONS_COUNT: m.openExceptionsCount,
        GENERATED_AT: nowIso,
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      }).record;
    }

    var gdsId = _IdGe.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'GDS', sumSheet, 'SUMMARY_ID');
    var rec = withSysCols({
      SUMMARY_ID: gdsId,
      SUMMARY_DATE: targetDate,
      EMPLOYEES_IN: m.employeesInside,
      CONTRACTORS_IN: m.contractorsInside,
      VISITORS_IN: m.visitorsInside,
      OPEN_EXITS_COUNT: m.openExitsCount,
      VEHICLES_IN: m.vehiclesInside,
      OVERDUE_RGP_COUNT: m.overdueRgpCount,
      OPEN_EXCEPTIONS_COUNT: m.openExceptionsCount,
      GENERATED_AT: nowIso
    }, sec.auth.user.userId, nowIso);
    _DbGe.appendRowVerified(sumSheet, rec, 'SUMMARY_ID');
    auditGe(sec, 'GATE_DAILY_SUMMARY', gdsId, 'CREATE', '', targetDate);
    return rec;
  }

  function createBackupManifest(mcWb, gateWb, ctx, snapshotFileId) {
    authorizeGe(mcWb, ctx, 'GATE_DAILY_SUMMARY', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_GeSch.GATE_ENTRY_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = gateWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpGe.buildBackupManifest('01_GATE_ENTRY', snapshotFileId, counts);
  }

  function syncContractorsFromSources(mcWb, gateWb, ctx, hrWb, safetyWb, asOfDateYmd) {
    var sec = authorizeGe(mcWb, ctx, 'CONTRACTOR_ELIGIBILITY_CACHE', 'EDIT');
    return _IntGe.syncContractorGateCache({
      mcWb: mcWb, hrWb: hrWb, safetyWb: safetyWb, gateWb: gateWb,
      actorUserId: sec.auth.user.userId, asOfDateYmd: asOfDateYmd
    });
  }

  function assertAutomationAdmin(mcWb, ctx, actionName) {
    var sec = authorizeGe(mcWb, ctx, 'GATE_EXCEPTION_LOG', 'ADMINISTER');
    auditGe(sec, 'AUTOMATION_TRIGGER', actionName || 'DAILY_RGP_CHECK', 'ADMINISTER', '', actionName || 'TRIGGER_OP');
    return sec.auth.user;
  }

  return {
    PORTAL_ID: PORTAL_ID,
    syncContractorEligibility: syncContractorEligibility,
    syncContractorsFromSources: syncContractorsFromSources,
    assertAutomationAdmin: assertAutomationAdmin,
    recordPersonEntry: recordPersonEntry,
    recordPersonExit: recordPersonExit,
    recordVisitorEntry: recordVisitorEntry,
    recordVisitorExit: recordVisitorExit,
    recordVehicleEntry: recordVehicleEntry,
    recordVehicleExit: recordVehicleExit,
    issueApprovedGatePass: issueApprovedGatePass,
    flagOverdueGatePasses: flagOverdueGatePasses,
    recordMaterialInward: recordMaterialInward,
    recordMaterialOutward: recordMaterialOutward,
    recordToolEquipmentMovement: recordToolEquipmentMovement,
    verifyManualClearance: verifyManualClearance,
    raiseGateException: raiseGateException,
    resolveGateException: resolveGateException,
    getDashboardAndMuster: getDashboardAndMuster,
    generateDailySummary: generateDailySummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GateEntryService: GateEntryService };
}
