/**
 * IdentityService — Shared Core Foundation (Phase 3)
 * Resolves and normalises the executing Google user identity.
 * Strictly fails closed when identity is blank, unavailable, or malformed.
 */

var _ErrorSvcIdent = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;

var IdentityService = (function () {
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /**
   * Resolves executing Google identity from explicit runtime context or GAS Session API.
   * Never defaults blank emails to an authorised user.
   * @param {Object=} ctx Optional test/execution context ({ activeEmail?: string })
   * @return {{ email: string, identitySource: string }}
   */
  function resolveIdentity(ctx) {
    var rawEmail = '';
    var source = 'GAS_SESSION';

    if (ctx && Object.prototype.hasOwnProperty.call(ctx, 'activeEmail')) {
      rawEmail = ctx.activeEmail;
      source = 'CONTEXT_OVERRIDE';
    } else if (typeof Session !== 'undefined' && Session && typeof Session.getActiveUser === 'function') {
      var userObj = Session.getActiveUser();
      rawEmail = userObj && typeof userObj.getEmail === 'function' ? userObj.getEmail() : '';
    }

    var normalised = String(rawEmail === null || rawEmail === undefined ? '' : rawEmail).trim().toLowerCase();
    if (!normalised || !EMAIL_RE.test(normalised)) {
      throw _ErrorSvcIdent.createAppError('ERR_AUTH_IDENTITY_UNAVAILABLE');
    }
    return {
      email: normalised,
      identitySource: source
    };
  }

  return {
    resolveIdentity: resolveIdentity
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { IdentityService: IdentityService };
}
