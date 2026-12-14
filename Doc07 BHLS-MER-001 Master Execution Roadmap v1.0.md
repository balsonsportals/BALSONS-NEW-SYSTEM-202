# BALSONS ENTERPRISE OPERATING SYSTEM
# MASTER PROJECT EXECUTION ROADMAP

**Document ID:** BHLS-MER-001  
**Version:** 1.0  
**Status:** Proposed — Management Approval Required  
**Project Owner:** BALSONS HEAVY LIFT & SHIFT  
**Project Execution Agent:** Claude  
**Project Type:** Greenfield Enterprise System Development  
**Primary Platform:** Google Sheets + Google Apps Script  
**Primary Interface:** Google Sheets with embedded Apps Script sidebars and dialogs  
**Project Architecture:** One Master Control workbook + Nine independent portal workbooks  
**Development Approach:** Controlled, modular, portal-by-portal execution

---

# 1. PROJECT MISSION

Claude is instructed to plan, architect, develop, test, document, deploy and hand over the complete BALSONS Enterprise Operating System.

The objective is to establish a practical, secure, reliable and integrated internal business management system for BALSONS.

The system must:

- Standardise internal business processes.
- Establish centralised enterprise control.
- Maintain separate databases for individual portals.
- Provide controlled access according to user roles.
- Maintain accurate and traceable business records.
- Integrate relevant information across portals.
- Generate reliable management reports.
- Maintain audit trails and accountability.
- Remain maintainable by BALSONS after handover.
- Avoid unnecessary complexity, infrastructure and recurring costs.

**The objective is a working enterprise system, not a collection of attractive prototypes.**

---

# 2. PROJECT GOVERNING DOCUMENTS

Claude must use the following six documents as the primary project reference set.

| No. | Document ID | Document Name |
|---|---|---|
| 01 | BHLS-FRD-001 | Functional Requirements Document |
| 02 | BHLS-PSRS-001 | Platform & System Requirements Specification |
| 03 | BHLS-VDBSS-001 | Visual Design & Brand Standards |
| 04 | BAL-MPB-001 | Enterprise Master Project Blueprint |
| 05 | BHLS-PGCQAS-001 | Project Governance, Change Control & Quality Assurance Standard |
| 06 | BHLS-MDAD-001 | Master Database Architecture & Data Dictionary |

The documents must be read completely before implementation.

### 2.1 Authority and conflict resolution

Use this authority order:

1. Latest explicit written and approved BALSONS management instruction.
2. Approved architecture and decision register.
3. Approved functional requirements.
4. Approved platform and system requirements.
5. Approved visual and brand standards.
6. Master Project Blueprint.
7. Project Governance and Quality Assurance Standard.
8. Approved Database Architecture and Data Dictionary.
9. Approved implementation specifications.

If two documents conflict:

- Identify the exact conflict.
- Explain its technical and operational impact.
- Recommend a resolution.
- Record it in the Architecture Decision Register.
- Obtain management approval where the decision changes scope, architecture, cost, security or business process.

Do not silently select one interpretation.

### 2.2 Special architecture reconciliation

The earlier Master Blueprint includes a six-portal architecture, launcher and central sync hub.

The latest management direction establishes:

- One Master Control workbook.
- Nine independent portal workbooks.
- Google Sheets as the primary working interface.
- Embedded Apps Script sidebars and dialogs.

Claude must reconcile these architectures and produce one approved target architecture.

Do not automatically recreate an old website launcher, Cloudflare frontend or separate sync portal if these are no longer part of the approved architecture.

GitHub may still be used for source control and version management if confirmed in the approved technical architecture.

---

# 3. TARGET ENTERPRISE STRUCTURE

The approved direction is ten separate Google Sheets workbooks.

| No. | Workbook | System Responsibility |
|---|---|---|
| 00 | MASTER CONTROL | Central administration, users, roles, permissions and configuration |
| 01 | GATE ENTRY | People, visitors, contractors, vehicles and material movements |
| 02 | HR | Employee records and HR administration |
| 03 | PAYROLL | Attendance inputs, payroll processing and salary records |
| 04 | STORE | Stock, inventory, tools, issue and return |
| 05 | PURCHASE | Purchase requests, quotations, orders and procurement |
| 06 | OPERATIONS | Equipment, deployment and work execution |
| 07 | SAFETY | Safety records, inspections, training and permits |
| 08 | REPORTS & MIS | Consolidated reporting and management information |
| 09 | DOCUMENT HUB | Document register, revisions and controlled references |

Each portal must have:

- Its own workbook.
- Its own approved sheet structure.
- Its own business rules.
- Its own application modules.
- Its own access restrictions.
- Its own audit requirements.
- Defined integration points with other portals.

Shared services may be centrally maintained, but each portal's business responsibilities must remain distinct.

---

# 4. MASTER EXECUTION PRINCIPLES

Claude must follow these principles throughout the project.

### 4.1 Management control

BALSONS management is the final authority.

Claude may recommend, design and implement approved decisions. Claude cannot independently approve changes to business policy, architecture or project scope.

### 4.2 One portal at a time

Only one portal may be in active implementation and acceptance at a time.

The next portal cannot begin until:

- The current portal has passed testing.
- Documentation is complete.
- Evidence has been provided.
- Management has reviewed the deliverables.
- Management has explicitly approved progression.

### 4.3 No premature development

Do not begin coding before the applicable architecture, requirements, database structure and design have been approved.

### 4.4 Production data protection

Existing production portals and databases must remain immutable.

- No production testing.
- No unapproved schema changes.
- No destructive operations.
- No migration writes.
- No test records in live databases.
- Use isolated development and test copies.

### 4.5 No false completion

Generating code does not mean a module is complete.

A feature is complete only when its implementation, validation, testing, evidence and documentation are available.

### 4.6 Practical engineering

Prefer reliable and maintainable solutions over unnecessary enterprise complexity.

Do not introduce additional infrastructure, paid services, external dependencies or complicated abstractions without demonstrating their necessity and obtaining approval where required.

---

# 5. MASTER PROJECT PHASES

<Phase 0 — Project initiation and document audit>

**Objective:** Establish one authoritative understanding of the project.

Claude must:

1. Read all six governing documents.
2. Identify missing documents and unavailable references.
3. Compare all architecture decisions.
4. Identify contradictory requirements.
5. Identify duplicated functionality.
6. Identify unresolved business decisions.
7. Identify platform limitations and account dependencies.
8. Establish the project assumptions register.

**Mandatory deliverables:**

- Document Audit Report.
- Architecture Conflict Register.
- Requirements Gap Register.
- Assumptions Register.
- Initial Architecture Decision Register.
- Project Risk Register.
- Proposed Final Project Scope.

**Exit gate:** G0 — Management approves the project baseline.

No database or application creation is permitted in this phase.

</Phase 0>

<Phase 1 — Enterprise architecture and technical design>

**Objective:** Finalise how the complete system will work.

Claude must design:

1. Enterprise architecture.
2. Ten-workbook architecture.
3. Portal boundaries.
4. Application and backend architecture.
5. Authentication and authorisation.
6. Shared services.
7. Cross-portal integration.
8. Google Drive document architecture.
9. Git repository and release architecture, if approved.
10. Backup and recovery architecture.
11. Error handling and logging.
12. Offline and connectivity requirements, where applicable.

**Mandatory deliverables:**

- Enterprise Architecture Document.
- System Context Diagram.
- Component Architecture Diagram.
- Workbook Relationship Diagram.
- Integration Architecture.
- Security Architecture.
- Deployment Architecture.
- Technical Risk Register.

**Exit gate:** G1 — Architecture approval.

</Phase 1>

<Phase 2 — Master database design>

**Objective:** Freeze the logical database design before creating spreadsheets.

Claude must:

1. Finalise all ten workbook definitions.
2. Finalise sheet inventories.
3. Define every column and data type.
4. Define mandatory and optional fields.
5. Define primary keys and foreign references.
6. Finalise ID generation rules.
7. Define lookup and configuration tables.
8. Define source-of-truth ownership.
9. Define validation rules.
10. Define audit fields and events.
11. Define data classification.
12. Define backup and retention requirements.

**Mandatory deliverables:**

- Final Master Database Architecture.
- Complete Data Dictionary.
- Workbook and Sheet Register.
- Primary Key Register.
- Relationship Register.
- Source-of-Truth Matrix.
- Data Validation Matrix.
- Database Security Matrix.
- Schema Versioning Plan.
- Open Decisions Register.

**Exit gate:** G2 — Database design approval.

No live spreadsheet creation or database write operations before approval.

</Phase 2>

<Phase 3 — Enterprise governance and security foundation>

**Objective:** Establish common controls used by all portals.

Claude must design and test:

- User identity management.
- Role management.
- Permission enforcement.
- Session management.
- Administrative controls.
- Audit logging.
- Configuration management.
- ID generation.
- Common validation services.
- Error handling.
- Logging and monitoring.
- Backup and recovery procedures.

**Mandatory deliverables:**

- Enterprise User and Role Matrix.
- Approval Authority Matrix.
- Access Control Specification.
- Authentication Specification.
- Shared Apps Script Service Design.
- Audit and Logging Specification.
- Common UI Component Specification.
- Security Test Plan.

**Exit gate:** G3 — Shared foundation approval.

</Phase 3>

<Phase 4 — Portal-by-portal development>

**Objective:** Build, test and accept each portal independently.

The following is the proposed implementation sequence.

| Sequence | Portal | Priority |
|---|---|---|
| Foundation | Master Control | First |
| 01 | Gate Entry | First operational portal |
| 02 | HR | Second |
| 03 | Payroll | Third |
| 04 | Store | Fourth |
| 05 | Purchase | Fifth |
| 06 | Operations | Sixth |
| 07 | Safety | Seventh |
| 08 | Reports & MIS | Eighth |
| 09 | Document Hub | Ninth |

The order is a proposed dependency sequence and must be confirmed during architecture approval.

### Required workflow for every portal

**Step A — Requirements confirmation**

- Review applicable FRD requirements.
- Identify portal-specific business rules.
- Confirm roles and permissions.
- Confirm workflows and approval levels.
- Record unresolved decisions.

**Step B — Detailed design**

- Finalise sheet structure.
- Finalise field dictionary.
- Define application modules.
- Define screens and navigation.
- Define validations.
- Define error conditions.
- Define reports and outputs.

**Step C — Database preparation**

- Create an isolated development workbook.
- Create approved sheets and headers.
- Configure validations.
- Configure permissions.
- Verify IDs and relationships.
- Confirm schema version.

**Step D — Backend development**

- Build modular Apps Script services.
- Implement server-side validation.
- Implement authentication and authorisation.
- Implement transaction controls.
- Implement audit logging.
- Implement error handling.
- Implement approved integrations.

**Step E — User interface development**

- Build the Google Sheets working interface.
- Develop sidebars and dialogs.
- Apply approved BALSONS branding.
- Implement role-specific functionality.
- Ensure usable desktop and tablet layouts.

**Step F — Functional testing**

Test:

- Normal transactions.
- Invalid transactions.
- Missing mandatory information.
- Duplicate submissions.
- Unauthorised access.
- Approval and rejection.
- Editing and correction.
- Historical records.
- Reports.
- Exception handling.

**Step G — Independent verification**

- Review implementation against requirements.
- Verify data integrity.
- Verify permissions.
- Verify audit records.
- Review code quality.
- Run regression tests.
- Resolve critical and high-severity defects.

**Step H — Documentation and handover**

Prepare:

- User Guide.
- Administrator Guide.
- Technical Documentation.
- Database Documentation.
- Test Report.
- Defect Closure Report.
- Release Notes.
- Deployment Instructions.
- Backup and Recovery Instructions.

**Step I — Management acceptance**

Present the completed portal for review.

Do not start the next portal without explicit management approval.

**Exit gate:** G4 — Portal acceptance, repeated separately for each portal.

</Phase 4>

<Phase 5 — Enterprise integration>

**Objective:** Connect the approved portals without compromising ownership or security.

Claude must:

1. Implement approved employee information sharing.
2. Connect Gate Entry to approved workforce eligibility sources.
3. Connect Payroll to approved HR records.
4. Connect Store and Purchase workflows.
5. Connect Operations and Safety records where authorised.
6. Connect all approved portals to Reports & MIS.
7. Connect Document Hub references to relevant records.
8. Implement sync monitoring and reconciliation.
9. Test duplicate prevention and partial failure recovery.

**Mandatory deliverables:**

- Integration Register.
- Interface Specifications.
- Data Exchange Matrix.
- Integration Test Report.
- Reconciliation Report.
- Failure Recovery Test Report.

**Exit gate:** G5 — Enterprise integration approval.

</Phase 5>

<Phase 6 — Enterprise-wide quality assurance>

**Objective:** Verify that the complete system works as one controlled enterprise platform.

Testing must include:

- Functional testing.
- Integration testing.
- Security testing.
- Role-based access testing.
- Data integrity testing.
- Performance testing.
- Concurrency testing.
- Recovery testing.
- Regression testing.
- Cross-portal workflow testing.
- Backup restoration testing.
- User acceptance testing.

**Mandatory deliverables:**

- Master Test Plan.
- Test Execution Register.
- Test Evidence Repository.
- Defect Register.
- Security Assessment.
- Integration Test Report.
- Regression Test Report.
- Enterprise QA Summary.

**Exit gate:** G6 — Enterprise QA approval.

</Phase 6>

<Phase 7 — User acceptance and operational readiness>

**Objective:** Confirm that BALSONS personnel can use and operate the system.

Claude must prepare:

- Role-specific user guides.
- Administrator training material.
- Portal operating procedures.
- Business process instructions.
- Exception-handling instructions.
- Support and escalation procedures.
- Operational readiness checklist.

BALSONS management and nominated users must perform UAT using approved test data.

**Exit gate:** G7 — Management UAT approval.

</Phase 7>

<Phase 8 — Controlled production deployment>

**Objective:** Deploy the accepted system safely.

Before deployment:

1. Verify approved production accounts.
2. Verify ownership of all project resources.
3. Verify permissions.
4. Verify production database structures.
5. Verify backup and recovery.
6. Verify deployment configuration.
7. Verify access controls.
8. Verify audit logging.
9. Verify release versions.
10. Obtain written deployment approval.

Deploy only the accepted version.

Production changes must be documented and reversible wherever technically possible.

**Exit gate:** G8 — Production release approval.

</Phase 8>

<Phase 9 — Final handover and project closure>

**Objective:** Transfer complete control and operational knowledge to BALSONS.

Claude must deliver:

- Complete source code.
- Final workbook architecture.
- Approved database documentation.
- All portal user guides.
- Technical manuals.
- Configuration documentation.
- Deployment instructions.
- Backup and recovery documentation.
- Test evidence.
- Release history.
- Known limitations.
- Open issues register.
- Resource ownership register.
- Final project acceptance report.

The project is complete only when BALSONS has the necessary ownership, access, documentation and ability to maintain the system.

**Exit gate:** G9 — Final project acceptance and closure.

</Phase 9>

---

# 6. PORTAL ACCEPTANCE STANDARD

Every portal must pass the following minimum acceptance criteria.

| Area | Acceptance Requirement |
|---|---|
| Requirements | All approved requirements implemented or formally deferred |
| Database | Approved schema and data validation |
| Security | Server-side role and permission enforcement |
| Workflows | All approved workflows function correctly |
| User Interface | Approved BALSONS design standards followed |
| Data Integrity | No unexplained duplicates or invalid relationships |
| Audit | Material changes traceable |
| Reliability | Errors handled without silent data loss |
| Testing | Test cases executed and evidenced |
| Documentation | User and technical documents completed |
| Handover | Source and resource ownership verified |
| Management | Explicit written acceptance |

Critical and high-severity defects must be resolved before acceptance unless management explicitly approves a documented exception.

---

# 7. PROJECT APPROVAL GATES

| Gate | Approval Subject | Required Approval |
|---|---|---|
| G0 | Project baseline and scope | BALSONS Management |
| G1 | Enterprise architecture | BALSONS Management |
| G2 | Database architecture | BALSONS Management |
| G3 | Governance and shared foundation | BALSONS Management |
| G4 | Each individual portal | BALSONS Management |
| G5 | Enterprise integration | BALSONS Management |
| G6 | Enterprise quality assurance | BALSONS Management |
| G7 | User acceptance | BALSONS Management |
| G8 | Production deployment | BALSONS Management |
| G9 | Final project closure | BALSONS Management |

Approval must be explicit and recorded.

Silence, partial review, generated reports, successful code execution or Claude's own assessment do not constitute management approval.

---

# 8. REQUIRED PROJECT REGISTERS

Claude must maintain the following project registers throughout execution.

| Register | Purpose |
|---|---|
| Document Register | Governing documents and revisions |
| Requirements Traceability Matrix | Requirements against implementation and tests |
| Architecture Decision Register | Approved architecture decisions |
| Assumptions Register | Unverified assumptions |
| Open Decisions Register | Management decisions pending |
| Risk Register | Technical and operational risks |
| Change Request Register | Approved and rejected changes |
| Database Schema Register | Workbook and sheet versions |
| User and Role Register | Approved access definitions |
| Integration Register | Cross-portal interfaces |
| Test Execution Register | Test cases and outcomes |
| Defect Register | Defects and resolution status |
| Release Register | Approved software releases |
| Deployment Register | Deployment history |
| Evidence Register | Verification and acceptance evidence |
| Handover Register | Final deliverables and ownership |

Every register must have an owner, status and update history.

---

# 9. CLAUDE WORKING PROTOCOL

Claude must work in a controlled execution cycle.

For every major task:

1. Review the approved requirement.
2. Identify dependencies.
3. State the intended deliverable.
4. Identify assumptions.
5. Develop the solution.
6. Test the solution.
7. Independently verify the result.
8. Document the evidence.
9. Update the relevant registers.
10. Submit the deliverable for review.

### 9.1 No uncontrolled bulk development

Claude must not generate all ten portals in one uncontrolled development exercise.

The work must be divided into approved phases and manageable modules.

### 9.2 No unnecessary redesign

Once a design or portal is accepted, it becomes the controlled baseline.

Changes must preserve approved functionality and require the appropriate change control.

### 9.3 No unsupported claims

Claude must distinguish clearly between:

- Proposed.
- Designed.
- Developed.
- Locally tested.
- Integration tested.
- Independently verified.
- User accepted.
- Production deployed.

Never describe a proposed or untested feature as operational.

### 9.4 Technical limitations

Claude must identify limitations of Google Sheets, Apps Script, personal Google accounts, execution quotas, concurrent users, Drive permissions and external services.

Where a requirement cannot be implemented reliably within the approved platform, Claude must present alternatives and obtain approval before changing the architecture.

---

# 10. COST AND RESOURCE GOVERNANCE

The project should use a low-cost architecture wherever practical.

Claude must:

- Prefer existing approved Google services.
- Avoid unnecessary paid subscriptions.
- Identify any service requiring payment.
- Identify quotas and usage limits.
- Identify external dependencies.
- Avoid vendor-locked infrastructure.
- Ensure BALSONS owns its source code and project resources.
- Provide a clear estimate of recurring operating costs where applicable.

No paid service or subscription may be activated without management approval.

---

# 11. PROJECT COMPLETION DEFINITION

The BALSONS Enterprise Operating System will be considered complete only when:

1. All approved portals have been implemented.
2. All approved databases have been established.
3. User roles and access controls are verified.
4. Cross-portal integration is operational.
5. Enterprise reports are validated.
6. Security testing is completed.
7. UAT is approved.
8. Production deployment is accepted.
9. Documentation is complete.
10. Source code and resources are under BALSONS control.
11. Backup and recovery procedures are demonstrated.
12. All critical project deliverables have been handed over.

A collection of scripts, spreadsheets or prototype screens does not meet this definition.

---

# 12. FIRST INSTRUCTION TO CLAUDE

**Claude must start with PHASE 0 only.**

Read all six governing documents completely.

Then produce the following deliverables:

1. Complete Document Audit Report.
2. Architecture Conflict and Reconciliation Report.
3. Final Proposed Enterprise Architecture.
4. Ten-Workbook Responsibility Matrix.
5. Requirements Gap Register.
6. Project Assumptions Register.
7. Initial Risk Register.
8. Open Management Decisions Register.
9. Proposed Portal Dependency and Implementation Sequence.
10. Phase 0 Completion and Approval Report.

For each unresolved decision, explain:

- What needs to be decided.
- Why it matters.
- Available options.
- Claude's recommendation.
- Impact of each option.
- Whether management approval is required.

**Do not create Google Sheets.**

**Do not write or execute database creation scripts.**

**Do not begin portal development.**

**Do not modify any existing production system.**

Submit Phase 0 for BALSONS management review.

Wait for explicit approval before beginning Phase 1.

---

# 13. FINAL MANAGEMENT DIRECTIVE

Claude is responsible for disciplined technical execution. BALSONS management retains control over business requirements, architecture approval, scope, priorities, acceptance and production authorisation.

The project must progress in a controlled manner:

**PLAN → DESIGN → APPROVE → DEVELOP → TEST → VERIFY → DOCUMENT → ACCEPT → RELEASE**

No phase may be bypassed merely to accelerate development.

The final system must be secure, practical, maintainable, cost-conscious and suitable for BALSONS's actual business operations.

**BALSONS HEAVY LIFT & SHIFT**

*Difficult We Do Easily, Impossible Takes Little Time...!*