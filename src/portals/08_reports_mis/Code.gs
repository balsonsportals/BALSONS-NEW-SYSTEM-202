/**
 * Code.gs — Portal 08 (08_REPORTS_MIS) Google Apps Script Entrypoints
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Reports & MIS')
    .addItem('Open Executive MIS Sidebar', 'showMisSidebar')
    .addItem('Refresh Cross-Portal Snapshots', 'showMisRefreshDialog')
    .addToUi();
}

function includeHtml(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function showMisSidebar() {
  var tpl = HtmlService.createTemplateFromFile('MisSidebar');
  SpreadsheetApp.getUi().showSidebar(tpl.evaluate().setTitle('BALSONS — 08 Reports & MIS').setWidth(420));
}

function showMisRefreshDialog() {
  var tpl = HtmlService.createTemplateFromFile('MisRefreshDialog');
  SpreadsheetApp.getUi().showModalDialog(tpl.evaluate().setWidth(760).setHeight(520), 'BALSONS — MIS Refresh & Sync Console');
}

function misGetWorkbooks_() {
  function openOpt(key) {
    var id = ConfigService.getScriptProperty(key, '');
    return id ? DatabaseService.openWorkbook(id) : null;
  }
  var docId = ConfigService.getScriptProperty('WB_09_DOCUMENT_HUB_ID', '');
  return {
    mcWb: DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL')),
    misWb: DatabaseService.openWorkbook(),
    gateWb: openOpt('WB_01_GATE_ENTRY_ID'),
    hrWb: openOpt('WB_02_HR_ID'),
    payWb: openOpt('WB_03_PAYROLL_ID'),
    storeWb: openOpt('WB_04_STORE_ID'),
    purWb: openOpt('WB_05_PURCHASE_ID'),
    opsWb: openOpt('WB_06_OPERATIONS_ID'),
    safetyWb: openOpt('WB_07_SAFETY_ID'),
    docWb: docId ? DatabaseService.openWorkbook(docId) : null
  };
}

function misApi_getMisDashboard() {
  return ErrorService.executeSafely(function () {
    var wbs = misGetWorkbooks_();
    return MisService.getMisDashboard(wbs.mcWb, wbs.misWb, {});
  });
}

function misApi_refreshAllSnapshots(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = misGetWorkbooks_();
    return MisService.refreshAllSnapshots(wbs.mcWb, wbs.misWb, {}, wbs, payload || {});
  });
}

function misApi_runCrossPortalReconciliation() {
  return ErrorService.executeSafely(function () {
    var wbs = misGetWorkbooks_();
    return MisService.runCrossPortalReconciliation(wbs.mcWb, wbs.misWb, {}, wbs);
  });
}
