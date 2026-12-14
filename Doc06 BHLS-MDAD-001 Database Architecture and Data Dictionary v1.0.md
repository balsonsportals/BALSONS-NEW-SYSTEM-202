# BALSONS MASTER DATABASE ARCHITECTURE & DATA DICTIONARY

**Document ID:** BHLS-MDAD-001  
**Version:** 1.0  
**Status:** Proposed — Pending Management Approval  
**Organisation:** BALSONS HEAVY LIFT & SHIFT  
**Project:** BALSONS Enterprise Operating System  
**Primary Operating Location:** JTRWF, Khordha, Odisha  
**Database Platform:** Google Sheets  
**Application Engine:** Google Apps Script  

---

## 1. PURPOSE

This document establishes the master database architecture, workbook boundaries, proposed sheet structures, field definitions, data relationships, validation standards, record identification, audit requirements and data governance rules for the BALSONS Enterprise Operating System.

Its purpose is to ensure that:

- Every portal follows a consistent database standard.
- Each record has a unique and traceable identity.
- Data is maintained by its designated owner.
- Duplicate and conflicting records are prevented.
- Cross-portal information is shared through controlled interfaces.
- Every important transaction is auditable.
- Future modifications do not compromise existing records.

**This document defines the proposed logical database design. It does not authorise the creation or modification of live databases.**

---

## 2. DATABASE ARCHITECTURE

### 2.1 Approved architectural direction

The latest management direction is Option A:

- One Master Control spreadsheet.
- Nine separate portal spreadsheets.
- Google Sheets as the primary working interface.
- Google Apps Script for application logic, validation, permissions and workflows.

### 2.2 Workbook structure

| Workbook ID | Workbook Name | Primary Responsibility |
|---|---|---|
| 00 | MASTER CONTROL | Central configuration, user access, permissions and enterprise control |
| 01 | GATE ENTRY | People, visitors, contractors, vehicles and material movements |
| 02 | HR | Employee master, employment records and HR administration |
| 03 | PAYROLL | Attendance inputs, salary calculations and payroll records |
| 04 | STORE | Inventory, tools, stock, issue and return |
| 05 | PURCHASE | Purchase requests, quotations, orders and procurement records |
| 06 | OPERATIONS | Equipment, deployment, work execution and operational records |
| 07 | SAFETY | Safety inspections, incidents, training and permit records |
| 08 | REPORTS & MIS | Consolidated reporting and management information |
| 09 | DOCUMENT HUB | Controlled documents, files, revisions and document registers |

Each workbook must have a clearly defined owner, authorised users, data boundaries and approved integration points.

### 2.3 Database ownership principle

A portal must own the records it creates and maintains.

Other portals may consume approved information, but they must not directly modify another portal's master records.

For example:

- HR owns employee master records.
- Gate Entry consumes approved worker eligibility information.
- Store owns stock and tool transaction records.
- Purchase owns procurement records.
- Reports & MIS consumes approved reporting data.
- Document Hub owns document registration and revision metadata.

The exact ownership of overlapping records must be confirmed in the architecture decision register.

---

## 3. COMMON DATABASE DESIGN STANDARDS

All workbooks must follow these standards.

### 3.1 Standard sheet structure

Every transactional sheet should use:

1. One header row.
2. One record per row.
3. One field per column.
4. No merged cells in data tables.
5. No blank rows inside active data ranges.
6. No manually inserted subtotals inside transactional tables.
7. No formulas that overwrite user-entered records.
8. Consistent date, time and numeric formats.

Formatting must never be treated as a substitute for database validation.

### 3.2 Common system fields

The following fields are proposed for applicable master and transactional records.

| Field | Data Type | Purpose |
|---|---|---|
| RECORD_ID | Text | Unique record identifier |
| RECORD_STATUS | Text | Current record state |
| CREATED_AT | DateTime | Record creation timestamp |
| CREATED_BY | Text | Creating user ID |
| UPDATED_AT | DateTime | Last modification timestamp |
| UPDATED_BY | Text | Last modifying user ID |
| SOURCE_PORTAL | Text | Originating portal |
| SCHEMA_VERSION | Text | Applicable schema version |

These fields should be included only where relevant. Their presence must not create unnecessary duplication or conflicting sources of truth.

### 3.3 Data types

Use consistent logical data types:

| Type | Standard |
|---|---|
| TEXT | Text or identifier |
| NUMBER | Numeric value |
| INTEGER | Whole number |
| DECIMAL | Decimal value |
| DATE | Calendar date |
| TIME | Time value |
| DATETIME | Date and time |
| BOOLEAN | TRUE / FALSE |
| ENUM | Controlled list of permitted values |
| URL | Validated web address |
| JSON | Structured application payload, where justified |

Store identifiers as text, even when they contain only digits.

Dates and timestamps must be stored consistently and displayed in the approved local timezone. The system must not rely on ambiguous date strings.

---

## 4. RECORD IDENTIFICATION STANDARD

### 4.1 General principles

Every business record must have a unique, permanent ID.

IDs must:

- Be generated by trusted application logic.
- Be unique within their defined scope.
- Never depend on row numbers.
- Never change after creation.
- Remain traceable after archival.
- Avoid personally identifying information.
- Avoid manual generation wherever possible.

### 4.2 Proposed ID structure

Use a short, readable identifier with a two-digit year component.

**Proposed pattern:**

`PREFIX-YY-SEQUENCE`

Illustrative example only:

`BHLS-26-00001`

The prefix and sequence rules must be finalised separately for each record category.

The user has previously directed that the JTRWF-specific prefix be replaced with `BHLS`. Claude must apply the approved BHLS direction and must not reintroduce a JTRWF prefix without written approval.

### 4.3 ID register

Maintain a controlled ID configuration register in MASTER CONTROL.

Proposed fields:

| Field | Purpose |
|---|---|
| ID_CATEGORY | Record category |
| ID_PREFIX | Approved prefix |
| YEAR_FORMAT | YY |
| SEQUENCE_LENGTH | Approved sequence length |
| RESET_RULE | Annual or continuous |
| NEXT_SEQUENCE | Next available number |
| ACTIVE | Whether the format is active |
| APPROVED_BY | Approving authority |
| APPROVED_AT | Approval timestamp |

**Important:** The exact prefixes, category codes, sequence length and reset rules are approval-required decisions. Do not invent or activate them.

### 4.4 Sequence generation

Apps Script must generate IDs through a controlled service using locking and duplicate checks.

The system must not generate IDs using:

- Spreadsheet row numbers.
- Current row count.
- Unprotected formula counters.
- Client-side JavaScript alone.

If ID generation fails, the transaction must not be saved with an empty or placeholder ID.

---

## 5. MASTER CONTROL WORKBOOK — 00

**Purpose:** Central enterprise configuration and control.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| SYSTEM_CONFIG | Enterprise-wide application settings |
| USERS | User identity and account status |
| ROLES | Approved role definitions |
| PERMISSIONS | Role-to-permission mapping |
| PORTAL_REGISTER | Portal inventory and status |
| ID_CONFIG | Record ID configuration |
| LOOKUP_MASTER | Shared approved lookup values |
| INTEGRATION_REGISTER | Cross-portal integration definitions |
| APPROVAL_MATRIX | Approved workflow authority |
| SCHEMA_REGISTER | Workbook and schema versions |
| AUDIT_LOG | Centralised audit references or approved events |
| CHANGE_REGISTER | Approved system and configuration changes |

### Key design requirements

- Access must be denied by default.
- Every user must have an identifiable account.
- Permissions must be checked server-side.
- User access must be revocable.
- Role assignments must be auditable.
- A user must not gain administrative access merely by editing a spreadsheet cell.
- Sensitive configuration must not be exposed to ordinary portal users.

**Account authentication design and Google account limitations must follow the PSRS. A spreadsheet containing usernames and passwords must not be treated as a secure authentication system.**

---

## 6. GATE ENTRY WORKBOOK — 01

**Purpose:** Record and control entry and exit activities at the factory.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| PERSON_ENTRY | Worker and other person entry/exit transactions |
| VISITOR_REGISTER | Visitor registration and movement |
| CONTRACTOR_MASTER | Contractor company records |
| CONTRACTOR_WORKERS | Contractor personnel records |
| VEHICLE_REGISTER | Vehicle and driver records |
| MATERIAL_INWARD | Inward material records |
| MATERIAL_OUTWARD | Outward material records |
| TOOL_EQUIPMENT_MOVEMENT | Tool and equipment movement records |
| CLEARANCE_REGISTER | Required entry clearances |
| GATE_EXCEPTION_LOG | Exceptions and escalations |
| GATE_DAILY_SUMMARY | Daily gate activity summaries |

### Important field definitions

**PERSON_ENTRY**

| Field | Type | Required |
|---|---|---|
| ENTRY_ID | TEXT | Yes |
| PERSON_TYPE | ENUM | Yes |
| PERSON_ID | TEXT | As applicable |
| PERSON_NAME | TEXT | Yes |
| COMPANY_ID | TEXT | As applicable |
| PURPOSE | TEXT | Yes |
| ENTRY_TIME | DATETIME | Yes |
| EXIT_TIME | DATETIME | At exit |
| ENTRY_STATUS | ENUM | Yes |
| GATE_OPERATOR_ID | TEXT | Yes |

**VISITOR_REGISTER**

| Field | Type | Required |
|---|---|---|
| VISITOR_ID | TEXT | Yes |
| VISITOR_NAME | TEXT | Yes |
| COMPANY_NAME | TEXT | Yes |
| HOST_PERSON | TEXT | Yes |
| PHONE | TEXT | As approved |
| ID_TYPE | ENUM | Yes |
| ID_LAST4 | TEXT | Yes |
| PURPOSE | TEXT | Yes |
| ENTRY_TIME | DATETIME | Yes |
| EXIT_TIME | DATETIME | At exit |

The approved visitor policy does not require a visitor photograph by default.

**VEHICLE_REGISTER**

| Field | Type | Required |
|---|---|---|
| VEHICLE_ENTRY_ID | TEXT | Yes |
| VEHICLE_NUMBER | TEXT | Yes |
| VEHICLE_TYPE | ENUM | Yes |
| DRIVER_NAME | TEXT | Yes |
| DRIVER_ID | TEXT | As applicable |
| COMPANY_ID | TEXT | As applicable |
| PURPOSE | TEXT | Yes |
| ENTRY_TIME | DATETIME | Yes |
| EXIT_TIME | DATETIME | At exit |

**CLEARANCE_REGISTER**

| Field | Type | Required |
|---|---|---|
| CLEARANCE_ID | TEXT | Yes |
| ENTRY_ID | TEXT | Yes |
| CLEARANCE_TYPE | ENUM | Yes |
| REQUIRED | BOOLEAN | Yes |
| CLEARANCE_STATUS | ENUM | Yes |
| VERIFIED_BY | TEXT | When verified |
| VERIFIED_AT | DATETIME | When verified |
| EVIDENCE_REFERENCE | TEXT | As required |

A clearance must not be considered approved merely because a checkbox is selected. Evidence and authorised verification must be enforced according to the approved clearance policy.

### Gate Entry controls

- No unregistered person may be silently admitted as a valid registered worker.
- Missing mandatory information must be rejected or explicitly handled through an approved exception process.
- Entry and exit must be separately recorded.
- Open entry records must be detectable.
- Contractor eligibility must use the approved HR/Safety source.
- Material and tool movement must have appropriate references.
- Overdue returnable gate passes must be identifiable.
- Historical gate transactions must not be overwritten to conceal errors.

---

## 7. HR WORKBOOK — 02

**Purpose:** Employee and workforce administration.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| EMPLOYEE_MASTER | Primary employee records |
| EMPLOYMENT_HISTORY | Employment changes |
| DEPARTMENT_MASTER | Department definitions |
| DESIGNATION_MASTER | Designation definitions |
| CONTRACTOR_MASTER | Contractor company information, if HR-owned |
| EMPLOYEE_DOCUMENTS | Employee document references |
| TRAINING_RECORDS | Training history |
| QUALIFICATION_RECORDS | Qualification and competency records |
| HR_REQUESTS | HR requests and approvals |
| HR_CHANGE_LOG | Changes to HR master data |

### EMPLOYEE_MASTER

| Field | Type | Required |
|---|---|---|
| EMPLOYEE_ID | TEXT | Yes |
| EMPLOYEE_NAME | TEXT | Yes |
| EMPLOYMENT_TYPE | ENUM | Yes |
| DEPARTMENT_ID | TEXT | Yes |
| DESIGNATION_ID | TEXT | Yes |
| DATE_OF_JOINING | DATE | Yes |
| EMPLOYMENT_STATUS | ENUM | Yes |
| MOBILE_NUMBER | TEXT | As approved |
| EMAIL | TEXT | As applicable |
| REPORTING_MANAGER_ID | TEXT | As applicable |

Personal and employment information must be classified as restricted data.

### HR controls

- Employee ID must be unique.
- Employment status must be controlled.
- Former employees must not be deleted from historical records.
- Changes to employee master data must be logged.
- Sensitive employee documents must be stored in controlled Drive locations.
- Gate Entry and Safety must consume only the employee information they are authorised to use.

---

## 8. PAYROLL WORKBOOK — 03

**Purpose:** Payroll preparation, calculation and historical payroll records.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| PAYROLL_CONFIG | Approved payroll settings |
| PAY_PERIODS | Payroll period definitions |
| ATTENDANCE_INPUT | Approved attendance inputs |
| SALARY_MASTER | Authorised salary structure |
| PAYROLL_REGISTER | Payroll calculation records |
| PAYROLL_ADJUSTMENTS | Approved adjustments |
| PAYROLL_APPROVALS | Payroll approval history |
| PAYSLIP_REGISTER | Payslip generation references |
| PAYROLL_AUDIT | Payroll change history |

### PAYROLL_REGISTER

| Field | Type | Required |
|---|---|---|
| PAYROLL_ID | TEXT | Yes |
| EMPLOYEE_ID | TEXT | Yes |
| PAY_PERIOD_ID | TEXT | Yes |
| WORKING_DAYS | NUMBER | As applicable |
| PRESENT_DAYS | NUMBER | As applicable |
| EARNINGS | DECIMAL | Calculated |
| DEDUCTIONS | DECIMAL | Calculated |
| NET_PAY | DECIMAL | Calculated |
| APPROVAL_STATUS | ENUM | Yes |
| APPROVED_BY | TEXT | At approval |
| APPROVED_AT | DATETIME | At approval |

Payroll must use approved employee and salary data.

Salary figures and bank information must not be exposed through general reporting or ordinary portal access.

Payroll calculations, statutory deductions and rounding rules must be separately approved and legally reviewed before implementation.

---

## 9. STORE WORKBOOK — 04

**Purpose:** Inventory, stock, tools and equipment issue/return management.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| ITEM_MASTER | Approved item catalogue |
| CATEGORY_MASTER | Item category definitions |
| LOCATION_MASTER | Storage locations |
| OPENING_STOCK | Approved opening balances |
| STOCK_RECEIPTS | Stock inward transactions |
| STOCK_ISSUES | Stock issue transactions |
| STOCK_RETURNS | Returned stock transactions |
| STOCK_ADJUSTMENTS | Approved stock adjustments |
| TOOL_REGISTER | Individual tool records |
| TOOL_ALLOCATION | Tool allocation records |
| TOOL_ISSUE_RETURN | Tool issue and return transactions |
| STOCK_RECONCILIATION | Physical and book reconciliation |
| STORE_AUDIT | Store transaction audit references |

### ITEM_MASTER

| Field | Type | Required |
|---|---|---|
| ITEM_ID | TEXT | Yes |
| ITEM_CODE | TEXT | Yes |
| ITEM_NAME | TEXT | Yes |
| CATEGORY_ID | TEXT | Yes |
| UNIT_OF_MEASURE | ENUM | Yes |
| DESCRIPTION | TEXT | As applicable |
| ACTIVE_STATUS | BOOLEAN | Yes |

### STOCK_ISSUES

| Field | Type | Required |
|---|---|---|
| ISSUE_ID | TEXT | Yes |
| ITEM_ID | TEXT | Yes |
| QUANTITY | DECIMAL | Yes |
| UNIT_OF_MEASURE | TEXT | Yes |
| ISSUE_TO | TEXT | Yes |
| ISSUE_DATE | DATETIME | Yes |
| ISSUED_BY | TEXT | Yes |
| APPROVAL_REFERENCE | TEXT | As required |

### TOOL_REGISTER

| Field | Type | Required |
|---|---|---|
| TOOL_ID | TEXT | Yes |
| TOOL_NAME | TEXT | Yes |
| CATEGORY_ID | TEXT | Yes |
| SERIAL_NUMBER | TEXT | As applicable |
| TOOL_STATUS | ENUM | Yes |
| CURRENT_LOCATION | TEXT | Yes |
| PURCHASE_REFERENCE | TEXT | As applicable |

### Store controls

- Stock balances must be derived from validated transactions.
- Direct editing of calculated stock balances must be prohibited.
- Every adjustment must have an authorised reference.
- Tool allocation and tool movement must be traceable.
- Returned tools must be inspected where the approved process requires it.
- Negative stock must be blocked unless an explicit approved business rule allows it.
- Existing approved tool category codes must be preserved unless management authorises a change.

---

## 10. PURCHASE WORKBOOK — 05

**Purpose:** Purchase requests and procurement control.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| VENDOR_MASTER | Vendor information |
| PURCHASE_REQUESTS | Purchase requisitions |
| PR_ITEMS | Requisition line items |
| QUOTATION_REGISTER | Vendor quotation records |
| QUOTATION_ITEMS | Quotation line items |
| COMPARATIVE_STATEMENT | Quotation comparison |
| PURCHASE_ORDERS | Approved purchase orders |
| PO_ITEMS | Purchase order line items |
| DELIVERY_TRACKER | Delivery tracking |
| PURCHASE_APPROVALS | Approval history |
| PURCHASE_AUDIT | Procurement audit records |

### PURCHASE_REQUESTS

| Field | Type | Required |
|---|---|---|
| PR_ID | TEXT | Yes |
| REQUEST_DATE | DATE | Yes |
| REQUESTED_BY | TEXT | Yes |
| DEPARTMENT_ID | TEXT | Yes |
| PURPOSE | TEXT | Yes |
| PRIORITY | ENUM | Yes |
| PR_STATUS | ENUM | Yes |
| APPROVAL_REFERENCE | TEXT | As applicable |

### PO_ITEMS

| Field | Type | Required |
|---|---|---|
| PO_ITEM_ID | TEXT | Yes |
| PO_ID | TEXT | Yes |
| ITEM_ID | TEXT | As applicable |
| DESCRIPTION | TEXT | Yes |
| QUANTITY | DECIMAL | Yes |
| UNIT_RATE | DECIMAL | Yes |
| TAX_RATE | DECIMAL | As applicable |
| LINE_TOTAL | DECIMAL | Calculated |

### Purchase controls

- Purchase Manager and Store Manager must remain separate roles.
- A purchase request must not automatically become an approved purchase order.
- Approval authority must follow the approved matrix.
- Quotations and comparative statements must be traceable.
- PO revisions must preserve previous versions.
- Goods receipt confirmation must be linked to the appropriate purchase reference.

---

## 11. OPERATIONS WORKBOOK — 06

**Purpose:** Operational planning, equipment deployment and work execution records.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| EQUIPMENT_MASTER | Equipment register |
| EQUIPMENT_STATUS | Equipment availability and status |
| EQUIPMENT_DEPLOYMENT | Deployment records |
| WORK_ORDER_REGISTER | Operational work orders |
| WORK_ORDER_TASKS | Work order activities |
| DAILY_PROGRESS | Daily work progress |
| MANPOWER_DEPLOYMENT | Manpower allocation |
| EQUIPMENT_LOG | Equipment operating records |
| DOWNTIME_REGISTER | Downtime and reasons |
| OPERATIONS_APPROVALS | Operational approvals |
| OPERATIONS_AUDIT | Operational change history |

### WORK_ORDER_REGISTER

| Field | Type | Required |
|---|---|---|
| WORK_ORDER_ID | TEXT | Yes |
| WORK_DESCRIPTION | TEXT | Yes |
| AREA_ID | TEXT | Yes |
| PLANNED_START | DATE | As applicable |
| PLANNED_END | DATE | As applicable |
| RESPONSIBLE_PERSON_ID | TEXT | Yes |
| WORK_STATUS | ENUM | Yes |
| COMPLETION_DATE | DATE | When completed |

### EQUIPMENT_MASTER

| Field | Type | Required |
|---|---|---|
| EQUIPMENT_ID | TEXT | Yes |
| EQUIPMENT_NAME | TEXT | Yes |
| EQUIPMENT_CATEGORY | ENUM | Yes |
| EQUIPMENT_NUMBER | TEXT | As applicable |
| CAPACITY | DECIMAL | As applicable |
| CAPACITY_UNIT | TEXT | As applicable |
| EQUIPMENT_STATUS | ENUM | Yes |

Operational areas, equipment categories, capacity units and work status values must follow approved BALSONS operational definitions.

---

## 12. SAFETY WORKBOOK — 07

**Purpose:** Internal safety records and compliance monitoring.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| SAFETY_CONFIG | Safety system settings |
| AREA_MASTER | Approved work areas |
| SAFETY_INSPECTIONS | Inspection records |
| HAZARD_REGISTER | Hazard records |
| INCIDENT_REGISTER | Incident records |
| NEAR_MISS_REGISTER | Near-miss records |
| TOOLBOX_TALKS | Toolbox talk records |
| TRAINING_REGISTER | Safety training records |
| PPE_REGISTER | PPE issue and inspection records |
| PERMIT_REGISTER | Permit records |
| CORRECTIVE_ACTIONS | Corrective action tracking |
| SAFETY_AUDIT | Safety change history |

### INCIDENT_REGISTER

| Field | Type | Required |
|---|---|---|
| INCIDENT_ID | TEXT | Yes |
| INCIDENT_DATE | DATETIME | Yes |
| AREA_ID | TEXT | Yes |
| INCIDENT_TYPE | ENUM | Yes |
| DESCRIPTION | TEXT | Yes |
| REPORTED_BY | TEXT | Yes |
| IMMEDIATE_ACTION | TEXT | As applicable |
| INVESTIGATION_STATUS | ENUM | Yes |
| CLOSURE_DATE | DATE | When closed |

### SAFETY controls

- Incident records must be retained.
- Corrections must not erase original incident information.
- Corrective actions must have owners and due dates.
- Permit approvals must follow the approved authority matrix.
- Safety qualifications shared with Gate Entry must come from the approved source.
- No qualification, training or clearance status may be fabricated or defaulted to approved.

---

## 13. REPORTS & MIS WORKBOOK — 08

**Purpose:** Enterprise reporting and management information.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| REPORT_CONFIG | Report settings |
| SOURCE_REGISTER | Approved source definitions |
| SYNC_REGISTER | Integration and sync status |
| DAILY_GATE_MIS | Gate summary |
| HR_MIS | HR summary |
| PAYROLL_MIS | Restricted payroll summary |
| STORE_MIS | Inventory and tool summary |
| PURCHASE_MIS | Procurement summary |
| OPERATIONS_MIS | Operations summary |
| SAFETY_MIS | Safety summary |
| MANAGEMENT_DASHBOARD | Consolidated management view |
| REPORT_RUN_LOG | Report generation history |
| DATA_QUALITY_LOG | Data quality exceptions |

### Reporting controls

- Reports must use approved source data.
- Reports must not become alternative master databases.
- Every report must identify its reporting period and generation timestamp.
- Failed or incomplete synchronisation must be visible.
- Restricted data must remain restricted.
- Historical reports must be reproducible where required.

Where feasible, report generation should use controlled snapshots or timestamped extracts.

---

## 14. DOCUMENT HUB WORKBOOK — 09

**Purpose:** Document registration, classification, revision control and retrieval.

### Proposed sheet inventory

| Sheet | Purpose |
|---|---|
| DOCUMENT_REGISTER | Master document index |
| DOCUMENT_CATEGORIES | Document classifications |
| DOCUMENT_REVISIONS | Revision history |
| DOCUMENT_ACCESS | Approved access mapping |
| DOCUMENT_DISTRIBUTION | Distribution history |
| DOCUMENT_EXPIRY | Expiry and renewal tracking |
| DOCUMENT_APPROVALS | Document approval history |
| DOCUMENT_AUDIT | Document change history |

### DOCUMENT_REGISTER

| Field | Type | Required |
|---|---|---|
| DOCUMENT_ID | TEXT | Yes |
| DOCUMENT_TITLE | TEXT | Yes |
| DOCUMENT_CATEGORY | ENUM | Yes |
| OWNER_DEPARTMENT | TEXT | Yes |
| DOCUMENT_OWNER | TEXT | Yes |
| CURRENT_REVISION | TEXT | Yes |
| DOCUMENT_STATUS | ENUM | Yes |
| DRIVE_FILE_ID | TEXT | When stored in Drive |
| ISSUE_DATE | DATE | As applicable |
| REVIEW_DATE | DATE | As applicable |

### Document controls

- Google Drive stores the actual documents.
- The spreadsheet stores document metadata and approved references.
- A document revision must not overwrite its historical revision.
- Superseded documents must be identifiable.
- Access must be controlled according to document classification.
- A deleted or unavailable Drive file must be reported as a broken reference.

---

## 15. DATA RELATIONSHIPS

The following are proposed logical relationships. Exact cardinality and ownership must be confirmed during detailed design.

| Parent Record | Related Record | Relationship |
|---|---|---|
| EMPLOYEE_MASTER | PAYROLL_REGISTER | One employee to multiple payroll periods |
| EMPLOYEE_MASTER | PERSON_ENTRY | One employee to multiple gate transactions |
| EMPLOYEE_MASTER | TRAINING_RECORDS | One employee to multiple training records |
| CONTRACTOR_MASTER | CONTRACTOR_WORKERS | One contractor to multiple workers |
| CONTRACTOR_WORKERS | PERSON_ENTRY | One worker to multiple entry transactions |
| PERSON_ENTRY | CLEARANCE_REGISTER | One entry to multiple clearance checks |
| ITEM_MASTER | STOCK_RECEIPTS | One item to multiple receipts |
| ITEM_MASTER | STOCK_ISSUES | One item to multiple issues |
| ITEM_MASTER | PO_ITEMS | One item to multiple purchase order lines |
| PURCHASE_ORDERS | PO_ITEMS | One purchase order to multiple lines |
| WORK_ORDER_REGISTER | WORK_ORDER_TASKS | One work order to multiple tasks |
| WORK_ORDER_REGISTER | DAILY_PROGRESS | One work order to multiple progress entries |
| INCIDENT_REGISTER | CORRECTIVE_ACTIONS | One incident to multiple corrective actions |
| DOCUMENT_REGISTER | DOCUMENT_REVISIONS | One document to multiple revisions |

Use stable record IDs as foreign references.

Do not use row positions, names or descriptions as relationship keys.

---

## 16. SOURCE-OF-TRUTH MATRIX

| Information | Authoritative Workbook | Permitted Consumers |
|---|---|---|
| User identity | MASTER CONTROL | All authorised portals |
| Roles and permissions | MASTER CONTROL | All portals |
| Employee master | HR | Gate, Payroll, Operations, Safety |
| Contractor eligibility | To be confirmed | Gate and Safety |
| Visitor transactions | GATE ENTRY | Reports & MIS |
| Vehicle gate transactions | GATE ENTRY | Reports & MIS |
| Salary structure | PAYROLL | Restricted Payroll functions |
| Stock and tool balances | STORE | Purchase, Reports & MIS |
| Purchase orders | PURCHASE | Store, Reports & MIS |
| Equipment master | OPERATIONS | Safety, Reports & MIS |
| Safety qualification | SAFETY or HR, as approved | Gate and Operations |
| Incident records | SAFETY | Reports & MIS |
| Management reports | REPORTS & MIS | Authorised management users |
| Document metadata | DOCUMENT HUB | Authorised portals |

Any conflict between sources must be recorded as a data-quality exception and resolved by the authorised owner. The consuming portal must not silently overwrite the source.

---

## 17. AUDIT LOG ARCHITECTURE

Important data changes must be auditable.

### Proposed AUDIT_LOG fields

| Field | Type | Purpose |
|---|---|---|
| AUDIT_ID | TEXT | Unique audit event |
| EVENT_TIME | DATETIME | Event timestamp |
| USER_ID | TEXT | Actor |
| PORTAL_ID | TEXT | Originating portal |
| ENTITY_NAME | TEXT | Affected data entity |
| RECORD_ID | TEXT | Affected record |
| ACTION | ENUM | CREATE / UPDATE / DELETE / APPROVE / REJECT / EXPORT |
| FIELD_NAME | TEXT | Changed field, where applicable |
| OLD_VALUE | TEXT | Previous value, where appropriate |
| NEW_VALUE | TEXT | New value, where appropriate |
| REASON | TEXT | Reason for material change |
| CORRELATION_ID | TEXT | Related transaction or workflow |
| RESULT | ENUM | SUCCESS / FAILURE |

Audit records must be protected against ordinary user editing.

Sensitive values, passwords, authentication tokens and unnecessary personal information must never be copied into audit logs.

For critical records, prefer append-only correction events over destructive deletion.

---

## 18. VALIDATION AND DATA QUALITY

All application writes must pass server-side validation.

### Mandatory validation categories

1. Required-field validation.
2. Data-type validation.
3. Allowed-value validation.
4. Unique-ID validation.
5. Referential-integrity validation.
6. Date and time validation.
7. Numeric range validation.
8. Approval-authority validation.
9. Duplicate transaction detection.
10. Record-status validation.

### Data quality rules

- No blank mandatory IDs.
- No duplicate primary keys.
- No invalid foreign references.
- No fabricated default business values.
- No unapproved status transitions.
- No silent replacement of existing records.
- No invalid dates or impossible time sequences.
- No unauthorised modification of closed transactions.

An invalid transaction must return a meaningful error and must not partially commit.

---

## 19. TRANSACTION SAFETY AND CONCURRENCY

Google Sheets is not a transactional relational database. The application must therefore implement controlled write patterns.

Required engineering controls:

- Use `LockService` for shared sequence generation and critical writes.
- Validate all input before writing.
- Use batch operations where appropriate.
- Use idempotency keys for retried transactions.
- Detect duplicate submissions.
- Maintain transaction correlation IDs.
- Verify successful writes.
- Log failures.
- Provide reconciliation for incomplete or interrupted workflows.
- Avoid multi-workbook updates that assume atomic transactions.

For a workflow involving two workbooks, use an explicit status-based integration process. A partial failure must remain visible and recoverable.

---

## 20. SECURITY AND ACCESS CLASSIFICATION

Use the following proposed data classifications:

| Classification | Examples | Access |
|---|---|---|
| PUBLIC INTERNAL | General portal configuration | Approved internal users |
| INTERNAL | Operational and routine business records | Relevant portal users |
| CONFIDENTIAL | Commercial and procurement records | Authorised roles |
| RESTRICTED | Employee, salary and sensitive personnel information | Specifically authorised users |

Security requirements:

- Enforce access in server-side code.
- Do not rely on hidden sheets or hidden columns as security controls.
- Restrict Google Drive sharing independently of application roles.
- Do not expose sensitive data through logs, URLs or client-side payloads.
- Use least-privilege access.
- Log administrative changes.
- Revoke access promptly when a user is inactive or no longer authorised.

A portal's application-level permissions do not automatically restrict access to the underlying Google spreadsheet. Actual file-sharing permissions must also be configured.

---

## 21. BACKUP, ARCHIVAL AND RETENTION

The system must define:

- Backup frequency.
- Backup owner.
- Backup destination.
- Retention duration.
- Restoration procedure.
- Recovery verification.
- Archive procedure.
- Legal and statutory retention requirements.

Do not invent retention periods. They require management and, where relevant, legal approval.

Archival must preserve record IDs and historical references.

Deleting a live record must not be used as a routine method of correcting errors.

---

## 22. SCHEMA VERSIONING AND DATABASE CHANGE CONTROL

Each workbook must have a recorded schema version.

### Proposed schema register fields

| Field | Purpose |
|---|---|
| WORKBOOK_ID | Workbook identity |
| SCHEMA_VERSION | Current approved version |
| CHANGE_ID | Related change request |
| CHANGE_DESCRIPTION | Description |
| EFFECTIVE_DATE | Effective date |
| APPROVED_BY | Approver |
| DEPLOYED_BY | Implementer |
| VALIDATION_STATUS | Validation result |

Every schema change must have:

1. Documented requirement.
2. Impact assessment.
3. Approved change request.
4. Backup or recoverable copy.
5. Test environment validation.
6. Migration or compatibility plan.
7. Independent verification.
8. Release approval.

Never test schema changes against an immutable production database.

---

## 23. INTEGRATION AND SYNCHRONISATION

Cross-portal communication must use controlled interfaces.

Every integration should define:

- Source portal.
- Destination portal.
- Data fields exchanged.
- Purpose.
- Trigger.
- Authorised service.
- Validation rules.
- Error handling.
- Retry policy.
- Duplicate prevention.
- Reconciliation process.

A synchronised copy must not become an uncontrolled second source of truth.

The integration register should record the status and last successful synchronisation of each interface.

---

## 24. OPEN DECISIONS REGISTER

The following decisions must be resolved before the database design is frozen.

| Decision ID | Subject | Status |
|---|---|---|
| DB-001 | Exact record ID prefixes and category codes | Approval Required |
| DB-002 | ID sequence length and annual reset policy | Approval Required |
| DB-003 | Contractor master ownership: HR or Gate Entry | Approval Required |
| DB-004 | Contractor eligibility source and verification rules | Approval Required |
| DB-005 | Safety qualification ownership and sharing fields | Approval Required |
| DB-006 | Exact portal roles and field-level permissions | Approval Required |
| DB-007 | Payroll calculation and statutory rules | Approval Required |
| DB-008 | Data retention and archival periods | Approval Required |
| DB-009 | Cross-portal integration and synchronisation frequency | Approval Required |
| DB-010 | Exact sheet inventories and final column definitions | Approval Required |
| DB-011 | Google Drive folder and sharing architecture | Approval Required |
| DB-012 | Error recovery and backup recovery objectives | Approval Required |

Claude must not silently decide these matters.

Where a reasonable technical proposal is possible, present the recommendation, impact and alternatives for management approval.

---

## 25. IMPLEMENTATION SEQUENCE

Database implementation must follow this sequence:

**Stage 1 — Architecture confirmation**
- Reconcile all four reference documents.
- Confirm workbook boundaries.
- Confirm data ownership.
- Resolve architecture conflicts.

**Stage 2 — Logical database design**
- Finalise sheet inventory.
- Finalise fields and data types.
- Define primary and foreign keys.
- Define validation and status values.

**Stage 3 — Security and governance**
- Approve access classifications.
- Define role and data permissions.
- Approve audit and retention requirements.

**Stage 4 — Physical database specification**
- Define exact spreadsheet and sheet names.
- Define headers and column order.
- Define formatting and validation rules.
- Define indexes or lookup strategies where needed.

**Stage 5 — Test database**
- Create sandbox copies only after approval.
- Validate schemas and write patterns.
- Test duplicate prevention and recovery.
- Verify permissions and audit events.

**Stage 6 — Controlled release**
- Obtain management approval.
- Deploy only the approved database version.
- Verify the deployment.
- Record evidence and release details.

---

## 26. DATABASE ACCEPTANCE CRITERIA

The database architecture is acceptable only when:

- All ten workbook boundaries are documented.
- Every sheet has an approved purpose.
- Every field has a documented definition.
- Primary keys are unique and permanent.
- Relationships are documented.
- Source-of-truth ownership is clear.
- Validation rules are implemented and tested.
- Access controls are verified.
- Audit records are working.
- Duplicate and partial transaction handling is tested.
- Backup and recovery are demonstrated.
- Cross-portal integration is verified.
- No unauthorised production database changes have occurred.
- All approval-required decisions are resolved or explicitly excluded from the release.

---

## 27. MANAGEMENT GOVERNANCE INSTRUCTION

This document is a proposed database architecture baseline.

It does not authorise Claude, any developer, or any automated agent to:

- Create or modify live production spreadsheets.
- Change existing database schemas.
- Migrate production records.
- Delete or overwrite business data.
- Change existing portal workflows.
- Activate unapproved ID formats.
- Grant additional user permissions.
- Treat proposed sheet structures as approved requirements.

All initial development must use an isolated test environment.

Existing production databases remain immutable unless BALSONS management provides explicit written authorisation for a specific change.

---

## 28. FINAL DIRECTIVE TO CLAUDE

Before writing database creation scripts or creating any Google Sheets:

1. Read BHLS-FRD-001, BHLS-PSRS-001, BHLS-VDBSS-001 and BAL-MPB-001.
2. Read BHLS-PGCQAS-001 and this document.
3. Identify every conflict, omission and duplicate requirement.
4. Produce a complete workbook and sheet inventory.
5. Produce the final field-level data dictionary.
6. Produce the primary-key and relationship register.
7. Produce the source-of-truth matrix.
8. Produce the access-control and data-classification matrix.
9. Produce the open-decision register.
10. Submit the database architecture for management approval.

**Do not create databases or execute write operations before approval.**

The objective is not merely to create ten spreadsheets. The objective is to establish a controlled, traceable and maintainable enterprise data architecture for BALSONS.

**Difficult We Do Easily, Impossible Takes Little Time...!**

**BALSONS HEAVY LIFT & SHIFT**