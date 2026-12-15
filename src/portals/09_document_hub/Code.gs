/**
 * Code.gs — Portal 09 (09_DOCUMENT_HUB) Google Apps Script Entrypoints
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Document Hub')
    .addItem('Open Document Hub Workbench', 'showDocHubSidebar')
    .addItem('Open Document Release Console', 'showDocHubApprovalDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showDocHubSidebar() {
  var tpl = HtmlService.createTemplateFromFile('DocHubSidebar');
  SpreadsheetApp.getUi().showSidebar(tpl.evaluate().setTitle('BALSONS — 09 Document Hub').setWidth(420));
}

function showDocHubApprovalDialog() {
  var tpl = HtmlService.createTemplateFromFile('DocHubApprovalDialog');
  SpreadsheetApp.getUi().showModalDialog(tpl.evaluate().setWidth(760).setHeight(520), 'BALSONS — Document Release & Health Console');
}

function dhGetWorkbooks_() {
  return {
    mcWb: DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL')),
    docWb: DatabaseService.openWorkbook()
  };
}

function dhApi_getDocHubSummary() {
  return ErrorService.executeSafely(function () {
    var wbs = dhGetWorkbooks_();
    return DocHubService.getDocHubSummary(wbs.mcWb, wbs.docWb, {});
  });
}

function dhApi_registerDocument(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = dhGetWorkbooks_();
    return DocHubService.registerDocument(wbs.mcWb, wbs.docWb, {}, payload || {});
  });
}

function dhApi_approveReleaseDocument(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = dhGetWorkbooks_();
    return DocHubService.approveReleaseDocument(wbs.mcWb, wbs.docWb, {}, payload || {});
  });
}

function dhApi_auditDriveLinkHealth() {
  return ErrorService.executeSafely(function () {
    var wbs = dhGetWorkbooks_();
    return DocHubService.auditDriveLinkHealth(wbs.mcWb, wbs.docWb, {});
  });
}
