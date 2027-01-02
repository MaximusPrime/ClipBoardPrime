'use strict';

const { ipcRenderer } = require('electron');

window.addEventListener('load', () => {
  const state = JSON.parse(new URLSearchParams(location.search).get('state'));
  document.documentElement.lang = state.language;
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('small').textContent = 'v' + state.version;
  document.getElementById('theme-label').textContent = state.labels.theme;
  const send = action => ipcRenderer.send('tray-action', action);
  for (const button of document.querySelectorAll('button')) {
    const action = button.id;
    button.querySelector('span').textContent = state.labels[action];
    const hint = button.querySelector('kbd');
    if (hint) hint.textContent = state.shortcuts[action] || '';
    if (action === 'compact' || action === 'wide') {
      button.setAttribute('aria-pressed', String(state.mode === action));
      button.disabled = state.fullscreen || (action === 'wide' && !state.canWiden);
    }
    if (button.closest('.themes')) button.setAttribute('aria-pressed', String(state.themePreference === action));
    if (action === 'clipboardMonitoring') button.setAttribute('aria-checked', String(state.monitoring));
    if (action === 'alwaysOnTop') button.setAttribute('aria-checked', String(state.pinned));
    button.addEventListener('click', () => send(action));
  }
  const buttons = [...document.querySelectorAll('button:enabled')];
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') return send('dismiss');
    const index = buttons.indexOf(document.activeElement);
    const last = buttons.length - 1;
    const next = { Home: 0, End: last, ArrowRight: (index + 1) % buttons.length, ArrowLeft: index <= 0 ? last : index - 1,
      ArrowDown: index === last ? 0 : index + 1, ArrowUp: index <= 0 ? last : index - 1 };
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    buttons[next[event.key]].focus();
  });
  ipcRenderer.send('tray-height', document.querySelector('main').offsetHeight);
});
