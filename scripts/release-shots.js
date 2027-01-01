'use strict';

// Optional release images, exclusively from the isolated E2E profile.
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (win, openTrayPopup) => {
  const output = process.env.CBP_RELEASE_SHOTS;
  const bounds = win.getBounds();
  const run = code => win.webContents.executeJavaScript(code);
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function capture(name, target = win) {
    await wait(350);
    const image = await target.webContents.capturePage();
    fs.writeFileSync(path.join(output, name + '.png'), image.toPNG());
  }
  win.setSize(960, 840);
  await run('window.SettingsPanel.openSettingsModal()');
  await run(`(async () => {
    const set = (id, value) => {
      const el = document.getElementById(id);
      el.value = value;
      el.dispatchEvent(new Event('change'));
    };
    set('setting-language', 'en');
    for (let i = 0; i < 50 && window.i18n.getLanguage() !== 'en'; i++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (window.i18n.getLanguage() !== 'en') throw new Error('English UI required for release images');
    set('setting-theme', 'dark');
    set('setting-window-open-position', 'cursor');
    document.getElementById('setting-monitoring').click();
  })()`);
  await wait(2000);
  const popup = openTrayPopup();
  await new Promise(resolve => popup.once('show', resolve));
  await capture('tray-menu', popup);
  popup.destroy();
  win.focus();
  for (const [tab, target, file] of [
    ['advanced', null, 'monitoring'],
    ['general', '.profile-picker', 'window-modes'],
    ['clipboard', '#setting-retention-days', 'retention'],
    ['notes', '#notes-quick-action-settings-list', 'note-actions'],
    ['shortcuts', null, 'shortcuts'],
    ['guide', null, 'user-guide'],
  ]) {
    await run(`document.getElementById('tab-${tab}').click();
      document.querySelector('#settings-modal .modal-body').scrollTop = 0`);
    if (target) await run(`document.querySelector('${target}').scrollIntoView({ block: 'center' })`);
    await capture(file);
  }
  await run(`document.getElementById('setting-monitoring').click();
    document.getElementById('setting-window-open-position').value = 'remember';
    document.getElementById('setting-window-open-position').dispatchEvent(new Event('change'));
    window.SettingsPanel.closeSettingsModal()`);
  await wait(250);
  win.setBounds(bounds);
  await wait(250);
};
