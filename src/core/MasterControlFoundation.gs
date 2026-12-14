/**
 * MasterControlFoundation — Shared Core Foundation (Phase 3)
 * Defines the canonical 00_MASTER_CONTROL sheet header baseline from Phase 2,
 * validates Master Control workbook structure, and builds the permission-filtered
 * portal launcher inventory (Doc03 §6, ADR-002).
 */

var _AccessSvcMc = typeof AccessService !== 'undefined' ? AccessService : require('./AccessService.gs').AccessService;

var MasterControlFoundation = (function () {
  var SYSTEM_COLS = [
    'RECORD_STATUS',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY',
    'SOURCE_PORTAL',
    'SCHEMA_VERSION'
  ];

  var MASTER_CONTROL_HEADERS = {
    SYSTEM_CONFIG: ['CONFIG_KEY', 'CONFIG_VALUE', 'CONFIG_CATEGORY', 'DESCRIPTION', 'IS_SENSITIVE', 'EFFECTIVE_FROM'].concat(SYSTEM_COLS),
    ACCESS_CONFIG: ['SETTING_KEY', 'SETTING_VALUE', 'ENFORCED_LOCK', 'LAST_VERIFIED_AT', 'VERIFIED_BY'].concat(SYSTEM_COLS),
    USERS: ['USER_ID', 'EMPLOYEE_ID', 'GOOGLE_EMAIL', 'DISPLAY_NAME', 'USER_STATUS', 'IS_SUPER_ADMIN', 'PRIMARY_PORTAL', 'LAST_LOGIN_AT'].concat(SYSTEM_COLS),
    ACCESS_GROUPS: ['GROUP_ID', 'GROUP_CODE', 'GROUP_NAME', 'DEPARTMENT_SCOPE', 'IS_GOOGLE_GROUP', 'ACTIVE_STATUS'].concat(SYSTEM_COLS),
    GROUP_MEMBERS: ['MEMBERSHIP_ID', 'GROUP_ID', 'USER_ID', 'EFFECTIVE_FROM', 'EFFECTIVE_TO', 'ASSIGNED_BY'].concat(SYSTEM_COLS),
    ROLES: ['ROLE_ID', 'ROLE_CODE', 'ROLE_NAME', 'PRIVILEGE_TIER', 'DESCRIPTION'].concat(SYSTEM_COLS),
    PORTAL_ACCESS_MATRIX: ['PERMISSION_ID', 'GROUP_ID', 'ROLE_ID', 'PORTAL_ID', 'MODULE_NAME', 'CAN_VIEW', 'CAN_CREATE', 'CAN_EDIT', 'CAN_SUBMIT', 'CAN_APPROVE', 'CAN_REJECT', 'CAN_EXPORT', 'CAN_ADMINISTER'].concat(SYSTEM_COLS),
    PORTAL_REGISTER: ['PORTAL_ID', 'PORTAL_CODE', 'PORTAL_NAME', 'SPREADSHEET_URL', 'OWNER_USER_ID', 'PORTAL_STATUS'].concat(SYSTEM_COLS),
    ID_CONFIG: ['ID_CATEGORY', 'ID_PREFIX', 'YEAR_FORMAT', 'SEQUENCE_LENGTH', 'RESET_RULE', 'NEXT_SEQUENCE', 'ACTIVE', 'APPROVED_BY', 'APPROVED_AT'].concat(SYSTEM_COLS),
    LOOKUP_MASTER: ['LOOKUP_ID', 'DOMAIN', 'CODE', 'LABEL', 'SORT_ORDER', 'ACTIVE'].concat(SYSTEM_COLS),
    INTEGRATION_REGISTER: ['INTERFACE_ID', 'SOURCE_PORTAL', 'TARGET_PORTAL', 'EXCHANGED_FIELDS', 'SYNC_MODE', 'FAIL_CLOSED', 'MAX_STALE_MINUTES', 'LAST_SUCCESS_AT', 'SYNC_HEALTH'].concat(SYSTEM_COLS),
    APPROVAL_MATRIX: ['RULE_ID', 'PORTAL_ID', 'WORKFLOW_TYPE', 'STEP_ORDER', 'MIN_VALUE', 'MAX_VALUE', 'APPROVER_ROLE_ID', 'DISALLOW_SELF_APPROVAL', 'ACTIVE'].concat(SYSTEM_COLS),
    SCHEMA_REGISTER: ['SCHEMA_ENTRY_ID', 'WORKBOOK_ID', 'SCHEMA_VERSION', 'CHANGE_ID', 'CHANGE_DESCRIPTION', 'EFFECTIVE_DATE', 'APPROVED_BY', 'DEPLOYED_BY', 'VALIDATION_STATUS'].concat(SYSTEM_COLS),
    ACCESS_AUDIT_LOG: ['ACCESS_AUDIT_ID', 'EVENT_TIME', 'ACTOR_USER_ID', 'TARGET_USER_ID', 'GROUP_OR_ROLE_ID', 'EVENT_ACTION', 'OLD_STATE', 'NEW_STATE', 'REASON', 'RESULT'],
    AUDIT_LOG: ['AUDIT_ID', 'EVENT_TIME', 'USER_ID', 'PORTAL_ID', 'ENTITY_NAME', 'RECORD_ID', 'ACTION', 'FIELD_NAME', 'OLD_VALUE', 'NEW_VALUE', 'REASON', 'CORRELATION_ID', 'RESULT'],
    CHANGE_REGISTER: ['CHANGE_ID', 'REQUEST_DATE', 'REQUESTER_ID', 'AFFECTED_PORTAL', 'EXISTING_BASELINE', 'PROPOSED_CHANGE', 'IMPACT_ASSESSMENT', 'ROLLBACK_PLAN', 'CR_STATUS', 'APPROVED_BY', 'APPROVED_AT'].concat(SYSTEM_COLS)
  };

  /**
   * Builds the permission-filtered portal launcher payload for a verified user (Doc03 §6).
   * Explicitly marks unauthorised portals as LOCKED without leaking spreadsheet URLs.
   * @param {Object} params { ctx, users, accessGroups, groupMembers, permissions, portalRegister }
   * @return {Array<Object>}
   */
  function getLauncherPortalList(params) {
    var portals = Array.isArray(params.portalRegister) ? params.portalRegister : [];
    var out = [];
    for (var i = 0; i < portals.length; i++) {
      var p = portals[i];
      if (!p || String(p.RECORD_STATUS || 'ACTIVE') !== 'ACTIVE') { continue; }
      var accessible = false;
      try {
        _AccessSvcMc.authorize({
          ctx: params.ctx,
          portalId: p.PORTAL_ID,
          moduleName: '*',
          action: 'VIEW',
          users: params.users,
          accessGroups: params.accessGroups,
          groupMembers: params.groupMembers,
          permissions: params.permissions
        });
        accessible = true;
      } catch (_denied) {
        accessible = false;
      }
      out.push({
        portalId: p.PORTAL_ID,
        portalCode: p.PORTAL_CODE,
        portalName: p.PORTAL_NAME,
        portalStatus: p.PORTAL_STATUS,
        authorized: accessible,
        spreadsheetUrl: accessible ? (p.SPREADSHEET_URL || '') : ''
      });
    }
    return out;
  }

  return {
    SYSTEM_COLS: SYSTEM_COLS,
    MASTER_CONTROL_HEADERS: MASTER_CONTROL_HEADERS,
    getLauncherPortalList: getLauncherPortalList
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MasterControlFoundation: MasterControlFoundation };
}
