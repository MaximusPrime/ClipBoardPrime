'use strict';

// Executed inside the isolated E2E renderer.
module.exports = async function exerciseSelection(panel, github, general) {
  const byId = id => document.getElementById(id);
  const get = suffix => byId(panel + '-' + suffix);
  const rows = () => Array.from(get('list').querySelectorAll(':scope > [data-id]'));
  const check = (ok, msg) => {
    if (!ok) throw new Error(panel + ' / ' + msg);
  };
  byId('onboarding-modal').classList.remove('active');
  const notes = panel === 'notes';
  const formatted = window.ContentUtils.htmlToPlainText('<ol><li>One</li><li>Two</li></ol>');
  check(formatted === '1. One\n2. Two', 'structured preview');
  if (notes) await window.NotesPanel.loadNotes();
  else await window.ClipboardPanel.loadHistory();
  check(!byId('clear-history-btn') && get('select-btn').classList.contains('danger'), 'trash action');
  check(get('selection-bar').querySelector('[data-i18n="btn.selectAll"]').textContent.trim(), 'select all label');
  if (notes) {
    const reset = byId('notes-date-order');
    const original = rows().map(row => row.dataset.id).join();
    check(reset.classList.contains('hidden'), 'default date order');
    const drag = new DataTransfer();
    const source = rows()[0];
    source.dispatchEvent(new DragEvent('dragstart', { dataTransfer: drag, bubbles: true }));
    rows()[2].dispatchEvent(new DragEvent('drop', { dataTransfer: drag, bubbles: true }));
    source.dispatchEvent(new DragEvent('dragend', { dataTransfer: drag, bubbles: true }));
    for (let i = 0; i < 100 && reset.classList.contains('hidden'); i++) await new Promise(r => setTimeout(r, 20));
    check(reset.offsetWidth > 0 && rows().map(row => row.dataset.id).join() !== original, 'manual order');
    reset.click();
    for (let i = 0; i < 100 && reset.disabled; i++) await new Promise(r => setTimeout(r, 20));
    check(reset.classList.contains('hidden') && rows().map(row => row.dataset.id).join() === original &&
      get('list').querySelector('.date-group-header'), 'restore date order and headings');
  } else {
    const toggle = get('advanced-filter-btn');
    toggle.click();
    const bar = get('advanced-filters');
    const controls = [...bar.children];
    check(controls.length === 4 && bar.querySelectorAll('select').length === 3 &&
      controls.every(el => el.offsetTop === controls[0].offsetTop) && bar.scrollWidth <= bar.clientWidth + 1, 'single row filters');
    for (const select of bar.querySelectorAll('select')) {
      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change'));
    }
    for (let i = 0; i < 100 && get('advanced-filter-count').textContent !== '3'; i++) await new Promise(r => setTimeout(r, 20));
    check(get('advanced-filter-count').textContent === '3', 'three active filters');
    get('filter-reset').click();
    for (let i = 0; i < 100 && rows().length !== 4; i++) await new Promise(r => setTimeout(r, 20));
    check(!get('advanced-filter-count').textContent && [...bar.querySelectorAll('select')].every(s => !s.selectedIndex), 'reset filters');
    toggle.click();
  }
  const sample = Number(rows()[0].dataset.id);
  const pin = notes ? window.api.togglePinNote : window.api.togglePinClipboard;
  const favorite = notes ? window.api.toggleFavoriteNote : window.api.toggleFavoriteClipboard;
  await pin(sample);
  await favorite(sample);
  const statusItem = byId(notes ? 'status-notes' : 'status-clips');
  const matches = statusItem.querySelector('.result-count');
  const filter = key => document.querySelector(notes
    ? '#notes-category-filters [data-category="' + key + '"]'
    : '#clipboard-filters [data-filter="' + key + '"]').click();
  for (const key of ['pinned', 'favorites']) {
    filter(key);
    for (let i = 0; i < 100 && matches.firstElementChild.textContent !== window.i18n.t('filter.' + key); i++)
      await new Promise(resolve => setTimeout(resolve, 20));
    check(statusItem.querySelector('span').textContent === '4' && matches.lastElementChild.textContent === '1'
      && matches.firstElementChild.textContent === window.i18n.t('filter.' + key), key + ' count');
  }
  filter(notes ? '' : 'all');
  for (let i = 0; i < 100 && rows().length !== 4; i++) await new Promise(r => setTimeout(r, 20));
  get('select-btn').click();
  get('delete-all-btn').click();
  for (let i = 0; i < 100 && !document.querySelector('.batch-options'); i++) await new Promise(r => setTimeout(r, 20));
  const [keepPin, keepFav] = document.querySelectorAll('.batch-options input');
  const ok = byId('confirm-ok-btn');
  check(keepPin.checked && keepFav.checked && ok.textContent.includes('3'), 'double protection');
  keepPin.click();
  check(ok.textContent.includes('3'), 'favorite still protected');
  keepFav.click();
  check(ok.textContent.includes('4'), 'opt out');
  keepPin.click();
  ok.click();
  for (let i = 0; i < 100 && rows().length !== 1; i++) await new Promise(r => setTimeout(r, 20));
  check(rows().length === 1 && Number(rows()[0].dataset.id) === sample, 'protected row');
  get('select-btn').click();
  get('delete-all-btn').click();
  for (let i = 0; i < 100 && !document.querySelector('.batch-options'); i++) await new Promise(r => setTimeout(r, 20));
  check(ok.disabled && ok.textContent.includes('0'), 'all protected');
  byId('confirm-cancel-btn').click();
  await Promise.resolve();
  get('cancel-selection-btn').click();
  Array.from(document.querySelectorAll('.batch-undo button')).at(-1).click();
  for (let i = 0; i < 100 && rows().length !== 4; i++) await new Promise(r => setTimeout(r, 20));
  check(rows().length === 4, 'undo batch');
  await pin(sample);
  await favorite(sample);
  if (notes) await window.NotesPanel.loadNotes();
  else await window.ClipboardPanel.loadHistory();
  check(rows().length === 4, 'initial rows ' + rows().length);
  const [first, second, third, last] = rows();
  const waitDialog = async () => {
    for (let i = 0; i < 100 && !byId('confirm-dialog').classList.contains('active'); i++) await pause(20);
    check(byId('confirm-dialog').classList.contains('active'), 'missing delete dialog');
  };
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const summary = first.querySelector(notes ? '.note-item-preview' : '.clip-item-preview');
  check(summary?.textContent.includes('E2E') && getComputedStyle(summary).webkitLineClamp === '2', 'card summary');
  const clickCard = detail => summary.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
  const height = first.offsetHeight;
  const dialog = notes ? '#note-detail-modal.active' : '.clipboard-quick-preview.visible';
  clickCard(1);
  await pause(300);
  check(document.querySelector(dialog) && first.offsetHeight === height, 'direct card preview');
  document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  check(!document.querySelector(dialog), 'Escape closes preview');
  if (!notes) {
    clickCard(1);
    clickCard(2);
    summary.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
    await pause(300);
    check(!document.querySelector(dialog), 'double click cancels preview');
  }
  first.querySelector('.eye-action-btn').click();
  await pause(220);
  const preview = document.querySelector(notes ? '.note-detail-dialog' : '.clipboard-quick-preview');
  check(Math.abs(preview.offsetHeight - innerHeight + 16) < 2 &&
    Math.abs(preview.offsetWidth - innerWidth + 16) < 2, 'short preview size ' +
    [preview.offsetWidth, preview.offsetHeight, innerWidth, innerHeight]);
  check(!preview.querySelector('#note-detail-expand-btn, [data-preview-expand]'), 'preview maximize');
  check(preview.querySelector('kbd')?.textContent === 'Space', 'Space hint');
  const close = preview.querySelector(notes ? '#note-detail-close-btn' : '[data-preview-close]');
  const rect = close.getBoundingClientRect();
  const edge = document.elementFromPoint(rect.right + 6, rect.top + rect.height / 2);
  check(edge === close, 'extended close target');
  edge.click();
  check(!document.querySelector(dialog), 'close from extended area');
  first.focus();
  first.querySelector('.eye-action-btn').click();
  let readingArea = preview.querySelector(notes ? '.detail-dialog-body' : '.clipboard-quick-preview-body');
  readingArea.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 20 }));
  check(document.querySelector(dialog), 'wheel scroll keeps preview open');
  const group = notes ? 'note' : 'clipboard';
  const key = group + 'MiddleClickClose';
  const otherKey = (notes ? 'clipboard' : 'note') + 'MiddleClickClose';
  const toggle = byId('setting-' + group + '-middle-click-close');
  check(toggle.checked, 'middle click enabled by default');
  const toggleMiddleClick = async value => {
    toggle.click();
    for (let i = 0; i < 50 && window.App.settings[key] !== value; i++) await pause(20);
    const saved = (await window.api.getSettings()).data;
    check(saved[key] === value && saved[otherKey] === 'true', 'independent middle click settings');
  };
  await toggleMiddleClick('false');
  const guide = byId('usage-guide');
  const guideKey = 'setting-' + group + '-middle-click-close';
  const guideLink = () => guide.querySelector('[data-setting="' + guideKey + '"]');
  // Close the preview before following the help strip, then restore the same card.
  close.click();
  const allLink = get('panel').querySelector('.guide-all');
  check(allLink.textContent.trim() === window.i18n.t('guide.title') && allLink.querySelector('.guide-icon'), 'localized guide link');
  const linkRect = allLink.getBoundingClientRect();
  check(linkRect.width > 30 && linkRect.right <= innerWidth && linkRect.top >= get('list').getBoundingClientRect().bottom - 1, 'visible guide link below list');
  allLink.click();
  check(guide.open && byId('guide-' + panel).tabIndex === 0, 'contextual guide');
  check(guideLink().closest('.guide-off'), 'disabled action in guide');
  guide.close();
  first.focus();
  first.querySelector('.eye-action-btn').click();
  readingArea = preview.querySelector(notes ? '.detail-dialog-body' : '.clipboard-quick-preview-body');
  const ignored = new MouseEvent('mousedown', { button: 1, bubbles: true, cancelable: true });
  readingArea.dispatchEvent(ignored);
  check(!ignored.defaultPrevented && document.querySelector(dialog), 'middle click disabled');
  await toggleMiddleClick('true');
  const middle = new MouseEvent('mousedown', { button: 1, bubbles: true, cancelable: true });
  readingArea.dispatchEvent(middle);
  check(middle.defaultPrevented && !document.querySelector(dialog) && document.activeElement === first, 'middle click closes preview');
  first.querySelector('.eye-action-btn').click();
  const space = (repeat = false) => document.activeElement.dispatchEvent(
    new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true, repeat })
  );
  const mode = window.App.settings.spaceKeyAction;
  window.App.settings.spaceKeyAction = 'preview';
  space();
  first.focus();
  for (let i = 0; i < 3; i++) {
    space();
    const body = preview.querySelector(notes ? '.detail-dialog-body' : '.clipboard-quick-preview-body');
    check(document.activeElement === body, 'immediate reading focus');
    space(true);
    if (i === 2) await pause(160);
    check(document.activeElement === body && getComputedStyle(body).outlineStyle === 'none', 'stable reading focus');
    space();
    check(!preview.offsetWidth && document.activeElement === first, 'restore card focus');
  }
  space();
  window.App.settings.spaceKeyAction = mode;
  const fontSetting = byId('setting-app-font-size');
  const oldSize = fontSetting.value;
  const setSize = async value => {
    fontSetting.value = value;
    fontSetting.dispatchEvent(new Event('change', { bubbles: true }));
    await pause(300);
  };
  await setSize('18px');
  const content = preview.querySelector(notes ? '#note-detail-content' : '.clipboard-quick-preview-text');
  const font = getComputedStyle(content).fontSize;
  check(font === '18px' && getComputedStyle(summary).fontSize === font, 'preview font ' + font + ' / ' + getComputedStyle(summary).fontSize);
  await setSize(oldSize);
  if (notes) {
    byId('note-detail-close-btn').click();
    const edit = new KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true });
    first.dispatchEvent(edit);
    await pause(250);
    check(edit.defaultPrevented && byId('note-editor-modal').classList.contains('active'), 'edit shortcut');
    check(byId('note-edit-content').offsetHeight > innerHeight * 0.4, 'note writing area');
    window.NotesPanel.closeEditorModal();
    const action = document.querySelector('#notes-quick-action-settings-list [data-quick-action="copy"]');
    action.click();
    await pause(100);
    check(first.querySelector('.copy-btn').hidden, 'note action toggle');
    action.click();
    await pause(100);
  } else {
    preview.querySelector('[data-preview-edit]').click();
    check(byId('clip-edit-content').value.startsWith('E2E '), 'edit content');
    byId('clip-editor-cancel-btn').click();
  }
  const invalid = await (notes ? window.api.deleteNotesBatch : window.api.deleteClipboardItemsBatch)(
    [Number(last.dataset.id), -1]);
  check(!invalid.success, 'invalid batch accepted');
  if (notes) {
    first.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: innerWidth - 1, clientY: innerHeight - 1 }));
    const menu = byId('context-menu');
    check(menu.children.length === 7 && menu.offsetWidth, 'context menu');
    check(menu.getBoundingClientRect().bottom <= innerHeight, 'menu overflow');
    menu.children[5].click();
  } else {
    get('select-btn').click();
    first.querySelector('input').click();
  }
  third.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
  check(get('list').querySelectorAll('.is-selected').length === 3, 'range');
  second.click();
  check(get('select-all-checkbox').indeterminate, 'partial selection');
  get('delete-selected-btn').click();
  await waitDialog();
  check(byId('confirm-dialog').classList.contains('active'), 'confirmation');
  byId('confirm-cancel-btn').click();
  await Promise.resolve();
  check(rows().length === 4 && first.classList.contains('is-selected'), 'cancel');
  first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  await waitDialog();
  check(byId('confirm-dialog').classList.contains('active'), 'keyboard delete');
  byId('confirm-ok-btn').click();
  for (let i = 0; i < 100 && rows().length !== 2; i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(rows().map(el => el.dataset.id).join() === [second.dataset.id, last.dataset.id].join(), 'survivors');
  get('select-btn').click();
  get('select-all-checkbox').click();
  check(get('list').querySelectorAll('.is-selected').length === 2, 'select all');
  const controller = notes ? window.NotesPanel : window.ClipboardPanel;
  controller.setSearch('E2E');
  controller.setSearch('no-matching-record');
  for (let i = 0; i < 100 && !get('list').querySelector('.empty-state'); i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(!rows().length && get('delete-selected-btn').disabled, 'filtered selection');
  check(statusItem.querySelector('span').textContent === '2' && !matches.classList.contains('hidden') &&
    matches.querySelector('b').textContent === '0', 'total and zero matches');
  controller.setSearch('');
  for (let i = 0; i < 100 && rows().length !== 2; i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(rows().length === 2 && !get('list').querySelector('.is-selected'), 'stale selection');
  check(matches.classList.contains('hidden'), 'duplicate count in unfiltered list');
  check(!get('delete-all-btn').disabled, 'delete all unavailable');
  get('delete-all-btn').click();
  for (let i = 0; i < 100 && !byId('confirm-dialog').classList.contains('active'); i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(byId('confirm-dialog').textContent.includes('2'), 'delete all count');
  byId('confirm-cancel-btn').click();
  await Promise.resolve();
  check(rows().length === 2 && !get('select-all-checkbox').checked, 'cancel delete all');
  get('cancel-selection-btn').click();
  if (notes) {
    const [source, target] = rows();
    check(source.draggable, 'All view drag disabled');
    const dataTransfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { dataTransfer }));
    target.dispatchEvent(new DragEvent('drop', { dataTransfer }));
    source.dispatchEvent(new DragEvent('dragend', { dataTransfer }));
    for (let i = 0; i < 100 && rows()[0] === source; i++) await new Promise(r => setTimeout(r, 20));
    check(rows()[0].dataset.id === target.dataset.id, 'All view order');
    const card = rows()[0];
    card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    byId('context-menu').children[2].click();
    check(byId('note-editor-modal').classList.contains('active')
      && byId('note-edit-id').value === card.dataset.id, 'edit target');
    window.NotesPanel.closeEditorModal();
    get('select-btn').click();
    get('delete-all-btn').click();
    await waitDialog();
    byId('confirm-ok-btn').click();
    for (let i = 0; i < 100 && rows().length; i++) await new Promise(r => setTimeout(r, 20));
    check(!rows().length && !(await window.api.getNotes({})).data.length, 'direct delete all notes');
    await window.NotesPanel.loadCategories();
    document.querySelector('#notes-category-filters [data-category="' + github + '"]').click();
    byId('new-note-btn').click();
    check(general !== github && Number(byId('note-edit-category').value) === general, 'default category');
    byId('note-edit-title').value = 'General note';
    byId('note-editor-form').requestSubmit();
    for (let i = 0; i < 100 && byId('note-editor-modal').classList.contains('active'); i++) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    const saved = await window.api.getNotes({ search: 'General note' });
    check(saved.data.length === 1 && saved.data[0].category_id === general, 'saved category');
  }
};

module.exports.pages = async function exercisePages() {
  const get = suffix => document.getElementById('clipboard-' + suffix);
  const waitFor = async (condition, label) => {
    for (let i = 0; i < 100; i++) {
      if (condition()) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw new Error(label);
  };
  window.ClipboardPanel.setSearch('pagedtest');
  await waitFor(() => get('list').querySelectorAll('.clip-item').length === 50, 'first page');
  const list = get('list');
  const count = () => document.querySelector('#status-clips .result-count b').textContent;
  if (count() !== '55') throw new Error('Result count must include unloaded pages');
  await window.ClipboardPanel.loadHistory(true);
  list.scrollTop = list.scrollHeight - list.clientHeight - 120;
  const position = list.scrollTop;
  await window.ClipboardPanel.loadHistory(false, true);
  if (!position || Math.abs(list.scrollTop - position) > 2 || list.querySelectorAll('.clip-item').length !== 55) {
    throw new Error('lost clipboard page on refresh');
  }
  list.querySelector('.preview-btn').click();
  document.querySelector('[data-preview-edit]').click();
  const editor = document.getElementById('clip-edit-content');
  const original = editor.value;
  editor.value = 'temporary';
  editor.dispatchEvent(new Event('input'));
  document.getElementById('clip-edit-reset').click();
  if (editor.value !== original) throw new Error('clipboard reset');
  editor.value = 'pagedtest edited';
  editor.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true }));
  await waitFor(() => list.textContent.includes('pagedtest edited'), 'save edited clipboard item');
  list.scrollTop = 0;
  get('select-btn').click();
  get('delete-all-btn').click();
  const dialog = document.getElementById('confirm-dialog');
  await waitFor(() => dialog.classList.contains('active'), 'direct delete all');
  if (!dialog.textContent.includes('55')) throw new Error('delete all count across pages');
  document.getElementById('confirm-cancel-btn').click();
  await Promise.resolve();
  get('select-all-checkbox').click();
  await waitFor(() => get('selected-count').textContent.includes('55'), 'select across pages');
  get('list').querySelector('.clip-item').click();
  if (!get('selected-count').textContent.includes('54')) throw new Error('deselect one');
  get('delete-selected-btn').click();
  await waitFor(() => dialog.classList.contains('active'), 'selected dialog');
  document.getElementById('confirm-ok-btn').click();
  await waitFor(() => get('list').querySelectorAll('.clip-item').length === 1, 'filtered survivors');
  if (count() !== '1') throw new Error('Result count after bulk delete');
};
