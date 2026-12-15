/**
 * Portal 09 (09_DOCUMENT_HUB) Functional, Immutable Revisions, Dual-Control Release (BHLS-APR-00014),
 * Broken Drive Ref Flagging, Expiry Alerts, Zero Auto-ACL & INT-013 Verification Suite.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const Module = require('module');
Module._extensions['.gs'] = Module._extensions['.js'];

const rootDir = path.resolve(__dirname, '../../..');
const coreDir = path.join(rootDir, 'src', 'core');
const mcDir = path.join(rootDir, 'src', 'portals', '00_master_control');
const dhDir = path.join(rootDir, 'src', 'portals', '09_document_hub');
const { createMockSheet, createMockWorkbook, installGasMocks } = require('../../helpers/gas_mock');

const driveFiles = {
  '1SopDriveFile001': { name: 'SOP_Crane_Lift_v1.pdf', trashed: false },
  '1SopDriveFile002': { name: 'SOP_Crane_Lift_v2.pdf', trashed: false }
};
installGasMocks({
  properties: { ENV_NAME: 'QA', MASTER_CONTROL_ID: 'qa-mc-wb', WB_09_DOCUMENT_HUB_ID: 'qa-dh-wb' },
  sessionEmail: 'docadmin@balsons.example',
  driveFiles
});

const { DatabaseService } = require(path.join(coreDir, 'DatabaseService.gs'));
const { BootstrapService } = require(path.join(coreDir, 'AuthService.gs'));
const { MasterControlFoundation } = require(path.join(coreDir, 'MasterControlFoundation.gs'));
const { MasterControlService } = require(path.join(mcDir, 'MasterControlService.gs'));
const { DocHubSchema } = require(path.join(dhDir, 'DocHubSchema.gs'));
const { DocHubService } = require(path.join(dhDir, 'DocHubService.gs'));

function buildWorkbooks(ownerEmail) {
  const mcSheets = {};
  for (const [name, headers] of Object.entries(MasterControlFoundation.MASTER_CONTROL_HEADERS)) {
    mcSheets[name] = createMockSheet(name, headers, []);
  }
  const mcWb = createMockWorkbook(mcSheets);
  mcWb.getOwner = () => ({ getEmail: () => ownerEmail });

  const dhSheets = {};
  for (const [name, headers] of Object.entries(DocHubSchema.DOCHUB_HEADERS)) {
    dhSheets[name] = createMockSheet(name, headers, []);
  }
  const docWb = createMockWorkbook(dhSheets);
  docWb.getOwner = () => ({ getEmail: () => ownerEmail });
  return { mcWb, docWb };
}

const results = [];
function runTest(id, stage, fn) {
  try { fn(); results.push({ id, stage, status: 'PASS', error: null }); }
  catch (err) { results.push({ id, stage, status: 'FAIL', error: err.message }); }
}

runTest('DH-STAT-01', 'Step F/Static', () => {
  for (const f of ['DocHubSchema.gs', 'DocHubService.gs', 'Code.gs']) {
    const code = fs.readFileSync(path.join(dhDir, f), 'utf8');
    new vm.Script(code, { filename: f });
    assert(!/\.(addEditor|addViewer|setSharing)\s*\(/.test(code));
  }
  assert.strictEqual(Object.keys(DocHubSchema.DOCHUB_HEADERS).length, 8);
  assert.strictEqual(DocHubSchema.DOCHUB_HEADERS.DOCUMENT_AUDIT.length, 7);
  assert.strictEqual(DocHubSchema.DOCHUB_ID_CATEGORIES.length, 8);
});

runTest('DH-STAT-02', 'Step F/UI', () => {
  const sb = fs.readFileSync(path.join(dhDir, 'DocHubSidebar.html'), 'utf8');
  const dl = fs.readFileSync(path.join(dhDir, 'DocHubApprovalDialog.html'), 'utf8');
  for (const id of ['btn-refresh-dh', 'btn-reg-doc']) { assert(sb.includes(id)); }
  for (const id of ['btn-rel-doc', 'btn-audit-links']) { assert(dl.includes(id)); }
  assert(sb.includes('Difficult We Do Easily, Impossible Takes Little Time...!'));
});

const { mcWb, docWb } = buildWorkbooks('owner@balsons.example');
const ownerCtx = { activeEmail: 'owner@balsons.example' };
const adminCtx = { activeEmail: 'docadmin@balsons.example' };
const revCtx = { activeEmail: 'docreviewer@balsons.example' };

runTest('DH-FUNC-01', 'Step F/RevisionsApprovalBrokenRefAndInt013', () => {
  assert.strictEqual(DocHubSchema.assertDocHubWorkbookStructure(docWb), true);
  MasterControlService.seedBaselineData(mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: ownerCtx, ownerEmail: 'owner@balsons.example', displayName: 'Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: mcWb.getSheetByName('USERS'), groupMembersSheet: mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  const seed = DocHubSchema.seedDocHubControlMetadata(mcWb, 'BHLS-USR-00001');
  assert.strictEqual(seed.ID_CONFIG, 8);
  assert.strictEqual(seed.APPROVAL_MATRIX, 1);

  const d1 = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'docadmin@balsons.example', DISPLAY_NAME: 'Doc Admin', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_09' });
  const d2 = MasterControlService.registerUser(mcWb, ownerCtx, { GOOGLE_EMAIL: 'docreviewer@balsons.example', DISPLAY_NAME: 'Doc Approver', USER_STATUS: 'ACTIVE', PRIMARY_PORTAL: 'PORTAL_09' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: d1.USER_ID, GROUP_ID: 'BHLS-GRP-011', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.assignGroupMember(mcWb, ownerCtx, { USER_ID: d2.USER_ID, GROUP_ID: 'BHLS-GRP-011', EFFECTIVE_FROM: '2026-01-01' });
  MasterControlService.grantPortalPermission(mcWb, ownerCtx, {
    GROUP_ID: 'BHLS-GRP-011', ROLE_ID: 'BHLS-ROL-017', PORTAL_ID: 'PORTAL_09', MODULE_NAME: '*',
    CAN_VIEW: true, CAN_CREATE: true, CAN_EDIT: true, CAN_SUBMIT: true, CAN_APPROVE: true, CAN_REJECT: true, CAN_ADMINISTER: true
  });

  const cat = DocHubService.createDocumentCategory(mcWb, docWb, adminCtx, {
    CATEGORY_CODE: 'SOP', CATEGORY_NAME: 'Standard Operating Procedures', DEFAULT_CLASSIFICATION: 'INTERNAL', TARGET_DRIVE_SUBFOLDER: 'BALSONS/09_DOCUMENT_HUB/SOP', ACTIVE: true
  });

  const doc = DocHubService.registerDocument(mcWb, docWb, adminCtx, {
    DOCUMENT_TITLE: 'Heavy Lift Rigging SOP', DOCUMENT_CATEGORY: cat.DOC_CAT_ID, OWNER_DEPARTMENT: 'BHLS-DEP-001',
    CURRENT_REVISION: 'v1.0', ACCESS_CLASSIFICATION: 'INTERNAL', DRIVE_FILE_ID: '1SopDriveFile001',
    ISSUE_DATE: '2026-12-01', REVIEW_DATE: '2026-12-20', SUBMIT_FOR_REVIEW: true
  });
  assert.strictEqual(doc.DOCUMENT_ID, 'BHLS-DOC-00001');

  // Self-approval blocked (BHLS-APR-00014)
  assert.throws(() => DocHubService.approveReleaseDocument(mcWb, docWb, adminCtx, { DOCUMENT_ID: doc.DOCUMENT_ID, DECISION: 'APPROVED' }), e => e.code === 'ERR_PERM_SELF_APPROVAL');
  const rel1 = DocHubService.approveReleaseDocument(mcWb, docWb, revCtx, { DOCUMENT_ID: doc.DOCUMENT_ID, DECISION: 'APPROVED', REASON: 'Released v1.0' });
  assert.strictEqual(rel1.DOCUMENT_STATUS, 'APPROVED_ACTIVE');

  // Adding v2.0 supersedes v1.0 without erasing v1.0 revision history
  DocHubService.addDocumentRevision(mcWb, docWb, adminCtx, { DOCUMENT_ID: doc.DOCUMENT_ID, REVISION_NUMBER: 'v2.0', DRIVE_FILE_ID: '1SopDriveFile002', CHANGE_SUMMARY: 'Updated load chart table' });
  DocHubService.approveReleaseDocument(mcWb, docWb, revCtx, { DOCUMENT_ID: doc.DOCUMENT_ID, DECISION: 'APPROVED', REASON: 'Released v2.0' });
  const revs = DatabaseService.readSheetAsObjects(docWb.getSheetByName('DOCUMENT_REVISIONS')).rows;
  assert.strictEqual(revs.length, 2);
  assert.strictEqual(revs.find(r => r.REVISION_NUMBER === 'v1.0').REV_STATUS, 'SUPERSEDED');
  assert.strictEqual(revs.find(r => r.REVISION_NUMBER === 'v2.0').REV_STATUS, 'APPROVED');

  // Expiry reminder scan
  const alerts = DocHubService.scanExpiringDocuments(mcWb, docWb, adminCtx, '2026-12-14');
  assert.strictEqual(alerts[0].EXPIRY_STATUS, 'EXPIRING_SOON');

  // INT-013 healthy check -> simulate trashed Drive file -> flagged BROKEN_REF cleanly
  const intOk = DocHubService.lookupControlledDocument(mcWb, docWb, adminCtx, doc.DOCUMENT_ID);
  assert.strictEqual(intOk.interfaceId, 'INT-013');
  driveFiles['1SopDriveFile002'].trashed = true;
  const auditHealth = DocHubService.auditDriveLinkHealth(mcWb, docWb, adminCtx);
  assert.strictEqual(auditHealth.brokenDocIds[0], doc.DOCUMENT_ID);
  assert.throws(() => DocHubService.lookupControlledDocument(mcWb, docWb, adminCtx, doc.DOCUMENT_ID), e => e.code === 'ERR_FILE_BROKEN_REF');
});

runTest('DH-IND-01', 'Step G/IndependentDataset', () => {
  const ind = buildWorkbooks('ind.dh@balsons.example');
  const indCtx = { activeEmail: 'ind.dh@balsons.example' };
  MasterControlService.seedBaselineData(ind.mcWb);
  BootstrapService.bootstrapInitialSuperAdmin({
    ctx: indCtx, ownerEmail: 'ind.dh@balsons.example', displayName: 'Ind Owner',
    accessConfigRows: DatabaseService.readSheetAsObjects(ind.mcWb.getSheetByName('ACCESS_CONFIG')).rows,
    usersSheet: ind.mcWb.getSheetByName('USERS'), groupMembersSheet: ind.mcWb.getSheetByName('GROUP_MEMBERS'),
    accessConfigSheet: ind.mcWb.getSheetByName('ACCESS_CONFIG'), accessAuditSheet: ind.mcWb.getSheetByName('ACCESS_AUDIT_LOG')
  });
  DocHubSchema.seedDocHubControlMetadata(ind.mcWb, 'BHLS-USR-00001');
  assert.throws(() => DocHubService.getDocHubSummary(ind.mcWb, ind.docWb, { activeEmail: '' }), e => e.code === 'ERR_AUTH_IDENTITY_UNAVAILABLE');
});

for (const r of results) { console.log(`${r.status} | ${r.id} (${r.stage})${r.error ? ' -> ' + r.error : ''}`); }
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(`DH_TOTAL=${results.length} | PASSED=${results.length - failed} | FAILED=${failed}`);
if (failed > 0) { process.exit(1); }
