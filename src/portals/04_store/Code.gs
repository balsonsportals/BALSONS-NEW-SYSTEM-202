/**
 * Code.gs — Portal 04 (04_STORE) Google Apps Script Entrypoints
 * Menu hooks, HTML Service sidebar/dialog openers, and fail-closed ErrorService RPC wrappers.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Store')
    .addItem('Open Store Workbench', 'showStoreSidebar')
    .addItem('Open Store Manager Console', 'showStoreApprovalDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showStoreSidebar() {
  var tpl = HtmlService.createTemplateFromFile('StoreSidebar');
  var out = tpl.evaluate().setTitle('BALSONS — 04 Store').setWidth(420);
  SpreadsheetApp.getUi().showSidebar(out);
}

function showStoreApprovalDialog() {
  var tpl = HtmlService.createTemplateFromFile('StoreApprovalDialog');
  var out = tpl.evaluate().setWidth(760).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(out, 'BALSONS — Store Manager Approvals & Inspections');
}

function storeGetWorkbooks_() {
  var storeWb = DatabaseService.openWorkbook();
  var mcId = ConfigService.getWorkbookId('00_MASTER_CONTROL');
  var mcWb = DatabaseService.openWorkbook(mcId);
  var hrId = ConfigService.getScriptProperty('WB_02_HR_ID', '');
  var purId = ConfigService.getScriptProperty('WB_05_PURCHASE_ID', '');
  var gateId = ConfigService.getScriptProperty('WB_01_GATE_ENTRY_ID', '');
  return {
    mcWb: mcWb,
    storeWb: storeWb,
    hrWb: hrId ? DatabaseService.openWorkbook(hrId) : null,
    purWb: purId ? DatabaseService.openWorkbook(purId) : null,
    gateWb: gateId ? DatabaseService.openWorkbook(gateId) : null
  };
}

function storeApi_getStoreSummary() {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.getStoreSummary(wbs.mcWb, wbs.storeWb, {});
  });
}

function storeApi_createCategory(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.createCategory(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_createLocation(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.createLocation(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_createItem(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.createItem(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_recordOpeningStock(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.recordOpeningStock(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_recordStockReceipt(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.recordStockReceipt(wbs.mcWb, wbs.storeWb, {}, payload || {}, { purWb: wbs.purWb, gateWb: wbs.gateWb });
  });
}

function storeApi_recordStockIssue(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.recordStockIssue(wbs.mcWb, wbs.storeWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function storeApi_recordStockReturn(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.recordStockReturn(wbs.mcWb, wbs.storeWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function storeApi_submitStockAdjustment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.submitStockAdjustment(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_approveStockAdjustment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.approveStockAdjustment(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_registerTool(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.registerTool(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_allocateTool(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.allocateTool(wbs.mcWb, wbs.storeWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function storeApi_issueTool(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.issueTool(wbs.mcWb, wbs.storeWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function storeApi_returnTool(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.returnTool(wbs.mcWb, wbs.storeWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function storeApi_completeToolInspection(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.completeToolInspection(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_recordStockReconciliation(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    return StoreService.recordStockReconciliation(wbs.mcWb, wbs.storeWb, {}, payload || {});
  });
}

function storeApi_searchItemsAndTools(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = storeGetWorkbooks_();
    var q = payload && typeof payload === 'object' ? payload.QUERY : payload;
    return StoreService.searchItemsAndTools(wbs.mcWb, wbs.storeWb, {}, q || '');
  });
}
