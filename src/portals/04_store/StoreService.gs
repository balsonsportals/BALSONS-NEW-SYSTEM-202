/**
 * StoreService — Portal 04 (04_STORE) Inventory, Tools & Material Custody Service
 * Implements OMD-007 Option A (preserving approved legacy Store category/item codes cleanly
 * + strict zero-negative-stock blocking everywhere), UOM enforcement, dual-control
 * adjustments (BHLS-APR-00007), fail-closed employee checks (INT-004), mandatory tool
 * return inspection, reconciliation calculation, Purchase != Store isolation, and audits.
 */

var _ErrSt = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbSt = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdSt = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccSt = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValSt = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _WfSt = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _BkpSt = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _StSch = typeof StoreSchema !== 'undefined' ? StoreSchema : require('./StoreSchema.gs').StoreSchema;

var StoreService = (function () {
  var PORTAL_ID = 'PORTAL_04';
  var SCHEMA_VER = '1.0.0';
  var DEFAULT_UOMS = { NOS: true, KG: true, MTR: true, LTR: true, SET: true, PAIR: true };

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrSt.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name);
    }
    return sh;
  }

  function storeSheet(storeWb, name) {
    var sh = storeWb && typeof storeWb.getSheetByName === 'function' ? storeWb.getSheetByName(name) : null;
    if (!sh) {
      throw _ErrSt.createAppError('ERR_SYS_CONFIG', 'Missing 04_STORE sheet: ' + name);
    }
    return sh;
  }

  function loadMcAuthTables(mcWb) {
    return {
      users: _DbSt.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbSt.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbSt.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbSt.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows,
      approvalMatrix: _DbSt.readSheetAsObjects(mcSheet(mcWb, 'APPROVAL_MATRIX')).rows
    };
  }

  function authorizeStore(mcWb, ctx, moduleName, action, targetRecord, allowPurchaseFeed) {
    var tables = loadMcAuthTables(mcWb);
    var auditSheet = mcSheet(mcWb, 'AUDIT_LOG');
    var auth = _AccSt.authorize({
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

    // Purchase Manager strictly blocked from Store custody/adjustments/ledger mutations
    if (!allowPurchaseFeed && auth.groups.groupCodes.GRP_PURCHASE && !auth.groups.groupCodes.GRP_ADMIN) {
      throw _ErrSt.createAppError('ERR_PERM_SEGREGATION_VIOLATION', 'Purchase personnel are barred from Store custody or stock adjustments.');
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

  function logStoreAudit(mcWb, storeWb, sec, entityName, recordId, action, summary, corrId) {
    var cid = corrId || _ErrSt.createCorrelationId();
    var sauSheet = storeSheet(storeWb, 'STORE_AUDIT');
    var sauId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'SAU', sauSheet, 'STORE_AUDIT_ID');
    _DbSt.appendRowVerified(sauSheet, {
      STORE_AUDIT_ID: sauId,
      EVENT_TIME: new Date().toISOString(),
      USER_ID: sec.auth.user.userId,
      ENTITY_NAME: entityName,
      RECORD_ID: recordId,
      ACTION: action,
      DELTA_SUMMARY: String(summary || ''),
      CORRELATION_ID: cid
    }, 'STORE_AUDIT_ID');
    return sauId;
  }

  function findRow(rows, keyCol, keyVal) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][keyCol]) === String(keyVal)) { return rows[i]; }
    }
    return null;
  }

  function assertIdempotent(sheet, idempKey, pkCol) {
    if (!idempKey) { return null; }
    var rows = _DbSt.readSheetAsObjects(sheet).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].IDEMPOTENCY_KEY || '') === String(idempKey)) {
        return rows[i];
      }
    }
    return null;
  }

  function resolveActiveEntity(storeWb, sheetName, pkCol, pkVal, activeCol, label) {
    var rows = _DbSt.readSheetAsObjects(storeSheet(storeWb, sheetName)).rows;
    var found = findRow(rows, pkCol, pkVal);
    if (!found) {
      throw _ErrSt.createAppError('ERR_VAL_FK_INVALID', label + ' not found: ' + pkVal);
    }
    if (activeCol && found[activeCol] !== true && String(found[activeCol]).toUpperCase() !== 'TRUE') {
      throw _ErrSt.createAppError('ERR_VAL_STATE', label + ' is inactive: ' + pkVal);
    }
    return found;
  }

  function isAllowedUom(mcWb, uom) {
    var clean = String(uom || '').trim().toUpperCase();
    var lkpRows = _DbSt.readSheetAsObjects(mcSheet(mcWb, 'LOOKUP_MASTER')).rows;
    var customUoms = {};
    var hasCustom = false;
    for (var i = 0; i < lkpRows.length; i++) {
      if (String(lkpRows[i].DOMAIN || '').toUpperCase() === 'UNIT_OF_MEASURE' && lkpRows[i].ACTIVE !== false) {
        hasCustom = true;
        customUoms[String(lkpRows[i].CODE || '').trim().toUpperCase()] = true;
      }
    }
    if (hasCustom) {
      return Boolean(customUoms[clean]);
    }
    return Boolean(DEFAULT_UOMS[clean]);
  }

  /**
   * INT-004 fail-closed HR active employee verification.
   */
  function verifyHrEmployee(empId, options) {
    var cleanId = String(empId || '').trim();
    if (!cleanId) {
      throw _ErrSt.createAppError('ERR_VAL_REQUIRED', 'Employee ID is required.');
    }
    var opts = options || {};
    var empRows = null;
    if (Array.isArray(opts.hrEmployees)) {
      empRows = opts.hrEmployees;
    } else if (opts.hrWb && typeof opts.hrWb.getSheetByName === 'function') {
      var empSheet = opts.hrWb.getSheetByName('EMPLOYEE_MASTER');
      if (empSheet) { empRows = _DbSt.readSheetAsObjects(empSheet).rows; }
    }

    if (empRows) {
      var match = findRow(empRows, 'EMPLOYEE_ID', cleanId);
      if (!match || String(match.EMPLOYMENT_STATUS || '').toUpperCase() !== 'ACTIVE') {
        throw _ErrSt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Employee unavailable or not ACTIVE in authoritative 02_HR source: ' + cleanId);
      }
      return match;
    }

    if (opts.requireLiveHr === true) {
      throw _ErrSt.createAppError('ERR_SYNC_SOURCE_UNVERIFIED', 'Authoritative 02_HR worker lookup source required for INT-004.');
    }
    if (!/^BHLS-EMP-\d+$/.test(cleanId)) {
      throw _ErrSt.createAppError('ERR_VAL_FK_INVALID', 'Invalid BHLS employee reference format: ' + cleanId);
    }
    return null;
  }

  /**
   * Derived Stock Ledger Engine (Phase_2/05 §3 formula, zero editable balance cell).
   * Balance(item, loc) = Opening + Receipts + UsableReturns - Issues + ActiveApprovedAdjustments
   */
  function computeLedgerBalance(storeWb, itemId, locationId) {
    function matchesLoc(r) {
      return String(r.ITEM_ID) === String(itemId) && (!locationId || String(r.LOCATION_ID) === String(locationId));
    }

    var sum = 0;
    var openings = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'OPENING_STOCK')).rows;
    for (var o = 0; o < openings.length; o++) {
      if (matchesLoc(openings[o]) && openings[o].RECORD_STATUS !== 'VOID') {
        sum += Number(openings[o].OPENING_QTY || 0);
      }
    }

    var receipts = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'STOCK_RECEIPTS')).rows;
    for (var r = 0; r < receipts.length; r++) {
      if (matchesLoc(receipts[r]) && receipts[r].RECORD_STATUS !== 'VOID') {
        sum += Number(receipts[r].QUANTITY || 0);
      }
    }

    var returns = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'STOCK_RETURNS')).rows;
    for (var t = 0; t < returns.length; t++) {
      if (matchesLoc(returns[t]) && returns[t].RECORD_STATUS !== 'VOID' && String(returns[t].CONDITION_STATUS || '').toUpperCase() === 'USABLE') {
        sum += Number(returns[t].QUANTITY || 0);
      }
    }

    var issues = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'STOCK_ISSUES')).rows;
    for (var s = 0; s < issues.length; s++) {
      if (matchesLoc(issues[s]) && issues[s].RECORD_STATUS !== 'VOID') {
        sum -= Number(issues[s].QUANTITY || 0);
      }
    }

    var adjs = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'STOCK_ADJUSTMENTS')).rows;
    for (var a = 0; a < adjs.length; a++) {
      if (matchesLoc(adjs[a]) && adjs[a].RECORD_STATUS === 'ACTIVE' && String(adjs[a].APPROVED_BY || '').trim() !== '') {
        sum += Number(adjs[a].QUANTITY_DELTA || 0);
      }
    }

    return Math.round(sum * 1000) / 1000;
  }

  /**
   * 1. Master Setup: Categories (OMD-007 legacy code preservation), Locations & Items
   */
  function createCategory(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'CATEGORY_MASTER', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'CATEGORY_CODE', type: 'TEXT', required: true },
        { name: 'CATEGORY_NAME', type: 'TEXT', required: true },
        { name: 'ASSET_CLASS', type: 'ENUM', required: true, enumValues: ['CONSUMABLE', 'SPARE_PART', 'PPE', 'TOOL', 'HARDWARE'] },
        { name: 'ACTIVE', type: 'BOOLEAN', required: true }
      ]
    }, payload);

    var sheet = storeSheet(storeWb, 'CATEGORY_MASTER');
    var existing = _DbSt.readSheetAsObjects(sheet).rows;
    var code = String(payload.CATEGORY_CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].CATEGORY_CODE || '').trim().toUpperCase() === code) {
        throw _ErrSt.createAppError('ERR_VAL_UNIQUE_ID', 'Approved category code already exists: ' + code);
      }
    }

    var catId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'CAT', sheet, 'CATEGORY_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CATEGORY_ID: catId,
      CATEGORY_CODE: code,
      CATEGORY_NAME: String(payload.CATEGORY_NAME).trim(),
      ASSET_CLASS: payload.ASSET_CLASS,
      ACTIVE: payload.ACTIVE === true || String(payload.ACTIVE).toUpperCase() === 'TRUE'
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'CATEGORY_ID');
    logStoreAudit(mcWb, storeWb, sec, 'CATEGORY_MASTER', catId, 'CREATE', 'Registered category ' + code);
    return rec;
  }

  function createLocation(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'LOCATION_MASTER', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'LOCATION_CODE', type: 'TEXT', required: true },
        { name: 'LOCATION_NAME', type: 'TEXT', required: true },
        { name: 'SITE_AREA', type: 'TEXT', required: true },
        { name: 'ACTIVE', type: 'BOOLEAN', required: true }
      ]
    }, payload);

    var sheet = storeSheet(storeWb, 'LOCATION_MASTER');
    var existing = _DbSt.readSheetAsObjects(sheet).rows;
    var code = String(payload.LOCATION_CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].LOCATION_CODE || '').trim().toUpperCase() === code) {
        throw _ErrSt.createAppError('ERR_VAL_UNIQUE_ID', 'Location code already exists: ' + code);
      }
    }

    var locId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'LOC', sheet, 'LOCATION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      LOCATION_ID: locId,
      LOCATION_CODE: code,
      LOCATION_NAME: String(payload.LOCATION_NAME).trim(),
      SITE_AREA: String(payload.SITE_AREA).trim(),
      ACTIVE: payload.ACTIVE === true || String(payload.ACTIVE).toUpperCase() === 'TRUE'
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'LOCATION_ID');
    logStoreAudit(mcWb, storeWb, sec, 'LOCATION_MASTER', locId, 'CREATE', 'Registered store location ' + code);
    return rec;
  }

  function createItem(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'ITEM_MASTER', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'ITEM_CODE', type: 'TEXT', required: true },
        { name: 'ITEM_NAME', type: 'TEXT', required: true },
        { name: 'CATEGORY_ID', type: 'TEXT', required: true },
        { name: 'UNIT_OF_MEASURE', type: 'TEXT', required: true },
        { name: 'ACTIVE_STATUS', type: 'BOOLEAN', required: true },
        { name: 'REORDER_LEVEL', type: 'DECIMAL', required: false, min: 0 }
      ]
    }, payload);

    resolveActiveEntity(storeWb, 'CATEGORY_MASTER', 'CATEGORY_ID', payload.CATEGORY_ID, 'ACTIVE', 'Store category');
    if (payload.DEFAULT_LOCATION_ID) {
      resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.DEFAULT_LOCATION_ID, 'ACTIVE', 'Default location');
    }

    var uom = String(payload.UNIT_OF_MEASURE).trim().toUpperCase();
    if (!isAllowedUom(mcWb, uom)) {
      throw _ErrSt.createAppError('ERR_VAL_ENUM', 'Invalid or inactive UNIT_OF_MEASURE: ' + uom);
    }

    var sheet = storeSheet(storeWb, 'ITEM_MASTER');
    var existing = _DbSt.readSheetAsObjects(sheet).rows;
    var itemCode = String(payload.ITEM_CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].ITEM_CODE || '').trim().toUpperCase() === itemCode) {
        throw _ErrSt.createAppError('ERR_VAL_UNIQUE_ID', 'Approved item code already exists: ' + itemCode);
      }
    }

    var itemId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'ITM', sheet, 'ITEM_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      ITEM_ID: itemId,
      ITEM_CODE: itemCode,
      ITEM_NAME: String(payload.ITEM_NAME).trim(),
      CATEGORY_ID: payload.CATEGORY_ID,
      UNIT_OF_MEASURE: uom,
      DESCRIPTION: String(payload.DESCRIPTION || ''),
      ACTIVE_STATUS: payload.ACTIVE_STATUS === true || String(payload.ACTIVE_STATUS).toUpperCase() === 'TRUE',
      REORDER_LEVEL: payload.REORDER_LEVEL !== undefined && payload.REORDER_LEVEL !== '' ? Number(payload.REORDER_LEVEL) : 0,
      DEFAULT_LOCATION_ID: payload.DEFAULT_LOCATION_ID || ''
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'ITEM_ID');
    logStoreAudit(mcWb, storeWb, sec, 'ITEM_MASTER', itemId, 'CREATE', 'Registered item ' + itemCode);
    return rec;
  }

  /**
   * 2. Stock Opening, Receipts, Issues (Zero Negative Stock), Returns & Adjustments (BHLS-APR-00007)
   */
  function recordOpeningStock(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'OPENING_STOCK', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'FISCAL_YEAR', type: 'TEXT', required: true },
        { name: 'ITEM_ID', type: 'TEXT', required: true },
        { name: 'LOCATION_ID', type: 'TEXT', required: true },
        { name: 'OPENING_QTY', type: 'DECIMAL', required: true, min: 0 },
        { name: 'UNIT_OF_MEASURE', type: 'TEXT', required: true }
      ]
    }, payload);

    var item = resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', payload.ITEM_ID, 'ACTIVE_STATUS', 'Item');
    resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.LOCATION_ID, 'ACTIVE', 'Location');
    if (String(payload.UNIT_OF_MEASURE).trim().toUpperCase() !== item.UNIT_OF_MEASURE) {
      throw _ErrSt.createAppError('ERR_VAL_ENUM', 'Opening UOM must match ITEM_MASTER UOM (' + item.UNIT_OF_MEASURE + ').');
    }

    var sheet = storeSheet(storeWb, 'OPENING_STOCK');
    var rows = _DbSt.readSheetAsObjects(sheet).rows;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].FISCAL_YEAR === payload.FISCAL_YEAR && rows[i].ITEM_ID === payload.ITEM_ID && rows[i].LOCATION_ID === payload.LOCATION_ID) {
        throw _ErrSt.createAppError('ERR_DUP_TXN', 'Opening stock already recorded for fiscal year + item + location.');
      }
    }

    var opsId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'OPS', sheet, 'OPENING_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      OPENING_ID: opsId,
      FISCAL_YEAR: String(payload.FISCAL_YEAR).trim(),
      ITEM_ID: payload.ITEM_ID,
      LOCATION_ID: payload.LOCATION_ID,
      OPENING_QTY: Number(payload.OPENING_QTY),
      UNIT_OF_MEASURE: item.UNIT_OF_MEASURE,
      VERIFIED_BY: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'OPENING_ID');
    logStoreAudit(mcWb, storeWb, sec, 'OPENING_STOCK', opsId, 'CREATE', 'Opening +' + rec.OPENING_QTY + ' ' + item.ITEM_ID);
    return rec;
  }

  function recordStockReceipt(mcWb, storeWb, ctx, payload, options) {
    var sec = authorizeStore(mcWb, ctx, 'STOCK_RECEIPTS', 'CREATE');
    var sheet = storeSheet(storeWb, 'STOCK_RECEIPTS');
    var dup = assertIdempotent(sheet, payload.IDEMPOTENCY_KEY, 'RECEIPT_ID');
    if (dup) { return dup; }

    _ValSt.validateRecord({
      fields: [
        { name: 'ITEM_ID', type: 'TEXT', required: true },
        { name: 'LOCATION_ID', type: 'TEXT', required: true },
        { name: 'QUANTITY', type: 'DECIMAL', required: true, min: 0.0001 },
        { name: 'UNIT_OF_MEASURE', type: 'TEXT', required: true },
        { name: 'CHALLAN_NO', type: 'TEXT', required: true },
        { name: 'RECEIPT_DATE', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    var item = resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', payload.ITEM_ID, 'ACTIVE_STATUS', 'Item');
    resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.LOCATION_ID, 'ACTIVE', 'Location');
    if (String(payload.UNIT_OF_MEASURE).trim().toUpperCase() !== item.UNIT_OF_MEASURE) {
      throw _ErrSt.createAppError('ERR_VAL_ENUM', 'Receipt UOM must match ITEM_MASTER UOM (' + item.UNIT_OF_MEASURE + ').');
    }

    var approvedPos = (options && Array.isArray(options.approvedPoIds)) ? options.approvedPoIds : null;
    if (!approvedPos && options && options.purWb && options.purWb.getSheetByName && options.purWb.getSheetByName('PURCHASE_ORDERS')) {
      var poRows = _DbSt.readSheetAsObjects(options.purWb.getSheetByName('PURCHASE_ORDERS')).rows;
      approvedPos = [];
      for (var p = 0; p < poRows.length; p++) {
        var st = String(poRows[p].PO_STATUS || '').toUpperCase();
        if (st === 'APPROVED' || st === 'ISSUED' || st === 'PARTIAL_DELIVERED') {
          approvedPos.push(poRows[p].PO_ID);
        }
      }
    }
    if (approvedPos && payload.PO_ID && approvedPos.indexOf(payload.PO_ID) === -1) {
      throw _ErrSt.createAppError('ERR_VAL_FK_INVALID', 'PO_ID not found or not approved for GRN receipt.');
    }
    if (payload.GATE_INWARD_ID && options && options.gateWb && options.gateWb.getSheetByName && options.gateWb.getSheetByName('MATERIAL_INWARD')) {
      var geInRows = _DbSt.readSheetAsObjects(options.gateWb.getSheetByName('MATERIAL_INWARD')).rows;
      if (!findRow(geInRows, 'INWARD_ID', payload.GATE_INWARD_ID)) {
        throw _ErrSt.createAppError('ERR_VAL_FK_INVALID', 'GATE_INWARD_ID not found in 01_GATE_ENTRY.MATERIAL_INWARD (INT-009): ' + payload.GATE_INWARD_ID);
      }
    }

    var strId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'STR', sheet, 'RECEIPT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      RECEIPT_ID: strId,
      ITEM_ID: payload.ITEM_ID,
      LOCATION_ID: payload.LOCATION_ID,
      QUANTITY: Number(payload.QUANTITY),
      UNIT_OF_MEASURE: item.UNIT_OF_MEASURE,
      PO_ID: payload.PO_ID || '',
      GATE_INWARD_ID: payload.GATE_INWARD_ID || '',
      CHALLAN_NO: String(payload.CHALLAN_NO).trim(),
      RECEIPT_DATE: payload.RECEIPT_DATE,
      RECEIVED_BY: sec.auth.user.userId,
      IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'RECEIPT_ID');
    logStoreAudit(mcWb, storeWb, sec, 'STOCK_RECEIPTS', strId, 'CREATE', 'Received +' + rec.QUANTITY + ' of ' + item.ITEM_ID);
    return rec;
  }

  function recordStockIssue(mcWb, storeWb, ctx, payload, options) {
    var sec = authorizeStore(mcWb, ctx, 'STOCK_ISSUES', 'CREATE');
    var sheet = storeSheet(storeWb, 'STOCK_ISSUES');
    var dup = assertIdempotent(sheet, payload.IDEMPOTENCY_KEY, 'ISSUE_ID');
    if (dup) { return dup; }

    _ValSt.validateRecord({
      fields: [
        { name: 'ITEM_ID', type: 'TEXT', required: true },
        { name: 'LOCATION_ID', type: 'TEXT', required: true },
        { name: 'QUANTITY', type: 'DECIMAL', required: true, min: 0.0001 },
        { name: 'UNIT_OF_MEASURE', type: 'TEXT', required: true },
        { name: 'ISSUE_TO', type: 'TEXT', required: true },
        { name: 'ISSUE_DATE', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    var item = resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', payload.ITEM_ID, 'ACTIVE_STATUS', 'Item');
    resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.LOCATION_ID, 'ACTIVE', 'Location');
    if (String(payload.UNIT_OF_MEASURE).trim().toUpperCase() !== item.UNIT_OF_MEASURE) {
      throw _ErrSt.createAppError('ERR_VAL_ENUM', 'Issue UOM must match ITEM_MASTER UOM (' + item.UNIT_OF_MEASURE + ').');
    }

    verifyHrEmployee(payload.ISSUE_TO, options);

    var issueQty = Number(payload.QUANTITY);
    var initialBal = computeLedgerBalance(storeWb, payload.ITEM_ID, payload.LOCATION_ID);
    if (initialBal - issueQty < 0) {
      throw _ErrSt.createAppError(
        'ERR_VAL_RANGE',
        'Insufficient stock at location ' + payload.LOCATION_ID + ': available ' + initialBal + ', requested ' + issueQty + ' (negative stock strictly blocked per OMD-007).'
      );
    }

    var stiId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'STI', sheet, 'ISSUE_ID');
    var rec = null;
    _DbSt.withLock(function () {
      var dupInside = assertIdempotent(sheet, payload.IDEMPOTENCY_KEY, 'ISSUE_ID');
      if (dupInside) { rec = dupInside; return; }

      // OMD-007 Option A: Strict zero negative stock enforcement inside LockService
      var currentBal = computeLedgerBalance(storeWb, payload.ITEM_ID, payload.LOCATION_ID);
      if (currentBal - issueQty < 0) {
        throw _ErrSt.createAppError(
          'ERR_VAL_RANGE',
          'Insufficient stock at location ' + payload.LOCATION_ID + ': available ' + currentBal + ', requested ' + issueQty + ' (negative stock strictly blocked per OMD-007).'
        );
      }

      var nowIso = new Date().toISOString();
      rec = withSysCols({
        ISSUE_ID: stiId,
        ITEM_ID: payload.ITEM_ID,
        QUANTITY: issueQty,
        UNIT_OF_MEASURE: item.UNIT_OF_MEASURE,
        ISSUE_TO: payload.ISSUE_TO,
        ISSUE_DATE: payload.ISSUE_DATE,
        ISSUED_BY: sec.auth.user.userId,
        APPROVAL_REFERENCE: payload.APPROVAL_REFERENCE || '',
        LOCATION_ID: payload.LOCATION_ID,
        WORK_ORDER_ID: payload.WORK_ORDER_ID || '',
        IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
      }, sec.auth.user.userId, nowIso);
      _DbSt.appendRowVerified(sheet, rec, 'ISSUE_ID');
    });

    logStoreAudit(mcWb, storeWb, sec, 'STOCK_ISSUES', rec.ISSUE_ID, 'ISSUE', 'Issued -' + rec.QUANTITY + ' of ' + rec.ITEM_ID + ' to ' + rec.ISSUE_TO);
    return rec;
  }

  function recordStockReturn(mcWb, storeWb, ctx, payload, options) {
    var sec = authorizeStore(mcWb, ctx, 'STOCK_RETURNS', 'CREATE');
    var sheet = storeSheet(storeWb, 'STOCK_RETURNS');
    var dup = assertIdempotent(sheet, payload.IDEMPOTENCY_KEY, 'RETURN_ID');
    if (dup) { return dup; }

    _ValSt.validateRecord({
      fields: [
        { name: 'ITEM_ID', type: 'TEXT', required: true },
        { name: 'LOCATION_ID', type: 'TEXT', required: true },
        { name: 'QUANTITY', type: 'DECIMAL', required: true, min: 0.0001 },
        { name: 'CONDITION_STATUS', type: 'ENUM', required: true, enumValues: ['USABLE', 'DAMAGED', 'SCRAP'] },
        { name: 'RETURNED_BY', type: 'TEXT', required: true },
        { name: 'RETURN_DATE', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', payload.ITEM_ID, 'ACTIVE_STATUS', 'Item');
    resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.LOCATION_ID, 'ACTIVE', 'Location');
    verifyHrEmployee(payload.RETURNED_BY, options);

    var retQty = Number(payload.QUANTITY);
    if (payload.ORIGINAL_ISSUE_ID) {
      var origIssue = resolveActiveEntity(storeWb, 'STOCK_ISSUES', 'ISSUE_ID', payload.ORIGINAL_ISSUE_ID, null, 'Original issue');
      if (origIssue.ITEM_ID !== payload.ITEM_ID) {
        throw _ErrSt.createAppError('ERR_VAL_FK_INVALID', 'Returned item does not match ORIGINAL_ISSUE_ID item.');
      }
      var existingReturns = _DbSt.readSheetAsObjects(sheet).rows;
      var returnedSoFar = 0;
      for (var i = 0; i < existingReturns.length; i++) {
        if (existingReturns[i].ORIGINAL_ISSUE_ID === payload.ORIGINAL_ISSUE_ID && existingReturns[i].RECORD_STATUS !== 'VOID') {
          returnedSoFar += Number(existingReturns[i].QUANTITY || 0);
        }
      }
      if (returnedSoFar + retQty > Number(origIssue.QUANTITY || 0)) {
        throw _ErrSt.createAppError('ERR_VAL_RANGE', 'Cumulative returned quantity exceeds ORIGINAL_ISSUE_ID issued quantity.');
      }
    }

    var srtId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'SRT', sheet, 'RETURN_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      RETURN_ID: srtId,
      ORIGINAL_ISSUE_ID: payload.ORIGINAL_ISSUE_ID || '',
      ITEM_ID: payload.ITEM_ID,
      LOCATION_ID: payload.LOCATION_ID,
      QUANTITY: retQty,
      CONDITION_STATUS: payload.CONDITION_STATUS,
      RETURNED_BY: payload.RETURNED_BY,
      RECEIVED_BY: sec.auth.user.userId,
      RETURN_DATE: payload.RETURN_DATE,
      IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'RETURN_ID');
    logStoreAudit(mcWb, storeWb, sec, 'STOCK_RETURNS', srtId, 'RETURN', 'Returned ' + retQty + ' (' + rec.CONDITION_STATUS + ')');
    return rec;
  }

  function submitStockAdjustment(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'STOCK_ADJUSTMENTS', 'SUBMIT');
    var sheet = storeSheet(storeWb, 'STOCK_ADJUSTMENTS');
    var dup = assertIdempotent(sheet, payload.IDEMPOTENCY_KEY, 'ADJUSTMENT_ID');
    if (dup) { return dup; }

    _ValSt.validateRecord({
      fields: [
        { name: 'ITEM_ID', type: 'TEXT', required: true },
        { name: 'LOCATION_ID', type: 'TEXT', required: true },
        { name: 'ADJUSTMENT_TYPE', type: 'ENUM', required: true, enumValues: ['INCREASE', 'DECREASE', 'DAMAGE_WRITE_OFF'] },
        { name: 'QUANTITY_DELTA', type: 'DECIMAL', required: true },
        { name: 'REASON', type: 'TEXT', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', payload.ITEM_ID, 'ACTIVE_STATUS', 'Item');
    resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.LOCATION_ID, 'ACTIVE', 'Location');
    if (payload.RECON_REF_ID) {
      resolveActiveEntity(storeWb, 'STOCK_RECONCILIATION', 'RECON_ID', payload.RECON_REF_ID, null, 'Reconciliation');
    }

    var delta = Number(payload.QUANTITY_DELTA);
    if (delta === 0) {
      throw _ErrSt.createAppError('ERR_VAL_RANGE', 'QUANTITY_DELTA cannot be zero.');
    }
    if (payload.ADJUSTMENT_TYPE === 'INCREASE' && delta < 0) {
      throw _ErrSt.createAppError('ERR_VAL_RANGE', 'INCREASE adjustment requires positive QUANTITY_DELTA.');
    }
    if ((payload.ADJUSTMENT_TYPE === 'DECREASE' || payload.ADJUSTMENT_TYPE === 'DAMAGE_WRITE_OFF') && delta > 0) {
      throw _ErrSt.createAppError('ERR_VAL_RANGE', payload.ADJUSTMENT_TYPE + ' requires negative signed QUANTITY_DELTA.');
    }

    var bal = computeLedgerBalance(storeWb, payload.ITEM_ID, payload.LOCATION_ID);
    if (bal + delta < 0) {
      throw _ErrSt.createAppError('ERR_VAL_RANGE', 'Adjustment would drive stock negative (OMD-007 Option A strictly prohibits negative stock).');
    }

    var sadId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'SAD', sheet, 'ADJUSTMENT_ID');
    var nowIso = new Date().toISOString();
    var rec = Object.assign({}, withSysCols({
      ADJUSTMENT_ID: sadId,
      ITEM_ID: payload.ITEM_ID,
      LOCATION_ID: payload.LOCATION_ID,
      ADJUSTMENT_TYPE: payload.ADJUSTMENT_TYPE,
      QUANTITY_DELTA: delta,
      REASON: String(payload.REASON).trim(),
      RECON_REF_ID: payload.RECON_REF_ID || '',
      APPROVED_BY: '',
      APPROVED_AT: '',
      IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso), { RECORD_STATUS: 'INACTIVE' });

    _DbSt.appendRowVerified(sheet, rec, 'ADJUSTMENT_ID');
    logStoreAudit(mcWb, storeWb, sec, 'STOCK_ADJUSTMENTS', sadId, 'ADJUST', 'Submitted adjustment pending approval delta=' + delta);
    return rec;
  }

  function approveStockAdjustment(mcWb, storeWb, ctx, payload) {
    var sheet = storeSheet(storeWb, 'STOCK_ADJUSTMENTS');
    var existing = findRow(_DbSt.readSheetAsObjects(sheet).rows, 'ADJUSTMENT_ID', payload.ADJUSTMENT_ID);
    if (!existing) {
      throw _ErrSt.createAppError('ERR_VAL_FK_INVALID', 'Adjustment not found: ' + payload.ADJUSTMENT_ID);
    }

    var decision = String(payload.DECISION || '').toUpperCase();
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      throw _ErrSt.createAppError('ERR_VAL_ENUM', 'Decision must be APPROVED or REJECTED.');
    }

    var action = decision === 'APPROVED' ? 'APPROVE' : 'REJECT';
    var sec = authorizeStore(mcWb, ctx, 'STOCK_ADJUSTMENTS', action, { CREATED_BY: existing.CREATED_BY, RECORD_ID: existing.ADJUSTMENT_ID });

    if (existing.APPROVED_BY && String(existing.APPROVED_BY).trim() !== '') {
      throw _ErrSt.createAppError('ERR_VAL_STATE', 'Stock adjustment already decided.');
    }

    var approvalResult = _WfSt.processDecision({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: 'STOCK_ADJUSTMENTS',
      workflowType: 'STOCK_ADJUSTMENT',
      targetRecord: { RECORD_ID: existing.ADJUSTMENT_ID, CREATED_BY: existing.CREATED_BY },
      decision: decision,
      reason: payload.REASON || existing.REASON,
      amountValue: Math.abs(Number(existing.QUANTITY_DELTA || 0)),
      users: sec.tables.users,
      accessGroups: sec.tables.accessGroups,
      groupMembers: sec.tables.groupMembers,
      permissions: sec.tables.permissions,
      approvalMatrix: sec.tables.approvalMatrix,
      auditSink: sec.auditSheet
    });

    var rule = _WfSt.findApprovalRule(sec.tables.approvalMatrix, PORTAL_ID, 'STOCK_ADJUSTMENT', Math.abs(Number(existing.QUANTITY_DELTA || 0)));
    var hasRole = false;
    for (var m = 0; m < sec.tables.groupMembers.length; m++) {
      var gm = sec.tables.groupMembers[m];
      if (gm.USER_ID === sec.auth.user.userId && gm.ACTIVE !== false) {
        for (var p = 0; p < sec.tables.permissions.length; p++) {
          var pr = sec.tables.permissions[p];
          if (pr.GROUP_ID === gm.GROUP_ID && pr.PORTAL_ID === PORTAL_ID && pr.CAN_APPROVE === true &&
              (pr.ROLE_ID === rule.APPROVER_ROLE_ID || pr.ROLE_ID === 'BHLS-ROL-001')) {
            hasRole = true;
          }
        }
      }
    }
    if (!hasRole) {
      throw _ErrSt.createAppError('ERR_PERM_APPROVAL', 'Approver lacks required Store Manager role (' + rule.APPROVER_ROLE_ID + ').');
    }

    var updatedRec = null;
    _DbSt.withLock(function () {
      var fresh = findRow(_DbSt.readSheetAsObjects(sheet).rows, 'ADJUSTMENT_ID', existing.ADJUSTMENT_ID);
      if (fresh.APPROVED_BY && String(fresh.APPROVED_BY).trim() !== '') {
        throw _ErrSt.createAppError('ERR_VAL_STATE', 'Stock adjustment already decided concurrently.');
      }

      if (decision === 'APPROVED') {
        var bal = computeLedgerBalance(storeWb, fresh.ITEM_ID, fresh.LOCATION_ID);
        if (bal + Number(fresh.QUANTITY_DELTA) < 0) {
          throw _ErrSt.createAppError('ERR_VAL_RANGE', 'Cannot approve adjustment: resulting stock would be negative.');
        }
      }

      var nowIso = new Date().toISOString();
      var upd = _DbSt.updateRowVerified(sheet, 'ADJUSTMENT_ID', fresh.ADJUSTMENT_ID, {
        APPROVED_BY: sec.auth.user.userId,
        APPROVED_AT: nowIso,
        RECORD_STATUS: decision === 'APPROVED' ? 'ACTIVE' : 'VOID',
        REASON: payload.REASON ? (fresh.REASON + ' | ' + String(payload.REASON).trim()) : fresh.REASON,
        UPDATED_AT: nowIso,
        UPDATED_BY: sec.auth.user.userId
      });
      updatedRec = upd.record;
    });

    logStoreAudit(mcWb, storeWb, sec, 'STOCK_ADJUSTMENTS', existing.ADJUSTMENT_ID, 'ADJUST', decision + ' delta=' + existing.QUANTITY_DELTA);
    return updatedRec;
  }

  /**
   * 3. Tool Register, Allocation, Issue, Return (Inspection Mandatory) & Repair Clearance
   */
  function registerTool(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'TOOL_REGISTER', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'TOOL_NAME', type: 'TEXT', required: true },
        { name: 'CATEGORY_ID', type: 'TEXT', required: true },
        { name: 'CURRENT_LOCATION', type: 'TEXT', required: true },
        { name: 'CALIBRATION_DUE_DATE', type: 'DATE', required: false }
      ]
    }, payload);

    resolveActiveEntity(storeWb, 'CATEGORY_MASTER', 'CATEGORY_ID', payload.CATEGORY_ID, 'ACTIVE', 'Tool category');
    var sheet = storeSheet(storeWb, 'TOOL_REGISTER');
    var existing = _DbSt.readSheetAsObjects(sheet).rows;
    var serial = String(payload.SERIAL_NUMBER || '').trim();
    if (serial) {
      for (var i = 0; i < existing.length; i++) {
        if (String(existing[i].SERIAL_NUMBER || '').trim() === serial) {
          throw _ErrSt.createAppError('ERR_VAL_UNIQUE_ID', 'Duplicate tool serial number: ' + serial);
        }
      }
    }

    var tolId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'TOL', sheet, 'TOOL_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      TOOL_ID: tolId,
      TOOL_NAME: String(payload.TOOL_NAME).trim(),
      CATEGORY_ID: payload.CATEGORY_ID,
      SERIAL_NUMBER: serial,
      TOOL_STATUS: 'AVAILABLE',
      CURRENT_LOCATION: String(payload.CURRENT_LOCATION).trim(),
      PURCHASE_REFERENCE: payload.PURCHASE_REFERENCE || '',
      CALIBRATION_DUE_DATE: payload.CALIBRATION_DUE_DATE || ''
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'TOOL_ID');
    logStoreAudit(mcWb, storeWb, sec, 'TOOL_REGISTER', tolId, 'CREATE', 'Registered tool ' + rec.TOOL_NAME);
    return rec;
  }

  function allocateTool(mcWb, storeWb, ctx, payload, options) {
    var sec = authorizeStore(mcWb, ctx, 'TOOL_ALLOCATION', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'TOOL_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'ALLOCATED_FROM', type: 'DATE', required: true },
        { name: 'EXPECTED_RETURN_DATE', type: 'DATE', required: false }
      ],
      datePairs: payload.EXPECTED_RETURN_DATE ? [['ALLOCATED_FROM', 'EXPECTED_RETURN_DATE']] : []
    }, payload);

    verifyHrEmployee(payload.EMPLOYEE_ID, options);
    var toolSheet = storeSheet(storeWb, 'TOOL_REGISTER');
    var tool = resolveActiveEntity(storeWb, 'TOOL_REGISTER', 'TOOL_ID', payload.TOOL_ID, null, 'Tool');
    if (tool.TOOL_STATUS !== 'AVAILABLE') {
      throw _ErrSt.createAppError('ERR_VAL_STATE', 'Tool must be AVAILABLE for allocation (current: ' + tool.TOOL_STATUS + ').');
    }

    var allocSheet = storeSheet(storeWb, 'TOOL_ALLOCATION');
    var talId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'TAL', allocSheet, 'ALLOCATION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      ALLOCATION_ID: talId,
      TOOL_ID: tool.TOOL_ID,
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      WORK_ORDER_ID: payload.WORK_ORDER_ID || '',
      ALLOCATED_FROM: payload.ALLOCATED_FROM,
      EXPECTED_RETURN_DATE: payload.EXPECTED_RETURN_DATE || '',
      ALLOCATION_STATUS: 'ACTIVE',
      ALLOCATED_BY: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(allocSheet, rec, 'ALLOCATION_ID');
    _DbSt.updateRowVerified(toolSheet, 'TOOL_ID', tool.TOOL_ID, {
      TOOL_STATUS: 'ALLOCATED',
      CURRENT_LOCATION: payload.EMPLOYEE_ID,
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    logStoreAudit(mcWb, storeWb, sec, 'TOOL_ALLOCATION', talId, 'UPDATE', 'Allocated tool ' + tool.TOOL_ID + ' to ' + payload.EMPLOYEE_ID);
    return rec;
  }

  function issueTool(mcWb, storeWb, ctx, payload, options) {
    var sec = authorizeStore(mcWb, ctx, 'TOOL_ISSUE_RETURN', 'CREATE');
    var txnSheet = storeSheet(storeWb, 'TOOL_ISSUE_RETURN');
    var dup = assertIdempotent(txnSheet, payload.IDEMPOTENCY_KEY, 'TOOL_TXN_ID');
    if (dup) { return dup; }

    _ValSt.validateRecord({
      fields: [
        { name: 'TOOL_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'TXN_TIME', type: 'DATETIME', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    verifyHrEmployee(payload.EMPLOYEE_ID, options);
    var toolSheet = storeSheet(storeWb, 'TOOL_REGISTER');
    var tool = resolveActiveEntity(storeWb, 'TOOL_REGISTER', 'TOOL_ID', payload.TOOL_ID, null, 'Tool');
    if (tool.TOOL_STATUS !== 'AVAILABLE' && tool.TOOL_STATUS !== 'ALLOCATED') {
      throw _ErrSt.createAppError('ERR_VAL_STATE', 'Tool cannot be issued from status: ' + tool.TOOL_STATUS);
    }
    if (tool.TOOL_STATUS === 'ALLOCATED' && String(tool.CURRENT_LOCATION) !== String(payload.EMPLOYEE_ID)) {
      throw _ErrSt.createAppError('ERR_VAL_STATE', 'Tool is currently allocated to a different employee custodian.');
    }

    var ttxId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'TTX', txnSheet, 'TOOL_TXN_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      TOOL_TXN_ID: ttxId,
      TOOL_ID: tool.TOOL_ID,
      TXN_TYPE: 'ISSUE',
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      TXN_TIME: payload.TXN_TIME,
      HANDLED_BY: sec.auth.user.userId,
      RETURN_CONDITION: '',
      INSPECTION_STATUS: '',
      INSPECTED_BY: '',
      GATE_MOVEMENT_ID: payload.GATE_MOVEMENT_ID || '',
      IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(txnSheet, rec, 'TOOL_TXN_ID');
    _DbSt.updateRowVerified(toolSheet, 'TOOL_ID', tool.TOOL_ID, {
      TOOL_STATUS: 'ISSUED',
      CURRENT_LOCATION: payload.EMPLOYEE_ID,
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    logStoreAudit(mcWb, storeWb, sec, 'TOOL_ISSUE_RETURN', ttxId, 'ISSUE', 'Issued tool ' + tool.TOOL_ID + ' to ' + payload.EMPLOYEE_ID);
    return rec;
  }

  function returnTool(mcWb, storeWb, ctx, payload, options) {
    var sec = authorizeStore(mcWb, ctx, 'TOOL_ISSUE_RETURN', 'CREATE');
    var txnSheet = storeSheet(storeWb, 'TOOL_ISSUE_RETURN');
    var dup = assertIdempotent(txnSheet, payload.IDEMPOTENCY_KEY, 'TOOL_TXN_ID');
    if (dup) { return dup; }

    _ValSt.validateRecord({
      fields: [
        { name: 'TOOL_ID', type: 'TEXT', required: true },
        { name: 'EMPLOYEE_ID', type: 'TEXT', required: true },
        { name: 'TXN_TIME', type: 'DATETIME', required: true },
        { name: 'RETURN_CONDITION', type: 'ENUM', required: true, enumValues: ['GOOD', 'MINOR_WEAR', 'DAMAGED', 'MISSING_PARTS'] },
        { name: 'INSPECTION_STATUS', type: 'ENUM', required: true, enumValues: ['PASSED', 'FAILED_REPAIR', 'PENDING'] },
        { name: 'INSPECTED_BY', type: 'TEXT', required: true },
        { name: 'IDEMPOTENCY_KEY', type: 'TEXT', required: true }
      ]
    }, payload);

    verifyHrEmployee(payload.EMPLOYEE_ID, options);
    var toolSheet = storeSheet(storeWb, 'TOOL_REGISTER');
    var tool = resolveActiveEntity(storeWb, 'TOOL_REGISTER', 'TOOL_ID', payload.TOOL_ID, null, 'Tool');
    if (tool.TOOL_STATUS !== 'ISSUED' && tool.TOOL_STATUS !== 'ALLOCATED') {
      throw _ErrSt.createAppError('ERR_VAL_STATE', 'Tool is not currently issued or allocated (status: ' + tool.TOOL_STATUS + ').');
    }

    var nextStatus = 'INSPECTION_PENDING';
    if (payload.INSPECTION_STATUS === 'FAILED_REPAIR' || payload.RETURN_CONDITION === 'DAMAGED' || payload.RETURN_CONDITION === 'MISSING_PARTS') {
      nextStatus = 'UNDER_REPAIR';
    } else if (payload.INSPECTION_STATUS === 'PASSED') {
      nextStatus = 'AVAILABLE';
    }

    var ttxId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'TTX', txnSheet, 'TOOL_TXN_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      TOOL_TXN_ID: ttxId,
      TOOL_ID: tool.TOOL_ID,
      TXN_TYPE: 'RETURN',
      EMPLOYEE_ID: payload.EMPLOYEE_ID,
      TXN_TIME: payload.TXN_TIME,
      HANDLED_BY: sec.auth.user.userId,
      RETURN_CONDITION: payload.RETURN_CONDITION,
      INSPECTION_STATUS: payload.INSPECTION_STATUS,
      INSPECTED_BY: String(payload.INSPECTED_BY).trim(),
      GATE_MOVEMENT_ID: payload.GATE_MOVEMENT_ID || '',
      IDEMPOTENCY_KEY: payload.IDEMPOTENCY_KEY
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(txnSheet, rec, 'TOOL_TXN_ID');
    _DbSt.updateRowVerified(toolSheet, 'TOOL_ID', tool.TOOL_ID, {
      TOOL_STATUS: nextStatus,
      CURRENT_LOCATION: payload.RETURN_LOCATION_ID || 'STORE_INSPECTION_BAY',
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });

    // Close active tool allocations for this tool
    var allocSheet = storeSheet(storeWb, 'TOOL_ALLOCATION');
    var allocs = _DbSt.readSheetAsObjects(allocSheet).rows;
    for (var i = 0; i < allocs.length; i++) {
      if (allocs[i].TOOL_ID === tool.TOOL_ID && allocs[i].ALLOCATION_STATUS === 'ACTIVE') {
        _DbSt.updateRowVerified(allocSheet, 'ALLOCATION_ID', allocs[i].ALLOCATION_ID, {
          ALLOCATION_STATUS: 'CLOSED',
          UPDATED_AT: nowIso,
          UPDATED_BY: sec.auth.user.userId
        });
      }
    }

    logStoreAudit(mcWb, storeWb, sec, 'TOOL_ISSUE_RETURN', ttxId, 'RETURN', 'Tool ' + tool.TOOL_ID + ' -> ' + nextStatus + ' (' + rec.RETURN_CONDITION + ')');
    return { txn: rec, toolStatus: nextStatus };
  }

  function completeToolInspection(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'TOOL_REGISTER', 'EDIT');
    _ValSt.validateRecord({
      fields: [
        { name: 'TOOL_ID', type: 'TEXT', required: true },
        { name: 'TARGET_STATUS', type: 'ENUM', required: true, enumValues: ['AVAILABLE', 'RETIRED'] },
        { name: 'CURRENT_LOCATION', type: 'TEXT', required: true }
      ]
    }, payload);

    var toolSheet = storeSheet(storeWb, 'TOOL_REGISTER');
    var tool = resolveActiveEntity(storeWb, 'TOOL_REGISTER', 'TOOL_ID', payload.TOOL_ID, null, 'Tool');
    if (tool.TOOL_STATUS !== 'INSPECTION_PENDING' && tool.TOOL_STATUS !== 'UNDER_REPAIR') {
      throw _ErrSt.createAppError('ERR_VAL_STATE', 'Only INSPECTION_PENDING or UNDER_REPAIR tools can complete inspection.');
    }

    var nowIso = new Date().toISOString();
    var res = _DbSt.updateRowVerified(toolSheet, 'TOOL_ID', tool.TOOL_ID, {
      TOOL_STATUS: payload.TARGET_STATUS,
      CURRENT_LOCATION: String(payload.CURRENT_LOCATION).trim(),
      CALIBRATION_DUE_DATE: payload.CALIBRATION_DUE_DATE || tool.CALIBRATION_DUE_DATE || '',
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    logStoreAudit(mcWb, storeWb, sec, 'TOOL_REGISTER', tool.TOOL_ID, 'UPDATE', 'Tool inspection completed -> ' + payload.TARGET_STATUS);
    return res.record;
  }

  /**
   * 4. Physical Stock Reconciliation, Low-Stock Search, INT-007 Feed & Backup Manifest
   */
  function recordStockReconciliation(mcWb, storeWb, ctx, payload) {
    var sec = authorizeStore(mcWb, ctx, 'STOCK_RECONCILIATION', 'CREATE');
    _ValSt.validateRecord({
      fields: [
        { name: 'RECON_DATE', type: 'DATE', required: true },
        { name: 'ITEM_ID', type: 'TEXT', required: true },
        { name: 'LOCATION_ID', type: 'TEXT', required: true },
        { name: 'PHYSICAL_COUNT_QTY', type: 'DECIMAL', required: true, min: 0 }
      ]
    }, payload);

    resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', payload.ITEM_ID, 'ACTIVE_STATUS', 'Item');
    resolveActiveEntity(storeWb, 'LOCATION_MASTER', 'LOCATION_ID', payload.LOCATION_ID, 'ACTIVE', 'Location');

    var bookQty = computeLedgerBalance(storeWb, payload.ITEM_ID, payload.LOCATION_ID);
    var physQty = Number(payload.PHYSICAL_COUNT_QTY);
    var variance = Math.round((physQty - bookQty) * 1000) / 1000;
    var reconStatus = variance === 0 ? 'MATCHED' : 'VARIANCE_OPEN';

    var sheet = storeSheet(storeWb, 'STOCK_RECONCILIATION');
    var srcId = _IdSt.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'SRC', sheet, 'RECON_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      RECON_ID: srcId,
      RECON_DATE: payload.RECON_DATE,
      ITEM_ID: payload.ITEM_ID,
      LOCATION_ID: payload.LOCATION_ID,
      SYSTEM_BOOK_QTY: bookQty,
      PHYSICAL_COUNT_QTY: physQty,
      VARIANCE_QTY: variance,
      RECON_STATUS: reconStatus,
      VERIFIED_BY: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);

    _DbSt.appendRowVerified(sheet, rec, 'RECON_ID');
    logStoreAudit(mcWb, storeWb, sec, 'STOCK_RECONCILIATION', srcId, 'RECONCILE', 'Book=' + bookQty + ' Physical=' + physQty + ' Variance=' + variance);
    return rec;
  }

  function getItemStockBalance(mcWb, storeWb, ctx, itemId, locationId) {
    authorizeStore(mcWb, ctx, 'ITEM_MASTER', 'VIEW', null, true);
    var item = resolveActiveEntity(storeWb, 'ITEM_MASTER', 'ITEM_ID', itemId, null, 'Item');
    var qty = computeLedgerBalance(storeWb, itemId, locationId || '');
    return {
      ITEM_ID: item.ITEM_ID,
      ITEM_CODE: item.ITEM_CODE,
      ITEM_NAME: item.ITEM_NAME,
      UNIT_OF_MEASURE: item.UNIT_OF_MEASURE,
      LOCATION_ID: locationId || 'ALL',
      AVAILABLE_QTY: qty,
      REORDER_LEVEL: Number(item.REORDER_LEVEL || 0),
      LOW_STOCK: qty <= Number(item.REORDER_LEVEL || 0)
    };
  }

  function searchItemsAndTools(mcWb, storeWb, ctx, query) {
    authorizeStore(mcWb, ctx, 'ITEM_MASTER', 'VIEW', null, true);
    var q = String(query || '').trim().toLowerCase();
    var items = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'ITEM_MASTER')).rows;
    var tools = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'TOOL_REGISTER')).rows;

    var matchedItems = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!q || String(it.ITEM_CODE || '').toLowerCase().indexOf(q) !== -1 || String(it.ITEM_NAME || '').toLowerCase().indexOf(q) !== -1) {
        matchedItems.push({
          ITEM_ID: it.ITEM_ID,
          ITEM_CODE: it.ITEM_CODE,
          ITEM_NAME: it.ITEM_NAME,
          UNIT_OF_MEASURE: it.UNIT_OF_MEASURE,
          AVAILABLE_QTY: computeLedgerBalance(storeWb, it.ITEM_ID, '')
        });
      }
    }

    var matchedTools = [];
    for (var t = 0; t < tools.length; t++) {
      var tl = tools[t];
      if (!q || String(tl.TOOL_ID || '').toLowerCase().indexOf(q) !== -1 || String(tl.TOOL_NAME || '').toLowerCase().indexOf(q) !== -1 || String(tl.SERIAL_NUMBER || '').toLowerCase().indexOf(q) !== -1) {
        matchedTools.push({
          TOOL_ID: tl.TOOL_ID,
          TOOL_NAME: tl.TOOL_NAME,
          SERIAL_NUMBER: tl.SERIAL_NUMBER,
          TOOL_STATUS: tl.TOOL_STATUS,
          CURRENT_LOCATION: tl.CURRENT_LOCATION
        });
      }
    }

    return { items: matchedItems, tools: matchedTools };
  }

  function exportPurchaseCatalogFeed(mcWb, storeWb, ctx) {
    authorizeStore(mcWb, ctx, 'ITEM_CATALOG_FEED', 'VIEW', null, true);
    var items = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'ITEM_MASTER')).rows;
    var out = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].ACTIVE_STATUS !== true && String(items[i].ACTIVE_STATUS).toUpperCase() !== 'TRUE') { continue; }
      var avail = computeLedgerBalance(storeWb, items[i].ITEM_ID, '');
      var reorder = Number(items[i].REORDER_LEVEL || 0);
      out.push({
        ITEM_ID: items[i].ITEM_ID,
        ITEM_CODE: items[i].ITEM_CODE,
        ITEM_NAME: items[i].ITEM_NAME,
        UNIT_OF_MEASURE: items[i].UNIT_OF_MEASURE,
        AVAILABLE_QTY: avail,
        REORDER_LEVEL: reorder,
        LOW_STOCK: avail <= reorder
      });
    }
    return { interfaceId: 'INT-007', exportedAt: new Date().toISOString(), items: out };
  }

  function getStoreSummary(mcWb, storeWb, ctx) {
    var sec = authorizeStore(mcWb, ctx, 'ITEM_MASTER', 'VIEW', null, true);
    var items = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'ITEM_MASTER')).rows;
    var tools = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'TOOL_REGISTER')).rows;
    var adjs = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'STOCK_ADJUSTMENTS')).rows;
    var txns = _DbSt.readSheetAsObjects(storeSheet(storeWb, 'STOCK_ISSUES')).rows;

    var lowStockItems = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].ACTIVE_STATUS === true && computeLedgerBalance(storeWb, items[i].ITEM_ID, '') <= Number(items[i].REORDER_LEVEL || 0)) {
        lowStockItems += 1;
      }
    }
    var pendingAdjustments = 0;
    for (var a = 0; a < adjs.length; a++) {
      if (!adjs[a].APPROVED_BY) { pendingAdjustments += 1; }
    }
    var toolsIssued = 0;
    for (var t = 0; t < tools.length; t++) {
      if (tools[t].TOOL_STATUS === 'ISSUED' || tools[t].TOOL_STATUS === 'ALLOCATED') { toolsIssued += 1; }
    }

    return {
      portalCode: '04_STORE',
      user: sec.auth.user,
      refreshedAt: new Date().toISOString(),
      metrics: {
        activeItems: items.length,
        lowStockItems: lowStockItems,
        toolsTotal: tools.length,
        toolsIssuedOrAllocated: toolsIssued,
        pendingAdjustments: pendingAdjustments,
        stockIssuesCount: txns.length
      }
    };
  }

  function createBackupManifest(mcWb, storeWb, ctx, snapshotFileId) {
    authorizeStore(mcWb, ctx, 'ITEM_MASTER', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_StSch.STORE_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = storeWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpSt.buildBackupManifest('04_STORE', snapshotFileId, counts);
  }

  return {
    PORTAL_ID: PORTAL_ID,
    computeLedgerBalance: computeLedgerBalance,
    createCategory: createCategory,
    createLocation: createLocation,
    createItem: createItem,
    recordOpeningStock: recordOpeningStock,
    recordStockReceipt: recordStockReceipt,
    recordStockIssue: recordStockIssue,
    recordStockReturn: recordStockReturn,
    submitStockAdjustment: submitStockAdjustment,
    approveStockAdjustment: approveStockAdjustment,
    registerTool: registerTool,
    allocateTool: allocateTool,
    issueTool: issueTool,
    returnTool: returnTool,
    completeToolInspection: completeToolInspection,
    recordStockReconciliation: recordStockReconciliation,
    getItemStockBalance: getItemStockBalance,
    searchItemsAndTools: searchItemsAndTools,
    exportPurchaseCatalogFeed: exportPurchaseCatalogFeed,
    getStoreSummary: getStoreSummary,
    createBackupManifest: createBackupManifest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { StoreService: StoreService };
}
