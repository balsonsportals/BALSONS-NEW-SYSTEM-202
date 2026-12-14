# **BALSONS — DOCUMENT 03**

DOCUMENT 03 OF 03

# **VISUAL DESIGN & BRAND STANDARDS**

**VDBSS — How the BALSONS system looks**

DOCUMENT ID: BHLS-VDBSS-001

Version 1.0 | 13 December 2026 | Internal Reference Document

*Difficult We Do Easily, Impossible Takes Little Time...!*

## **1. Purpose of this document**

This document establishes the official visual design and branding standards for the complete BALSONS digital operating system.

It defines how the Master Control workbook and nine individual portals must look and behave visually.

The objective is to create a consistent, professional, premium industrial interface that reflects BALSONS identity.

**Core principle:** All portals must look like parts of one BALSONS enterprise system while retaining their independent operational functions and databases.

## **2. BALSONS brand identity**

# **BALSONS**

HEAVY LIFT & SHIFT

*Difficult We Do Easily, Impossible Takes Little Time...!*

**Brand personality**

- Professional
- Industrial
- Reliable
- Precise
- Modern
- Operationally focused

### **Brand presentation rules**

- Use the approved BALSONS logo artwork.
- Maintain the original logo proportions.
- Do not distort or stretch the logo.
- Do not introduce unapproved logo colours.
- Use the company slogan where appropriate.
- Do not use generic AI-looking branding.
- Do not portray BALSONS primarily as a crane supplier.

The final logo master file must be supplied or approved by BALSONS before production implementation.

## **3. Official brand colours**

The primary brand colours are:

**BALSONS TEAL**

## **#0097B2**

Primary brand colour

**BALSONS RED**

## **#E64646**

Secondary brand accent

### **Supporting colour palette**

| Colour         | Hex       | Purpose                        |
| -------------- | --------- | ------------------------------ |
| Dark Ink       | `#17313A` | Main text and headings         |
| White          | `#FFFFFF` | Main light background          |
| Soft Teal      | `#EAF5F7` | Selected panels and highlights |
| Border Neutral | `#D8E2E5` | Dividers and borders           |
| Muted Text     | `#62757B` | Secondary information          |

### **Colour application rules**

1. Teal must be the dominant brand accent.
2. Red must be used selectively for alerts, critical conditions and destructive actions.
3. White and light neutral backgrounds should provide a clean working environment.
4. Do not use excessive gradients.
5. Do not introduce unnecessary colours into the logo.
6. Status must never be communicated by colour alone.

## **4. Typography standards**

The system must use a clean, modern and highly readable sans-serif font.

### **Recommended typography**

| Element          | Recommended style          |
| ---------------- | -------------------------- |
| Main headings    | Aptos Display / equivalent |
| Section headings | Aptos / Arial              |
| Body text        | Aptos / Arial              |
| Input labels     | Medium weight              |
| Table headings   | Semibold                   |
| Metadata         | Regular, smaller size      |
| Important values | Bold                       |

### **Typography rules**

- Maintain consistent font families across portals.
- Use clear heading hierarchy.
- Avoid excessive uppercase text.
- Avoid decorative fonts in operational screens.
- Ensure readability on desktop, tablet and Android.
- Confirm licensing and device compatibility before adopting a proprietary font.

## **5. Overall interface layout**

Every portal must follow a consistent layout system.

**BALSONS**

SYSTEM HEADER

Portal name • User context • Current section

**NAVIGATION**

Dashboard

Registers

Transactions

Reports

Settings

**PAGE TITLE**

Section description and context

Metric 01

## **—**

Metric 02

## **—**

Metric 03

## **—**

Metric 04

## **—**

**MAIN WORK AREA**

Forms, records, tables and operational content

Illustrative layout structure, not a final portal screen.

### **Layout requirements**

- Clear header.
- Consistent navigation.
- Visible portal identity.
- Organised working area.
- Logical content grouping.
- Predictable placement of primary actions.
- Responsive behaviour.
- Minimal unnecessary decoration.

## **6. Central BALSONS portal launcher**

The Master Control system must provide a central portal launcher.

The launcher must:

- Display the BALSONS identity.
- Show the nine portals as distinct destinations.
- Provide access to Master Control for authorised administrators.
- Display the portal name and purpose.
- Respect user permissions.
- Identify unavailable or unauthorised portals clearly.
- Maintain consistent branding.

**BALSONS ENTERPRISE PORTAL**

LAUNCHER

Operational management platform

01

**Gate Entry**

Site access

02

**HR**

People management

03

**Payroll**

Payroll operations

04

**Store**

Inventory control

05

**Purchase**

Procurement

06

**Operations**

Project execution

07

**Safety**

Safety management

08

**Reports & MIS**

Management reports

09

**Document Hub**

Document control

Conceptual launcher example. Actual navigation must be permission-controlled.

## **7. Reusable design components**

All portals must use common visual standards for the following components.

| Component          | Design standard                                     |
| ------------------ | --------------------------------------------------- |
| Header             | Consistent branding and portal title                |
| Primary button     | Teal background with readable white text            |
| Secondary button   | Neutral or outlined treatment                       |
| Destructive button | Red treatment with clear action wording             |
| Text input         | Visible label and validation                        |
| Dropdown           | Controlled options and clear selection              |
| Table              | Readable headings and consistent alignment          |
| Status label       | Text plus appropriate status colour                 |
| Alert              | Clear severity and corrective guidance              |
| Dashboard card     | Label, value, unit and reporting period             |
| Sidebar            | Structured navigation and clear actions             |
| Dialog             | Clear title, grouped fields and save/cancel actions |

## **8. Button and action standards**

### **Primary action**

**SAVE RECORD**

Use for the main action in a workflow, such as saving or submitting a valid record.

### **Secondary action**

**CANCEL / BACK**

Use for secondary actions that should not compete with the primary action.

### **Destructive action**

**DELETE / REVOKE**

Use only where the user has the necessary authority. Require confirmation for irreversible actions.

## **9. Forms and data-entry design**

Forms must be designed around the actual operational workflow.

Requirements:

- Visible field labels.
- Clearly identified mandatory fields.
- Logical field grouping.
- Proper date and time controls.
- Controlled dropdown values.
- Clear validation messages.
- Useful error recovery.
- Confirmation for critical transactions.
- No silent default values for essential business information.

Example:

**NEW GATE ENTRY — SAMPLE FORM**

Person name \*

Enter full name

Company name \*

Enter company name

Purpose of visit \*

Select purpose

Host / Department

Select authorised host

**SUBMIT ENTRY**

Illustrative component example, not an operational form.

## **10. Tables and dashboard design**

### **Tables**

- Use clear column headings.
- Keep identifiers and important status visible.
- Use consistent date formats.
- Avoid unnecessary columns.
- Provide search and filtering.
- Distinguish empty, loading and error states.
- Use pagination or controlled loading for large datasets.

### **Dashboards**

Dashboards must show meaningful operational information, such as:

- Total records.
- Pending approvals.
- Completed transactions.
- Outstanding issues.
- Critical alerts.
- Reporting period.
- Last successful refresh.

Do not display invented figures or misleading live indicators.

## **11. Responsive design standards**

The design must work across:

| Device          | Design requirement                          |
| --------------- | ------------------------------------------- |
| Windows desktop | Full operational interface                  |
| Tablet          | Touch-friendly controls and readable tables |
| Android mobile  | Compact, single-column operational forms    |

### **Mobile standards**

- Single-column forms.
- Large touch targets.
- Readable text.
- No essential hover-only controls.
- Limited horizontal scrolling.
- Visible submit and navigation actions.
- Clear validation messages.

## **12. Light and dark mode**

**Default mode: Premium Light.**

The light interface should use white backgrounds, subtle borders and teal brand accents.

Dark mode may be offered as an optional appearance setting, subject to proper testing.

Dark mode must preserve:

- Brand colours.
- Readability.
- Status visibility.
- Input contrast.
- Logo correctness.

It must not become a separate, inconsistent design system.

## **13. Icons, imagery and animation**

### **Icons**

- Use a consistent icon family.
- Keep icon meanings consistent.
- Use icons alongside text for critical actions.
- Avoid excessive decorative icons.

### **Imagery**

- Prefer realistic industrial and project-related imagery.
- Maintain a professional visual tone.
- Use appropriate images for login and launcher surfaces.
- Avoid generic AI-looking graphics.
- Do not use crane imagery as the default BALSONS identity.

### **Animation**

- Use only when it improves orientation or communicates a state change.
- Keep transitions restrained.
- Avoid distracting motion.
- Do not compromise performance on mobile devices.

Where the approved portal visual direction specifies realistic imagery rather than SVG artwork, do not substitute SVG graphics.

## **14. Accessibility and usability**

Every interface must:

1. Maintain adequate colour contrast.
2. Provide readable text sizes.
3. Use clear field labels.
4. Display visible validation errors.
5. Avoid colour-only status communication.
6. Provide logical navigation.
7. Support keyboard navigation where applicable.
8. Use clear, simple operational language.

## **15. Visual consistency across all portals**

| Visual element       | Standard                          |
| -------------------- | --------------------------------- |
| Brand logo           | Same approved artwork             |
| Primary colour       | BALSONS Teal                      |
| Secondary colour     | BALSONS Red                       |
| Typography           | Common approved font system       |
| Navigation           | Consistent component style        |
| Buttons              | Shared design rules               |
| Tables               | Common table standards            |
| Forms                | Common input and validation style |
| Status labels        | Common status conventions         |
| Responsive behaviour | Shared device standards           |

Each portal may have its own functional content, but its visual identity must remain consistent with the BALSONS enterprise design system.

## **16. Design governance**

The following controls are mandatory:

- Approved design standards must be applied consistently.
- New components must follow the established visual system.
- Any major visual change requires review and approval.
- Locked portal layouts must not be changed without authorisation.
- Portal enhancements must preserve the approved baseline.
- Desktop, tablet and mobile views must be reviewed before release.
- Design defects must be corrected before final acceptance.

## **17. Brand assets requiring final approval**

The following source assets or decisions must be supplied or confirmed:

1. Final official BALSONS logo master artwork.
2. Approved light and dark logo variants, if available.
3. Final typography selection and font licensing.
4. Approved industrial photography.
5. Official legal entity naming for external documents.
6. Final portal icon set.

## **Document approval**

| Authority                    | Responsibility                      |
| ---------------------------- | ----------------------------------- |
| BALSONS Management           | Brand and visual direction approval |
| System Owner                 | Enterprise design baseline approval |
| Design / Implementation Team | Consistent implementation           |
| Portal Owners                | Functional usability review         |

# **BHLS-VDBSS-001**

**END OF DOCUMENT 03**

Visual Design & Brand Standards • Version 1.0

**Difficult We Do Easily, Impossible Takes Little Time...!**

**All three reference documents have now been presented separately in this chat.**

The document set is:

| No. | Document                         | ID             |
| --- | -------------------------------- | -------------- |
| 01  | Functional Requirements Document | BHLS-FRD-001   |
| 02  | Platform & System Requirements   | BHLS-PSRS-001  |
| 03  | Visual Design & Brand Standards  | BHLS-VDBSS-001 |

These are chat-presented reference drafts, not downloadable or formally approved controlled documents.