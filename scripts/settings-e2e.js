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
      check(tabs.length === 8, 'tab count');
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
        const filters = get('clipboard-advanced-filters').cloneNode(true);
        filters.classList.add('active');
        document.body.append(filters);
        const fields = [...filters.children];
        check(filters.clientWidth > 0 && filters.scrollWidth <= filters.clientWidth + 1 &&
          fields.every(field => field.offsetTop === fields[0].offsetTop && field.clientWidth > 0),
          'advanced filter row ' + lang);
        filters.remove();
        const guide = get('usage-guide');
        const results = get('guide-results');
        const search = get('guide-query');
        const press = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        press('F1');
        check(guide.open && document.activeElement === search, 'guide shortcut');
        for (const tab of guide.querySelectorAll('[role=tab]')) {
          tab.click();
          check(results.children.length > 0 && !results.innerText.includes('guide.'), 'guide content ' + tab.id);
          check(results.scrollWidth <= results.clientWidth + 1 && guide.scrollWidth <= guide.clientWidth + 1, 'guide overflow ' + lang + tab.id);
        }
        const settings = window.App.settings;
        const original = { spaceKeyAction: settings.spaceKeyAction, globalShortcut: settings.globalShortcut };
        for (const [mode, suffix] of [['copy', 'Copy'], ['preview', 'Preview'], ['workspace', 'Workspace']]) {
          settings.spaceKeyAction = mode;
          settings.globalShortcut = mode === 'copy' ? '' : 'Ctrl+Alt+K';
          get('guide-keyboard').click();
          const row = id => results.querySelector('[data-setting="setting-' + id + '"]').closest('.guide-row');
          check(row('space-key-action').textContent.includes(window.i18n.t('settings.spaceKey' + suffix)), 'dynamic Space');
          check(mode === 'copy' ? row('shortcut').classList.contains('guide-off') :
            row('shortcut').textContent.includes('Ctrl+Alt+K'), 'dynamic global shortcut');
        }
        Object.assign(settings, original);
        search.value = 'Ctrl+Shift+M';
        search.dispatchEvent(new Event('input'));
        check(results.querySelectorAll('.guide-row').length === 1, 'cross-tab shortcut search');
        press('Escape');
        check(!guide.open && get('settings-modal').classList.contains('active'), 'guide Escape');
        press('F1');
        get('guide-mouse').click();
        results.querySelector('[data-setting="setting-note-middle-click-close"]').click();
        await Promise.resolve();
        check(!guide.open && get('tab-notes').classList.contains('active'), 'guide settings link');
        get('tab-guide').click();
        check(get('settings-guide').contains(results) && results.offsetHeight > 0, 'inline guide');
        get('guide-mouse').click();
        check(results.scrollWidth <= results.clientWidth + 1, 'inline mouse overflow');
        results.querySelector('[data-setting="setting-clipboard-middle-click-close"]').click();
        await Promise.resolve();
        check(get('tab-clipboard').classList.contains('active'), 'inline guide link');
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
    if (process.env.CBP_GUIDE_QA) {
      for (const name of ['guide', 'strip']) {
        if (name === 'guide') await run("document.getElementById('tab-guide').click()");
        else await run('window.SettingsPanel.closeSettingsModal()');
        await wait(250);
        const image = await win.webContents.capturePage();
        require('node:fs').writeFileSync(require('node:path').join(process.env.CBP_GUIDE_QA, name + width + '.png'), image.toPNG());
      }
      await run("window.SettingsPanel.openSettingsModal().then(() => document.getElementById('tab-general').click())");
    }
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
