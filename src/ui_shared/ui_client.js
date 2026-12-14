/**
 * BalsonsUI — Shared HTML Service Client Bridge (Phase 3)
 * Handles safe HTML escaping, idempotency UUID generation, double-submit locking,
 * non-authoritative required-field UX checks, and error envelope rendering.
 */

var BalsonsUI = (function () {
  /**
   * Escapes untrusted text before inserting into HTML strings.
   * @param {*} str
   * @return {string}
   */
  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Generates a client-side UUID idempotency key per distinct form submission.
   * @return {string}
   */
  function generateIdempotencyKey() {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'idemp-' + Date.now() + '-' + Math.random().toString(16).slice(2, 10);
  }

  /**
   * Formats a status badge pairing symbol + text + CSS class (never colour alone).
   * @param {string} statusText
   * @param {string} severity 'OK' | 'ALERT' | 'NEUTRAL'
   * @return {string}
   */
  function renderStatusBadgeHtml(statusText, severity) {
    var symbol = severity === 'OK' ? '[OK]' : (severity === 'ALERT' ? '[!]' : '[-]');
    var cls = severity === 'OK' ? 'bhls-status bhls-status-ok' : (severity === 'ALERT' ? 'bhls-status bhls-status-alert' : 'bhls-status');
    return '<span class="' + cls + '">' + escapeHtml(symbol + ' ' + statusText) + '</span>';
  }

  /**
   * Validates required fields client-side for UX only (server always re-validates).
   * @param {Array<string>} requiredFields
   * @param {Object} payload
   * @return {Object} Map of field -> error string
   */
  function validateRequiredClient(requiredFields, payload) {
    var errs = {};
    for (var i = 0; i < (requiredFields || []).length; i++) {
      var k = requiredFields[i];
      var v = payload ? payload[k] : '';
      if (v === null || v === undefined || String(v).trim() === '') {
        errs[k] = 'This field is required.';
      }
    }
    return errs;
  }

  /**
   * Invokes an Apps Script server function safely via google.script.run or injected runner.
   * Prevents duplicate simultaneous submissions and keeps form values intact on failure.
   * @param {Object} options { serverFn, payload, requiredFields, buttonEl, onSuccess, onError, runner }
   */
  function submitAction(options) {
    var reqErrors = validateRequiredClient(options.requiredFields, options.payload);
    if (Object.keys(reqErrors).length > 0) {
      if (typeof options.onError === 'function') {
        options.onError({
          ok: false,
          code: 'ERR_VAL_REQUIRED',
          userMessage: 'Please complete all mandatory fields marked *.',
          fieldErrors: reqErrors,
          correlationId: ''
        });
      }
      return;
    }

    var enriched = {};
    for (var key in (options.payload || {})) {
      if (Object.prototype.hasOwnProperty.call(options.payload, key)) {
        enriched[key] = options.payload[key];
      }
    }
    if (!enriched.IDEMPOTENCY_KEY) {
      enriched.IDEMPOTENCY_KEY = generateIdempotencyKey();
    }

    if (options.buttonEl) { options.buttonEl.disabled = true; }

    var done = function (res) {
      if (options.buttonEl) { options.buttonEl.disabled = false; }
      if (res && res.ok) {
        if (typeof options.onSuccess === 'function') { options.onSuccess(res); }
      } else {
        if (typeof options.onError === 'function') {
          options.onError(res || { ok: false, code: 'ERR_SYS_UNEXPECTED', userMessage: 'Unknown server error.' });
        }
      }
    };

    var fail = function (err) {
      if (options.buttonEl) { options.buttonEl.disabled = false; }
      if (typeof options.onError === 'function') {
        options.onError({
          ok: false,
          code: 'ERR_SYS_UNEXPECTED',
          userMessage: (err && err.message) ? err.message : 'Communication error with Google Apps Script.',
          fieldErrors: {},
          correlationId: ''
        });
      }
    };

    if (typeof options.runner === 'function') {
      options.runner(options.serverFn, enriched, done, fail);
      return;
    }

    if (typeof google !== 'undefined' && google && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(done)
        .withFailureHandler(fail)[options.serverFn](enriched);
    } else {
      fail(new Error('Apps Script runtime bridge unavailable.'));
    }
  }

  return {
    escapeHtml: escapeHtml,
    generateIdempotencyKey: generateIdempotencyKey,
    renderStatusBadgeHtml: renderStatusBadgeHtml,
    validateRequiredClient: validateRequiredClient,
    submitAction: submitAction
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BalsonsUI: BalsonsUI };
}
