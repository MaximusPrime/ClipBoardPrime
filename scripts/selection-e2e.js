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
  const sample = Number(rows()[0].dataset.id);
  const pin = notes ? window.api.togglePinNote : window.api.togglePinClipboard;
  const favorite = notes ? window.api.toggleFavoriteNote : window.api.toggleFavoriteClipboard;
  await pin(sample);
  await favorite(sample);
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
  first.querySelector('.eye-action-btn').click();
  await pause(220);
  const preview = document.querySelector(notes ? '.note-detail-dialog' : '.clipboard-quick-preview');
  check(Math.abs(preview.offsetHeight - innerHeight + 16) < 2 &&
    Math.abs(preview.offsetWidth - innerWidth + 16) < 2, 'short preview size ' +
    [preview.offsetWidth, preview.offsetHeight, innerWidth, innerHeight]);
  const expand = preview.querySelector(notes ? '#note-detail-expand-btn' : '[data-preview-expand]');
  expand.click();
  await pause(300);
  check(preview.offsetWidth === innerWidth && preview.offsetHeight === innerHeight, 'fullscreen size');
  expand.click();
  await pause(300);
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
  controller.setSearch('no-matching-record');
  for (let i = 0; i < 100 && !get('list').querySelector('.empty-state'); i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(!rows().length && get('delete-selected-btn').disabled, 'filtered selection');
  controller.setSearch('');
  for (let i = 0; i < 100 && rows().length !== 2; i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(rows().length === 2 && !get('list').querySelector('.is-selected'), 'stale selection');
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
};
