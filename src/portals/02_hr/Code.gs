/**
 * Code.gs — Portal 02 (02_HR) Google Apps Script Entrypoints
 * Container-bound menu hooks, HTML Service UI openers, and ErrorService-wrapped RPC endpoints.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS HR')
    .addItem('Open HR Governance Sidebar', 'showHrSidebar')
    .addItem('Open HR Lifecycle Request Panel', 'showHrRequestDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showHrSidebar() {
  var tpl = HtmlService.createTemplateFromFile('HRSidebar');
  var out = tpl.evaluate().setTitle('BALSONS — 02 HR').setWidth(420);
  SpreadsheetApp.getUi().showSidebar(out);
}

function showHrRequestDialog() {
  var tpl = HtmlService.createTemplateFromFile('HRRequestDialog');
  var out = tpl.evaluate().setWidth(760).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(out, 'BALSONS — HR Lifecycle Requests');
}

function hrGetWorkbooks_() {
  var hrWb = DatabaseService.openWorkbook();
  var mcId = ConfigService.getWorkbookId('00_MASTER_CONTROL');
  var mcWb = DatabaseService.openWorkbook(mcId);
  var docId = ConfigService.getScriptProperty('WB_09_DOCUMENT_HUB_ID', '');
  return { mcWb: mcWb, hrWb: hrWb, docWb: docId ? DatabaseService.openWorkbook(docId) : null };
}

function hrApi_getDashboardAndSummary() {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.getDashboardAndSummary(wbs.mcWb, wbs.hrWb, {});
  });
}

function hrApi_createDepartment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.createDepartment(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_createDesignation(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.createDesignation(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_onboardEmployee(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.onboardEmployee(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_transferEmployee(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.transferEmployee(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_separateEmployee(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.separateEmployee(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_registerContractor(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.registerContractor(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_registerContractorWorker(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.registerContractorWorker(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_addEmployeeDocument(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.addEmployeeDocument(wbs.mcWb, wbs.hrWb, {}, payload || {}, { docWb: wbs.docWb });
  });
}

function hrApi_addTrainingRecord(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.addTrainingRecord(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_addQualificationRecord(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.addQualificationRecord(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_submitHrRequest(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.submitHrRequest(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_decideHrRequest(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.decideHrRequest(wbs.mcWb, wbs.hrWb, {}, payload || {});
  });
}

function hrApi_getMinimisedEmployeeFeed() {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    return HRService.getMinimisedEmployeeFeed(wbs.mcWb, wbs.hrWb, {});
  });
}

function hrApi_getContractorEligibilityFeed(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = hrGetWorkbooks_();
    var cid = payload && typeof payload === 'object' ? payload.CONTRACTOR_ID : payload;
    return HRService.getContractorEligibilityFeed(wbs.mcWb, wbs.hrWb, {}, cid);
  });
}
