/**
 * BackupService & ReportService — Shared Core Foundation (Phase 3)
 * Provides backup manifest generation, post-restore ID sequence collision prevention (TRSK-009),
 * and MIS refresh/stale freshness indicators without fabricating live figures.
 */

var _ErrorSvcBkp = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;

var BackupService = (function () {
  /**
   * Extracts the numeric sequence suffix from a BHLS ID string (e.g. BHLS-GEP-26-00042 -> 42).
   * @param {string} recordId
   * @return {number}
   */
  function extractSequenceNumber(recordId) {
    var m = String(recordId || '').trim().match(/-(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  }

  /**
   * Reconciles ID_CONFIG.NEXT_SEQUENCE after a sandbox/DR backup restoration so restored
   * counters never collide with IDs issued between snapshot time and incident (TRSK-009).
   * @param {Array<Object>} idConfigRows
   * @param {Object} maxObservedSeqByCategory e.g. { GEP: 125, EMP: 40 }
   * @return {Array<Object>} Updated sequence recommendations
   */
  function reconcilePostRestoreSequences(idConfigRows, maxObservedSeqByCategory) {
    var adjustments = [];
    for (var i = 0; i < (idConfigRows || []).length; i++) {
      var cfg = idConfigRows[i];
      if (!cfg || !cfg.ID_CATEGORY) { continue; }
      var cat = String(cfg.ID_CATEGORY).trim().toUpperCase();
      var currentNext = Number(cfg.NEXT_SEQUENCE) || 1;
      var observedMax = Number((maxObservedSeqByCategory || {})[cat]) || 0;
      var safeNext = Math.max(currentNext, observedMax + 1);
      adjustments.push({
        ID_CATEGORY: cat,
        previousNext: currentNext,
        observedMax: observedMax,
        safeNextSequence: safeNext,
        adjusted: safeNext !== currentNext
      });
    }
    return adjustments;
  }

  /**
   * Builds a structured backup manifest record (marked RESTORE_UNTESTED until verified).
   * @param {string} workbookCode
   * @param {string} snapshotFileId
   * @param {Object} rowCountsBySheet
   * @return {Object}
   */
  function buildBackupManifest(workbookCode, snapshotFileId, rowCountsBySheet) {
    if (!workbookCode || !snapshotFileId) {
      throw _ErrorSvcBkp.createAppError('ERR_VAL_REQUIRED', 'Workbook code and snapshot Drive File ID are required.');
    }
    return {
      BACKUP_ID: 'BHLS-BKP-' + _ErrorSvcBkp.createCorrelationId().slice(0, 8).toUpperCase(),
      WORKBOOK_CODE: workbookCode,
      SNAPSHOT_FILE_ID: snapshotFileId,
      ROW_COUNTS_JSON: JSON.stringify(rowCountsBySheet || {}),
      CREATED_AT: new Date().toISOString(),
      RESTORE_VERIFICATION_STATUS: 'RESTORE_UNTESTED'
    };
  }

  return {
    extractSequenceNumber: extractSequenceNumber,
    reconcilePostRestoreSequences: reconcilePostRestoreSequences,
    buildBackupManifest: buildBackupManifest
  };
})();

var ReportService = (function () {
  /**
   * Evaluates report freshness and stamps mandatory reporting period & last refresh time (Doc01 §5.8 & §9).
   * Never labels stale or partial extracts as LIVE_VERIFIED.
   * @param {string} reportPeriod
   * @param {string} lastRefreshIso
   * @param {number} maxAgeMinutes
   * @param {boolean=} hasPartialFailure
   * @param {Date=} nowDate
   * @return {{ REPORT_PERIOD: string, LAST_REFRESH_AT: string, DATA_FRESHNESS: string }}
   */
  function stampMisFreshness(reportPeriod, lastRefreshIso, maxAgeMinutes, hasPartialFailure, nowDate) {
    var now = nowDate || new Date();
    var ts = Date.parse(String(lastRefreshIso || ''));
    var freshness = 'LIVE_VERIFIED';
    if (!lastRefreshIso || isNaN(ts)) {
      freshness = 'STALE';
    } else if (hasPartialFailure === true) {
      freshness = 'PARTIAL';
    } else if (((now.getTime() - ts) / 60000) > Number(maxAgeMinutes || 60)) {
      freshness = 'STALE';
    }
    return {
      REPORT_PERIOD: reportPeriod,
      LAST_REFRESH_AT: lastRefreshIso || '',
      DATA_FRESHNESS: freshness
    };
  }

  return {
    stampMisFreshness: stampMisFreshness
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BackupService: BackupService, ReportService: ReportService };
}
