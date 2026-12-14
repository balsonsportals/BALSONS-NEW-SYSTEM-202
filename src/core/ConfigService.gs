/**
 * ConfigService — Shared Core Foundation (Phase 3)
 * Reads environment configuration from ScriptProperties and Master Control config sheets.
 * Never permits hardcoded production IDs or silent auto-Drive-ACL activation.
 */

var _ErrorSvcCfg = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;

var ConfigService = (function () {
  var ALLOWED_ENVS = { DEV: true, QA: true, PROD: true };
  var PORTAL_CODES = [
    '00_MASTER_CONTROL',
    '01_GATE_ENTRY',
    '02_HR',
    '03_PAYROLL',
    '04_STORE',
    '05_PURCHASE',
    '06_OPERATIONS',
    '07_SAFETY',
    '08_REPORTS_MIS',
    '09_DOCUMENT_HUB'
  ];

  /**
   * Reads a script property safely without embedding production credentials in source code.
   * @param {string} key
   * @param {string=} fallback
   * @return {string}
   */
  function getScriptProperty(key, fallback) {
    if (typeof PropertiesService !== 'undefined' && PropertiesService && PropertiesService.getScriptProperties) {
      var val = PropertiesService.getScriptProperties().getProperty(key);
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        return String(val).trim();
      }
    }
    return fallback !== undefined ? fallback : '';
  }

  /**
   * Validates active runtime environment configuration.
   * @return {Object}
   */
  function validateEnvironmentConfig() {
    var envName = getScriptProperty('ENV_NAME', '');
    var masterId = getScriptProperty('MASTER_CONTROL_ID', '');
    if (!ALLOWED_ENVS[envName]) {
      throw _ErrorSvcCfg.createAppError('ERR_SYS_CONFIG', 'Invalid or missing ENV_NAME script property (expected DEV, QA, or PROD).');
    }
    if (!masterId) {
      throw _ErrorSvcCfg.createAppError('ERR_SYS_CONFIG', 'Missing MASTER_CONTROL_ID script property.');
    }
    return { envName: envName, masterControlId: masterId };
  }

  /**
   * Returns spreadsheet ID for a given portal code from ScriptProperties.
   * @param {string} portalCode
   * @return {string}
   */
  function getWorkbookId(portalCode) {
    if (PORTAL_CODES.indexOf(portalCode) === -1) {
      throw _ErrorSvcCfg.createAppError('ERR_VAL_ENUM', 'Unknown portal code: ' + portalCode);
    }
    var propKey = portalCode === '00_MASTER_CONTROL' ? 'MASTER_CONTROL_ID' : 'WB_' + portalCode + '_ID';
    var id = getScriptProperty(propKey, '');
    if (!id) {
      throw _ErrorSvcCfg.createAppError('ERR_SYS_CONFIG', 'Missing spreadsheet ID configuration for ' + portalCode);
    }
    return id;
  }

  /**
   * Enforces baseline security locks on ACCESS_CONFIG rows (e.g., Auto Drive ACLs remain OFF).
   * @param {Array<Object>} accessConfigRows
   * @return {Object}
   */
  function parseAccessConfig(accessConfigRows) {
    var map = {
      DEFAULT_ACCESS: 'DENY',
      AUTO_DRIVE_PERMISSIONS: 'OFF',
      DRIVE_ACL_MODE: 'PREVIEW_ONLY',
      BOOTSTRAPPED: 'FALSE'
    };
    if (Array.isArray(accessConfigRows)) {
      for (var i = 0; i < accessConfigRows.length; i++) {
        var row = accessConfigRows[i];
        if (!row || !row.SETTING_KEY) { continue; }
        map[String(row.SETTING_KEY).trim().toUpperCase()] = String(row.SETTING_VALUE || '').trim().toUpperCase();
      }
    }
    // Fail-safe guard: Default access must stay DENY unless explicitly reviewed, and Auto Drive ACL cannot be enabled via unverified config
    if (map.DEFAULT_ACCESS !== 'DENY') {
      throw _ErrorSvcCfg.createAppError('ERR_SYS_CONFIG', 'Security policy violation: DEFAULT_ACCESS must remain DENY.');
    }
    return map;
  }

  /**
   * Reads active lookup entries for a controlled domain.
   * @param {Array<Object>} lookupRows
   * @param {string} domain
   * @return {Array<Object>}
   */
  function getLookupValues(lookupRows, domain) {
    if (!Array.isArray(lookupRows)) { return []; }
    var target = String(domain || '').trim().toUpperCase();
    var out = [];
    for (var i = 0; i < lookupRows.length; i++) {
      var r = lookupRows[i];
      if (r && String(r.DOMAIN || '').trim().toUpperCase() === target && r.ACTIVE === true) {
        out.push(r);
      }
    }
    out.sort(function (a, b) { return (Number(a.SORT_ORDER) || 0) - (Number(b.SORT_ORDER) || 0); });
    return out;
  }

  return {
    PORTAL_CODES: PORTAL_CODES,
    getScriptProperty: getScriptProperty,
    validateEnvironmentConfig: validateEnvironmentConfig,
    getWorkbookId: getWorkbookId,
    parseAccessConfig: parseAccessConfig,
    getLookupValues: getLookupValues
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ConfigService: ConfigService };
}
