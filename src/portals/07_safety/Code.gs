/**
 * Code.gs — Portal 07 (07_SAFETY) Google Apps Script Entrypoints
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Safety')
    .addItem('Open Safety Workbench', 'showSafetySidebar')
    .addItem('Open Safety Permit & CAPA Console', 'showSafetyApprovalDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showSafetySidebar() {
  var tpl = HtmlService.createTemplateFromFile('SafetySidebar');
  SpreadsheetApp.getUi().showSidebar(tpl.evaluate().setTitle('BALSONS — 07 Safety').setWidth(420));
}

function showSafetyApprovalDialog() {
  var tpl = HtmlService.createTemplateFromFile('SafetyApprovalDialog');
  SpreadsheetApp.getUi().showModalDialog(tpl.evaluate().setWidth(760).setHeight(560), 'BALSONS — Safety Permits & CAPA Console');
}

function safGetWorkbooks_() {
  var opsId = ConfigService.getScriptProperty('WB_06_OPERATIONS_ID', '');
  return {
    mcWb: DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL')),
    safWb: DatabaseService.openWorkbook(),
    opsWb: opsId ? DatabaseService.openWorkbook(opsId) : null
  };
}

function safApi_getSafetySummary() {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.getSafetySummary(wbs.mcWb, wbs.safWb, {});
  });
}

function safApi_createArea(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.createArea(wbs.mcWb, wbs.safWb, {}, payload || {});
  });
}

function safApi_createPermitDraft(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.createPermitDraft(wbs.mcWb, wbs.safWb, {}, payload || {}, { opsWb: wbs.opsWb });
  });
}

function safApi_decidePermit(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.decidePermit(wbs.mcWb, wbs.safWb, {}, payload || {});
  });
}

function safApi_logIncident(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.logIncident(wbs.mcWb, wbs.safWb, {}, payload || {});
  });
}

function safApi_createCorrectiveAction(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.createCorrectiveAction(wbs.mcWb, wbs.safWb, {}, payload || {});
  });
}

function safApi_verifyCloseCapa(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = safGetWorkbooks_();
    return SafetyService.verifyCloseCapa(wbs.mcWb, wbs.safWb, {}, payload || {});
  });
}
