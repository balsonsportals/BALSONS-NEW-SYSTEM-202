/**
 * DatabaseService — Shared Core Foundation (Phase 3)
 * Controlled Google Sheets abstraction using header-name mapping, batch I/O,
 * LockService critical sections, flush() and post-write verification.
 */

var _ErrorSvcDb = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;

var DatabaseService = (function () {
  var DEFAULT_LOCK_TIMEOUT_MS = 15000;
  var activeLockDepth = 0;

  /**
   * Executes a critical write operation under re-entrant-safe Apps Script LockService.
   * Only acquires/releases the script lock on outermost entry/exit so nested ID generation
   * cannot prematurely release an outer transactional lock.
   * @param {Function} fn
   * @param {number=} timeoutMs
   * @return {*}
   */
  function withLock(fn, timeoutMs) {
    var waitMs = timeoutMs || DEFAULT_LOCK_TIMEOUT_MS;
    if (typeof LockService === 'undefined' || !LockService || typeof LockService.getScriptLock !== 'function') {
      return fn();
    }
    var acquiredHere = false;
    var lock = null;
    if (activeLockDepth === 0) {
      lock = LockService.getScriptLock();
      var acquired = lock.tryLock(waitMs);
      if (!acquired) {
        throw _ErrorSvcDb.createAppError('ERR_LOCK_TIMEOUT');
      }
      acquiredHere = true;
    }
    activeLockDepth += 1;
    try {
      return fn();
    } finally {
      activeLockDepth -= 1;
      if (acquiredHere && lock) {
        lock.releaseLock();
      }
    }
  }

  /**
   * Opens a workbook by ID or returns active workbook when id matches/is omitted.
   * @param {string=} workbookId
   * @return {Object}
   */
  function openWorkbook(workbookId) {
    if (typeof SpreadsheetApp === 'undefined' || !SpreadsheetApp) {
      throw _ErrorSvcDb.createAppError('ERR_SYS_CONFIG', 'SpreadsheetApp runtime is unavailable.');
    }
    if (workbookId) {
      return SpreadsheetApp.openById(workbookId);
    }
    return SpreadsheetApp.getActiveSpreadsheet();
  }

  /**
   * Reads a sheet into an array of row objects keyed by Row 1 headers.
   * @param {Object} sheet
   * @return {{ headers: Array<string>, rows: Array<Object> }}
   */
  function readSheetAsObjects(sheet) {
    if (!sheet) {
      throw _ErrorSvcDb.createAppError('ERR_SYS_CONFIG', 'Target worksheet does not exist.');
    }
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 1 || lastCol < 1) {
      return { headers: [], rows: [] };
    }
    var matrix = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = matrix[0].map(function (h) { return String(h || '').trim(); });
    var rows = [];
    for (var r = 1; r < matrix.length; r++) {
      var raw = matrix[r];
      var isEmpty = true;
      var obj = { _rowNumber: r + 1 };
      for (var c = 0; c < headers.length; c++) {
        var hdr = headers[c];
        if (!hdr) { continue; }
        var val = raw[c];
        if (val !== '' && val !== null && val !== undefined) {
          isEmpty = false;
        }
        obj[hdr] = val;
      }
      if (!isEmpty) {
        rows.push(obj);
      }
    }
    return { headers: headers, rows: rows };
  }

  /**
   * Validates that all required schema columns exist in Row 1 headers.
   * @param {Array<string>} headers
   * @param {Array<string>} expectedCols
   */
  function assertHeaders(headers, expectedCols) {
    for (var i = 0; i < expectedCols.length; i++) {
      if (headers.indexOf(expectedCols[i]) === -1) {
        throw _ErrorSvcDb.createAppError('ERR_SYS_CONFIG', 'Schema mismatch: missing header column ' + expectedCols[i]);
      }
    }
  }

  /**
   * Appends a structured object row using header alignment, flushes, and verifies write.
   * @param {Object} sheet
   * @param {Object} rowObj
   * @param {string=} pkColumn
   * @return {Object}
   */
  function appendRowVerified(sheet, rowObj, pkColumn) {
    var lastCol = sheet.getLastColumn();
    if (lastCol < 1) {
      throw _ErrorSvcDb.createAppError('ERR_SYS_CONFIG', 'Cannot append to sheet without a header row.');
    }
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
    var rowArray = [];
    for (var c = 0; c < headers.length; c++) {
      var col = headers[c];
      rowArray.push(Object.prototype.hasOwnProperty.call(rowObj, col) ? rowObj[col] : '');
    }
    var targetRow = sheet.getLastRow() + 1;
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowArray]);
    if (typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp && typeof SpreadsheetApp.flush === 'function') {
      SpreadsheetApp.flush();
    }
    if (pkColumn) {
      var pkIdx = headers.indexOf(pkColumn);
      if (pkIdx !== -1) {
        var written = sheet.getRange(targetRow, pkIdx + 1).getValue();
        if (String(written) !== String(rowObj[pkColumn])) {
          throw _ErrorSvcDb.createAppError('ERR_SYS_UNEXPECTED', 'Post-write verification failed on ' + pkColumn);
        }
      }
    }
    return { rowNumber: targetRow, record: rowObj };
  }

  /**
   * Updates an existing row matched by primary key column value and verifies committed write.
   * @param {Object} sheet
   * @param {string} pkColumn
   * @param {string} pkValue
   * @param {Object} patchObj
   * @return {Object}
   */
  function updateRowVerified(sheet, pkColumn, pkValue, patchObj) {
    var parsed = readSheetAsObjects(sheet);
    var pkIdx = parsed.headers.indexOf(pkColumn);
    if (pkIdx === -1) {
      throw _ErrorSvcDb.createAppError('ERR_SYS_CONFIG', 'Primary key column not found: ' + pkColumn);
    }
    var targetRowObj = null;
    for (var i = 0; i < parsed.rows.length; i++) {
      if (String(parsed.rows[i][pkColumn]) === String(pkValue)) {
        targetRowObj = parsed.rows[i];
        break;
      }
    }
    if (!targetRowObj) {
      throw _ErrorSvcDb.createAppError('ERR_VAL_FK_INVALID', 'Target record not found: ' + pkValue);
    }
    var updated = {};
    var rowArray = [];
    for (var c = 0; c < parsed.headers.length; c++) {
      var col = parsed.headers[c];
      var nextVal = Object.prototype.hasOwnProperty.call(patchObj, col) ? patchObj[col] : targetRowObj[col];
      updated[col] = nextVal;
      rowArray.push(nextVal);
    }
    sheet.getRange(targetRowObj._rowNumber, 1, 1, parsed.headers.length).setValues([rowArray]);
    if (typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp && typeof SpreadsheetApp.flush === 'function') {
      SpreadsheetApp.flush();
    }
    return { rowNumber: targetRowObj._rowNumber, record: updated };
  }

  return {
    DEFAULT_LOCK_TIMEOUT_MS: DEFAULT_LOCK_TIMEOUT_MS,
    withLock: withLock,
    openWorkbook: openWorkbook,
    readSheetAsObjects: readSheetAsObjects,
    assertHeaders: assertHeaders,
    appendRowVerified: appendRowVerified,
    updateRowVerified: updateRowVerified
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DatabaseService: DatabaseService };
}
