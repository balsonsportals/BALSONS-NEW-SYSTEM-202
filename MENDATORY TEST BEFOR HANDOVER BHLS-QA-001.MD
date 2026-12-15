# BALSONS ENTERPRISE OPERATING SYSTEM
## MASTER TESTING, QUALITY ASSURANCE & PRE-HANDOVER ACCEPTANCE DOCUMENT

**Document ID:** BHLS-QA-001  
**Version:** 1.0  
**Status:** Proposed — Pending Management Approval  
**Project:** BALSONS Enterprise Operating System  
**Organisation:** BALSONS HEAVY LIFT & SHIFT  
**Scope:** Six Workbooks Only  
**Applicable Workbooks:** 00–05

---

# 1. PURPOSE

This document establishes the mandatory testing, verification, quality assurance and acceptance requirements for the complete BALSONS Enterprise Operating System.

The development team must thoroughly test the entire system before presenting it to the BALSONS management and operations teams.

The objective is to ensure that:
- Every approved requirement is implemented correctly.
- Every feature works as intended.
- Every workflow operates correctly from beginning to end.
- Every user sees and accesses only authorised information.
- Every database transaction is accurate and traceable.
- All six workbooks integrate correctly.
- No critical or high-severity defect remains unresolved.
- The system is stable, secure, documented and ready for actual business operations.

**No development team may declare the project complete based only on successful coding or screen demonstrations.**

# 2. TESTING SCOPE — SIX WORKBOOKS

| No. | Workbook | Mandatory testing coverage |
|---|---|---|
| 00 | Master Control | Administration, users, roles, permissions, configuration, monitoring and audit |
| 01 | Gate Entry | People, vehicles, contractors, visitors, materials, tools and entry/exit |
| 02 | HR | Employee records, attendance, personnel information and HR workflows |
| 03 | Payroll | Salary, wages, attendance calculations, deductions, approvals and payroll records |
| 04 | Store | Inventory, tools, receipts, issues, returns, stock and reconciliation |
| 05 | Purchase | Indents, enquiries, quotations, comparisons, approvals and purchase orders |

Testing must cover all approved features, sheets, fields, functions, buttons, menus, reports, workflows, scripts, integrations and background processes.

No workbook is exempt from testing.

# 3. MANDATORY TESTING LEVELS

Every module must pass the following testing levels wherever applicable.

| Test level | Purpose |
|---|---|
| 1. Requirement testing | Verify implementation against approved requirements |
| 2. Functional testing | Verify every feature and operation |
| 3. UI testing | Verify screens, buttons, forms, navigation and usability |
| 4. Field validation | Verify mandatory fields, formats and invalid inputs |
| 5. Database testing | Verify storage, retrieval, updates and data accuracy |
| 6. Workflow testing | Verify complete business processes |
| 7. Approval testing | Verify approval hierarchy and authority |
| 8. Authentication testing | Verify identity and login controls |
| 9. Permission testing | Verify role-based access restrictions |
| 10. Integration testing | Verify communication between workbooks |
| 11. Automation testing | Verify triggers, calculations, emails and scheduled jobs |
| 12. Reporting testing | Verify dashboards, totals and report accuracy |
| 13. Security testing | Verify protection against unauthorised access and manipulation |
| 14. Performance testing | Verify response times and concurrent usage |
| 15. Failure testing | Verify behaviour during errors and service interruptions |
| 16. Recovery testing | Verify backup, restoration and transaction recovery |
| 17. Compatibility testing | Verify supported browsers, devices and screen sizes |
| 18. Regression testing | Verify that changes do not break previously accepted functions |
| 19. User acceptance testing | Verify actual business usability |
| 20. Handover testing | Verify documentation, ownership and operational readiness |

# 4. COMPLETE FUNCTIONAL TESTING CHECKLIST

Every approved feature must be tested individually.

## 4.1 Interface and Navigation

- Login screen.
- Logout function.
- Dashboard loading.
- Portal navigation.
- Menus and submenus.
- Buttons and action controls.
- Forms and input fields.
- Tables and data displays.
- Search and filters.
- Sorting and pagination.
- Pop-ups and confirmation messages.
- Error messages.
- Success messages.
- Responsive layouts.
- Page refresh behaviour.
- Session timeout behaviour.
- Browser back and forward behaviour.

**Acceptance:** Every visible control must perform its intended action. No dead buttons, misleading controls or broken navigation.

## 4.2 Form and Field Validation

Test every input field for:
- Correct data type.
- Mandatory field enforcement.
- Empty values.
- Invalid formats.
- Excessive character length.
- Special characters.
- Leading and trailing spaces.
- Duplicate values.
- Invalid dates.
- Invalid numbers.
- Zero and negative values where relevant.
- Decimal precision.
- Boundary values.
- Unexpected pasted content.
- Malicious or executable input.
- Incorrect file uploads.

**Acceptance:** Invalid or incomplete data must not be accepted or silently converted into misleading default values.

## 4.3 Database and Transaction Testing

Verify:
- New record creation.
- Record retrieval.
- Record modification.
- Record status changes.
- Record cancellation.
- Duplicate prevention.
- Unique ID generation.
- Relationship integrity.
- Correct timestamps.
- Correct user attribution.
- Audit log creation.
- Data persistence after refresh.
- Data persistence after logout and login.
- Concurrent transaction handling.
- Failed transaction handling.
- Partial transaction prevention.
- Idempotent request handling where applicable.
- No unintended overwriting of existing records.

**Acceptance:** Every successful transaction must be accurate, traceable and stored correctly. Failed transactions must not create misleading partial records.

## 4.4 Authentication and User Management

Verify:
- Valid user login.
- Invalid login.
- Unregistered user.
- Suspended user.
- Disabled user.
- Incorrect credentials.
- Session expiry.
- Logout and session invalidation.
- Account recovery.
- User creation.
- User modification.
- User deactivation.
- Role assignment.
- Role changes.
- Access revocation.
- Repeated failed login handling.
- Direct backend access attempts.

**Acceptance:** Identity must be verified server-side. A user must not gain access by manipulating the interface or submitting a direct request.

## 4.5 Role-Based Access Control

For every role, test:
- Permitted view access.
- Permitted creation.
- Permitted modification.
- Permitted approval.
- Restricted deletion.
- Restricted administration.
- Restricted financial information.
- Restricted employee information.
- Restricted cross-portal access.
- Direct API and backend requests.
- Access after role revocation.

**Acceptance:** All permissions must be enforced on the server, not merely hidden in the interface.

## 4.6 Workflow and Approval Testing

For every workflow, test:
- Correct initiation.
- Correct routing.
- Correct assigned authority.
- Approval.
- Rejection.
- Rejection reason.
- Resubmission.
- Cancellation.
- Pending status.
- Escalation.
- Duplicate approval attempt.
- Unauthorised approval attempt.
- Approval after cancellation.
- Approval by an inactive user.
- Complete approval history.

**Acceptance:** No workflow may bypass its approved authority or progress into an invalid state.

# 5. PORTAL-WISE MANDATORY TESTING

## 5.1 Workbook 00 — MASTER CONTROL

Test all of the following:

- Master administrator access.
- User creation and deactivation.
- Role creation and assignment.
- Permission changes.
- Portal access management.
- Configuration changes.
- Audit monitoring.
- User activity records.
- Integration monitoring.
- Error monitoring.
- Backup status.
- Recovery controls.
- Central dashboard calculations.
- Unauthorised administrator attempts.
- Administrator account revocation.
- Configuration rollback.

**Special test:** A user without Master Control authority must not be able to change system-wide configuration or grant themselves additional privileges.

## 5.2 Workbook 01 — GATE ENTRY

Test all approved categories:

- Employees and workers.
- Contractors.
- Visitors.
- Vehicles and drivers.
- Materials and goods.
- Tools and equipment.

Verify:
- Registration and identification.
- Entry recording.
- Exit recording.
- Duplicate entry prevention.
- Missing exit identification.
- Invalid or incomplete records.
- Vehicle details.
- Visitor details.
- Material inward and outward.
- Supporting document references.
- Approval and clearance requirements.
- Current movement status.
- Historical gate register.
- Search and reporting.
- Overdue or unmatched movements.
- Concurrent gate operations.

**Special test:** An unregistered, blocked or unauthorised person or vehicle must not be treated as approved merely because an entry form was submitted.

## 5.3 Workbook 02 — HR

Test:
- Employee registration.
- Employee ID generation.
- Employee information.
- Employment status.
- Department and designation.
- Joining and separation.
- Attendance records.
- Leave records.
- Absence records.
- Employee document references.
- Employee record modification.
- Restricted HR information.
- Employee history.
- HR reports.
- Duplicate employee detection.

**Special test:** Deactivated employees must not retain unauthorised access or be treated as active employees in dependent workflows.

## 5.4 Workbook 03 — PAYROLL

Test:
- Payroll period creation.
- Salary and wage structures.
- Attendance data retrieval.
- Working-day calculations.
- Overtime calculations where approved.
- Allowances.
- Deductions.
- Adjustments.
- Net payable calculations.
- Rounding rules.
- Negative and zero values.
- Duplicate payroll prevention.
- Payroll approval.
- Payslip generation.
- Payroll register.
- Historical payroll records.
- Access restrictions.
- Payroll correction and reversal controls.

**Special test:** Independently calculate sample payroll cases and compare every component with the system result. No payroll should be released without the required approval.

## 5.5 Workbook 04 — STORE

Test:
- Item master creation.
- Item category validation.
- Item ID generation.
- Goods receipt.
- Stock inward.
- Stock issue.
- Material return.
- Tool allocation.
- Tool return.
- Stock balance.
- Stock adjustment.
- Stock reconciliation.
- Minimum stock alerts.
- Damaged and lost item records.
- Duplicate transaction prevention.
- Negative stock prevention where prohibited.
- Item movement history.
- Store reports.

**Special test:** Issue, return and reconciliation transactions must update stock accurately. Concurrent transactions must not cause lost updates or incorrect stock balances.

## 5.6 Workbook 05 — PURCHASE

Test:
- Purchase indent creation.
- Indent approval.
- Enquiry and RFQ creation.
- Vendor selection.
- Quotation submission and recording.
- Quotation comparison.
- Technical evaluation.
- Commercial evaluation.
- Purchase approval.
- Purchase order generation.
- Purchase order numbering.
- Purchase order revision.
- Cancellation.
- Delivery tracking.
- Duplicate purchase order prevention.
- Approval history.
- Purchase reports.

**Special test:** An unauthorised user must not issue, revise or approve a purchase order. Commercial values must be calculated and displayed accurately.

# 6. CROSS-PORTAL INTEGRATION TESTING

All six workbooks must be tested together.

Mandatory scenarios:

| Integration | Verification |
|---|---|
| Master Control ↔ All portals | User access, configuration and monitoring |
| HR ↔ Gate Entry | Approved employee information and status |
| HR ↔ Payroll | Attendance and employment information |
| Store ↔ Purchase | Approved procurement and goods receipt references |
| Gate Entry ↔ Store | Material and tool movement references |
| Master Control ↔ Integration services | Synchronisation and error monitoring |

For each integration test:
- Verify the source record.
- Verify the transmitted information.
- Verify the destination record.
- Verify field mapping.
- Verify permissions.
- Verify timestamps and transaction IDs.
- Test duplicate messages.
- Test delayed messages.
- Test failed messages.
- Test retry and recovery.
- Verify audit records.

**Acceptance:** No cross-portal transaction may create incorrect, duplicated, incomplete or unauthorised records.

# 7. SECURITY TESTING

Security testing is mandatory for the complete system.

Test:
- Authentication bypass attempts.
- Direct URL access.
- Direct backend/API access.
- Role manipulation.
- User ID manipulation.
- Session replay.
- Expired token use.
- Invalid token use.
- Cross-user data access.
- Cross-portal data access.
- Spreadsheet ID manipulation.
- Unauthorised file access.
- Sensitive information exposure.
- Injection attempts.
- Malicious input.
- Unauthorised configuration changes.
- Unauthorised data export.
- Audit log tampering.
- Secret and credential exposure.
- Excessive access scopes.
- Account deactivation and revocation.

Verify that:
- Secrets are not stored in publicly accessible sheets or client-side code.
- Sensitive data is not exposed in browser responses or logs.
- Server-side authorisation is applied to every protected operation.
- Users cannot alter their own privileges.
- Audit records cannot be silently modified by ordinary users.

**Acceptance:** No unresolved critical or high-severity security vulnerability.

# 8. AUTOMATION AND BACKGROUND PROCESS TESTING

Test every approved:
- Time-driven trigger.
- Event-driven trigger.
- Scheduled report.
- Email notification.
- Approval reminder.
- Escalation.
- Automated calculation.
- Synchronisation job.
- Backup job.
- Status update.
- ID-generation function.

Verify:
- Correct execution.
- Correct timing.
- Correct recipients.
- Correct data.
- Duplicate execution handling.
- Failed execution logging.
- Retry behaviour.
- Trigger ownership and permissions.
- Trigger recovery after failure.

**Acceptance:** Automation must not silently fail, generate duplicate transactions or send incorrect notifications.

# 9. REPORT AND CALCULATION TESTING

Every dashboard, report and calculated field must be independently verified.

Test:
- Record counts.
- Totals.
- Subtotals.
- Date filters.
- Period filters.
- Department filters.
- Employee filters.
- Item filters.
- Purchase values.
- Payroll totals.
- Stock balances.
- Pending approvals.
- Historical data.
- Exported reports.
- Empty datasets.
- Large datasets.

Compare system output with independently prepared reference calculations.

**Acceptance:** All critical financial, stock and operational calculations must match approved reference results exactly, subject only to documented rounding rules.

# 10. PERFORMANCE AND CAPACITY TESTING

Test the system using management-approved realistic data volumes.

Verify:
- Initial loading time.
- Dashboard loading time.
- Search response.
- Form submission time.
- Record retrieval.
- Report generation.
- Concurrent users.
- Concurrent transactions.
- Large datasets.
- Script execution limits.
- Google Apps Script quotas.
- Spreadsheet size and performance limits.
- Service interruptions and quota failures.

Prepare:
- Test data volume.
- Number of simulated users.
- Number of concurrent transactions.
- Response-time measurements.
- Error rates.
- Capacity limitations.
- Recommendations.

**Acceptance:** The system must meet the performance targets approved before UAT. Do not claim unlimited capacity or assume Google platform quotas will not affect operations.

# 11. FAILURE, BACKUP AND RECOVERY TESTING

Test:
- Internet disconnection.
- Google service interruption.
- Apps Script execution failure.
- Spreadsheet access failure.
- Insufficient permissions.
- Quota exhaustion.
- Interrupted transaction.
- Duplicate retry.
- Failed synchronisation.
- Backup failure.
- Data restoration.
- Administrator unavailability.

Verify:
- Error detection.
- Error notifications.
- Transaction integrity.
- Recovery procedures.
- Data restoration accuracy.
- Audit continuity.
- Prevention of duplicate transactions after recovery.

Record approved recovery targets:
- Recovery Point Objective (RPO).
- Recovery Time Objective (RTO).

**Acceptance:** The system must have a demonstrated, documented recovery procedure. Backup creation alone is not proof that recovery works.

# 12. BROWSER, DEVICE AND USABILITY TESTING

Test the supported operating environments agreed by BALSONS.

Minimum coverage:
- Google Chrome on Windows desktop.
- Supported tablet screen size.
- Supported mobile screen size.
- Keyboard navigation.
- Form readability.
- Table readability.
- Responsive layout.
- Long text and large numbers.
- Date and time display.
- File upload and download.
- Printing and PDF output where applicable.

Test with actual authorised users performing representative business tasks.

**Acceptance:** Users must be able to complete their assigned work without broken screens, inaccessible controls or confusing workflow states.

# 13. DATA MIGRATION AND INITIALISATION TESTING

If existing data is to be imported or initialised, test:
- Source data completeness.
- Field mapping.
- Record counts.
- Duplicate records.
- Invalid values.
- Missing values.
- ID conflicts.
- Relationship integrity.
- Historical data accuracy.
- Reconciliation totals.
- Rollback and recovery.

All migration must use an approved, isolated process.

**No production data migration or modification is authorised by this document alone.**

# 14. REGRESSION TESTING

Every approved change must trigger relevant regression testing.

Re-test:
- Previously accepted features.
- Database operations.
- Permissions.
- Workflows.
- Integrations.
- Reports.
- Automations.
- Security controls.
- Existing portal functions affected by the change.

Maintain a regression test suite with repeatable test data and recorded results.

**Acceptance:** No previously accepted functionality may be broken by a later change.

# 15. DEFECT CLASSIFICATION

All defects must be recorded and classified.

| Severity | Classification | Required action |
|---|---|---|
| Critical | Security breach, data loss, unauthorised financial action or major system failure | Stop release; fix and retest |
| High | Major workflow, permission, calculation or integration failure | Fix and retest before release |
| Medium | Important feature failure with a workable alternative | Fix before acceptance or obtain documented management disposition |
| Low | Minor cosmetic or usability issue | Correct or obtain documented approval to defer |

A workaround does not automatically make a critical or high-severity defect acceptable.

Every defect must have:
- Unique defect ID.
- Description.
- Affected portal.
- Severity.
- Reproduction steps.
- Expected result.
- Actual result.
- Evidence.
- Root cause.
- Corrective action.
- Retest result.
- Closure approval.

# 16. TEST EVIDENCE AND DOCUMENTATION

A test result must be supported by evidence.

Acceptable evidence includes:
- Screenshots.
- Test execution logs.
- Input and output records.
- Database verification.
- Audit records.
- API response evidence.
- Calculation worksheets.
- Browser test results.
- Security test reports.
- Backup and restoration evidence.
- Video demonstrations where useful.

Every test case must have:
- Test case ID.
- Requirement reference.
- Portal and module.
- Preconditions.
- Test data.
- Test steps.
- Expected result.
- Actual result.
- Pass/Fail/Blocked status.
- Evidence reference.
- Tester.
- Execution date.
- Defect reference, if applicable.
- Retest result.

**A test without evidence is not considered a completed test.**

# 17. TEST COVERAGE AND COMPLETION RULES

The development team must maintain a master traceability matrix connecting:

1. Approved project requirements.
2. Portal and module.
3. Implemented feature.
4. Test case.
5. Test result.
6. Supporting evidence.
7. Defect record.
8. Final acceptance status.

Mandatory completion criteria:

| Measure | Required result |
|---|---|
| Approved requirements mapped to tests | 100% |
| Approved features tested | 100% |
| Mandatory test cases executed | 100% |
| Critical and high defects | Zero open |
| Medium defects | Closed or formally accepted by management |
| Low defects | Closed or formally accepted by management |
| Critical financial calculations | Independently verified |
| Security controls | Tested and evidenced |
| Cross-portal integrations | Tested and evidenced |
| Backup and restoration | Demonstrated |
| Documentation | Complete |
| Handover checklist | Complete |

A 100% pass rate is required for mandatory acceptance tests. Blocked, skipped or unexecuted tests must never be counted as passed.

# 18. USER ACCEPTANCE TESTING (UAT)

UAT must be conducted by authorised BALSONS representatives.

The development team must prepare:
- Portal-wise UAT scenarios.
- Representative business data.
- User role test accounts.
- Step-by-step instructions.
- Expected results.
- UAT evidence sheets.
- Feedback and defect register.

UAT must cover actual business operations, not only developer demonstrations.

The BALSONS representatives must verify:
- Correctness.
- Usability.
- Workflow suitability.
- Reports.
- Approvals.
- Data accuracy.
- Operational readiness.

Only authorised BALSONS representatives may sign UAT acceptance.

# 19. PRE-HANDOVER VERIFICATION

Before the system is presented for handover, the development team must complete the following checklist.

### System and source code
- [ ] All six workbooks are complete.
- [ ] All approved modules are implemented.
- [ ] All source code is delivered.
- [ ] Source code is version-controlled.
- [ ] Final source version is identified.
- [ ] No unapproved test hooks or test configurations remain in production.
- [ ] No temporary developer credentials remain.
- [ ] No undocumented external dependencies remain.

### Database and records
- [ ] Database structures are documented.
- [ ] Data dictionary is complete.
- [ ] ID-generation rules are documented.
- [ ] Data ownership is defined.
- [ ] Duplicate prevention is verified.
- [ ] Audit records are working.
- [ ] Backup and restoration are demonstrated.

### Security and administration
- [ ] All roles and permissions are verified.
- [ ] Administrator ownership is transferred.
- [ ] Developer access is reviewed.
- [ ] Credentials and secrets are handled securely.
- [ ] Unauthorised access tests have passed.
- [ ] Account recovery is documented.

### Operations
- [ ] All portal workflows are tested.
- [ ] All cross-portal integrations are tested.
- [ ] All approved automations are tested.
- [ ] All reports are verified.
- [ ] Performance results are documented.
- [ ] Failure and recovery tests are passed.

### Documentation and training
- [ ] Technical documentation is delivered.
- [ ] User manuals are delivered.
- [ ] Administrator manuals are delivered.
- [ ] Troubleshooting guide is delivered.
- [ ] Deployment and rollback instructions are delivered.
- [ ] Backup and recovery instructions are delivered.
- [ ] Training is completed.
- [ ] Final test and defect reports are delivered.

# 20. FINAL HANDOVER ACCEPTANCE GATE

The project must pass all approval stages.

| Gate | Required approval |
|---|---|
| QA-01 | Requirement and design verification |
| QA-02 | Portal-wise functional testing |
| QA-03 | Database and transaction testing |
| QA-04 | Authentication and security testing |
| QA-05 | Cross-portal integration testing |
| QA-06 | Performance, failure and recovery testing |
| QA-07 | Regression testing |
| QA-08 | BALSONS user acceptance testing |
| QA-09 | Documentation and ownership verification |
| QA-10 | Final management handover approval |

Passing an earlier gate does not automatically approve a later gate.

No production release or handover may occur without the required BALSONS approval.

# 21. FINAL HANDOVER DELIVERABLES

The development team must submit:

1. Six completed workbooks.
2. Complete application source code.
3. Final database structures and data dictionary.
4. Master requirement traceability matrix.
5. Complete test case register.
6. Test execution and evidence repository.
7. Defect register and closure report.
8. Security assessment report.
9. Integration testing report.
10. Performance testing report.
11. Backup and recovery test report.
12. UAT sign-off.
13. Technical architecture documentation.
14. User and administrator manuals.
15. Deployment and rollback documentation.
16. Source-code version and release manifest.
17. Ownership and access-transfer record.
18. Final project acceptance certificate.

# 22. HANDOVER RESPONSIBILITY

**Development team**
- Responsible for implementation, testing, corrections, evidence and documentation.
- Must disclose all known limitations and unresolved issues.
- Must not conceal failed tests or classify untested features as complete.

**BALSONS project management**
- Reviews the test evidence.
- Verifies compliance with approved requirements.
- Approves or rejects defects and exceptions.
- Authorises UAT and production release.
- Accepts final handover.

**BALSONS operations representatives**
- Perform actual business-process UAT.
- Confirm operational suitability.
- Report defects and missing requirements.
- Sign acceptance only after verification.

# 23. NON-NEGOTIABLE TESTING RULES

1. Test everything that is approved and implemented.
2. Every requirement must map to at least one test.
3. Every mandatory test must be executed.
4. Every test must have recorded evidence.
5. Never mark an unexecuted test as passed.
6. Never hide or ignore a failed test.
7. Fix and retest critical and high-severity defects.
8. Independently verify important financial and stock calculations.
9. Test permissions through direct backend requests, not only the user interface.
10. Test all six workbooks together.
11. Demonstrate backup restoration.
12. Retest affected features after every correction.
13. No production deployment before management approval.
14. No final handover with open critical or high-severity defects.
15. No handover without complete documentation, source code and ownership transfer.

---

# FINAL QUALITY DECLARATION

**BALSONS ENTERPRISE OPERATING SYSTEM — TESTED, VERIFIED AND READY FOR HANDOVER**

The development team must provide documented proof that every approved feature, module, workflow, database operation, integration, permission, calculation, report and recovery process has been tested.

The system must be demonstrated to BALSONS as a complete operational solution, not as a development prototype.

**Development completion is not project acceptance. Testing completion is not handover approval. Only formal BALSONS management acceptance constitutes final handover.**

**Document ID:** BHLS-QA-001  
**Version:** 1.0  
**Status:** Pending Management Approval

**BALSONS HEAVY LIFT & SHIFT**  
*“Difficult We Do Easily, Impossible Takes Little Time...!”*