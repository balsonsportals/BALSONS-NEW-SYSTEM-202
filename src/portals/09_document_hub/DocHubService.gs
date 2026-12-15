/**
 * DocHubService — Portal 09 (09_DOCUMENT_HUB) Controlled Document Lifecycle & INT-013 Reference Engine
 * Implements configurable 11-category taxonomy (OMD-011 Option A), immutable revision history,
 * dual-control document release (BHLS-APR-00014), broken Drive link verification/flagging (Doc06 L723),
 * expiry reminder scanning, ZERO auto-Drive ACL mutations (AUTO_DRIVE_PERMISSIONS=OFF), and INT-013 lookup.
 */

var _ErrDh = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbDh = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdDh = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccDh = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValDh = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _WfDh = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _FileDh = typeof FileService !== 'undefined' ? FileService : require('../../core/FileService.gs').FileService;
var _BkpDh = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _DhSch = typeof DocHubSchema !== 'undefined' ? DocHubSchema : require('./DocHubSchema.gs').DocHubSchema;

var DocHubService = (function () {
  var PORTAL_ID = 'PORTAL_09';
  var SCHEMA_VER = '1.0.0';

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrDh.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name); }
    return sh;
  }

  function dhSheet(docWb, name) {
    var sh = docWb && typeof docWb.getSheetByName === 'function' ? docWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrDh.createAppError('ERR_SYS_CONFIG', 'Missing 09_DOCUMENT_HUB sheet: ' + name); }
    return sh;
  }

  function authorizeDh(mcWb, ctx, moduleName, action, targetRecord) {
    var tables = {
      users: _DbDh.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbDh.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbDh.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbDh.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbDh.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccDh.authorize({
      ctx: ctx, portalId: PORTAL_ID, moduleName: moduleName, action: action, targetRecord: targetRecord,
      users: tables.users, accessGroups: tables.accessGroups, groupMembers: tables.groupMembers,
      permissions: tables.permissions, auditSink: auditSheet
    });
    return { auth: auth, tables: tables, auditSheet: auditSheet };
  }

  function withSysCols(row, userId, nowIso) {
    return Object.assign({}, row, {
      RECORD_STATUS: row.RECORD_STATUS || 'ACTIVE',
      CREATED_AT: row.CREATED_AT || nowIso, CREATED_BY: row.CREATED_BY || userId,
      UPDATED_AT: nowIso, UPDATED_BY: userId, SOURCE_PORTAL: PORTAL_ID, SCHEMA_VERSION: SCHEMA_VER
    });
  }

  function logDocAudit(mcWb, docWb, sec, docId, action, summary, corrId) {
    var sheet = dhSheet(docWb, 'DOCUMENT_AUDIT');
    var dauId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DAU', sheet, 'DOC_AUDIT_ID');
    _DbDh.appendRowVerified(sheet, {
      DOC_AUDIT_ID: dauId, EVENT_TIME: new Date().toISOString(), USER_ID: sec.auth.user.userId,
      DOCUMENT_ID: docId || 'N/A', ACTION: action, SUMMARY: String(summary || ''),
      CORRELATION_ID: corrId || _ErrDh.createCorrelationId()
    }, 'DOC_AUDIT_ID');
    return dauId;
  }

  function findRow(rows, keyCol, keyVal) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][keyCol]) === String(keyVal)) { return rows[i]; }
    }
    return null;
  }

  function createDocumentCategory(mcWb, docWb, ctx, payload) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_CATEGORIES', 'CREATE');
    _ValDh.validateRecord({
      fields: [
        { name: 'CATEGORY_CODE', type: 'TEXT', required: true },
        { name: 'CATEGORY_NAME', type: 'TEXT', required: true },
        { name: 'DEFAULT_CLASSIFICATION', type: 'ENUM', required: true, enumValues: ['PUBLIC INTERNAL', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'] },
        { name: 'TARGET_DRIVE_SUBFOLDER', type: 'TEXT', required: true },
        { name: 'ACTIVE', type: 'BOOLEAN', required: true }
      ]
    }, payload);

    var sheet = dhSheet(docWb, 'DOCUMENT_CATEGORIES');
    var code = String(payload.CATEGORY_CODE).trim().toUpperCase();
    var existing = _DbDh.readSheetAsObjects(sheet).rows;
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].CATEGORY_CODE || '').toUpperCase() === code) {
        throw _ErrDh.createAppError('ERR_VAL_UNIQUE_ID', 'Duplicate category code: ' + code);
      }
    }

    var dctId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DCT', sheet, 'DOC_CAT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DOC_CAT_ID: dctId, CATEGORY_CODE: code, CATEGORY_NAME: String(payload.CATEGORY_NAME).trim(),
      DEFAULT_CLASSIFICATION: payload.DEFAULT_CLASSIFICATION,
      TARGET_DRIVE_SUBFOLDER: String(payload.TARGET_DRIVE_SUBFOLDER).trim(),
      ACTIVE: payload.ACTIVE === true || String(payload.ACTIVE).toUpperCase() === 'TRUE'
    }, sec.auth.user.userId, nowIso);
    _DbDh.appendRowVerified(sheet, rec, 'DOC_CAT_ID');
    return rec;
  }

  function registerDocument(mcWb, docWb, ctx, payload) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_REGISTER', 'CREATE');
    _ValDh.validateRecord({
      fields: [
        { name: 'DOCUMENT_TITLE', type: 'TEXT', required: true },
        { name: 'DOCUMENT_CATEGORY', type: 'TEXT', required: true },
        { name: 'OWNER_DEPARTMENT', type: 'TEXT', required: true },
        { name: 'CURRENT_REVISION', type: 'TEXT', required: true },
        { name: 'ACCESS_CLASSIFICATION', type: 'ENUM', required: true, enumValues: ['PUBLIC INTERNAL', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'] },
        { name: 'DRIVE_FILE_ID', type: 'TEXT', required: false },
        { name: 'ISSUE_DATE', type: 'DATE', required: false },
        { name: 'REVIEW_DATE', type: 'DATE', required: false }
      ],
      datePairs: (payload.ISSUE_DATE && payload.REVIEW_DATE) ? [['ISSUE_DATE', 'REVIEW_DATE']] : []
    }, payload);

    var cat = findRow(_DbDh.readSheetAsObjects(dhSheet(docWb, 'DOCUMENT_CATEGORIES')).rows, 'DOC_CAT_ID', payload.DOCUMENT_CATEGORY);
    if (!cat || cat.ACTIVE !== true) {
      throw _ErrDh.createAppError('ERR_VAL_FK_INVALID', 'Invalid or inactive DOCUMENT_CATEGORY.');
    }

    var linkHealth = 'UNCHECKED';
    if (payload.DRIVE_FILE_ID) {
      var refCheck = _FileDh.verifyDriveFileReference(payload.DRIVE_FILE_ID);
      if (refCheck.status === 'BROKEN_REF') { throw _ErrDh.createAppError('ERR_FILE_BROKEN_REF'); }
      linkHealth = 'VERIFIED';
    }

    var regSheet = dhSheet(docWb, 'DOCUMENT_REGISTER');
    var docId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DOC', regSheet, 'DOCUMENT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DOCUMENT_ID: docId, DOCUMENT_TITLE: String(payload.DOCUMENT_TITLE).trim(),
      DOCUMENT_CATEGORY: cat.DOC_CAT_ID, OWNER_DEPARTMENT: payload.OWNER_DEPARTMENT,
      DOCUMENT_OWNER: payload.DOCUMENT_OWNER || sec.auth.user.userId,
      CURRENT_REVISION: String(payload.CURRENT_REVISION).trim(),
      DOCUMENT_STATUS: payload.SUBMIT_FOR_REVIEW ? 'IN_REVIEW' : 'DRAFT',
      DRIVE_FILE_ID: payload.DRIVE_FILE_ID || '', ISSUE_DATE: payload.ISSUE_DATE || '',
      REVIEW_DATE: payload.REVIEW_DATE || '', ACCESS_CLASSIFICATION: payload.ACCESS_CLASSIFICATION,
      SUPERSEDED_BY_DOC_ID: '', LINK_HEALTH_STATUS: linkHealth
    }, sec.auth.user.userId, nowIso);
    _DbDh.appendRowVerified(regSheet, rec, 'DOCUMENT_ID');

    if (payload.DRIVE_FILE_ID) {
      var revSheet = dhSheet(docWb, 'DOCUMENT_REVISIONS');
      var drvId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DRV', revSheet, 'DOC_REV_ID');
      _DbDh.appendRowVerified(revSheet, withSysCols({
        DOC_REV_ID: drvId, DOCUMENT_ID: docId, REVISION_NUMBER: rec.CURRENT_REVISION,
        DRIVE_FILE_ID: payload.DRIVE_FILE_ID, CHANGE_SUMMARY: String(payload.CHANGE_SUMMARY || 'Initial upload'),
        UPLOADED_BY: sec.auth.user.userId, UPLOADED_AT: nowIso, REV_STATUS: 'DRAFT'
      }, sec.auth.user.userId, nowIso), 'DOC_REV_ID');
    }

    if (payload.REVIEW_DATE) {
      var expSheet = dhSheet(docWb, 'DOCUMENT_EXPIRY');
      var dexId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DEX', expSheet, 'EXPIRY_TRACK_ID');
      _DbDh.appendRowVerified(expSheet, withSysCols({
        EXPIRY_TRACK_ID: dexId, DOCUMENT_ID: docId, EXPIRY_DATE: payload.REVIEW_DATE,
        REMINDER_DAYS_BEFORE: Number(payload.REMINDER_DAYS_BEFORE || 30), EXPIRY_STATUS: 'VALID', NOTIFIED_AT: ''
      }, sec.auth.user.userId, nowIso), 'EXPIRY_TRACK_ID');
    }

    logDocAudit(mcWb, docWb, sec, docId, 'CREATE', 'Registered document ' + rec.DOCUMENT_TITLE + ' (' + rec.CURRENT_REVISION + ')');
    return rec;
  }

  function addDocumentRevision(mcWb, docWb, ctx, payload) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_REVISIONS', 'CREATE');
    _ValDh.validateRecord({
      fields: [
        { name: 'DOCUMENT_ID', type: 'TEXT', required: true },
        { name: 'REVISION_NUMBER', type: 'TEXT', required: true },
        { name: 'DRIVE_FILE_ID', type: 'TEXT', required: true },
        { name: 'CHANGE_SUMMARY', type: 'TEXT', required: true }
      ]
    }, payload);

    var regSheet = dhSheet(docWb, 'DOCUMENT_REGISTER');
    var doc = findRow(_DbDh.readSheetAsObjects(regSheet).rows, 'DOCUMENT_ID', payload.DOCUMENT_ID);
    if (!doc || doc.DOCUMENT_STATUS === 'ARCHIVED') {
      throw _ErrDh.createAppError('ERR_VAL_STATE', 'Document not found or ARCHIVED.');
    }
    if (_FileDh.verifyDriveFileReference(payload.DRIVE_FILE_ID).status === 'BROKEN_REF') {
      throw _ErrDh.createAppError('ERR_FILE_BROKEN_REF');
    }

    var revSheet = dhSheet(docWb, 'DOCUMENT_REVISIONS');
    var revs = _DbDh.readSheetAsObjects(revSheet).rows;
    var revNum = String(payload.REVISION_NUMBER).trim();
    for (var i = 0; i < revs.length; i++) {
      if (revs[i].DOCUMENT_ID === doc.DOCUMENT_ID && String(revs[i].REVISION_NUMBER) === revNum) {
        throw _ErrDh.createAppError('ERR_VAL_UNIQUE_ID', 'Revision number already exists for document (revisions are immutable): ' + revNum);
      }
    }

    // Mark prior approved revisions SUPERSEDED without deleting historical rows
    var nowIso = new Date().toISOString();
    for (var j = 0; j < revs.length; j++) {
      if (revs[j].DOCUMENT_ID === doc.DOCUMENT_ID && revs[j].REV_STATUS === 'APPROVED') {
        _DbDh.updateRowVerified(revSheet, 'DOC_REV_ID', revs[j].DOC_REV_ID, {
          REV_STATUS: 'SUPERSEDED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
        });
      }
    }

    var drvId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DRV', revSheet, 'DOC_REV_ID');
    var revRec = withSysCols({
      DOC_REV_ID: drvId, DOCUMENT_ID: doc.DOCUMENT_ID, REVISION_NUMBER: revNum,
      DRIVE_FILE_ID: payload.DRIVE_FILE_ID, CHANGE_SUMMARY: String(payload.CHANGE_SUMMARY).trim(),
      UPLOADED_BY: sec.auth.user.userId, UPLOADED_AT: nowIso, REV_STATUS: 'DRAFT'
    }, sec.auth.user.userId, nowIso);
    _DbDh.appendRowVerified(revSheet, revRec, 'DOC_REV_ID');

    _DbDh.updateRowVerified(regSheet, 'DOCUMENT_ID', doc.DOCUMENT_ID, {
      CURRENT_REVISION: revNum, DRIVE_FILE_ID: payload.DRIVE_FILE_ID,
      DOCUMENT_STATUS: 'IN_REVIEW', LINK_HEALTH_STATUS: 'VERIFIED',
      UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    logDocAudit(mcWb, docWb, sec, doc.DOCUMENT_ID, 'REVISE', 'Added revision ' + revNum);
    return revRec;
  }

  function approveReleaseDocument(mcWb, docWb, ctx, payload) {
    var regSheet = dhSheet(docWb, 'DOCUMENT_REGISTER');
    var doc = findRow(_DbDh.readSheetAsObjects(regSheet).rows, 'DOCUMENT_ID', payload.DOCUMENT_ID);
    if (!doc) { throw _ErrDh.createAppError('ERR_VAL_FK_INVALID', 'Document not found.'); }
    var action = payload.DECISION === 'APPROVED' ? 'APPROVE' : 'REJECT';
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_REGISTER', action, { CREATED_BY: doc.CREATED_BY, RECORD_ID: doc.DOCUMENT_ID });

    var wf = _WfDh.processDecision({
      ctx: ctx, portalId: PORTAL_ID, moduleName: 'DOCUMENT_REGISTER', workflowType: 'DOCUMENT_RELEASE',
      targetRecord: { RECORD_ID: doc.DOCUMENT_ID, CREATED_BY: doc.CREATED_BY },
      decision: payload.DECISION, reason: payload.REASON || 'Release review', amountValue: 0,
      users: sec.tables.users, accessGroups: sec.tables.accessGroups, groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions, approvalMatrix: sec.tables.approvalMatrix, auditSink: sec.auditSheet
    });

    var appSheet = dhSheet(docWb, 'DOCUMENT_APPROVALS');
    var dapId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DAP', appSheet, 'DOC_APPROVAL_ID');
    var nowIso = new Date().toISOString();
    _DbDh.appendRowVerified(appSheet, withSysCols({
      DOC_APPROVAL_ID: dapId, DOCUMENT_ID: doc.DOCUMENT_ID, REVISION_NUMBER: doc.CURRENT_REVISION,
      INITIATING_USER: wf.INITIATING_USER, APPROVING_USER: wf.APPROVING_USER,
      DECISION: wf.DECISION, DECISION_TIME: wf.DECISION_TIME, REASON: wf.REASON
    }, sec.auth.user.userId, nowIso), 'DOC_APPROVAL_ID');

    var nextStatus = payload.DECISION === 'APPROVED' ? 'APPROVED_ACTIVE' : 'DRAFT';
    var res = _DbDh.updateRowVerified(regSheet, 'DOCUMENT_ID', doc.DOCUMENT_ID, {
      DOCUMENT_STATUS: nextStatus, ISSUE_DATE: payload.DECISION === 'APPROVED' ? nowIso.slice(0, 10) : doc.ISSUE_DATE,
      UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
    });
    if (payload.DECISION === 'APPROVED') {
      var revSheet = dhSheet(docWb, 'DOCUMENT_REVISIONS');
      var revs = _DbDh.readSheetAsObjects(revSheet).rows;
      for (var i = 0; i < revs.length; i++) {
        if (revs[i].DOCUMENT_ID === doc.DOCUMENT_ID && revs[i].REVISION_NUMBER === doc.CURRENT_REVISION) {
          _DbDh.updateRowVerified(revSheet, 'DOC_REV_ID', revs[i].DOC_REV_ID, { REV_STATUS: 'APPROVED', UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId });
        }
      }
    }
    logDocAudit(mcWb, docWb, sec, doc.DOCUMENT_ID, payload.DECISION === 'APPROVED' ? 'APPROVE' : 'SUPERSEDE', 'Document -> ' + nextStatus);
    return res.record;
  }

  function grantDocumentAccess(mcWb, docWb, ctx, payload) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_ACCESS', 'CREATE');
    var sheet = dhSheet(docWb, 'DOCUMENT_ACCESS');
    var dacId = _IdDh.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DAC', sheet, 'DOC_ACCESS_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      DOC_ACCESS_ID: dacId, DOCUMENT_ID: payload.DOCUMENT_ID, GROUP_OR_ROLE_ID: payload.GROUP_OR_ROLE_ID,
      CAN_VIEW: payload.CAN_VIEW === true, CAN_DOWNLOAD: payload.CAN_DOWNLOAD === true, CAN_REVISE: payload.CAN_REVISE === true
    }, sec.auth.user.userId, nowIso);
    _DbDh.appendRowVerified(sheet, rec, 'DOC_ACCESS_ID');
    return rec;
  }

  function auditDriveLinkHealth(mcWb, docWb, ctx) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_REGISTER', 'EDIT');
    var regSheet = dhSheet(docWb, 'DOCUMENT_REGISTER');
    var rows = _DbDh.readSheetAsObjects(regSheet).rows;
    var broken = [], verified = 0;
    var nowIso = new Date().toISOString();
    for (var i = 0; i < rows.length; i++) {
      var d = rows[i];
      if (!d.DRIVE_FILE_ID) { continue; }
      var st = _FileDh.verifyDriveFileReference(d.DRIVE_FILE_ID).status;
      _DbDh.updateRowVerified(regSheet, 'DOCUMENT_ID', d.DOCUMENT_ID, {
        LINK_HEALTH_STATUS: st, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
      });
      if (st === 'BROKEN_REF') {
        broken.push(d.DOCUMENT_ID);
        logDocAudit(mcWb, docWb, sec, d.DOCUMENT_ID, 'BROKEN_LINK_FLAG', 'Drive reference unavailable for ' + d.DOCUMENT_ID);
      } else {
        verified++;
      }
    }
    return { verifiedCount: verified, brokenDocIds: broken };
  }

  function scanExpiringDocuments(mcWb, docWb, ctx, asOfDateYmd) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_EXPIRY', 'EDIT');
    var sheet = dhSheet(docWb, 'DOCUMENT_EXPIRY');
    var rows = _DbDh.readSheetAsObjects(sheet).rows;
    var refMs = Date.parse(asOfDateYmd || new Date().toISOString().slice(0, 10));
    var nowIso = new Date().toISOString();
    var alerts = [];
    for (var i = 0; i < rows.length; i++) {
      var e = rows[i];
      if (e.EXPIRY_STATUS === 'RENEWED') { continue; }
      var expMs = Date.parse(e.EXPIRY_DATE);
      var daysLeft = Math.floor((expMs - refMs) / 86400000);
      var status = daysLeft < 0 ? 'EXPIRED' : (daysLeft <= Number(e.REMINDER_DAYS_BEFORE || 30) ? 'EXPIRING_SOON' : 'VALID');
      if (status !== e.EXPIRY_STATUS) {
        _DbDh.updateRowVerified(sheet, 'EXPIRY_TRACK_ID', e.EXPIRY_TRACK_ID, {
          EXPIRY_STATUS: status, NOTIFIED_AT: nowIso, UPDATED_AT: nowIso, UPDATED_BY: sec.auth.user.userId
        });
      }
      if (status === 'EXPIRED' || status === 'EXPIRING_SOON') {
        alerts.push({ DOCUMENT_ID: e.DOCUMENT_ID, EXPIRY_STATUS: status, DAYS_LEFT: daysLeft });
      }
    }
    return alerts;
  }

  /**
   * INT-013 Live Controlled Document Metadata Verification across 00-08 portals.
   */
  function lookupControlledDocument(mcWb, docWb, ctx, documentId) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_REGISTER', 'VIEW');
    var doc = findRow(_DbDh.readSheetAsObjects(dhSheet(docWb, 'DOCUMENT_REGISTER')).rows, 'DOCUMENT_ID', documentId);
    if (!doc) { throw _ErrDh.createAppError('ERR_VAL_FK_INVALID', 'Document not found: ' + documentId); }
    var refStatus = doc.DRIVE_FILE_ID ? _FileDh.verifyDriveFileReference(doc.DRIVE_FILE_ID).status : doc.LINK_HEALTH_STATUS;
    if (refStatus === 'BROKEN_REF') {
      logDocAudit(mcWb, docWb, sec, doc.DOCUMENT_ID, 'BROKEN_LINK_FLAG', 'INT-013 blocked broken file reference');
      throw _ErrDh.createAppError('ERR_FILE_BROKEN_REF');
    }
    return {
      interfaceId: 'INT-013', DOCUMENT_ID: doc.DOCUMENT_ID, DOCUMENT_TITLE: doc.DOCUMENT_TITLE,
      CURRENT_REVISION: doc.CURRENT_REVISION, DOCUMENT_STATUS: doc.DOCUMENT_STATUS,
      ACCESS_CLASSIFICATION: doc.ACCESS_CLASSIFICATION, LINK_HEALTH_STATUS: refStatus
    };
  }

  function getDocHubSummary(mcWb, docWb, ctx) {
    var sec = authorizeDh(mcWb, ctx, 'DOCUMENT_REGISTER', 'VIEW');
    var docs = _DbDh.readSheetAsObjects(dhSheet(docWb, 'DOCUMENT_REGISTER')).rows;
    var activeDocs = 0, brokenDocs = 0;
    for (var i = 0; i < docs.length; i++) {
      if (docs[i].DOCUMENT_STATUS === 'APPROVED_ACTIVE') { activeDocs++; }
      if (docs[i].LINK_HEALTH_STATUS === 'BROKEN_REF') { brokenDocs++; }
    }
    return {
      portalCode: '09_DOCUMENT_HUB', user: sec.auth.user, refreshedAt: new Date().toISOString(),
      metrics: { totalDocuments: docs.length, approvedActive: activeDocs, brokenRefs: brokenDocs }
    };
  }

  function createBackupManifest(mcWb, docWb, ctx, snapshotFileId) {
    authorizeDh(mcWb, ctx, 'DOCUMENT_REGISTER', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_DhSch.DOCHUB_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = docWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpDh.buildBackupManifest('09_DOCUMENT_HUB', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    createDocumentCategory: createDocumentCategory,
    registerDocument: registerDocument,
    addDocumentRevision: addDocumentRevision,
    approveReleaseDocument: approveReleaseDocument,
    grantDocumentAccess: grantDocumentAccess,
    auditDriveLinkHealth: auditDriveLinkHealth,
    scanExpiringDocuments: scanExpiringDocuments,
    lookupControlledDocument: lookupControlledDocument,
    getDocHubSummary: getDocHubSummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DocHubService: DocHubService };
}
