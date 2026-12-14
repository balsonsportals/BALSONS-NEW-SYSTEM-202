We will prepare them **one at a time, directly in this chat**. No merging and no waiting for downloadable files.

Let's start with **Document 01 — FRD**.

DOCUMENT 01

# **BALSONS**

**FUNCTIONAL REQUIREMENTS DOCUMENT (FRD)**

DOCUMENT ID: BHLS-FRD-001

Version 1.0 | 13 December 2026

*What the BALSONS system must do.*

**Scope**

- Business objectives and functional scope
- Master Control and nine portals
- User roles and permissions
- Business workflows and approvals
- Data entry and validation
- Reports, audit trails and acceptance criteria

# **BHLS-FRD-001**

## **1. Purpose of this document**

This Functional Requirements Document defines what the BALSONS digital operating system must accomplish from a business and operational perspective.

It establishes the functional baseline for the complete BALSONS Google Sheets-based system.

The document is intended for:

- BALSONS management and directors.
- System administrators.
- Portal developers and implementation teams.
- Department heads and process owners.
- Quality assurance and testing teams.

**Core principle:** Every portal must perform its defined business function accurately, securely and consistently. No portal should introduce unnecessary complexity or duplicate another portal's responsibilities.

## **2. Business objectives**

The BALSONS system must:

1. Digitise internal business operations through a structured Google Sheets environment.
2. Provide nine independent operational portals.
3. Maintain centralised system governance through one Master Control workbook.
4. Establish controlled access based on individual identity, department and responsibility.
5. Reduce manual registers, duplicate data entry and reporting errors.
6. Maintain reliable transaction history and accountability.
7. Provide management with accurate operational information.
8. Support desktop, tablet and Android mobile usage.
9. Keep the platform economical and maintainable without requiring a paid Google Workspace subscription.

## **3. Overall system structure**

**00_MASTER_CONTROL**

Central governance • Configuration • Access management • Audit

**01_GATE_ENTRY**

**02_HR**

**03_PAYROLL**

**04_STORE**

**05_PURCHASE**

**06_OPERATIONS**

**07_SAFETY**

**08_REPORTS_MIS**

**09_DOCUMENT_HUB**

Nine separate operational spreadsheets, each with its own data and functional responsibilities.

The architecture has ten workbooks in total:

- One Master Control spreadsheet.
- Nine separate portal spreadsheets.

The Master Control workbook governs the system. It does not replace the individual portal workbooks or combine their operational databases.

## **4. Master Control — Functional requirements**

The Master Control workbook must provide the central administrative functions.

### **4.1 Required worksheets**

| Worksheet            | Responsibility                         |
| -------------------- | -------------------------------------- |
| ACCESS_GROUPS        | Register of 11 internal BALSONS groups |
| GROUP_MEMBERS        | Employee-to-group membership           |
| PORTAL_ACCESS_MATRIX | Group-to-portal permissions            |
| ACCESS_AUDIT_LOG     | Access and membership history          |
| ACCESS_CONFIG        | Global security configuration          |

### **4.2 Access management**

The system must:

- Maintain a SUPER-ADMIN role.
- Support MANAGEMENT access.
- Support department-specific groups.
- Assign employees to authorised groups.
- Define portal-level access.
- Record membership and permission changes.
- Deny access by default.
- Prevent unauthorised access to confidential information.

**Important:** Internal logical groups are not Google Groups. Membership does not automatically grant Google Drive permissions.

Automatic Drive permission changes must remain OFF until separately tested and approved.

## **5. Nine portal functional requirements**

### **5.1 Portal 01 — Gate Entry**

01_GATE_ENTRY

**Purpose:** Manage factory and site entry/exit operations.

Functional requirements:

- Employee entry and exit recording.
- Visitor registration.
- Contractor registration and validation.
- Vehicle and driver registration.
- Material inward and outward records.
- Tool and equipment movement records.
- Entry and exit timestamps.
- Purpose of visit and host details.
- Applicable PO, DC, RGP and NRGP references.
- Searchable daily gate register.
- Person and vehicle movement history.
- Muster and presence reporting.
- Authorised clearance validation.

The system must reject incomplete mandatory records and must not invent missing employee, vehicle or compliance information.

### **5.2 Portal 02 — HR**

02_HR

**Purpose:** Maintain employee information and employment records.

Functional requirements:

- Employee master register.
- Employee identification.
- Department and designation.
- Joining and separation details.
- Employment status.
- Qualification and skill records.
- Document references.
- Employee transfers and status changes.
- Authorised employee information sharing with other portals.

HR must remain the authoritative owner of employee master information.

### **5.3 Portal 03 — Payroll**

03_PAYROLL

**Purpose:** Manage employee payroll and compensation records.

Functional requirements:

- Payroll period management.
- Salary and wage calculations.
- Earnings and deductions.
- Attendance inputs where authorised.
- Payroll approval and closing.
- Payment status tracking.
- Payroll reports.
- Historical payroll records.

**Security requirement:** Payroll information must be restricted to specifically authorised personnel. General management or departmental access must not automatically expose individual salary records.

### **5.4 Portal 04 — Store**

04_STORE

**Purpose:** Control inventory, tools and material transactions.

Functional requirements:

- Item master.
- Item categories.
- Stock receipt.
- Stock issue.
- Tool allocation.
- Tool return.
- Employee-wise tool tracking.
- Stock reconciliation.
- Transaction history.
- Low-stock reporting.
- Item and tool search.

Store records must maintain a traceable movement history.

### **5.5 Portal 05 — Purchase**

05_PURCHASE

**Purpose:** Control purchasing activities and procurement approvals.

Functional requirements:

- Purchase requisitions.
- Material and service requirements.
- Supplier information.
- Quotation records.
- Quotation comparisons.
- Approval workflow.
- Purchase order generation.
- PO tracking.
- Delivery status.
- Purchase history.

**Authority distinction:** Purchase Manager and Store Manager are separate responsibilities. Their permissions must not be automatically combined.

### **5.6 Portal 06 — Operations**

06_OPERATIONS

**Purpose:** Monitor and manage project and site execution.

Functional requirements:

- Project and site registers.
- Work-area management.
- Daily activity records.
- Manpower deployment.
- Equipment deployment.
- Shift-wise progress.
- Work completion tracking.
- Resource utilisation.
- Daily operational reporting.
- Project performance summaries.

Operational records must identify the relevant project, work area, reporting period and responsible personnel.

### **5.7 Portal 07 — Safety**

07_SAFETY

**Purpose:** Manage workplace safety and compliance activities.

Functional requirements:

- Permit-to-work management.
- Toolbox talk records.
- Safety inspections.
- Hazard identification.
- Incident reporting.
- Corrective action tracking.
- Safety observations.
- Approval records.
- Compliance reporting.
- Closure and verification records.

Safety approvals must follow the approved authority matrix. Evidence must be recorded accurately; the application must never generate fictional compliance certificates.

### **5.8 Portal 08 — Reports & MIS**

08_REPORTS_MIS

**Purpose:** Provide consolidated operational and management reporting.

Functional requirements:

- Daily reports.
- Weekly reports.
- Monthly reports.
- Project-wise summaries.
- Department-wise summaries.
- Manpower reports.
- Store and purchase summaries.
- Safety performance reports.
- Management dashboards.
- Cross-portal data summaries.

Each report must identify its reporting period and last successful refresh time.

### **5.9 Portal 09 — Document Hub**

09_DOCUMENT_HUB

**Purpose:** Provide a controlled register of company documents.

Functional requirements:

- Document registration.
- Document identification.
- Document category.
- Document owner.
- Revision number.
- Document status.
- Google Drive file reference.
- Document access classification.
- Superseded-document identification.
- Document search.

The Document Hub manages document references and metadata; Google Drive remains the actual file-storage location.

## **6. Common functional standards**

All nine portals must follow these standards.

| Requirement     | Mandatory behaviour                                                      |
| --------------- | ------------------------------------------------------------------------ |
| Unique ID       | Every transaction receives a unique identifier.                          |
| Required fields | Mandatory information must be validated.                                 |
| User identity   | Record the responsible user wherever identity is available and verified. |
| Timestamp       | Record creation and modification timestamps.                             |
| Validation      | Reject invalid references and incorrect data.                            |
| Audit           | Preserve important transaction and approval history.                     |
| Search          | Provide authorised record searching.                                     |
| Access          | Enforce server-side permission checks.                                   |
| Reporting       | Provide accurate reports based on authorised data.                       |
| Error handling  | Display understandable errors without silently losing data.              |

## **7. User roles and responsibilities**

| Role            | Functional responsibility                          |
| --------------- | -------------------------------------------------- |
| SUPER-ADMIN     | System administration and configuration            |
| MANAGEMENT      | Approved management visibility and decision-making |
| Department Head | Department-level oversight                         |
| Portal Manager  | Portal-specific management                         |
| Supervisor      | Operational review and approval within authority   |
| Operator        | Routine data entry and permitted transactions      |
| Viewer          | Read-only access to authorised information         |

These are functional role definitions. The final mapping of employees to roles and exact action-level permissions must be approved in the access matrix.

## **8. Workflow and approval requirements**

Every approval-based portal must support:

1. Request creation.
2. Initial validation.
3. Submission.
4. Review by the authorised person.
5. Approval, rejection or return for correction.
6. Final status update.
7. Audit record generation.

Each approval must record:

- Request or transaction ID.
- Initiating user.
- Approving user.
- Decision.
- Decision timestamp.
- Rejection or return reason, where applicable.

A user must not be able to bypass an approval merely by accessing a spreadsheet or calling a server-side function directly.

## **9. Reporting and audit requirements**

The system must provide:

- Transaction-wise history.
- User-wise activity history.
- Approval and rejection history.
- Date-wise reports.
- Department-wise reports.
- Portal-level summaries.
- Failed operation logs.
- Access change logs.

Reports must not present delayed or incomplete information as live information.

## **10. Functional acceptance criteria**

A portal is ready for acceptance only when:

- Its approved functional scope is implemented.
- All required forms and workflows work correctly.
- Required-field validations pass.
- Unique IDs are generated correctly.
- Role-based access tests pass.
- Unauthorised actions are denied.
- Reports reconcile with source records.
- Audit history is generated correctly.
- Desktop and mobile testing is completed.
- The responsible BALSONS process owner approves the portal.

## **11. Implementation governance**

The following rules apply throughout implementation:

1. Build and test one portal at a time.
2. Do not move to the next portal until the current portal is explicitly approved.
3. Do not silently change an approved functional baseline.
4. Record every approved requirement change.
5. Do not enable automatic Drive permissions before the required security tests and approval.
6. Do not assume that historical portal features are approved requirements for the clean-slate system.
7. Keep all nine operational workbooks separate.

## **12. Document approval**

| Approval authority  | Responsibility                                         |
| ------------------- | ------------------------------------------------------ |
| BALSONS Management  | Overall business approval                              |
| System Owner        | Functional baseline approval                           |
| Department Heads    | Department-specific requirements                       |
| Implementation Team | Technical implementation against approved requirements |

## **BHLS-FRD-001**

**End of Document 01 — Functional Requirements Document**

Version 1.0 • Reference baseline • 13 December 2026

Difficult We Do Easily, Impossible Takes Little Time...!

**Document 01 is presented.** I have kept unresolved implementation details as approval items rather than inventing decisions.

Next, we can proceed to **Document 02 — BHLS-PSRS-001: Platform & System Requirements**.