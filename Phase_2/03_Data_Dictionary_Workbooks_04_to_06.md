# BALSONS ENTERPRISE OPERATING SYSTEM
# PHASE 2 — COMPLETE DATA DICTIONARY: WORKBOOKS 04 TO 06 (35 SHEETS)

**Phase:** Phase 2 — Master Database Design  
**Target Gate:** G2 — Database Blueprint Approval  
**Status:** APPROVED (Gate `G2` Approved on 2026-12-14 — Logical Schema Only)  
**Scope:** Complete Field-Level Definitions for `04_STORE` (13), `05_PURCHASE` (11), and `06_OPERATIONS` (11)  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## COMMON SYSTEM COLUMN BLOCK (`SYS_COLS`)
Appended to every master/operational sheet (excluding append-only audit logs): `RECORD_STATUS`, `CREATED_AT`, `CREATED_BY`, `UPDATED_AT`, `UPDATED_BY`, `SOURCE_PORTAL`, `SCHEMA_VERSION` (`Doc06` §3.2).

---

## WORKBOOK 04 — `04_STORE` (13 SHEETS)

### 04.1 `ITEM_MASTER` (Classification: `INTERNAL` — Exact `Doc06` §9 + Controls)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ITEM_ID` | `TEXT` | Yes | PK | `BHLS-ITM-NNNNN` |
| `ITEM_CODE` | `TEXT` | Yes | UNIQUE | Preserves approved existing Store code (`Doc04` L367) |
| `ITEM_NAME` | `TEXT` | Yes | — | Standardised item description |
| `CATEGORY_ID` | `TEXT` | Yes | FK -> `CATEGORY_MASTER.CATEGORY_ID` | Must exist & be active |
| `UNIT_OF_MEASURE` | `ENUM` | Yes | — | Validated against `00.LOOKUP_MASTER` (`NOS`/`KG`/`MTR`/`LTR`/`SET`/`PAIR`) |
| `DESCRIPTION` | `TEXT` | As applicable | — | Technical specs / part no |
| `ACTIVE_STATUS` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
| `REORDER_LEVEL` | `DECIMAL` | As applicable | — | `>= 0`; triggers low-stock alert (`Doc01` §5.4) |
| `DEFAULT_LOCATION_ID` | `TEXT` | As applicable | FK -> `LOCATION_MASTER.LOCATION_ID` | Primary bin/rack |
*+ `SYS_COLS`*

### 04.2 `CATEGORY_MASTER` (Classification: `PUBLIC INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CATEGORY_ID` | `TEXT` | Yes | PK | `BHLS-CAT-NNNN` |
| `CATEGORY_CODE` | `TEXT` | Yes | UNIQUE | Preserves existing approved tool/item codes (`Doc06` L493) |
| `CATEGORY_NAME` | `TEXT` | Yes | — | Unique category title |
| `ASSET_CLASS` | `ENUM` | Yes | — | `CONSUMABLE` / `SPARE_PART` / `PPE` / `TOOL` / `HARDWARE` |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 04.3 `LOCATION_MASTER` (Classification: `PUBLIC INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `LOCATION_ID` | `TEXT` | Yes | PK | `BHLS-LOC-NNNN` |
| `LOCATION_CODE` | `TEXT` | Yes | UNIQUE | Rack / yard / container bin code |
| `LOCATION_NAME` | `TEXT` | Yes | — | Descriptive store bay name |
| `SITE_AREA` | `TEXT` | Yes | — | E.g. `JTRWF Main Store` |
| `ACTIVE` | `BOOLEAN` | Yes | — | `TRUE` / `FALSE` |
*+ `SYS_COLS`*

### 04.4 `OPENING_STOCK` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `OPENING_ID` | `TEXT` | Yes | PK | `BHLS-OPS-YY-NNNNN` |
| `FISCAL_YEAR` | `TEXT` | Yes | — | E.g. `2026-27` |
| `ITEM_ID` | `TEXT` | Yes | FK -> `ITEM_MASTER.ITEM_ID` | Unique per `FISCAL_YEAR + ITEM_ID + LOCATION_ID` |
| `LOCATION_ID` | `TEXT` | Yes | FK -> `LOCATION_MASTER.LOCATION_ID` | Valid store location |
| `OPENING_QTY` | `DECIMAL` | Yes | — | `>= 0` |
| `UNIT_OF_MEASURE` | `TEXT` | Yes | — | Must match `ITEM_MASTER.UNIT_OF_MEASURE` |
| `VERIFIED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store Manager verification |
*+ `SYS_COLS`*

### 04.5 `STOCK_RECEIPTS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `RECEIPT_ID` | `TEXT` | Yes | PK | `BHLS-STR-YY-NNNNN` |
| `ITEM_ID` | `TEXT` | Yes | FK -> `ITEM_MASTER.ITEM_ID` | Valid active item |
| `LOCATION_ID` | `TEXT` | Yes | FK -> `LOCATION_MASTER.LOCATION_ID` | Receiving bin |
| `QUANTITY` | `DECIMAL` | Yes | — | `> 0` |
| `UNIT_OF_MEASURE` | `TEXT` | Yes | — | Must match `ITEM_MASTER` |
| `PO_ID` | `TEXT` | As applicable | FK -> `05.PURCHASE_ORDERS.PO_ID` | Approved PO link (`INT-008`) |
| `GATE_INWARD_ID` | `TEXT` | As applicable | FK -> `01.MATERIAL_INWARD.INWARD_ID` | Gate receipt reference |
| `CHALLAN_NO` | `TEXT` | Yes | — | Delivery challan / bill no |
| `RECEIPT_DATE` | `DATETIME` | Yes | — | Receipt timestamp |
| `RECEIVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store officer |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 04.6 `STOCK_ISSUES` (Classification: `INTERNAL` — Exact `Doc06` §9 + Controls)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ISSUE_ID` | `TEXT` | Yes | PK | `BHLS-STI-YY-NNNNN` |
| `ITEM_ID` | `TEXT` | Yes | FK -> `ITEM_MASTER.ITEM_ID` | Valid active item |
| `QUANTITY` | `DECIMAL` | Yes | — | `> 0`; blocked if derived balance `< QUANTITY` |
| `UNIT_OF_MEASURE` | `TEXT` | Yes | — | Must match `ITEM_MASTER` |
| `ISSUE_TO` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Verified active employee (`INT-004`) |
| `ISSUE_DATE` | `DATETIME` | Yes | — | Issue timestamp |
| `ISSUED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store issuer |
| `APPROVAL_REFERENCE` | `TEXT` | As required | — | Supervisor / WO approval ref |
| `LOCATION_ID` | `TEXT` | Yes | FK -> `LOCATION_MASTER.LOCATION_ID` | Source bin |
| `WORK_ORDER_ID` | `TEXT` | As applicable | FK -> `06.WORK_ORDER_REGISTER.WORK_ORDER_ID` | Linked operational job |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 04.7 `STOCK_RETURNS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `RETURN_ID` | `TEXT` | Yes | PK | `BHLS-SRT-YY-NNNNN` |
| `ORIGINAL_ISSUE_ID` | `TEXT` | As applicable | FK -> `STOCK_ISSUES.ISSUE_ID` | Linked prior issue |
| `ITEM_ID` | `TEXT` | Yes | FK -> `ITEM_MASTER.ITEM_ID` | Valid item |
| `LOCATION_ID` | `TEXT` | Yes | FK -> `LOCATION_MASTER.LOCATION_ID` | Restock bin |
| `QUANTITY` | `DECIMAL` | Yes | — | `> 0` (`<= issued balance` if linked) |
| `CONDITION_STATUS` | `ENUM` | Yes | — | `USABLE` / `DAMAGED` / `SCRAP` |
| `RETURNED_BY` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Returning employee |
| `RECEIVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store receiver |
| `RETURN_DATE` | `DATETIME` | Yes | — | Return timestamp |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 04.8 `STOCK_ADJUSTMENTS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ADJUSTMENT_ID` | `TEXT` | Yes | PK | `BHLS-SAD-YY-NNNNN` |
| `ITEM_ID` | `TEXT` | Yes | FK -> `ITEM_MASTER.ITEM_ID` | Valid item |
| `LOCATION_ID` | `TEXT` | Yes | FK -> `LOCATION_MASTER.LOCATION_ID` | Target bin |
| `ADJUSTMENT_TYPE` | `ENUM` | Yes | — | `INCREASE` / `DECREASE` / `DAMAGE_WRITE_OFF` |
| `QUANTITY_DELTA` | `DECIMAL` | Yes | — | Non-zero signed delta; cannot drive balance `< 0` |
| `REASON` | `TEXT` | Yes | — | Mandatory variance explanation |
| `RECON_REF_ID` | `TEXT` | As applicable | FK -> `STOCK_RECONCILIATION.RECON_ID` | Physical audit link |
| `APPROVED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Cannot equal `CREATED_BY` |
| `APPROVED_AT` | `DATETIME` | Yes | — | Approval timestamp |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 04.9 `TOOL_REGISTER` (Classification: `INTERNAL` — Exact `Doc06` §9 + Calibration)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `TOOL_ID` | `TEXT` | Yes | PK | `BHLS-TOL-NNNNN` |
| `TOOL_NAME` | `TEXT` | Yes | — | Tool name & capacity |
| `CATEGORY_ID` | `TEXT` | Yes | FK -> `CATEGORY_MASTER.CATEGORY_ID` | Existing approved tool category (`Doc06` L493) |
| `SERIAL_NUMBER` | `TEXT` | As applicable | UNIQUE (when present) | Manufacturer serial / engraved tag |
| `TOOL_STATUS` | `ENUM` | Yes | — | `AVAILABLE` / `ALLOCATED` / `ISSUED` / `INSPECTION_PENDING` / `UNDER_REPAIR` / `RETIRED` |
| `CURRENT_LOCATION` | `TEXT` | Yes | — | Location ID or employee custody ref |
| `PURCHASE_REFERENCE` | `TEXT` | As applicable | FK -> `05.PURCHASE_ORDERS.PO_ID` | Source PO |
| `CALIBRATION_DUE_DATE` | `DATE` | As applicable | — | Required for lifting/measuring tools |
*+ `SYS_COLS`*

### 04.10 `TOOL_ALLOCATION` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `ALLOCATION_ID` | `TEXT` | Yes | PK | `BHLS-TAL-YY-NNNNN` |
| `TOOL_ID` | `TEXT` | Yes | FK -> `TOOL_REGISTER.TOOL_ID` | Must be `AVAILABLE` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Responsible custodian |
| `WORK_ORDER_ID` | `TEXT` | As applicable | FK -> `06.WORK_ORDER_REGISTER.WORK_ORDER_ID` | Assigned work order |
| `ALLOCATED_FROM` | `DATE` | Yes | — | Start date |
| `EXPECTED_RETURN_DATE` | `DATE` | As applicable | — | Must be `>= ALLOCATED_FROM` |
| `ALLOCATION_STATUS` | `ENUM` | Yes | — | `ACTIVE` / `CLOSED` / `CANCELLED` |
| `ALLOCATED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store keeper |
*+ `SYS_COLS`*

### 04.11 `TOOL_ISSUE_RETURN` (Classification: `INTERNAL` — Includes Mandatory Return Inspection per `Doc06` L491)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `TOOL_TXN_ID` | `TEXT` | Yes | PK | `BHLS-TTX-YY-NNNNN` |
| `TOOL_ID` | `TEXT` | Yes | FK -> `TOOL_REGISTER.TOOL_ID` | Valid tool |
| `TXN_TYPE` | `ENUM` | Yes | — | `ISSUE` / `RETURN` |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Issuing/returning worker |
| `TXN_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `HANDLED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store staff |
| `RETURN_CONDITION` | `ENUM` | On `RETURN` | — | `GOOD` / `MINOR_WEAR` / `DAMAGED` / `MISSING_PARTS` |
| `INSPECTION_STATUS` | `ENUM` | On `RETURN` | — | `PASSED` / `FAILED_REPAIR` / `PENDING` (`Doc06` L491) |
| `INSPECTED_BY` | `TEXT` | On `RETURN` | FK -> `00.USERS.USER_ID` | Store / Safety inspector |
| `GATE_MOVEMENT_ID` | `TEXT` | As applicable | FK -> `01.TOOL_EQUIPMENT_MOVEMENT.MOVEMENT_ID` | If moved across factory gate |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 04.12 `STOCK_RECONCILIATION` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `RECON_ID` | `TEXT` | Yes | PK | `BHLS-SRC-YY-NNNNN` |
| `RECON_DATE` | `DATE` | Yes | — | Physical count date |
| `ITEM_ID` | `TEXT` | Yes | FK -> `ITEM_MASTER.ITEM_ID` | Item counted |
| `LOCATION_ID` | `TEXT` | Yes | FK -> `LOCATION_MASTER.LOCATION_ID` | Counted bin |
| `SYSTEM_BOOK_QTY` | `DECIMAL` | Calculated | — | Derived from Opening + Receipts + Returns - Issues +/- Adjustments |
| `PHYSICAL_COUNT_QTY` | `DECIMAL` | Yes | — | `>= 0` |
| `VARIANCE_QTY` | `DECIMAL` | Calculated | — | `PHYSICAL_COUNT_QTY - SYSTEM_BOOK_QTY` |
| `RECON_STATUS` | `ENUM` | Yes | — | `MATCHED` / `VARIANCE_OPEN` / `ADJUSTED` / `APPROVED` |
| `VERIFIED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Store verifier |
*+ `SYS_COLS`*

### 04.13 `STORE_AUDIT` (Classification: `CONFIDENTIAL` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `STORE_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-SAU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Actor |
| `ENTITY_NAME` | `TEXT` | Yes | — | Store table |
| `RECORD_ID` | `TEXT` | Yes | — | Record PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `ISSUE` / `RETURN` / `ADJUST` / `RECONCILE` |
| `DELTA_SUMMARY` | `TEXT` | Yes | — | Quantity/status change summary |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |

---

## WORKBOOK 05 — `05_PURCHASE` (11 SHEETS — `CONFIDENTIAL` DOMAIN)

### 05.1 `VENDOR_MASTER` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `VENDOR_ID` | `TEXT` | Yes | PK | `BHLS-VND-NNNN` |
| `VENDOR_NAME` | `TEXT` | Yes | — | Legal business name |
| `GSTIN` | `TEXT` | As applicable | UNIQUE (when present) | 15-char Indian GST format |
| `CONTACT_PERSON` | `TEXT` | Yes | — | Primary sales contact |
| `CONTACT_PHONE` | `TEXT` | Yes | — | Valid phone |
| `CONTACT_EMAIL` | `TEXT` | As applicable | — | Valid email |
| `ADDRESS` | `TEXT` | Yes | — | Registered address |
| `VENDOR_CATEGORY` | `TEXT` | Yes | — | Supplied goods/service categories |
| `VENDOR_STATUS` | `ENUM` | Yes | — | `ACTIVE` / `ON_HOLD` / `BLACKLISTED` / `INACTIVE` |
*+ `SYS_COLS`*

### 05.2 `PURCHASE_REQUESTS` (Classification: `CONFIDENTIAL` — Exact `Doc06` §10 + Controls)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PR_ID` | `TEXT` | Yes | PK | `BHLS-PR-YY-NNNNN` |
| `REQUEST_DATE` | `DATE` | Yes | — | Requisition date |
| `REQUESTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Initiator |
| `DEPARTMENT_ID` | `TEXT` | Yes | FK -> `02.DEPARTMENT_MASTER.DEPARTMENT_ID` | Requesting dept |
| `PURPOSE` | `TEXT` | Yes | — | Business need |
| `PRIORITY` | `ENUM` | Yes | — | `LOW` / `NORMAL` / `HIGH` / `URGENT` |
| `PR_STATUS` | `ENUM` | Yes | — | `DRAFT` / `SUBMITTED` / `APPROVED` / `REJECTED` / `RETURNED` / `PO_CREATED` / `CLOSED` |
| `APPROVAL_REFERENCE` | `TEXT` | As applicable | FK -> `PURCHASE_APPROVALS.PUR_APPROVAL_ID` | Required before PO creation (`Doc06` L546) |
| `REQUIRED_BY_DATE` | `DATE` | As applicable | — | Must be `>= REQUEST_DATE` |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 05.3 `PR_ITEMS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PR_ITEM_ID` | `TEXT` | Yes | PK | `BHLS-PRI-YY-NNNNN` |
| `PR_ID` | `TEXT` | Yes | FK -> `PURCHASE_REQUESTS.PR_ID` | Parent PR |
| `ITEM_ID` | `TEXT` | As applicable | FK -> `04.ITEM_MASTER.ITEM_ID` | Null only if non-stock service |
| `DESCRIPTION` | `TEXT` | Yes | — | Item/service specification |
| `QUANTITY` | `DECIMAL` | Yes | — | `> 0` |
| `UNIT_OF_MEASURE` | `TEXT` | Yes | — | Controlled UOM |
| `ESTIMATED_UNIT_COST` | `DECIMAL` | As applicable | — | `>= 0` |
*+ `SYS_COLS`*

### 05.4 `QUOTATION_REGISTER` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `QUOTATION_ID` | `TEXT` | Yes | PK | `BHLS-QTN-YY-NNNNN` |
| `PR_ID` | `TEXT` | Yes | FK -> `PURCHASE_REQUESTS.PR_ID` | Approved PR required |
| `VENDOR_ID` | `TEXT` | Yes | FK -> `VENDOR_MASTER.VENDOR_ID` | Active vendor |
| `VENDOR_QUOTE_REF` | `TEXT` | Yes | — | Supplier quote ref no |
| `QUOTE_DATE` | `DATE` | Yes | — | Quotation date |
| `VALID_UNTIL` | `DATE` | As applicable | — | Must be `>= QUOTE_DATE` |
| `TOTAL_AMOUNT` | `DECIMAL` | Calculated | — | Sum of `QUOTATION_ITEMS` |
| `DRIVE_FILE_ID` | `TEXT` | As applicable | — | Quote PDF in `BALSONS/05_PURCHASE/` |
| `QUOTE_STATUS` | `ENUM` | Yes | — | `RECEIVED` / `UNDER_EVALUATION` / `SELECTED` / `REJECTED` / `EXPIRED` |
*+ `SYS_COLS`*

### 05.5 `QUOTATION_ITEMS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `QUOTATION_ITEM_ID` | `TEXT` | Yes | PK | `BHLS-QTI-YY-NNNNN` |
| `QUOTATION_ID` | `TEXT` | Yes | FK -> `QUOTATION_REGISTER.QUOTATION_ID` | Parent quotation |
| `PR_ITEM_ID` | `TEXT` | Yes | FK -> `PR_ITEMS.PR_ITEM_ID` | Linked PR line |
| `ITEM_ID` | `TEXT` | As applicable | FK -> `04.ITEM_MASTER.ITEM_ID` | Store item ref |
| `QUANTITY` | `DECIMAL` | Yes | — | `> 0` |
| `UNIT_RATE` | `DECIMAL` | Yes | — | `>= 0` |
| `TAX_RATE` | `DECIMAL` | As applicable | — | `>= 0` and `<= 100` |
| `LINE_TOTAL` | `DECIMAL` | Calculated | — | `QUANTITY * UNIT_RATE * (1 + TAX_RATE/100)` |
*+ `SYS_COLS`*

### 05.6 `COMPARATIVE_STATEMENT` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `CS_ID` | `TEXT` | Yes | PK | `BHLS-CS-YY-NNNNN` |
| `PR_ID` | `TEXT` | Yes | FK -> `PURCHASE_REQUESTS.PR_ID` | Target PR |
| `QUOTATION_IDS_JSON` | `JSON` | Yes | — | Array of evaluated `QUOTATION_ID`s (`OMD-010` quote count rule) |
| `RECOMMENDED_QUOTATION_ID` | `TEXT` | Yes | FK -> `QUOTATION_REGISTER.QUOTATION_ID` | Selected quote |
| `SELECTION_JUSTIFICATION` | `TEXT` | Yes | — | Required commercial/technical rationale |
| `CS_STATUS` | `ENUM` | Yes | — | `DRAFT` / `SUBMITTED` / `APPROVED` / `REJECTED` |
| `APPROVED_BY` | `TEXT` | At approval | FK -> `00.USERS.USER_ID` | Authorised approver |
*+ `SYS_COLS`*

### 05.7 `PURCHASE_ORDERS` (Classification: `CONFIDENTIAL` — Preserves Revisions per `Doc06` L549)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PO_ID` | `TEXT` | Yes | PK | `BHLS-PO-YY-NNNNN` |
| `REVISION_NO` | `INTEGER` | Yes | — | Starts at `0`; increments on revision |
| `PARENT_PO_ID` | `TEXT` | On revision | FK -> `PURCHASE_ORDERS.PO_ID` | Preserves prior PO snapshot immutably |
| `PR_ID` | `TEXT` | Yes | FK -> `PURCHASE_REQUESTS.PR_ID` | Approved PR (`never auto-converted`) |
| `CS_ID` | `TEXT` | As applicable | FK -> `COMPARATIVE_STATEMENT.CS_ID` | Approved comparative statement |
| `VENDOR_ID` | `TEXT` | Yes | FK -> `VENDOR_MASTER.VENDOR_ID` | Active vendor |
| `PO_DATE` | `DATE` | Yes | — | Order date |
| `EXPECTED_DELIVERY_DATE` | `DATE` | Yes | — | Must be `>= PO_DATE` |
| `TOTAL_VALUE` | `DECIMAL` | Calculated | — | Sum of `PO_ITEMS.LINE_TOTAL` |
| `PO_STATUS` | `ENUM` | Yes | — | `DRAFT` / `PENDING_APPROVAL` / `APPROVED` / `ISSUED` / `PARTIAL_DELIVERED` / `DELIVERED` / `SUPERSEDED` / `CANCELLED` |
| `APPROVED_BY` | `TEXT` | At approval | FK -> `00.USERS.USER_ID` | Per `APPROVAL_MATRIX` (`Store Manager` blocked) |
| `APPROVED_AT` | `DATETIME` | At approval | — | Approval timestamp |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 05.8 `PO_ITEMS` (Classification: `CONFIDENTIAL` — Exact `Doc06` §10)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PO_ITEM_ID` | `TEXT` | Yes | PK | `BHLS-POI-YY-NNNNN` |
| `PO_ID` | `TEXT` | Yes | FK -> `PURCHASE_ORDERS.PO_ID` | Valid PO |
| `ITEM_ID` | `TEXT` | As applicable | FK -> `04.ITEM_MASTER.ITEM_ID` | Linked item |
| `DESCRIPTION` | `TEXT` | Yes | — | Item description |
| `QUANTITY` | `DECIMAL` | Yes | — | `> 0` |
| `UNIT_RATE` | `DECIMAL` | Yes | — | `>= 0` |
| `TAX_RATE` | `DECIMAL` | As applicable | — | `>= 0` and `<= 100` |
| `LINE_TOTAL` | `DECIMAL` | Calculated | — | Server-calculated `QUANTITY * UNIT_RATE * (1 + TAX_RATE/100)` |
| `UNIT_OF_MEASURE` | `TEXT` | Yes | — | Controlled UOM |
| `DELIVERED_QTY` | `DECIMAL` | Yes | — | `>= 0`; synced from `DELIVERY_TRACKER` / Store GRN |
*+ `SYS_COLS`*

### 05.9 `DELIVERY_TRACKER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DELIVERY_ID` | `TEXT` | Yes | PK | `BHLS-DLV-YY-NNNNN` |
| `PO_ID` | `TEXT` | Yes | FK -> `PURCHASE_ORDERS.PO_ID` | Approved issued PO |
| `EXPECTED_DATE` | `DATE` | Yes | — | Target delivery date |
| `ACTUAL_DATE` | `DATE` | When delivered | — | Receipt date |
| `GATE_INWARD_ID` | `TEXT` | As applicable | FK -> `01.MATERIAL_INWARD.INWARD_ID` | Gate arrival ref |
| `STORE_RECEIPT_ID` | `TEXT` | As applicable | FK -> `04.STOCK_RECEIPTS.RECEIPT_ID` | Store GRN ref (`Doc06` L550) |
| `DELIVERY_STATUS` | `ENUM` | Yes | — | `SCHEDULED` / `PARTIAL` / `RECEIVED` / `DELAYED` / `DISPUTED` |
*+ `SYS_COLS`*

### 05.10 `PURCHASE_APPROVALS` (Classification: `CONFIDENTIAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PUR_APPROVAL_ID` | `TEXT` | Yes | PK | `BHLS-PUA-YY-NNNNN` |
| `ENTITY_TYPE` | `ENUM` | Yes | — | `PR` / `CS` / `PO` / `PO_REVISION` |
| `ENTITY_ID` | `TEXT` | Yes | — | Target PR / CS / PO PK |
| `INITIATING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Requester |
| `APPROVING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Cannot equal `INITIATING_USER` (`APPROVAL_MATRIX`) |
| `DECISION` | `ENUM` | Yes | — | `APPROVED` / `REJECTED` / `RETURNED` |
| `DECISION_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `REASON` | `TEXT` | On reject/return | — | Mandatory when rejected/returned |
*+ `SYS_COLS`*

### 05.11 `PURCHASE_AUDIT` (Classification: `CONFIDENTIAL` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PUR_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-PUU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Actor |
| `ENTITY_NAME` | `TEXT` | Yes | — | Purchase sheet name |
| `RECORD_ID` | `TEXT` | Yes | — | Target PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `SUBMIT` / `APPROVE` / `REJECT` / `REVISE` / `EXPORT` |
| `SUMMARY` | `TEXT` | Yes | — | Change summary |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |

---

## WORKBOOK 06 — `06_OPERATIONS` (11 SHEETS)

### 06.1 `EQUIPMENT_MASTER` (Classification: `INTERNAL` — Exact `Doc06` §11)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EQUIPMENT_ID` | `TEXT` | Yes | PK | `BHLS-EQP-NNNN` |
| `EQUIPMENT_NAME` | `TEXT` | Yes | — | Equipment description |
| `EQUIPMENT_CATEGORY` | `ENUM` | Yes | — | Validated BALSONS categories only (`OMD-008`) |
| `EQUIPMENT_NUMBER` | `TEXT` | As applicable | UNIQUE (when present) | Asset tag / registration number |
| `CAPACITY` | `DECIMAL` | As applicable | — | `> 0` when present |
| `CAPACITY_UNIT` | `TEXT` | As applicable | — | Approved capacity unit (`TON`, `KVA`, etc.) |
| `EQUIPMENT_STATUS` | `ENUM` | Yes | — | `AVAILABLE` / `DEPLOYED` / `MAINTENANCE` / `BREAKDOWN` / `RETIRED` |
| `HOME_AREA_ID` | `TEXT` | As applicable | FK -> `07.AREA_MASTER.AREA_ID` | Assigned work zone |
*+ `SYS_COLS`*

### 06.2 `EQUIPMENT_STATUS` (Classification: `INTERNAL` — Status History & Fitness Log)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EQP_STATUS_ID` | `TEXT` | Yes | PK | `BHLS-EQS-YY-NNNNN` |
| `EQUIPMENT_ID` | `TEXT` | Yes | FK -> `EQUIPMENT_MASTER.EQUIPMENT_ID` | Valid equipment |
| `STATUS_DATE` | `DATETIME` | Yes | — | Effective timestamp |
| `PREVIOUS_STATUS` | `ENUM` | Yes | — | Prior status |
| `NEW_STATUS` | `ENUM` | Yes | — | Matches `EQUIPMENT_MASTER` enum |
| `FITNESS_VALID_UNTIL` | `DATE` | As applicable | — | Inspection / load-test certificate expiry |
| `UPDATED_BY_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Responsible engineer |
| `REMARKS` | `TEXT` | As applicable | — | Condition notes |
*+ `SYS_COLS`*

### 06.3 `EQUIPMENT_DEPLOYMENT` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EQP_DEPLOY_ID` | `TEXT` | Yes | PK | `BHLS-EQD-YY-NNNNN` |
| `EQUIPMENT_ID` | `TEXT` | Yes | FK -> `EQUIPMENT_MASTER.EQUIPMENT_ID` | Must be `AVAILABLE` |
| `WORK_ORDER_ID` | `TEXT` | Yes | FK -> `WORK_ORDER_REGISTER.WORK_ORDER_ID` | Active work order |
| `AREA_ID` | `TEXT` | Yes | FK -> `07.AREA_MASTER.AREA_ID` | Target area |
| `OPERATOR_EMPLOYEE_ID` | `TEXT` | As applicable | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Qualified operator (`INT-005`) |
| `DEPLOYED_FROM` | `DATETIME` | Yes | — | Start time |
| `RELEASED_AT` | `DATETIME` | When released | — | Must be `>= DEPLOYED_FROM` |
| `DEPLOYMENT_STATUS` | `ENUM` | Yes | — | `ACTIVE` / `RELEASED` / `CANCELLED` |
*+ `SYS_COLS`*

### 06.4 `WORK_ORDER_REGISTER` (Classification: `INTERNAL` — Exact `Doc06` §11 + Safety Permit Link)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `WORK_ORDER_ID` | `TEXT` | Yes | PK | `BHLS-WO-YY-NNNNN` |
| `WORK_DESCRIPTION` | `TEXT` | Yes | — | Scope of work |
| `AREA_ID` | `TEXT` | Yes | FK -> `07.AREA_MASTER.AREA_ID` | Approved work area |
| `PLANNED_START` | `DATE` | As applicable | — | Planned start date |
| `PLANNED_END` | `DATE` | As applicable | — | Must be `>= PLANNED_START` |
| `RESPONSIBLE_PERSON_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Authorised supervisor/engineer |
| `WORK_STATUS` | `ENUM` | Yes | — | `PLANNED` / `ACTIVE` / `ON_HOLD` / `COMPLETED` / `CANCELLED` |
| `COMPLETION_DATE` | `DATE` | When completed | — | Actual completion date |
| `PROJECT_NAME` | `TEXT` | Yes | — | Project/site context (`Doc01` §5.6) |
| `PERMIT_REQUIRED` | `BOOLEAN` | Yes | — | If `TRUE`, blocks start without active `07_SAFETY` permit |
| `SAFETY_PERMIT_ID` | `TEXT` | If permit req | FK -> `07.PERMIT_REGISTER.PERMIT_ID` | Fail-closed check (`INT-011`) |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 06.5 `WORK_ORDER_TASKS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `TASK_ID` | `TEXT` | Yes | PK | `BHLS-WOT-YY-NNNNN` |
| `WORK_ORDER_ID` | `TEXT` | Yes | FK -> `WORK_ORDER_REGISTER.WORK_ORDER_ID` | Parent work order |
| `TASK_NAME` | `TEXT` | Yes | — | Activity description |
| `SEQUENCE_NO` | `INTEGER` | Yes | — | `>= 1` |
| `PLANNED_QTY` | `DECIMAL` | As applicable | — | `>= 0` |
| `UNIT` | `TEXT` | As applicable | — | Progress measurement unit |
| `PERMIT_ID` | `TEXT` | As applicable | FK -> `07.PERMIT_REGISTER.PERMIT_ID` | Task-level safety permit |
| `TASK_STATUS` | `ENUM` | Yes | — | `PENDING` / `IN_PROGRESS` / `COMPLETED` / `BLOCKED` |
*+ `SYS_COLS`*

### 06.6 `DAILY_PROGRESS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `PROGRESS_ID` | `TEXT` | Yes | PK | `BHLS-DPR-YY-NNNNN` |
| `WORK_ORDER_ID` | `TEXT` | Yes | FK -> `WORK_ORDER_REGISTER.WORK_ORDER_ID` | Active work order |
| `TASK_ID` | `TEXT` | As applicable | FK -> `WORK_ORDER_TASKS.TASK_ID` | Task ref |
| `PROGRESS_DATE` | `DATE` | Yes | — | Reporting date |
| `SHIFT_CODE` | `ENUM` | Yes | — | `SHIFT_A` / `SHIFT_B` / `SHIFT_C` / `GENERAL` |
| `COMPLETED_QTY` | `DECIMAL` | As applicable | — | `>= 0` |
| `PERCENT_COMPLETE` | `DECIMAL` | Yes | — | `0` to `100` |
| `MANPOWER_COUNT` | `INTEGER` | Yes | — | `>= 0` |
| `REPORTED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Shift supervisor |
| `REMARKS` | `TEXT` | As applicable | — | Bottlenecks / weather / crane hold |
| `IDEMPOTENCY_KEY` | `TEXT` | Yes | UNIQUE | Duplicate guard |
*+ `SYS_COLS`*

### 06.7 `MANPOWER_DEPLOYMENT` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `MP_DEPLOY_ID` | `TEXT` | Yes | PK | `BHLS-MPD-YY-NNNNN` |
| `WORK_ORDER_ID` | `TEXT` | Yes | FK -> `WORK_ORDER_REGISTER.WORK_ORDER_ID` | Valid work order |
| `EMPLOYEE_ID` | `TEXT` | Yes | FK -> `02.EMPLOYEE_MASTER.EMPLOYEE_ID` | Active worker (`INT-005`) |
| `DEPLOY_DATE` | `DATE` | Yes | — | Deployment date |
| `SHIFT_CODE` | `ENUM` | Yes | — | Approved shift code |
| `ROLE_ON_JOB` | `TEXT` | Yes | — | Rigger / Fitter / Operator / Supervisor |
| `HOURS_WORKED` | `DECIMAL` | Yes | — | `> 0` and `<= 24` |
| `SUPERVISOR_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Assigning supervisor |
*+ `SYS_COLS`*

### 06.8 `EQUIPMENT_LOG` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `EQP_LOG_ID` | `TEXT` | Yes | PK | `BHLS-EQL-YY-NNNNN` |
| `EQUIPMENT_ID` | `TEXT` | Yes | FK -> `EQUIPMENT_MASTER.EQUIPMENT_ID` | Valid equipment |
| `WORK_ORDER_ID` | `TEXT` | As applicable | FK -> `WORK_ORDER_REGISTER.WORK_ORDER_ID` | Assigned work order |
| `LOG_DATE` | `DATE` | Yes | — | Operating date |
| `START_METER` | `DECIMAL` | Yes | — | `>= 0` |
| `END_METER` | `DECIMAL` | Yes | — | Must be `>= START_METER` |
| `RUNNING_HOURS` | `DECIMAL` | Calculated | — | `END_METER - START_METER` (or logged hours `<= 24`) |
| `FUEL_CONSUMED_LTR` | `DECIMAL` | As applicable | — | `>= 0` |
| `LOGGED_BY` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Operator / supervisor |
*+ `SYS_COLS`*

### 06.9 `DOWNTIME_REGISTER` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `DOWNTIME_ID` | `TEXT` | Yes | PK | `BHLS-DWT-YY-NNNNN` |
| `EQUIPMENT_ID` | `TEXT` | Yes | FK -> `EQUIPMENT_MASTER.EQUIPMENT_ID` | Valid equipment |
| `WORK_ORDER_ID` | `TEXT` | As applicable | FK -> `WORK_ORDER_REGISTER.WORK_ORDER_ID` | Impacted job |
| `DOWNTIME_START` | `DATETIME` | Yes | — | Breakdown start |
| `DOWNTIME_END` | `DATETIME` | When resolved | — | Must be `>= DOWNTIME_START` |
| `DOWNTIME_HOURS` | `DECIMAL` | Calculated | — | Elapsed hours |
| `REASON_CATEGORY` | `ENUM` | Yes | — | `MECHANICAL` / `ELECTRICAL` / `MAINTENANCE` / `SAFETY_HOLD` / `WEATHER` / `CLIENT_HOLD` |
| `DESCRIPTION` | `TEXT` | Yes | — | Root cause & action |
*+ `SYS_COLS`*

### 06.10 `OPERATIONS_APPROVALS` (Classification: `INTERNAL`)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `OPS_APPROVAL_ID` | `TEXT` | Yes | PK | `BHLS-OPA-YY-NNNNN` |
| `ENTITY_TYPE` | `ENUM` | Yes | — | `WORK_ORDER` / `DAILY_PROGRESS` / `COMPLETION` |
| `ENTITY_ID` | `TEXT` | Yes | — | Target record PK |
| `INITIATING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Requester |
| `APPROVING_USER` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Operations Manager / Supervisor |
| `DECISION` | `ENUM` | Yes | — | `APPROVED` / `REJECTED` / `RETURNED` |
| `DECISION_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `REASON` | `TEXT` | On reject/return | — | Mandatory when rejected/returned |
*+ `SYS_COLS`*

### 06.11 `OPERATIONS_AUDIT` (Classification: `CONFIDENTIAL` — Append-Only Audit)
| Column Name | Data Type | Required | Key / Constraint | Validation / Rule |
|---|---|---|---|---|
| `OPS_AUDIT_ID` | `TEXT` | Yes | PK | `BHLS-OPU-YY-NNNNN` |
| `EVENT_TIME` | `DATETIME` | Yes | — | Server timestamp |
| `USER_ID` | `TEXT` | Yes | FK -> `00.USERS.USER_ID` | Actor |
| `ENTITY_NAME` | `TEXT` | Yes | — | Operations sheet name |
| `RECORD_ID` | `TEXT` | Yes | — | Record PK |
| `ACTION` | `ENUM` | Yes | — | `CREATE` / `UPDATE` / `DEPLOY` / `COMPLETE` / `APPROVE` / `REJECT` |
| `SUMMARY` | `TEXT` | Yes | — | Change summary |
| `CORRELATION_ID` | `TEXT` | Yes | — | Transaction UUID |
