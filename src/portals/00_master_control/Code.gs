/**
 * Code.gs — Portal 00 (00_MASTER_CONTROL) Google Apps Script Entrypoints
 * Container-bound menu hooks, HTML Service UI openers, and wrapped public RPC functions.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('BALSONS Master Control')
    .addItem('Open Master Control Sidebar', 'showMasterControlSidebar')
    .addItem('Open Portal Launcher', 'showPortalLauncherDialog')
    .addToUi();
}

function includeHtml(filename) {
  var html = HtmlService.createHtmlOutputFromFile(filename).getContent();
  return html.replace(/^\s*<(style|script)[^>]*>\s*/i, '').replace(/\s*<\/(style|script)>\s*$/i, '');
}

function showMasterControlSidebar() {
  var tpl = HtmlService.createTemplateFromFile('MasterControlSidebar');
  var out = tpl.evaluate().setTitle('BALSONS — 00 Master Control').setWidth(420);
  SpreadsheetApp.getUi().showSidebar(out);
}

function showPortalLauncherDialog() {
  var tpl = HtmlService.createTemplateFromFile('PortalLauncherDialog');
  var out = tpl.evaluate().setWidth(760).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(out, 'BALSONS Enterprise Portal Launcher');
}

function mcGetActiveWorkbook_() {
  return DatabaseService.openWorkbook();
}

function mcApi_bootstrapSuperAdmin(payload) {
  return ErrorService.executeSafely(function () {
    var wb = mcGetActiveWorkbook_();
    var owner = wb.getOwner() ? wb.getOwner().getEmail() : '';
    return BootstrapService.bootstrapInitialSuperAdmin({
      ctx: {},
      ownerEmail: owner,
      displayName: payload && payload.DISPLAY_NAME,
      accessConfigRows: DatabaseService.readSheetAsObjects(wb.getSheetByName('ACCESS_CONFIG')).rows,
      usersSheet: wb.getSheetByName('USERS'),
      groupMembersSheet: wb.getSheetByName('GROUP_MEMBERS'),
      accessConfigSheet: wb.getSheetByName('ACCESS_CONFIG'),
      accessAuditSheet: wb.getSheetByName('ACCESS_AUDIT_LOG')
    });
  });
}

function mcApi_getDashboardAndHealth() {
  return ErrorService.executeSafely(function () {
    return MasterControlService.getDashboardAndHealth(mcGetActiveWorkbook_(), {});
  });
}

function mcApi_getLauncherPortals() {
  return ErrorService.executeSafely(function () {
    return MasterControlService.getLauncherForUser(mcGetActiveWorkbook_(), {});
  });
}

function mcApi_listUsers() {
  return ErrorService.executeSafely(function () {
    return MasterControlService.listUsers(mcGetActiveWorkbook_(), {});
  });
}

function mcApi_registerUser(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.registerUser(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_updateUserStatus(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.updateUserStatus(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_assignGroupMember(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.assignGroupMember(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_grantPortalPermission(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.grantPortalPermission(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_registerIdCategory(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.registerIdCategory(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_addLookupValue(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.addLookupValue(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_createChangeRequest(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.createChangeRequest(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_decideChangeRequest(payload) {
  return ErrorService.executeSafely(function () {
    return MasterControlService.decideChangeRequest(mcGetActiveWorkbook_(), {}, payload || {});
  });
}

function mcApi_queryAuditLogs(payload) {
  return ErrorService.executeSafely(function () {
    var limit = (payload && typeof payload === 'object') ? payload.limit : payload;
    return MasterControlService.queryAuditLogs(mcGetActiveWorkbook_(), {}, limit);
  });
}

function mcApi_previewDriveAcl(payload) {
  return ErrorService.executeSafely(function () {
    var p = payload || {};
    return MasterControlService.previewDriveAcl(mcGetActiveWorkbook_(), {}, p.currentEditors || [], p.desiredEditors || []);
  });
}

function mcApi_getOperationalReadinessSnapshot() {
  return ErrorService.executeSafely(function () {
    return MasterControlService.getOperationalReadinessSnapshot(mcGetActiveWorkbook_(), {});
  });
}
