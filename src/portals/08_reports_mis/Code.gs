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
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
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

function misResolveTriggerCtx_() {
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

function misJob_runHourlySyncAndReconcile() {
  return DatabaseService.withLock(function () {
    var wbs = misGetWorkbooks_();
    try {
      var trigCtx = misResolveTriggerCtx_();
      var snapRes = MisService.refreshAllSnapshots(wbs.mcWb, wbs.misWb, trigCtx, wbs, { maxAgeMinutes: 60 });
      var recRes = MisService.runCrossPortalReconciliation(wbs.mcWb, wbs.misWb, trigCtx, wbs);
      return { ok: true, refreshedAt: snapRes.refreshedAt, checksRun: recRes.checksRun, discrepanciesCount: recRes.discrepancies.length };
    } catch (err) {
      var msg = (err && err.message) ? err.message : String(err);
      var code = (err && err.code) ? err.code : 'ERR_INT_SYNC_FAILED';
      try { MisService.recordAutomationRunFailure(wbs.mcWb, wbs.misWb, code, msg); } catch (_ignore) {}
      throw err;
    }
  });
}

function misApi_installHourlyTrigger() {
  return ErrorService.executeSafely(function () {
    var wbs = misGetWorkbooks_();
    MisService.assertAutomationAdmin(wbs.mcWb, {}, 'INSTALL_HOURLY_SYNC');
    if (typeof ScriptApp === 'undefined' || !ScriptApp || typeof ScriptApp.getProjectTriggers !== 'function') {
      throw ErrorService.createAppError('ERR_SYS_CONFIG', 'ScriptApp trigger service is unavailable in this runtime.');
    }
    var removed = 0;
    var existing = ScriptApp.getProjectTriggers();
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].getHandlerFunction && existing[i].getHandlerFunction() === 'misJob_runHourlySyncAndReconcile') {
        ScriptApp.deleteTrigger(existing[i]);
        removed += 1;
      }
    }
    var trig = ScriptApp.newTrigger('misJob_runHourlySyncAndReconcile').timeBased().everyHours(1).create();
    return {
      installed: true,
      removedPrevious: removed,
      handler: 'misJob_runHourlySyncAndReconcile',
      triggerId: trig && typeof trig.getUniqueId === 'function' ? trig.getUniqueId() : 'CREATED',
      cadence: 'EVERY_1_HOUR'
    };
  });
}

function misApi_removeHourlyTrigger() {
  return ErrorService.executeSafely(function () {
    var wbs = misGetWorkbooks_();
    MisService.assertAutomationAdmin(wbs.mcWb, {}, 'REMOVE_HOURLY_SYNC');
    if (typeof ScriptApp === 'undefined' || !ScriptApp || typeof ScriptApp.getProjectTriggers !== 'function') {
      throw ErrorService.createAppError('ERR_SYS_CONFIG', 'ScriptApp trigger service is unavailable in this runtime.');
    }
    var removed = 0;
    var existing = ScriptApp.getProjectTriggers();
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].getHandlerFunction && existing[i].getHandlerFunction() === 'misJob_runHourlySyncAndReconcile') {
        ScriptApp.deleteTrigger(existing[i]);
        removed += 1;
      }
    }
    return { removed: removed, handler: 'misJob_runHourlySyncAndReconcile' };
  });
}

function misApi_getAutomationStatus() {
  return ErrorService.executeSafely(function () {
    var wbs = misGetWorkbooks_();
    var dash = MisService.getMisDashboard(wbs.mcWb, wbs.misWb, {});
    var triggers = [];
    if (typeof ScriptApp !== 'undefined' && ScriptApp && typeof ScriptApp.getProjectTriggers === 'function') {
      var list = ScriptApp.getProjectTriggers();
      for (var i = 0; i < list.length; i++) {
        triggers.push({
          handler: list[i].getHandlerFunction ? list[i].getHandlerFunction() : '',
          triggerId: list[i].getUniqueId ? list[i].getUniqueId() : ''
        });
      }
    }
    var runRows = DatabaseService.readSheetAsObjects(wbs.misWb.getSheetByName('REPORT_RUN_LOG')).rows;
    return {
      activeTriggers: triggers,
      lastRun: runRows.length > 0 ? runRows[runRows.length - 1] : null,
      freshness: dash.freshness,
      metrics: dash.metrics
    };
  });
}
