/**
 * FileService — Shared Core Foundation (Phase 3)
 * Validates upload metadata, detects broken Drive File IDs, and keeps
 * automatic Google Drive ACL mutations locked OFF (PREVIEW_ONLY) until approved.
 */

var _ErrorSvcFile = typeof ErrorService !== 'undefined' ? ErrorService : require('./ErrorService.gs').ErrorService;
var _CfgSvcFile = typeof ConfigService !== 'undefined' ? ConfigService : require('./ConfigService.gs').ConfigService;

var FileService = (function () {
  var MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
  var ALLOWED_EXTENSIONS = { pdf: true, jpg: true, jpeg: true, png: true, docx: true, xlsx: true };
  var ALLOWED_MIME_TYPES = {
    'application/pdf': true,
    'image/jpeg': true,
    'image/png': true,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': true
  };

  /**
   * Validates file upload name, extension, MIME type, and size before storing in Drive.
   * @param {string} fileName
   * @param {string} mimeType
   * @param {number} sizeBytes
   * @return {{ valid: true, extension: string }}
   */
  function validateUploadMeta(fileName, mimeType, sizeBytes) {
    var name = String(fileName || '').trim();
    var dotIdx = name.lastIndexOf('.');
    if (!name || dotIdx === -1) {
      throw _ErrorSvcFile.createAppError('ERR_FILE_INVALID', 'File rejected: filename must include an allowed extension.');
    }
    var ext = name.slice(dotIdx + 1).toLowerCase();
    if (!ALLOWED_EXTENSIONS[ext]) {
      throw _ErrorSvcFile.createAppError('ERR_FILE_INVALID', 'File rejected: disallowed extension .' + ext + '.');
    }
    var mime = String(mimeType || '').trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES[mime]) {
      throw _ErrorSvcFile.createAppError('ERR_FILE_INVALID', 'File rejected: disallowed MIME type.');
    }
    var size = Number(sizeBytes);
    if (!size || size <= 0 || size > MAX_UPLOAD_BYTES) {
      throw _ErrorSvcFile.createAppError('ERR_FILE_INVALID', 'File rejected: size must be between 1 byte and 10 MB.');
    }
    return { valid: true, extension: ext };
  }

  /**
   * Verifies whether a stored Drive File ID still resolves and is not trashed.
   * Flags broken references per Doc06 §14 (line 723).
   * @param {string} driveFileId
   * @return {{ status: string, fileName: string }}
   */
  function verifyDriveFileReference(driveFileId) {
    var id = String(driveFileId || '').trim();
    if (!id) {
      return { status: 'UNCHECKED', fileName: '' };
    }
    if (typeof DriveApp === 'undefined' || !DriveApp || typeof DriveApp.getFileById !== 'function') {
      return { status: 'UNCHECKED', fileName: '' };
    }
    try {
      var file = DriveApp.getFileById(id);
      if (!file || (typeof file.isTrashed === 'function' && file.isTrashed())) {
        return { status: 'BROKEN_REF', fileName: '' };
      }
      return { status: 'VERIFIED', fileName: file.getName() };
    } catch (_err) {
      return { status: 'BROKEN_REF', fileName: '' };
    }
  }

  /**
   * Computes a non-mutating Drive ACL preview diff.
   * Strictly enforces AUTO_DRIVE_PERMISSIONS = OFF / PREVIEW_ONLY (Doc02 §7.3–7.4).
   * @param {Array<Object>} accessConfigRows
   * @param {Array<string>} currentEditors
   * @param {Array<string>} desiredEditors
   * @return {Object}
   */
  function previewDriveAclDiff(accessConfigRows, currentEditors, desiredEditors) {
    var cfg = _CfgSvcFile.parseAccessConfig(accessConfigRows || []);
    if (cfg.AUTO_DRIVE_PERMISSIONS !== 'OFF') {
      throw _ErrorSvcFile.createAppError(
        'ERR_SYS_CONFIG',
        'Automatic Drive permissions must remain OFF until all 9 verification gates are approved.'
      );
    }
    var curMap = {};
    var desMap = {};
    var toGrant = [];
    var toRevoke = [];
    var i;
    for (i = 0; i < (currentEditors || []).length; i++) { curMap[String(currentEditors[i]).trim().toLowerCase()] = true; }
    for (i = 0; i < (desiredEditors || []).length; i++) {
      var em = String(desiredEditors[i]).trim().toLowerCase();
      desMap[em] = true;
      if (!curMap[em]) { toGrant.push(em); }
    }
    for (var existing in curMap) {
      if (Object.prototype.hasOwnProperty.call(curMap, existing) && !desMap[existing]) {
        toRevoke.push(existing);
      }
    }
    return {
      mode: 'PREVIEW_ONLY',
      applied: false,
      toGrant: toGrant.sort(),
      toRevoke: toRevoke.sort()
    };
  }

  return {
    MAX_UPLOAD_BYTES: MAX_UPLOAD_BYTES,
    ALLOWED_EXTENSIONS: ALLOWED_EXTENSIONS,
    validateUploadMeta: validateUploadMeta,
    verifyDriveFileReference: verifyDriveFileReference,
    previewDriveAclDiff: previewDriveAclDiff
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FileService: FileService };
}
