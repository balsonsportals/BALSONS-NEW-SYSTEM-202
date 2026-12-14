/**
 * WorkflowService — Shared Core Foundation (Phase 3)
 * Implements the 7-step approval lifecycle (Doc01 §8), validates APPROVAL_MATRIX rules,
 * blocks self-approval, requires rejection/return reasons, and emits audit entries.
 */

var _ErrorSvcWf = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _AccessSvcWf = typeof AccessService !== 'undefined' ? AccessService : require('./AccessService.gs').AccessService;
var _AuditSvcWf = typeof AuditService !== 'undefined' ? AuditService : require('./AuditService.gs').AuditService;
var _ValSvcWf = typeof ValidationService !== 'undefined' ? ValidationService : require('./ValidationService.gs').ValidationService;

var WorkflowService = (function () {
  var VALID_DECISIONS = { APPROVED: true, REJECTED: true, RETURNED: true };

  /**
   * Matches an approval rule inside APPROVAL_MATRIX for portal + workflowType + value.
   * @param {Array<Object>} matrixRows
   * @param {string} portalId
   * @param {string} workflowType
   * @param {number=} amountValue
   * @return {Object}
   */
  function findApprovalRule(matrixRows, portalId, workflowType, amountValue) {
    var amt = amountValue !== undefined && amountValue !== null ? Number(amountValue) : 0;
    for (var i = 0; i < (matrixRows || []).length; i++) {
      var r = matrixRows[i];
      if (!r || r.ACTIVE !== true) { continue; }
      if (r.PORTAL_ID !== portalId || r.WORKFLOW_TYPE !== workflowType) { continue; }
      var minOk = r.MIN_VALUE === '' || r.MIN_VALUE === undefined || amt >= Number(r.MIN_VALUE);
      var maxOk = r.MAX_VALUE === '' || r.MAX_VALUE === undefined || amt <= Number(r.MAX_VALUE);
      if (minOk && maxOk) {
        return r;
      }
    }
    throw _ErrorSvcWf.createAppError('ERR_SYS_CONFIG', 'No active approval rule found for ' + workflowType);
  }

  /**
   * Processes an approval, rejection, or return decision with server-side authority and audit logging.
   * @param {Object} params
   * @return {Object}
   */
  function processDecision(params) {
    var decision = String(params.decision || '').trim().toUpperCase();
    if (!VALID_DECISIONS[decision]) {
      throw _ErrorSvcWf.createAppError('ERR_VAL_ENUM', 'Decision must be APPROVED, REJECTED, or RETURNED.');
    }
    if ((decision === 'REJECTED' || decision === 'RETURNED') && !String(params.reason || '').trim()) {
      throw _ErrorSvcWf.createAppError('ERR_VAL_REQUIRED', 'Reason is mandatory when rejecting or returning a request.', { REASON: 'Required' });
    }

    var authAction = decision === 'APPROVED' ? 'APPROVE' : 'REJECT';
    var authResult = _AccessSvcWf.authorize({
      ctx: params.ctx,
      portalId: params.portalId,
      moduleName: params.moduleName || params.workflowType,
      action: authAction,
      targetRecord: params.targetRecord,
      users: params.users,
      accessGroups: params.accessGroups,
      groupMembers: params.groupMembers,
      permissions: params.permissions,
      auditSink: params.auditSink
    });

    var rule = findApprovalRule(params.approvalMatrix || [], params.portalId, params.workflowType, params.amountValue);
    var initiator = params.targetRecord && (params.targetRecord.CREATED_BY || params.targetRecord.REQUESTED_BY);
    if (rule.DISALLOW_SELF_APPROVAL !== false && initiator && String(initiator) === String(authResult.user.userId)) {
      throw _ErrorSvcWf.createAppError('ERR_PERM_SELF_APPROVAL');
    }

    if (params.stateEntity && params.fromState && params.toState) {
      _ValSvcWf.validateStateTransition(params.stateEntity, params.fromState, params.toState);
    }

    var decisionTime = new Date().toISOString();
    var approvalRecord = {
      REQUEST_ID: params.targetRecord.RECORD_ID || params.targetRecord.PR_ID || params.targetRecord.PO_ID || params.targetRecord.CHANGE_ID,
      INITIATING_USER: initiator || 'UNKNOWN',
      APPROVING_USER: authResult.user.userId,
      DECISION: decision,
      DECISION_TIME: decisionTime,
      REASON: String(params.reason || '').trim(),
      RULE_ID: rule.RULE_ID
    };

    if (params.auditSink) {
      _AuditSvcWf.logEvent(params.auditSink, {
        userId: authResult.user.userId,
        portalId: params.portalId,
        entityName: params.stateEntity || params.workflowType,
        recordId: approvalRecord.REQUEST_ID,
        action: authAction,
        fieldName: 'APPROVAL_STATUS',
        oldValue: params.fromState || '',
        newValue: params.toState || decision,
        reason: approvalRecord.REASON,
        correlationId: params.correlationId,
        result: 'SUCCESS'
      });
    }

    return approvalRecord;
  }

  return {
    findApprovalRule: findApprovalRule,
    processDecision: processDecision
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { WorkflowService: WorkflowService };
}
