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
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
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

function geResolveTriggerCtx_() {
  var email = '';
  if (typeof Session !== 'undefined' && Session && typeof Session.getEffectiveUser === 'function') {
    var u = Session.getEffectiveUser();
    email = u && typeof u.getEmail === 'function' ? String(u.getEmail() || '').trim().toLowerCase() : '';
  }
  if (!email) {
    throw ErrorService.createAppError('ERR_AUTH_IDENTITY_UNAVAILABLE', 'Trigger effective user email is unavailable.');
  }
  return { activeEmail: email, executionMode: 'TIME_TRIGGER' };
}

function geJob_runDailyOverdueRgpCheck() {
  return DatabaseService.withLock(function () {
    var wbs = geGetWorkbooks_();
    var trigCtx = geResolveTriggerCtx_();
    var todayYmd = new Date().toISOString().slice(0, 10);
    var overdueRes = GateEntryService.flagOverdueGatePasses(wbs.mcWb, wbs.gateWb, trigCtx, todayYmd);
    var summaryRes = GateEntryService.generateDailySummary(wbs.mcWb, wbs.gateWb, trigCtx, todayYmd);
    return {
      ok: true,
      date: todayYmd,
      newlyFlaggedCount: (overdueRes && overdueRes.flaggedCount) || 0,
      summaryId: summaryRes && summaryRes.SUMMARY_ID
    };
  });
}

function geApi_installDailyRgpTrigger() {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    GateEntryService.assertAutomationAdmin(wbs.mcWb, {}, 'INSTALL_DAILY_RGP_CHECK');
    if (typeof ScriptApp === 'undefined' || !ScriptApp || typeof ScriptApp.getProjectTriggers !== 'function') {
      throw ErrorService.createAppError('ERR_SYS_CONFIG', 'ScriptApp trigger service is unavailable in this runtime.');
    }
    var removed = 0;
    var existing = ScriptApp.getProjectTriggers();
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].getHandlerFunction && existing[i].getHandlerFunction() === 'geJob_runDailyOverdueRgpCheck') {
        ScriptApp.deleteTrigger(existing[i]);
        removed += 1;
      }
    }
    var trig = ScriptApp.newTrigger('geJob_runDailyOverdueRgpCheck').timeBased().everyDays(1).atHour(8).create();
    return {
      installed: true,
      removedPrevious: removed,
      handler: 'geJob_runDailyOverdueRgpCheck',
      triggerId: trig && typeof trig.getUniqueId === 'function' ? trig.getUniqueId() : 'CREATED',
      cadence: 'DAILY_08_00'
    };
  });
}

function geApi_removeDailyRgpTrigger() {
  return ErrorService.executeSafely(function () {
    var wbs = geGetWorkbooks_();
    GateEntryService.assertAutomationAdmin(wbs.mcWb, {}, 'REMOVE_DAILY_RGP_CHECK');
    if (typeof ScriptApp === 'undefined' || !ScriptApp || typeof ScriptApp.getProjectTriggers !== 'function') {
      throw ErrorService.createAppError('ERR_SYS_CONFIG', 'ScriptApp trigger service is unavailable in this runtime.');
    }
    var removed = 0;
    var existing = ScriptApp.getProjectTriggers();
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].getHandlerFunction && existing[i].getHandlerFunction() === 'geJob_runDailyOverdueRgpCheck') {
        ScriptApp.deleteTrigger(existing[i]);
        removed += 1;
      }
    }
    return { removed: removed, handler: 'geJob_runDailyOverdueRgpCheck' };
  });
}
