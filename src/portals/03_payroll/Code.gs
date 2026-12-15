/**
 * Code.gs — Portal 03 (03_PAYROLL) Google Apps Script Entrypoints
 * Strictly isolated RESTRICTED portal menu hooks, UI openers, and ErrorService RPC wrappers.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Payroll')
    .addItem('Open Payroll Workbench', 'showPayrollSidebar')
    .addItem('Open Payroll Approver Console', 'showPayrollApprovalDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showPayrollSidebar() {
  var tpl = HtmlService.createTemplateFromFile('PayrollSidebar');
  var out = tpl.evaluate().setTitle('BALSONS — 03 Payroll').setWidth(420);
  SpreadsheetApp.getUi().showSidebar(out);
}

function showPayrollApprovalDialog() {
  var tpl = HtmlService.createTemplateFromFile('PayrollApprovalDialog');
  var out = tpl.evaluate().setWidth(760).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(out, 'BALSONS — Restricted Payroll Approval Console');
}

function payGetWorkbooks_() {
  var payWb = DatabaseService.openWorkbook();
  var mcId = ConfigService.getWorkbookId('00_MASTER_CONTROL');
  var mcWb = DatabaseService.openWorkbook(mcId);
  var hrId = ConfigService.getScriptProperty('WB_02_HR_ID', '');
  return { mcWb: mcWb, payWb: payWb, hrWb: hrId ? DatabaseService.openWorkbook(hrId) : null };
}

function payApi_getPayrollSummary() {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.getPayrollSummary(wbs.mcWb, wbs.payWb, {});
  });
}

function payApi_setPayrollConfig(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.setPayrollConfig(wbs.mcWb, wbs.payWb, {}, payload || {});
  });
}

function payApi_createPayPeriod(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.createPayPeriod(wbs.mcWb, wbs.payWb, {}, payload || {});
  });
}

function payApi_recordAttendanceInput(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.recordAttendanceInput(wbs.mcWb, wbs.payWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function payApi_upsertSalaryStructure(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.upsertSalaryStructure(wbs.mcWb, wbs.payWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function payApi_calculatePayrollForPeriod(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.calculatePayrollForPeriod(wbs.mcWb, wbs.payWb, {}, payload || {}, { hrWb: wbs.hrWb });
  });
}

function payApi_submitPayrollAdjustment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.submitPayrollAdjustment(wbs.mcWb, wbs.payWb, {}, payload || {});
  });
}

function payApi_decidePayrollAdjustment(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.decidePayrollAdjustment(wbs.mcWb, wbs.payWb, {}, payload || {});
  });
}

function payApi_submitPeriodForApproval(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    var pid = payload && typeof payload === 'object' ? payload.PAY_PERIOD_ID : payload;
    return PayrollService.submitPeriodForApproval(wbs.mcWb, wbs.payWb, {}, pid);
  });
}

function payApi_decidePayrollPeriod(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.decidePayrollPeriod(wbs.mcWb, wbs.payWb, {}, payload || {});
  });
}

function payApi_closePayPeriod(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    var pid = payload && typeof payload === 'object' ? payload.PAY_PERIOD_ID : payload;
    return PayrollService.closePayPeriod(wbs.mcWb, wbs.payWb, {}, pid);
  });
}

function payApi_generatePayslip(payload) {
  return ErrorService.executeSafely(function () {
    var wbs = payGetWorkbooks_();
    return PayrollService.generatePayslip(wbs.mcWb, wbs.payWb, {}, payload || {});
  });
}
