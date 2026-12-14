/**
 * Offline Google Apps Script Runtime Mock Adapter for Local Unit & Security Testing
 * Simulates PropertiesService, LockService, SpreadsheetApp, Session, DriveApp, and Utilities
 * strictly inside memory for Node.js tests under d:\BALSONS NEW SYSTEM 2027\tests\.
 */

function createMockSheet(name, headers, initialRows) {
  var grid = [headers.slice()];
  for (var i = 0; i < (initialRows || []).length; i++) {
    var obj = initialRows[i];
    var row = [];
    for (var c = 0; c < headers.length; c++) {
      row.push(Object.prototype.hasOwnProperty.call(obj, headers[c]) ? obj[headers[c]] : '');
    }
    grid.push(row);
  }
  return {
    _name: name,
    _grid: grid,
    getName: function () { return name; },
    getLastRow: function () { return grid.length; },
    getLastColumn: function () { return grid[0] ? grid[0].length : 0; },
    getRange: function (r, c, numRows, numCols) {
      var rowsCount = numRows || 1;
      var colsCount = numCols || 1;
      return {
        getValues: function () {
          var out = [];
          for (var rr = 0; rr < rowsCount; rr++) {
            var srcRow = grid[r - 1 + rr] || [];
            var slice = [];
            for (var cc = 0; cc < colsCount; cc++) {
              slice.push(srcRow[c - 1 + cc] !== undefined ? srcRow[c - 1 + cc] : '');
            }
            out.push(slice);
          }
          return out;
        },
        getValue: function () {
          var srcRow = grid[r - 1] || [];
          return srcRow[c - 1] !== undefined ? srcRow[c - 1] : '';
        },
        setValues: function (vals) {
          for (var rr = 0; rr < vals.length; rr++) {
            var targetIdx = r - 1 + rr;
            while (grid.length <= targetIdx) { grid.push([]); }
            for (var cc = 0; cc < vals[rr].length; cc++) {
              grid[targetIdx][c - 1 + cc] = vals[rr][cc];
            }
          }
        }
      };
    }
  };
}

function createMockWorkbook(sheetsMap) {
  return {
    getSheetByName: function (n) { return sheetsMap[n] || null; }
  };
}

function installGasMocks(options) {
  var opts = options || {};
  var props = Object.assign({}, opts.properties || {});
  var lockBusy = !!opts.lockBusy;
  var lockHeld = false;
  var uuidCounter = 0;

  global.PropertiesService = {
    getScriptProperties: function () {
      return {
        getProperty: function (k) { return Object.prototype.hasOwnProperty.call(props, k) ? props[k] : null; },
        setProperty: function (k, v) { props[k] = String(v); }
      };
    }
  };

  global.LockService = {
    getScriptLock: function () {
      return {
        tryLock: function () {
          if (lockBusy || lockHeld) { return false; }
          lockHeld = true;
          return true;
        },
        releaseLock: function () { lockHeld = false; }
      };
    }
  };

  global.Session = {
    getActiveUser: function () {
      return {
        getEmail: function () { return opts.sessionEmail !== undefined ? opts.sessionEmail : ''; }
      };
    }
  };

  global.Utilities = {
    getUuid: function () {
      uuidCounter += 1;
      return '00000000-0000-4000-8000-' + String(uuidCounter).padStart(12, '0');
    }
  };

  global.SpreadsheetApp = {
    _workbooks: opts.workbooks || {},
    openById: function (id) { return opts.workbooks[id] || null; },
    getActiveSpreadsheet: function () { return opts.activeWorkbook || null; },
    flush: function () {}
  };

  var driveFiles = opts.driveFiles || {};
  global.DriveApp = {
    getFileById: function (id) {
      if (!driveFiles[id]) { throw new Error('File not found'); }
      var meta = driveFiles[id];
      return {
        getName: function () { return meta.name; },
        isTrashed: function () { return !!meta.trashed; }
      };
    }
  };

  return {
    setLockBusy: function (b) { lockBusy = !!b; },
    setSessionEmail: function (em) { opts.sessionEmail = em; },
    setProperty: function (k, v) { props[k] = String(v); }
  };
}

module.exports = {
  createMockSheet: createMockSheet,
  createMockWorkbook: createMockWorkbook,
  installGasMocks: installGasMocks
};
