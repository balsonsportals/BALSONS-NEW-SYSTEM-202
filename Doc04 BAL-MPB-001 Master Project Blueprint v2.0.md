# BALSONS ENTERPRISE OPERATING SYSTEM
# MASTER PROJECT BLUEPRINT

**Document ID:** BAL-MPB-001  
**Version:** 2.0 — Revised Enterprise Architecture  
**Status:** Proposed — Pending Management Approval  
**Date:** 13 December 2026  
**Project Owner:** BALSONS HEAVY LIFT & SHIFT  
**Primary Project Context:** JTRWF, Khordha, Odisha  
**Project Execution Agent:** Claude  
**Delivery Model:** Greenfield Development  
**Primary Database:** Google Sheets  
**Application Engine:** Google Apps Script  
**Primary User Interface:** Google Sheets with embedded Apps Script sidebars and dialogs  
**Source Control:** BALSONS-owned private GitHub repository  
**Document Classification:** Confidential — BALSONS Project Control Document

---

# DOCUMENT CONTROL

## 1. PURPOSE

This document defines the overall business, technical and operational blueprint for developing the BALSONS Enterprise Operating System.

It establishes:

- The complete enterprise system scope.
- The ten-workbook architecture.
- Responsibilities of each portal.
- Technology and infrastructure.
- Database ownership.
- Application architecture.
- Authentication and security.
- Enterprise integration.
- Document management.
- User experience and branding.
- Development and testing methodology.
- Deployment and ownership.
- Final acceptance and handover.

This blueprint is the principal architectural reference for the project.

It must be read together with the Functional Requirements Document, Platform & System Requirements Specification, Visual Design & Brand Standards, Project Governance & Quality Assurance Standard, and Master Database Architecture & Data Dictionary.

This document does not replace those detailed specifications.

## 2. ARCHITECTURE REVISION HISTORY

| Version | Architecture | Status |
|---|---|---|
| 1.0 | Original six operational portals + Launcher + Sync Hub | Historical baseline |
| 1.1 | Revised platform architecture using GitHub, Cloudflare, Apps Script, Sheets and Drive | Historical approved platform direction |
| 2.0 | Master Control + nine separate portal workbooks; Google Sheets as primary working interface | Proposed revised baseline |

### 2.1 Version 2.0 architectural direction

The latest management instruction establishes the following:

1. One central Master Control spreadsheet.
2. Nine independent portal spreadsheets.
3. Google Sheets as the primary working interface.
4. Google Apps Script as the business logic and automation engine.
5. Embedded HTML/CSS/JavaScript sidebars and dialogs for enhanced user interaction.
6. Google Drive for controlled document storage.
7. Private GitHub for source-code version control.
8. Independent portal databases with controlled cross-portal integration.

The previous standalone web application and Enterprise Launcher architecture must not be recreated automatically.

Cloudflare Pages may be retained as a future hosting option only if a separate frontend is approved.

The Central Sync Hub is retained as a logical integration service, not automatically as an eleventh spreadsheet or standalone application.

---

# 3. EXECUTIVE PROJECT DEFINITION

## 3.1 Project objective

Develop a unified internal enterprise management system for BALSONS HEAVY LIFT & SHIFT.

The system must provide a structured method of managing the company's operational, workforce, procurement, inventory, safety, administrative and reporting activities.

The system should replace fragmented manual registers and uncontrolled spreadsheets with standardised, traceable and permission-controlled digital workflows.

## 3.2 Business objectives

- Centralise enterprise configuration and user administration.
- Maintain independent operational databases.
- Improve accuracy of business records.
- Establish consistent record identification.
- Improve approval accountability.
- Reduce repetitive manual reporting.
- Improve coordination between departments.
- Maintain historical records and audit trails.
- Improve management visibility.
- Protect confidential business information.
- Create a maintainable platform under BALSONS ownership.

## 3.3 Delivery philosophy

The system must be:

**Practical:** Designed around actual BALSONS working procedures.

**Standardised:** Consistent structure, navigation, naming and data conventions.

**Secure:** Access restricted according to authorised responsibilities.

**Traceable:** Every important transaction and change must be identifiable.

**Maintainable:** Source code, documentation and resources must remain under BALSONS control.

**Cost-conscious:** Avoid unnecessary paid services and infrastructure.

**Expandable:** Future modules must be added without compromising approved systems.

**Reliable:** Invalid transactions and failed operations must not silently corrupt records.

---

# 4. ENTERPRISE SYSTEM SCOPE

The complete system consists of ten workbooks.

| ID | Workbook / Portal | Main Responsibility |
|---|---|---|
| 00 | MASTER CONTROL | Enterprise administration and shared configuration |
| 01 | GATE ENTRY | Factory entry, exit and movement records |
| 02 | HR | Employee and workforce administration |
| 03 | PAYROLL | Payroll processing and salary records |
| 04 | STORE | Inventory, stock and tool management |
| 05 | PURCHASE | Procurement and purchase management |
| 06 | OPERATIONS | Operational execution and equipment management |
| 07 | SAFETY | Safety administration and compliance records |
| 08 | REPORTS & MIS | Management information and consolidated reports |
| 09 | DOCUMENT HUB | Document registration and revision control |

Each workbook is a distinct business application and data domain.

The workbooks must not be treated as one unrestricted shared database.

## 4.1 Master Control

MASTER CONTROL is the central enterprise administration layer.

It manages:

- User registry.
- Role definitions.
- Permission definitions.
- Portal registry.
- Shared configuration.
- Common lookup values.
- Record ID configuration.
- Approval authority references.
- Schema version registry.
- Integration configuration.
- Enterprise audit references.
- Administrative settings.

It must not become the operational database for all nine portals.

## 4.2 Independent portal databases

Each operational portal owns its business records.

For example:

- HR owns employee master information.
- Gate Entry owns physical gate movement records.
- Payroll owns payroll transactions.
- Store owns inventory and tool movement records.
- Purchase owns procurement transactions.
- Operations owns operational work records.
- Safety owns safety records.
- Reports & MIS owns report-generation and consolidation records.
- Document Hub owns document metadata and revision records.

Other portals may access authorised information through controlled interfaces.

They must not directly overwrite another portal's authoritative records.

---

# 5. PORTAL FUNCTIONAL BLUEPRINT

## 5.1 Portal 00 — MASTER CONTROL

**Purpose:** Provide central administration and governance for the entire enterprise system.

### Main modules

1. User Management.
2. Role Management.
3. Permission Management.
4. Portal Registry.
5. System Configuration.
6. ID Configuration.
7. Shared Lookup Management.
8. Approval Authority Register.
9. Schema and Version Register.
10. Integration Register.
11. Administrative Audit.
12. System Health and Status.

### Required controls

- Default-deny access.
- Unique user identities.
- Server-side permission validation.
- Controlled administrator privileges.
- User activation and deactivation.
- Auditable permission changes.
- No user-controlled privilege escalation.
- No exposure of sensitive configuration to ordinary users.

### Important principle

Master Control manages enterprise governance. It must not become a single unrestricted screen from which every user can access every portal's underlying records.

---

## 5.2 Portal 01 — GATE ENTRY

**Purpose:** Record and control personnel, visitor, contractor, vehicle and material movements at the factory gate.

### Main modules

1. Worker Entry and Exit.
2. Visitor Registration.
3. Contractor Management.
4. Vehicle and Driver Registration.
5. Material Inward.
6. Material Outward.
7. Returnable Gate Pass.
8. Non-Returnable Gate Pass.
9. Tool and Equipment Movement.
10. Entry Clearance.
11. Gate Exceptions.
12. Daily Gate Reports.

### Main operating requirements

- Capture entry and exit separately.
- Maintain actual timestamps.
- Identify the person or vehicle.
- Record company and purpose.
- Reference applicable purchase orders or delivery challans.
- Record material and equipment movements.
- Maintain inside-site status.
- Identify open and overdue movements.
- Preserve historical records.

### Integration

Gate Entry may consume authorised employee, contractor and safety eligibility information from the approved source systems.

It must not invent qualifications, clearance evidence or approval status.

The exact clearance policy and source ownership must follow approved management decisions.

---

## 5.3 Portal 02 — HR

**Purpose:** Maintain employee records and manage workforce administration.

### Main modules

1. Employee Master.
2. Employee Onboarding.
3. Employment History.
4. Department and Designation.
5. Employee Documents.
6. Contractor Workforce Information, where approved.
7. Training Records.
8. Qualification Records.
9. Employee Requests.
10. HR Reports.

### Main requirements

- Unique employee identification.
- Employment status management.
- Department and designation assignment.
- Controlled employee master updates.
- Historical employment records.
- Document references.
- Restricted access to personal information.
- Controlled employee separation and exit records.

HR must remain the authoritative source of employee identity and employment status.

---

## 5.4 Portal 03 — PAYROLL

**Purpose:** Maintain payroll records and execute approved salary calculations.

### Main modules

1. Payroll Configuration.
2. Payroll Period Management.
3. Attendance Inputs.
4. Salary Master.
5. Daily-Wage Payroll.
6. Monthly-Salary Payroll.
7. Overtime and Adjustments.
8. Payroll Review.
9. Payroll Approval.
10. Payslip Register.
11. Payroll Reports.

### Main requirements

- Use approved HR employee records.
- Maintain authorised salary structures.
- Validate attendance inputs.
- Apply approved payroll rules.
- Generate calculation exceptions.
- Support review and approval.
- Maintain payroll period closure.
- Preserve historical payroll records.
- Restrict salary and bank information.

All statutory rules, deductions, rates and calculation methods must be reviewed and approved before implementation.

---

## 5.5 Portal 04 — STORE

**Purpose:** Control stock, tools, equipment and material custody.

### Main modules

1. Item Master.
2. Category Master.
3. Location Master.
4. Opening Stock.
5. Stock Receipts.
6. Stock Issues.
7. Stock Returns.
8. Stock Adjustments.
9. Tool Register.
10. Tool Allocation.
11. Tool Issue and Return.
12. Stock Reconciliation.
13. Store Reports.

### Main requirements

- Unique item identification.
- Controlled item categories.
- Unit-of-measure consistency.
- Stock movement history.
- Traceable tool custody.
- Physical reconciliation.
- Approved stock adjustments.
- Historical transaction preservation.

Stock balances must be calculated from validated transactions rather than freely editable figures.

The Purchase Manager and Store Manager must remain separate responsibilities.

Existing approved Store category codes and item identifiers must be preserved unless management approves a change.

---

## 5.6 Portal 05 — PURCHASE

**Purpose:** Manage procurement and purchase transactions.

### Main modules

1. Vendor Master.
2. Purchase Requests.
3. Purchase Request Items.
4. Quotation Register.
5. Comparative Statements.
6. Purchase Approvals.
7. Purchase Orders.
8. Purchase Order Items.
9. Delivery Tracking.
10. Purchase Reports.

### Main requirements

- Traceable purchase requests.
- Vendor information.
- Quotation comparisons.
- Approval workflow.
- Purchase order generation.
- Revision history.
- Delivery status.
- Linkage to Store inward transactions.
- Commercial confidentiality.

A purchase request must not automatically become an approved purchase order.

Purchase Manager and Store Manager must have separate access and responsibilities.

---

## 5.7 Portal 06 — OPERATIONS

**Purpose:** Maintain operational work, equipment and deployment records.

### Main modules

1. Equipment Master.
2. Equipment Status.
3. Work Order Register.
4. Work Order Tasks.
5. Equipment Deployment.
6. Manpower Deployment.
7. Daily Progress.
8. Equipment Operating Records.
9. Downtime Register.
10. Operations Reports.

### Main requirements

- Equipment identification.
- Work area and assignment.
- Planned and actual progress.
- Equipment availability.
- Manpower allocation.
- Daily activity reporting.
- Downtime tracking.
- Traceable operational records.

The portal must reflect BALSONS operational requirements and approved work-area definitions.

It must not introduce equipment categories or operational assumptions that have not been validated.

---

## 5.8 Portal 07 — SAFETY

**Purpose:** Maintain internal safety and compliance records.

### Main modules

1. Safety Configuration.
2. Area Master.
3. Safety Inspections.
4. Hazard Register.
5. Incident Register.
6. Near-Miss Register.
7. Toolbox Talks.
8. Training Register.
9. PPE Register.
10. Permit Register.
11. Corrective Actions.
12. Safety Reports.

### Main requirements

- Maintain inspection history.
- Record hazards and incidents.
- Track corrective actions.
- Maintain training and qualification records.
- Record toolbox talk attendance.
- Manage approved permit workflows.
- Track expiry and review requirements.
- Preserve audit history.

The portal must remain a practical internal safety management system, not an unnecessarily complex external compliance product.

All permit types, approval levels and qualification rules must follow the latest approved BALSONS instructions.

---

## 5.9 Portal 08 — REPORTS & MIS

**Purpose:** Provide consolidated management information using authorised portal data.

### Main modules

1. Report Configuration.
2. Source Register.
3. Synchronisation Register.
4. Daily Gate MIS.
5. HR MIS.
6. Payroll MIS.
7. Store MIS.
8. Purchase MIS.
9. Operations MIS.
10. Safety MIS.
11. Management Dashboard.
12. Report Generation Log.
13. Data Quality Log.

### Main requirements

- Use approved source records.
- Display reporting periods.
- Display generation timestamps.
- Identify stale or incomplete data.
- Preserve report history where required.
- Restrict sensitive information.
- Support management summaries and departmental reports.

Reports & MIS is a reporting domain, not an alternative master database.

---

## 5.10 Portal 09 — DOCUMENT HUB

**Purpose:** Maintain a controlled register of BALSONS business documents and their revisions.

### Main modules

1. Document Register.
2. Document Categories.
3. Document Revisions.
4. Document Access.
5. Document Distribution.
6. Document Expiry.
7. Document Approvals.
8. Document Audit.

### Main requirements

- Unique document identification.
- Document owner.
- Department classification.
- Revision history.
- Approval status.
- Issue and review dates.
- Controlled Drive references.
- Superseded document identification.
- Restricted document access.

Google Drive stores the actual files. The Document Hub stores the document metadata and references.

---

# 6. TECHNOLOGY ARCHITECTURE

## 6.1 Core platform

| Layer | Technology | Responsibility |
|---|---|---|
| Database | Google Sheets | Portal business records |
| Application Engine | Google Apps Script | Business logic and workflows |
| User Interface | Google Sheets | Primary working interface |
| Enhanced Interface | HTML, CSS, JavaScript | Sidebars, dialogs and custom screens |
| Document Storage | Google Drive | Documents and evidence |
| Source Control | Private GitHub | Versioned application source |
| Integration | Apps Script services | Controlled portal communication |
| Reporting | Google Sheets / Apps Script | MIS and report generation |

## 6.2 Architecture diagram

<pre>
                BALSONS MANAGEMENT
                        |
                        v
                 MASTER CONTROL
              Users / Roles / Config
                        |
          +-------------+-------------+
          |             |             |
          v             v             v
      GATE ENTRY       HR          PAYROLL
          |             |             |
          +-------------+-------------+
                        |
          +-------------+-------------+
          |             |             |
          v             v             v
        STORE        PURCHASE      OPERATIONS
          |             |             |
          +-------------+-------------+
                        |
                        v
                      SAFETY
                        |
          +-------------+-------------+
          |                           |
          v                           v
      REPORTS & MIS              DOCUMENT HUB
          |                           |
          +-------------+-------------+
                        |
                        v
             CONTROLLED INTEGRATION
                AND AUDIT SERVICES
</pre>

This is a logical relationship diagram, not a prescribed physical network topology.

## 6.3 Separate application projects

Each portal must have an identifiable application codebase and deployment boundary.

Common services may be reused, but each portal must retain:

- Independent business logic.
- Independent data ownership.
- Defined permissions.
- Defined configuration.
- Defined integration interfaces.
- Defined testing and release records.

Shared code must be version-controlled and its dependencies documented.

---

# 7. GOOGLE SHEETS DATABASE ARCHITECTURE

## 7.1 Workbook separation

Each workbook must be owned and controlled by BALSONS.

The workbooks must be separate Google Sheets files, not merely ten tabs in one spreadsheet.

## 7.2 Database design

Each workbook must follow the approved Master Database Architecture and Data Dictionary.

Minimum design requirements:

- Standardised sheet names.
- Fixed header rows.
- Unique record identifiers.
- Defined field types.
- Required-field validation.
- Controlled lookup values.
- Primary and foreign reference fields.
- Record status.
- Creation and modification metadata.
- Audit references.
- Schema versioning.

## 7.3 Data integrity

The system must prevent:

- Duplicate primary keys.
- Invalid references.
- Missing mandatory fields.
- Invalid status transitions.
- Unauthorised updates.
- Silent overwriting.
- Uncontrolled deletion.
- Duplicate transaction submission.

## 7.4 Write safety

Google Sheets does not provide full relational database transactions.

The application must therefore use controlled write patterns:

- Server-side validation.
- LockService for shared critical writes.
- Protected ID generation.
- Batch writes where appropriate.
- Idempotency keys.
- Duplicate detection.
- Transaction correlation IDs.
- Post-write verification.
- Recovery and reconciliation procedures.

No workflow may assume that a multi-spreadsheet update is atomic.

---

# 8. APPLICATION ENGINE ARCHITECTURE

Google Apps Script is the central application engine.

## 8.1 Modular services

The application must be developed using logically separated services, such as:

- Authentication Service.
- Authorisation Service.
- Database Service.
- Validation Service.
- ID Generation Service.
- Audit Service.
- Configuration Service.
- Notification Service.
- Integration Service.
- Reporting Service.
- Document Service.
- Error Handling Service.

These are logical service responsibilities. The final file and module structure must be defined in the technical design.

## 8.2 Server-side enforcement

All important operations must be validated on the server.

Client-side checks are for usability only.

Server-side checks must control:

- User identity.
- User status.
- Portal access.
- Role permissions.
- Record ownership.
- Approval authority.
- Data validation.
- Business rule enforcement.

## 8.3 Error handling

The system must provide:

- Clear user-facing error messages.
- Detailed technical error logs.
- Transaction correlation.
- Failure identification.
- Safe retry mechanisms.
- Recovery procedures.

Sensitive internal information must not be exposed in ordinary user error messages.

---

# 9. AUTHENTICATION AND ACCESS CONTROL

## 9.1 Identity

Every user must have a uniquely identifiable account.

## 9.2 Access control

Access must follow least privilege and default-deny principles.

The permission model must distinguish:

- View.
- Create.
- Edit.
- Submit.
- Approve.
- Reject.
- Export.
- Administer.

## 9.3 Role separation

Roles must remain distinct where business responsibilities differ.

Examples:

- Gate Operator.
- Gate Supervisor.
- HR Manager.
- Payroll Officer.
- Store Manager.
- Purchase Manager.
- Operations Manager.
- Safety Manager.
- Reports User.
- Document Administrator.
- Super Admin.

The final role catalogue and exact permissions are governed by Document 07, User Roles, Access Control & Approval Matrix.

## 9.4 Google account limitations

Claude must not assume BALSONS has a paid Google Workspace subscription.

Before designing identity, sharing and administrative automation, it must verify:

- Actual Google account type.
- Available Apps Script capabilities.
- Drive sharing limitations.
- Admin SDK availability.
- OAuth requirements.
- Deployment ownership.
- User access requirements.

A personal Gmail account cannot be treated as a Google Workspace domain administrator.

The solution must not depend on unavailable Workspace-only capabilities without management approval and a verified account upgrade plan.

## 9.5 Spreadsheet permissions

Application permissions and Google Drive file-sharing permissions are separate controls.

Hiding a sheet, hiding a column or hiding a sidebar does not secure the underlying spreadsheet.

Actual file access must be restricted independently.

---

# 10. CROSS-PORTAL INTEGRATION

## 10.1 Integration principle

Every portal owns its authoritative business records.

Other portals consume only approved data.

No portal may silently overwrite another portal's master records.

## 10.2 Integration responsibilities

| Source | Consumer | Information |
|---|---|---|
| MASTER CONTROL | All portals | Users, roles and approved configuration |
| HR | Gate Entry | Employee identity and employment eligibility |
| HR | PAYROLL | Employee and employment information |
| HR | OPERATIONS | Approved workforce information |
| HR / SAFETY | GATE ENTRY | Approved eligibility and qualification status |
| STORE | PURCHASE | Item and stock information |
| PURCHASE | STORE | Approved purchase order information |
| STORE | GATE ENTRY | Approved inward and movement references |
| OPERATIONS | SAFETY | Work package and area references |
| SAFETY | OPERATIONS | Approved safety and permit status |
| All portals | REPORTS & MIS | Authorised reporting data |
| DOCUMENT HUB | All authorised portals | Document references and revision information |

The exact fields, triggers and permissions must be documented in the integration register.

## 10.3 Central integration service

A shared integration service must manage:

- Source and destination identification.
- Approved data payloads.
- Event or transaction identification.
- Duplicate prevention.
- Retry handling.
- Sync status.
- Failure logging.
- Reconciliation.
- Source record references.

A separate Sync Hub workbook is not part of the current ten-workbook baseline unless management approves it.

## 10.4 Critical information

Safety clearances, workforce eligibility and other critical decisions must fail closed when their required authoritative data cannot be verified.

A stale or failed sync must not silently become an approved clearance.

---

# 11. GOOGLE DRIVE DOCUMENT ARCHITECTURE

Google Drive is the controlled enterprise document repository.

## 11.1 Document categories

- Employee documents.
- Payroll documents.
- Purchase documents.
- Vendor documents.
- Store records.
- Operations documents.
- Safety documents.
- Gate supporting documents.
- Management reports.
- Policies and procedures.
- Project technical documents.

## 11.2 Storage requirements

- Organised folder structure.
- Restricted folder access.
- Document revision control.
- Stable Drive file references.
- Controlled uploads.
- Controlled downloads.
- Audit records.
- Backup and recovery.

## 11.3 Document security

- Sensitive files must not be publicly accessible.
- Access must be checked before retrieval.
- Sharing permissions must follow classification.
- Temporary access must be limited where possible.
- Document links must not bypass authorisation.

---

# 12. BALSONS DESIGN AND USER EXPERIENCE

## 12.1 Brand identity

**Organisation:** BALSONS HEAVY LIFT & SHIFT

**Primary Teal:** `#0097B2`

**Primary Red:** `#E64646`

**Brand Slogan:**

"Difficult We Do Easily, Impossible Takes Little Time...!"

## 12.2 Visual direction

The interface must communicate:

- Industrial professionalism.
- Operational clarity.
- Management control.
- Simplicity.
- Reliability.
- Strong visual hierarchy.

Avoid generic AI-looking layouts and unnecessary decorative effects.

## 12.3 Design standards

- Consistent header and navigation.
- Clear module names.
- Structured forms.
- Readable tables.
- Consistent status indicators.
- Standard button hierarchy.
- Clear validation messages.
- Consistent typography.
- Responsive sidebar and dialog layouts.
- Practical tablet and desktop usability.

## 12.4 User interface principle

Google Sheets remains the primary working environment.

Custom HTML sidebars and dialogs must enhance the user experience without hiding important business rules or weakening data validation.

All portals must follow the approved Visual Design & Brand Standards.

---

# 13. OFFLINE AND CONNECTIVITY REQUIREMENTS

Offline support must be designed according to operational risk.

## 13.1 General principles

- Display connection status.
- Identify unsynchronised transactions.
- Prevent duplicate submissions.
- Preserve pending records safely.
- Provide retry and reconciliation.
- Display timestamps of the last successful sync.

## 13.2 Offline restrictions

Not every operation should be permitted offline.

The following operations should normally require online verification unless management approves a controlled emergency procedure:

- User and role administration.
- Payroll approval.
- Financial approvals.
- Safety-critical clearance.
- Permit issuance.
- Sensitive document access.
- Final approval of material or equipment dispatch.

## 13.3 Offline data protection

Sensitive personal and financial data must not be cached unnecessarily.

If offline transaction queues are implemented, they must use a documented secure storage and reconciliation design.

---

# 14. DEVELOPMENT AND VERSION CONTROL

## 14.1 Greenfield development

Create fresh development resources for the approved project.

Existing production databases and portals must remain immutable unless management expressly authorises a specific change.

## 14.2 GitHub

Use a BALSONS-owned private GitHub repository for:

- Source code.
- Version history.
- Change tracking.
- Approved releases.
- Technical documentation.
- Deployment configuration.

No passwords, API keys, access tokens, employee data or confidential production records may be committed.

## 14.3 Development environments

Maintain separate environments:

1. Development.
2. Testing / QA.
3. Production.

Production data must not be used as a development test dataset.

## 14.4 Release controls

Every approved release must identify:

- Release version.
- Source commit.
- Changed modules.
- Database compatibility.
- Test status.
- Known limitations.
- Approval.
- Deployment date.
- Rollback plan.

---

# 15. TESTING AND QUALITY ASSURANCE

## 15.1 Required test levels

- Static code review.
- Unit testing.
- Component testing.
- Functional testing.
- Integration testing.
- Security testing.
- Permission testing.
- Data integrity testing.
- Concurrency testing.
- Performance testing.
- Recovery testing.
- User acceptance testing.
- Regression testing.

## 15.2 Portal-specific testing

Each portal must be tested against its approved requirements and workflows.

## 15.3 Cross-portal testing

The complete system must be tested for:

- Employee information sharing.
- Gate eligibility.
- Payroll data integrity.
- Purchase-to-Store linkage.
- Operations-to-Safety dependencies.
- Report accuracy.
- Document access restrictions.
- Integration failure and recovery.

## 15.4 Test evidence

Every major test must have:

- Test ID.
- Requirement reference.
- Test scenario.
- Expected result.
- Actual result.
- PASS / FAIL / BLOCKED status.
- Execution timestamp.
- Evidence reference.
- Defect reference, where applicable.

Generated code or successful compilation alone is not proof of functionality.

---

# 16. PLATFORM FEASIBILITY AND LIMITATIONS

Claude must evaluate the platform against actual expected workload.

Important considerations include:

- Apps Script execution limits.
- Google Sheets cell and performance limits.
- Concurrent user access.
- Lock contention.
- Drive sharing constraints.
- OAuth restrictions.
- Google account type.
- API quotas.
- Background execution.
- Backup and recovery.

The system must be load-tested using realistic synthetic datasets.

If a requirement cannot be delivered reliably using the approved stack, Claude must document the limitation and propose alternatives.

No architecture change may be implemented without management approval.

---

# 17. SECURITY AND DATA GOVERNANCE

## 17.1 Security principles

- Least privilege.
- Default deny.
- Server-side authorisation.
- Data minimisation.
- Auditability.
- Controlled configuration.
- Secure document access.
- Protected source code.
- No hardcoded secrets.
- No uncontrolled public links.

## 17.2 Data classification

| Classification | Examples |
|---|---|
| Internal | General operational records |
| Confidential | Commercial and procurement records |
| Restricted | Employee, payroll and sensitive personal records |

The detailed classification matrix must be approved.

## 17.3 Data lifecycle

All portals must define:

- Record creation.
- Record validation.
- Approval.
- Modification.
- Correction.
- Closure.
- Archival.
- Retention.
- Recovery.

Historical records must not be deleted simply to correct errors.

---

# 18. BACKUP AND DISASTER RECOVERY

The project must include a documented backup and recovery architecture.

Minimum requirements:

- Workbook backup.
- Apps Script source backup.
- Git repository protection.
- Drive document backup.
- Configuration backup.
- Release backup.
- Recovery instructions.
- Restoration testing.

Define recovery objectives only after management approves the operational requirements.

A backup is not considered proven until restoration has been tested and evidenced.

---

# 19. PROJECT DEVELOPMENT SEQUENCE

Development must follow the approved Master Execution Roadmap.

The proposed sequence is:

| Stage | Work |
|---|---|
| 00 | Document audit and architecture reconciliation |
| 01 | Enterprise architecture |
| 02 | Database design and approval |
| 03 | Roles, permissions and governance |
| 04 | Master Control |
| 05 | Gate Entry |
| 06 | HR |
| 07 | Payroll |
| 08 | Store |
| 09 | Purchase |
| 10 | Operations |
| 11 | Safety |
| 12 | Reports & MIS |
| 13 | Document Hub |
| 14 | Enterprise integration |
| 15 | Enterprise QA and security |
| 16 | User acceptance |
| 17 | Production deployment |
| 18 | Documentation and handover |

This sequence is a proposed dependency order. Any change requires architecture review and management approval.

### 19.1 One portal at a time

Only one portal may be in active implementation and acceptance at a time.

Each portal must be fully developed, tested, documented and presented for management acceptance before the next portal begins.

Claude must not interpret a technical recommendation or its own completion statement as management approval.

---

# 20. GOVERNANCE AND CHANGE CONTROL

BALSONS management retains authority over:

- Business requirements.
- Project scope.
- Architecture.
- Portal priorities.
- Approval workflows.
- User roles.
- Database changes.
- Security policy.
- Production deployment.
- Final acceptance.

Every change must have:

1. Change request ID.
2. Business justification.
3. Technical impact.
4. Data impact.
5. Security impact.
6. Cost and schedule impact.
7. Testing plan.
8. Rollback plan.
9. Approval status.

Accepted designs become controlled baselines.

---

# 21. RESOURCE OWNERSHIP

All production resources must be under BALSONS ownership or direct administrative control.

This includes:

- Google accounts.
- Google Sheets databases.
- Apps Script projects.
- Google Drive folders.
- GitHub repositories.
- Hosting accounts, if applicable.
- Domains and DNS, if applicable.
- Monitoring and backup resources.
- Third-party integrations.

Vendor or developer access must be named, limited and revocable.

No essential production dependency may remain exclusively under a developer's personal account.

---

# 22. FINAL DELIVERABLES

Claude must deliver:

| ID | Deliverable |
|---|---|
| D01 | Final approved enterprise architecture |
| D02 | Final functional requirements and traceability |
| D03 | Complete database architecture |
| D04 | Field-level data dictionary |
| D05 | User and access-control matrix |
| D06 | Master Control workbook and application |
| D07 | Nine operational portal implementations |
| D08 | Apps Script application engine |
| D09 | Cross-portal integration services |
| D10 | Google Drive document architecture |
| D11 | Complete source code and Git history |
| D12 | Test plans and execution evidence |
| D13 | User and administrator manuals |
| D14 | Deployment and recovery documentation |
| D15 | Final resource and ownership register |
| D16 | Formal project handover and acceptance report |

All deliverables must be versioned and traceable.

---

# 23. FINAL PROJECT ACCEPTANCE

The BALSONS Enterprise Operating System is complete only when:

1. All ten workbooks are established and approved.
2. All approved portal requirements are implemented.
3. User roles and access controls are verified.
4. All business workflows are tested.
5. Cross-portal integration is operational.
6. Reports are validated.
7. Audit and data integrity controls work.
8. Security testing is completed.
9. Backup and restoration are demonstrated.
10. User acceptance is recorded.
11. Production deployment is approved.
12. Source code and resources are controlled by BALSONS.
13. Technical and user documentation is handed over.
14. No critical defect or undocumented production dependency remains.

The system must be operational, maintainable and demonstrably tested.

A set of spreadsheets, scripts or visual prototypes does not qualify as project completion.

---

# 24. INSTRUCTIONS TO CLAUDE

Claude is appointed as the principal technical execution agent for this project.

Claude must:

1. Read this blueprint and all supporting project documents completely.
2. Identify architecture conflicts and missing decisions.
3. Follow the latest written BALSONS management instructions.
4. Maintain the project registers.
5. Follow the Master Project Execution Roadmap.
6. Work one portal at a time.
7. Preserve all approved baselines.
8. Use isolated development and test environments.
9. Never modify existing production databases without specific approval.
10. Verify all implementation through evidence.
11. Report limitations honestly.
12. Never claim external actions or deployments that have not occurred.
13. Submit each phase for approval.
14. Wait for management approval before progressing through controlled gates.

### First execution assignment

Start with Phase 0 of the Master Project Execution Roadmap.

Produce:

- Complete document audit.
- Architecture reconciliation.
- Final proposed target architecture.
- Workbook responsibility matrix.
- Requirements gap register.
- Risk register.
- Open management decisions.
- Dependency and implementation sequence.

Do not create Google Sheets, databases, Apps Script projects or portal code during this first assignment.

Wait for explicit BALSONS management approval before beginning the next phase.

---

# 25. FINAL MANAGEMENT STATEMENT

This blueprint establishes the intended enterprise architecture and delivery direction for BALSONS.

The project must not become unnecessarily complicated or disconnected from actual business operations.

The final system must be:

- Practical for daily use.
- Secure and controlled.
- Standardised across departments.
- Traceable and auditable.
- Cost-conscious.
- Maintainable by BALSONS.
- Expandable without uncontrolled redesign.

**PLAN → DESIGN → APPROVE → DEVELOP → TEST → VERIFY → ACCEPT → DEPLOY → HAND OVER**

BALSONS management retains final authority throughout the project.

**BALSONS HEAVY LIFT & SHIFT**

*Difficult We Do Easily, Impossible Takes Little Time...!*

**END OF MASTER PROJECT BLUEPRINT**