/**
 * Code.gs — Portal 01 (01_GATE_ENTRY) Google Apps Script Entrypoints
 * Container-bound menu hooks, HTML Service UI openers, and ErrorService-wrapped RPC endpoints.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Gate Entry')
    .addItem('Open Gate Entry Sidebar', 'showGateEntrySidebar')
    .addItem('Open Quick Mobile Gate Panel', 'showMobileGateDialog')
    .addToUi();
}

function includeHtml(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function showGateEntrySidebar() {
  var tpl = HtmlService.createTemplateFromFile('GateEntrySidebar');
  var out = tpl.evaluate().setTitle('BALSONS — 01 Gate Entry').setWidth(420);
  SpreadsheetApp.getUi().showSidebar(out);
}

function showMobileGateDialog() {
  var tpl = HtmlService.createTemplateFromFile('MobileGateDialog');
  var out = tpl.evaluate().setWidth(760).setHeight(580);
  SpreadsheetApp.getUi().showModalDialog(out, 'BALSONS — Quick Gate Movement Capture');
}

function geGetWorkbooks_() {
  var gateWb = DatabaseService.openWorkbook();
  var mcId = ConfigService.getWorkbookId('00_MASTER_CONTROL');
  var mcWb = DatabaseService.openWorkbook(mcId);
  var hrId = ConfigService.getScriptProperty('WB_02_HR_ID', '');
  var safId = ConfigService.getScriptProperty('WB_07_SAFETY_ID', '');
  var purId = ConfigService.getScriptProperty('WB_05_PURCHASE_ID', '');
  return {
    mcWb: mcWb,
    gateWb: gateWb,
    hrWb: hrId ? DatabaseService.openWorkbook(hrId) : null,
    safetyWb: safId ? DatabaseService.openWorkbook(safId) : null,
    purWb: purId ? DatabaseService.openWorkbook(purId) : null
  };
}

function geApi_getDashboardAndMuster() {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.getDashboardAndMuster(wbs.mcWb, wbs.gateWb, {});
  });
}

function geApi_recordPersonEntry(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordPersonEntry(wbs.mcWb, wbs.gateWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function geApi_recordPersonExit(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordPersonExit(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_recordVisitorEntry(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordVisitorEntry(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_recordVisitorExit(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordVisitorExit(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_recordVehicleEntry(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordVehicleEntry(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_recordVehicleExit(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordVehicleExit(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_issueApprovedGatePass(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.issueApprovedGatePass(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_flagOverdueGatePasses(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    var p = payload || {};
    return GateEntryService.flagOverdueGatePasses(wbs.mcWb, wbs.gateWb, {}, p.asOfDateYmd);
  });
}

function geApi_recordMaterialInward(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordMaterialInward(wbs.mcWb, wbs.gateWb, {}, payload || {}, { purWb: wbs.purWb });
  });
}

function geApi_recordMaterialOutward(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordMaterialOutward(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_recordToolEquipmentMovement(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.recordToolEquipmentMovement(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_verifyManualClearance(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.verifyManualClearance(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_raiseGateException(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.raiseGateException(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_resolveGateException(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.resolveGateException(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_generateDailySummary(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    var p = payload || {};
    return GateEntryService.generateDailySummary(wbs.mcWb, wbs.gateWb, {}, p.summaryDateYmd);
  });
}

function geApi_syncContractorEligibility(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    return GateEntryService.syncContractorEligibility(wbs.mcWb, wbs.gateWb, {}, payload || {});
  });
}

function geApi_syncContractorsLive(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    var p = payload || {};
    return GateEntryService.syncContractorsFromSources(wbs.mcWb, wbs.gateWb, {}, wbs.hrWb, wbs.safetyWb, p.asOfDateYmd);
  });
}
