'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function exerciseProfiles(win, openPopup, BrowserWindow) {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const execute = code => win.webContents.executeJavaScript(code);
  const original = win.getBounds();
  const windows = BrowserWindow.getAllWindows().length;
  const samples = [];
  const output = process.env.CBP_SETTINGS_QA;
  async function capture(target, file) {
    if (!output) return;
    const image = await target.webContents.capturePage();
    fs.writeFileSync(path.join(output, file + '.png'), image.toPNG());
  }
  async function menu(action, expected) {
    const start = performance.now();
    const popup = openPopup();
    assert.ok(popup);
    await new Promise((resolve, reject) => {
      popup.once('show', resolve);
      popup.once('closed', () => reject(new Error('Menu closed before show')));
    });
    samples.push(Math.round(performance.now() - start));
    await wait(120);
    assert.equal(await popup.webContents.executeJavaScript(
      `document.querySelector('[aria-pressed=true]').id`), expected);
    const dimensions = await popup.webContents.executeJavaScript(
      `[innerHeight, document.querySelector('main').offsetHeight]`);
    assert.ok(Math.abs(dimensions[0] - dimensions[1]) <= 2, JSON.stringify(dimensions));
    await capture(popup, 'tray-' + expected);
    const closed = new Promise(resolve => popup.once('closed', resolve));
    await popup.webContents.executeJavaScript(
      `setTimeout(() => document.getElementById('${action}').click(), 20); true`);
    await closed;
    await wait(160);
    assert.equal(BrowserWindow.getAllWindows().length, windows);
  }
  const area = require('electron').screen.getDisplayMatching(original).workArea;
  win.setBounds({ x: area.x + 30, y: area.y + 15, width: 540, height: 640 });
  await wait(200);
  const compact = win.getBounds();
  await capture(win, 'compact');
  assert.equal(await execute("!!document.getElementById('profile-toggle')"), false);
  await execute("document.querySelector('[data-profile=wide]').click()");
  await wait(300);
  assert.ok(win.getContentBounds().width >= 769, 'settings wide');
  win.setBounds({ x: area.x + 86, y: area.y + 28, width: 918, height: 656 });
  await wait(200);
  const wide = win.getBounds();
  await capture(win, 'wide');
  assert.equal(await execute("!!document.querySelector('#theme-toggle, #guide-btn')"), false);
  for (const theme of ['system', 'dark', 'light']) {
    await menu(theme, 'wide');
    assert.equal(await execute("document.getElementById('setting-theme').value"), theme);
    assert.equal(await execute("(async () => (await window.api.getSettings()).data.theme)()"), theme);
    if (theme !== 'system') assert.equal(await execute("document.documentElement.dataset.theme"), theme);
  }
  win.hide();
  await menu('guide', 'wide');
  assert.ok(win.isVisible());
  assert.ok(await execute("document.getElementById('usage-guide').open"));
  await execute("document.getElementById('usage-guide').close()");
  await menu('clipboardMonitoring', 'wide');
  assert.equal(await execute("window.App.settings.clipboardMonitoring"), 'false');
  assert.equal(await execute("document.getElementById('monitoring-status').classList.contains('paused')"), true);
  assert.equal(await execute("document.getElementById('setting-poll-interval').disabled"), true);
  await menu('clipboardMonitoring', 'wide');
  assert.equal(await execute("window.App.settings.clipboardMonitoring"), 'true');
  await menu('compact', 'wide');
  assert.deepEqual(win.getBounds(), compact);
  win.hide();
  await menu('wide', 'compact');
  assert.ok(win.isVisible());
  assert.deepEqual(win.getBounds(), wide);
  await menu('alwaysOnTop', 'wide');
  assert.ok(win.isAlwaysOnTop());
  await menu('alwaysOnTop', 'wide');
  assert.ok(!win.isAlwaysOnTop());
  await execute("document.querySelector('[data-profile=compact]').click()");
  await wait(250);
  assert.deepEqual(win.getBounds(), compact);
  assert.equal(await execute("document.querySelector('[data-profile=compact]').getAttribute('aria-pressed')"), 'true');
  await execute("window.api.setWindowProfile('wide')");
  await wait(160);
  assert.deepEqual(win.getBounds(), wide);
  await execute('window.api.resetWindowBounds()');
  await wait(160);
  assert.ok(win.getContentBounds().width >= 769, 'wide reset must stay wide');
  await execute("window.api.setWindowProfile('compact')");
  await wait(160);
  assert.deepEqual(win.getBounds(), compact);
  if (process.platform === 'win32') {
    // Exercise the real native message hooks on the isolated test window.
    const post = require('koffi').load('user32.dll').func('bool __stdcall PostMessageW(void *, uint32_t, uintptr_t, intptr_t)');
    const hwnd = win.getNativeWindowHandle().readBigUInt64LE();
    const inside = () => {
      const b = win.getBounds();
      return b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width &&
        b.y + b.height <= area.y + area.height;
    };
    assert.ok(post(hwnd, 0x0231, 0, 0));
    await wait(80);
    win.setPosition(area.x + area.width - compact.width + 70, area.y + 10);
    await wait(600);
    assert.ok(!inside(), 'allow moving beyond the edge while dragging');
    assert.ok(post(hwnd, 0x0232, 0, 0));
    await wait(180);
    assert.ok(inside(), 'fit after release');
    win.setPosition(area.x - 60, area.y + 10);
    require('electron').screen.emit('display-metrics-changed', {}, { workArea: area }, ['workArea']);
    await wait(300);
    assert.ok(inside(), 'fit after display change');
    let prevented = false;
    win.emit('will-resize', { preventDefault() { prevented = true; } },
      { ...win.getBounds(), height: area.height + 100 }, { edge: 'bottom' });
    assert.ok(prevented && inside(), 'limit manual resize to work area');
  }
  win.setBounds(original);
  if (output) fs.writeFileSync(path.join(output, 'tray-times.json'), JSON.stringify(samples));
};
