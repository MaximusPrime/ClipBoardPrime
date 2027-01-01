'use strict';

const { BrowserWindow, screen } = require('electron');
const path = require('node:path');

function anchor(point, origin, length, size) {
  const before = point - size - 6;
  return Math.max(origin, Math.min(before >= origin ? before : point + 6, origin + length - size));
}

// The popup owns no timers or web contents after dismissal.
function createTrayPopup(state, onAction, onFailure) {
  const point = screen.getCursorScreenPoint();
  const area = screen.getDisplayNearestPoint(point).workArea;
  const width = Math.min(292, area.width);
  const popup = new BrowserWindow({
    width, height: 350, show: false, frame: false, resizable: false, skipTaskbar: true,
    alwaysOnTop: true, minimizable: false, maximizable: false, fullscreenable: false,
    backgroundColor: state.theme === 'dark' ? '#202124' : '#fafbfc',
    webPreferences: {
      preload: path.join(__dirname, 'tray-preload.js'),
      sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false,
    },
  });
  function fail() {
    if (popup.isDestroyed()) return;
    popup.destroy();
    onFailure();
  }
  const timeout = setTimeout(fail, 1800);
  popup.once('closed', () => clearTimeout(timeout));
  popup.once('blur', () => popup.destroy());
  const contents = popup.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', event => event.preventDefault());
  contents.once('render-process-gone', fail);
  contents.ipc.once('tray-height', (_event, measured) => {
    if (!Number.isInteger(measured) || measured <= 0) return fail();
    clearTimeout(timeout);
    const height = Math.min(measured, area.height);
    popup.setBounds({ width, height,
      x: anchor(point.x, area.x, area.width, width),
      y: anchor(point.y, area.y, area.height, height),
    });
    popup.show();
    popup.focus();
  });
  contents.ipc.once('tray-action', (_event, action) => {
    popup.destroy();
    if (Object.hasOwn(state.labels, action)) onAction(action);
  });
  popup.loadFile(path.join(__dirname, '../src/tray.html'), {
    query: { state: JSON.stringify(state) },
  }).catch(fail);
  return popup;
}

module.exports = { createTrayPopup };
