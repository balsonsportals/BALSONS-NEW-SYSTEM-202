/**
 * Code.gs — Portal 06 (06_OPERATIONS) Google Apps Script Entrypoints
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Operations')
    .addItem('Open Operations Workbench', 'showOperationsSidebar')
    .addItem('Open Work Order Approval Console', 'showOperationsApprovalDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showOperationsSidebar() {
  var tpl = HtmlService.createTemplateFromFile('OperationsSidebar');
  SpreadsheetApp.getUi().showSidebar(tpl.evaluate().setTitle('BALSONS — 06 Operations').setWidth(420));
}

function showOperationsApprovalDialog() {
  var tpl = HtmlService.createTemplateFromFile('OperationsApprovalDialog');
  SpreadsheetApp.getUi().showModalDialog(tpl.evaluate().setWidth(760).setHeight(560), 'BALSONS — Operations Work Order Console');
}

function opsGetWorkbooks_() {
  var opsWb = DatabaseService.openWorkbook();
  var mcWb = DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL'));
  var hrId = ConfigService.getScriptProperty('WB_02_HR_ID', '');
  var safId = ConfigService.getScriptProperty('WB_07_SAFETY_ID', '');
  return {
    mcWb: mcWb,
    opsWb: opsWb,
    hrWb: hrId ? DatabaseService.openWorkbook(hrId) : null,
    safetyWb: safId ? DatabaseService.openWorkbook(safId) : null
  };
}

function opsApi_getOperationsSummary() {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.getOperationsSummary(wbs.mcWb, wbs.opsWb, {});
  });
}

function opsApi_registerEquipment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.registerEquipment(wbs.mcWb, wbs.opsWb, {}, payload || {});
  });
}

function opsApi_createWorkOrder(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.createWorkOrder(wbs.mcWb, wbs.opsWb, {}, payload || {}, { hrWb: wbs.hrWb, safetyWb: wbs.safetyWb });
  });
}

function opsApi_decideWorkOrder(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.decideWorkOrder(wbs.mcWb, wbs.opsWb, {}, payload || {}, { safetyWb: wbs.safetyWb });
  });
}

function opsApi_deployEquipment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.deployEquipment(wbs.mcWb, wbs.opsWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function opsApi_recordDailyProgress(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.recordDailyProgress(wbs.mcWb, wbs.opsWb, {}, payload || {});
  });
}

function opsApi_recordEquipmentLog(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.recordEquipmentLog(wbs.mcWb, wbs.opsWb, {}, payload || {});
  });
}

function opsApi_recordDowntime(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = opsGetWorkbooks_();
    return OperationsService.recordDowntime(wbs.mcWb, wbs.opsWb, {}, payload || {});
  });
}
