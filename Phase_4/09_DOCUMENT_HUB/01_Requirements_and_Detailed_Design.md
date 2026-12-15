# BALSONS ENTERPRISE OPERATING SYSTEM
# PORTAL 09 (`09_DOCUMENT_HUB`) — REQUIREMENTS & DETAILED DESIGN

**Portal:** `PORTAL_09` — `09_DOCUMENT_HUB`  
**Doc07 Coverage:** Steps A & B + Deliverable #1  
**Workspace Scope:** `d:\BALSONS NEW SYSTEM 2027` only  
**Date:** 2026-12-14  

---

## 1. DESIGN CONTROLS
1. **Immutable Revision Chain (`Doc06` §14):** `addDocumentRevision` rejects duplicate revision labels per document and preserves historical `DOCUMENT_REVISIONS` rows immutably, marking prior approved revisions `SUPERSEDED` without overwriting prior Drive links.
2. **Broken Drive Reference Flagging (`Doc06` L723, `INT-013`):** `auditDriveLinkHealth` & `lookupControlledDocument` check `FileService.verifyDriveFileReference` and flag missing/trashed files (`BROKEN_REF`, `ERR_FILE_BROKEN_REF`) in `DOCUMENT_AUDIT`.
3. **Dual-Control Release (`BHLS-APR-00014`) & Zero Auto-Drive ACLs:** Release approval blocks self-approval; `AUTO_DRIVE_PERMISSIONS = OFF` (`appsscript.json` carries zero `/auth/drive` scopes).
4. **Expiry Tracking (`OMD-011`):** `scanExpiringDocuments` computes `EXPIRING_SOON` / `EXPIRED` alerts against configurable `REMINDER_DAYS_BEFORE` (default `30`).
