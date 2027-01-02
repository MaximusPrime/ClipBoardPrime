const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const db = require('../database/db');

function createDatabase() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'clipboard-prime-test-'));
  db.initialize(directory);
  return directory;
}

function cleanup(directory) {
  db.close();
  fs.rmSync(directory, { recursive: true, force: true });
}

test('hassas pano öğesi düzenlenirken gerçek karakter sayısını korur', () => {
  const directory = createDatabase();
  try {
    const item = db.addClipboardItem({
      content: 'ilk-değer',
      content_type: 'text',
      is_sensitive: 1,
    });
    const updated = db.updateClipboardItem(item.id, 'çok gizli değer');
    assert.equal(updated.char_count, 'çok gizli değer'.length);
  } finally {
    cleanup(directory);
  }
});

test('yedekten not favori ve sıralama alanlarını geri yükler', () => {
  const directory = createDatabase();
  try {
    const result = db.importAll({
      version: '1.0.0',
      data: {
        categories: [],
        clipboard_history: [],
        settings: [],
        notes: [{
          id: 42,
          title: 'Önemli not',
          content: 'İçerik',
          is_pinned: 1,
          is_favorite: 1,
          sort_order: 7,
          all_sort_order: 3,
          created_at: '2026-01-01T10:00:00.000Z',
          updated_at: '2026-01-02T10:00:00.000Z',
        }],
      },
    });

    assert.equal(result.notes, 1);
    const [note] = db.getNotes({ pinned: true });
    assert.equal(note.is_favorite, 1);
    assert.equal(note.sort_order, 7);
    assert.equal(note.all_sort_order, 3);
    assert.equal(note.category_id, db.getDefaultCategoryId());
  } finally {
    cleanup(directory);
  }
});

test('veri taşıma mevcut veritabanının üzerine yazmayı reddeder', () => {
  const directory = createDatabase();
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'clipboard-prime-target-'));
  fs.writeFileSync(path.join(target, 'clipboard-prime.db'), 'existing');
  try {
    assert.throws(
      () => db.changeLocation(target, directory),
      /mevcut bir ClipBoardPrime veritabanı/
    );
  } finally {
    cleanup(directory);
    fs.rmSync(target, { recursive: true, force: true });
  }
});

test('hassas mükerrerleri HMAC ile bulur ve rastgele şifreleme kullanır', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'clipboard-prime-crypto-'));
  const key = crypto.randomBytes(32);
  const encrypt = (text) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return `${iv.toString('hex')}.${encrypted.toString('hex')}.${cipher.getAuthTag().toString('hex')}`;
  };
  const decrypt = (value) => {
    const [iv, encrypted, tag] = value.split('.');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    return decipher.update(encrypted, 'hex', 'utf8') + decipher.final('utf8');
  };
  const fingerprint = (text) => crypto.createHmac('sha256', key).update(text).digest('hex');

  try {
    db.initialize(directory, '', { encrypt, decrypt, fingerprint });
    const first = db.addClipboardItem({
      content: 'aynı gizli değer',
      content_type: 'text',
      is_sensitive: 1,
    });
    const second = db.addClipboardItem({
      content: 'aynı gizli değer',
      content_type: 'text',
      is_sensitive: 1,
    });
    assert.equal(second.id, first.id);

    const Database = require('better-sqlite3');
    const rawDb = new Database(path.join(directory, 'clipboard-prime.db'), { readonly: true });
    const raw = rawDb.prepare('SELECT content, content_hash FROM clipboard_history WHERE id = ?').get(first.id);
    rawDb.close();
    assert.notEqual(raw.content, 'aynı gizli değer');
    assert.equal(raw.content_hash, fingerprint('aynı gizli değer'));
  } finally {
    cleanup(directory);
  }
});

test('eski clipboard-pro veritabanı adını ClipBoardPrime adına taşır', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'clipboard-prime-legacy-'));
  const legacyPath = path.join(directory, 'clipboard-pro.db');
  const primePath = path.join(directory, 'clipboard-prime.db');
  const Database = require('better-sqlite3');
  const legacyDb = new Database(legacyPath);
  legacyDb.exec('CREATE TABLE legacy_marker (value TEXT)');
  legacyDb.prepare('INSERT INTO legacy_marker (value) VALUES (?)').run('preserved');
  legacyDb.close();

  try {
    db.initialize(directory);
    assert.equal(fs.existsSync(legacyPath), false);
    assert.equal(fs.existsSync(primePath), true);
    const migratedDb = new Database(primePath, { readonly: true });
    const marker = migratedDb.prepare('SELECT value FROM legacy_marker').get();
    migratedDb.close();
    assert.equal(marker.value, 'preserved');
    assert.equal(db.getSetting('onboardingCompleted'), 'true');
  } finally {
    cleanup(directory);
  }
});

test('ilk kez oluşturulan veritabanında başlangıç sihirbazını etkinleştirir', () => {
  const directory = createDatabase();
  try {
    assert.equal(db.getSetting('onboardingCompleted'), 'false');
    db.saveSetting('onboardingCompleted', 'true');
    assert.equal(db.getSetting('onboardingCompleted'), 'true');
  } finally {
    cleanup(directory);
  }
});

test('özel not açılış filtresi ayarını kalıcı olarak saklar', () => {
  const directory = createDatabase();
  try {
    const [category] = db.getCategories();
    const value = `category:${category.id}`;
    db.saveSetting('notesOpenFilter', value);
    assert.equal(db.getSetting('notesOpenFilter'), value);
  } finally {
    cleanup(directory);
  }
});

test('pano hızlı işlem sırasını görünürlükten bağımsız saklar', () => {
  const directory = createDatabase();
  try {
    const order = '["delete","favorite","copy","pin","note"]';
    const visible = '["delete","copy","note"]';
    db.saveSetting('clipboardQuickActionOrder', order);
    db.saveSetting('clipboardQuickActions', visible);
    assert.equal(db.getSetting('clipboardQuickActionOrder'), order);
    assert.equal(db.getSetting('clipboardQuickActions'), visible);
  } finally {
    cleanup(directory);
  }
});

test('FTS5 araması birden çok kelimeyi ve kelime başlangıçlarını bulur', () => {
  const directory = createDatabase();
  try {
    db.addClipboardItem({
      content: 'Profesyonel geliştirme planı hazırlandı',
      content_type: 'text',
    });
    db.addClipboardItem({
      content: 'Alakasız kısa kayıt',
      content_type: 'text',
    });

    const result = db.getClipboardHistory({ search: 'prof geliştir' });
    assert.equal(result.total, 1);
    assert.match(result.items[0].content, /Profesyonel geliştirme/);
  } finally {
    cleanup(directory);
  }
});

test('FTS5 hassas pano öğelerini arama indeksine eklemez', () => {
  const directory = createDatabase();
  try {
    db.addClipboardItem({
      content: 'benzersizgizliifade',
      content_type: 'text',
      is_sensitive: 1,
    });

    const result = db.getClipboardHistory({ search: 'benzersizgizli' });
    assert.equal(result.total, 0);
  } finally {
    cleanup(directory);
  }
});

test('otomatik saklama süresi sabitleri ve tercihe göre favorileri korur', () => {
  const directory = createDatabase();
  try {
    const expired = db.addClipboardItem({ content: 'silinecek', content_type: 'text' });
    const pinned = db.addClipboardItem({ content: 'sabit kalacak', content_type: 'text' });
    const favorite = db.addClipboardItem({ content: 'favori kalacak', content_type: 'text' });
    db.togglePin(pinned.id);
    db.toggleFavorite(favorite.id);

    const Database = require('better-sqlite3');
    const rawDb = new Database(path.join(directory, 'clipboard-prime.db'));
    rawDb.prepare(`
      UPDATE clipboard_history
      SET created_at = datetime('now', 'localtime', '-10 days')
      WHERE id IN (?, ?, ?)
    `).run(expired.id, pinned.id, favorite.id);
    rawDb.close();

    db.saveSetting('retentionDays', '7');
    db.saveSetting('retentionKeepFavorites', 'true');
    assert.equal(db.cleanupExpiredHistory(), 1);
    assert.equal(db.getClipboardItemById(expired.id), null);
    assert.ok(db.getClipboardItemById(pinned.id));
    assert.ok(db.getClipboardItemById(favorite.id));

    db.saveSetting('retentionKeepFavorites', 'false');
    assert.equal(db.cleanupExpiredHistory(), 1);
    assert.equal(db.getClipboardItemById(favorite.id), null);
    assert.ok(db.getClipboardItemById(pinned.id));

    db.saveSetting('retentionKeepPinned', 'false');
    assert.equal(db.cleanupExpiredHistory(), 1);
    assert.equal(db.getClipboardItemById(pinned.id), null);
  } finally {
    cleanup(directory);
  }
});

test('gelişmiş pano filtrelerini FTS aramasıyla birlikte uygular', () => {
  const directory = createDatabase();
  try {
    const matching = db.addClipboardItem({
      content: `aranan ${'x'.repeat(1100)}`,
      content_type: 'text',
      source_app: 'Visual Studio Code',
    });
    const oldItem = db.addClipboardItem({
      content: `aranan ${'y'.repeat(1100)}`,
      content_type: 'text',
      source_app: 'Visual Studio Code',
    });
    db.addClipboardItem({
      content: 'aranan kısa kayıt',
      content_type: 'text',
      source_app: 'Notepad',
    });

    const Database = require('better-sqlite3');
    const rawDb = new Database(path.join(directory, 'clipboard-prime.db'));
    rawDb.prepare(`
      UPDATE clipboard_history
      SET created_at = datetime('now', 'localtime', '-40 days')
      WHERE id = ?
    `).run(oldItem.id);
    rawDb.close();

    const result = db.getClipboardHistory({
      search: 'aran',
      recentDays: 30,
      sourceApp: 'Studio',
      length: 'long',
      sensitive: 'no',
    });
    assert.equal(result.total, 1);
    assert.equal(result.items[0].id, matching.id);
  } finally {
    cleanup(directory);
  }
});

test('içerik türüne özel saklama süresi genel kuralı geçersiz kılar', () => {
  const directory = createDatabase();
  try {
    const image = db.addClipboardItem({ content: 'image-hash', content_type: 'image' });
    const text = db.addClipboardItem({ content: 'eski metin', content_type: 'text' });
    const Database = require('better-sqlite3');
    const rawDb = new Database(path.join(directory, 'clipboard-prime.db'));
    rawDb.prepare(`
      UPDATE clipboard_history
      SET created_at = datetime('now', 'localtime', '-10 days')
      WHERE id IN (?, ?)
    `).run(image.id, text.id);
    rawDb.close();

    db.saveSetting('retentionDays', '30');
    db.saveSetting('retentionTypeRules', '{"image":7}');
    assert.equal(db.cleanupExpiredHistory(), 1);
    assert.equal(db.getClipboardItemById(image.id), null);
    assert.ok(db.getClipboardItemById(text.id));
  } finally {
    cleanup(directory);
  }
});

test('toplu silme yalnızca seçilen kayıtları siler ve gerçek sayıyı döndürür', () => {
  const directory = createDatabase();
  try {
    for (const [add, remove, get] of [
      [db.addNote, db.deleteNotesBatch, db.getNoteById],
      [db.addClipboardItem, db.deleteClipboardItemsBatch, db.getClipboardItemById],
    ]) {
      const ids = ['bir', 'iki', 'üç'].map(content => add({ content, content_type: 'text' }).id);
      assert.equal(remove([ids[0], ids[2], ids[0]]), 2);
      assert.equal(remove(ids.slice(2)), 0);
      assert.ok(!get(ids[0]));
      assert.equal(get(ids[1]).content, 'iki');
      assert.ok(!get(ids[2]));
    }
  } finally {
    cleanup(directory);
  }
});

test('Genel sıralamadan bağımsız seçilir ve açıkça belirtilen kategori korunur', () => {
  const directory = createDatabase();
  try {
    const general = db.getCategories().find(cat => cat.name === 'Genel');
    const github = db.addCategory({ name: 'GitHub', sort_order: -1 });
    assert.equal(db.getCategories()[0].id, github.id);
    assert.equal(db.addNote({ content: 'yeni' }).category_id, general.id);
    assert.equal(db.addNote({ content: 'özel', category_id: github.id }).category_id, github.id);
    assert.equal(db.getDefaultCategoryId(general.id), github.id);
  } finally {
    cleanup(directory);
  }
});

test('filtreli toplu seçim sayfa sınırını aşar ve sonradan eklenenleri silmez', () => {
  const directory = createDatabase();
  try {
    for (let i = 0; i < 55; i++) db.addClipboardItem({ content: 'batch ' + i, content_type: 'text' });
    const other = db.addClipboardItem({ content: 'other', content_type: 'text' });
    const { ids } = db.getClipboardHistory({ search: 'batch', idsOnly: true });
    assert.equal(ids.length, 55);
    const later = db.addClipboardItem({ content: 'batch later', content_type: 'text' });
    assert.equal(db.deleteClipboardItemsBatch(ids), 55);
    assert.ok(db.getClipboardItemById(later.id));
    assert.ok(db.getClipboardItemById(other.id));
  } finally {
    cleanup(directory);
  }
});

test('geçmiş sınırı yalnızca gerçekten kaldırılan görselin dosyasını siler', () => {
  const directory = createDatabase();
  try {
    db.saveSetting('maxHistory', '2');
    const pinned = db.addClipboardItem({ content: 'sabit', content_type: 'text' });
    db.togglePin(pinned.id);
    const oldest = db.addClipboardItem({ content: 'önce', content_type: 'text' });
    const file = path.join(directory, 'sample.png');
    fs.writeFileSync(file, 'fixture');
    const image = db.addClipboardItem({ content: 'resim', content_type: 'image', image_path: file });
    db.addClipboardItem({ content: 'sonra', content_type: 'text' });
    assert.equal(db.getClipboardItemById(oldest.id), null);
    assert.equal(db.getClipboardItemById(image.id).image_path, file);
    assert.ok(fs.existsSync(file));
    db.addClipboardItem({ content: 'en son', content_type: 'text' });
    assert.equal(db.getClipboardItemById(image.id), null);
    assert.ok(!fs.existsSync(file));
    assert.ok(db.getClipboardItemById(pinned.id).is_pinned);
  } finally {
    cleanup(directory);
  }
});

test('not düzenleme, filtreler, kategori silme ve tercihler yeniden açıldığında korunur', () => {
  const directory = createDatabase();
  try {
    const category = db.addCategory({ name: 'Proje' });
    const note = db.addNote({ category_id: category.id, content: 'taslak' });
    db.updateNote({ ...note, title: 'Sürüm', content: 'güncel' });
    db.togglePinNote(note.id);
    db.toggleFavoriteNote(note.id);
    const filter = { search: 'güncel', pinned: true, favorite: true };
    assert.equal(db.getNotes({ ...filter, category_id: category.id })[0].id, note.id);
    db.deleteCategory(category.id);
    db.saveSetting('theme', 'light');
    db.saveSetting('windowBounds', JSON.stringify({ width: 623, height: 731 }));
    db.close();
    db.initialize(directory);
    assert.equal(db.getSetting('theme'), 'light');
    assert.equal(JSON.parse(db.getSetting('windowBounds')).width, 623);
    const [saved] = db.getNotes(filter);
    assert.equal(saved.title, 'Sürüm');
    assert.equal(saved.category_id, db.getDefaultCategoryId());
    assert.ok(db.deleteNote(saved.id));
    assert.equal(db.getNotes(filter).length, 0);
  } finally {
    cleanup(directory);
  }
});

test('Tümü ve kategori sıraları yeniden açıldığında birbirinden bağımsız kalır', () => {
  const directory = createDatabase();
  try {
    const category_id = db.getDefaultCategoryId();
    const ids = ['A', 'B', 'C'].map(title => db.addNote({ title, content: title, category_id }).id);
    const order = indices => indices.map((i, rank) => ({ id: ids[i], sort_order: rank + 1 }));
    db.reorderNotes(order([1, 2, 0]), true);
    db.reorderNotes(order([0, 2, 1]));
    db.close();
    db.initialize(directory);
    assert.equal(db.getNotes().map(n => n.title).join(''), 'BCA');
    assert.equal(db.getNotes({ category_id }).map(n => n.title).join(''), 'ACB');
  } finally {
    cleanup(directory);
  }
});

test('batch protection rechecks flags and rolls back stale selections', () => {
  const directory = createDatabase();
  try {
    const ids = ['A', 'B'].map(content => db.addNote({ content }).id);
    db.togglePinNote(ids[0]);
    db.toggleFavoriteNote(ids[0]);
    const preview = db.previewBatch('notes', ids);
    assert.deepEqual(preview.find(item => item.id === ids[0]), { id: ids[0], is_pinned: 1, is_favorite: 1 });
    assert.throws(() => db.deleteWithUndo('notes', ids, { keepPinned: false }), /Selection changed/);
    assert.ok(db.getNoteById(ids[1]));
    const batch = db.deleteWithUndo('notes', ids, { keepPinned: false, keepFavorites: false });
    assert.equal(batch.deleted, 2);
    assert.equal(db.undoBatch(batch.token), 2);
    assert.equal(db.getNoteById(ids[0]).is_pinned, 1);
    assert.equal(db.getNoteById(ids[0]).is_favorite, 1);
    assert.throws(() => db.undoBatch(batch.token), /expired/);
  } finally {
    cleanup(directory);
  }
});

test('image cleanup waits ten seconds and respects undo', t => {
  const directory = createDatabase();
  try {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
    const image = path.join(directory, 'undo.png');
    fs.writeFileSync(image, 'test');
    const clip = db.addClipboardItem({ content: 'undo', content_type: 'image', image_path: image });
    const first = db.deleteWithUndo('clipboard', [clip.id]);
    t.mock.timers.tick(9999);
    assert.ok(fs.existsSync(image));
    db.undoBatch(first.token);
    t.mock.timers.tick(1);
    assert.equal(db.getClipboardItemById(clip.id).image_path, image);
    assert.ok(fs.existsSync(image));
    const second = db.deleteWithUndo('clipboard', [clip.id]);
    t.mock.timers.tick(10000);
    assert.throws(() => db.undoBatch(second.token), /expired/);
    assert.ok(!fs.existsSync(image));
  } finally {
    cleanup(directory);
  }
});

test('filtered totals distinguish all records, matching records and the loaded page', () => {
  const directory = createDatabase();
  try {
    for (let i = 0; i < 5; i++) {
      db.addClipboardItem({ content: 'entry ' + i, content_type: i < 3 ? 'text' : 'url' });
    }
    const page = db.getClipboardHistory({ type: 'text', limit: 2 });
    assert.deepEqual([page.overall, page.total, page.items.length], [5, 3, 2]);
    const empty = db.getClipboardHistory({ pinned: true });
    assert.deepEqual([empty.overall, empty.total], [5, 0]);
    const category = db.getDefaultCategoryId();
    db.addNote({ title: 'alpha', content: 'one', category_id: category });
    db.addNote({ title: 'beta', content: 'two', category_id: category });
    const subset = db.getNotes({ category_id: category, search: 'alpha' }, true);
    assert.deepEqual([subset.overall, subset.notes.length], [2, 1]);
  } finally {
    cleanup(directory);
  }
});
