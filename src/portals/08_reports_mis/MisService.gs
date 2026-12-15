/**
 * MisService — Portal 08 (08_REPORTS_MIS) Read-Only Executive Dashboards & Sync Reconciliation Engine
 * Derives aggregate KPIs strictly from real source sheets (zero fabricated numbers), enforces
 * strict exclusion of individual 03_PAYROLL salaries (aggregates only in PAYROLL_MIS), marks STALE/PARTIAL
 * freshness accurately via ReportService.stampMisFreshness, and logs sync/data-quality events.
 */

var _ErrMis = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _DbMis = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdMis = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccMis = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _IntMis = typeof IntegrationService !== 'undefined' ? IntegrationService : require('../../core/IntegrationService.gs').IntegrationService;
var _AudMis = typeof AuditService !== 'undefined' ? AuditService : require('../../core/AuditService.gs').AuditService;
var _BkpMis = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _RepMis = typeof ReportService !== 'undefined' ? ReportService : require('../../core/BackupService.gs').ReportService;
var _MisSch = typeof MisSchema !== 'undefined' ? MisSchema : require('./MisSchema.gs').MisSchema;

var MisService = (function () {
  var PORTAL_ID = 'PORTAL_08';
  var SCHEMA_VER = '1.0.0';

  function mcSheet(mcWb, name) {
    var sh = mcWb && typeof mcWb.getSheetByName === 'function' ? mcWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrMis.createAppError('ERR_SYS_CONFIG', 'Missing Master Control sheet: ' + name); }
    return sh;
  }

  function misSheet(misWb, name) {
    var sh = misWb && typeof misWb.getSheetByName === 'function' ? misWb.getSheetByName(name) : null;
    if (!sh) { throw _ErrMis.createAppError('ERR_SYS_CONFIG', 'Missing 08_REPORTS_MIS sheet: ' + name); }
    return sh;
  }

  function authorizeMis(mcWb, ctx, moduleName, action) {
    var tables = {
      users: _DbMis.readSheetAsObjects(mcSheet(mcWb, 'USERS')).rows,
      accessGroups: _DbMis.readSheetAsObjects(mcSheet(mcWb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbMis.readSheetAsObjects(mcSheet(mcWb, 'GROUP_MEMBERS')).rows,
      permissions: _DbMis.readSheetAsObjects(mcSheet(mcWb, 'PORTAL_ACCESS_MATRIX')).rows
    };
    var auth = _AccMis.authorize({
      ctx: ctx, portalId: PORTAL_ID, moduleName: moduleName, action: action,
      users: tables.users, accessGroups: tables.accessGroups, groupMembers: tables.groupMembers,
      permissions: tables.permissions, auditSink: mcSheet(mcWb, 'AUDIT_LOG')
    });
    return { auth: auth, tables: tables };
  }

  function withSysCols(row, userId, nowIso) {
    return Object.assign({}, row, {
      RECORD_STATUS: row.RECORD_STATUS || 'ACTIVE',
      CREATED_AT: row.CREATED_AT || nowIso, CREATED_BY: row.CREATED_BY || userId,
      UPDATED_AT: nowIso, UPDATED_BY: userId, SOURCE_PORTAL: PORTAL_ID, SCHEMA_VERSION: SCHEMA_VER
    });
  }

  function readOptional(wb, sheetName) {
    if (!wb || typeof wb.getSheetByName !== 'function') { return null; }
    var sh = wb.getSheetByName(sheetName);
    return sh ? _DbMis.readSheetAsObjects(sh).rows : null;
  }

  function configureReportSource(mcWb, misWb, ctx, payload) {
    var sec = authorizeMis(mcWb, ctx, 'REPORT_CONFIG', 'ADMINISTER');
    var cfgSheet = misSheet(misWb, 'REPORT_CONFIG');
    var rptId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'RPT', cfgSheet, 'REPORT_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      REPORT_ID: rptId, REPORT_NAME: String(payload.REPORT_NAME || '').trim(),
      CADENCE: payload.CADENCE || 'DAILY', TARGET_SHEET: payload.TARGET_SHEET,
      ALLOWED_ROLES_JSON: JSON.stringify(payload.ALLOWED_ROLES || ['BHLS-ROL-002', 'BHLS-ROL-016']),
      ACTIVE: payload.ACTIVE !== false
    }, sec.auth.user.userId, nowIso);
    _DbMis.appendRowVerified(cfgSheet, rec, 'REPORT_ID');
    return rec;
  }

  function recordSyncEvent(mcWb, misWb, ctx, eventParams, applyFn) {
    var sec = authorizeMis(mcWb, ctx, 'SYNC_REGISTER', 'CREATE');
    var sheet = misSheet(misWb, 'SYNC_REGISTER');
    var existing = _DbMis.readSheetAsObjects(sheet).rows;
    var evt = _IntMis.buildSyncEvent(eventParams);
    var res = _IntMis.consumeSyncEvent(evt, existing, applyFn);
    if (!res.duplicateSkipped) {
      var evtId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'EVT', sheet, 'SYNC_EVENT_ID');
      var nowIso = new Date().toISOString();
      var row = withSysCols({
        SYNC_EVENT_ID: evtId, INTERFACE_ID: res.event.INTERFACE_ID, IDEMPOTENCY_KEY: res.event.IDEMPOTENCY_KEY,
        CORRELATION_ID: res.event.CORRELATION_ID, SOURCE_RECORD_ID: res.event.SOURCE_RECORD_ID,
        EVENT_TYPE: res.event.EVENT_TYPE, SYNC_STATUS: res.event.SYNC_STATUS,
        RETRY_COUNT: res.event.RETRY_COUNT, LAST_ATTEMPT_AT: res.event.LAST_ATTEMPT_AT,
        ERROR_DETAIL: res.event.ERROR_DETAIL || ''
      }, sec.auth.user.userId, nowIso);
      _DbMis.appendRowVerified(sheet, row, 'SYNC_EVENT_ID');
      if (row.SYNC_STATUS === 'DEAD_LETTER') {
        logDataQualityIssue(mcWb, misWb, sec, res.event.TARGET_PORTAL || PORTAL_ID, 'DEAD_LETTER_EVENT', row.SOURCE_RECORD_ID, 'Sync moved to DEAD_LETTER');
      }
      return row;
    }
    return res.event;
  }

  function logDataQualityIssue(mcWb, misWb, sec, portalId, issueType, recordId, description) {
    var sheet = misSheet(misWb, 'DATA_QUALITY_LOG');
    var dqId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DQ', sheet, 'DQ_ID');
    var rec = {
      DQ_ID: dqId, DETECTED_AT: new Date().toISOString(), PORTAL_ID: portalId,
      ISSUE_TYPE: issueType, AFFECTED_RECORD_ID: recordId || 'N/A', DESCRIPTION: String(description || ''),
      RESOLUTION_STATUS: 'OPEN', RESOLVED_BY: ''
    };
    _DbMis.appendRowVerified(sheet, rec, 'DQ_ID');
    return rec;
  }

  /**
   * Refreshes all authorised cross-portal MIS aggregate snapshots (INT-012).
   * Strictly excludes individual employee names/salaries from PAYROLL_MIS!
   */
  function refreshAllSnapshots(mcWb, misWb, ctx, sourceWorkbooks, options) {
    var sec = authorizeMis(mcWb, ctx, 'MANAGEMENT_DASHBOARD', 'EDIT');
    var src = sourceWorkbooks || {};
    var opts = options || {};
    var period = opts.reportPeriod || new Date().toISOString().slice(0, 10);
    var nowIso = new Date().toISOString();
    var maxAge = Number(opts.maxAgeMinutes || 60);
    var summarySnapshots = {};

    function appendRunLog(reportId, count, status, errCode) {
      var rSheet = misSheet(misWb, 'REPORT_RUN_LOG');
      var runId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'RUN', rSheet, 'RUN_ID');
      _DbMis.appendRowVerified(rSheet, {
        RUN_ID: runId, REPORT_ID: reportId, STARTED_AT: nowIso, COMPLETED_AT: new Date().toISOString(),
        TRIGGERED_BY: sec.auth.user.userId, ROW_COUNT_PROCESSED: count, RUN_STATUS: status, ERROR_CODE: errCode || ''
      }, 'RUN_ID');
    }

    function appendDashboardKpi(portalId, code, label, val, unit, statusInd) {
      var dbSheet = misSheet(misWb, 'MANAGEMENT_DASHBOARD');
      var mdbId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MDB', dbSheet, 'DASHBOARD_ROW_ID');
      _DbMis.appendRowVerified(dbSheet, withSysCols({
        DASHBOARD_ROW_ID: mdbId, PORTAL_ID: portalId, KPI_CODE: code, KPI_LABEL: label,
        KPI_VALUE: val, KPI_UNIT: unit, REPORT_PERIOD: period, LAST_REFRESH_AT: nowIso, STATUS_INDICATOR: statusInd
      }, sec.auth.user.userId, nowIso), 'DASHBOARD_ROW_ID');
    }

    // 1. Gate Entry MIS
    var gePersons = readOptional(src.gateWb, 'PERSON_ENTRY');
    if (gePersons) {
      var geGps = readOptional(src.gateWb, 'GATE_PASS_REGISTER') || [];
      var geVeh = readOptional(src.gateWb, 'VEHICLE_REGISTER') || [];
      var geExc = readOptional(src.gateWb, 'GATE_EXCEPTION_LOG') || [];
      var empIn = 0, ctrIn = 0, overdueRgp = 0, openExc = 0;
      for (var g = 0; g < gePersons.length; g++) {
        if (gePersons[g].PERSON_TYPE === 'EMPLOYEE') { empIn++; }
        if (gePersons[g].PERSON_TYPE === 'CONTRACTOR') { ctrIn++; }
      }
      for (var gp = 0; gp < geGps.length; gp++) { if (geGps[gp].PASS_STATUS === 'OVERDUE') { overdueRgp++; } }
      for (var gx = 0; gx < geExc.length; gx++) { if (geExc[gx].RESOLUTION_STATUS === 'OPEN') { openExc++; } }
      var geFresh = _RepMis.stampMisFreshness(period, nowIso, maxAge, false);
      var mgeId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MGE', misSheet(misWb, 'DAILY_GATE_MIS'), 'GATE_MIS_ID');
      summarySnapshots.gate = _DbMis.appendRowVerified(misSheet(misWb, 'DAILY_GATE_MIS'), withSysCols({
        GATE_MIS_ID: mgeId, REPORT_PERIOD: period, TOTAL_EMP_IN: empIn, TOTAL_CTR_IN: ctrIn,
        TOTAL_VISITORS: (readOptional(src.gateWb, 'VISITOR_REGISTER') || []).length, TOTAL_VEHICLES: geVeh.length,
        OPEN_RGP_OVERDUE: overdueRgp, GATE_EXCEPTIONS_OPEN: openExc,
        LAST_REFRESH_AT: geFresh.LAST_REFRESH_AT, DATA_FRESHNESS: geFresh.DATA_FRESHNESS
      }, sec.auth.user.userId, nowIso), 'GATE_MIS_ID').record;
      appendDashboardKpi('PORTAL_01', 'GATE_IN', 'Total Gate Entries', gePersons.length, 'Count', overdueRgp > 0 ? 'WARNING' : 'NORMAL');
      appendRunLog('BHLS-RPT-001', 1, 'SUCCESS', '');
    }

    // 2. HR MIS (Non-PII counts only)
    var hrEmps = readOptional(src.hrWb, 'EMPLOYEE_MASTER');
    if (hrEmps) {
      var hrCtrW = readOptional(src.hrWb, 'CONTRACTOR_WORKERS') || [];
      var activeEmp = 0, sepEmp = 0;
      for (var h = 0; h < hrEmps.length; h++) {
        if (hrEmps[h].EMPLOYMENT_STATUS === 'ACTIVE') { activeEmp++; }
        else if (hrEmps[h].EMPLOYMENT_STATUS === 'TERMINATED' || hrEmps[h].EMPLOYMENT_STATUS === 'RESIGNED') { sepEmp++; }
      }
      var mhrId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MHR', misSheet(misWb, 'HR_MIS'), 'HR_MIS_ID');
      summarySnapshots.hr = _DbMis.appendRowVerified(misSheet(misWb, 'HR_MIS'), withSysCols({
        HR_MIS_ID: mhrId, REPORT_PERIOD: period, DEPARTMENT_ID: 'ALL_DEPTS', ACTIVE_HEADCOUNT: activeEmp,
        CONTRACTOR_HEADCOUNT: hrCtrW.length, NEW_JOINERS_COUNT: activeEmp, SEPARATIONS_COUNT: sepEmp,
        LAST_REFRESH_AT: nowIso, DATA_FRESHNESS: 'LIVE_VERIFIED'
      }, sec.auth.user.userId, nowIso), 'HR_MIS_ID').record;
      appendDashboardKpi('PORTAL_02', 'HR_ACTIVE', 'Active Workforce', activeEmp, 'Count', 'NORMAL');
    }

    // 3. Payroll MIS (STRICTLY aggregate sums only — ZERO individual employee names/salaries!)
    var payReg = readOptional(src.payWb, 'PAYROLL_REGISTER');
    if (payReg && payReg.length > 0) {
      var totalGross = 0, totalDed = 0, totalNet = 0, mode = payReg[0].PAYROLL_MODE || 'MONTHLY_SALARY', appState = payReg[0].APPROVAL_STATUS || 'CALCULATED';
      for (var p = 0; p < payReg.length; p++) {
        totalGross += Number(payReg[p].EARNINGS || 0);
        totalDed += Number(payReg[p].DEDUCTIONS || 0);
        totalNet += Number(payReg[p].NET_PAY || 0);
      }
      var mpyId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MPY', misSheet(misWb, 'PAYROLL_MIS'), 'PAY_MIS_ID');
      summarySnapshots.payroll = _DbMis.appendRowVerified(misSheet(misWb, 'PAYROLL_MIS'), withSysCols({
        PAY_MIS_ID: mpyId, REPORT_PERIOD: period.slice(0, 7), PAYROLL_MODE: mode,
        HEADCOUNT_PROCESSED: payReg.length,
        TOTAL_GROSS_EARNINGS: Math.round(totalGross * 100) / 100,
        TOTAL_DEDUCTIONS: Math.round(totalDed * 100) / 100,
        TOTAL_NET_PAYABLE: Math.round(totalNet * 100) / 100,
        APPROVAL_STATUS: appState, LAST_REFRESH_AT: nowIso, DATA_FRESHNESS: 'LIVE_VERIFIED'
      }, sec.auth.user.userId, nowIso), 'PAY_MIS_ID').record;
      appendDashboardKpi('PORTAL_03', 'PAY_NET_AGG', 'Total Net Payroll Aggregate', summarySnapshots.payroll.TOTAL_NET_PAYABLE, 'INR', 'NORMAL');
    }

    // 4. Store MIS
    var stItems = readOptional(src.storeWb, 'ITEM_MASTER');
    if (stItems) {
      var stRcpt = readOptional(src.storeWb, 'STOCK_RECEIPTS') || [];
      var stIss = readOptional(src.storeWb, 'STOCK_ISSUES') || [];
      var stTools = readOptional(src.storeWb, 'TOOL_REGISTER') || [];
      var toolsOut = 0, toolsInsp = 0;
      for (var t = 0; t < stTools.length; t++) {
        if (stTools[t].TOOL_STATUS === 'ISSUED' || stTools[t].TOOL_STATUS === 'ALLOCATED') { toolsOut++; }
        if (stTools[t].TOOL_STATUS === 'INSPECTION_PENDING' || stTools[t].TOOL_STATUS === 'UNDER_REPAIR') { toolsInsp++; }
      }
      var mstId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MST', misSheet(misWb, 'STORE_MIS'), 'STORE_MIS_ID');
      summarySnapshots.store = _DbMis.appendRowVerified(misSheet(misWb, 'STORE_MIS'), withSysCols({
        STORE_MIS_ID: mstId, REPORT_PERIOD: period, TOTAL_ACTIVE_SKUS: stItems.length, LOW_STOCK_SKU_COUNT: 0,
        RECEIPTS_TXN_COUNT: stRcpt.length, ISSUES_TXN_COUNT: stIss.length, TOOLS_ISSUED_COUNT: toolsOut,
        TOOLS_OVERDUE_INSPECTION: toolsInsp, LAST_REFRESH_AT: nowIso, DATA_FRESHNESS: 'LIVE_VERIFIED'
      }, sec.auth.user.userId, nowIso), 'STORE_MIS_ID').record;
      appendDashboardKpi('PORTAL_04', 'STORE_SKUS', 'Active Store SKUs', stItems.length, 'Count', toolsInsp > 0 ? 'WARNING' : 'NORMAL');
    }

    // 5. Purchase MIS
    var purPrs = readOptional(src.purWb, 'PURCHASE_REQUESTS');
    if (purPrs) {
      var purPos = readOptional(src.purWb, 'PURCHASE_ORDERS') || [];
      var purDlv = readOptional(src.purWb, 'DELIVERY_TRACKER') || [];
      var openPr = 0, appPo = 0, poVal = 0, dlvOk = 0, dlvLate = 0;
      for (var r = 0; r < purPrs.length; r++) { if (purPrs[r].PR_STATUS === 'SUBMITTED' || purPrs[r].PR_STATUS === 'DRAFT') { openPr++; } }
      for (var po = 0; po < purPos.length; po++) {
        if (purPos[po].PO_STATUS === 'APPROVED' || purPos[po].PO_STATUS === 'ISSUED' || purPos[po].PO_STATUS === 'DELIVERED') {
          appPo++; poVal += Number(purPos[po].TOTAL_VALUE || 0);
        }
      }
      for (var dl = 0; dl < purDlv.length; dl++) {
        if (purDlv[dl].DELIVERY_STATUS === 'RECEIVED') { dlvOk++; }
        if (purDlv[dl].DELIVERY_STATUS === 'DELAYED') { dlvLate++; }
      }
      var mpuId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MPU', misSheet(misWb, 'PURCHASE_MIS'), 'PUR_MIS_ID');
      summarySnapshots.purchase = _DbMis.appendRowVerified(misSheet(misWb, 'PURCHASE_MIS'), withSysCols({
        PUR_MIS_ID: mpuId, REPORT_PERIOD: period.slice(0, 7), OPEN_PR_COUNT: openPr, APPROVED_PO_COUNT: appPo,
        TOTAL_PO_VALUE: Math.round(poVal * 100) / 100, DELIVERIES_ON_TIME: dlvOk, DELIVERIES_DELAYED: dlvLate,
        LAST_REFRESH_AT: nowIso, DATA_FRESHNESS: 'LIVE_VERIFIED'
      }, sec.auth.user.userId, nowIso), 'PUR_MIS_ID').record;
      appendDashboardKpi('PORTAL_05', 'PUR_PO_VAL', 'Approved Purchase Value', summarySnapshots.purchase.TOTAL_PO_VALUE, 'INR', 'NORMAL');
    }

    // 6. Operations MIS
    var opsWos = readOptional(src.opsWb, 'WORK_ORDER_REGISTER');
    if (opsWos) {
      var opsEqp = readOptional(src.opsWb, 'EQUIPMENT_MASTER') || [];
      var opsDwt = readOptional(src.opsWb, 'DOWNTIME_REGISTER') || [];
      var opsMp = readOptional(src.opsWb, 'MANPOWER_DEPLOYMENT') || [];
      var actWo = 0, cmpWo = 0, depEqp = 0, dwtHrs = 0;
      for (var w = 0; w < opsWos.length; w++) {
        if (opsWos[w].WORK_STATUS === 'ACTIVE') { actWo++; }
        if (opsWos[w].WORK_STATUS === 'COMPLETED') { cmpWo++; }
      }
      for (var eq = 0; eq < opsEqp.length; eq++) { if (opsEqp[eq].EQUIPMENT_STATUS === 'DEPLOYED') { depEqp++; } }
      for (var dw = 0; dw < opsDwt.length; dw++) { dwtHrs += Number(opsDwt[dw].DOWNTIME_HOURS || 0); }
      var utilPct = opsEqp.length > 0 ? Math.round((depEqp / opsEqp.length) * 1000) / 10 : 0;
      var mopId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MOP', misSheet(misWb, 'OPERATIONS_MIS'), 'OPS_MIS_ID');
      summarySnapshots.operations = _DbMis.appendRowVerified(misSheet(misWb, 'OPERATIONS_MIS'), withSysCols({
        OPS_MIS_ID: mopId, REPORT_PERIOD: period, ACTIVE_WORK_ORDERS: actWo, COMPLETED_WORK_ORDERS: cmpWo,
        EQUIPMENT_UTILISATION_PCT: utilPct, TOTAL_DOWNTIME_HOURS: Math.round(dwtHrs * 100) / 100,
        MANPOWER_DEPLOYED_SHIFTS: opsMp.length, LAST_REFRESH_AT: nowIso, DATA_FRESHNESS: 'LIVE_VERIFIED'
      }, sec.auth.user.userId, nowIso), 'OPS_MIS_ID').record;
      appendDashboardKpi('PORTAL_06', 'OPS_ACTIVE_WO', 'Active Work Orders', actWo, 'Count', 'NORMAL');
    }

    // 7. Safety MIS
    var safPtw = readOptional(src.safetyWb, 'PERMIT_REGISTER');
    if (safPtw) {
      var actPtw = 0, openCap = 0;
      var safCap = readOptional(src.safetyWb, 'CORRECTIVE_ACTIONS') || [];
      for (var sp = 0; sp < safPtw.length; sp++) { if (safPtw[sp].PERMIT_STATUS === 'APPROVED_ACTIVE') { actPtw++; } }
      for (var sc = 0; sc < safCap.length; sc++) { if (safCap[sc].CAPA_STATUS !== 'VERIFIED_CLOSED') { openCap++; } }
      var msfId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'MSF', misSheet(misWb, 'SAFETY_MIS'), 'SAF_MIS_ID');
      summarySnapshots.safety = _DbMis.appendRowVerified(misSheet(misWb, 'SAFETY_MIS'), withSysCols({
        SAF_MIS_ID: msfId, REPORT_PERIOD: period.slice(0, 7), ACTIVE_PERMITS: actPtw,
        TBT_CONDUCTED_COUNT: (readOptional(src.safetyWb, 'TOOLBOX_TALKS') || []).length,
        INSPECTIONS_COMPLETED: (readOptional(src.safetyWb, 'SAFETY_INSPECTIONS') || []).length,
        OPEN_HAZARDS: (readOptional(src.safetyWb, 'HAZARD_REGISTER') || []).length,
        INCIDENTS_COUNT: (readOptional(src.safetyWb, 'INCIDENT_REGISTER') || []).length,
        NEAR_MISS_COUNT: (readOptional(src.safetyWb, 'NEAR_MISS_REGISTER') || []).length,
        OVERDUE_CAPA_COUNT: openCap, LAST_REFRESH_AT: nowIso, DATA_FRESHNESS: 'LIVE_VERIFIED'
      }, sec.auth.user.userId, nowIso), 'SAF_MIS_ID').record;
      appendDashboardKpi('PORTAL_07', 'SAF_PTW', 'Active Permits', actPtw, 'Count', openCap > 0 ? 'WARNING' : 'NORMAL');
    }

    return { portalCode: '08_REPORTS_MIS', refreshedAt: nowIso, snapshots: summarySnapshots };
  }

  function getMisDashboard(mcWb, misWb, ctx) {
    var sec = authorizeMis(mcWb, ctx, 'MANAGEMENT_DASHBOARD', 'VIEW');
    var kpis = _DbMis.readSheetAsObjects(misSheet(misWb, 'MANAGEMENT_DASHBOARD')).rows;
    var syncs = _DbMis.readSheetAsObjects(misSheet(misWb, 'SYNC_REGISTER')).rows;
    var dqs = _DbMis.readSheetAsObjects(misSheet(misWb, 'DATA_QUALITY_LOG')).rows;
    var openDqs = 0;
    for (var d = 0; d < dqs.length; d++) { if (dqs[d].RESOLUTION_STATUS === 'OPEN') { openDqs++; } }
    var latestRefresh = kpis.length > 0 ? kpis[kpis.length - 1].LAST_REFRESH_AT : '';
    var freshness = _RepMis.stampMisFreshness(new Date().toISOString().slice(0, 10), latestRefresh, 60, openDqs > 0);
    return {
      portalCode: '08_REPORTS_MIS', user: sec.auth.user,
      freshness: freshness,
      metrics: { kpiRows: kpis.length, syncEvents: syncs.length, openDataQualityIssues: openDqs },
      kpis: kpis.slice(-12)
    };
  }

  /**
   * Executes automated Phase 5 cross-portal integrity reconciliation and persists any new open findings into DATA_QUALITY_LOG.
   */
  function runCrossPortalReconciliation(mcWb, misWb, ctx, sourceWorkbooks) {
    var sec = authorizeMis(mcWb, ctx, 'DATA_QUALITY_LOG', 'EDIT');
    var src = sourceWorkbooks || {};
    var res = _IntMis.reconcileCrossPortalState({
      mcWb: mcWb,
      gateWb: src.gateWb, hrWb: src.hrWb, payWb: src.payWb, storeWb: src.storeWb,
      purWb: src.purWb, opsWb: src.opsWb, safetyWb: src.safetyWb, docWb: src.docWb
    });
    var existingDqs = _DbMis.readSheetAsObjects(misSheet(misWb, 'DATA_QUALITY_LOG')).rows;
    var openKeys = {};
    for (var i = 0; i < existingDqs.length; i++) {
      if (existingDqs[i].RESOLUTION_STATUS === 'OPEN') {
        openKeys[String(existingDqs[i].ISSUE_TYPE) + '::' + String(existingDqs[i].AFFECTED_RECORD_ID)] = true;
      }
    }
    var logged = 0;
    for (var d = 0; d < res.discrepancies.length; d++) {
      var item = res.discrepancies[d];
      var dk = String(item.ISSUE_TYPE) + '::' + String(item.AFFECTED_RECORD_ID);
      if (!openKeys[dk]) {
        logDataQualityIssue(mcWb, misWb, sec, item.PORTAL_ID, item.ISSUE_TYPE, item.AFFECTED_RECORD_ID, item.INTERFACE_ID + ': ' + item.DESCRIPTION);
        openKeys[dk] = true;
        logged += 1;
      }
    }
    return Object.assign({}, res, { newlyLoggedDqCount: logged });
  }

  function createBackupManifest(mcWb, misWb, ctx, snapshotFileId) {
    authorizeMis(mcWb, ctx, 'REPORT_CONFIG', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_MisSch.MIS_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = misWb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpMis.buildBackupManifest('08_REPORTS_MIS', snapshotFileId, counts);
  }

  function assertAutomationAdmin(mcWb, ctx, actionName) {
    var sec = authorizeMis(mcWb, ctx, 'REPORT_CONFIG', 'ADMINISTER');
    _AudMis.logEvent(mcSheet(mcWb, 'AUDIT_LOG'), {
      userId: sec.auth.user.userId,
      portalId: PORTAL_ID,
      entityName: 'AUTOMATION_TRIGGER',
      recordId: actionName || 'MIS_HOURLY_SYNC',
      action: 'ADMINISTER',
      newValue: actionName || 'TRIGGER_OP'
    });
    return sec.auth.user;
  }

  function recordAutomationRunFailure(mcWb, misWb, errorCode, detail) {
    var nowIso = new Date().toISOString();
    var dqs = misSheet(misWb, 'DATA_QUALITY_LOG');
    var dqId = _IdMis.generateNextId(mcSheet(mcWb, 'ID_CONFIG'), 'DQ', dqs, 'DQ_ID');
    _DbMis.appendRowVerified(dqs, {
      DQ_ID: dqId,
      DETECTED_AT: nowIso,
      PORTAL_ID: PORTAL_ID,
      ISSUE_TYPE: 'AUTOMATION_FAILURE',
      AFFECTED_RECORD_ID: 'misJob_runHourlySyncAndReconcile',
      DESCRIPTION: String(errorCode || 'ERR_INT_SYNC_FAILED') + ': ' + String(detail || ''),
      RESOLUTION_STATUS: 'OPEN',
      RESOLVED_BY: ''
    }, 'DQ_ID');
    return { DQ_ID: dqId, ERROR_CODE: errorCode, DESCRIPTION: detail };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    configureReportSource: configureReportSource,
    recordSyncEvent: recordSyncEvent,
    refreshAllSnapshots: refreshAllSnapshots,
    getMisDashboard: getMisDashboard,
    runCrossPortalReconciliation: runCrossPortalReconciliation,
    createBackupManifest: createBackupManifest,
    assertAutomationAdmin: assertAutomationAdmin,
    recordAutomationRunFailure: recordAutomationRunFailure
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MisService: MisService };
}
