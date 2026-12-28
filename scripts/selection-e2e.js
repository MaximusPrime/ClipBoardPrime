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
  if (notes) await window.NotesPanel.loadNotes();
  else await window.ClipboardPanel.loadHistory();
  check(!byId('clear-history-btn') && get('select-btn').classList.contains('danger'), 'trash action');
  check(get('selection-bar').querySelector('[data-i18n="btn.selectAll"]').textContent.trim(), 'select all label');
  check(rows().length === 4, 'initial rows ' + rows().length);
  const [first, second, third, last] = rows();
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
  check(byId('confirm-dialog').classList.contains('active'), 'confirmation');
  byId('confirm-cancel-btn').click();
  await Promise.resolve();
  check(rows().length === 4 && first.classList.contains('is-selected'), 'cancel');
  first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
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
  get('cancel-selection-btn').click();
  if (notes) {
    const card = rows()[0];
    card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    byId('context-menu').children[2].click();
    check(byId('note-editor-modal').classList.contains('active')
      && byId('note-edit-id').value === card.dataset.id, 'edit target');
    window.NotesPanel.closeEditorModal();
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
  get('select-btn').click();
  get('select-all-checkbox').click();
  await waitFor(() => get('selected-count').textContent.includes('55'), 'select across pages');
  get('list').querySelector('.clip-item').click();
  if (!get('selected-count').textContent.includes('54')) throw new Error('deselect one');
  get('delete-selected-btn').click();
  document.getElementById('confirm-ok-btn').click();
  await waitFor(() => get('list').querySelectorAll('.clip-item').length === 1, 'filtered survivors');
};
