'use strict';

function createPanelSelection(panel, reload, fetchIds) {
  const get = suffix => document.getElementById(panel + '-' + suffix);
  const list = get('list');
  const toggle = get('select-btn');
  const bar = get('selection-bar');
  const all = get('select-all-checkbox');
  const remove = get('delete-selected-btn');
  const removeAll = get('delete-all-btn');
  const notes = panel === 'notes';
  const selector = notes ? '.note-item[data-id]' : '.clip-item[data-id]';
  const selected = new Set();
  let active = false;
  let anchor = null;
  let pending = false;
  let total = null;
  let acrossPages = false;
  let revision = 0;

  function resetPages() {
    revision++;
    total = null;
    acrossPages = false;
    if (active) sync();
  }

  function cards() {
    return Array.from(list.querySelectorAll(selector));
  }

  function sync() {
    if (!active) return;
    const rows = cards();
    const visible = new Set(rows.map(row => row.dataset.id));
    if (!acrossPages) {
      for (const id of selected) if (!visible.has(id)) selected.delete(id);
    }
    if (!visible.has(anchor)) anchor = null;

    for (const row of rows) {
      let box = row.querySelector('.clip-item-checkbox');
      if (!box) {
        box = document.createElement('input');
        box.type = 'checkbox';
        box.className = 'clip-item-checkbox';
        box.tabIndex = -1;
        box.setAttribute('aria-label', window.i18n.t('btn.selectMode'));
        (notes ? row.querySelector('.note-item-header') : row).prepend(box);
      }
      box.checked = selected.has(row.dataset.id);
      row.classList.toggle('is-selected', box.checked);
    }

    const count = selected.size;
    const plural = count !== 1 && ['en', 'pt-BR'].includes(window.i18n.getLanguage());
    get('selected-count').textContent = window.i18n.t(
      plural ? 'selection.selectedCount_plural' : 'selection.selectedCount', { count });
    all.checked = count > 0 && count === (total ?? visible.size);
    all.indeterminate = count > 0 && !all.checked;
    all.disabled = removeAll.disabled = !visible.size || pending;
    remove.disabled = !count || pending;
  }

  function setActive(value) {
    revision++;
    acrossPages = false;
    active = value;
    selected.clear();
    anchor = null;
    toggle.classList.toggle('active', active);
    toggle.setAttribute('aria-pressed', String(active));
    bar.classList.toggle('hidden', !active);
    list.classList.toggle('selecting', active);
    if (active) sync();
    else {
      list.querySelectorAll('.clip-item-checkbox').forEach(box => box.remove());
      list.querySelectorAll('.is-selected').forEach(row => row.classList.remove('is-selected'));
    }
  }

  function select(row, range = false) {
    if (!active) setActive(true);
    revision++;
    const id = row.dataset.id;
    if (range && anchor) {
      const ids = cards().map(card => card.dataset.id);
      const a = ids.indexOf(anchor);
      const b = ids.indexOf(id);
      if (a >= 0 && b >= 0) {
        ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(key => selected.add(key));
      }
    } else {
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      anchor = id;
    }
    sync();
    row.focus({ preventScroll: true });
  }

  async function selectAll(checked) {
    const request = ++revision;
    selected.clear();
    anchor = null;
    acrossPages = false;
    const rows = cards();
    if (checked && fetchIds && rows.length && total > rows.length) {
      sync();
      all.disabled = true;
      try {
        // Freeze the matching IDs at selection time, including unloaded pages.
        const ids = await fetchIds();
        if (request !== revision) return;
        acrossPages = true;
        total = ids.length;
        ids.forEach(id => selected.add(String(id)));
      } catch (error) {
        if (request !== revision) return;
        Utils.showToast(window.i18n.t('toast.genericError'), 'error');
      }
    } else if (checked) {
      rows.forEach(row => selected.add(row.dataset.id));
    }
    sync();
  }

  async function deleteSelected(everything = false) {
    if (pending || !active || (!everything && !selected.size)) return;
    const request = ++revision;
    pending = true;
    try {
      sync();
      const ids = everything
        ? (fetchIds ? await fetchIds() : cards().map(row => Number(row.dataset.id)))
        : Array.from(selected, Number);
      if (request !== revision || !ids.length) return;
      const confirmed = await window.App.confirm(
        window.i18n.t(everything ? 'btn.deleteAll' : 'confirm.deleteSelectedTitle'),
        window.i18n.t(everything ? 'confirm.deleteAllMatching' : (notes ? 'confirm.deleteSelectedNotes' : 'confirm.deleteSelectedMsg'),
          { count: ids.length }), Utils.Icons.trash);
      if (!confirmed) return;
      const result = notes
        ? await window.api.deleteNotesBatch(ids)
        : await window.api.deleteClipboardItemsBatch(ids);
      if (!result?.success) throw new Error(result?.error);
      setActive(false);
      Utils.showToast(window.i18n.t(result.data.deleted === 1 ? 'toast.itemDeletedCount' : 'toast.itemsDeleted', { count: result.data.deleted }), 'info');
      await reload();
    } catch (error) {
      console.error('Batch delete failed', error);
      Utils.showToast(window.i18n.t('toast.genericError'), 'error');
    } finally {
      pending = false;
      sync();
    }
  }

  toggle.addEventListener('click', () => setActive(!active));
  get('cancel-selection-btn').addEventListener('click', () => setActive(false));
  all.addEventListener('change', () => selectAll(all.checked));
  remove.addEventListener('click', () => deleteSelected());
  removeAll.addEventListener('click', () => deleteSelected(true));

  // Capture before the card's own preview, paste and single-delete handlers.
  list.addEventListener('click', event => {
    const row = event.target.closest(selector);
    if (!row || (!active && !(event.ctrlKey || event.metaKey || event.shiftKey))) return;
    if (!active && event.target.closest('button')) return;
    event.stopPropagation();
    select(row, event.shiftKey);
  }, true);
  for (const type of ['dragstart', 'dblclick', 'contextmenu']) {
    list.addEventListener(type, event => {
      if (!active) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  document.addEventListener('keydown', event => {
    if (!active || !list.getClientRects().length || document.querySelector('.modal-overlay.active')) return;
    const row = event.target.closest(selector);
    if (event.key === 'Escape') setActive(false);
    else if (event.target.matches('input:not([type=checkbox]), textarea, select, [contenteditable]')) return;
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') selectAll(true);
    else if (event.key === 'Delete') {
      if (!event.repeat) deleteSelected();
    } else if (row && [' ', 'Enter'].includes(event.key)) {
      if (!event.repeat) select(row, event.shiftKey);
    } else if (!row || ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  return { sync, select, resetPages, setTotal(value) { total = value; } };
}
