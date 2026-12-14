/**
 * ValidationService — Shared Core Foundation (Phase 3)
 * Enforces all 10 mandatory Doc06 §18 validation categories atomically before any commit.
 */

var _ErrorSvcVal = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;

var ValidationService = (function () {
  var ALLOWED_TRANSITIONS = {
    PERSON_ENTRY: {
      INSIDE: ['EXITED', 'EXCEPTION'],
      EXCEPTION: ['EXITED', 'CANCELLED'],
      EXITED: [],
      CANCELLED: []
    },
    PURCHASE_REQUESTS: {
      DRAFT: ['SUBMITTED'],
      SUBMITTED: ['APPROVED', 'REJECTED', 'RETURNED'],
      RETURNED: ['SUBMITTED'],
      APPROVED: ['PO_CREATED', 'CLOSED'],
      PO_CREATED: ['CLOSED'],
      REJECTED: [],
      CLOSED: []
    },
    PURCHASE_ORDERS: {
      DRAFT: ['PENDING_APPROVAL', 'CANCELLED'],
      PENDING_APPROVAL: ['APPROVED', 'CANCELLED'],
      APPROVED: ['ISSUED', 'CANCELLED'],
      ISSUED: ['PARTIAL_DELIVERED', 'DELIVERED', 'SUPERSEDED', 'CANCELLED'],
      PARTIAL_DELIVERED: ['DELIVERED', 'CANCELLED'],
      DELIVERED: [],
      SUPERSEDED: [],
      CANCELLED: []
    },
    PAY_PERIODS: {
      OPEN: ['PROCESSING'],
      PROCESSING: ['UNDER_REVIEW', 'OPEN'],
      UNDER_REVIEW: ['APPROVED', 'PROCESSING'],
      APPROVED: ['CLOSED'],
      CLOSED: []
    },
    PERMIT_REGISTER: {
      DRAFT: ['SUBMITTED'],
      SUBMITTED: ['APPROVED_ACTIVE', 'REJECTED'],
      APPROVED_ACTIVE: ['SUSPENDED', 'EXPIRED', 'CLOSED'],
      SUSPENDED: ['APPROVED_ACTIVE', 'CLOSED'],
      REJECTED: [],
      EXPIRED: [],
      CLOSED: []
    }
  };

  /**
   * Validates data type of a non-empty value against Doc06 §3.3 types.
   * @param {string} type
   * @param {*} val
   * @return {boolean}
   */
  function isValidType(type, val) {
    if (val === null || val === undefined || val === '') { return true; }
    switch (type) {
      case 'TEXT':
        return typeof val === 'string' || typeof val === 'number';
      case 'INTEGER':
        return /^-?\d+$/.test(String(val).trim());
      case 'NUMBER':
      case 'DECIMAL':
        return !isNaN(Number(val)) && isFinite(Number(val));
      case 'BOOLEAN':
        return val === true || val === false || val === 'TRUE' || val === 'FALSE';
      case 'DATE':
        return /^\d{4}-\d{2}-\d{2}$/.test(String(val).trim()) && !isNaN(Date.parse(String(val).trim()));
      case 'DATETIME':
        return !isNaN(Date.parse(String(val).trim()));
      case 'URL':
        return /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(String(val).trim());
      case 'JSON':
        if (typeof val === 'object') { return true; }
        try { JSON.parse(String(val)); return true; } catch (_e) { return false; }
      case 'ENUM':
        return typeof val === 'string' && String(val).trim() !== '';
      default:
        return false;
    }
  }

  /**
   * Validates schema rules, required fields, types, enums, ranges, date pairs, FKs, and idempotency.
   * @param {Object} schema { fields: [{ name, type, required, enumValues, min, max, fkSet }], datePairs: [[startCol, endCol]], idempotencyCol, existingRows }
   * @param {Object} payload
   */
  function validateRecord(schema, payload) {
    var fieldErrors = {};
    var fields = schema.fields || [];

    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      var v = payload[f.name];
      var empty = (v === null || v === undefined || String(v).trim() === '');

      if (f.required && empty) {
        fieldErrors[f.name] = 'Mandatory field is missing.';
        continue;
      }
      if (empty) { continue; }

      if (!isValidType(f.type, v)) {
        fieldErrors[f.name] = 'Expected valid ' + f.type + '.';
        continue;
      }
      if (f.enumValues && f.enumValues.indexOf(String(v).trim()) === -1) {
        fieldErrors[f.name] = 'Value "' + v + '" is not in allowed list.';
        continue;
      }
      if ((f.type === 'NUMBER' || f.type === 'INTEGER' || f.type === 'DECIMAL')) {
        var num = Number(v);
        if (f.min !== undefined && num < f.min) {
          fieldErrors[f.name] = 'Value must be >= ' + f.min + '.';
        }
        if (f.gt !== undefined && num <= f.gt) {
          fieldErrors[f.name] = 'Value must be > ' + f.gt + '.';
        }
        if (f.max !== undefined && num > f.max) {
          fieldErrors[f.name] = 'Value must be <= ' + f.max + '.';
        }
      }
      if (f.fkSet && !f.fkSet[String(v).trim()]) {
        fieldErrors[f.name] = 'Referenced key "' + v + '" not found or inactive.';
      }
    }

    var datePairs = schema.datePairs || [];
    for (var d = 0; d < datePairs.length; d++) {
      var sCol = datePairs[d][0];
      var eCol = datePairs[d][1];
      if (payload[sCol] && payload[eCol]) {
        var sTime = Date.parse(String(payload[sCol]));
        var eTime = Date.parse(String(payload[eCol]));
        if (!isNaN(sTime) && !isNaN(eTime) && eTime < sTime) {
          fieldErrors[eCol] = eCol + ' cannot be earlier than ' + sCol + '.';
        }
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw _ErrorSvcVal.createAppError('ERR_VAL_REQUIRED', 'Record failed server validation.', fieldErrors);
    }

    // Duplicate Idempotency Check (Category 9)
    if (schema.idempotencyCol && payload[schema.idempotencyCol] && Array.isArray(schema.existingRows)) {
      var incomingKey = String(payload[schema.idempotencyCol]).trim();
      for (var r = 0; r < schema.existingRows.length; r++) {
        if (String(schema.existingRows[r][schema.idempotencyCol] || '').trim() === incomingKey) {
          throw _ErrorSvcVal.createAppError('ERR_DUP_TXN');
        }
      }
    }
  }

  /**
   * Enforces allowed status state-machine transition (Category 10).
   * @param {string} entityKey
   * @param {string} fromState
   * @param {string} toState
   */
  function validateStateTransition(entityKey, fromState, toState) {
    var map = ALLOWED_TRANSITIONS[entityKey];
    if (!map) {
      throw _ErrorSvcVal.createAppError('ERR_SYS_CONFIG', 'No state transition table defined for ' + entityKey);
    }
    var allowedNext = map[fromState];
    if (!allowedNext || allowedNext.indexOf(toState) === -1) {
      throw _ErrorSvcVal.createAppError(
        'ERR_VAL_STATE',
        'Invalid state transition on ' + entityKey + ': ' + fromState + ' -> ' + toState
      );
    }
  }

  return {
    ALLOWED_TRANSITIONS: ALLOWED_TRANSITIONS,
    isValidType: isValidType,
    validateRecord: validateRecord,
    validateStateTransition: validateStateTransition
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ValidationService: ValidationService };
}
