/**
 * Code.gs — Portal 05 (05_PURCHASE) Google Apps Script Entrypoints
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Purchase')
    .addItem('Open Purchase Workbench', 'showPurchaseSidebar')
    .addItem('Open Purchase Approver Console', 'showPurchaseApprovalDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showPurchaseSidebar() {
  var tpl = HtmlService.createTemplateFromFile('PurchaseSidebar');
  SpreadsheetApp.getUi().showSidebar(tpl.evaluate().setTitle('BALSONS — 05 Purchase').setWidth(420));
}

function showPurchaseApprovalDialog() {
  var tpl = HtmlService.createTemplateFromFile('PurchaseApprovalDialog');
  SpreadsheetApp.getUi().showModalDialog(tpl.evaluate().setWidth(760).setHeight(560), 'BALSONS — Purchase Approval Console');
}

function purGetWorkbooks_() {
  var purWb = DatabaseService.openWorkbook();
  var mcWb = DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL'));
  var storeId = ConfigService.getScriptProperty('WB_04_STORE_ID', '');
  return { mcWb: mcWb, purWb: purWb, storeWb: storeId ? DatabaseService.openWorkbook(storeId) : null };
}

function purApi_getPurchaseSummary() {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.getPurchaseSummary(wbs.mcWb, wbs.purWb, {});
  });
}

function purApi_createVendor(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.createVendor(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_createPurchaseRequest(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.createPurchaseRequest(wbs.mcWb, wbs.purWb, {}, payload || {}, { storeWb: wbs.storeWb });
  });
}

function purApi_submitPurchaseRequest(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    var id = payload && typeof payload === 'object' ? payload.PR_ID : payload;
    return PurchaseService.submitPurchaseRequest(wbs.mcWb, wbs.purWb, {}, id);
  });
}

function purApi_decidePurchaseRequest(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.decidePurchaseRequest(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_recordQuotation(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.recordQuotation(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_submitComparativeStatement(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.submitComparativeStatement(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_approveComparativeStatement(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.approveComparativeStatement(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_createPurchaseOrder(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.createPurchaseOrder(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_decidePurchaseOrder(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.decidePurchaseOrder(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}

function purApi_trackDelivery(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = purGetWorkbooks_();
    return PurchaseService.trackDelivery(wbs.mcWb, wbs.purWb, {}, payload || {});
  });
}
