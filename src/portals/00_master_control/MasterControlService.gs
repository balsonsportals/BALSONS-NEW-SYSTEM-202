/**
 * MasterControlService — Portal 00 Business & Governance Engine (Phase 4)
 * Implements all 12 Master Control modules across the 16 canonical sheets:
 * Users, Access Groups, Group Members, Roles, Permissions, Portal Registry & Launcher,
 * System/Access Config, ID Config, Shared Lookups, Integration & Schema Registers,
 * Approval Matrix, Change Requests, Audit Logs, Health & Drive ACL Preview.
 */

var _ErrMc = typeof ErrorService !== 'undefined' ? ErrorService : require('../../core/ErrorService.gs').ErrorService;
var _CfgMc = typeof ConfigService !== 'undefined' ? ConfigService : require('../../core/ConfigService.gs').ConfigService;
var _DbMc = typeof DatabaseService !== 'undefined' ? DatabaseService : require('../../core/DatabaseService.gs').DatabaseService;
var _IdMc = typeof IDService !== 'undefined' ? IDService : require('../../core/IDService.gs').IDService;
var _AccMc = typeof AccessService !== 'undefined' ? AccessService : require('../../core/AccessService.gs').AccessService;
var _ValMc = typeof ValidationService !== 'undefined' ? ValidationService : require('../../core/ValidationService.gs').ValidationService;
var _AudMc = typeof AuditService !== 'undefined' ? AuditService : require('../../core/AuditService.gs').AuditService;
var _WfMc = typeof WorkflowService !== 'undefined' ? WorkflowService : require('../../core/WorkflowService.gs').WorkflowService;
var _FileMc = typeof FileService !== 'undefined' ? FileService : require('../../core/FileService.gs').FileService;
var _BkpMc = typeof BackupService !== 'undefined' ? BackupService : require('../../core/BackupService.gs').BackupService;
var _McFound = typeof MasterControlFoundation !== 'undefined' ? MasterControlFoundation : require('../../core/MasterControlFoundation.gs').MasterControlFoundation;

var MasterControlService = (function () {
  var PORTAL_ID = 'PORTAL_00';
  var SCHEMA_VER = '1.0.0';

  function getSheet(wb, name) {
    var s = wb && typeof wb.getSheetByName === 'function' ? wb.getSheetByName(name) : null;
    if (!s) {
      throw _ErrMc.createAppError('ERR_SYS_CONFIG', 'Missing required Master Control sheet: ' + name);
    }
    return s;
  }

  function loadAuthTables(wb) {
    return {
      accessConfig: _DbMc.readSheetAsObjects(getSheet(wb, 'ACCESS_CONFIG')).rows,
      users: _DbMc.readSheetAsObjects(getSheet(wb, 'USERS')).rows,
      accessGroups: _DbMc.readSheetAsObjects(getSheet(wb, 'ACCESS_GROUPS')).rows,
      groupMembers: _DbMc.readSheetAsObjects(getSheet(wb, 'GROUP_MEMBERS')).rows,
      roles: _DbMc.readSheetAsObjects(getSheet(wb, 'ROLES')).rows,
      permissions: _DbMc.readSheetAsObjects(getSheet(wb, 'PORTAL_ACCESS_MATRIX')).rows,
      portalRegister: _DbMc.readSheetAsObjects(getSheet(wb, 'PORTAL_REGISTER')).rows,
      approvalMatrix: _DbMc.readSheetAsObjects(getSheet(wb, 'APPROVAL_MATRIX')).rows
    };
  }

  function authorizeMc(wb, ctx, moduleName, action, targetRecord) {
    var tables = loadAuthTables(wb);
    var auditSheet = getSheet(wb, 'AUDIT_LOG');
    var auth = _AccMc.authorize({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: moduleName,
      action: action,
      targetRecord: targetRecord,
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      auditSink: auditSheet
    });
    return { auth: auth, tables: tables, auditSheet: auditSheet };
  }

  function withSysCols(row, userId, nowIso, status) {
    return Object.assign({}, row, {
      RECORD_STATUS: status || 'ACTIVE',
      CREATED_AT: row.CREATED_AT || nowIso,
      CREATED_BY: row.CREATED_BY || userId,
      UPDATED_AT: nowIso,
      UPDATED_BY: userId,
      SOURCE_PORTAL: PORTAL_ID,
      SCHEMA_VERSION: SCHEMA_VER
    });
  }

  /**
   * Idempotently seeds baseline 11 logical groups, 10 portals, core ID_CONFIG categories,
   * baseline ACCESS_CONFIG locks, and 18 roles into an already-structured Master Control workbook.
   */
  function seedBaselineData(wb, actorUserId) {
    var actor = actorUserId || 'SYSTEM_SEED';
    var nowIso = new Date().toISOString();

    function seedIfEmpty(sheetName, pkCol, seedRows) {
      var sheet = getSheet(wb, sheetName);
      var existing = _DbMc.readSheetAsObjects(sheet).rows;
      var keys = {};
      for (var i = 0; i < existing.length; i++) {
        keys[String(existing[i][pkCol])] = true;
      }
      var added = 0;
      for (var j = 0; j < seedRows.length; j++) {
        if (!keys[String(seedRows[j][pkCol])]) {
          _DbMc.appendRowVerified(sheet, withSysCols(seedRows[j], actor, nowIso), pkCol);
          added += 1;
        }
      }
      return added;
    }

    var counts = {};
    counts.ACCESS_CONFIG = seedIfEmpty('ACCESS_CONFIG', 'SETTING_KEY', [
      { SETTING_KEY: 'DEFAULT_ACCESS', SETTING_VALUE: 'DENY', ENFORCED_LOCK: true },
      { SETTING_KEY: 'AUTO_DRIVE_PERMISSIONS', SETTING_VALUE: 'OFF', ENFORCED_LOCK: true },
      { SETTING_KEY: 'DRIVE_ACL_MODE', SETTING_VALUE: 'PREVIEW_ONLY', ENFORCED_LOCK: true },
      { SETTING_KEY: 'BOOTSTRAPPED', SETTING_VALUE: 'FALSE', ENFORCED_LOCK: false }
    ]);

    counts.ACCESS_GROUPS = seedIfEmpty('ACCESS_GROUPS', 'GROUP_ID', [
      { GROUP_ID: 'BHLS-GRP-001', GROUP_CODE: 'GRP_SUPER_ADMIN', GROUP_NAME: 'System Administration & Security', DEPARTMENT_SCOPE: 'ALL', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-002', GROUP_CODE: 'GRP_MANAGEMENT', GROUP_NAME: 'BALSONS Executive Management', DEPARTMENT_SCOPE: 'ALL_NON_PAYROLL', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-003', GROUP_CODE: 'GRP_GATE', GROUP_NAME: 'Gate Security & Movement Control', DEPARTMENT_SCOPE: 'GATE', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-004', GROUP_CODE: 'GRP_HR', GROUP_NAME: 'Human Resources Administration', DEPARTMENT_SCOPE: 'HR', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-005', GROUP_CODE: 'GRP_PAYROLL', GROUP_NAME: 'Restricted Payroll Operations', DEPARTMENT_SCOPE: 'PAYROLL', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-006', GROUP_CODE: 'GRP_STORE', GROUP_NAME: 'Inventory, Store & Tool Custody', DEPARTMENT_SCOPE: 'STORE', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-007', GROUP_CODE: 'GRP_PURCHASE', GROUP_NAME: 'Procurement & Vendor Management', DEPARTMENT_SCOPE: 'PURCHASE', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-008', GROUP_CODE: 'GRP_OPERATIONS', GROUP_NAME: 'Site Operations & Equipment', DEPARTMENT_SCOPE: 'OPERATIONS', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-009', GROUP_CODE: 'GRP_SAFETY', GROUP_NAME: 'Workplace Safety & Permits', DEPARTMENT_SCOPE: 'SAFETY', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-010', GROUP_CODE: 'GRP_MIS', GROUP_NAME: 'Management Information & Reports', DEPARTMENT_SCOPE: 'MIS', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true },
      { GROUP_ID: 'BHLS-GRP-011', GROUP_CODE: 'GRP_DOC_HUB', GROUP_NAME: 'Controlled Document Governance', DEPARTMENT_SCOPE: 'DOC_HUB', IS_GOOGLE_GROUP: false, ACTIVE_STATUS: true }
    ]);

    counts.ROLES = seedIfEmpty('ROLES', 'ROLE_ID', [
      { ROLE_ID: 'BHLS-ROL-001', ROLE_CODE: 'SUPER_ADMIN', ROLE_NAME: 'Super Admin', PRIVILEGE_TIER: 1, DESCRIPTION: 'Central system & security admin' },
      { ROLE_ID: 'BHLS-ROL-002', ROLE_CODE: 'MANAGEMENT', ROLE_NAME: 'Management', PRIVILEGE_TIER: 2, DESCRIPTION: 'Executive oversight (non-payroll)' },
      { ROLE_ID: 'BHLS-ROL-003', ROLE_CODE: 'DEPT_HEAD', ROLE_NAME: 'Department Head', PRIVILEGE_TIER: 3, DESCRIPTION: 'Department oversight' },
      { ROLE_ID: 'BHLS-ROL-004', ROLE_CODE: 'GATE_SUPERVISOR', ROLE_NAME: 'Gate Supervisor', PRIVILEGE_TIER: 5, DESCRIPTION: 'Gate review & exceptions' },
      { ROLE_ID: 'BHLS-ROL-005', ROLE_CODE: 'GATE_OPERATOR', ROLE_NAME: 'Gate Operator', PRIVILEGE_TIER: 6, DESCRIPTION: 'Gate routine entry/exit' },
      { ROLE_ID: 'BHLS-ROL-006', ROLE_CODE: 'HR_MANAGER', ROLE_NAME: 'HR Manager', PRIVILEGE_TIER: 4, DESCRIPTION: 'HR master administration' },
      { ROLE_ID: 'BHLS-ROL-007', ROLE_CODE: 'PAYROLL_OFFICER', ROLE_NAME: 'Payroll Officer', PRIVILEGE_TIER: 4, DESCRIPTION: 'Restricted payroll preparation' },
      { ROLE_ID: 'BHLS-ROL-008', ROLE_CODE: 'PAYROLL_APPROVER', ROLE_NAME: 'Payroll Approver', PRIVILEGE_TIER: 2, DESCRIPTION: 'Restricted payroll sign-off' },
      { ROLE_ID: 'BHLS-ROL-009', ROLE_CODE: 'STORE_MANAGER', ROLE_NAME: 'Store Manager', PRIVILEGE_TIER: 4, DESCRIPTION: 'Store & tool management' },
      { ROLE_ID: 'BHLS-ROL-010', ROLE_CODE: 'STORE_OPERATOR', ROLE_NAME: 'Store Operator', PRIVILEGE_TIER: 6, DESCRIPTION: 'Routine stock receipts/issues' },
      { ROLE_ID: 'BHLS-ROL-011', ROLE_CODE: 'PURCHASE_MANAGER', ROLE_NAME: 'Purchase Manager', PRIVILEGE_TIER: 4, DESCRIPTION: 'Procurement & PO issuance' },
      { ROLE_ID: 'BHLS-ROL-012', ROLE_CODE: 'OPERATIONS_MANAGER', ROLE_NAME: 'Operations Manager', PRIVILEGE_TIER: 4, DESCRIPTION: 'Work orders & deployment' },
      { ROLE_ID: 'BHLS-ROL-013', ROLE_CODE: 'OPS_SUPERVISOR', ROLE_NAME: 'Operations Supervisor', PRIVILEGE_TIER: 5, DESCRIPTION: 'Daily site progress' },
      { ROLE_ID: 'BHLS-ROL-014', ROLE_CODE: 'SAFETY_MANAGER', ROLE_NAME: 'Safety Manager', PRIVILEGE_TIER: 4, DESCRIPTION: 'Permits, incidents & CAPA' },
      { ROLE_ID: 'BHLS-ROL-015', ROLE_CODE: 'SAFETY_OFFICER', ROLE_NAME: 'Safety Officer', PRIVILEGE_TIER: 5, DESCRIPTION: 'Inspections, TBT & hazards' },
      { ROLE_ID: 'BHLS-ROL-016', ROLE_CODE: 'REPORTS_USER', ROLE_NAME: 'Reports User', PRIVILEGE_TIER: 7, DESCRIPTION: 'MIS dashboards' },
      { ROLE_ID: 'BHLS-ROL-017', ROLE_CODE: 'DOCUMENT_ADMIN', ROLE_NAME: 'Document Administrator', PRIVILEGE_TIER: 4, DESCRIPTION: 'Document Hub governance' },
      { ROLE_ID: 'BHLS-ROL-018', ROLE_CODE: 'VIEWER', ROLE_NAME: 'Viewer', PRIVILEGE_TIER: 7, DESCRIPTION: 'Read-only portal access' }
    ]);

    counts.PORTAL_REGISTER = seedIfEmpty('PORTAL_REGISTER', 'PORTAL_ID', [
      { PORTAL_ID: 'PORTAL_00', PORTAL_CODE: '00_MASTER_CONTROL', PORTAL_NAME: 'Master Control', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'SANDBOX' },
      { PORTAL_ID: 'PORTAL_01', PORTAL_CODE: '01_GATE_ENTRY', PORTAL_NAME: 'Gate Entry', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_02', PORTAL_CODE: '02_HR', PORTAL_NAME: 'HR', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_03', PORTAL_CODE: '03_PAYROLL', PORTAL_NAME: 'Payroll', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_04', PORTAL_CODE: '04_STORE', PORTAL_NAME: 'Store', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_05', PORTAL_CODE: '05_PURCHASE', PORTAL_NAME: 'Purchase', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_06', PORTAL_CODE: '06_OPERATIONS', PORTAL_NAME: 'Operations', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_07', PORTAL_CODE: '07_SAFETY', PORTAL_NAME: 'Safety', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_08', PORTAL_CODE: '08_REPORTS_MIS', PORTAL_NAME: 'Reports & MIS', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' },
      { PORTAL_ID: 'PORTAL_09', PORTAL_CODE: '09_DOCUMENT_HUB', PORTAL_NAME: 'Document Hub', OWNER_USER_ID: 'BHLS-USR-00001', PORTAL_STATUS: 'PLANNED' }
    ]);

    counts.ID_CONFIG = seedIfEmpty('ID_CONFIG', 'ID_CATEGORY', [
      { ID_CATEGORY: 'USR', ID_PREFIX: 'BHLS-USR', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 2, ACTIVE: true },
      { ID_CATEGORY: 'MEM', ID_PREFIX: 'BHLS-MEM', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 2, ACTIVE: true },
      { ID_CATEGORY: 'PRM', ID_PREFIX: 'BHLS-PRM', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 2, ACTIVE: true },
      { ID_CATEGORY: 'LKP', ID_PREFIX: 'BHLS-LKP', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 1, ACTIVE: true },
      { ID_CATEGORY: 'APR', ID_PREFIX: 'BHLS-APR', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 15, ACTIVE: true },
      { ID_CATEGORY: 'SCH', ID_PREFIX: 'BHLS-SCH', YEAR_FORMAT: 'NONE', SEQUENCE_LENGTH: 5, RESET_RULE: 'CONTINUOUS', NEXT_SEQUENCE: 2, ACTIVE: true },
      { ID_CATEGORY: 'AUD', ID_PREFIX: 'BHLS-AUD', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
      { ID_CATEGORY: 'AAU', ID_PREFIX: 'BHLS-AAU', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 5, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true },
      { ID_CATEGORY: 'CR', ID_PREFIX: 'BHLS-CR', YEAR_FORMAT: 'YY', SEQUENCE_LENGTH: 4, RESET_RULE: 'ANNUAL', NEXT_SEQUENCE: 1, ACTIVE: true }
    ]);

    counts.PORTAL_ACCESS_MATRIX = seedIfEmpty('PORTAL_ACCESS_MATRIX', 'PERMISSION_ID', [
      {
        PERMISSION_ID: 'BHLS-PRM-00001', GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: 'PORTAL_00', MODULE_NAME: '*',
        CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: true
      }
    ]);

    counts.APPROVAL_MATRIX = seedIfEmpty('APPROVAL_MATRIX', 'RULE_ID', [
      { RULE_ID: 'BHLS-APR-00001', PORTAL_ID: 'PORTAL_00', WORKFLOW_TYPE: 'CHANGE_REQUEST', STEP_ORDER: 1, MIN_VALUE: 0, MAX_VALUE: '', APPROVER_ROLE_ID: 'BHLS-ROL-002', DISALLOW_SELF_APPROVAL: true, ACTIVE: true }
    ]);

    return counts;
  }

  /** Module 12: Live System Health & Dashboard Metrics (Zero Invented Numbers) */
  function getDashboardAndHealth(wb, ctx) {
    var sec = authorizeMc(wb, ctx, 'DASHBOARD', 'VIEW');
    var accessCfg = _CfgMc.parseAccessConfig(sec.tables.accessConfig);
    var auditRows = _DbMc.readSheetAsObjects(sec.auditSheet).rows;
    var crRows = _DbMc.readSheetAsObjects(getSheet(wb, 'CHANGE_REGISTER')).rows;
    var intRows = _DbMc.readSheetAsObjects(getSheet(wb, 'INTEGRATION_REGISTER')).rows;

    var activeUsers = 0;
    for (var i = 0; i < sec.tables.users.length; i++) {
      if (sec.tables.users[i].USER_STATUS === 'ACTIVE') { activeUsers += 1; }
    }
    var pendingCrs = 0;
    for (var c = 0; c < crRows.length; c++) {
      if (crRows[c].CR_STATUS === 'UNDER_REVIEW' || crRows[c].CR_STATUS === 'IMPACT_ASSESSED') { pendingCrs += 1; }
    }
    var failedAudits = 0;
    for (var a = 0; a < auditRows.length; a++) {
      if (auditRows[a].RESULT === 'FAILURE') { failedAudits += 1; }
    }
    var unhealthyInts = 0;
    for (var n = 0; n < intRows.length; n++) {
      if (intRows[n].SYNC_HEALTH === 'STALE' || intRows[n].SYNC_HEALTH === 'FAILED') { unhealthyInts += 1; }
    }

    return {
      portalCode: '00_MASTER_CONTROL',
      user: sec.auth.user,
      refreshedAt: new Date().toISOString(),
      securityPosture: {
        defaultAccess: accessCfg.DEFAULT_ACCESS,
        autoDrivePermissions: accessCfg.AUTO_DRIVE_PERMISSIONS,
        driveAclMode: accessCfg.DRIVE_ACL_MODE,
        bootstrapped: accessCfg.BOOTSTRAPPED
      },
      metrics: {
        totalUsers: sec.tables.users.length,
        activeUsers: activeUsers,
        logicalGroups: sec.tables.accessGroups.length,
        registeredPortals: sec.tables.portalRegister.length,
        pendingChangeRequests: pendingCrs,
        failedAuditEvents: failedAudits,
        unhealthyIntegrations: unhealthyInts
      }
    };
  }

  /** Module 4: Permission-Controlled Central Launcher */
  function getLauncherForUser(wb, ctx) {
    var tables = loadAuthTables(wb);
    return _McFound.getLauncherPortalList({
      ctx: ctx,
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      portalRegister: tables.portalRegister
    });
  }

  /** Module 1: User Management */
  function listUsers(wb, ctx) {
    var sec = authorizeMc(wb, ctx, 'USERS', 'VIEW');
    return sec.tables.users;
  }

  function registerUser(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'USERS', 'CREATE');
    var portalMap = {};
    for (var p = 0; p < sec.tables.portalRegister.length; p++) {
      portalMap[sec.tables.portalRegister[p].PORTAL_ID] = true;
    }

    _ValMc.validateRecord({
      fields: [
        { name: 'GOOGLE_EMAIL', type: 'TEXT', required: true },
        { name: 'DISPLAY_NAME', type: 'TEXT', required: true },
        { name: 'USER_STATUS', type: 'ENUM', required: true, enumValues: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING'] },
        { name: 'PRIMARY_PORTAL', type: 'TEXT', required: true, fkSet: portalMap }
      ]
    }, payload);

    var email = String(payload.GOOGLE_EMAIL).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw _ErrMc.createAppError('ERR_VAL_TYPE', 'Invalid Google email format.', { GOOGLE_EMAIL: 'Invalid email' });
    }
    for (var i = 0; i < sec.tables.users.length; i++) {
      if (String(sec.tables.users[i].GOOGLE_EMAIL || '').trim().toLowerCase() === email) {
        throw _ErrMc.createAppError('ERR_VAL_UNIQUE_ID', 'User with this Google email already exists.', { GOOGLE_EMAIL: 'Duplicate' });
      }
    }

    var usersSheet = getSheet(wb, 'USERS');
    var idCfgSheet = getSheet(wb, 'ID_CONFIG');
    var userId = _IdMc.generateNextId(idCfgSheet, 'USR', usersSheet, 'USER_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      USER_ID: userId,
      EMPLOYEE_ID: payload.EMPLOYEE_ID || '',
      GOOGLE_EMAIL: email,
      DISPLAY_NAME: String(payload.DISPLAY_NAME).trim(),
      USER_STATUS: payload.USER_STATUS,
      IS_SUPER_ADMIN: payload.IS_SUPER_ADMIN === true,
      PRIMARY_PORTAL: payload.PRIMARY_PORTAL,
      LAST_LOGIN_AT: ''
    }, sec.auth.user.userId, nowIso);

    _DbMc.appendRowVerified(usersSheet, rec, 'USER_ID');
    _AudMc.logAccessEvent(getSheet(wb, 'ACCESS_AUDIT_LOG'), {
      actorUserId: sec.auth.user.userId,
      targetUserId: userId,
      eventAction: 'GRANT',
      newState: 'USER_STATUS=' + rec.USER_STATUS,
      reason: 'User registered in Master Control',
      result: 'SUCCESS'
    });
    _AudMc.logEvent(sec.auditSheet, {
      userId: sec.auth.user.userId,
      portalId: PORTAL_ID,
      entityName: 'USERS',
      recordId: userId,
      action: 'CREATE',
      newValue: rec.GOOGLE_EMAIL
    });
    return rec;
  }

  function updateUserStatus(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'USERS', 'EDIT');
    _ValMc.validateRecord({
      fields: [
        { name: 'USER_ID', type: 'TEXT', required: true },
        { name: 'USER_STATUS', type: 'ENUM', required: true, enumValues: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING'] },
        { name: 'REASON', type: 'TEXT', required: true }
      ]
    }, payload);

    var target = null;
    for (var i = 0; i < sec.tables.users.length; i++) {
      if (sec.tables.users[i].USER_ID === payload.USER_ID) { target = sec.tables.users[i]; break; }
    }
    if (!target) {
      throw _ErrMc.createAppError('ERR_VAL_FK_INVALID', 'Target user not found.');
    }

    var nowIso = new Date().toISOString();
    var res = _DbMc.updateRowVerified(getSheet(wb, 'USERS'), 'USER_ID', payload.USER_ID, {
      USER_STATUS: payload.USER_STATUS,
      UPDATED_AT: nowIso,
      UPDATED_BY: sec.auth.user.userId
    });
    _AudMc.logAccessEvent(getSheet(wb, 'ACCESS_AUDIT_LOG'), {
      actorUserId: sec.auth.user.userId,
      targetUserId: payload.USER_ID,
      eventAction: payload.USER_STATUS === 'ACTIVE' ? 'GRANT' : 'REVOKE',
      oldState: 'USER_STATUS=' + target.USER_STATUS,
      newState: 'USER_STATUS=' + payload.USER_STATUS,
      reason: payload.REASON,
      result: 'SUCCESS'
    });
    return res.record;
  }

  /** Module 2: Group Membership Management (Enforces Purchase != Store Segregation) */
  function assignGroupMember(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'GROUP_MEMBERS', 'CREATE');
    var userSet = {};
    var groupMap = {};
    for (var u = 0; u < sec.tables.users.length; u++) {
      if (sec.tables.users[u].USER_STATUS === 'ACTIVE') { userSet[sec.tables.users[u].USER_ID] = true; }
    }
    for (var g = 0; g < sec.tables.accessGroups.length; g++) {
      if (sec.tables.accessGroups[g].ACTIVE_STATUS === true) { groupMap[sec.tables.accessGroups[g].GROUP_ID] = sec.tables.accessGroups[g].GROUP_CODE; }
    }

    _ValMc.validateRecord({
      fields: [
        { name: 'USER_ID', type: 'TEXT', required: true, fkSet: userSet },
        { name: 'GROUP_ID', type: 'TEXT', required: true, fkSet: groupMap },
        { name: 'EFFECTIVE_FROM', type: 'DATE', required: true },
        { name: 'EFFECTIVE_TO', type: 'DATE', required: false }
      ],
      datePairs: [['EFFECTIVE_FROM', 'EFFECTIVE_TO']]
    }, payload);

    // Proactive Store vs Purchase segregation check on assignment
    var curGroups = _AccMc.getActiveUserGroups(payload.USER_ID, sec.tables.groupMembers, sec.tables.accessGroups, payload.EFFECTIVE_FROM);
    var nextCodes = Object.assign({}, curGroups.groupCodes);
    nextCodes[groupMap[payload.GROUP_ID]] = true;
    _AccMc.enforceSegregation(nextCodes, false);

    var memSheet = getSheet(wb, 'GROUP_MEMBERS');
    var memId = _IdMc.generateNextId(getSheet(wb, 'ID_CONFIG'), 'MEM', memSheet, 'MEMBERSHIP_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      MEMBERSHIP_ID: memId,
      GROUP_ID: payload.GROUP_ID,
      USER_ID: payload.USER_ID,
      EFFECTIVE_FROM: payload.EFFECTIVE_FROM,
      EFFECTIVE_TO: payload.EFFECTIVE_TO || '',
      ASSIGNED_BY: sec.auth.user.userId
    }, sec.auth.user.userId, nowIso);

    _DbMc.appendRowVerified(memSheet, rec, 'MEMBERSHIP_ID');
    _AudMc.logAccessEvent(getSheet(wb, 'ACCESS_AUDIT_LOG'), {
      actorUserId: sec.auth.user.userId,
      targetUserId: payload.USER_ID,
      groupOrRoleId: payload.GROUP_ID,
      eventAction: 'GRANT',
      newState: 'ACTIVE',
      reason: 'Assigned group membership',
      result: 'SUCCESS'
    });
    return rec;
  }

  /** Module 3: Permission Matrix Management */
  function grantPortalPermission(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'PERMISSIONS', 'CREATE');
    var groupMap = {};
    var portalMap = {};
    var roleMap = {};
    for (var g = 0; g < sec.tables.accessGroups.length; g++) { groupMap[sec.tables.accessGroups[g].GROUP_ID] = sec.tables.accessGroups[g].GROUP_CODE; }
    for (var p = 0; p < sec.tables.portalRegister.length; p++) { portalMap[sec.tables.portalRegister[p].PORTAL_ID] = true; }
    for (var r = 0; r < sec.tables.roles.length; r++) { roleMap[sec.tables.roles[r].ROLE_ID] = true; }

    _ValMc.validateRecord({
      fields: [
        { name: 'GROUP_ID', type: 'TEXT', required: true, fkSet: groupMap },
        { name: 'ROLE_ID', type: 'TEXT', required: true, fkSet: roleMap },
        { name: 'PORTAL_ID', type: 'TEXT', required: true, fkSet: portalMap },
        { name: 'MODULE_NAME', type: 'TEXT', required: true }
      ]
    }, payload);

    if (payload.PORTAL_ID === 'PORTAL_03' && groupMap[payload.GROUP_ID] !== 'GRP_PAYROLL') {
      throw _ErrMc.createAppError('ERR_PERM_PAYROLL_RESTRICTED');
    }

    var prmSheet = getSheet(wb, 'PORTAL_ACCESS_MATRIX');
    var prmId = _IdMc.generateNextId(getSheet(wb, 'ID_CONFIG'), 'PRM', prmSheet, 'PERMISSION_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      PERMISSION_ID: prmId,
      GROUP_ID: payload.GROUP_ID,
      ROLE_ID: payload.ROLE_ID,
      PORTAL_ID: payload.PORTAL_ID,
      MODULE_NAME: payload.MODULE_NAME || '*',
      CAN_VIEW: payload.CAN_VIEW === true,
      CAN_CREATE: payload.CAN_CREATE === true,
      CAN_EDIT: payload.CAN_EDIT === true,
      CAN_SUBMIT: payload.CAN_SUBMIT === true,
      CAN_APPROVE: payload.CAN_APPROVE === true,
      CAN_REJECT: payload.CAN_REJECT === true,
      CAN_EXPORT: payload.CAN_EXPORT === true,
      CAN_ADMINISTER: payload.CAN_ADMINISTER === true
    }, sec.auth.user.userId, nowIso);

    _DbMc.appendRowVerified(prmSheet, rec, 'PERMISSION_ID');
    _AudMc.logAccessEvent(getSheet(wb, 'ACCESS_AUDIT_LOG'), {
      actorUserId: sec.auth.user.userId,
      groupOrRoleId: payload.GROUP_ID + ':' + payload.ROLE_ID,
      eventAction: 'GRANT',
      newState: payload.PORTAL_ID + '/' + rec.MODULE_NAME,
      reason: 'Permission added in PORTAL_ACCESS_MATRIX',
      result: 'SUCCESS'
    });
    return rec;
  }

  /** Module 6: ID Configuration (BHLS Mandate) */
  function registerIdCategory(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'ID_CONFIG', 'CREATE');
    _ValMc.validateRecord({
      fields: [
        { name: 'ID_CATEGORY', type: 'TEXT', required: true },
        { name: 'ID_PREFIX', type: 'TEXT', required: true },
        { name: 'YEAR_FORMAT', type: 'ENUM', required: true, enumValues: ['YY', 'NONE'] },
        { name: 'SEQUENCE_LENGTH', type: 'INTEGER', required: true, min: 3, max: 8 },
        { name: 'RESET_RULE', type: 'ENUM', required: true, enumValues: ['ANNUAL', 'CONTINUOUS'] },
        { name: 'NEXT_SEQUENCE', type: 'INTEGER', required: true, min: 1 }
      ]
    }, payload);

    var prefix = String(payload.ID_PREFIX).trim().toUpperCase();
    if (prefix.indexOf('JTRWF') !== -1 || prefix.indexOf('BHLS') !== 0) {
      throw _ErrMc.createAppError('ERR_VAL_PREFIX_FORBIDDEN');
    }

    var idSheet = getSheet(wb, 'ID_CONFIG');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      ID_CATEGORY: String(payload.ID_CATEGORY).trim().toUpperCase(),
      ID_PREFIX: prefix,
      YEAR_FORMAT: payload.YEAR_FORMAT,
      SEQUENCE_LENGTH: Number(payload.SEQUENCE_LENGTH),
      RESET_RULE: payload.RESET_RULE,
      NEXT_SEQUENCE: Number(payload.NEXT_SEQUENCE),
      ACTIVE: payload.ACTIVE !== false,
      APPROVED_BY: sec.auth.user.userId,
      APPROVED_AT: nowIso
    }, sec.auth.user.userId, nowIso);

    _DbMc.appendRowVerified(idSheet, rec, 'ID_CATEGORY');
    _AudMc.logEvent(sec.auditSheet, {
      userId: sec.auth.user.userId, portalId: PORTAL_ID, entityName: 'ID_CONFIG',
      recordId: rec.ID_CATEGORY, action: 'CREATE', newValue: rec.ID_PREFIX
    });
    return rec;
  }

  /** Module 7: Shared Lookup Management */
  function addLookupValue(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'LOOKUP_MASTER', 'CREATE');
    _ValMc.validateRecord({
      fields: [
        { name: 'DOMAIN', type: 'TEXT', required: true },
        { name: 'CODE', type: 'TEXT', required: true },
        { name: 'LABEL', type: 'TEXT', required: true },
        { name: 'SORT_ORDER', type: 'INTEGER', required: true, min: 1 }
      ]
    }, payload);

    var lkpSheet = getSheet(wb, 'LOOKUP_MASTER');
    var existing = _DbMc.readSheetAsObjects(lkpSheet).rows;
    var dom = String(payload.DOMAIN).trim().toUpperCase();
    var code = String(payload.CODE).trim().toUpperCase();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].DOMAIN).toUpperCase() === dom && String(existing[i].CODE).toUpperCase() === code) {
        throw _ErrMc.createAppError('ERR_VAL_UNIQUE_ID', 'Lookup code already exists in domain ' + dom);
      }
    }

    var lkpId = _IdMc.generateNextId(getSheet(wb, 'ID_CONFIG'), 'LKP', lkpSheet, 'LOOKUP_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      LOOKUP_ID: lkpId,
      DOMAIN: dom,
      CODE: code,
      LABEL: String(payload.LABEL).trim(),
      SORT_ORDER: Number(payload.SORT_ORDER),
      ACTIVE: payload.ACTIVE !== false
    }, sec.auth.user.userId, nowIso);
    _DbMc.appendRowVerified(lkpSheet, rec, 'LOOKUP_ID');
    return rec;
  }

  /** Module 11a: Change Request Creation & Approval Workflow */
  function createChangeRequest(wb, ctx, payload) {
    var sec = authorizeMc(wb, ctx, 'CHANGE_REGISTER', 'CREATE');
    _ValMc.validateRecord({
      fields: [
        { name: 'AFFECTED_PORTAL', type: 'TEXT', required: true },
        { name: 'EXISTING_BASELINE', type: 'TEXT', required: true },
        { name: 'PROPOSED_CHANGE', type: 'TEXT', required: true },
        { name: 'IMPACT_ASSESSMENT', type: 'TEXT', required: true },
        { name: 'ROLLBACK_PLAN', type: 'TEXT', required: true }
      ]
    }, payload);

    var crSheet = getSheet(wb, 'CHANGE_REGISTER');
    var crId = _IdMc.generateNextId(getSheet(wb, 'ID_CONFIG'), 'CR', crSheet, 'CHANGE_ID');
    var nowIso = new Date().toISOString();
    var rec = withSysCols({
      CHANGE_ID: crId,
      REQUEST_DATE: nowIso.slice(0, 10),
      REQUESTER_ID: sec.auth.user.userId,
      AFFECTED_PORTAL: String(payload.AFFECTED_PORTAL).trim(),
      EXISTING_BASELINE: String(payload.EXISTING_BASELINE).trim(),
      PROPOSED_CHANGE: String(payload.PROPOSED_CHANGE).trim(),
      IMPACT_ASSESSMENT: String(payload.IMPACT_ASSESSMENT).trim(),
      ROLLBACK_PLAN: String(payload.ROLLBACK_PLAN).trim(),
      CR_STATUS: 'UNDER_REVIEW',
      APPROVED_BY: '',
      APPROVED_AT: ''
    }, sec.auth.user.userId, nowIso);

    _DbMc.appendRowVerified(crSheet, rec, 'CHANGE_ID');
    _AudMc.logEvent(sec.auditSheet, {
      userId: sec.auth.user.userId, portalId: PORTAL_ID, entityName: 'CHANGE_REGISTER',
      recordId: crId, action: 'CREATE', newValue: rec.CR_STATUS
    });
    return rec;
  }

  function decideChangeRequest(wb, ctx, payload) {
    var tables = loadAuthTables(wb);
    var crSheet = getSheet(wb, 'CHANGE_REGISTER');
    var crRows = _DbMc.readSheetAsObjects(crSheet).rows;
    var target = null;
    for (var i = 0; i < crRows.length; i++) {
      if (crRows[i].CHANGE_ID === payload.CHANGE_ID) { target = crRows[i]; break; }
    }
    if (!target) {
      throw _ErrMc.createAppError('ERR_VAL_FK_INVALID', 'Change Request not found.');
    }

    var decision = String(payload.DECISION || '').trim().toUpperCase();
    var nextState = decision === 'APPROVED' ? 'APPROVED' : (decision === 'REJECTED' ? 'REJECTED' : 'UNDER_REVIEW');
    var res = _WfMc.processDecision({
      ctx: ctx,
      portalId: PORTAL_ID,
      moduleName: 'CHANGE_REGISTER',
      workflowType: 'CHANGE_REQUEST',
      decision: decision,
      reason: payload.REASON,
      targetRecord: Object.assign({ RECORD_ID: target.CHANGE_ID }, target),
      fromState: target.CR_STATUS,
      toState: nextState,
      users: tables.users,
      accessGroups: tables.accessGroups,
      groupMembers: tables.groupMembers,
      permissions: tables.permissions,
      approvalMatrix: tables.approvalMatrix,
      auditSink: getSheet(wb, 'AUDIT_LOG')
    });

    var updated = _DbMc.updateRowVerified(crSheet, 'CHANGE_ID', target.CHANGE_ID, {
      CR_STATUS: nextState,
      APPROVED_BY: res.APPROVING_USER,
      APPROVED_AT: res.DECISION_TIME,
      UPDATED_AT: res.DECISION_TIME,
      UPDATED_BY: res.APPROVING_USER
    });
    return updated.record;
  }

  /** Module 11b: Read-Only Audit Query */
  function queryAuditLogs(wb, ctx, limit) {
    var sec = authorizeMc(wb, ctx, 'AUDIT_LOG', 'VIEW');
    var rows = _DbMc.readSheetAsObjects(sec.auditSheet).rows;
    var max = Number(limit) || 50;
    return rows.slice(-max).reverse();
  }

  /** Module 12b: Non-Mutating Drive ACL Preview & Backup Manifest */
  function previewDriveAcl(wb, ctx, currentEditors, desiredEditors) {
    var sec = authorizeMc(wb, ctx, 'ACCESS_CONFIG', 'VIEW');
    return _FileMc.previewDriveAclDiff(sec.tables.accessConfig, currentEditors, desiredEditors);
  }

  function createBackupManifest(wb, ctx, snapshotFileId) {
    authorizeMc(wb, ctx, 'SYSTEM_CONFIG', 'ADMINISTER');
    var counts = {};
    var names = Object.keys(_McFound.MASTER_CONTROL_HEADERS);
    for (var i = 0; i < names.length; i++) {
      var sh = wb.getSheetByName(names[i]);
      counts[names[i]] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    }
    return _BkpMc.buildBackupManifest('00_MASTER_CONTROL', snapshotFileId, counts);
  }

  /**
   * Evaluates production & UAT operational readiness posture across Master Control ScriptProperties,
   * access controls, integration health, and QA sandbox markers (Phase 7 / Gate G7).
   */
  function getOperationalReadinessSnapshot(wb, ctx) {
    var sec = authorizeMc(wb, ctx, 'SYSTEM_CONFIG', 'VIEW');
    var accessCfg = _CfgMc.parseAccessConfig(sec.tables.accessConfig);
    var sysRows = _DbMc.readSheetAsObjects(getSheet(wb, 'SYSTEM_CONFIG')).rows;
    var intRows = _DbMc.readSheetAsObjects(getSheet(wb, 'INTEGRATION_REGISTER')).rows;

    var propKeys = [
      'MASTER_CONTROL_ID', 'WB_01_GATE_ENTRY_ID', 'WB_02_HR_ID', 'WB_03_PAYROLL_ID',
      'WB_04_STORE_ID', 'WB_05_PURCHASE_ID', 'WB_06_OPERATIONS_ID', 'WB_07_SAFETY_ID',
      'WB_08_REPORTS_MIS_ID', 'WB_09_DOCUMENT_HUB_ID'
    ];
    var linkedWorkbooks = {};
    var missingWorkbookKeys = [];
    for (var k = 0; k < propKeys.length; k++) {
      var val = _CfgMc.getScriptProperty(propKeys[k], '');
      linkedWorkbooks[propKeys[k]] = !!val;
      if (!val) { missingWorkbookKeys.push(propKeys[k]); }
    }

    var envName = _CfgMc.getScriptProperty('ENV_NAME', 'UNCONFIGURED');
    var qaConfigMarkers = [];
    for (var s = 0; s < sysRows.length; s++) {
      var desc = String(sysRows[s].DESCRIPTION || '');
      var cat = String(sysRows[s].CONFIG_CATEGORY || '');
      if (desc.indexOf('QA SANDBOX') !== -1 || cat.indexOf('QA_SANDBOX') !== -1) {
        qaConfigMarkers.push(sysRows[s].CONFIG_KEY);
      }
    }

    var unhealthyIntegrations = [];
    for (var n = 0; n < intRows.length; n++) {
      if (intRows[n].SYNC_HEALTH === 'STALE' || intRows[n].SYNC_HEALTH === 'FAILED') {
        unhealthyIntegrations.push(intRows[n].INTERFACE_ID);
      }
    }

    var prodBlockers = [];
    if (envName !== 'PROD') { prodBlockers.push('ENV_NAME=' + envName + ' (Production release disabled until G7/G8)'); }
    if (accessCfg.BOOTSTRAPPED !== 'TRUE') { prodBlockers.push('MASTER_CONTROL_NOT_BOOTSTRAPPED'); }
    if (accessCfg.AUTO_DRIVE_PERMISSIONS !== 'OFF') { prodBlockers.push('AUTO_DRIVE_PERMISSIONS_MUST_BE_OFF'); }
    if (missingWorkbookKeys.length > 0) { prodBlockers.push('MISSING_WORKBOOK_IDS:' + missingWorkbookKeys.join(',')); }
    if (qaConfigMarkers.length > 0) { prodBlockers.push('QA_SANDBOX_CONFIGS_REQUIRE_EXEC_SIGNOFF:' + qaConfigMarkers.join(',')); }

    return {
      portalCode: PORTAL_ID,
      checkedAt: new Date().toISOString(),
      environment: envName,
      bootstrapped: accessCfg.BOOTSTRAPPED === 'TRUE',
      autoDrivePermissions: accessCfg.AUTO_DRIVE_PERMISSIONS,
      allWorkbooksLinked: missingWorkbookKeys.length === 0,
      linkedWorkbooks: linkedWorkbooks,
      missingWorkbookKeys: missingWorkbookKeys,
      qaConfigMarkers: qaConfigMarkers,
      unhealthyIntegrations: unhealthyIntegrations,
      productionReadyForG8: prodBlockers.length === 0,
      productionBlockers: prodBlockers
    };
  }

  return {
    PORTAL_ID: PORTAL_ID,
    seedBaselineData: seedBaselineData,
    getDashboardAndHealth: getDashboardAndHealth,
    getLauncherForUser: getLauncherForUser,
    listUsers: listUsers,
    registerUser: registerUser,
    updateUserStatus: updateUserStatus,
    assignGroupMember: assignGroupMember,
    grantPortalPermission: grantPortalPermission,
    registerIdCategory: registerIdCategory,
    addLookupValue: addLookupValue,
    createChangeRequest: createChangeRequest,
    decideChangeRequest: decideChangeRequest,
    queryAuditLogs: queryAuditLogs,
    previewDriveAcl: previewDriveAcl,
    createBackupManifest: createBackupManifest,
    getOperationalReadinessSnapshot: getOperationalReadinessSnapshot
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MasterControlService: MasterControlService };
}
