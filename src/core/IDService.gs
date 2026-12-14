/**
 * IDService — Shared Core Foundation (Phase 3)
 * Generates permanent immutable IDs under LockService using BHLS prefix.
 * Strictly forbids legacy JTRWF prefixes, row-number IDs, and blank/placeholder IDs.
 */

var _ErrorSvcId = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _DbSvcId = typeof DatabaseService !== 'undefined' ? DatabaseService : require('./DatabaseService.gs').DatabaseService;

var IDService = (function () {
  /**
   * Pads a positive integer to exact length with leading zeros.
   * @param {number} num
   * @param {number} length
   * @return {string}
   */
  function padSequence(num, length) {
    var str = String(num);
    while (str.length < length) {
      str = '0' + str;
    }
    return str;
  }

  /**
   * Formats a record identifier strictly enforcing BHLS prefix and blocking JTRWF.
   * @param {Object} cfgRow
   * @param {number} seq
   * @param {Date=} nowDate
   * @return {string}
   */
  function formatIdFromConfig(cfgRow, seq, nowDate) {
    if (!cfgRow || !cfgRow.ID_PREFIX) {
      throw _ErrorSvcId.createAppError('ERR_SYS_CONFIG', 'Missing ID_PREFIX in ID_CONFIG.');
    }
    var prefix = String(cfgRow.ID_PREFIX).trim().toUpperCase();
    if (prefix.indexOf('JTRWF') !== -1) {
      throw _ErrorSvcId.createAppError('ERR_VAL_PREFIX_FORBIDDEN');
    }
    if (prefix.indexOf('BHLS') !== 0) {
      throw _ErrorSvcId.createAppError('ERR_VAL_PREFIX_FORBIDDEN', 'ID prefix must start with BHLS.');
    }
    if (cfgRow.ACTIVE !== true) {
      throw _ErrorSvcId.createAppError('ERR_SYS_CONFIG', 'ID category is inactive: ' + cfgRow.ID_CATEGORY);
    }
    var seqLen = Number(cfgRow.SEQUENCE_LENGTH) || 5;
    var yrFmt = String(cfgRow.YEAR_FORMAT || 'YY').trim().toUpperCase();
    var padded = padSequence(seq, seqLen);
    if (yrFmt === 'YY') {
      var d = nowDate || new Date();
      var yy = String(d.getFullYear()).slice(-2);
      return prefix + '-' + yy + '-' + padded;
    }
    return prefix + '-' + padded;
  }

  /**
   * Generates a unique ID inside LockService, verifying no collision against targetSheet,
   * and atomically updates ID_CONFIG.NEXT_SEQUENCE.
   * @param {Object} idConfigSheet
   * @param {string} categoryCode
   * @param {Object=} targetSheet
   * @param {string=} targetPkCol
   * @param {Date=} nowDate
   * @return {string}
   */
  function generateNextId(idConfigSheet, categoryCode, targetSheet, targetPkCol, nowDate) {
    return _DbSvcId.withLock(function () {
      var cfgData = _DbSvcId.readSheetAsObjects(idConfigSheet);
      var cfgRow = null;
      for (var i = 0; i < cfgData.rows.length; i++) {
        if (String(cfgData.rows[i].ID_CATEGORY).trim().toUpperCase() === String(categoryCode).trim().toUpperCase()) {
          cfgRow = cfgData.rows[i];
          break;
        }
      }
      if (!cfgRow) {
        throw _ErrorSvcId.createAppError('ERR_SYS_CONFIG', 'ID_CATEGORY not found in ID_CONFIG: ' + categoryCode);
      }
      var nextSeq = Number(cfgRow.NEXT_SEQUENCE);
      if (!nextSeq || nextSeq < 1) {
        throw _ErrorSvcId.createAppError('ERR_SYS_CONFIG', 'Invalid NEXT_SEQUENCE for ' + categoryCode);
      }

      var existingSet = {};
      if (targetSheet && targetPkCol) {
        var existing = _DbSvcId.readSheetAsObjects(targetSheet);
        for (var j = 0; j < existing.rows.length; j++) {
          var key = String(existing.rows[j][targetPkCol] || '').trim();
          if (key) { existingSet[key] = true; }
        }
      }

      var candidate = formatIdFromConfig(cfgRow, nextSeq, nowDate);
      var attempts = 0;
      while (existingSet[candidate]) {
        nextSeq += 1;
        attempts += 1;
        if (attempts > 1000) {
          throw _ErrorSvcId.createAppError('ERR_VAL_UNIQUE_ID', 'Unable to allocate unique ID after 1000 checks.');
        }
        candidate = formatIdFromConfig(cfgRow, nextSeq, nowDate);
      }

      _DbSvcId.updateRowVerified(idConfigSheet, 'ID_CATEGORY', cfgRow.ID_CATEGORY, {
        NEXT_SEQUENCE: nextSeq + 1,
        UPDATED_AT: (nowDate || new Date()).toISOString()
      });

      return candidate;
    });
  }

  return {
    padSequence: padSequence,
    formatIdFromConfig: formatIdFromConfig,
    generateNextId: generateNextId
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { IDService: IDService };
}
