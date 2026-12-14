/**
 * AuthService & BootstrapService — Shared Core Foundation (Phase 3)
 * Validates registered active BALSONS accounts and enforces controlled one-time
 * Super Admin bootstrap without allowing self-registration escalation.
 */

var _ErrorSvcAuth = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _IdentSvcAuth = typeof IdentityService !== 'undefined' ? IdentityService : require('./IdentityService.gs').IdentityService;
var _DbSvcAuth = typeof DatabaseService !== 'undefined' ? DatabaseService : require('./DatabaseService.gs').DatabaseService;
var _AuditSvcAuth = typeof AuditService !== 'undefined' ? AuditService : require('./AuditService.gs').AuditService;
var _CfgSvcAuth = typeof ConfigService !== 'undefined' ? ConfigService : require('./ConfigService.gs').ConfigService;

var AuthService = (function () {
  /**
   * Authenticates executing user against Master Control USERS table.
   * Fail-closed on blank identity, missing registration, or inactive status.
   * @param {Object} ctx
   * @param {Array<Object>} userRows
   * @param {Object=} auditSink
   * @return {Object}
   */
  function authenticate(ctx, userRows, auditSink) {
    var identity;
    try {
      identity = _IdentSvcAuth.resolveIdentity(ctx);
    } catch (err) {
      if (auditSink) {
        _AuditSvcAuth.logAccessEvent(auditSink, {
          actorUserId: 'UNVERIFIED',
          eventAction: 'LOGIN_DENY',
          reason: err.userMessage,
          result: 'FAILURE'
        });
      }
      throw err;
    }

    var rows = Array.isArray(userRows) ? userRows : [];
    var matched = null;
    for (var i = 0; i < rows.length; i++) {
      var u = rows[i];
      if (u && String(u.GOOGLE_EMAIL || '').trim().toLowerCase() === identity.email) {
        matched = u;
        break;
      }
    }

    if (!matched) {
      if (auditSink) {
        _AuditSvcAuth.logAccessEvent(auditSink, {
          actorUserId: 'UNVERIFIED',
          targetUserId: identity.email,
          eventAction: 'LOGIN_DENY',
          reason: 'Email not registered in USERS',
          result: 'FAILURE'
        });
      }
      throw _ErrorSvcAuth.createAppError('ERR_AUTH_USER_NOT_REGISTERED');
    }

    var status = String(matched.USER_STATUS || '').trim().toUpperCase();
    var recStatus = String(matched.RECORD_STATUS || 'ACTIVE').trim().toUpperCase();
    if (status !== 'ACTIVE' || recStatus !== 'ACTIVE') {
      if (auditSink) {
        _AuditSvcAuth.logAccessEvent(auditSink, {
          actorUserId: matched.USER_ID,
          targetUserId: matched.USER_ID,
          eventAction: 'LOGIN_DENY',
          reason: 'Account status is ' + status + ' / ' + recStatus,
          result: 'FAILURE'
        });
      }
      throw _ErrorSvcAuth.createAppError('ERR_AUTH_USER_INACTIVE');
    }

    return {
      userId: matched.USER_ID,
      employeeId: matched.EMPLOYEE_ID || '',
      email: identity.email,
      displayName: matched.DISPLAY_NAME || identity.email,
      isSuperAdmin: matched.IS_SUPER_ADMIN === true,
      primaryPortal: matched.PRIMARY_PORTAL || 'PORTAL_00'
    };
  }

  return {
    authenticate: authenticate
  };
})();

var BootstrapService = (function () {
  /**
   * Executes the 6-step controlled initial Super Admin registration (Doc02 §6.3).
   * Prevents duplicate bootstrap or non-owner self-elevation.
   * @param {Object} params { ctx, ownerEmail, displayName, accessConfigRows, usersSheet, groupMembersSheet, accessConfigSheet, accessAuditSheet }
   * @return {Object}
   */
  function bootstrapInitialSuperAdmin(params) {
    return _DbSvcAuth.withLock(function () {
      var cfg = _CfgSvcAuth.parseAccessConfig(params.accessConfigRows || []);
      if (cfg.BOOTSTRAPPED === 'TRUE') {
        throw _ErrorSvcAuth.createAppError('ERR_PERM_BOOTSTRAP_LOCKED');
      }

      var identity = _IdentSvcAuth.resolveIdentity(params.ctx);
      var expectedOwner = String(params.ownerEmail || '').trim().toLowerCase();
      if (!expectedOwner || identity.email !== expectedOwner) {
        throw _ErrorSvcAuth.createAppError('ERR_PERM_DENIED', 'Only the verified BALSONS spreadsheet owner may bootstrap Super Admin.');
      }

      var nowIso = new Date().toISOString();
      var adminUser = {
        USER_ID: 'BHLS-USR-00001',
        EMPLOYEE_ID: params.employeeId || '',
        GOOGLE_EMAIL: identity.email,
        DISPLAY_NAME: params.displayName || 'BALSONS Super Admin',
        USER_STATUS: 'ACTIVE',
        IS_SUPER_ADMIN: true,
        PRIMARY_PORTAL: 'PORTAL_00',
        LAST_LOGIN_AT: nowIso,
        RECORD_STATUS: 'ACTIVE',
        CREATED_AT: nowIso,
        CREATED_BY: 'SYSTEM_BOOTSTRAP',
        UPDATED_AT: nowIso,
        UPDATED_BY: 'SYSTEM_BOOTSTRAP',
        SOURCE_PORTAL: 'PORTAL_00',
        SCHEMA_VERSION: '1.0.0'
      };

      var adminMembership = {
        MEMBERSHIP_ID: 'BHLS-MEM-00001',
        GROUP_ID: 'BHLS-GRP-001',
        USER_ID: 'BHLS-USR-00001',
        EFFECTIVE_FROM: nowIso.slice(0, 10),
        EFFECTIVE_TO: '',
        ASSIGNED_BY: 'SYSTEM_BOOTSTRAP',
        RECORD_STATUS: 'ACTIVE',
        CREATED_AT: nowIso,
        CREATED_BY: 'SYSTEM_BOOTSTRAP',
        UPDATED_AT: nowIso,
        UPDATED_BY: 'SYSTEM_BOOTSTRAP',
        SOURCE_PORTAL: 'PORTAL_00',
        SCHEMA_VERSION: '1.0.0'
      };

      if (params.usersSheet) {
        _DbSvcAuth.appendRowVerified(params.usersSheet, adminUser, 'USER_ID');
      }
      if (params.groupMembersSheet) {
        _DbSvcAuth.appendRowVerified(params.groupMembersSheet, adminMembership, 'MEMBERSHIP_ID');
      }
      if (params.accessConfigSheet) {
        _DbSvcAuth.updateRowVerified(params.accessConfigSheet, 'SETTING_KEY', 'BOOTSTRAPPED', {
          SETTING_VALUE: 'TRUE',
          LAST_VERIFIED_AT: nowIso,
          VERIFIED_BY: 'BHLS-USR-00001'
        });
      }
      if (params.accessAuditSheet) {
        _AuditSvcAuth.logAccessEvent(params.accessAuditSheet, {
          actorUserId: 'BHLS-USR-00001',
          targetUserId: 'BHLS-USR-00001',
          groupOrRoleId: 'BHLS-GRP-001',
          eventAction: 'BOOTSTRAP',
          oldState: 'BOOTSTRAPPED=FALSE',
          newState: 'BOOTSTRAPPED=TRUE',
          reason: 'Initial BALSONS owner Super Admin bootstrap',
          result: 'SUCCESS'
        });
      }
      return { bootstrapped: true, superAdminUserId: 'BHLS-USR-00001', email: identity.email };
    });
  }

  return {
    bootstrapInitialSuperAdmin: bootstrapInitialSuperAdmin
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AuthService: AuthService, BootstrapService: BootstrapService };
}
