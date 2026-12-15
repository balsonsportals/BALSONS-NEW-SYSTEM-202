/**
 * PurchaseService — Portal 05 (05_PURCHASE) Procurement, Quotation, CS & PO Revision Service
 * Implements PR -> Quotation -> Comparative Statement -> Approved PO -> Revision/Delivery lifecycle,
 * OMD-010 Option A configurable 3-quote & Tier 1/Tier 2 thresholds (fail-closed if unset),
 * immutable PO revisions (SUPERSEDED parent link), anti-self-approval (BHLS-APR-00008..00010),
 * strict Store != Purchase isolation, and minimised INT-008 Store export feed.
 */

var _ErrPur = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbPur = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdPur = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccPur = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValPur = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _WfPur = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _FilePur = typeof FileService !== 'undefined' ? FileService : require('../../core/FileService.gs').FileService;
var _BkpPur = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _PurSch = typeof PurchaseSchema !== 'undefined' ? PurchaseSchema : require('./PurchaseSchema.gs').PurchaseSchema;

var PurchaseService = (function () {
  var PORTAL_ID = 'PORTAL_05';
  var SCHEMA_VER = '1.0.0';

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrPur.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name);
    }
    return sh;
  }

  function purSheet(purWb, name) {
    var sh = purWb && typeof purWb.getSheetByName === 'function' ? purWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrPur.createAppError('ERR_SYS_CONFIG', 'Missing 05_PURCHASE sheet: ' + name);
    }
    return sh;
  }

  function loadMcAuthTables(mcWb) {
    return {
      users: _DbPur.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbPur.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbPur.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbPur.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbPur.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
  }

  function authorizePur(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = loadMcAuthTables(mcWb);
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccPur.authorize({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: moduleName,
      action: action,
      targetRecord: targetRecord,
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      auditSink: auditSheet
    });

    // Hard Store != Purchase segregation: GRP_STORE blocked from Purchase commercial quotes/POs
    if (auth.groups.groupCodes.GRP_STORE && !auth.groups.groupCodes.GRP_ADMIN) {
      throw _ErrPur.createAppError('ERR_PERM_SEGREGATION_VIOLATION', 'Store personnel are strictly barred from 05_PURCHASE commercial records.');
    }

    return { auth: auth, tables: tables, auditSheet: auditSheet };
  }

  function withSysCols(row, userId, nowIso) {
    return Object.assign({}, row, {
      RECORD_STATUS: row.RECORD_STATUS || 'ACTIVE',
      CREATED_AT: row.CREATED_AT || nowIso,
      CREATED_BY: row.CREATED_BY || userId,
      UPDATED_AT: nowIso,
      UPDATED_BY: userId,
      SOURCE_PORTAL: PORTAL_ID,
      SCHEMA_VERSION: SCHEMA_VER
    });
  }

  function logPurAudit(mcWb, purWb, sec, entityName, recordId, action, summary, corrId) {
    var cid = corrId || _ErrPur.createCorrelationId();
    var sheet = purSheet(purWb, 'PURCHASE_AUDIT');
    var puuId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PUU', sheet, 'PUR_AUDIT_ID');
    _DbPur.appendRowVerified(sheet, {
      PUR_AUDIT_ID: puuId,
      EVENT_TIME: new Date().toISOString(),
      USER_ID: sec.auth.user.userId,
      ENTITY_NAME: entityName,
      RECORD_ID: recordId,
      ACTION: action,
      SUMMARY: String(summary || ''),
      CORRELATION_ID: cid
    }, 'PUR_AUDIT_ID');
    return puuId;
  }

  function findRow(rows, keyCol, keyVal) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][keyCol]) === String(keyVal)) { return rows[i]; }
    }
    return null;
  }

  function assertIdempotent(sheet, idempKey) {
    if (!idempKey) { return null; }
    var rows = _DbPur.readSheetAsObjects(sheet).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].IDEMPOTENCY_KEY || '') === String(idempKey)) { return rows[i]; }
    }
    return null;
  }

  /**
   * Resolves configurable OMD-010 rupee thresholds from 00_MASTER_CONTROL.SYSTEM_CONFIG.
   * Zero hardcoded rupee numbers: fails closed with ERR_SYS_CONFIG if unset.
   */
  function resolvePurchaseThresholds(mcWb) {
    var rows = _DbPur.readSheetAsObjects(mcSheet(mcWb, 'SYSTEM_CONFIG')).rows;
    var map = {};
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].RECORD_STATUS !== 'VOID') {
        map[String(rows[i].CONFIG_KEY || '').trim().toUpperCase()] = rows[i].CONFIG_VALUE;
      }
    }
    var reqKeys = _PurSch.REQUIRED_PURCHASE_CONFIG_KEYS;
    var parsed = {};
    for (var k = 0; k < reqKeys.length; k++) {
      var key = reqKeys[k];
      var val = Number(map[key]);
      if (map[key] === undefined || map[key] === '' || isNaN(val) || val < 0) {
        throw _ErrPur.createAppError('ERR_SYS_CONFIG', 'Missing or invalid SYSTEM_CONFIG threshold for OMD-010: ' + key);
      }
      parsed[key] = val;
    }
    return parsed;
  }

  function userHoldsRoleInPortal(sec, roleId) {
    for (var m = 0; m < sec.tables.groupMembers.length; m++) {
      var gm = sec.tables.groupMembers[m];
      if (gm.USER_ID === sec.auth.user.userId && gm.ACTIVE !== false) {
        for (var p = 0; p < sec.tables.permissions.length; p++) {
          var pr = sec.tables.permissions[p];
          if (pr.GROUP_ID === gm.GROUP_ID && pr.PORTAL_ID === PORTAL_ID && pr.CAN_APPROVE === true &&
              (pr.ROLE_ID === roleId || pr.ROLE_ID === 'BHLS-ROL-001')) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * 1. Vendor Master (Active Status + GSTIN uniqueness)
   */
  function createVendor(mcWb, purWb, ctx, payload) {
    var sec = authorizePur(mcWb, ctx, 'VENDOR_MASTER', 'CREATE');
    _ValPur.validateRecord({
      fields: [
        { name: 'VENDOR_NAME', type: 'TEXT', required: true },
        { name: 'CONTACT_PERSON', type: 'TEXT', required: true },
        { name: 'CONTACT_PHONE', type: 'TEXT', required: true },
        { name: 'ADDRESS', type: 'TEXT', required: true },
        { name: 'VENDOR_CATEGORY', type: 'TEXT', required: true },
        { name: 'VENDOR_STATUS', type: 'ENUM', required: true, enumValues: ['ACTIVE', 'ON_HOLD', 'BLACKLISTED', 'INACTIVE'] }
      ]
    }, payload);

    var gstin = String(payload.GSTIN || '').trim().toUpperCase();
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
      throw _ErrPur.createAppError('ERR_VAL_TYPE', 'GSTIN must be a valid 15-character alphanumeric tax ID.');
    }

    var sheet = purSheet(purWb, 'VENDOR_MASTER');
    var existing = _DbPur.readSheetAsObjects(sheet).rows;
    if (gstin) {
      for (var i = 0; i < existing.length; i++) {
        if (String(existing[i].GSTIN || '').toUpperCase() === gstin) {
          throw _ErrPur.createAppError('ERR_VAL_UNIQUE_ID', 'Vendor GSTIN already registered: ' + gstin);
        }
      }
    }

    var vndId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'VND', sheet, 'VENDOR_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      VENDOR_ID: vndId,
      VENDOR_NAME: String(payload.VENDOR_NAME).trim(),
      GSTIN: gstin,
      CONTACT_PERSON: String(payload.CONTACT_PERSON).trim(),
      CONTACT_PHONE: String(payload.CONTACT_PHONE).trim(),
      CONTACT_EMAIL: String(payload.CONTACT_EMAIL || '').trim(),
      ADDRESS: String(payload.ADDRESS).trim(),
      VENDOR_CATEGORY: String(payload.VENDOR_CATEGORY).trim(),
      VENDOR_STATUS: payload.VENDOR_STATUS
    }, sec.auth.user.userId, nowIso);

    _DbPur.appendRowVerified(sheet, rec, 'VENDOR_ID');
    logPurAudit(mcWb, purWb, sec, 'VENDOR_MASTER', vndId, 'CREATE', 'Registered vendor ' + rec.VENDOR_NAME);
    return rec;
  }

  /**
   * 2. Purchase Requisitions (PR) & Items -> Submission -> Dual-Control PR_APPROVAL (BHLS-APR-00008)
   */
  function createPurchaseRequest(mcWb, purWb, ctx, payload, options) {
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_REQUESTS', 'CREATE');
    var prSheet = purSheet(purWb, 'PURCHASE_REQUESTS');
    var dup = assertIdempotent(prSheet, payload.IDEMPOTENCY_KEY);
    if (dup) { return dup; }

    var opts = options || {};
    var storeItemMap = null;
    if (opts.storeWb && opts.storeWb.getSheetByName && opts.storeWb.getSheetByName('ITEM_MASTER')) {
      storeItemMap = {};
      var stItems = _DbPur.readSheetAsObjects(opts.storeWb.getSheetByName('ITEM_MASTER')).rows;
      for (var st = 0; st < stItems.length; st++) {
        if (stItems[st].ACTIVE_STATUS === true || String(stItems[st].ACTIVE_STATUS).toUpperCase() === 'TRUE') {
          storeItemMap[stItems[st].ITEM_ID] = stItems[st];
        }
      }
    }

    _ValPur.validateRecord({
      fields: [
        { name: 'REQUEST_DATE', type: 'DATE', required: true },
        { name: 'DEPARTMENT_ID', type: 'TEXT', required: true },
        { name: 'PURPOSE', type: 'TEXT', required: true },
        { name: 'PRIORITY', type: 'ENUM', required: true, enumValues: ['LOW', 'NORMAL', 'HIGH', 'URGENT'] },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      datePairs: payload.REQUIRED_BY_DATE ? [['REQUEST_DATE', 'REQUIRED_BY_DATE']] : []
    }, payload);

    var items = Array.isArray(payload.ITEMS) ? payload.ITEMS : [];
    if (items.length === 0) {
      throw _ErrPur.createAppError('ERR_VAL_REQUIRED', 'Purchase Request requires at least one PR line item.');
    }

    var prId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PR', prSheet, 'PR_ID');
    var nowIso = new Date().toISOString();
    var prRec = withSysCols({
      PR_ID: prId,
      REQUEST_DATE: payload.REQUEST_DATE,
      REQUESTED_BY: sec.auth.user.userId,
      DEPARTMENT_ID: payload.DEPARTMENT_ID,
      PURPOSE: String(payload.PURPOSE).trim(),
      PRIORITY: payload.PRIORITY,
      PR_STATUS: 'DRAFT',
      APPROVAL_REFERENCE: '',
      REQUIRED_BY_DATE: payload.REQUIRED_BY_DATE || '',
      IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);
    _DbPur.appendRowVerified(prSheet, prRec, 'PR_ID');

    var priSheet = purSheet(purWb, 'PR_ITEMS');
    var lineRecs = [];
    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      if (storeItemMap && li.ITEM_ID && !storeItemMap[li.ITEM_ID]) {
        throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'Inactive or unknown ITEM_ID in 04_STORE (INT-007): ' + li.ITEM_ID);
      }
      _ValPur.validateRecord({
        fields: [
          { name: 'DESCRIPTION', type: 'TEXT', required: true },
          { name: 'QUANTITY', type: 'DECIMAL', required: true, min: 0.0001 },
          { name: 'UNIT_OF_MEASURE', type: 'TEXT', required: true },
          { name: 'ESTIMATED_UNIT_COST', type: 'DECIMAL', required: false, min: 0 }
        ]
      }, li);
      var priId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PRI', priSheet, 'PR_ITEM_ID');
      var lineRec = withSysCols({
        PR_ITEM_ID: priId,
        PR_ID: prId,
        ITEM_ID: li.ITEM_ID || '',
        DESCRIPTION: String(li.DESCRIPTION).trim(),
        QUANTITY: Number(li.QUANTITY),
        UNIT_OF_MEASURE: String(li.UNIT_OF_MEASURE).trim().toUpperCase(),
        ESTIMATED_UNIT_COST: li.ESTIMATED_UNIT_COST !== undefined ? Number(li.ESTIMATED_UNIT_COST) : 0
      }, sec.auth.user.userId, nowIso);
      _DbPur.appendRowVerified(priSheet, lineRec, 'PR_ITEM_ID');
      lineRecs.push(lineRec);
    }

    logPurAudit(mcWb, purWb, sec, 'PURCHASE_REQUESTS', prId, 'CREATE', 'Created PR with ' + lineRecs.length + ' items');
    return { pr: prRec, items: lineRecs };
  }

  function submitPurchaseRequest(mcWb, purWb, ctx, prId) {
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_REQUESTS', 'SUBMIT');
    var sheet = purSheet(purWb, 'PURCHASE_REQUESTS');
    var pr = findRow(_DbPur.readSheetAsObjects(sheet).rows, 'PR_ID', prId);
    if (!pr) { throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'PR not found: ' + prId); }
    _ValPur.validateStateTransition('PURCHASE_REQUESTS', pr.PR_STATUS, 'SUBMITTED');

    var nowIso = new Date().toISOString();
    var res = _DbPur.updateRowVerified(sheet, 'PR_ID', prId, {
      PR_STATUS: 'SUBMITTED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logPurAudit(mcWb, purWb, sec, 'PURCHASE_REQUESTS', prId, 'SUBMIT', 'Submitted PR for approval');
    return res.record;
  }

  function decidePurchaseRequest(mcWb, purWb, ctx, payload) {
    var sheet = purSheet(purWb, 'PURCHASE_REQUESTS');
    var pr = findRow(_DbPur.readSheetAsObjects(sheet).rows, 'PR_ID', payload.PR_ID);
    if (!pr) { throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'PR not found: ' + payload.PR_ID); }
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_REQUESTS', payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT', {
      CREATED_BY: pr.CREATED_BY, REQUESTED_BY: pr.REQUESTED_BY, RECORD_ID: pr.PR_ID
    });

    var wf = _WfPur.processDecision({
      ctx: ctx, portalId: PORTAL_ID, moduleName: 'PURCHASE_REQUESTS', workflowType: 'PR_APPROVAL',
      targetRecord: { RECORD_ID: pr.PR_ID, CREATED_BY: pr.CREATED_BY, REQUESTED_BY: pr.REQUESTED_BY },
      decision: payload.DECISION, reason: payload.REASON, amountValue: 0,
      stateEntity: 'PURCHASE_REQUESTS', fromState: pr.PR_STATUS, toState: payload.DECISION,
      users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
    });

    var appSheet = purSheet(purWb, 'PURCHASE_APPROVALS');
    var puaId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PUA', appSheet, 'PUR_APPROVAL_ID');
    var nowIso = new Date().toISOString();
    _DbPur.appendRowVerified(appSheet, withSysCols({
      PUR_APPROVAL_ID: puaId, ENTITY_TYPE: 'PR', ENTITY_ID: pr.PR_ID,
      INITIATING_USER: wf.INITIATING_USER, APPROVING_USER: wf.APPROVING_USER,
      DECISION: wf.DECISION, DECISION_TIME: wf.DECISION_TIME, REASON: wf.REASON
    }, sec.auth.user.userId, nowIso), 'PUR_APPROVAL_ID');

    var res = _DbPur.updateRowVerified(sheet, 'PR_ID', pr.PR_ID, {
      PR_STATUS: payload.DECISION, APPROVAL_REFERENCE: puaId, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logPurAudit(mcWb, purWb, sec, 'PURCHASE_REQUESTS', pr.PR_ID, payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT', 'PR ' + payload.DECISION + ' via ' + puaId);
    return res.record;
  }

  /**
   * 3. Quotations & Server-Calculated Line Totals + Comparative Statement (OMD-010 Option A)
   */
  function recordQuotation(mcWb, purWb, ctx, payload) {
    var sec = authorizePur(mcWb, ctx, 'QUOTATION_REGISTER', 'CREATE');
    _ValPur.validateRecord({
      fields: [
        { name: 'PR_ID', type: 'TEXT', required: true },
        { name: 'VENDOR_ID', type: 'TEXT', required: true },
        { name: 'VENDOR_QUOTE_REF', type: 'TEXT', required: true },
        { name: 'QUOTE_DATE', type: 'DATE', required: true }
      ],
      datePairs: payload.VALID_UNTIL ? [['QUOTE_DATE', 'VALID_UNTIL']] : []
    }, payload);

    var pr = findRow(_DbPur.readSheetAsObjects(purSheet(purWb, 'PURCHASE_REQUESTS')).rows, 'PR_ID', payload.PR_ID);
    if (!pr || (pr.PR_STATUS !== 'APPROVED' && pr.PR_STATUS !== 'PO_CREATED')) {
      throw _ErrPur.createAppError('ERR_VAL_STATE', 'Quotations require an APPROVED Purchase Request.');
    }
    var vnd = findRow(_DbPur.readSheetAsObjects(purSheet(purWb, 'VENDOR_MASTER')).rows, 'VENDOR_ID', payload.VENDOR_ID);
    if (!vnd || vnd.VENDOR_STATUS !== 'ACTIVE') {
      throw _ErrPur.createAppError('ERR_VAL_STATE', 'Vendor must be ACTIVE to submit quotations.');
    }
    if (payload.DRIVE_FILE_ID) {
      var refCheck = _FilePur.verifyDriveFileReference(payload.DRIVE_FILE_ID);
      if (refCheck.status === 'BROKEN_REF') { throw _ErrPur.createAppError('ERR_FILE_BROKEN_REF'); }
    }

    var items = Array.isArray(payload.ITEMS) ? payload.ITEMS : [];
    if (items.length === 0) { throw _ErrPur.createAppError('ERR_VAL_REQUIRED', 'Quotation requires item quotes.'); }

    var qSheet = purSheet(purWb, 'QUOTATION_REGISTER');
    var qtnId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'QTN', qSheet, 'QUOTATION_ID');
    var qiSheet = purSheet(purWb, 'QUOTATION_ITEMS');
    var nowIso = new Date().toISOString();

    var totalAmt = 0;
    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      _ValPur.validateRecord({
        fields: [
          { name: 'PR_ITEM_ID', type: 'TEXT', required: true },
          { name: 'QUANTITY', type: 'DECIMAL', required: true, min: 0.0001 },
          { name: 'UNIT_RATE', type: 'DECIMAL', required: true, min: 0 },
          { name: 'TAX_RATE', type: 'DECIMAL', required: false, min: 0, max: 100 }
        ]
      }, li);
      var lineTot = Math.round(Number(li.QUANTITY) * Number(li.UNIT_RATE) * (1 + Number(li.TAX_RATE || 0) / 100) * 100) / 100;
      totalAmt += lineTot;
      var qtiId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'QTI', qiSheet, 'QUOTATION_ITEM_ID');
      _DbPur.appendRowVerified(qiSheet, withSysCols({
        QUOTATION_ITEM_ID: qtiId, QUOTATION_ID: qtnId, PR_ITEM_ID: li.PR_ITEM_ID,
        ITEM_ID: li.ITEM_ID || '', QUANTITY: Number(li.QUANTITY), UNIT_RATE: Number(li.UNIT_RATE),
        TAX_RATE: Number(li.TAX_RATE || 0), LINE_TOTAL: lineTot
      }, sec.auth.user.userId, nowIso), 'QUOTATION_ITEM_ID');
    }

    totalAmt = Math.round(totalAmt * 100) / 100;
    var qRec = withSysCols({
      QUOTATION_ID: qtnId, PR_ID: pr.PR_ID, VENDOR_ID: vnd.VENDOR_ID,
      VENDOR_QUOTE_REF: String(payload.VENDOR_QUOTE_REF).trim(), QUOTE_DATE: payload.QUOTE_DATE,
      VALID_UNTIL: payload.VALID_UNTIL || '', TOTAL_AMOUNT: totalAmt,
      DRIVE_FILE_ID: payload.DRIVE_FILE_ID || '', QUOTE_STATUS: 'RECEIVED'
    }, sec.auth.user.userId, nowIso);
    _DbPur.appendRowVerified(qSheet, qRec, 'QUOTATION_ID');
    logPurAudit(mcWb, purWb, sec, 'QUOTATION_REGISTER', qtnId, 'CREATE', 'Quote total=' + totalAmt);
    return qRec;
  }

  function submitComparativeStatement(mcWb, purWb, ctx, payload) {
    var sec = authorizePur(mcWb, ctx, 'COMPARATIVE_STATEMENT', 'SUBMIT');
    var thresholds = resolvePurchaseThresholds(mcWb);
    _ValPur.validateRecord({
      fields: [
        { name: 'PR_ID', type: 'TEXT', required: true },
        { name: 'RECOMMENDED_QUOTATION_ID', type: 'TEXT', required: true },
        { name: 'SELECTION_JUSTIFICATION', type: 'TEXT', required: true }
      ]
    }, payload);

    var qIds = Array.isArray(payload.QUOTATION_IDS) ? payload.QUOTATION_IDS : [];
    var qRows = _DbPur.readSheetAsObjects(purSheet(purWb, 'QUOTATION_REGISTER')).rows;
    var recQuote = findRow(qRows, 'QUOTATION_ID', payload.RECOMMENDED_QUOTATION_ID);
    if (!recQuote || recQuote.PR_ID !== payload.PR_ID) {
      throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'Recommended quotation must belong to target PR_ID.');
    }
    if (qIds.indexOf(recQuote.QUOTATION_ID) === -1) { qIds.push(recQuote.QUOTATION_ID); }

    if (Number(recQuote.TOTAL_AMOUNT) > thresholds.PURCHASE_THREE_QUOTE_THRESHOLD && qIds.length < 3) {
      throw _ErrPur.createAppError(
        'ERR_VAL_RANGE',
        'OMD-010 Option A: At least 3 comparative quotations required above threshold (' + thresholds.PURCHASE_THREE_QUOTE_THRESHOLD + ').'
      );
    }

    var sheet = purSheet(purWb, 'COMPARATIVE_STATEMENT');
    var csId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CS', sheet, 'CS_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CS_ID: csId, PR_ID: payload.PR_ID, QUOTATION_IDS_JSON: JSON.stringify(qIds),
      RECOMMENDED_QUOTATION_ID: recQuote.QUOTATION_ID,
      SELECTION_JUSTIFICATION: String(payload.SELECTION_JUSTIFICATION).trim(),
      CS_STATUS: 'SUBMITTED', APPROVED_BY: ''
    }, sec.auth.user.userId, nowIso);
    _DbPur.appendRowVerified(sheet, rec, 'CS_ID');
    logPurAudit(mcWb, purWb, sec, 'COMPARATIVE_STATEMENT', csId, 'SUBMIT', 'Submitted CS with ' + qIds.length + ' quotes');
    return rec;
  }

  function approveComparativeStatement(mcWb, purWb, ctx, payload) {
    var sheet = purSheet(purWb, 'COMPARATIVE_STATEMENT');
    var cs = findRow(_DbPur.readSheetAsObjects(sheet).rows, 'CS_ID', payload.CS_ID);
    if (!cs) { throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'CS not found: ' + payload.CS_ID); }
    var sec = authorizePur(mcWb, ctx, 'COMPARATIVE_STATEMENT', payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT', {
      CREATED_BY: cs.CREATED_BY, RECORD_ID: cs.CS_ID
    });

    var recQuote = findRow(_DbPur.readSheetAsObjects(purSheet(purWb, 'QUOTATION_REGISTER')).rows, 'QUOTATION_ID', cs.RECOMMENDED_QUOTATION_ID);
    var amountVal = recQuote ? Number(recQuote.TOTAL_AMOUNT || 0) : 0;
    var thresholds = resolvePurchaseThresholds(mcWb);
    var reqRole = amountVal > thresholds.PURCHASE_TIER2_THRESHOLD ? 'BHLS-ROL-002' : 'BHLS-ROL-011';
    if (!userHoldsRoleInPortal(sec, reqRole)) {
      throw _ErrPur.createAppError('ERR_PERM_APPROVAL', 'Approver lacks required tier role (' + reqRole + ') for CS value ' + amountVal);
    }

    var wf = _WfPur.processDecision({
      ctx: ctx, portalId: PORTAL_ID, moduleName: 'COMPARATIVE_STATEMENT', workflowType: 'CS_AND_PO_APPROVAL',
      targetRecord: { RECORD_ID: cs.CS_ID, CREATED_BY: cs.CREATED_BY },
      decision: payload.DECISION, reason: payload.REASON, amountValue: amountVal,
      users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
    });

    var appSheet = purSheet(purWb, 'PURCHASE_APPROVALS');
    var puaId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PUA', appSheet, 'PUR_APPROVAL_ID');
    var nowIso = new Date().toISOString();
    _DbPur.appendRowVerified(appSheet, withSysCols({
      PUR_APPROVAL_ID: puaId, ENTITY_TYPE: 'CS', ENTITY_ID: cs.CS_ID,
      INITIATING_USER: wf.INITIATING_USER, APPROVING_USER: wf.APPROVING_USER,
      DECISION: wf.DECISION, DECISION_TIME: wf.DECISION_TIME, REASON: wf.REASON
    }, sec.auth.user.userId, nowIso), 'PUR_APPROVAL_ID');

    var res = _DbPur.updateRowVerified(sheet, 'CS_ID', cs.CS_ID, {
      CS_STATUS: payload.DECISION, APPROVED_BY: wf.APPROVING_USER, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logPurAudit(mcWb, purWb, sec, 'COMPARATIVE_STATEMENT', cs.CS_ID, payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT', 'CS ' + payload.DECISION);
    return res.record;
  }

  /**
   * 4. Purchase Orders (PO_ITEMS Server Totals), Tiered Approval (BHLS-APR-00009/00010),
   * Immutable Revisioning (Doc06 L549), Delivery Tracker & INT-008 Minimised Feed
   */
  function createPurchaseOrder(mcWb, purWb, ctx, payload) {
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_ORDERS', 'CREATE');
    var poSheet = purSheet(purWb, 'PURCHASE_ORDERS');
    var dup = assertIdempotent(poSheet, payload.IDEMPOTENCY_KEY);
    if (dup) { return dup; }

    _ValPur.validateRecord({
      fields: [
        { name: 'PR_ID', type: 'TEXT', required: true },
        { name: 'VENDOR_ID', type: 'TEXT', required: true },
        { name: 'PO_DATE', type: 'DATE', required: true },
        { name: 'EXPECTED_DELIVERY_DATE', type: 'DATE', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ],
      datePairs: [['PO_DATE', 'EXPECTED_DELIVERY_DATE']]
    }, payload);

    var prSheet = purSheet(purWb, 'PURCHASE_REQUESTS');
    var pr = findRow(_DbPur.readSheetAsObjects(prSheet).rows, 'PR_ID', payload.PR_ID);
    if (!pr || (pr.PR_STATUS !== 'APPROVED' && pr.PR_STATUS !== 'PO_CREATED') || !pr.APPROVAL_REFERENCE) {
      throw _ErrPur.createAppError('ERR_VAL_STATE', 'PO creation strictly requires an APPROVED PR with APPROVAL_REFERENCE.');
    }

    var vnd = findRow(_DbPur.readSheetAsObjects(purSheet(purWb, 'VENDOR_MASTER')).rows, 'VENDOR_ID', payload.VENDOR_ID);
    if (!vnd || vnd.VENDOR_STATUS !== 'ACTIVE') {
      throw _ErrPur.createAppError('ERR_VAL_STATE', 'Cannot create PO for inactive/blacklisted vendor.');
    }

    if (payload.CS_ID) {
      var cs = findRow(_DbPur.readSheetAsObjects(purSheet(purWb, 'COMPARATIVE_STATEMENT')).rows, 'CS_ID', payload.CS_ID);
      if (!cs || cs.CS_STATUS !== 'APPROVED') {
        throw _ErrPur.createAppError('ERR_VAL_STATE', 'Referenced CS_ID must be APPROVED.');
      }
    }

    var items = Array.isArray(payload.ITEMS) ? payload.ITEMS : [];
    if (items.length === 0) { throw _ErrPur.createAppError('ERR_VAL_REQUIRED', 'PO requires at least one line item.'); }

    var poId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PO', poSheet, 'PO_ID');
    var poiSheet = purSheet(purWb, 'PO_ITEMS');
    var nowIso = new Date().toISOString();
    var totalVal = 0;
    var poItemRecs = [];

    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      _ValPur.validateRecord({
        fields: [
          { name: 'DESCRIPTION', type: 'TEXT', required: true },
          { name: 'QUANTITY', type: 'DECIMAL', required: true, min: 0.0001 },
          { name: 'UNIT_RATE', type: 'DECIMAL', required: true, min: 0 },
          { name: 'TAX_RATE', type: 'DECIMAL', required: false, min: 0, max: 100 },
          { name: 'UNIT_OF_MEASURE', type: 'TEXT', required: true }
        ]
      }, li);
      var lineTot = Math.round(Number(li.QUANTITY) * Number(li.UNIT_RATE) * (1 + Number(li.TAX_RATE || 0) / 100) * 100) / 100;
      totalVal += lineTot;
      var poiId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'POI', poiSheet, 'PO_ITEM_ID');
      var lineRec = withSysCols({
        PO_ITEM_ID: poiId, PO_ID: poId, ITEM_ID: li.ITEM_ID || '',
        DESCRIPTION: String(li.DESCRIPTION).trim(), QUANTITY: Number(li.QUANTITY),
        UNIT_RATE: Number(li.UNIT_RATE), TAX_RATE: Number(li.TAX_RATE || 0),
        LINE_TOTAL: lineTot, UNIT_OF_MEASURE: String(li.UNIT_OF_MEASURE).trim().toUpperCase(), DELIVERED_QTY: 0
      }, sec.auth.user.userId, nowIso);
      _DbPur.appendRowVerified(poiSheet, lineRec, 'PO_ITEM_ID');
      poItemRecs.push(lineRec);
    }

    totalVal = Math.round(totalVal * 100) / 100;
    var revNo = payload.REVISION_NO !== undefined ? Number(payload.REVISION_NO) : 0;
    var poRec = withSysCols({
      PO_ID: poId, REVISION_NO: revNo, PARENT_PO_ID: payload.PARENT_PO_ID || '',
      PR_ID: pr.PR_ID, CS_ID: payload.CS_ID || '', VENDOR_ID: vnd.VENDOR_ID,
      PO_DATE: payload.PO_DATE, EXPECTED_DELIVERY_DATE: payload.EXPECTED_DELIVERY_DATE,
      TOTAL_VALUE: totalVal, PO_STATUS: payload.SUBMIT_FOR_APPROVAL === false ? 'DRAFT' : 'PENDING_APPROVAL',
      APPROVED_BY: '', APPROVED_AT: '', IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);
    _DbPur.appendRowVerified(poSheet, poRec, 'PO_ID');

    _DbPur.updateRowVerified(prSheet, 'PR_ID', pr.PR_ID, { PR_STATUS: 'PO_CREATED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId });
    logPurAudit(mcWb, purWb, sec, 'PURCHASE_ORDERS', poId, 'CREATE', 'Created PO Rev ' + revNo + ' Total=' + totalVal);
    return { po: poRec, items: poItemRecs };
  }

  function decidePurchaseOrder(mcWb, purWb, ctx, payload) {
    var sheet = purSheet(purWb, 'PURCHASE_ORDERS');
    var po = findRow(_DbPur.readSheetAsObjects(sheet).rows, 'PO_ID', payload.PO_ID);
    if (!po) { throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'PO not found: ' + payload.PO_ID); }
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_ORDERS', payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT', {
      CREATED_BY: po.CREATED_BY, RECORD_ID: po.PO_ID
    });

    var approvedState = payload.DECISION === 'APPROVED' ? 'APPROVED' : 'CANCELLED';
    _ValPur.validateStateTransition('PURCHASE_ORDERS', po.PO_STATUS, approvedState);
    var targetStatus = (payload.DECISION === 'APPROVED' && payload.ISSUE_IMMEDIATELY) ? 'ISSUED' : approvedState;
    if (targetStatus === 'ISSUED') {
      _ValPur.validateStateTransition('PURCHASE_ORDERS', 'APPROVED', 'ISSUED');
    }

    var thresholds = resolvePurchaseThresholds(mcWb);
    var totalVal = Number(po.TOTAL_VALUE || 0);
    if (totalVal > thresholds.PURCHASE_THREE_QUOTE_THRESHOLD && !po.CS_ID) {
      throw _ErrPur.createAppError('ERR_VAL_STATE', 'High-value PO above ' + thresholds.PURCHASE_THREE_QUOTE_THRESHOLD + ' requires approved CS_ID.');
    }
    var reqRole = totalVal > thresholds.PURCHASE_TIER2_THRESHOLD ? 'BHLS-ROL-002' : 'BHLS-ROL-011';
    if (!userHoldsRoleInPortal(sec, reqRole)) {
      throw _ErrPur.createAppError('ERR_PERM_APPROVAL', 'PO approval requires role ' + reqRole + ' for value ' + totalVal);
    }

    var wf = _WfPur.processDecision({
      ctx: ctx, portalId: PORTAL_ID, moduleName: 'PURCHASE_ORDERS', workflowType: 'CS_AND_PO_APPROVAL',
      targetRecord: { RECORD_ID: po.PO_ID, CREATED_BY: po.CREATED_BY },
      decision: payload.DECISION, reason: payload.REASON, amountValue: totalVal,
      users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
    });

    var appSheet = purSheet(purWb, 'PURCHASE_APPROVALS');
    var puaId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'PUA', appSheet, 'PUR_APPROVAL_ID');
    var nowIso = new Date().toISOString();
    _DbPur.appendRowVerified(appSheet, withSysCols({
      PUR_APPROVAL_ID: puaId, ENTITY_TYPE: po.REVISION_NO > 0 ? 'PO_REVISION' : 'PO', ENTITY_ID: po.PO_ID,
      INITIATING_USER: wf.INITIATING_USER, APPROVING_USER: wf.APPROVING_USER,
      DECISION: wf.DECISION, DECISION_TIME: wf.DECISION_TIME, REASON: wf.REASON
    }, sec.auth.user.userId, nowIso), 'PUR_APPROVAL_ID');

    var res = _DbPur.updateRowVerified(sheet, 'PO_ID', po.PO_ID, {
      PO_STATUS: targetStatus, APPROVED_BY: wf.APPROVING_USER, APPROVED_AT: nowIso,
      UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logPurAudit(mcWb, purWb, sec, 'PURCHASE_ORDERS', po.PO_ID, payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT', 'PO -> ' + targetStatus);
    return res.record;
  }

  /**
   * Preserves original PO snapshot immutably (SUPERSEDED) when creating Revision R(N+1) (Doc06 L549).
   */
  function revisePurchaseOrder(mcWb, purWb, ctx, payload) {
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_ORDERS', 'EDIT');
    var sheet = purSheet(purWb, 'PURCHASE_ORDERS');
    var oldPo = findRow(_DbPur.readSheetAsObjects(sheet).rows, 'PO_ID', payload.PARENT_PO_ID);
    if (!oldPo) { throw _ErrPur.createAppError('ERR_VAL_FK_INVALID', 'Parent PO not found.'); }
    _ValPur.validateStateTransition('PURCHASE_ORDERS', oldPo.PO_STATUS, 'SUPERSEDED');

    var revRes = createPurchaseOrder(mcWb, purWb, ctx, {
      PR_ID: oldPo.PR_ID, CS_ID: oldPo.CS_ID, VENDOR_ID: payload.VENDOR_ID || oldPo.VENDOR_ID,
      PO_DATE: payload.PO_DATE || oldPo.PO_DATE, EXPECTED_DELIVERY_DATE: payload.EXPECTED_DELIVERY_DATE || oldPo.EXPECTED_DELIVERY_DATE,
      REVISION_NO: Number(oldPo.REVISION_NO || 0) + 1, PARENT_PO_ID: oldPo.PO_ID,
      ITEMS: payload.ITEMS, IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    });

    var nowIso = new Date().toISOString();
    _DbPur.updateRowVerified(sheet, 'PO_ID', oldPo.PO_ID, {
      PO_STATUS: 'SUPERSEDED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logPurAudit(mcWb, purWb, sec, 'PURCHASE_ORDERS', oldPo.PO_ID, 'REVISE', 'Superseded by ' + revRes.po.PO_ID);
    return revRes;
  }

  function trackDelivery(mcWb, purWb, ctx, payload) {
    var sec = authorizePur(mcWb, ctx, 'DELIVERY_TRACKER', 'CREATE');
    _ValPur.validateRecord({
      fields: [
        { name: 'PO_ID', type: 'TEXT', required: true },
        { name: 'EXPECTED_DATE', type: 'DATE', required: true },
        { name: 'DELIVERY_STATUS', type: 'ENUM', required: true, enumValues: ['SCHEDULED', 'PARTIAL', 'RECEIVED', 'DELAYED', 'DISPUTED'] }
      ]
    }, payload);

    var poSheet = purSheet(purWb, 'PURCHASE_ORDERS');
    var po = findRow(_DbPur.readSheetAsObjects(poSheet).rows, 'PO_ID', payload.PO_ID);
    if (!po || (po.PO_STATUS !== 'APPROVED' && po.PO_STATUS !== 'ISSUED' && po.PO_STATUS !== 'PARTIAL_DELIVERED')) {
      throw _ErrPur.createAppError('ERR_VAL_STATE', 'Delivery tracking requires APPROVED/ISSUED PO.');
    }

    var dlvSheet = purSheet(purWb, 'DELIVERY_TRACKER');
    var dlvId = _IdPur.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DLV', dlvSheet, 'DELIVERY_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DELIVERY_ID: dlvId, PO_ID: po.PO_ID, EXPECTED_DATE: payload.EXPECTED_DATE,
      ACTUAL_DATE: payload.ACTUAL_DATE || '', GATE_INWARD_ID: payload.GATE_INWARD_ID || '',
      STORE_RECEIPT_ID: payload.STORE_RECEIPT_ID || '', DELIVERY_STATUS: payload.DELIVERY_STATUS
    }, sec.auth.user.userId, nowIso);
    _DbPur.appendRowVerified(dlvSheet, rec, 'DELIVERY_ID');

    if (payload.DELIVERY_STATUS === 'RECEIVED' || payload.DELIVERY_STATUS === 'PARTIAL') {
      _DbPur.updateRowVerified(poSheet, 'PO_ID', po.PO_ID, {
        PO_STATUS: payload.DELIVERY_STATUS === 'RECEIVED' ? 'DELIVERED' : 'PARTIAL_DELIVERED',
        UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
      });
    }
    logPurAudit(mcWb, purWb, sec, 'DELIVERY_TRACKER', dlvId, 'UPDATE', 'Delivery ' + payload.DELIVERY_STATUS + ' for ' + po.PO_ID);
    return rec;
  }

  /**
   * INT-008 Minimised Approved PO Feed -> 04_STORE (strictly omits commercial quotes/CS).
   */
  function exportApprovedPoFeedForStore(mcWb, purWb, ctx) {
    authorizePur(mcWb, ctx, 'PURCHASE_ORDERS', 'EXPORT');
    var pos = _DbPur.readSheetAsObjects(purSheet(purWb, 'PURCHASE_ORDERS')).rows;
    var items = _DbPur.readSheetAsObjects(purSheet(purWb, 'PO_ITEMS')).rows;
    var out = [];
    for (var i = 0; i < pos.length; i++) {
      var p = pos[i];
      if (p.PO_STATUS === 'APPROVED' || p.PO_STATUS === 'ISSUED' || p.PO_STATUS === 'PARTIAL_DELIVERED') {
        var lines = [];
        for (var j = 0; j < items.length; j++) {
          if (items[j].PO_ID === p.PO_ID) {
            lines.push({ ITEM_ID: items[j].ITEM_ID, DESCRIPTION: items[j].DESCRIPTION, QUANTITY: items[j].QUANTITY, UNIT_OF_MEASURE: items[j].UNIT_OF_MEASURE });
          }
        }
        out.push({ PO_ID: p.PO_ID, VENDOR_ID: p.VENDOR_ID, EXPECTED_DELIVERY_DATE: p.EXPECTED_DELIVERY_DATE, ITEMS: lines });
      }
    }
    return { interfaceId: 'INT-008', exportedAt: new Date().toISOString(), orders: out };
  }

  function getPurchaseSummary(mcWb, purWb, ctx) {
    var sec = authorizePur(mcWb, ctx, 'PURCHASE_REQUESTS', 'VIEW');
    var prs = _DbPur.readSheetAsObjects(purSheet(purWb, 'PURCHASE_REQUESTS')).rows;
    var pos = _DbPur.readSheetAsObjects(purSheet(purWb, 'PURCHASE_ORDERS')).rows;
    var vnds = _DbPur.readSheetAsObjects(purSheet(purWb, 'VENDOR_MASTER')).rows;

    var openPrs = 0;
    for (var i = 0; i < prs.length; i++) {
      if (prs[i].PR_STATUS === 'DRAFT' || prs[i].PR_STATUS === 'SUBMITTED') { openPrs += 1; }
    }
    var pendingPos = 0;
    var approvedPoValue = 0;
    for (var p = 0; p < pos.length; p++) {
      if (pos[p].PO_STATUS === 'PENDING_APPROVAL') { pendingPos += 1; }
      if (pos[p].PO_STATUS === 'APPROVED' || pos[p].PO_STATUS === 'ISSUED' || pos[p].PO_STATUS === 'DELIVERED') {
        approvedPoValue += Number(pos[p].TOTAL_VALUE || 0);
      }
    }

    return {
      portalCode: '05_PURCHASE',
      user: sec.auth.user,
      refreshedAt: new Date().toISOString(),
      metrics: {
        activeVendors: vnds.length,
        openPrs: openPrs,
        pendingPoApprovals: pendingPos,
        approvedPoValue: Math.round(approvedPoValue * 100) / 100
      }
    };
  }

  function createBackupManifest(mcWb, purWb, ctx, snapshotFileId) {
    authorizePur(mcWb, ctx, 'PURCHASE_ORDERS', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_PurSch.PURCHASE_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = purWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpPur.buildBackupManifest('05_PURCHASE', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    resolvePurchaseThresholds: resolvePurchaseThresholds,
    createVendor: createVendor,
    createPurchaseRequest: createPurchaseRequest,
    submitPurchaseRequest: submitPurchaseRequest,
    decidePurchaseRequest: decidePurchaseRequest,
    recordQuotation: recordQuotation,
    submitComparativeStatement: submitComparativeStatement,
    approveComparativeStatement: approveComparativeStatement,
    createPurchaseOrder: createPurchaseOrder,
    decidePurchaseOrder: decidePurchaseOrder,
    revisePurchaseOrder: revisePurchaseOrder,
    trackDelivery: trackDelivery,
    exportApprovedPoFeedForStore: exportApprovedPoFeedForStore,
    getPurchaseSummary: getPurchaseSummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PurchaseService: PurchaseService };
}
