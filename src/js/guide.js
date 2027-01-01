'use strict';

const UsageGuide = (() => {
  const dialog = document.getElementById('usage-guide');
  const content = document.getElementById('guide-content');
  const category = document.getElementById('settings-guide');
  const query = document.getElementById('guide-query');
  const results = document.getElementById('guide-results');
  const tabs = [...dialog.querySelectorAll('[role=tab]')];
  const label = key => window.i18n.t(key.includes('.') ? key : 'guide.' + key);
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i').replace(/\s*\+\s*/g, ' ');
  let current;

  // A group may appear in several tabs. Global search visits it only once.
  function groups() {
    const s = App.settings;
    const space = { preview: 'spaceKeyPreview', workspace: 'spaceKeyWorkspace' }[s.spaceKeyAction] || 'spaceKeyCopy';
    const globalKey = (key, control, title) => {
      const value = s[key] ?? document.getElementById('setting-' + control).value;
      return [value, title, control, !value];
    };
    const mouse = (gesture, action, control, key, defaultOn = true) => [
      label(gesture), action, control, key && (defaultOn ? s[key] === 'false' : s[key] !== 'true')
    ];
    return [
      ['keyboard', 'global', [
        globalKey('globalShortcut', 'shortcut', 'settings.shortcutDesc'),
        globalKey('notesGlobalShortcut', 'notes-shortcut', 'settings.notesShortcutDesc'),
        ['F1', 'title'], ['Ctrl+1', 'nav.clipboardShort'], ['Ctrl+2', 'nav.notesShort'],
        ['Ctrl+Shift+M', 'settings.spaceKeyWorkspace'], ['Ctrl+F', 'find'],
        ['Tab / Shift+Tab', 'focus'], ['Enter', 'submit'], ['Esc', 'escape']
      ]],
      ['clipboard notes keyboard', 'cards', [
        ['Space', 'settings.' + space, 'space-key-action'],
        ['↑ / ↓', 'move'], ['Home / End', 'ends'], ['C', 'keyboard.copy'],
        ['P', 'pin'], ['F', 'favorite'], ['Delete', 'keyboard.delete']
      ]],
      ['clipboard keyboard', 'nav.clipboardShort', [
        ['Enter', 'paste'], ['N', 'toNote']
      ]],
      ['notes keyboard', 'nav.notesShort', [
        ['Enter', 'read'], ['E', 'keyboard.edit']
      ]],
      ['clipboard mouse', 'clipMouse', [
        mouse('click', 'textPreview', 'clipboard-click-opens-preview', 'clipboardClickOpensPreview'),
        mouse('double', 'pasteText', 'clipboard-double-click-paste', 'clipboardDoubleClickPaste'),
        mouse('middle', 'closeClip', 'clipboard-middle-click-close', 'clipboardMiddleClickClose'),
        mouse('click', 'image')
      ], true],
      ['notes mouse', 'noteMouse', [
        mouse('click', 'read', 'note-content-click-opens-modal', 'noteContentClickOpensModal'),
        mouse('double', 'noteTitle', 'note-double-click-opens-modal', 'noteDoubleClickOpensModal', false),
        mouse('middle', 'closeNote', 'note-middle-click-close', 'noteMiddleClickClose'),
        mouse('drag', 'sortNotes')
      ], true],
      ['mouse', 'cards', [
        mouse('hover', 'hoverCard'), mouse('right', 'menu'), mouse('eye', 'preview.title'),
        mouse('outside', 'closePreview'), mouse('corner', 'resize'),
        mouse('wheel', 'scrollFilters'), mouse('drag', 'sortFilters'), mouse('drag', 'sortActions')
      ], true],
      ['clipboard notes mouse', 'selection', [
        ['Ctrl + ' + label('click'), 'toggle'], ['Shift + ' + label('click'), 'range']
      ], true],
      ['clipboard notes keyboard', 'selectionMode', [
        ['Space / Enter', 'toggle'], ['Shift+Space / Shift+Enter', 'range'],
        ['Ctrl+A', 'selectAll'], ['Delete', 'deleteSelected'], ['Esc', 'exitSelection']
      ]],
      ['clipboard notes keyboard', 'editing', [
        ['Space / Esc', 'closePreview'], ['Ctrl+S', 'save']
      ]],
      ['keyboard', 'textFields', [
        ['Ctrl+A', 'selectText'], ['Ctrl+C', 'keyboard.copy'], ['Ctrl+X', 'cut'],
        ['Ctrl+V', 'tooltip.paste'], ['Ctrl+Z', 'undo'], ['Ctrl+Y / Ctrl+Shift+Z', 'redo']
      ]],
      ['notes keyboard', 'noteMenu', [
        ['↑ / ↓', 'menuMove'], ['Tab / Esc', 'closeMenu'], ['Enter', 'category']
      ]],
      ['keyboard', 'settings.title', [
        ['Ctrl+F', 'findSetting'], ['Enter / ↓', 'firstResult'], ['Esc', 'clearSearch'],
        ['← / → / ↑ / ↓', 'tabs'], ['Home / End', 'tabEnds'],
        ['Alt+↑ / Alt+↓', 'sortActions'], ['Backspace / Delete', 'disable'], ['Esc', 'cancelCapture']
      ]],
      ['keyboard', 'tray', [
        ['↑ / ↓', 'menuMove'], ['Home / End', 'menuEnds'], ['Esc', 'closeMenu']
      ]],
      ['keyboard', 'title', [
        ['Ctrl+F', 'search'], ['← / →', 'tabs'], ['Home / End', 'tabEnds'], ['Esc / F1', 'closeGuide']
      ]]
    ];
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function render() {
    const term = normalize(query.value.trim());
    const words = query.value.includes('+') ? [term] : term.split(/\s+/);
    const searching = Boolean(words[0]);
    const fragment = document.createDocumentFragment();
    const blocked = document.querySelector('.modal-overlay.active:not(#settings-modal), .clipboard-quick-preview.visible');
    for (const tab of tabs) {
      const selected = tab === current;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    results.setAttribute('aria-labelledby', searching ? 'guide-title' : current.id);
    for (const [views, heading, rows, mouse] of groups()) {
      if (!searching && !views.split(' ').includes(current.id.slice(6))) continue;
      const section = element('section');
      const title = label(heading);
      section.append(element('h3', title));
      for (const [keys, action, control, off] of rows) {
        const description = label(action);
        const status = off ? label('settings.disabledShortcut') : '';
        const index = normalize([title, keys, description, status, label(mouse ? 'mouse' : 'keyboard')].join(' '));
        if (!words.every(word => index.includes(word))) continue;
        const row = element('div', '', 'guide-row');
        const binding = element('span', '', 'guide-binding');
        if (mouse) binding.textContent = keys;
        else for (const part of keys.split(/(\+| \/ )/).filter(Boolean)) {
          if (part === '+' || part === ' / ') binding.append(part);
          else binding.append(element('kbd', part));
        }
        const text = element('span', description);
        if (off) {
          row.classList.add('guide-off');
          text.append(element('small', status));
        }
        row.append(binding, text);
        if (control && !blocked) {
          const button = element('button');
          button.type = 'button';
          button.dataset.setting = 'setting-' + control;
          button.title = label('settings.title') + ' · ' + description;
          button.setAttribute('aria-label', button.title);
          button.innerHTML = Utils.Icons.settings;
          row.append(button);
        }
        section.append(row);
      }
      if (section.childElementCount > 1) fragment.append(section);
    }
    if (!fragment.childElementCount) fragment.append(element('p', label('empty')));
    results.replaceChildren(fragment);
    results.scrollTop = 0;
  }

  function select(tab) {
    current = tab;
    query.value = '';
    render();
  }

  function showCategory() {
    if (dialog.open) return;
    category.append(content);
    select(tabs[0]);
  }

  function open() {
    if (dialog.open || document.querySelector('#update-dialog[open], #onboarding-modal.active')) return;
    dialog.append(content);
    select(document.getElementById('guide-' + (App.settings.workspaceMode === 'notes' ? 'notes' : 'clipboard')));
    dialog.showModal();
    query.focus();
  }

  function init() {
    const button = document.getElementById('guide-btn');
    button.addEventListener('click', open);
    document.querySelectorAll('.guide-all').forEach(link => link.addEventListener('click', open));
    document.getElementById('tab-guide').addEventListener('click', showCategory);
    dialog.addEventListener('close', () => {
      if (category.matches('#settings-modal.active .active')) showCategory();
    });
    dialog.querySelector('.modal-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
    });
    content.addEventListener('click', event => {
      const link = event.target.closest('[data-setting]');
      if (link) {
        if (dialog.open) dialog.close();
        SettingsPanel.openSetting(link.dataset.setting);
      }
    });
    query.addEventListener('input', render);
    window.api.onSettingsChanged(({ key }) => {
      if (content.getClientRects().length && /Shortcut$|MiddleClickClose$|ClickOpens|DoubleClick|^spaceKeyAction$/.test(key)) render();
    });
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        const next = { Home: 0, End: tabs.length - 1, ArrowRight: (index + 1) % tabs.length,
          ArrowLeft: (index + tabs.length - 1) % tabs.length }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(tabs[next]);
        tabs[next].focus();
      });
    });
    function handleGuideKey(event) {
      const popup = event.currentTarget === dialog;
      if (popup) event.stopPropagation();
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        event.stopPropagation();
        query.focus();
        query.select();
      } else if (event.key === 'Escape' && (popup || query.value)) {
        event.preventDefault();
        event.stopPropagation();
        if (popup) dialog.close();
        else {
          select(current);
          query.focus();
        }
      }
    }
    category.addEventListener('keydown', handleGuideKey);
    dialog.addEventListener('keydown', handleGuideKey);
    window.addEventListener('keydown', event => {
      if (event.key !== 'F1' || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey ||
          event.target.closest?.('.is-capturing')) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (dialog.open) dialog.close();
      else open();
    }, true);
  }
  return { init };
})();
