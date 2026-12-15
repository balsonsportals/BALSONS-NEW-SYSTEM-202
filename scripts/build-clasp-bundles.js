/**
 * Builds clean, load-order-independent Google Apps Script V8 clasp bundles into dist/<portal>/
 * - Converts top-level Node compat `require(...)` aliases directly to global GAS symbols
 * - Removes `module.exports` blocks so Apps Script V8 stays pure
 * - Converts `src/ui_shared/{tokens.css, components.css, ui_client.js}` -> `*.html` for HtmlService includeHtml()
 * - Emits SetupWorkbookTabs.gs (`setupPortalWorkbook()`) for safe 1-click canonical tab & header creation
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const coreDir = path.join(rootDir, 'src', 'core');
const uiDir = path.join(rootDir, 'src', 'ui_shared');
const distRoot = path.join(rootDir, 'dist');

const PORTALS = [
  {
    key: '00_master_control',
    portalId: 'PORTAL_00',
    portalCode: '00_MASTER_CONTROL',
    propKey: 'MASTER_CONTROL_ID',
    headerSource: 'MasterControlFoundation.MASTER_CONTROL_HEADERS',
    controlSeedFn: null,
    includeFiles: []
  },
  {
    key: '01_gate_entry',
    portalId: 'PORTAL_01',
    portalCode: '01_GATE_ENTRY',
    propKey: 'WB_01_GATE_ENTRY_ID',
    headerSource: 'GateEntrySchema.GATE_ENTRY_HEADERS',
    controlSeedFn: 'GateEntrySchema.seedGateControlMetadata',
    includeFiles: []
  },
  {
    key: '02_hr',
    portalId: 'PORTAL_02',
    portalCode: '02_HR',
    propKey: 'WB_02_HR_ID',
    headerSource: 'HRSchema.HR_HEADERS',
    controlSeedFn: 'HRSchema.seedHrControlMetadata',
    includeFiles: []
  },
  {
    key: '03_payroll',
    portalId: 'PORTAL_03',
    portalCode: '03_PAYROLL',
    propKey: 'WB_03_PAYROLL_ID',
    headerSource: 'PayrollSchema.PAYROLL_HEADERS',
    controlSeedFn: 'PayrollSchema.seedPayrollControlMetadata',
    includeFiles: []
  },
  {
    key: '04_store',
    portalId: 'PORTAL_04',
    portalCode: '04_STORE',
    propKey: 'WB_04_STORE_ID',
    headerSource: 'StoreSchema.STORE_HEADERS',
    controlSeedFn: 'StoreSchema.seedStoreControlMetadata',
    includeFiles: []
  },
  {
    key: '05_purchase',
    portalId: 'PORTAL_05',
    portalCode: '05_PURCHASE',
    propKey: 'WB_05_PURCHASE_ID',
    headerSource: 'PurchaseSchema.PURCHASE_HEADERS',
    controlSeedFn: 'PurchaseSchema.seedPurchaseControlMetadata',
    includeFiles: []
  },
  {
    key: '06_operations',
    portalId: 'PORTAL_06',
    portalCode: '06_OPERATIONS',
    propKey: 'WB_06_OPERATIONS_ID',
    headerSource: 'OperationsSchema.OPERATIONS_HEADERS',
    controlSeedFn: 'OperationsSchema.seedOperationsControlMetadata',
    includeFiles: []
  },
  {
    key: '07_safety',
    portalId: 'PORTAL_07',
    portalCode: '07_SAFETY',
    propKey: 'WB_07_SAFETY_ID',
    headerSource: 'SafetySchema.SAFETY_HEADERS',
    controlSeedFn: 'SafetySchema.seedSafetyControlMetadata',
    includeFiles: []
  },
  {
    key: '08_reports_mis',
    portalId: 'PORTAL_08',
    portalCode: '08_REPORTS_MIS',
    propKey: 'WB_08_REPORTS_MIS_ID',
    headerSource: 'MisSchema.MIS_HEADERS',
    controlSeedFn: 'MisSchema.seedMisControlMetadata',
    includeFiles: []
  },
  {
    key: '09_document_hub',
    portalId: 'PORTAL_09',
    portalCode: '09_DOCUMENT_HUB',
    propKey: 'WB_09_DOCUMENT_HUB_ID',
    headerSource: 'DocHubSchema.DOCHUB_HEADERS',
    controlSeedFn: 'DocHubSchema.seedDocHubControlMetadata',
    includeFiles: []
  }
];

function transformGsForAppsScript(source) {
  const aliasMap = [];
  const reqLineRe = /^var\s+(_[A-Za-z0-9_]+)\s*=\s*typeof\s+([A-Za-z0-9_]+)\s*!==\s*'undefined'\s*\?\s*\2\s*:\s*require\([^)]+\)\.([A-Za-z0-9_]+);\r?\n?/gm;

  let transformed = source.replace(reqLineRe, (_m, alias, _globalSym, exportName) => {
    aliasMap.push({ alias, target: exportName });
    return '';
  });

  for (const { alias, target } of aliasMap) {
    const wordRe = new RegExp(`\\b${alias}\\b`, 'g');
    transformed = transformed.replace(wordRe, target);
  }

  transformed = transformed.replace(
    /\r?\nif\s*\(\s*typeof\s+module\s*!==\s*'undefined'\s*&&\s*module\.exports\s*\)\s*\{[\s\S]*?\}\s*$/,
    '\n'
  );

  return transformed;
}

function isPlaceholderRow(row) {
  return /REPLACE_WITH|QA_SANDBOX/i.test(JSON.stringify(row || {}));
}

function buildStructuralPortalData(portalCfg) {
  if (portalCfg.portalCode === '00_MASTER_CONTROL') {
    return {
      integrations: [
        { INTERFACE_ID: 'INT-001', SOURCE_PORTAL: 'PORTAL_00', TARGET_PORTAL: 'ALL_PORTALS', EXCHANGED_FIELDS: '["USER_ID","GROUP_ID","ROLE_ID","PORTAL_ID","ID_CONFIG","LOOKUP_MASTER"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 1, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-002', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","DEPARTMENT_ID","EMPLOYMENT_STATUS","CONTRACTOR_ID"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-003', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_03', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","EMPLOYMENT_TYPE","DATE_OF_JOINING","EMPLOYMENT_STATUS"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-004', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_04', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","DEPARTMENT_ID","EMPLOYMENT_STATUS"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-005', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_06', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","DESIGNATION_ID","EMPLOYMENT_STATUS"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-006', SOURCE_PORTAL: 'PORTAL_07', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '["PERSON_ID","CLEARANCE_RESULT","EXPIRY_DATE"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 15, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-007', SOURCE_PORTAL: 'PORTAL_04', TARGET_PORTAL: 'PORTAL_05', EXCHANGED_FIELDS: '["ITEM_ID","ITEM_CODE","ITEM_NAME","UNIT_OF_MEASURE","AVAILABLE_STOCK"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: false, MAX_STALE_MINUTES: 1440, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-008', SOURCE_PORTAL: 'PORTAL_05', TARGET_PORTAL: 'PORTAL_04', EXCHANGED_FIELDS: '["PO_ID","VENDOR_ID","EXPECTED_DELIVERY_DATE","ITEMS_QTY"]', SYNC_MODE: 'EVENT_PUSH', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-009', SOURCE_PORTAL: 'PORTAL_04', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '["GATE_PASS_ID","PO_ID","DISPATCH_REF"]', SYNC_MODE: 'EVENT_PUSH', FAIL_CLOSED: true, MAX_STALE_MINUTES: 30, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-010', SOURCE_PORTAL: 'PORTAL_06', TARGET_PORTAL: 'PORTAL_07', EXCHANGED_FIELDS: '["AREA_ID","WORK_ORDER_ID","EQUIPMENT_ID"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-011', SOURCE_PORTAL: 'PORTAL_07', TARGET_PORTAL: 'PORTAL_06', EXCHANGED_FIELDS: '["PERMIT_ID","AREA_ID","PERMIT_STATUS","VALID_FROM","VALID_TO"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 5, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-012', SOURCE_PORTAL: 'PORTAL_01..07', TARGET_PORTAL: 'PORTAL_08', EXCHANGED_FIELDS: '["AGGREGATE_KPI_COUNTS_NO_INDIVIDUAL_SALARIES"]', SYNC_MODE: 'SCHEDULED_BATCH', FAIL_CLOSED: false, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-013', SOURCE_PORTAL: 'PORTAL_09', TARGET_PORTAL: 'ALL_PORTALS', EXCHANGED_FIELDS: '["DOCUMENT_ID","DOCUMENT_TITLE","CURRENT_REVISION","DOCUMENT_STATUS","ACCESS_CLASSIFICATION"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' }
      ],
      operationalPermissions: [
        { GROUP_ID: 'BHLS-GRP-003', ROLE_ID: 'BHLS-ROL-004', PORTAL_ID: 'PORTAL_01', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: false, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-004', ROLE_ID: 'BHLS-ROL-006', PORTAL_ID: 'PORTAL_02', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-005', ROLE_ID: 'BHLS-ROL-007', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-009', PORTAL_ID: 'PORTAL_04', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-007', ROLE_ID: 'BHLS-ROL-011', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-008', ROLE_ID: 'BHLS-ROL-012', PORTAL_ID: 'PORTAL_06', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-009', ROLE_ID: 'BHLS-ROL-014', PORTAL_ID: 'PORTAL_07', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: false, CAN_EDIT: false, CAN_SUBMIT: false, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_08', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: false, CAN_APPROVE: false, CAN_REJECT: false, CAN_EXPORT: true, CAN_ADMINISTER: true },
        { GROUP_ID: 'BHLS-GRP-010', ROLE_ID: 'BHLS-ROL-016', PORTAL_ID: 'PORTAL_08', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: false, CAN_EDIT: false, CAN_SUBMIT: false, CAN_APPROVE: false, CAN_REJECT: false, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-011', ROLE_ID: 'BHLS-ROL-017', PORTAL_ID: 'PORTAL_09', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false }
      ]
    };
  }
  if (portalCfg.portalCode === '08_REPORTS_MIS') {
    return {
      reportConfig: [
        { REPORT_NAME: 'Daily Gate Entry MIS', CADENCE: 'DAILY', TARGET_SHEET: 'DAILY_GATE_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'HR Workforce MIS', CADENCE: 'DAILY', TARGET_SHEET: 'HR_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Aggregate Payroll Cost MIS', CADENCE: 'MONTHLY', TARGET_SHEET: 'PAYROLL_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Store Stock & Tool MIS', CADENCE: 'DAILY', TARGET_SHEET: 'STORE_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Procurement Pipeline MIS', CADENCE: 'DAILY', TARGET_SHEET: 'PURCHASE_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Operations Utilisation MIS', CADENCE: 'DAILY', TARGET_SHEET: 'OPERATIONS_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Safety Compliance & PTW MIS', CADENCE: 'DAILY', TARGET_SHEET: 'SAFETY_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Executive Management KPI Dashboard', CADENCE: 'ON_DEMAND', TARGET_SHEET: 'MANAGEMENT_DASHBOARD', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true }
      ],
      sourceRegister: [
        { PORTAL_ID: 'PORTAL_01', SOURCE_SHEET: 'PERSON_ENTRY', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_02', SOURCE_SHEET: 'EMPLOYEE_MASTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_03', SOURCE_SHEET: 'PAYROLL_REGISTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 1440, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_04', SOURCE_SHEET: 'ITEM_MASTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_05', SOURCE_SHEET: 'PURCHASE_ORDERS', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_06', SOURCE_SHEET: 'WORK_ORDER_REGISTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_07', SOURCE_SHEET: 'PERMIT_REGISTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true }
      ]
    };
  }
  if (portalCfg.portalCode === '09_DOCUMENT_HUB') {
    return {
      docCategories: [
        { CATEGORY_CODE: 'EMP_DOC', CATEGORY_NAME: 'Employee documents', DEFAULT_CLASSIFICATION: 'RESTRICTED', TARGET_DRIVE_SUBFOLDER: 'BALSONS/02_HR', ACTIVE: true },
        { CATEGORY_CODE: 'PAY_DOC', CATEGORY_NAME: 'Payroll documents', DEFAULT_CLASSIFICATION: 'RESTRICTED', TARGET_DRIVE_SUBFOLDER: 'BALSONS/03_PAYROLL', ACTIVE: true },
        { CATEGORY_CODE: 'PUR_DOC', CATEGORY_NAME: 'Purchase documents', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/05_PURCHASE', ACTIVE: true },
        { CATEGORY_CODE: 'VND_DOC', CATEGORY_NAME: 'Vendor documents', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/05_PURCHASE', ACTIVE: true },
        { CATEGORY_CODE: 'STR_REC', CATEGORY_NAME: 'Store records', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/04_STORE', ACTIVE: true },
        { CATEGORY_CODE: 'OPS_DOC', CATEGORY_NAME: 'Operations documents', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/06_OPERATIONS', ACTIVE: true },
        { CATEGORY_CODE: 'SAF_DOC', CATEGORY_NAME: 'Safety documents', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/07_SAFETY', ACTIVE: true },
        { CATEGORY_CODE: 'GATE_DOC', CATEGORY_NAME: 'Gate supporting documents', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/01_GATE_ENTRY', ACTIVE: true },
        { CATEGORY_CODE: 'MIS_RPT', CATEGORY_NAME: 'Management reports', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/08_REPORTS_MIS', ACTIVE: true },
        { CATEGORY_CODE: 'POL_SOP', CATEGORY_NAME: 'Policies and procedures', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB', ACTIVE: true },
        { CATEGORY_CODE: 'PROJ_TEC', CATEGORY_NAME: 'Project technical documents', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB', ACTIVE: true }
      ]
    };
  }
  return {};
}

function filterApprovedRows(rows) {
  const approved = [];
  let skippedPlaceholders = 0;
  for (const r of (rows || [])) {
    if (isPlaceholderRow(r)) {
      skippedPlaceholders += 1;
    } else {
      approved.push(r);
    }
  }
  return { approved, skippedPlaceholders };
}

function buildProdPortalData(portalCfg, prodEnv, prodConfig) {
  const base = buildStructuralPortalData(portalCfg);
  const cfg = prodConfig || {};
  if (portalCfg.portalCode === '00_MASTER_CONTROL') {
    const sys = filterApprovedRows(cfg.systemConfig);
    const lkp = filterApprovedRows(cfg.lookups);
    return {
      integrations: base.integrations,
      operationalPermissions: base.operationalPermissions,
      systemConfig: sys.approved,
      lookups: lkp.approved,
      skippedPlaceholderCount: sys.skippedPlaceholders + lkp.skippedPlaceholders,
      prodPortalUrls: prodEnv.portalUrls
    };
  }
  if (portalCfg.portalCode === '03_PAYROLL') {
    const pay = filterApprovedRows(cfg.payrollConfig);
    return { payrollConfig: pay.approved, skippedPlaceholderCount: pay.skippedPlaceholders };
  }
  if (portalCfg.portalCode === '07_SAFETY') {
    const saf = filterApprovedRows(cfg.safetyConfig);
    return { safetyConfig: saf.approved, skippedPlaceholderCount: saf.skippedPlaceholders };
  }
  return base;
}

function buildQaPortalData(portalCfg, qaEnv) {
  if (portalCfg.portalCode === '00_MASTER_CONTROL') {
    return {
      systemConfig: [
        {
          CONFIG_KEY: 'PURCHASE_THREE_QUOTE_THRESHOLD',
          CONFIG_VALUE: '50000',
          CONFIG_CATEGORY: 'PURCHASE_QA_SANDBOX',
          DESCRIPTION: 'QA SANDBOX ONLY (OMD-010): INR threshold >= 50000 requires 3 quotes — Pending BALSONS Executive sign-off before Prod G8',
          IS_SENSITIVE: false,
          EFFECTIVE_FROM: '2026-12-15'
        },
        {
          CONFIG_KEY: 'PURCHASE_TIER2_THRESHOLD',
          CONFIG_VALUE: '100000',
          CONFIG_CATEGORY: 'PURCHASE_QA_SANDBOX',
          DESCRIPTION: 'QA SANDBOX ONLY (OMD-010): INR threshold >= 100000 requires Tier-2 Management (BHLS-ROL-002) sign-off — Pending BALSONS Executive sign-off before Prod G8',
          IS_SENSITIVE: false,
          EFFECTIVE_FROM: '2026-12-15'
        },
        {
          CONFIG_KEY: 'GATE_CACHE_MAX_STALE_MINUTES',
          CONFIG_VALUE: '60',
          CONFIG_CATEGORY: 'GATE_ENTRY_QA_SANDBOX',
          DESCRIPTION: 'QA SANDBOX ONLY: Contractor eligibility cache max staleness threshold in minutes',
          IS_SENSITIVE: false,
          EFFECTIVE_FROM: '2026-12-15'
        }
      ],
      lookups: [
        { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'HYDRAULIC_JACK', LABEL: 'Hydraulic Jacking System (QA Baseline)', SORT_ORDER: 1, ACTIVE: true },
        { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'GANTRY_SYSTEM', LABEL: 'Heavy Gantry & Lifting Frame (QA Baseline)', SORT_ORDER: 2, ACTIVE: true },
        { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'HEAVY_TRAILER', LABEL: 'Multi-Axle Heavy Transport Trailer (QA Baseline)', SORT_ORDER: 3, ACTIVE: true },
        { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'MOBILE_LIFT_UNIT', LABEL: 'Mobile Heavy Lifting Unit (QA Baseline)', SORT_ORDER: 4, ACTIVE: true },
        { DOMAIN: 'EQUIPMENT_CATEGORY', CODE: 'RIGGING_TACKLE', LABEL: 'Engineered Rigging & Shifting Gear (QA Baseline)', SORT_ORDER: 5, ACTIVE: true },
        { DOMAIN: 'CAPACITY_UNIT', CODE: 'TON', LABEL: 'Metric Tonnes (MT)', SORT_ORDER: 1, ACTIVE: true },
        { DOMAIN: 'CAPACITY_UNIT', CODE: 'HP', LABEL: 'Horsepower (HP)', SORT_ORDER: 2, ACTIVE: true },
        { DOMAIN: 'CAPACITY_UNIT', CODE: 'KW', LABEL: 'Kilowatt (kW)', SORT_ORDER: 3, ACTIVE: true },
        { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'NOS', LABEL: 'Numbers (NOS)', SORT_ORDER: 1, ACTIVE: true },
        { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'KG', LABEL: 'Kilograms (KG)', SORT_ORDER: 2, ACTIVE: true },
        { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'MTR', LABEL: 'Meters (MTR)', SORT_ORDER: 3, ACTIVE: true },
        { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'LTR', LABEL: 'Litres (LTR)', SORT_ORDER: 4, ACTIVE: true },
        { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'SET', LABEL: 'Sets (SET)', SORT_ORDER: 5, ACTIVE: true },
        { DOMAIN: 'UNIT_OF_MEASURE', CODE: 'PAIR', LABEL: 'Pairs (PAIR)', SORT_ORDER: 6, ACTIVE: true }
      ],
      integrations: [
        { INTERFACE_ID: 'INT-001', SOURCE_PORTAL: 'PORTAL_00', TARGET_PORTAL: 'ALL_PORTALS', EXCHANGED_FIELDS: '["USER_ID","GROUP_ID","ROLE_ID","PORTAL_ID","ID_CONFIG","LOOKUP_MASTER"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 1, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-002', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","DEPARTMENT_ID","EMPLOYMENT_STATUS","CONTRACTOR_ID"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-003', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_03', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","EMPLOYMENT_TYPE","DATE_OF_JOINING","EMPLOYMENT_STATUS"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-004', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_04', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","DEPARTMENT_ID","EMPLOYMENT_STATUS"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-005', SOURCE_PORTAL: 'PORTAL_02', TARGET_PORTAL: 'PORTAL_06', EXCHANGED_FIELDS: '["EMPLOYEE_ID","EMPLOYEE_NAME","DESIGNATION_ID","EMPLOYMENT_STATUS"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-006', SOURCE_PORTAL: 'PORTAL_07', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '["PERSON_ID","CLEARANCE_RESULT","EXPIRY_DATE"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 15, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-007', SOURCE_PORTAL: 'PORTAL_04', TARGET_PORTAL: 'PORTAL_05', EXCHANGED_FIELDS: '["ITEM_ID","ITEM_CODE","ITEM_NAME","UNIT_OF_MEASURE","AVAILABLE_STOCK"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: false, MAX_STALE_MINUTES: 1440, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-008', SOURCE_PORTAL: 'PORTAL_05', TARGET_PORTAL: 'PORTAL_04', EXCHANGED_FIELDS: '["PO_ID","VENDOR_ID","EXPECTED_DELIVERY_DATE","ITEMS_QTY"]', SYNC_MODE: 'EVENT_PUSH', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-009', SOURCE_PORTAL: 'PORTAL_04', TARGET_PORTAL: 'PORTAL_01', EXCHANGED_FIELDS: '["GATE_PASS_ID","PO_ID","DISPATCH_REF"]', SYNC_MODE: 'EVENT_PUSH', FAIL_CLOSED: true, MAX_STALE_MINUTES: 30, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-010', SOURCE_PORTAL: 'PORTAL_06', TARGET_PORTAL: 'PORTAL_07', EXCHANGED_FIELDS: '["AREA_ID","WORK_ORDER_ID","EQUIPMENT_ID"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-011', SOURCE_PORTAL: 'PORTAL_07', TARGET_PORTAL: 'PORTAL_06', EXCHANGED_FIELDS: '["PERMIT_ID","AREA_ID","PERMIT_STATUS","VALID_FROM","VALID_TO"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 5, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-012', SOURCE_PORTAL: 'PORTAL_01..07', TARGET_PORTAL: 'PORTAL_08', EXCHANGED_FIELDS: '["AGGREGATE_KPI_COUNTS_NO_INDIVIDUAL_SALARIES"]', SYNC_MODE: 'SCHEDULED_BATCH', FAIL_CLOSED: false, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' },
        { INTERFACE_ID: 'INT-013', SOURCE_PORTAL: 'PORTAL_09', TARGET_PORTAL: 'ALL_PORTALS', EXCHANGED_FIELDS: '["DOCUMENT_ID","DOCUMENT_TITLE","CURRENT_REVISION","DOCUMENT_STATUS","ACCESS_CLASSIFICATION"]', SYNC_MODE: 'LIVE_READ', FAIL_CLOSED: true, MAX_STALE_MINUTES: 60, LAST_SUCCESS_AT: '', SYNC_HEALTH: 'HEALTHY' }
      ],
      qaPortalUrls: qaEnv.portalUrls,
      qaSuperAdminPortals: ['PORTAL_01', 'PORTAL_02', 'PORTAL_04', 'PORTAL_05', 'PORTAL_06', 'PORTAL_07', 'PORTAL_08', 'PORTAL_09']
    };
  }
  if (portalCfg.portalCode === '03_PAYROLL') {
    return {
      payrollConfig: [
        { PAY_CONFIG_KEY: 'PF_RATE', PAY_CONFIG_VALUE: '0.12', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' },
        { PAY_CONFIG_KEY: 'ESIC_RATE', PAY_CONFIG_VALUE: '0.0075', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' },
        { PAY_CONFIG_KEY: 'PT_AMOUNT', PAY_CONFIG_VALUE: '200', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' },
        { PAY_CONFIG_KEY: 'TDS_RATE', PAY_CONFIG_VALUE: '0.10', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' },
        { PAY_CONFIG_KEY: 'OVERTIME_MULTIPLIER', PAY_CONFIG_VALUE: '2', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' },
        { PAY_CONFIG_KEY: 'MONTHLY_WORKING_HOURS_PER_DAY', PAY_CONFIG_VALUE: '8', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' },
        { PAY_CONFIG_KEY: 'ROUNDING_RULE', PAY_CONFIG_VALUE: 'NEAREST_RUPEE', EFFECTIVE_FROM: '2026-04-01', LEGAL_APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_LEGAL_SIGNOFF' }
      ]
    };
  }
  if (portalCfg.portalCode === '07_SAFETY') {
    return {
      safetyConfig: [
        { SAFETY_CONFIG_KEY: 'PTW_DEFAULT_VALIDITY_HOURS', SAFETY_CONFIG_VALUE: '12', DESCRIPTION: 'QA SANDBOX ONLY: Default Permit-to-Work shift validity hours', APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_SAFETY_SIGNOFF' },
        { SAFETY_CONFIG_KEY: 'TRAINING_EXPIRY_ALERT_DAYS', SAFETY_CONFIG_VALUE: '30', DESCRIPTION: 'QA SANDBOX ONLY: Safety induction/training expiry reminder lead days', APPROVED_BY: 'QA_SANDBOX_ONLY_PENDING_SAFETY_SIGNOFF' }
      ]
    };
  }
  if (portalCfg.portalCode === '08_REPORTS_MIS') {
    return {
      reportConfig: [
        { REPORT_NAME: 'Daily Gate Entry MIS', CADENCE: 'DAILY', TARGET_SHEET: 'DAILY_GATE_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'HR Workforce MIS', CADENCE: 'DAILY', TARGET_SHEET: 'HR_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Aggregate Payroll Cost MIS', CADENCE: 'MONTHLY', TARGET_SHEET: 'PAYROLL_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Store Stock & Tool MIS', CADENCE: 'DAILY', TARGET_SHEET: 'STORE_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Procurement Pipeline MIS', CADENCE: 'DAILY', TARGET_SHEET: 'PURCHASE_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Operations Utilisation MIS', CADENCE: 'DAILY', TARGET_SHEET: 'OPERATIONS_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Safety Compliance & PTW MIS', CADENCE: 'DAILY', TARGET_SHEET: 'SAFETY_MIS', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true },
        { REPORT_NAME: 'Executive Management KPI Dashboard', CADENCE: 'ON_DEMAND', TARGET_SHEET: 'MANAGEMENT_DASHBOARD', ALLOWED_ROLES_JSON: '["BHLS-ROL-002","BHLS-ROL-016"]', ACTIVE: true }
      ],
      sourceRegister: [
        { PORTAL_ID: 'PORTAL_01', SOURCE_SHEET: 'PERSON_ENTRY', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_02', SOURCE_SHEET: 'EMPLOYEE_MASTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_03', SOURCE_SHEET: 'PAYROLL_REGISTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 1440, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_04', SOURCE_SHEET: 'ITEM_MASTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_05', SOURCE_SHEET: 'PURCHASE_ORDERS', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_06', SOURCE_SHEET: 'WORK_ORDER_REGISTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true },
        { PORTAL_ID: 'PORTAL_07', SOURCE_SHEET: 'PERMIT_REGISTER', INTERFACE_ID: 'INT-012', MAX_AGE_MINUTES: 60, EXCLUDE_PII_FIELDS: true }
      ]
    };
  }
  if (portalCfg.portalCode === '09_DOCUMENT_HUB') {
    return {
      docCategories: [
        { CATEGORY_CODE: 'EMP_DOC', CATEGORY_NAME: 'Employee documents', DEFAULT_CLASSIFICATION: 'RESTRICTED', TARGET_DRIVE_SUBFOLDER: 'BALSONS/02_HR', ACTIVE: true },
        { CATEGORY_CODE: 'PAY_DOC', CATEGORY_NAME: 'Payroll documents', DEFAULT_CLASSIFICATION: 'RESTRICTED', TARGET_DRIVE_SUBFOLDER: 'BALSONS/03_PAYROLL', ACTIVE: true },
        { CATEGORY_CODE: 'PUR_DOC', CATEGORY_NAME: 'Purchase documents', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/05_PURCHASE', ACTIVE: true },
        { CATEGORY_CODE: 'VND_DOC', CATEGORY_NAME: 'Vendor documents', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/05_PURCHASE', ACTIVE: true },
        { CATEGORY_CODE: 'STR_REC', CATEGORY_NAME: 'Store records', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/04_STORE', ACTIVE: true },
        { CATEGORY_CODE: 'OPS_DOC', CATEGORY_NAME: 'Operations documents', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/06_OPERATIONS', ACTIVE: true },
        { CATEGORY_CODE: 'SAF_DOC', CATEGORY_NAME: 'Safety documents', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/07_SAFETY', ACTIVE: true },
        { CATEGORY_CODE: 'GATE_DOC', CATEGORY_NAME: 'Gate supporting documents', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/01_GATE_ENTRY', ACTIVE: true },
        { CATEGORY_CODE: 'MIS_RPT', CATEGORY_NAME: 'Management reports', DEFAULT_CLASSIFICATION: 'CONFIDENTIAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/08_REPORTS_MIS', ACTIVE: true },
        { CATEGORY_CODE: 'POL_SOP', CATEGORY_NAME: 'Policies and procedures', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB', ACTIVE: true },
        { CATEGORY_CODE: 'PROJ_TEC', CATEGORY_NAME: 'Project technical documents', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB', ACTIVE: true }
      ]
    };
  }
  return {};
}

function buildQaUatSampleData(portalCfg) {
  if (portalCfg.portalCode === '00_MASTER_CONTROL') {
    return {
      operationalPermissions: [
        { GROUP_ID: 'BHLS-GRP-003', ROLE_ID: 'BHLS-ROL-004', PORTAL_ID: 'PORTAL_01', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: false, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-004', ROLE_ID: 'BHLS-ROL-006', PORTAL_ID: 'PORTAL_02', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-005', ROLE_ID: 'BHLS-ROL-007', PORTAL_ID: 'PORTAL_03', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-006', ROLE_ID: 'BHLS-ROL-009', PORTAL_ID: 'PORTAL_04', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-007', ROLE_ID: 'BHLS-ROL-011', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-008', ROLE_ID: 'BHLS-ROL-012', PORTAL_ID: 'PORTAL_06', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-009', ROLE_ID: 'BHLS-ROL-014', PORTAL_ID: 'PORTAL_07', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_05', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: false, CAN_EDIT: false, CAN_SUBMIT: false, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-002', ROLE_ID: 'BHLS-ROL-002', PORTAL_ID: 'PORTAL_08', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: false, CAN_APPROVE: false, CAN_REJECT: false, CAN_EXPORT: true, CAN_ADMINISTER: true },
        { GROUP_ID: 'BHLS-GRP-010', ROLE_ID: 'BHLS-ROL-016', PORTAL_ID: 'PORTAL_08', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: false, CAN_EDIT: false, CAN_SUBMIT: false, CAN_APPROVE: false, CAN_REJECT: false, CAN_EXPORT: true, CAN_ADMINISTER: false },
        { GROUP_ID: 'BHLS-GRP-011', ROLE_ID: 'BHLS-ROL-017', PORTAL_ID: 'PORTAL_09', MODULE_NAME: '*', CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: false }
      ]
    };
  }
  if (portalCfg.portalCode === '02_HR') {
    return {
      departments: [{ DEPARTMENT_CODE: 'OPS', DEPARTMENT_NAME: 'Heavy Lift & Shift Operations', HEAD_EMPLOYEE_ID: '', ACTIVE: true }],
      designations: [{ DESIGNATION_CODE: 'RGR', DESIGNATION_NAME: 'Senior Rigging Technician', JOB_GRADE: 'L2', ACTIVE: true }],
      employees: [{ EMPLOYEE_NAME: 'Ramesh Mohanty (QA Sample)', EMPLOYMENT_TYPE: 'MONTHLY', DATE_OF_JOINING: '2026-01-10', EMPLOYMENT_STATUS: 'ACTIVE', MOBILE_NUMBER: '9000000001', EMAIL: '', REPORTING_MANAGER_ID: '', SEPARATION_DATE: '', WORK_LOCATION: 'JTRWF Khordha' }],
      contractors: [{ CONTRACTOR_NAME: 'QA Apex Rigging Contractors', CONTACT_PERSON: 'B. Patra', CONTACT_PHONE: '9000000002', CONTRACT_REF: 'QA-CTR-2026', VALID_FROM: '2026-01-01', VALID_TO: '2027-12-31', COMPLIANCE_STATUS: 'ELIGIBLE' }],
      workers: [{ WORKER_NAME: 'Suresh Nayak (QA Sample)', SKILL_TRADE: 'RIGGER', ID_PROOF_TYPE: 'AADHAAR', ID_LAST4: '4321', SAFETY_INDUCTION_DONE: true, ELIGIBLE_FROM: '2026-01-01', ELIGIBLE_TO: '2027-12-31', WORKER_STATUS: 'ACTIVE' }]
    };
  }
  if (portalCfg.portalCode === '03_PAYROLL') {
    return {
      payPeriods: [{ PERIOD_CODE: '2026-12', PAYROLL_MODE: 'MONTHLY_SALARY', START_DATE: '2026-12-01', END_DATE: '2026-12-31', CALENDAR_DAYS: 31, PERIOD_STATUS: 'OPEN', CLOSED_BY: '', CLOSED_AT: '' }]
    };
  }
  if (portalCfg.portalCode === '04_STORE') {
    return {
      categories: [{ CATEGORY_CODE: 'RIG-SLING', CATEGORY_NAME: 'Heavy Rigging & Slings (QA)', ASSET_CLASS: 'CONSUMABLE', ACTIVE: true }],
      locations: [{ LOCATION_CODE: 'JTRWF-YARD-A', LOCATION_NAME: 'Khordha Main Yard Store', SITE_AREA: 'JTRWF_BAY_1', ACTIVE: true }],
      items: [{ ITEM_CODE: 'QA-SLING-20T', ITEM_NAME: '20T Wire Rope Sling 6m (QA Sample)', UNIT_OF_MEASURE: 'NOS', DESCRIPTION: 'QA Representative UAT Stock Item', ACTIVE_STATUS: true, REORDER_LEVEL: 5 }],
      tools: [{ TOOL_NAME: '25T Synchronized Shackle Set (QA)', SERIAL_NUMBER: 'QA-TOL-SHK-001', TOOL_STATUS: 'AVAILABLE', CURRENT_LOCATION: 'JTRWF-YARD-A', PURCHASE_REFERENCE: 'QA-OPENING', CALIBRATION_DUE_DATE: '2027-06-30' }]
    };
  }
  if (portalCfg.portalCode === '05_PURCHASE') {
    return {
      vendors: [{ VENDOR_NAME: 'QA Odisha Hydraulics & Spares Pvt Ltd', GSTIN: '21AAACB1234F1Z5', CONTACT_PERSON: 'S. Behera', CONTACT_PHONE: '9000000003', CONTACT_EMAIL: '', ADDRESS: 'Industrial Estate, Khordha, Odisha', VENDOR_CATEGORY: 'HYDRAULIC_SPARES', VENDOR_STATUS: 'ACTIVE' }]
    };
  }
  if (portalCfg.portalCode === '06_OPERATIONS') {
    return {
      equipment: [{ EQUIPMENT_NAME: '100T Synchronized Hydraulic Jack (QA)', EQUIPMENT_CATEGORY: 'HYDRAULIC_JACK', EQUIPMENT_NUMBER: 'BHLS-QA-HJ100', CAPACITY: 100, CAPACITY_UNIT: 'TON', EQUIPMENT_STATUS: 'AVAILABLE', HOME_AREA_ID: 'JTRWF-BAY-01' }]
    };
  }
  if (portalCfg.portalCode === '07_SAFETY') {
    return {
      areas: [{ AREA_CODE: 'JTRWF-BAY-01', AREA_NAME: 'JTRWF Khordha Heavy Lift Bay 1', HAZARD_LEVEL: 'HIGH', PERMIT_MANDATORY: true, AREA_INCHARGE_ID: '', ACTIVE: true }],
      training: [{ PERSON_TYPE: 'CONTRACTOR_WORKER', PERSON_ID: '', TRAINING_MODULE: 'HEAVY_LIFT_INDUCTION', TRAINING_DATE: '2026-12-01', EXPIRY_DATE: '2027-12-31', CLEARANCE_RESULT: 'ELIGIBLE', TRAINER_NAME: 'QA Safety Officer', EVIDENCE_DRIVE_ID: 'QA_SAMPLE_TRAIN_DOC' }]
    };
  }
  if (portalCfg.portalCode === '09_DOCUMENT_HUB') {
    return {
      documents: [{ DOCUMENT_TITLE: 'BHLS SOP — Gate Entry & Safety Permit Control (QA)', DOCUMENT_CATEGORY: 'POL_SOP', OWNER_DEPARTMENT: 'SAFETY', DOCUMENT_OWNER: 'QA_SETUP_SEED', CURRENT_REVISION: 'R0', DOCUMENT_STATUS: 'APPROVED', DRIVE_FILE_ID: 'QA_SAMPLE_SOP_DOC', ISSUE_DATE: '2026-12-01', REVIEW_DATE: '2027-12-01', ACCESS_CLASSIFICATION: 'INTERNAL', SUPERSEDED_BY_DOC_ID: '', LINK_HEALTH_STATUS: 'VERIFIED' }]
    };
  }
  return {};
}

function buildSetupTabsCommonSource(portalCfg, actorTag) {
  return `function setupPortalWorkbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script bound to the ${portalCfg.portalCode} Google Sheet.');
  }
  var headerMap = ${portalCfg.headerSource};
  var sheetNames = Object.keys(headerMap);
  var created = [];
  var initialized = [];

  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    var cols = headerMap[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      created.push(name);
    }
    if (sheet.getLastRow() === 0) {
      var headerRange = sheet.getRange(1, 1, 1, cols.length);
      headerRange.setValues([cols]);
      headerRange.setBackground('#0097B2');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
      // Force text format (@) on column A (Primary Key) so IDs never auto-parse
      sheet.getRange(1, 1, Math.max(2, sheet.getMaxRows()), 1).setNumberFormat('@');
      initialized.push(name);
    }
  }

  SpreadsheetApp.flush();
  return {
    portalCode: '${portalCfg.portalCode}',
    totalCanonicalSheets: sheetNames.length,
    createdTabs: created,
    initializedHeaderTabs: initialized
  };
}

function qaApplyScriptProperties_(rawProps) {
  if (typeof PropertiesService === 'undefined' || !PropertiesService || !PropertiesService.getScriptProperties) {
    return 0;
  }
  var store = PropertiesService.getScriptProperties();
  var clean = {};
  var count = 0;
  for (var k in rawProps) {
    if (Object.prototype.hasOwnProperty.call(rawProps, k) && rawProps[k]) {
      clean[k] = String(rawProps[k]);
      count += 1;
    }
  }
  if (count === 0) { return 0; }
  if (typeof store.setProperties === 'function') {
    store.setProperties(clean, false);
  } else if (typeof store.setProperty === 'function') {
    for (var p in clean) {
      if (Object.prototype.hasOwnProperty.call(clean, p)) {
        store.setProperty(p, clean[p]);
      }
    }
  }
  return count;
}

function qaAppendMissing_(sheet, pkCol, rows, portalId, idCfgSheet, idCategory, uniqueKeyFn) {
  var existing = DatabaseService.readSheetAsObjects(sheet).rows;
  var seen = {};
  var keyFn = uniqueKeyFn || function (r) { return String(r[pkCol] || '').trim().toUpperCase(); };
  for (var i = 0; i < existing.length; i++) {
    seen[keyFn(existing[i])] = true;
  }
  var nowIso = new Date().toISOString();
  var added = 0;
  for (var j = 0; j < rows.length; j++) {
    var uk = keyFn(rows[j]);
    if (seen[uk]) { continue; }
    var rec = Object.assign({}, rows[j]);
    if (idCategory && idCfgSheet) {
      rec[pkCol] = IDService.generateNextId(idCfgSheet, idCategory, sheet, pkCol);
    }
    rec.RECORD_STATUS = rec.RECORD_STATUS || 'ACTIVE';
    rec.CREATED_AT = rec.CREATED_AT || nowIso;
    rec.CREATED_BY = rec.CREATED_BY || '${actorTag}';
    rec.UPDATED_AT = nowIso;
    rec.UPDATED_BY = '${actorTag}';
    rec.SOURCE_PORTAL = portalId;
    rec.SCHEMA_VERSION = '1.0.0';
    DatabaseService.appendRowVerified(sheet, rec, pkCol);
    seen[uk] = true;
    added += 1;
  }
  return added;
}
`;
}

function buildProdSetupHelperGs(portalCfg, prodEnv, prodConfig) {
  const prodData = buildProdPortalData(portalCfg, prodEnv, prodConfig);
  const propsJson = JSON.stringify(prodEnv.scriptProps || {}, null, 2);
  const dataJson = JSON.stringify(prodData, null, 2);
  const childSeedLine = portalCfg.controlSeedFn
    ? `summary.controlMetadata = ${portalCfg.controlSeedFn}(mcWb, 'SYSTEM_SEED');`
    : '';

  return `/**
 * SetupWorkbookTabs — Auto-generated PRODUCTION initializer for ${portalCfg.portalCode}
 * Clean release bundle: contains zero QA sample seed hooks or test config values.
 */
${buildSetupTabsCommonSource(portalCfg, 'PROD_INIT')}

function initializeProductionPortal() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script bound to the ${portalCfg.portalCode} Google Sheet.');
  }
  var existingEnv = ConfigService.getScriptProperty('ENV_NAME', '');
  if (existingEnv && existingEnv !== 'PROD') {
    throw ErrorService.createAppError('ERR_SYS_CONFIG', 'Refusing Production initialization inside non-PROD ScriptProperties (ENV_NAME=' + existingEnv + ').');
  }

  var PROD_PROPS = ${propsJson};
  var PROD_DATA = ${dataJson};
  var tabResult = setupPortalWorkbook();
  var propsWritten = qaApplyScriptProperties_(PROD_PROPS);
  var summary = {
    portalCode: '${portalCfg.portalCode}',
    env: ConfigService.getScriptProperty('ENV_NAME', ''),
    tabs: tabResult,
    scriptPropertiesSet: propsWritten,
    skippedPlaceholderConfigs: Number(PROD_DATA.skippedPlaceholderCount || 0)
  };

  if ('${portalCfg.portalCode}' === '00_MASTER_CONTROL') {
    summary.mcBaseline = MasterControlService.seedBaselineData(ss, 'SYSTEM_SEED');
    var prSheet = ss.getSheetByName('PORTAL_REGISTER');
    var prRows = DatabaseService.readSheetAsObjects(prSheet).rows;
    var urlUpdates = 0;
    var nowIso = new Date().toISOString();
    for (var i = 0; i < prRows.length; i++) {
      var pr = prRows[i];
      var prodUrl = (PROD_DATA.prodPortalUrls && PROD_DATA.prodPortalUrls[pr.PORTAL_ID]) || '';
      var patch = {};
      if (prodUrl && !pr.SPREADSHEET_URL) { patch.SPREADSHEET_URL = prodUrl; }
      if (pr.PORTAL_STATUS === 'PLANNED' || pr.PORTAL_STATUS === 'SANDBOX') { patch.PORTAL_STATUS = 'ACTIVE'; }
      if (Object.keys(patch).length > 0) {
        patch.UPDATED_AT = nowIso;
        patch.UPDATED_BY = 'PROD_INIT';
        DatabaseService.updateRowVerified(prSheet, 'PORTAL_ID', pr.PORTAL_ID, patch);
        urlUpdates += 1;
      }
    }
    summary.portalUrlsUpdated = urlUpdates;

    var cfgRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('ACCESS_CONFIG')).rows;
    var accessCfg = ConfigService.parseAccessConfig(cfgRows);
    if (accessCfg.BOOTSTRAPPED !== 'TRUE') {
      var ownerEmail = ss.getOwner() ? String(ss.getOwner().getEmail() || '').trim().toLowerCase() : '';
      var activeEmail = (typeof Session !== 'undefined' && Session && typeof Session.getActiveUser === 'function')
        ? String(Session.getActiveUser().getEmail() || '').trim().toLowerCase() : '';
      if (ownerEmail && activeEmail && ownerEmail === activeEmail) {
        summary.bootstrap = BootstrapService.bootstrapInitialSuperAdmin({
          ctx: {},
          ownerEmail: ownerEmail,
          displayName: 'BALSONS Super Admin',
          accessConfigRows: cfgRows,
          usersSheet: ss.getSheetByName('USERS'),
          groupMembersSheet: ss.getSheetByName('GROUP_MEMBERS'),
          accessConfigSheet: ss.getSheetByName('ACCESS_CONFIG'),
          accessAuditSheet: ss.getSheetByName('ACCESS_AUDIT_LOG')
        });
      } else {
        summary.bootstrap = 'DEFERRED_TO_OWNER';
      }
    } else {
      summary.bootstrap = 'ALREADY_BOOTSTRAPPED';
    }

    var idCfgSh = ss.getSheetByName('ID_CONFIG');
    summary.systemConfig = qaAppendMissing_(ss.getSheetByName('SYSTEM_CONFIG'), 'CONFIG_KEY', PROD_DATA.systemConfig || [], 'PORTAL_00');
    summary.lookupMaster = qaAppendMissing_(
      ss.getSheetByName('LOOKUP_MASTER'), 'LOOKUP_ID', PROD_DATA.lookups || [], 'PORTAL_00', idCfgSh, 'LKP',
      function (r) { return String(r.DOMAIN || '').toUpperCase() + '::' + String(r.CODE || '').toUpperCase(); }
    );
    summary.integrationRegister = qaAppendMissing_(ss.getSheetByName('INTEGRATION_REGISTER'), 'INTERFACE_ID', PROD_DATA.integrations || [], 'PORTAL_00');
    summary.operationalPermissions = qaAppendMissing_(
      ss.getSheetByName('PORTAL_ACCESS_MATRIX'), 'PERMISSION_ID', PROD_DATA.operationalPermissions || [], 'PORTAL_00', idCfgSh, 'PRM',
      function (r) { return String(r.GROUP_ID) + '::' + String(r.PORTAL_ID) + '::' + String(r.MODULE_NAME); }
    );
  } else {
    var mcWb = DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL'));
    var mcIdCfg = mcWb.getSheetByName('ID_CONFIG');
    if (!mcIdCfg || mcIdCfg.getLastRow() < 1) {
      throw new Error('Run Admin Production Initialization in 00_MASTER_CONTROL first.');
    }
    ${childSeedLine}
    if ('${portalCfg.portalCode}' === '03_PAYROLL' && PROD_DATA.payrollConfig && PROD_DATA.payrollConfig.length > 0) {
      summary.payrollConfig = qaAppendMissing_(ss.getSheetByName('PAYROLL_CONFIG'), 'PAY_CONFIG_KEY', PROD_DATA.payrollConfig, 'PORTAL_03');
    }
    if ('${portalCfg.portalCode}' === '07_SAFETY' && PROD_DATA.safetyConfig && PROD_DATA.safetyConfig.length > 0) {
      summary.safetyConfig = qaAppendMissing_(ss.getSheetByName('SAFETY_CONFIG'), 'SAFETY_CONFIG_KEY', PROD_DATA.safetyConfig, 'PORTAL_07');
    }
    if ('${portalCfg.portalCode}' === '08_REPORTS_MIS') {
      summary.reportConfig = qaAppendMissing_(
        ss.getSheetByName('REPORT_CONFIG'), 'REPORT_ID', PROD_DATA.reportConfig || [], 'PORTAL_08', mcIdCfg, 'RPT',
        function (r) { return String(r.REPORT_NAME || '').trim().toUpperCase(); }
      );
      summary.sourceRegister = qaAppendMissing_(
        ss.getSheetByName('SOURCE_REGISTER'), 'SOURCE_ID', PROD_DATA.sourceRegister || [], 'PORTAL_08', mcIdCfg, 'MSRC',
        function (r) { return String(r.PORTAL_ID || '') + '::' + String(r.SOURCE_SHEET || ''); }
      );
    }
    if ('${portalCfg.portalCode}' === '09_DOCUMENT_HUB' && PROD_DATA.docCategories) {
      summary.docCategories = qaAppendMissing_(
        ss.getSheetByName('DOCUMENT_CATEGORIES'), 'DOC_CAT_ID', PROD_DATA.docCategories, 'PORTAL_09', mcIdCfg, 'DCT',
        function (r) { return String(r.CATEGORY_CODE || '').trim().toUpperCase(); }
      );
    }
  }

  SpreadsheetApp.flush();
  return summary;
}
`;
}

function buildSetupHelperGs(portalCfg, qaEnv) {
  const qaData = buildQaPortalData(portalCfg, qaEnv);
  const uatData = buildQaUatSampleData(portalCfg);
  const propsJson = JSON.stringify(qaEnv.scriptProps || {}, null, 2);
  const dataJson = JSON.stringify(qaData, null, 2);
  const uatJson = JSON.stringify(uatData, null, 2);
  const childSeedLine = portalCfg.controlSeedFn
    ? `summary.controlMetadata = ${portalCfg.controlSeedFn}(mcWb, 'SYSTEM_SEED');`
    : '';

  return `/**
 * SetupWorkbookTabs — Auto-generated Apps Script initializer for ${portalCfg.portalCode}
 * 1. setupPortalWorkbook(): Creates missing canonical tabs & Row 1 teal headers idempotently.
 * 2. setupQaEnvironmentAndSeed(): Sets Script Properties, seeds control metadata, and populates QA UAT baseline configs.
 */
${buildSetupTabsCommonSource(portalCfg, 'QA_SETUP_SEED')}

function setupQaEnvironmentAndSeed() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script bound to the ${portalCfg.portalCode} Google Sheet.');
  }
  var QA_PROPS = ${propsJson};
  var QA_DATA = ${dataJson};
  var tabResult = setupPortalWorkbook();
  var propsWritten = qaApplyScriptProperties_(QA_PROPS);
  var summary = {
    portalCode: '${portalCfg.portalCode}',
    tabs: tabResult,
    scriptPropertiesSet: propsWritten
  };

  if ('${portalCfg.portalCode}' === '00_MASTER_CONTROL') {
    summary.mcBaseline = MasterControlService.seedBaselineData(ss, 'SYSTEM_SEED');
    var prSheet = ss.getSheetByName('PORTAL_REGISTER');
    var prRows = DatabaseService.readSheetAsObjects(prSheet).rows;
    var urlUpdates = 0;
    var nowIso = new Date().toISOString();
    for (var i = 0; i < prRows.length; i++) {
      var pr = prRows[i];
      var qaUrl = (QA_DATA.qaPortalUrls && QA_DATA.qaPortalUrls[pr.PORTAL_ID]) || '';
      var patch = {};
      if (qaUrl && !pr.SPREADSHEET_URL) { patch.SPREADSHEET_URL = qaUrl; }
      if (pr.PORTAL_STATUS === 'PLANNED') { patch.PORTAL_STATUS = 'SANDBOX'; }
      if (Object.keys(patch).length > 0) {
        patch.UPDATED_AT = nowIso;
        patch.UPDATED_BY = 'QA_SETUP_SEED';
        DatabaseService.updateRowVerified(prSheet, 'PORTAL_ID', pr.PORTAL_ID, patch);
        urlUpdates += 1;
      }
    }
    summary.portalUrlsUpdated = urlUpdates;

    var cfgRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('ACCESS_CONFIG')).rows;
    var accessCfg = ConfigService.parseAccessConfig(cfgRows);
    if (accessCfg.BOOTSTRAPPED !== 'TRUE') {
      var ownerEmail = ss.getOwner() ? String(ss.getOwner().getEmail() || '').trim().toLowerCase() : '';
      var activeEmail = (typeof Session !== 'undefined' && Session && typeof Session.getActiveUser === 'function')
        ? String(Session.getActiveUser().getEmail() || '').trim().toLowerCase() : '';
      if (ownerEmail && activeEmail && ownerEmail === activeEmail) {
        summary.bootstrap = BootstrapService.bootstrapInitialSuperAdmin({
          ctx: {},
          ownerEmail: ownerEmail,
          displayName: 'BALSONS Super Admin',
          accessConfigRows: cfgRows,
          usersSheet: ss.getSheetByName('USERS'),
          groupMembersSheet: ss.getSheetByName('GROUP_MEMBERS'),
          accessConfigSheet: ss.getSheetByName('ACCESS_CONFIG'),
          accessAuditSheet: ss.getSheetByName('ACCESS_AUDIT_LOG')
        });
      } else {
        summary.bootstrap = 'DEFERRED_TO_OWNER';
      }
    } else {
      summary.bootstrap = 'ALREADY_BOOTSTRAPPED';
    }

    var idCfgSh = ss.getSheetByName('ID_CONFIG');
    summary.systemConfig = qaAppendMissing_(ss.getSheetByName('SYSTEM_CONFIG'), 'CONFIG_KEY', QA_DATA.systemConfig || [], 'PORTAL_00');
    summary.lookupMaster = qaAppendMissing_(
      ss.getSheetByName('LOOKUP_MASTER'), 'LOOKUP_ID', QA_DATA.lookups || [], 'PORTAL_00', idCfgSh, 'LKP',
      function (r) { return String(r.DOMAIN || '').toUpperCase() + '::' + String(r.CODE || '').toUpperCase(); }
    );
    summary.integrationRegister = qaAppendMissing_(ss.getSheetByName('INTEGRATION_REGISTER'), 'INTERFACE_ID', QA_DATA.integrations || [], 'PORTAL_00');

    var qaPerms = [];
    for (var qp = 0; qp < (QA_DATA.qaSuperAdminPortals || []).length; qp++) {
      var pid = QA_DATA.qaSuperAdminPortals[qp];
      qaPerms.push({
        GROUP_ID: 'BHLS-GRP-001', ROLE_ID: 'BHLS-ROL-001', PORTAL_ID: pid, MODULE_NAME: '*',
        CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true,
        CAN_APPROVE: true, CAN_REJECT: true, CAN_EXPORT: true, CAN_ADMINISTER: true
      });
    }
    summary.qaSuperAdminPerms = qaAppendMissing_(
      ss.getSheetByName('PORTAL_ACCESS_MATRIX'), 'PERMISSION_ID', qaPerms, 'PORTAL_00', idCfgSh, 'PRM',
      function (r) { return String(r.GROUP_ID) + '::' + String(r.PORTAL_ID) + '::' + String(r.MODULE_NAME); }
    );
  } else {
    var mcWb = DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL'));
    var mcIdCfg = mcWb.getSheetByName('ID_CONFIG');
    if (!mcIdCfg || mcIdCfg.getLastRow() < 1) {
      throw new Error('Run QA Setup in 00_MASTER_CONTROL first so ID_CONFIG and baseline tables are ready.');
    }
    ${childSeedLine}
    if ('${portalCfg.portalCode}' === '03_PAYROLL' && QA_DATA.payrollConfig) {
      summary.payrollConfigQa = qaAppendMissing_(ss.getSheetByName('PAYROLL_CONFIG'), 'PAY_CONFIG_KEY', QA_DATA.payrollConfig, 'PORTAL_03');
    }
    if ('${portalCfg.portalCode}' === '07_SAFETY' && QA_DATA.safetyConfig) {
      summary.safetyConfigQa = qaAppendMissing_(ss.getSheetByName('SAFETY_CONFIG'), 'SAFETY_CONFIG_KEY', QA_DATA.safetyConfig, 'PORTAL_07');
    }
    if ('${portalCfg.portalCode}' === '08_REPORTS_MIS') {
      summary.reportConfigQa = qaAppendMissing_(
        ss.getSheetByName('REPORT_CONFIG'), 'REPORT_ID', QA_DATA.reportConfig || [], 'PORTAL_08', mcIdCfg, 'RPT',
        function (r) { return String(r.REPORT_NAME || '').trim().toUpperCase(); }
      );
      summary.sourceRegisterQa = qaAppendMissing_(
        ss.getSheetByName('SOURCE_REGISTER'), 'SOURCE_ID', QA_DATA.sourceRegister || [], 'PORTAL_08', mcIdCfg, 'MSRC',
        function (r) { return String(r.PORTAL_ID || '') + '::' + String(r.SOURCE_SHEET || ''); }
      );
    }
    if ('${portalCfg.portalCode}' === '09_DOCUMENT_HUB' && QA_DATA.docCategories) {
      summary.docCategoriesQa = qaAppendMissing_(
        ss.getSheetByName('DOCUMENT_CATEGORIES'), 'DOC_CAT_ID', QA_DATA.docCategories, 'PORTAL_09', mcIdCfg, 'DCT',
        function (r) { return String(r.CATEGORY_CODE || '').trim().toUpperCase(); }
      );
    }
  }

  SpreadsheetApp.flush();
  try {
    SpreadsheetApp.getUi().alert('BALSONS QA Setup Complete (${portalCfg.portalCode})', JSON.stringify(summary), SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (_noUi) {}
  return summary;
}

function seedQaUatSampleData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script bound to the ${portalCfg.portalCode} Google Sheet.');
  }
  if (ConfigService.getScriptProperty('ENV_NAME', '') !== 'QA') {
    throw ErrorService.createAppError('ERR_SYS_CONFIG', 'QA UAT Sample Seed is strictly blocked unless ENV_NAME=QA.');
  }
  var UAT_DATA = ${uatJson};
  var mcWb = '${portalCfg.portalCode}' === '00_MASTER_CONTROL'
    ? ss
    : DatabaseService.openWorkbook(ConfigService.getWorkbookId('00_MASTER_CONTROL'));
  var mcIdCfg = mcWb.getSheetByName('ID_CONFIG');
  var summary = { portalCode: '${portalCfg.portalCode}', env: 'QA' };

  if ('${portalCfg.portalCode}' === '00_MASTER_CONTROL') {
    summary.operationalPermissions = qaAppendMissing_(
      ss.getSheetByName('PORTAL_ACCESS_MATRIX'), 'PERMISSION_ID', UAT_DATA.operationalPermissions || [], 'PORTAL_00', mcIdCfg, 'PRM',
      function (r) { return String(r.GROUP_ID) + '::' + String(r.PORTAL_ID) + '::' + String(r.MODULE_NAME); }
    );
  } else if ('${portalCfg.portalCode}' === '02_HR') {
    var depCount = qaAppendMissing_(ss.getSheetByName('DEPARTMENT_MASTER'), 'DEPARTMENT_ID', UAT_DATA.departments || [], 'PORTAL_02', mcIdCfg, 'DEP', function (r) { return String(r.DEPARTMENT_CODE).toUpperCase(); });
    var dsgCount = qaAppendMissing_(ss.getSheetByName('DESIGNATION_MASTER'), 'DESIGNATION_ID', UAT_DATA.designations || [], 'PORTAL_02', mcIdCfg, 'DSG', function (r) { return String(r.DESIGNATION_CODE).toUpperCase(); });
    var depRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('DEPARTMENT_MASTER')).rows;
    var dsgRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('DESIGNATION_MASTER')).rows;
    var empRows = (UAT_DATA.employees || []).map(function (e) {
      return Object.assign({}, e, {
        DEPARTMENT_ID: depRows[0] ? depRows[0].DEPARTMENT_ID : '',
        DESIGNATION_ID: dsgRows[0] ? dsgRows[0].DESIGNATION_ID : ''
      });
    });
    var empCount = qaAppendMissing_(ss.getSheetByName('EMPLOYEE_MASTER'), 'EMPLOYEE_ID', empRows, 'PORTAL_02', mcIdCfg, 'EMP', function (r) { return String(r.EMPLOYEE_NAME).toUpperCase(); });
    var ctrCount = qaAppendMissing_(ss.getSheetByName('CONTRACTOR_MASTER'), 'CONTRACTOR_ID', UAT_DATA.contractors || [], 'PORTAL_02', mcIdCfg, 'CTR', function (r) { return String(r.CONTRACTOR_NAME).toUpperCase(); });
    var ctrRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('CONTRACTOR_MASTER')).rows;
    var wrkRows = (UAT_DATA.workers || []).map(function (w) {
      return Object.assign({}, w, { CONTRACTOR_ID: ctrRows[0] ? ctrRows[0].CONTRACTOR_ID : '' });
    });
    var wrkCount = qaAppendMissing_(ss.getSheetByName('CONTRACTOR_WORKERS'), 'CONTRACTOR_WORKER_ID', wrkRows, 'PORTAL_02', mcIdCfg, 'CTW', function (r) { return String(r.WORKER_NAME).toUpperCase(); });
    summary.seeded = { departments: depCount, designations: dsgCount, employees: empCount, contractors: ctrCount, workers: wrkCount };
  } else if ('${portalCfg.portalCode}' === '03_PAYROLL') {
    summary.payPeriods = qaAppendMissing_(ss.getSheetByName('PAY_PERIODS'), 'PAY_PERIOD_ID', UAT_DATA.payPeriods || [], 'PORTAL_03', mcIdCfg, 'PPD', function (r) { return String(r.PERIOD_CODE).toUpperCase(); });
  } else if ('${portalCfg.portalCode}' === '04_STORE') {
    var catAdded = qaAppendMissing_(ss.getSheetByName('CATEGORY_MASTER'), 'CATEGORY_ID', UAT_DATA.categories || [], 'PORTAL_04', mcIdCfg, 'CAT', function (r) { return String(r.CATEGORY_CODE).toUpperCase(); });
    var locAdded = qaAppendMissing_(ss.getSheetByName('LOCATION_MASTER'), 'LOCATION_ID', UAT_DATA.locations || [], 'PORTAL_04', mcIdCfg, 'LOC', function (r) { return String(r.LOCATION_CODE).toUpperCase(); });
    var catRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('CATEGORY_MASTER')).rows;
    var locRows = DatabaseService.readSheetAsObjects(ss.getSheetByName('LOCATION_MASTER')).rows;
    var itmRows = (UAT_DATA.items || []).map(function (it) {
      return Object.assign({}, it, {
        CATEGORY_ID: catRows[0] ? catRows[0].CATEGORY_ID : '',
        DEFAULT_LOCATION_ID: locRows[0] ? locRows[0].LOCATION_ID : ''
      });
    });
    var itmAdded = qaAppendMissing_(ss.getSheetByName('ITEM_MASTER'), 'ITEM_ID', itmRows, 'PORTAL_04', mcIdCfg, 'ITM', function (r) { return String(r.ITEM_CODE).toUpperCase(); });
    var allItems = DatabaseService.readSheetAsObjects(ss.getSheetByName('ITEM_MASTER')).rows;
    var opRows = allItems.length > 0 && locRows.length > 0
      ? [{ FISCAL_YEAR: '2026-27', ITEM_ID: allItems[0].ITEM_ID, LOCATION_ID: locRows[0].LOCATION_ID, OPENING_QTY: 50, UNIT_OF_MEASURE: allItems[0].UNIT_OF_MEASURE || 'NOS', VERIFIED_BY: 'QA_SETUP_SEED' }]
      : [];
    var opAdded = qaAppendMissing_(ss.getSheetByName('OPENING_STOCK'), 'OPENING_ID', opRows, 'PORTAL_04', mcIdCfg, 'OPS', function (r) { return String(r.FISCAL_YEAR) + '::' + String(r.ITEM_ID); });
    var tolRows = (UAT_DATA.tools || []).map(function (t) { return Object.assign({}, t, { CATEGORY_ID: catRows[0] ? catRows[0].CATEGORY_ID : '' }); });
    var tolAdded = qaAppendMissing_(ss.getSheetByName('TOOL_REGISTER'), 'TOOL_ID', tolRows, 'PORTAL_04', mcIdCfg, 'TOL', function (r) { return String(r.SERIAL_NUMBER).toUpperCase(); });
    summary.seeded = { categories: catAdded, locations: locAdded, items: itmAdded, openingStock: opAdded, tools: tolAdded };
  } else if ('${portalCfg.portalCode}' === '05_PURCHASE') {
    summary.vendors = qaAppendMissing_(ss.getSheetByName('VENDOR_MASTER'), 'VENDOR_ID', UAT_DATA.vendors || [], 'PORTAL_05', mcIdCfg, 'VND', function (r) { return String(r.VENDOR_NAME).toUpperCase(); });
  } else if ('${portalCfg.portalCode}' === '06_OPERATIONS') {
    summary.equipment = qaAppendMissing_(ss.getSheetByName('EQUIPMENT_MASTER'), 'EQUIPMENT_ID', UAT_DATA.equipment || [], 'PORTAL_06', mcIdCfg, 'EQP', function (r) { return String(r.EQUIPMENT_NUMBER).toUpperCase(); });
  } else if ('${portalCfg.portalCode}' === '07_SAFETY') {
    var areasAdded = qaAppendMissing_(ss.getSheetByName('AREA_MASTER'), 'AREA_ID', UAT_DATA.areas || [], 'PORTAL_07', mcIdCfg, 'ARE', function (r) { return String(r.AREA_CODE).toUpperCase(); });
    var hrId = ConfigService.getScriptProperty('WB_02_HR_ID', '');
    var hrWb = hrId ? DatabaseService.openWorkbook(hrId) : null;
    var wrkRowsSaf = hrWb && hrWb.getSheetByName('CONTRACTOR_WORKERS') ? DatabaseService.readSheetAsObjects(hrWb.getSheetByName('CONTRACTOR_WORKERS')).rows : [];
    var trRows = wrkRowsSaf.length > 0
      ? (UAT_DATA.training || []).map(function (t) { return Object.assign({}, t, { PERSON_ID: wrkRowsSaf[0].CONTRACTOR_WORKER_ID }); })
      : [];
    var trAdded = qaAppendMissing_(ss.getSheetByName('TRAINING_REGISTER'), 'SAFETY_TRN_ID', trRows, 'PORTAL_07', mcIdCfg, 'STRN', function (r) { return String(r.PERSON_ID) + '::' + String(r.TRAINING_MODULE); });
    summary.seeded = { areas: areasAdded, workerTraining: trAdded };
  } else if ('${portalCfg.portalCode}' === '09_DOCUMENT_HUB') {
    summary.documents = qaAppendMissing_(ss.getSheetByName('DOCUMENT_REGISTER'), 'DOCUMENT_ID', UAT_DATA.documents || [], 'PORTAL_09', mcIdCfg, 'DOC', function (r) { return String(r.DOCUMENT_TITLE).toUpperCase(); });
  } else if ('${portalCfg.portalCode}' === '01_GATE_ENTRY') {
    var geHrId = ConfigService.getScriptProperty('WB_02_HR_ID', '');
    var geSafId = ConfigService.getScriptProperty('WB_07_SAFETY_ID', '');
    var geHrWb = geHrId ? DatabaseService.openWorkbook(geHrId) : null;
    var geSafWb = geSafId ? DatabaseService.openWorkbook(geSafId) : null;
    if (geHrWb && geSafWb) {
      summary.syncedContractors = IntegrationService.syncContractorGateCache({ mcWb: mcWb, hrWb: geHrWb, safetyWb: geSafWb, gateWb: ss, actorUserId: 'QA_SETUP_SEED' }).syncedCount;
    } else {
      summary.note = 'Run QA UAT seed in 02_HR and 07_SAFETY first to sync contractors.';
    }
  } else if ('${portalCfg.portalCode}' === '08_REPORTS_MIS') {
    summary.note = 'Open Refresh Cross-Portal Snapshots dialog to test live INT-012 snapshot & hourly trigger.';
  }

  SpreadsheetApp.flush();
  try {
    SpreadsheetApp.getUi().alert('BALSONS QA Sample Data (${portalCfg.portalCode})', JSON.stringify(summary), SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (_noUi) {}
  return summary;
}
`;
}

function readLocalClaspEnv(dirPath, envName) {
  const scriptProps = { ENV_NAME: envName || 'QA' };
  const portalUrls = {};
  for (const p of PORTALS) {
    const claspFile = path.join(dirPath, p.key, '.clasp.json');
    if (fs.existsSync(claspFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(claspFile, 'utf8'));
        if (parsed && parsed.parentId) {
          const pid = String(parsed.parentId).trim();
          scriptProps[p.propKey] = pid;
          portalUrls[p.portalId] = 'https://docs.google.com/spreadsheets/d/' + pid + '/edit';
        }
      } catch (_ignore) {}
    }
  }
  return { scriptProps, portalUrls };
}

function loadProdConfigFile(configPath) {
  const candidate = configPath || path.join(rootDir, 'deploy', 'prod_config.json');
  if (fs.existsSync(candidate)) {
    return JSON.parse(fs.readFileSync(candidate, 'utf8'));
  }
  const exampleCandidate = path.join(rootDir, 'deploy', 'prod_config.example.json');
  if (fs.existsSync(exampleCandidate)) {
    return JSON.parse(fs.readFileSync(exampleCandidate, 'utf8'));
  }
  return {};
}

function cleanDir(dirPath) {
  // Preserve linked .clasp.json files inside dist/<portal>/ across clean rebuilds
  const preservedClasp = {};
  for (const p of PORTALS) {
    const claspFile = path.join(dirPath, p.key, '.clasp.json');
    if (fs.existsSync(claspFile)) {
      preservedClasp[p.key] = fs.readFileSync(claspFile, 'utf8');
    }
  }
  fs.rmSync(dirPath, { recursive: true, force: true });
  fs.mkdirSync(dirPath, { recursive: true });
  for (const [key, raw] of Object.entries(preservedClasp)) {
    const pDir = path.join(dirPath, key);
    fs.mkdirSync(pDir, { recursive: true });
    fs.writeFileSync(path.join(pDir, '.clasp.json'), raw, 'utf8');
  }
}

function buildBundles(options) {
  const opts = options || {};
  const envName = String(opts.env || 'QA').trim().toUpperCase();
  if (envName !== 'QA' && envName !== 'PROD') {
    throw new Error('Unsupported build environment: ' + envName + ' (expected QA or PROD)');
  }
  const targetRoot = opts.outDir || (envName === 'PROD' ? path.join(rootDir, 'dist_prod') : distRoot);
  const envInfo = readLocalClaspEnv(targetRoot, envName);
  const prodConfig = envName === 'PROD' ? (opts.prodConfig || loadProdConfigFile(opts.configPath)) : null;
  cleanDir(targetRoot);
  const coreFiles = fs.readdirSync(coreDir).filter(f => f.endsWith('.gs')).sort();

  const summary = [];
  for (const portal of PORTALS) {
    const outDir = path.join(targetRoot, portal.key);
    fs.mkdirSync(outDir, { recursive: true });

    // 1. Transform & copy all core services prefixed cleanly
    for (const cf of coreFiles) {
      const src = fs.readFileSync(path.join(coreDir, cf), 'utf8');
      fs.writeFileSync(path.join(outDir, 'Core_' + cf), transformGsForAppsScript(src), 'utf8');
    }

    // 2. Transform shared CSS/JS UI partials into valid HtmlService HTML fragments (<style>/<script>)
    const uiAssets = [
      { srcName: 'tokens.css', destName: 'tokens.css.html', tag: 'style' },
      { srcName: 'components.css', destName: 'components.css.html', tag: 'style' },
      { srcName: 'ui_client.js', destName: 'ui_client.js.html', tag: 'script' }
    ];
    for (const u of uiAssets) {
      const content = fs.readFileSync(path.join(uiDir, u.srcName), 'utf8').trim();
      const wrapped = '<' + u.tag + '>\n' + content + '\n</' + u.tag + '>\n';
      fs.writeFileSync(path.join(outDir, u.destName), wrapped, 'utf8');
    }

    // 3. Copy & transform portal .gs, .html, appsscript.json, and .clasp.json.example
    const portalDir = path.join(rootDir, 'src', 'portals', portal.key);
    const pFiles = fs.readdirSync(portalDir);
    for (const pf of pFiles) {
      if (pf.endsWith('.gs')) {
        const src = fs.readFileSync(path.join(portalDir, pf), 'utf8');
        let outCode = transformGsForAppsScript(src);
        if (pf === 'Code.gs') {
          const menuInjection = envName === 'PROD'
            ? ".addSeparator()\n    .addItem('Admin: Initialize Production Portal', 'initializeProductionPortal')\n    $1"
            : ".addSeparator()\n    .addItem('QA Setup: Script Properties & Seed', 'setupQaEnvironmentAndSeed')\n    .addItem('QA UAT: Seed Sample Test Data', 'seedQaUatSampleData')\n    $1";
          outCode = outCode.replace(/(\.addToUi\(\);)/, menuInjection);
        }
        fs.writeFileSync(path.join(outDir, pf), outCode, 'utf8');
      } else if (pf.endsWith('.html') || pf === 'appsscript.json' || pf === '.clasp.json.example') {
        fs.copyFileSync(path.join(portalDir, pf), path.join(outDir, pf));
      }
    }

    // 4. Add SetupWorkbookTabs.gs (clean PROD initializer for PROD; QA seed/UAT helpers for QA)
    const setupSource = envName === 'PROD'
      ? buildProdSetupHelperGs(portal, envInfo, prodConfig)
      : buildSetupHelperGs(portal, envInfo);
    fs.writeFileSync(path.join(outDir, 'SetupWorkbookTabs.gs'), setupSource, 'utf8');

    summary.push({ portal: portal.key, env: envName, files: fs.readdirSync(outDir).length, outDir });
  }

  return summary;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const cliOpts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--env' && argv[i + 1]) { cliOpts.env = argv[++i]; }
    else if (argv[i] === '--out' && argv[i + 1]) { cliOpts.outDir = path.resolve(argv[++i]); }
    else if (argv[i] === '--config' && argv[i + 1]) { cliOpts.configPath = path.resolve(argv[++i]); }
  }
  const res = buildBundles(cliOpts);
  for (const item of res) {
    console.log(`BUILT [${item.env}] | ${item.portal} -> ${item.files} files in ${item.outDir}`);
  }
}

module.exports = { buildBundles, transformGsForAppsScript, buildProdPortalData, isPlaceholderRow };
