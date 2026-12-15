/**
 * ErrorService & NotificationService — Shared Core Foundation (Phase 3)
 * Standardises response envelopes, correlation IDs, safe user error messages,
 * and approved notification formatting without leaking internal secrets.
 */

var ErrorService = (function () {
  var ERROR_CATALOG = {
    ERR_AUTH_IDENTITY_UNAVAILABLE: 'Access denied: active BALSONS account identity could not be verified.',
    ERR_AUTH_USER_NOT_REGISTERED: 'Access denied: your Google account is not registered in BALSONS Master Control.',
    ERR_AUTH_USER_INACTIVE: 'Access denied: your account is inactive or suspended. Contact BALSONS System Admin.',
    ERR_PERM_DENIED: 'Permission denied: your role or group does not authorise this action.',
    ERR_PERM_SEGREGATION_VIOLATION: 'Permission denied: Store and Purchase roles cannot be combined without approval.',
    ERR_PERM_PAYROLL_RESTRICTED: 'Permission denied: Payroll records are restricted to authorised Payroll personnel only.',
    ERR_PERM_SELF_APPROVAL: 'Permission denied: you cannot approve or reject your own submitted request.',
    ERR_PERM_BOOTSTRAP_LOCKED: 'Bootstrap denied: Master Control Super Admin has already been initialised.',
    ERR_VAL_REQUIRED: 'Validation failed: one or more mandatory fields are missing.',
    ERR_VAL_TYPE: 'Validation failed: invalid data format provided.',
    ERR_VAL_ENUM: 'Validation failed: selected value is not permitted.',
    ERR_VAL_UNIQUE_ID: 'Validation failed: record identifier or unique field already exists.',
    ERR_VAL_FK_INVALID: 'Validation failed: referenced master record does not exist or is inactive.',
    ERR_VAL_DATE_ORDER: 'Validation failed: end date/time cannot precede start date/time.',
    ERR_VAL_RANGE: 'Validation failed: numeric value violates allowed range or inventory rules.',
    ERR_VAL_STATE: 'Validation failed: requested status transition is not permitted.',
    ERR_VAL_PREFIX_FORBIDDEN: 'Validation failed: forbidden legacy ID prefix supplied; BHLS prefix is mandatory.',
    ERR_DUP_TXN: 'Duplicate submission detected: this transaction was already processed.',
    ERR_LOCK_TIMEOUT: 'System busy: another update is in progress. Please retry in a few seconds.',
    ERR_SYNC_SOURCE_UNVERIFIED: 'Operation blocked: required authoritative source verification is unavailable or stale.',
    ERR_FILE_INVALID: 'File rejected: invalid file type, disallowed extension, or size exceeds limit.',
    ERR_FILE_BROKEN_REF: 'Document reference broken: target Google Drive file was not found.',
    ERR_SYS_CONFIG: 'System configuration error. Contact BALSONS System Admin.',
    ERR_SYS_UNEXPECTED: 'An unexpected system error occurred. Please share the reference ID with support.'
  };

  /**
   * Generates a unique correlation ID for tracing requests across services and logs.
   * @return {string}
   */
  function createCorrelationId() {
    if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.getUuid === 'function') {
      return Utilities.getUuid();
    }
    return 'corr-' + Date.now() + '-' + Math.random().toString(16).slice(2, 10);
  }

  /**
   * Constructs a structured application error object safe for UI display.
   * @param {string} code
   * @param {string=} customUserMsg
   * @param {Object=} fieldErrors
   * @param {string=} correlationId
   * @return {Error}
   */
  function createAppError(code, customUserMsg, fieldErrors, correlationId) {
    var safeCode = ERROR_CATALOG[code] ? code : 'ERR_SYS_UNEXPECTED';
    var msg = customUserMsg || ERROR_CATALOG[safeCode];
    var err = new Error(msg);
    err.isBalsonsAppError = true;
    err.code = code || safeCode;
    err.userMessage = msg;
    err.fieldErrors = fieldErrors || {};
    err.correlationId = correlationId || createCorrelationId();
    return err;
  }

  /**
   * Builds a uniform success response envelope for HTML Service clients.
   * @param {*} data
   * @param {string=} correlationId
   * @return {Object}
   */
  function ok(data, correlationId) {
    return {
      ok: true,
      correlationId: correlationId || createCorrelationId(),
      code: 'OK',
      userMessage: 'Operation completed successfully.',
      data: data === undefined ? null : data,
      fieldErrors: {}
    };
  }

  /**
   * Converts any thrown error into a user-safe failure envelope without exposing secrets.
   * @param {Error|*} err
   * @param {string=} correlationId
   * @return {Object}
   */
  function fail(err, correlationId) {
    var corrId = (err && err.correlationId) || correlationId || createCorrelationId();
    if (err && err.isBalsonsAppError) {
      return {
        ok: false,
        correlationId: corrId,
        code: err.code,
        userMessage: err.userMessage,
        data: null,
        fieldErrors: err.fieldErrors || {}
      };
    }
    return {
      ok: false,
      correlationId: corrId,
      code: 'ERR_SYS_UNEXPECTED',
      userMessage: ERROR_CATALOG.ERR_SYS_UNEXPECTED + ' Reference: ' + corrId,
      data: null,
      fieldErrors: {}
    };
  }

  /**
   * Wraps a server controller execution, returning uniform envelopes and invoking optional logger.
   * @param {Function} fn
   * @param {Function=} onInternalError
   * @return {Object}
   */
  function executeSafely(fn, onInternalError) {
    var corrId = createCorrelationId();
    try {
      var result = fn(corrId);
      return ok(result, corrId);
    } catch (err) {
      if (typeof onInternalError === 'function') {
        try {
          onInternalError(err, corrId);
        } catch (_ignored) {
          // Secondary logging failures must never mask the primary user-safe error envelope.
        }
      }
      return fail(err, corrId);
    }
  }

  /**
   * Normalizes a Google Sheets Date serial object or ISO string to YYYY-MM-DD.
   * Prevents JS String(new Date()).slice(0, 10) returning "Tue Dec 15" on Sheets Date cells.
   * @param {*} val
   * @param {string=} fallback
   * @return {string}
   */
  function normalizeYmd(val, fallback) {
    if (val === null || val === undefined || val === '') {
      return fallback === undefined ? '' : fallback;
    }
    if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
      if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function' &&
          typeof Session !== 'undefined' && Session && typeof Session.getScriptTimeZone === 'function') {
        return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      var y = val.getFullYear();
      var m = String(val.getMonth() + 1);
      var d = String(val.getDate());
      return y + '-' + (m.length < 2 ? '0' + m : m) + '-' + (d.length < 2 ? '0' + d : d);
    }
    return String(val).slice(0, 10);
  }

  return {
    ERROR_CATALOG: ERROR_CATALOG,
    createCorrelationId: createCorrelationId,
    createAppError: createAppError,
    ok: ok,
    fail: fail,
    executeSafely: executeSafely,
    normalizeYmd: normalizeYmd
  };
})();

var NotificationService = (function () {
  /**
   * Builds a safe notification payload; does not send external emails unless explicitly enabled.
   * @param {string} recipientEmail
   * @param {string} subject
   * @param {string} messageBody
   * @param {boolean=} sendLive
   * @return {Object}
   */
  function buildAlert(recipientEmail, subject, messageBody, sendLive) {
    if (!recipientEmail || String(recipientEmail).indexOf('@') === -1) {
      throw ErrorService.createAppError('ERR_VAL_TYPE', 'Valid notification recipient email is required.');
    }
    var payload = {
      recipient: String(recipientEmail).trim().toLowerCase(),
      subject: '[BALSONS OS] ' + String(subject || '').trim(),
      body: String(messageBody || '').trim(),
      dispatched: false,
      mode: sendLive ? 'LIVE_MAILAPP' : 'QUEUED_PREVIEW'
    };
    if (sendLive === true && typeof MailApp !== 'undefined' && MailApp && typeof MailApp.sendEmail === 'function') {
      MailApp.sendEmail(payload.recipient, payload.subject, payload.body);
      payload.dispatched = true;
    }
    return payload;
  }

  return {
    buildAlert: buildAlert
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ErrorService: ErrorService, NotificationService: NotificationService };
}
