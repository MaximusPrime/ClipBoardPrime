'use strict';

module.exports = async function exerciseSettings(win) {
  const bounds = win.getBounds();
  const run = script => win.webContents.executeJavaScript(script);
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  await run(`document.getElementById('onboarding-modal').classList.remove('active');
    window.SettingsPanel.openSettingsModal()`);
  for (const width of [420, 960]) {
    win.setSize(width, width === 420 ? 600 : 720);
    await wait(320);
    await run(`(async () => {
      const get = id => document.getElementById(id);
      const check = (ok, msg) => { if (!ok) throw new Error('Settings ' + innerWidth + ' / ' + msg); };
      const tabs = document.querySelectorAll('.settings-tab');
      const body = get('settings-modal').querySelector('.modal-body');
      check(tabs.length === 7, 'tab count');
      check(getComputedStyle(tabs[0].parentElement).flexDirection === (innerWidth > 768 ? 'column' : 'row'), 'orientation');
      if (innerWidth <= 450) {
        get('settings-next').click();
        check(tabs[0].parentElement.scrollLeft > 0, 'scrollable tabs');
      }
      for (const lang of ['en', 'zh', 'pt-BR', 'tr']) {
        get('setting-language').value = lang;
        get('setting-language').dispatchEvent(new Event('change'));
        for (let i = 0; i < 50 && window.i18n.getLanguage() !== lang; i++) {
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        check(window.i18n.getLanguage() === lang, 'language ' + lang);
        for (const tab of tabs) {
          tab.click();
          const panel = get(tab.getAttribute('aria-controls'));
          check(panel.offsetHeight > 0 && tab.tabIndex === 0, tab.id);
          check(body.scrollWidth <= body.clientWidth + 1, lang + ' overflow ' + tab.id);
        }
      }
      window.SettingsPanel.applyTheme(innerWidth < 769 ? 'dark' : 'light');
      get('tab-general').click();
      const position = get('setting-window-open-position');
      const cursorProfile = get('setting-cursor-profile');
      const set = async (field, value) => {
        field.value = value;
        field.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 80));
      };
      check(!cursorProfile.offsetHeight, 'cursor options visible at remembered position');
      await set(position, 'cursor');
      check(cursorProfile.offsetHeight && cursorProfile.value === 'compact', 'cursor defaults to compact');
      await set(cursorProfile, 'last');
      check((await window.api.getSettings()).data.cursorWindowProfile === 'last', 'cursor preference persisted');
      await set(cursorProfile, 'compact');
      await set(position, 'remember');
      check(!cursorProfile.offsetHeight, 'cursor options not hidden');
      const input = get('settings-search');
      const search = value => {
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      search('saklama turune');
      check(get('settings-matches').children.length === 1, 'retention search');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      check(document.querySelector('.retention-details').open && get('settings-clipboard').offsetHeight, 'reveal');
      check(body.scrollWidth <= body.clientWidth + 1, 'expanded retention overflow');
      search('xxyyzz');
      check(!get('settings-matches').children.length && get('settings-result-status').textContent, 'empty result');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check(!input.value && body.offsetHeight && get('settings-clipboard').offsetHeight, 'escape');
      get('tab-notes').click();
      get('settings-categories').click();
      check(get('category-manager-modal').offsetHeight, 'category manager');
      window.NotesPanel.closeCategoryModal();
      const actions = get('notes-quick-action-settings-list');
      const copy = actions.querySelector('[data-quick-action="copy"]');
      for (const key of ['ArrowDown', 'ArrowUp']) {
        copy.dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 80));
        const saved = JSON.parse(window.App.settings.notesQuickActionOrder);
        check(saved.indexOf('copy') === (key === 'ArrowDown' ? 1 : 0), 'quick action order');
      }
      get('tab-general').click();
      body.scrollTop = 0;
    })()`);
    if (process.env.CBP_SETTINGS_QA) {
      for (const tab of ['general', 'clipboard', 'notes', 'shortcuts', 'advanced']) {
        await run(`document.getElementById('tab-${tab}').click();
          document.querySelector('#settings-modal .modal-body').scrollTop = 0`);
        await wait(200);
        const image = await win.webContents.capturePage();
        require('node:fs').writeFileSync(require('node:path').join(process.env.CBP_SETTINGS_QA, tab + width + '.png'), image.toPNG());
      }
    }
  }
  await run('window.SettingsPanel.closeSettingsModal()');
  win.setBounds(bounds);
  await wait(300);
};
