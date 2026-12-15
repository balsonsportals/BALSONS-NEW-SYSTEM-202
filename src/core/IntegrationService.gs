/**
 * IntegrationService — Shared Core Foundation (Phase 3)
 * Implements the logical Central Sync Hub: event envelopes, idempotency deduplication,
 * retry/dead-letter transitions, and fail-closed verification for HR/Safety eligibility.
 */

var _ErrorSvcInt = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _DbSvcInt = typeof DatabaseService !== 'undefined' ? DatabaseService : require('./DatabaseService.gs').DatabaseService;
var _IdSvcInt = typeof IDService !== 'undefined' ? IDService : require('./IDService.gs').IDService;

var IntegrationService = (function () {
  var MAX_RETRIES = 3;

  /**
   * Builds a deterministic cross-portal integration event envelope.
   * @param {Object} params
   * @return {Object}
   */
  function buildSyncEvent(params) {
    var version = params.version || '1';
    var idempKey = params.idempotencyKey || (params.sourcePortal + ':' + params.entityType + ':' + params.sourceRecordId + ':' + version);
    return {
      SYNC_EVENT_ID: params.syncEventId || ('BHLS-EVT-' + _ErrorSvcInt.createCorrelationId().slice(0, 8).toUpperCase()),
      INTERFACE_ID: params.interfaceId,
      IDEMPOTENCY_KEY: idempKey,
      CORRELATION_ID: params.correlationId || _ErrorSvcInt.createCorrelationId(),
      SOURCE_PORTAL: params.sourcePortal,
      TARGET_PORTAL: params.targetPortal,
      SOURCE_RECORD_ID: params.sourceRecordId,
      EVENT_TYPE: params.eventType,
      PAYLOAD: params.payload || {},
      SYNC_STATUS: 'PENDING',
      RETRY_COUNT: 0,
      LAST_ATTEMPT_AT: new Date().toISOString(),
      ERROR_DETAIL: ''
    };
  }

  /**
   * Consumes a sync event idempotently without duplicating records on retries.
   * @param {Object} syncEvent
   * @param {Array<Object>} syncRegisterRows
   * @param {Function} applyTargetFn
   * @return {Object}
   */
  function consumeSyncEvent(syncEvent, syncRegisterRows, applyTargetFn) {
    var rows = Array.isArray(syncRegisterRows) ? syncRegisterRows : [];
    for (var i = 0; i < rows.length; i++) {
      var existing = rows[i];
      if (existing && existing.IDEMPOTENCY_KEY === syncEvent.IDEMPOTENCY_KEY &&
          (existing.SYNC_STATUS === 'ACKNOWLEDGED' || existing.SYNC_STATUS === 'RECONCILED')) {
        return { duplicateSkipped: true, status: existing.SYNC_STATUS, event: existing };
      }
    }

    try {
      var applied = typeof applyTargetFn === 'function' ? applyTargetFn(syncEvent) : null;
      syncEvent.SYNC_STATUS = 'ACKNOWLEDGED';
      syncEvent.LAST_ATTEMPT_AT = new Date().toISOString();
      syncEvent.ERROR_DETAIL = '';
      return { duplicateSkipped: false, status: 'ACKNOWLEDGED', applied: applied, event: syncEvent };
    } catch (err) {
      var nextRetry = (Number(syncEvent.RETRY_COUNT) || 0) + 1;
      syncEvent.RETRY_COUNT = nextRetry;
      syncEvent.SYNC_STATUS = nextRetry >= MAX_RETRIES ? 'DEAD_LETTER' : 'FAILED_RETRYABLE';
      syncEvent.LAST_ATTEMPT_AT = new Date().toISOString();
      syncEvent.ERROR_DETAIL = (err && err.code) ? err.code : 'ERR_SYNC_APPLY_FAILED';
      return { duplicateSkipped: false, status: syncEvent.SYNC_STATUS, event: syncEvent };
    }
  }

  /**
   * Enforces Doc04 §10.4 fail-closed verification for safety clearances and worker eligibility.
   * Never defaults stale, missing, or expired sources to approved/eligible.
   * @param {Object} record { ELIGIBILITY_STATUS, CONTRACT_VALID_TO, SAFETY_CLEARANCE_VALID_TO, SOURCE_SYNCED_AT }
   * @param {number} maxStaleMinutes
   * @param {Date=} nowDate
   * @return {{ eligible: true }}
   */
  function verifyFailClosedEligibility(record, maxStaleMinutes, nowDate) {
    var now = nowDate || new Date();
    if (!record || !record.SOURCE_SYNCED_AT) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED');
    }
    var syncedMs = Date.parse(String(record.SOURCE_SYNCED_AT));
    if (isNaN(syncedMs)) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED');
    }
    var ageMin = (now.getTime() - syncedMs) / 60000;
    if (ageMin > Number(maxStaleMinutes || 60)) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Clearance blocked: source verification cache is stale.');
    }
    if (String(record.ELIGIBILITY_STATUS || '').trim().toUpperCase() !== 'ELIGIBLE') {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Clearance blocked: eligibility status is ' + (record.ELIGIBILITY_STATUS || 'UNVERIFIED') + '.');
    }
    var todayYmd = _ErrorSvcInt.normalizeYmd(now);
    if (record.CONTRACT_VALID_TO && _ErrorSvcInt.normalizeYmd(record.CONTRACT_VALID_TO) < todayYmd) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Clearance blocked: contractor validity expired.');
    }
    if (record.SAFETY_CLEARANCE_VALID_TO && _ErrorSvcInt.normalizeYmd(record.SAFETY_CLEARANCE_VALID_TO) < todayYmd) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Clearance blocked: safety clearance expired.');
    }
    return { eligible: true };
  }

  /**
   * Retries a FAILED_RETRYABLE sync event with bounded retry/dead-letter transitions.
   */
  function retryFailedSyncEvent(syncEvent, applyTargetFn) {
    if (!syncEvent || (syncEvent.SYNC_STATUS !== 'FAILED_RETRYABLE' && syncEvent.SYNC_STATUS !== 'PENDING')) {
      throw _ErrorSvcInt.createAppError('ERR_VAL_STATE', 'Only PENDING or FAILED_RETRYABLE sync events can be retried.');
    }
    return consumeSyncEvent(syncEvent, [], applyTargetFn);
  }

  /**
   * Updates LAST_SUCCESS_AT & SYNC_HEALTH on 00_MASTER_CONTROL.INTEGRATION_REGISTER when registered.
   */
  function stampIntegrationHealth(mcWb, interfaceId, health, timestampIso) {
    if (!mcWb || typeof mcWb.getSheetByName !== 'function') { return null; }
    var sheet = mcWb.getSheetByName('INTEGRATION_REGISTER');
    if (!sheet) { return null; }
    var rows = _DbSvcInt.readSheetAsObjects(sheet).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].INTERFACE_ID) === String(interfaceId)) {
        var nowIso = timestampIso || new Date().toISOString();
        var patch = { SYNC_HEALTH: health, UPDATED_AT: nowIso, UPDATED_BY: 'INTEGRATION_HUB' };
        if (health === 'HEALTHY') { patch.LAST_SUCCESS_AT = nowIso; }
        return _DbSvcInt.updateRowVerified(sheet, 'INTERFACE_ID', interfaceId, patch).record;
      }
    }
    return null;
  }

  function safeReadSheet_(wb, sheetName) {
    if (!wb || typeof wb.getSheetByName !== 'function') { return null; }
    var sh = wb.getSheetByName(sheetName);
    return sh ? _DbSvcInt.readSheetAsObjects(sh).rows : null;
  }

  /**
   * Orchestrates fail-closed INT-002 (02_HR.CONTRACTOR_MASTER) + INT-006 (07_SAFETY.TRAINING_REGISTER)
   * contractor eligibility synchronization into 01_GATE_ENTRY.CONTRACTOR_ELIGIBILITY_CACHE.
   */
  function syncContractorGateCache(params) {
    var p = params || {};
    var mcWb = p.mcWb;
    var hrWb = p.hrWb;
    var safetyWb = p.safetyWb;
    var gateWb = p.gateWb;
    var nowIso = p.nowIso || new Date().toISOString();
    var todayYmd = (p.asOfDateYmd || nowIso).slice(0, 10);

    var hrContractors = safeReadSheet_(hrWb, 'CONTRACTOR_MASTER');
    var hrWorkers = safeReadSheet_(hrWb, 'CONTRACTOR_WORKERS') || [];
    var safetyTrainings = safeReadSheet_(safetyWb, 'TRAINING_REGISTER');
    if (!gateWb || !hrContractors || !safetyTrainings) {
      stampIntegrationHealth(mcWb, 'INT-002', hrContractors ? 'HEALTHY' : 'FAILED', nowIso);
      stampIntegrationHealth(mcWb, 'INT-006', safetyTrainings ? 'HEALTHY' : 'FAILED', nowIso);
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'HR, Safety, and Gate workbooks are all required for fail-closed contractor cache sync.');
    }

    var cacheSheet = gateWb.getSheetByName('CONTRACTOR_ELIGIBILITY_CACHE');
    var idCfgSheet = mcWb.getSheetByName('ID_CONFIG');
    if (!cacheSheet || !idCfgSheet) {
      throw _ErrorSvcInt.createAppError('ERR_SYS_CONFIG', 'Missing CONTRACTOR_ELIGIBILITY_CACHE or ID_CONFIG sheet.');
    }

    // Map CONTRACTOR_WORKER_ID -> CONTRACTOR_ID from authoritative HR CONTRACTOR_WORKERS table
    var workerContractorMap = {};
    for (var w = 0; w < hrWorkers.length; w++) {
      var hw = hrWorkers[w];
      if (String(hw.WORKER_STATUS || '').toUpperCase() === 'ACTIVE' &&
          (!hw.ELIGIBLE_TO || _ErrorSvcInt.normalizeYmd(hw.ELIGIBLE_TO) >= todayYmd)) {
        workerContractorMap[String(hw.CONTRACTOR_WORKER_ID).trim()] = String(hw.CONTRACTOR_ID).trim();
      }
    }

    // Build contractor-level valid safety clearance lookup (supports direct CONTRACTOR or rolled-up CONTRACTOR_WORKER)
    var safetyByContractor = {};
    for (var s = 0; s < safetyTrainings.length; s++) {
      var tr = safetyTrainings[s];
      var pt = String(tr.PERSON_TYPE || '').toUpperCase();
      var cidKey = '';
      if (pt === 'CONTRACTOR') {
        cidKey = String(tr.PERSON_ID || '').trim();
      } else if (pt === 'CONTRACTOR_WORKER') {
        cidKey = workerContractorMap[String(tr.PERSON_ID || '').trim()] || '';
      } else {
        continue;
      }
      if (!cidKey) { continue; }
      var exp = tr.EXPIRY_DATE ? _ErrorSvcInt.normalizeYmd(tr.EXPIRY_DATE) : '';
      var ok = String(tr.CLEARANCE_RESULT || '').toUpperCase() === 'ELIGIBLE' && (!exp || exp >= todayYmd);
      if (!safetyByContractor[cidKey] || ok) {
        safetyByContractor[cidKey] = { eligible: ok, validTo: exp };
      }
    }

    return _DbSvcInt.withLock(function () {
      var existing = _DbSvcInt.readSheetAsObjects(cacheSheet).rows;
      var synced = [];
      for (var i = 0; i < hrContractors.length; i++) {
        var ctr = hrContractors[i];
        var hrActive = String(ctr.COMPLIANCE_STATUS || '').toUpperCase() === 'ELIGIBLE' &&
          (!ctr.VALID_TO || _ErrorSvcInt.normalizeYmd(ctr.VALID_TO) >= todayYmd);
        var safInfo = safetyByContractor[ctr.CONTRACTOR_ID] || { eligible: false, validTo: '' };
        var combinedStatus = (hrActive && safInfo.eligible) ? 'ELIGIBLE' : 'SUSPENDED';
        var rec = null;
        for (var ex = 0; ex < existing.length; ex++) {
          if (String(existing[ex].CONTRACTOR_ID) === String(ctr.CONTRACTOR_ID)) {
            rec = _DbSvcInt.updateRowVerified(cacheSheet, 'CACHE_ID', existing[ex].CACHE_ID, {
              CONTRACTOR_NAME: ctr.CONTRACTOR_NAME,
              CONTRACT_VALID_TO: ctr.VALID_TO,
              SAFETY_CLEARANCE_VALID_TO: safInfo.validTo,
              ELIGIBILITY_STATUS: combinedStatus,
              SOURCE_SYNCED_AT: nowIso,
              UPDATED_AT: nowIso,
              UPDATED_BY: p.actorUserId || 'INT_SYNC_HUB'
            }).record;
            break;
          }
        }
        if (!rec) {
          var cecId = _IdSvcInt.generateNextId(idCfgSheet, 'CEC', cacheSheet, 'CACHE_ID');
          rec = {
            CACHE_ID: cecId,
            CONTRACTOR_ID: ctr.CONTRACTOR_ID,
            CONTRACTOR_NAME: ctr.CONTRACTOR_NAME,
            CONTRACT_VALID_TO: ctr.VALID_TO,
            SAFETY_CLEARANCE_VALID_TO: safInfo.validTo,
            ELIGIBILITY_STATUS: combinedStatus,
            SOURCE_SYNCED_AT: nowIso,
            RECORD_STATUS: 'ACTIVE',
            CREATED_AT: nowIso,
            CREATED_BY: p.actorUserId || 'INT_SYNC_HUB',
            UPDATED_AT: nowIso,
            UPDATED_BY: p.actorUserId || 'INT_SYNC_HUB',
            SOURCE_PORTAL: 'PORTAL_01',
            SCHEMA_VERSION: '1.0.0'
          };
          _DbSvcInt.appendRowVerified(cacheSheet, rec, 'CACHE_ID');
        }
        synced.push(rec);
      }

      stampIntegrationHealth(mcWb, 'INT-002', 'HEALTHY', nowIso);
      stampIntegrationHealth(mcWb, 'INT-006', 'HEALTHY', nowIso);
      return { syncedCount: synced.length, asOfDate: todayYmd, records: synced };
    });
  }

  /**
   * Executes automated cross-portal consistency & data-integrity reconciliation across workbooks.
   * Detects broken FK links, unverified Store/Purchase GRNs, Active WOs with non-active Safety Permits,
   * overdue unresolved Gate Passes, separated Payroll records, and superseded Document Hub links.
   */
  function reconcileCrossPortalState(params) {
    var p = params || {};
    var nowIso = new Date().toISOString();
    var discrepancies = [];
    var checksRun = [];

    function flagIssue(interfaceId, portalId, issueType, recordId, severity, detail) {
      discrepancies.push({
        INTERFACE_ID: interfaceId,
        PORTAL_ID: portalId,
        ISSUE_TYPE: issueType,
        AFFECTED_RECORD_ID: recordId,
        SEVERITY: severity,
        DESCRIPTION: detail
      });
    }

    var hrEmps = safeReadSheet_(p.hrWb, 'EMPLOYEE_MASTER');
    var hrDocs = safeReadSheet_(p.hrWb, 'EMPLOYEE_DOCUMENTS');
    var payReg = safeReadSheet_(p.payWb, 'PAYROLL_REGISTER');
    var payPeriods = safeReadSheet_(p.payWb, 'PAY_PERIODS');
    var stRcpts = safeReadSheet_(p.storeWb, 'STOCK_RECEIPTS');
    var purPos = safeReadSheet_(p.purWb, 'PURCHASE_ORDERS');
    var geInw = safeReadSheet_(p.gateWb, 'MATERIAL_INWARD');
    var geGps = safeReadSheet_(p.gateWb, 'GATE_PASS_REGISTER');
    var geExc = safeReadSheet_(p.gateWb, 'GATE_EXCEPTION_LOG');
    var opsWos = safeReadSheet_(p.opsWb, 'WORK_ORDER_REGISTER');
    var safPtw = safeReadSheet_(p.safetyWb, 'PERMIT_REGISTER');
    var docReg = safeReadSheet_(p.docWb, 'DOCUMENT_REGISTER');

    // 1. INT-008 & INT-009: Store Receipts <-> Approved Purchase Orders & Gate Material Inward
    if (stRcpts && purPos) {
      checksRun.push('INT-008:STORE_RECEIPT_VS_PO');
      var poMap = {};
      for (var i = 0; i < purPos.length; i++) { poMap[purPos[i].PO_ID] = purPos[i]; }
      var geInSet = {};
      if (geInw) {
        checksRun.push('INT-009:STORE_RECEIPT_VS_GATE_INWARD');
        for (var g = 0; g < geInw.length; g++) { geInSet[geInw[g].INWARD_ID] = true; }
      }
      for (var r = 0; r < stRcpts.length; r++) {
        var rcpt = stRcpts[r];
        if (rcpt.PO_ID) {
          var linkedPo = poMap[rcpt.PO_ID];
          if (!linkedPo || linkedPo.PO_STATUS === 'CANCELLED' || linkedPo.PO_STATUS === 'DRAFT' || linkedPo.PO_STATUS === 'PENDING_APPROVAL') {
            flagIssue('INT-008', 'PORTAL_04', 'UNAPPROVED_PO_RECEIPT', rcpt.RECEIPT_ID, 'HIGH', 'Store receipt ' + rcpt.RECEIPT_ID + ' references unapproved/missing PO ' + rcpt.PO_ID);
          }
        }
        if (geInw && rcpt.GATE_INWARD_ID && !geInSet[rcpt.GATE_INWARD_ID]) {
          flagIssue('INT-009', 'PORTAL_04', 'MISSING_GATE_INWARD', rcpt.RECEIPT_ID, 'HIGH', 'Store receipt ' + rcpt.RECEIPT_ID + ' references missing Gate Inward ' + rcpt.GATE_INWARD_ID);
        }
      }
    }

    // 2. INT-009: Overdue RGP passes lacking OPEN/RESOLVED Gate Exception record
    if (geGps && geExc) {
      checksRun.push('INT-009:OVERDUE_RGP_EXCEPTION');
      var excRefSet = {};
      for (var ex = 0; ex < geExc.length; ex++) { excRefSet[geExc[ex].RELATED_RECORD_ID] = true; }
      for (var gp = 0; gp < geGps.length; gp++) {
        if (geGps[gp].PASS_STATUS === 'OVERDUE' && !excRefSet[geGps[gp].GATE_PASS_ID]) {
          flagIssue('INT-009', 'PORTAL_01', 'UNLOGGED_OVERDUE_RGP', geGps[gp].GATE_PASS_ID, 'MEDIUM', 'Overdue RGP pass lacks GATE_EXCEPTION_LOG escalation');
        }
      }
    }

    // 3. INT-011: Active Permit-Required Work Orders vs Active Safety Permits
    if (opsWos && safPtw) {
      checksRun.push('INT-011:ACTIVE_WO_VS_SAFETY_PERMIT');
      var ptwMap = {};
      for (var pt = 0; pt < safPtw.length; pt++) { ptwMap[safPtw[pt].PERMIT_ID] = safPtw[pt]; }
      for (var w = 0; w < opsWos.length; w++) {
        var wo = opsWos[w];
        var req = wo.PERMIT_REQUIRED === true || String(wo.PERMIT_REQUIRED).toUpperCase() === 'TRUE';
        if (wo.WORK_STATUS === 'ACTIVE' && req) {
          var perm = ptwMap[wo.SAFETY_PERMIT_ID];
          if (!perm || perm.PERMIT_STATUS !== 'APPROVED_ACTIVE') {
            flagIssue('INT-011', 'PORTAL_06', 'PERMIT_SUSPENDED_ON_ACTIVE_WO', wo.WORK_ORDER_ID, 'CRITICAL', 'Active Work Order ' + wo.WORK_ORDER_ID + ' linked permit is ' + (perm ? perm.PERMIT_STATUS : 'MISSING'));
          }
        }
      }
    }

    // 4. INT-013: HR Employee Document Links vs Document Hub Health
    if (hrDocs && docReg) {
      checksRun.push('INT-013:HR_DOC_VS_DOCHUB');
      var docMap = {};
      for (var d = 0; d < docReg.length; d++) { docMap[docReg[d].DOCUMENT_ID] = docReg[d]; }
      for (var hd = 0; hd < hrDocs.length; hd++) {
        if (hrDocs[hd].DOC_HUB_REF_ID) {
          var hubDoc = docMap[hrDocs[hd].DOC_HUB_REF_ID];
          if (!hubDoc || hubDoc.LINK_HEALTH_STATUS === 'BROKEN_REF' || hubDoc.DOCUMENT_STATUS === 'SUPERSEDED') {
            flagIssue('INT-013', 'PORTAL_02', 'STALE_OR_BROKEN_DOCHUB_REF', hrDocs[hd].EMP_DOC_ID, 'MEDIUM', 'HR doc ' + hrDocs[hd].EMP_DOC_ID + ' points to ' + (hubDoc ? (hubDoc.DOCUMENT_STATUS + '/' + hubDoc.LINK_HEALTH_STATUS) : 'MISSING'));
          }
        }
      }
    }

    // 5. INT-003: Non-closed Payroll rows for pre-period Terminated employees
    if (payReg && hrEmps) {
      checksRun.push('INT-003:PAYROLL_VS_HR_ACTIVE');
      var empMap = {};
      var ppStartMap = {};
      for (var e = 0; e < hrEmps.length; e++) { empMap[hrEmps[e].EMPLOYEE_ID] = hrEmps[e]; }
      for (var pp = 0; pp < (payPeriods || []).length; pp++) { ppStartMap[payPeriods[pp].PAY_PERIOD_ID] = _ErrorSvcInt.normalizeYmd(payPeriods[pp].START_DATE, ''); }
      for (var pr = 0; pr < payReg.length; pr++) {
        var emp = empMap[payReg[pr].EMPLOYEE_ID];
        var pStart = ppStartMap[payReg[pr].PAY_PERIOD_ID] || '';
        if (payReg[pr].APPROVAL_STATUS !== 'APPROVED' && (!emp || (emp.EMPLOYMENT_STATUS === 'TERMINATED' && emp.SEPARATION_DATE && pStart && _ErrorSvcInt.normalizeYmd(emp.SEPARATION_DATE) < pStart))) {
          flagIssue('INT-003', 'PORTAL_03', 'TERMINATED_EMP_IN_PAYROLL', payReg[pr].PAYROLL_ID, 'CRITICAL', 'Payroll record references missing or pre-period terminated employee');
        }
      }
    }

    if (p.mcWb) {
      stampIntegrationHealth(p.mcWb, 'INT-012', discrepancies.length > 0 ? 'STALE' : 'HEALTHY', nowIso);
    }

    return {
      reconciledAt: nowIso,
      checksRun: checksRun,
      totalMismatches: discrepancies.length,
      discrepancies: discrepancies
    };
  }

  return {
    MAX_RETRIES: MAX_RETRIES,
    buildSyncEvent: buildSyncEvent,
    consumeSyncEvent: consumeSyncEvent,
    retryFailedSyncEvent: retryFailedSyncEvent,
    verifyFailClosedEligibility: verifyFailClosedEligibility,
    stampIntegrationHealth: stampIntegrationHealth,
    syncContractorGateCache: syncContractorGateCache,
    reconcileCrossPortalState: reconcileCrossPortalState
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { IntegrationService: IntegrationService };
}
