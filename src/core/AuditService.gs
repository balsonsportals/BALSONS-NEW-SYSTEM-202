/**
 * AuditService — Shared Core Foundation (Phase 3)
 * Appends immutable 13-field AUDIT_LOG and ACCESS_AUDIT_LOG records while masking
 * sensitive secrets, bank fields, salary values, and unnecessary PII.
 */

var _ErrorSvcAud = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _DbSvcAud = typeof DatabaseService !== 'undefined' ? DatabaseService : require('./DatabaseService.gs').DatabaseService;

var AuditService = (function () {
  var SENSITIVE_FIELD_PATTERNS = [
    'PASSWORD',
    'TOKEN',
    'SECRET',
    'API_KEY',
    'PRIVATE_KEY',
    'BANK_ACCOUNT',
    'SALARY',
    'EARNINGS',
    'DEDUCTIONS',
    'NET_PAY',
    'MOBILE',
    'AADHAAR'
  ];

  /**
   * Masks sensitive values so secrets or restricted salary/PII figures never leak into logs.
   * @param {string} fieldName
   * @param {*} rawValue
   * @return {string}
   */
  function sanitizeAuditValue(fieldName, rawValue) {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      return '';
    }
    var upper = String(fieldName || '').trim().toUpperCase();
    for (var i = 0; i < SENSITIVE_FIELD_PATTERNS.length; i++) {
      if (upper.indexOf(SENSITIVE_FIELD_PATTERNS[i]) !== -1) {
        return '[REDACTED]';
      }
    }
    var text = typeof rawValue === 'object' ? JSON.stringify(rawValue) : String(rawValue);
    if (text.length > 500) {
      return text.slice(0, 497) + '...';
    }
    return text;
  }

  /**
   * Appends a 13-field record to AUDIT_LOG inside Master Control or a test log array.
   * @param {Object} auditTarget Sheet object or { rows: Array } sink
   * @param {Object} entry
   * @return {Object}
   */
  function logEvent(auditTarget, entry) {
    var record = {
      AUDIT_ID: entry.auditId || ('BHLS-AUD-' + _ErrorSvcAud.createCorrelationId().slice(0, 8).toUpperCase()),
      EVENT_TIME: entry.eventTime || new Date().toISOString(),
      USER_ID: entry.userId || 'UNVERIFIED',
      PORTAL_ID: entry.portalId || 'PORTAL_00',
      ENTITY_NAME: entry.entityName || 'UNKNOWN',
      RECORD_ID: entry.recordId || 'N/A',
      ACTION: entry.action || 'UPDATE',
      FIELD_NAME: entry.fieldName || '',
      OLD_VALUE: sanitizeAuditValue(entry.fieldName, entry.oldValue),
      NEW_VALUE: sanitizeAuditValue(entry.fieldName, entry.newValue),
      REASON: entry.reason || '',
      CORRELATION_ID: entry.correlationId || _ErrorSvcAud.createCorrelationId(),
      RESULT: entry.result || 'SUCCESS'
    };

    if (auditTarget && Array.isArray(auditTarget.rows)) {
      auditTarget.rows.push(record);
      return record;
    }
    if (auditTarget && typeof auditTarget.getRange === 'function') {
      _DbSvcAud.appendRowVerified(auditTarget, record, 'AUDIT_ID');
    }
    return record;
  }

  /**
   * Appends an immutable event to ACCESS_AUDIT_LOG.
   * @param {Object} accessAuditTarget
   * @param {Object} entry
   * @return {Object}
   */
  function logAccessEvent(accessAuditTarget, entry) {
    var record = {
      ACCESS_AUDIT_ID: entry.accessAuditId || ('BHLS-AAU-' + _ErrorSvcAud.createCorrelationId().slice(0, 8).toUpperCase()),
      EVENT_TIME: entry.eventTime || new Date().toISOString(),
      ACTOR_USER_ID: entry.actorUserId || 'UNVERIFIED',
      TARGET_USER_ID: entry.targetUserId || '',
      GROUP_OR_ROLE_ID: entry.groupOrRoleId || '',
      EVENT_ACTION: entry.eventAction || 'LOGIN_DENY',
      OLD_STATE: sanitizeAuditValue('STATE', entry.oldState),
      NEW_STATE: sanitizeAuditValue('STATE', entry.newState),
      REASON: entry.reason || 'Access event',
      RESULT: entry.result || 'SUCCESS'
    };
    if (accessAuditTarget && Array.isArray(accessAuditTarget.rows)) {
      accessAuditTarget.rows.push(record);
      return record;
    }
    if (accessAuditTarget && typeof accessAuditTarget.getRange === 'function') {
      _DbSvcAud.appendRowVerified(accessAuditTarget, record, 'ACCESS_AUDIT_ID');
    }
    return record;
  }

  return {
    sanitizeAuditValue: sanitizeAuditValue,
    logEvent: logEvent,
    logAccessEvent: logAccessEvent
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AuditService: AuditService };
}
