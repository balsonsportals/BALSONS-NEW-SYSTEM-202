/**
 * AccessService — Shared Core Foundation (Phase 3)
 * Default-deny 6-step RBAC + logical group authorisation engine.
 * Enforces Purchase-vs-Store segregation, Payroll confidentiality isolation,
 * date-bounded group memberships, and anti-self-approval rules.
 */

var _ErrorSvcAcc = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _AuthSvcAcc = typeof AuthService !== 'undefined' ? AuthService : require('./AuthService.gs').AuthService;
var _AuditSvcAcc = typeof AuditService !== 'undefined' ? AuditService : require('./AuditService.gs').AuditService;

var AccessService = (function () {
  var ACTION_COLUMN_MAP = {
    VIEW: 'CAN_VIEW',
    CREATE: 'CAN_CREATE',
    EDIT: 'CAN_EDIT',
    SUBMIT: 'CAN_SUBMIT',
    APPROVE: 'CAN_APPROVE',
    REJECT: 'CAN_REJECT',
    EXPORT: 'CAN_EXPORT',
    ADMINISTER: 'CAN_ADMINISTER'
  };

  /**
   * Returns active logical group IDs and group codes for a verified user on refDate.
   * @param {string} userId
   * @param {Array<Object>} groupMembers
   * @param {Array<Object>} accessGroups
   * @param {string=} refDateYmd YYYY-MM-DD
   * @return {{ groupIds: Object, groupCodes: Object }}
   */
  function getActiveUserGroups(userId, groupMembers, accessGroups, refDateYmd) {
    var today = refDateYmd || new Date().toISOString().slice(0, 10);
    var activeGroupMap = {};
    for (var g = 0; g < (accessGroups || []).length; g++) {
      var grp = accessGroups[g];
      if (grp && grp.ACTIVE_STATUS === true && String(grp.RECORD_STATUS || 'ACTIVE') === 'ACTIVE') {
        activeGroupMap[grp.GROUP_ID] = grp.GROUP_CODE;
      }
    }

    var groupIds = {};
    var groupCodes = {};
    for (var i = 0; i < (groupMembers || []).length; i++) {
      var m = groupMembers[i];
      if (!m || m.USER_ID !== userId || String(m.RECORD_STATUS || 'ACTIVE') !== 'ACTIVE') { continue; }
      var from = String(m.EFFECTIVE_FROM || '1900-01-01').slice(0, 10);
      var to = m.EFFECTIVE_TO ? String(m.EFFECTIVE_TO).slice(0, 10) : '9999-12-31';
      if (today >= from && today <= to && activeGroupMap[m.GROUP_ID]) {
        groupIds[m.GROUP_ID] = true;
        groupCodes[activeGroupMap[m.GROUP_ID]] = true;
      }
    }
    return { groupIds: groupIds, groupCodes: groupCodes };
  }

  /**
   * Enforces structural segregation between Store and Purchase roles (Doc01 §5.5).
   * @param {Object} groupCodes
   * @param {boolean=} explicitSegregationException
   */
  function enforceSegregation(groupCodes, explicitSegregationException) {
    if (groupCodes.GRP_STORE && groupCodes.GRP_PURCHASE && explicitSegregationException !== true) {
      throw _ErrorSvcAcc.createAppError('ERR_PERM_SEGREGATION_VIOLATION');
    }
  }

  /**
   * Authorises an operation under default-deny RBAC.
   * @param {Object} params
   *   ctx, portalId, moduleName, action, targetRecord,
   *   users, accessGroups, groupMembers, permissions, auditSink, refDateYmd, segregationException
   * @return {{ user: Object, groups: Object }}
   */
  function authorize(params) {
    var actionKey = String(params.action || '').trim().toUpperCase();
    var permCol = ACTION_COLUMN_MAP[actionKey];
    if (!permCol) {
      throw _ErrorSvcAcc.createAppError('ERR_VAL_ENUM', 'Invalid authorisation action: ' + actionKey);
    }

    var user = _AuthSvcAcc.authenticate(params.ctx, params.users || [], params.auditSink);
    var grpState = getActiveUserGroups(user.userId, params.groupMembers || [], params.accessGroups || [], params.refDateYmd);

    enforceSegregation(grpState.groupCodes, params.segregationException);

    // Hard Payroll isolation: non-Payroll operational groups including executive MANAGEMENT cannot access individual Payroll
    if (params.portalId === 'PORTAL_03' && !grpState.groupCodes.GRP_PAYROLL) {
      if (params.auditSink) {
        _AuditSvcAcc.logAccessEvent(params.auditSink, {
          actorUserId: user.userId,
          targetUserId: user.userId,
          eventAction: 'LOGIN_DENY',
          reason: 'Blocked non-Payroll role from PORTAL_03',
          result: 'FAILURE'
        });
      }
      throw _ErrorSvcAcc.createAppError('ERR_PERM_PAYROLL_RESTRICTED');
    }

    var perms = Array.isArray(params.permissions) ? params.permissions : [];
    var allowed = false;
    var mod = String(params.moduleName || '*').trim();

    for (var i = 0; i < perms.length; i++) {
      var p = perms[i];
      if (!p || String(p.RECORD_STATUS || 'ACTIVE') !== 'ACTIVE') { continue; }
      if (!grpState.groupIds[p.GROUP_ID]) { continue; }
      if (p.PORTAL_ID !== params.portalId) { continue; }
      if (p.MODULE_NAME !== '*' && p.MODULE_NAME !== mod) { continue; }
      if (p[permCol] === true) {
        allowed = true;
        break;
      }
    }

    if (!allowed) {
      if (params.auditSink) {
        _AuditSvcAcc.logEvent(params.auditSink, {
          userId: user.userId,
          portalId: params.portalId,
          entityName: mod,
          recordId: (params.targetRecord && params.targetRecord.RECORD_ID) || 'N/A',
          action: actionKey,
          reason: 'Default-deny: no matching permission in PORTAL_ACCESS_MATRIX',
          result: 'FAILURE'
        });
      }
      throw _ErrorSvcAcc.createAppError('ERR_PERM_DENIED');
    }

    // Anti-self-approval check when approving or rejecting a target record
    if ((actionKey === 'APPROVE' || actionKey === 'REJECT') && params.targetRecord) {
      var initiator = params.targetRecord.CREATED_BY || params.targetRecord.REQUESTED_BY || params.targetRecord.INITIATING_USER || '';
      if (initiator && String(initiator) === String(user.userId)) {
        throw _ErrorSvcAcc.createAppError('ERR_PERM_SELF_APPROVAL');
      }
    }

    return {
      user: user,
      groups: grpState
    };
  }

  return {
    ACTION_COLUMN_MAP: ACTION_COLUMN_MAP,
    getActiveUserGroups: getActiveUserGroups,
    enforceSegregation: enforceSegregation,
    authorize: authorize
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AccessService: AccessService };
}
