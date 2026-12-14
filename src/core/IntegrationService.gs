/**
 * IntegrationService — Shared Core Foundation (Phase 3)
 * Implements the logical Central Sync Hub: event envelopes, idempotency deduplication,
 * retry/dead-letter transitions, and fail-closed verification for HR/Safety eligibility.
 */

var _ErrorSvcInt = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;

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
    var todayYmd = now.toISOString().slice(0, 10);
    if (record.CONTRACT_VALID_TO && String(record.CONTRACT_VALID_TO).slice(0, 10) < todayYmd) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Clearance blocked: contractor validity expired.');
    }
    if (record.SAFETY_CLEARANCE_VALID_TO && String(record.SAFETY_CLEARANCE_VALID_TO).slice(0, 10) < todayYmd) {
      throw _ErrorSvcInt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Clearance blocked: safety clearance expired.');
    }
    return { eligible: true };
  }

  return {
    MAX_RETRIES: MAX_RETRIES,
    buildSyncEvent: buildSyncEvent,
    consumeSyncEvent: consumeSyncEvent,
    verifyFailClosedEligibility: verifyFailClosedEligibility
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { IntegrationService: IntegrationService };
}
