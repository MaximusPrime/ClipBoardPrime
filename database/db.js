const { htmlToPlainText } = require('../lib/content-utils');
/**
 * ClipBoardPrime — Veritabanı Modülü
 * ====================================
 * better-sqlite3 kullanarak senkron SQLite işlemleri.
 * WAL modu, prepared statements ve tam CRUD desteği.
 */

const { randomUUID } = require('node:crypto');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let db = null;
let dbPath = null;

// Şifreleme / Çözme placeholders (Main process'ten enjekte edilir)
let encryptFn = (text) => text;
let decryptFn = (text) => text;
let fingerprintFn = (text) => text;

// Şifreleme seçeneklerini sakla — changeLocation sonrası initialize'de tekrar kullanılır
let currentDbOptions = {};

// ─── Prepared Statement Cache ────────────────────────────────
// addClipboardItem'da her çağrıda db.prepare() yapmak yerine önbelleğe alıyoruz.
// DB yeniden açıldığında (changeLocation) null'a sıfırlanır ve otomatik yenilenir.
let _stmtInsertClip = null;
let _stmtCheckClipText = null;
let _stmtCheckClipHash = null;
let _stmtCheckClipImage = null;
let _stmtUpdateClipTime = null;
let _stmtGetClipById = null;

function _invalidateStatements() {
  _stmtInsertClip = null;
  _stmtCheckClipText = null;
  _stmtCheckClipHash = null;
  _stmtCheckClipImage = null;
  _stmtUpdateClipTime = null;
  _stmtGetClipById = null;
}

// ─── Varsayılan Ayarlar ──────────────────────────────────────
const DEFAULT_SETTINGS = {
  theme: 'dark',
  maxHistory: '0',
  pollingInterval: '500',
  clipboardMonitoring: 'true',
  startWithWindows: 'false',
  dataLocation: '',
  globalShortcut: 'Ctrl+Shift+V',
  notesGlobalShortcut: 'Ctrl+Shift+N',
  showPreview: 'true',
  detectSensitive: 'true',
  blurToTray: 'false',
  clearSearchOnHide: 'true',
  clearNotesSearchOnHide: 'true',
  hideAfterPaste: 'true',
  windowOpenPosition: 'remember',
  cursorWindowProfile: 'compact',
  clipboardOpenFilter: 'preserve',
  notesOpenFilter: 'preserve',
  clipboardFilterOrder: '["all","pinned","favorites","text","image","url","email","code"]',
  notesFilterOrder: '["all","pinned","favorites"]',
  clipboardQuickActions: '["copy","pin","favorite","note","delete"]',
  clipboardQuickActionOrder: '["copy","pin","favorite","note","delete"]',
  workspaceMode: 'clipboard',
  workspaceOpenMode: 'last',
  spaceKeyAction: 'copy',
  hoverPreviewEnabled: 'false',
  hoverPreviewDelay: '500',
  // Legacy (tek toggle) — yeni ayrı ayarlara migrate edilir
  expandedClickOpensModal: 'true',
  clipboardClickOpensPreview: 'true',
  noteContentClickOpensModal: 'true',
  clipboardDoubleClickPaste: 'true',
  noteDoubleClickOpensModal: 'false',
  clipboardMiddleClickClose: 'true',
  noteMiddleClickClose: 'true',
  interactionSettingsMigrated: 'false',
  showKeyboardHelp: 'true',
  retentionDays: '0',
  retentionKeepPinned: 'true',
  alwaysAdmin: 'false',
  clipboardRememberPosition: 'true',
  notesRememberPosition: 'true',
  notesQuickActions: '["copy","edit","favorite","pin","delete"]',
  notesQuickActionOrder: '["copy","edit","favorite","pin","delete"]',
  retentionKeepFavorites: 'true',
  retentionTypeRules: '{}',
  onboardingCompleted: 'false',
};

let ftsAvailable = false;

// ─── Varsayılan Kategoriler ──────────────────────────────────
const DEFAULT_CATEGORIES = [
  { name: 'Genel', icon: 'folder', color: '#2563eb', sort_order: 0 },
  { name: 'İş', icon: 'briefcase', color: '#f59e0b', sort_order: 1 },
  { name: 'Kod', icon: 'code', color: '#10b981', sort_order: 2 },
  { name: 'Kişisel', icon: 'user', color: '#8b5cf6', sort_order: 3 },
];

// ═══════════════════════════════════════════════════════════════
// Başlatma & Bağlantı
// ═══════════════════════════════════════════════════════════════

/**
 * Veritabanını başlatır.
 * @param {string} userDataPath - Electron app.getPath('userData') değeri
 * @param {string} [customLocation] - Kullanıcının seçtiği özel veri konumu
 * @param {Object} [options] - Şifreleme/çözme fonksiyonları { encrypt, decrypt }
 */
function initialize(userDataPath, customLocation, options = {}) {
  // Seçenekleri sakla — changeLocation sonraki initialize çağrısı için kullanır
  if (options && typeof options.encrypt === 'function') {
    encryptFn = options.encrypt;
    currentDbOptions = options;
  }
  if (options && typeof options.decrypt === 'function') {
    decryptFn = options.decrypt;
  }
  if (options && typeof options.fingerprint === 'function') {
    fingerprintFn = options.fingerprint;
  }
  // Prepared statement cache'i temizle (yeni DB bağlantısı için)
  _invalidateStatements();
  try {
    // Veritabanı konumunu belirle
    const baseDir = customLocation && customLocation.length > 0
      ? customLocation
      : userDataPath;

    // Klasör yoksa oluştur
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }

    const legacyDbPath = path.join(baseDir, 'clipboard-pro.db');
    dbPath = path.join(baseDir, 'clipboard-prime.db');
    const isExistingInstallation = fs.existsSync(dbPath) || fs.existsSync(legacyDbPath);
    // Background jobs share the initialized database. Never migrate, reseed
    // categories or rebuild the search index while the UI is using it.
    if (!options.existingOnly) migrateLegacyDatabaseFiles(legacyDbPath, dbPath);
    db = new Database(dbPath, { fileMustExist: Boolean(options.existingOnly) });

    // Performans ayarları
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
    db.pragma('foreign_keys = ON');
    db.pragma('cache_size = -8000'); // 8MB cache

    if (options.existingOnly) {
      ftsAvailable = Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'clipboard_history_fts'").get());
      return true;
    }

    // Tabloları oluştur
    createTables();
    const hadOnboardingSetting = !!db.prepare(
      "SELECT 1 FROM settings WHERE key = 'onboardingCompleted'"
    ).get();

    migrateNoteIsFavorite();
    db.transaction(migrateNoteSortOrder)();
    migrateClipboardContentHash();
    initializeClipboardFts();

    // Migrasyon: Eski emoji kategorilerini temizle
    migrateCategoryIcons();

    // Migrasyon: Eski metin formatındaki URL'leri 'url' tipine dönüştür
    migrateExistingUrls();

    // Varsayılan verileri ekle
    seedDefaults();

    // Notlar kategorisiz olamaz — null category_id varsayılan kategoriye taşınır
    migrateNotesRequireCategory();
    if (isExistingInstallation && !hadOnboardingSetting) {
      saveSetting('onboardingCompleted', 'true');
    }

    return true;
  } catch (err) {
    console.error('Veritabanı başlatma hatası:', err);
    throw err;
  }
}

/**
 * Tabloları oluşturur.
 */
function createTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clipboard_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT NOT NULL,
      content_type TEXT DEFAULT 'text',
      preview TEXT,
      image_path TEXT,
      is_pinned INTEGER DEFAULT 0,
      is_favorite INTEGER DEFAULT 0,
      is_sensitive INTEGER DEFAULT 0,
      source_app TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      char_count INTEGER DEFAULT 0,
      content_hash TEXT
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category_id INTEGER,
      color TEXT DEFAULT '#3b82f6',
      is_pinned INTEGER DEFAULT 0,
      is_favorite INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT DEFAULT '#6366f1',
      icon TEXT DEFAULT '📁',
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- İndeksler
    -- Match both sort keys so equal timestamps do not need a temporary sort.
    CREATE INDEX IF NOT EXISTS idx_clipboard_history_order ON clipboard_history(created_at DESC, id DESC);
    DROP INDEX IF EXISTS idx_clipboard_created_at;
    CREATE INDEX IF NOT EXISTS idx_clipboard_content_type ON clipboard_history(content_type);
    CREATE INDEX IF NOT EXISTS idx_clipboard_is_pinned ON clipboard_history(is_pinned);
    CREATE INDEX IF NOT EXISTS idx_clipboard_is_favorite ON clipboard_history(is_favorite);
    CREATE INDEX IF NOT EXISTS idx_clipboard_content_hash ON clipboard_history(content_hash);
    CREATE INDEX IF NOT EXISTS idx_notes_category_id ON notes(category_id);
    CREATE INDEX IF NOT EXISTS idx_notes_is_pinned ON notes(is_pinned);
    CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes(updated_at DESC);
  `);
}

/**
 * Notes tablosuna sort_order kolonu ekler (migration).
 */
function migrateNoteSortOrder() {
  try {
    const columns = db.pragma('table_info(notes)');
    if (!columns.some(c => c.name === 'all_sort_order')) {
      db.exec('ALTER TABLE notes ADD COLUMN all_sort_order INTEGER NOT NULL DEFAULT 0');
    }
    const hasSortOrder = columns.some(c => c.name === 'sort_order');
    if (!hasSortOrder) {
      db.exec('ALTER TABLE notes ADD COLUMN sort_order INTEGER DEFAULT 0');
    }
    // Preserve the previous visible order once, then let each list evolve independently.
    for (const flag of ['pinned', 'favorite']) {
      const column = flag + '_sort_order';
      if (columns.some(c => c.name === column)) continue;
      db.exec(`ALTER TABLE notes ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
      db.exec(`UPDATE notes SET ${column} = sort_order WHERE is_${flag} = 1 AND sort_order <> 0`);
    }
  } catch (err) {
    console.error('Notes sort_order migration hatası:', err);
    throw err;
  }
}

/**
 * Notes tablosuna is_favorite kolonu ekler (migration).
 */
function migrateNoteIsFavorite() {
  try {
    const columns = db.pragma('table_info(notes)');
    const hasIsFavorite = columns.some(c => c.name === 'is_favorite');
    if (!hasIsFavorite) {
      db.exec('ALTER TABLE notes ADD COLUMN is_favorite INTEGER DEFAULT 0');
      db.exec('CREATE INDEX IF NOT EXISTS idx_notes_is_favorite ON notes(is_favorite)');
    }
  } catch (err) {
    console.error('Notes is_favorite migration hatası:', err);
    throw err;
  }
}

/**
 * Varsayılan ayarları ve kategorileri ekler (yoksa).
 */
function seedDefaults() {
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  const insertSettingMany = db.transaction(() => {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      insertSetting.run(key, value);
    }
  });
  insertSettingMany();

  const insertCategory = db.prepare(
    'INSERT OR IGNORE INTO categories (name, icon, color, sort_order) VALUES (?, ?, ?, ?)'
  );
  const insertCategoryMany = db.transaction(() => {
    for (const cat of DEFAULT_CATEGORIES) {
      insertCategory.run(cat.name, cat.icon, cat.color, cat.sort_order);
    }
  });
  insertCategoryMany();
}

/**
 * Eski emoji kategorilerini premium ikon isimlerine taşır.
 */
function migrateCategoryIcons() {
  try {
    const updateIcon = db.prepare("UPDATE categories SET icon = ? WHERE icon = ?");
    db.transaction(() => {
      updateIcon.run('folder', '📁');
      updateIcon.run('briefcase', '💼');
      updateIcon.run('code', '💻');
      updateIcon.run('user', '🏠');
    })();
    
    // Gri renkte kalmış varsayılan kategorileri premium renklere taşı
    const updateCatColor = db.prepare("UPDATE categories SET color = ? WHERE name = ? AND color = '#6b7280'");
    db.transaction(() => {
      updateCatColor.run('#2563eb', 'Genel');
      updateCatColor.run('#f59e0b', 'İş');
      updateCatColor.run('#10b981', 'Kod');
      updateCatColor.run('#8b5cf6', 'Kişisel');
    })();
  } catch (err) {
    console.error('Kategori ikon migrasyon hatası:', err);
    throw err;
  }
}

/**
 * Eski metin olarak kaydedilmiş URL'leri 'url' tipine dönüştürür.
 */
function migrateExistingUrls() {
  try {
    db.exec(`
      UPDATE clipboard_history 
      SET content_type = 'url' 
      WHERE content_type = 'text' 
        AND (content LIKE 'http://%' OR content LIKE 'https://%' OR content LIKE 'www.%')
    `);
  } catch (err) {
    console.error('URL migrasyon hatası:', err);
    throw err;
  }
}

/**
 * Veritabanı bağlantısını kapatır.
 */
function close() {
  if (db) {
    try {
      for (const batch of pendingDeletes.values()) batch.expire();
      db.close();
      db = null;
    } catch (err) {
      console.error('Veritabanı kapatma hatası:', err);
    }
  }
}

/**
 * Veritabanının aktif olup olmadığını kontrol eder.
 */
function isReady() {
  return db !== null && db.open;
}

// ═══════════════════════════════════════════════════════════════
// Clipboard History CRUD
// ═══════════════════════════════════════════════════════════════

/**
 * Yeni clipboard öğesi ekler.
 * @param {Object} item - { content, content_type, preview, image_path, is_sensitive, source_app, char_count }
 * @returns {Object} Eklenen öğe (id dahil)
 */
function addClipboardItem(item) {
  // Nesneyi klonlayıp şifreleme uygulayalım
  const dbItem = { ...item };
  if (dbItem.is_sensitive && dbItem.content_type !== 'image' && dbItem.content) {
    dbItem.content_hash = fingerprintFn(dbItem.content);
    dbItem.content = encryptFn(dbItem.content);
    if (dbItem.preview) {
      dbItem.preview = encryptFn(dbItem.preview);
    }
  }

  // Mükerrerlik Kontrolü — önbelleklenmiş prepared statements kullan
  if (!_stmtCheckClipImage) {
    _stmtCheckClipImage = db.prepare('SELECT id FROM clipboard_history WHERE image_path = ?');
  }
  if (!_stmtCheckClipText) {
    _stmtCheckClipText = db.prepare('SELECT id FROM clipboard_history WHERE content = ? AND content_type = ?');
  }
  if (!_stmtCheckClipHash) {
    _stmtCheckClipHash = db.prepare('SELECT id FROM clipboard_history WHERE content_hash = ? AND content_type = ?');
  }
  if (!_stmtUpdateClipTime) {
    _stmtUpdateClipTime = db.prepare("UPDATE clipboard_history SET created_at = datetime('now','localtime') WHERE id = ?");
  }
  if (!_stmtGetClipById) {
    _stmtGetClipById = db.prepare('SELECT * FROM clipboard_history WHERE id = ?');
  }

  let existing = null;
  if (dbItem.content_type === 'image') {
    // Prefer content hash so the same screenshot is not re-saved under a new path
    if (dbItem.content_hash) {
      existing = _stmtCheckClipHash.get(dbItem.content_hash, 'image');
    }
    if (!existing && dbItem.image_path) {
      existing = _stmtCheckClipImage.get(dbItem.image_path);
    }
  } else {
    existing = dbItem.content_hash
      ? _stmtCheckClipHash.get(dbItem.content_hash, dbItem.content_type || 'text')
      : _stmtCheckClipText.get(dbItem.content, dbItem.content_type || 'text');
  }

  if (existing) {
    _stmtUpdateClipTime.run(existing.id);
    return getClipboardItemById(existing.id);
  }

  if (!_stmtInsertClip) {
    _stmtInsertClip = db.prepare(`
      INSERT INTO clipboard_history (content, content_type, preview, image_path, is_sensitive, source_app, char_count, content_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
  }
  const stmt = _stmtInsertClip;

  let preview = dbItem.preview || (
    dbItem.content_type === 'text'
      ? dbItem.content.substring(0, 200)
      : dbItem.content_type === 'html'
        ? htmlToPlainText(dbItem.content).substring(0, 200)
        : ''
  );

  // Eğer preview otomatik oluşturulduysa ve veri hassassa o da şifrelenmeli
  if (dbItem.is_sensitive && dbItem.content_type !== 'image' && !dbItem.preview) {
    const plainPreview = item.content_type === 'text'
      ? item.content.substring(0, 200)
      : item.content_type === 'html'
        ? htmlToPlainText(item.content).substring(0, 200)
        : '';
    preview = encryptFn(plainPreview);
  }

  const result = stmt.run(
    dbItem.content,
    dbItem.content_type || 'text',
    preview,
    dbItem.image_path || null,
    dbItem.is_sensitive || 0,
    dbItem.source_app || null,
    dbItem.char_count || (item.content ? item.content.length : 0),
    dbItem.content_hash || null
  );

  // maxHistory kontrolü
  enforceMaxHistory();

  return getClipboardItemById(result.lastInsertRowid);
}

/**
 * Tek bir clipboard öğesini id ile getirir.
 */
function getClipboardItemById(id) {
  const stmt = db.prepare('SELECT * FROM clipboard_history WHERE id = ?');
  const item = stmt.get(id) || null;
  
  if (item && item.is_sensitive && item.content_type !== 'image') {
    item.content = decryptFn(item.content);
    if (item.preview) {
      item.preview = decryptFn(item.preview);
    }
  }
  return item;
}

/**
 * Clipboard geçmişini sayfalama, filtreleme ve arama ile getirir.
 * @param {Object} params - { page, limit, search, type, pinned, favorite }
 * @returns {Object} { items: [], total: number, page, limit }
 */
function getClipboardHistory(params = {}) {
  const page = Math.max(1, parseInt(params.page) || 1);
  const limit = Math.max(1, Math.min(200, parseInt(params.limit) || 50));
  const offset = (page - 1) * limit;

  let whereClauses = [];
  let queryParams = [];
  let tableSQL = 'clipboard_history AS ch';

  // Arama filtresi
  if (params.search && params.search.trim().length > 0) {
    const keyword = params.search.trim();
    if (ftsAvailable) {
      tableSQL += ' JOIN clipboard_history_fts ON clipboard_history_fts.rowid = ch.id';
      whereClauses.push('clipboard_history_fts MATCH ?');
      queryParams.push(toFtsQuery(keyword));
    } else {
      whereClauses.push('(ch.content LIKE ? OR ch.preview LIKE ?)');
      const searchTerm = `%${keyword}%`;
      queryParams.push(searchTerm, searchTerm);
    }
  }

  // Tür filtresi
  if (params.type && params.type !== 'all') {
    whereClauses.push('ch.content_type = ?');
    queryParams.push(params.type);
  }

  // Pinned filtresi
  if (params.pinned !== undefined && params.pinned !== null) {
    whereClauses.push('ch.is_pinned = ?');
    queryParams.push(params.pinned ? 1 : 0);
  }

  // Favorite filtresi
  if (params.favorite !== undefined && params.favorite !== null) {
    whereClauses.push('ch.is_favorite = ?');
    queryParams.push(params.favorite ? 1 : 0);
  }

  const recentDays = Math.max(0, Math.min(3650, parseInt(params.recentDays, 10) || 0));
  if (recentDays > 0) {
    whereClauses.push("ch.created_at >= datetime('now', 'localtime', ?)");
    queryParams.push(`-${recentDays} days`);
  }

  if (params.length === 'short') {
    whereClauses.push('ch.char_count < 100');
  } else if (params.length === 'medium') {
    whereClauses.push('ch.char_count BETWEEN 100 AND 999');
  } else if (params.length === 'long') {
    whereClauses.push('ch.char_count >= 1000');
  }

  if (params.sensitive === 'yes') {
    whereClauses.push('ch.is_sensitive = 1');
  } else if (params.sensitive === 'no') {
    whereClauses.push('ch.is_sensitive = 0');
  }

  const whereSQL = whereClauses.length > 0
    ? 'WHERE ' + whereClauses.join(' AND ')
    : '';

  if (params.idsOnly === true) {
    const ids = db.prepare(`SELECT ch.id FROM ${tableSQL} ${whereSQL}`).pluck().all(...queryParams);
    return { ids };
  }

  // Toplam sayı
  const overall = whereSQL ? ', (SELECT COUNT(*) FROM clipboard_history) AS overall' : '';
  const countStmt = db.prepare(`SELECT COUNT(*) AS total${overall} FROM ${tableSQL} ${whereSQL}`);
  const counts = countStmt.get(...queryParams);

  // Öğeler — pinned öğeler her zaman üstte
  const orderClause = params.pinned
    ? 'ORDER BY ch.is_pinned DESC, ch.created_at DESC, ch.id DESC'
    : 'ORDER BY ch.created_at DESC, ch.id DESC';
  
  const itemsStmt = db.prepare(`
    SELECT ch.* FROM ${tableSQL} ${whereSQL}
    ${orderClause}
    LIMIT ? OFFSET ?
  `);
  const items = itemsStmt.all(...queryParams, limit, offset);

  // Hassas verileri çözmeyelim, renderer'a göndermemek için content'i null yapıp preview'u maskeleyelim
  items.forEach(item => {
    if (item.is_sensitive && item.content_type !== 'image') {
      item.content = null;
      item.preview = '•••••••••••• (Hassas Veri)';
    }
  });

  return { items, total: counts.total, overall: counts.overall ?? counts.total, page, limit };
}

function toFtsQuery(value) {
  const tokens = String(value)
    .split(/\s+/)
    .map((token) => token.replace(/"/g, '""').trim())
    .filter(Boolean);
  if (tokens.length === 0) return '""';
  return tokens.map((token) => `"${token}"*`).join(' AND ');
}

/**
 * Clipboard öğesini günceller (düzenler).
 * @param {number} id - Güncellenecek öğenin ID'si
 * @param {string} content - Yeni içerik
 * @returns {Object} Güncellenmiş öğe
 */
/**
 * Marks a clipboard item as recently used without rewriting content.
 * Used after paste so history order updates without creating duplicates.
 */
function touchClipboardItem(id) {
  if (!db) return null;
  if (!_stmtUpdateClipTime) {
    _stmtUpdateClipTime = db.prepare("UPDATE clipboard_history SET created_at = datetime('now','localtime') WHERE id = ?");
  }
  const result = _stmtUpdateClipTime.run(id);
  if (!result.changes) return null;
  return getClipboardItemById(id);
}

function updateClipboardItem(id, content) {
  const item = getClipboardItemById(id);
  if (!item) {
    throw new Error('Öğe bulunamadı');
  }

  let dbContent = content || '';
  let preview = '';

  if (item.content_type === 'image') throw new Error('Görsel metin olarak düzenlenemez.');
  if (item.content_type !== 'html') {
    preview = dbContent.substring(0, 200);
  } else if (item.content_type === 'html') {
    preview = htmlToPlainText(dbContent).substring(0, 200);
  }

  if (item.is_sensitive && item.content_type !== 'image') {
    dbContent = encryptFn(dbContent);
    preview = encryptFn(preview);
  }

  const charCount = content ? content.length : 0;

  const stmt = db.prepare(`
    UPDATE clipboard_history 
    SET content = ?, preview = ?, char_count = ?, content_hash = ?, created_at = datetime('now','localtime')
    WHERE id = ?
  `);
  stmt.run(
    dbContent,
    preview,
    charCount,
    item.is_sensitive && item.content_type !== 'image' ? fingerprintFn(content) : null,
    id
  );

  return getClipboardItemById(id);
}

/**
 * Clipboard öğesini siler.
 */
function deleteClipboardItem(id) {
  const item = getClipboardItemById(id);
  const stmt = db.prepare('DELETE FROM clipboard_history WHERE id = ?');
  const result = stmt.run(id);

  // DB kaydı başarıyla silindikten sonra ilişkili dosyayı temizle.
  if (result.changes > 0 && item && item.image_path) {
    try {
      if (fs.existsSync(item.image_path)) {
        fs.unlinkSync(item.image_path);
      }
    } catch (err) {
      console.error('Görsel dosya silme hatası:', err);
    }
  }

  return result.changes > 0;
}

/**
 * Birden fazla clipboard öğesini toplu olarak siler.
 */
function deleteClipboardItemsBatch(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const deleteStmt = db.prepare('DELETE FROM clipboard_history WHERE id = ? RETURNING image_path');
  let deletedCount = 0;
  const images = [];
  db.transaction(() => {
    for (const id of ids) {
      const item = deleteStmt.get(id);
      if (item) {
        deletedCount++;
        if (item.image_path) images.push(item.image_path);
      }
    }
  })();

  // Only remove files after SQLite commits the entire batch.
  for (const file of images) {
    try {
      fs.rmSync(file, { force: true });
    } catch (err) {
      console.error('Görsel dosya silme hatası:', err);
    }
  }
  return deletedCount;
}

/**
 * Creates and rebuilds the FTS5 index. Sensitive content is never indexed.
 */
function initializeClipboardFts() {
  try {
    db.transaction(() => db.exec(`
      DROP TRIGGER IF EXISTS clipboard_history_fts_ai;
      DROP TRIGGER IF EXISTS clipboard_history_fts_ad;
      DROP TRIGGER IF EXISTS clipboard_history_fts_au;
      DROP TABLE IF EXISTS clipboard_history_fts;

      CREATE VIRTUAL TABLE clipboard_history_fts USING fts5(
        content,
        preview,
        content_type,
        content='clipboard_history',
        content_rowid='id',
        tokenize='unicode61 remove_diacritics 2'
      );

      CREATE TRIGGER IF NOT EXISTS clipboard_history_fts_ai
      AFTER INSERT ON clipboard_history
      WHEN new.is_sensitive = 0
      BEGIN
        INSERT INTO clipboard_history_fts(rowid, content, preview, content_type)
        VALUES (new.id, new.content, COALESCE(new.preview, ''), new.content_type);
      END;

      CREATE TRIGGER IF NOT EXISTS clipboard_history_fts_ad
      AFTER DELETE ON clipboard_history
      WHEN old.is_sensitive = 0
      BEGIN
        INSERT INTO clipboard_history_fts(
          clipboard_history_fts, rowid, content, preview, content_type
        ) VALUES (
          'delete', old.id, old.content, COALESCE(old.preview, ''), old.content_type
        );
      END;

      CREATE TRIGGER IF NOT EXISTS clipboard_history_fts_au
      AFTER UPDATE ON clipboard_history
      BEGIN
        INSERT INTO clipboard_history_fts(
          clipboard_history_fts, rowid, content, preview, content_type
        )
        SELECT 'delete', old.id, old.content, COALESCE(old.preview, ''), old.content_type
        WHERE old.is_sensitive = 0;

        INSERT INTO clipboard_history_fts(rowid, content, preview, content_type)
        SELECT new.id, new.content, COALESCE(new.preview, ''), new.content_type
        WHERE new.is_sensitive = 0;
      END;

      INSERT INTO clipboard_history_fts(rowid, content, preview, content_type)
      SELECT id, content, COALESCE(preview, ''), content_type
      FROM clipboard_history
      WHERE is_sensitive = 0;
    `))();
    ftsAvailable = true;
  } catch (err) {
    ftsAvailable = false;
    console.warn('FTS5 kullanılamıyor, LIKE aramasına dönülecek:', err.message);
  }
}

function migrateLegacyDatabaseFiles(legacyPath, primePath) {
  if (fs.existsSync(primePath) || !fs.existsSync(legacyPath)) return;
  for (const suffix of ['', '-wal', '-shm']) {
    const source = legacyPath + suffix;
    const destination = primePath + suffix;
    if (fs.existsSync(source)) fs.renameSync(source, destination);
  }
}

function migrateClipboardContentHash() {
  const columns = db.pragma('table_info(clipboard_history)');
  if (!columns.some((column) => column.name === 'content_hash')) {
    db.exec('ALTER TABLE clipboard_history ADD COLUMN content_hash TEXT');
    db.exec('CREATE INDEX IF NOT EXISTS idx_clipboard_content_hash ON clipboard_history(content_hash)');
  }
  const rows = db.prepare(`
    SELECT id, content FROM clipboard_history
    WHERE is_sensitive = 1 AND content_type != 'image'
      AND (content_hash IS NULL OR content_hash = '')
  `).all();
  const update = db.prepare('UPDATE clipboard_history SET content_hash = ? WHERE id = ?');
  db.transaction(() => {
    for (const row of rows) update.run(fingerprintFn(decryptFn(row.content)), row.id);
  })();
}

/**
 * Pinned hariç tüm clipboard geçmişini temizler.
 */
function clearHistory() {
  // Silinecek görsellerin yollarını al
  const images = db.prepare(
    "SELECT image_path FROM clipboard_history WHERE is_pinned = 0 AND image_path IS NOT NULL"
  ).all();

  const stmt = db.prepare('DELETE FROM clipboard_history WHERE is_pinned = 0');
  const result = stmt.run();

  // DB kayıtları silindikten sonra görsel dosyaları temizle
  for (const img of images) {
    try {
      if (img.image_path && fs.existsSync(img.image_path)) {
        fs.unlinkSync(img.image_path);
      }
    } catch (err) {
      console.error('Görsel dosya silme hatası:', err);
    }
  }

  return result.changes;
}

/**
 * Clipboard öğesinin pin durumunu değiştirir.
 */
function togglePin(id) {
  const stmt = db.prepare(
    'UPDATE clipboard_history SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END WHERE id = ?'
  );
  stmt.run(id);
  return getClipboardItemById(id);
}

/**
 * Clipboard öğesinin favori durumunu değiştirir.
 */
function toggleFavorite(id) {
  const stmt = db.prepare(
    'UPDATE clipboard_history SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END WHERE id = ?'
  );
  stmt.run(id);
  return getClipboardItemById(id);
}

/**
 * maxHistory ayarına göre eski öğeleri siler (pinned hariç).
 */
function enforceMaxHistory() {
  const maxHistorySetting = getSetting('maxHistory');
  const maxHistory = parseInt(maxHistorySetting) || 0;

  if (maxHistory <= 0) return; // 0 = sınırsız

  const countStmt = db.prepare(
    'SELECT COUNT(*) as total FROM clipboard_history WHERE is_pinned = 0'
  );
  const { total } = countStmt.get();

  if (total > maxHistory) {
    const excess = total - maxHistory;

    // Return only paths belonging to rows actually evicted by the limit.
    const images = db.prepare(`
      DELETE FROM clipboard_history WHERE id IN (
        SELECT id FROM clipboard_history
        WHERE is_pinned = 0
        ORDER BY created_at ASC, id ASC
        LIMIT ?
      )
      RETURNING image_path
    `).all(excess);

    for (const img of images) {
      try {
        if (img.image_path && fs.existsSync(img.image_path)) {
          fs.unlinkSync(img.image_path);
        }
      } catch (err) {
        console.error('Görsel dosya silme hatası:', err);
      }
    }

  }
}

/**
 * Deletes expired records and images according to retention exemptions.
 */
function cleanupExpiredHistory() {
  const retentionDays = Math.max(0, parseInt(getSetting('retentionDays'), 10) || 0);
  let typeRules = {};
  try {
    const parsed = JSON.parse(getSetting('retentionTypeRules') || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) typeRules = parsed;
  } catch {}
  const normalizedRules = {};
  for (const type of ['text', 'html', 'url', 'email', 'code', 'image']) {
    const days = Math.max(0, Math.min(3650, parseInt(typeRules[type], 10) || 0));
    if (days > 0) normalizedRules[type] = days;
  }
  if (retentionDays <= 0 && Object.keys(normalizedRules).length === 0) return 0;

  const pinnedClause = getSetting('retentionKeepPinned') !== 'false' ? 'is_pinned = 0' : '1 = 1';
  const favoriteClause = getSetting('retentionKeepFavorites') !== 'false'
    ? 'AND is_favorite = 0'
    : '';
  const expirationClauses = [];
  const expirationParams = [];
  for (const [type, days] of Object.entries(normalizedRules)) {
    expirationClauses.push("(content_type = ? AND created_at < datetime('now', 'localtime', ?))");
    expirationParams.push(type, `-${days} days`);
  }
  if (retentionDays > 0) {
    const overriddenTypes = Object.keys(normalizedRules);
    const typeExclusion = overriddenTypes.length
      ? `content_type NOT IN (${overriddenTypes.map(() => '?').join(', ')}) AND `
      : '';
    expirationClauses.push(`(${typeExclusion}created_at < datetime('now', 'localtime', ?))`);
    expirationParams.push(...overriddenTypes, `-${retentionDays} days`);
  }
  const expirationSQL = expirationClauses.join(' OR ');
  const images = db.prepare(`
    SELECT image_path FROM clipboard_history
    WHERE ${pinnedClause}
      ${favoriteClause}
      AND (${expirationSQL})
      AND image_path IS NOT NULL
  `).all(...expirationParams);
  const result = db.prepare(`
    DELETE FROM clipboard_history
    WHERE ${pinnedClause}
      ${favoriteClause}
      AND (${expirationSQL})
  `).run(...expirationParams);

  for (const image of images) {
    try {
      if (image.image_path && fs.existsSync(image.image_path)) {
        fs.unlinkSync(image.image_path);
      }
    } catch (err) {
      console.error('Süresi dolan görsel silinemedi:', err);
    }
  }
  return result.changes;
}

// ═══════════════════════════════════════════════════════════════
// Notes CRUD
// ═══════════════════════════════════════════════════════════════

/**
 * Yeni not oluşturur.
 * @param {Object} note - { title, content, category_id, color, is_pinned }
 * @returns {Object} Oluşturulan not
 */
function addNote(note) {
  const categoryId = note.category_id || getDefaultCategoryId();
  if (!categoryId) throw new Error('Not için kategori zorunludur.');
  const stmt = db.prepare(`
    INSERT INTO notes (title, content, category_id, color, is_pinned)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    note.title || 'Başlıksız Not',
    note.content || '',
    categoryId,
    note.color || '#3b82f6',
    note.is_pinned || 0
  );
  return getNoteById(result.lastInsertRowid);
}

/**
 * Varolan notu günceller.
 * @param {Object} note - { id, title, content, category_id, color, is_pinned }
 * @returns {Object} Güncellenen not
 */
function updateNote(note) {
  const categoryId = note.category_id || getDefaultCategoryId();
  if (!categoryId) throw new Error('Not için kategori zorunludur.');
  const stmt = db.prepare(`
    UPDATE notes SET
      title = ?,
      content = ?,
      sort_order = CASE WHEN category_id IS ? THEN sort_order ELSE 0 END,
      category_id = ?,
      color = ?,
      is_pinned = COALESCE(?, is_pinned),
      updated_at = datetime('now','localtime')
    WHERE id = ?
  `);
  stmt.run(
    note.title || 'Başlıksız Not',
    note.content || '',
    categoryId,
    categoryId,
    note.color || '#3b82f6',
    note.is_pinned == null ? null : Number(Boolean(note.is_pinned)),
    note.id
  );
  return getNoteById(note.id);
}

/**
 * Tek bir notu id ile getirir.
 */
function getNoteById(id) {
  const stmt = db.prepare(`
    SELECT n.*, c.name as category_name, c.icon as category_icon, c.color as category_color
    FROM notes n
    LEFT JOIN categories c ON n.category_id = c.id
    WHERE n.id = ?
  `);
  return stmt.get(id) || null;
}

/**
 * Notları getirir (opsiyonel filtreleme ile).
 * @param {Object} params - { search, category_id }
 * @returns {Array} Notlar listesi
 */
function getNotes(params = {}, withTotal = false) {
  let whereClauses = [];
  let queryParams = [];

  if (params.search && params.search.trim().length > 0) {
    whereClauses.push('(n.title LIKE ? OR n.content LIKE ?)');
    const searchTerm = `%${params.search.trim()}%`;
    queryParams.push(searchTerm, searchTerm);
  }

  if (params.category_id !== undefined && params.category_id !== null) {
    whereClauses.push('n.category_id = ?');
    queryParams.push(params.category_id);
  }

  if (params.pinned !== undefined && params.pinned !== null) {
    whereClauses.push('n.is_pinned = ?');
    queryParams.push(params.pinned ? 1 : 0);
  }

  if (params.favorite !== undefined && params.favorite !== null) {
    whereClauses.push('n.is_favorite = ?');
    queryParams.push(params.favorite ? 1 : 0);
  }

  const whereSQL = whereClauses.length > 0
    ? 'WHERE ' + whereClauses.join(' AND ')
    : '';

  const hasCategory = params.category_id !== undefined && params.category_id !== null;
  const hasPinned = params.pinned !== undefined && params.pinned !== null;
  const hasFavorite = params.favorite !== undefined && params.favorite !== null;
  const view = hasCategory ? params.category_id : hasPinned ? 'pinned' : hasFavorite ? 'favorites' : 'all';
  const orderColumn = noteOrderColumn(view);
  const orderClause = 'ORDER BY n.' + orderColumn + ', n.updated_at DESC, n.id DESC';

  const stmt = db.prepare(`
    SELECT n.*, c.name as category_name, c.icon as category_icon, c.color as category_color
    FROM notes n
    LEFT JOIN categories c ON n.category_id = c.id
    ${whereSQL}
    ${orderClause}
  `);

  const notes = stmt.all(...queryParams);
  if (!withTotal) return notes;
  const overall = whereSQL ? db.prepare('SELECT COUNT(*) FROM notes').pluck().get() : notes.length;
  return { notes, overall, manual: notes.some(note => Boolean(note[orderColumn])) };
}

/**
 * Notun favori durumunu değiştirir.
 */
function toggleFavoriteNote(id) {
  const stmt = db.prepare(
    'UPDATE notes SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END WHERE id = ?'
  );
  stmt.run(id);
  return getNoteById(id);
}

/**
 * Notun pin durumunu değiştirir.
 */
function togglePinNote(id) {
  const stmt = db.prepare(
    'UPDATE notes SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END WHERE id = ?'
  );
  stmt.run(id);
  return getNoteById(id);
}

/**
 * Notu siler.
 */
function deleteNote(id) {
  const stmt = db.prepare('DELETE FROM notes WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}

// Keep raw SQLite rows (including encrypted fields) in the main process only.
const pendingDeletes = new Map();
const undoDuration = 10000;

function batchTable(panel) {
  if (panel === 'clipboard') return 'clipboard_history';
  if (panel === 'notes') return 'notes';
  throw new Error('Invalid panel');
}

function previewBatch(panel, ids) {
  const table = batchTable(panel);
  return db.prepare(`SELECT id, is_pinned, is_favorite FROM ${table}
    WHERE id IN (SELECT value FROM json_each(?))`).all(JSON.stringify(ids));
}

function deleteWithUndo(panel, ids, options = {}) {
  const table = batchTable(panel);
  const token = randomUUID();
  const rows = db.transaction(() => {
    const result = db.prepare(`DELETE FROM ${table}
      WHERE id IN (SELECT value FROM json_each(?))
      AND (? OR is_pinned = 0) AND (? OR is_favorite = 0)
      RETURNING *`).all(JSON.stringify(ids), Number(options.keepPinned === false),
        Number(options.keepFavorites === false));
    // Abort if a selected row vanished or became protected during confirmation.
    if (!result.length || result.length !== ids.length) throw new Error('Selection changed');
    return result;
  })();
  const expiresAt = Date.now() + undoDuration;
  function expire() {
    pendingDeletes.delete(token);
    clearTimeout(timer);
    if (panel !== 'clipboard') return;
    const files = new Set(rows.map(row => row.image_path).filter(Boolean));
    if (!files.size) return;
    for (const item of db.prepare('SELECT image_path FROM clipboard_history WHERE image_path IS NOT NULL').iterate()) {
      files.delete(item.image_path);
    }
    for (const file of files) {
      try {
        fs.rmSync(file, { force: true });
      } catch (error) {
        console.error('Image cleanup failed', error);
      }
    }
  }
  const timer = setTimeout(expire, undoDuration);
  timer.unref();
  pendingDeletes.set(token, { table, rows, expiresAt, timer, expire });
  return { token, expiresAt, deleted: rows.length };
}

function undoBatch(token) {
  const batch = pendingDeletes.get(token);
  if (!batch || Date.now() >= batch.expiresAt) throw new Error('Undo expired');
  const { table, rows, timer } = batch;
  const columns = Object.keys(rows[0]);
  const insert = db.prepare(`INSERT INTO ${table} (${columns.join(',')})
    VALUES (${columns.map(() => '?').join(',')})`);
  const category = db.prepare('SELECT 1 FROM categories WHERE id = ?');
  db.transaction(() => {
    for (const row of rows) {
      if (table === 'notes' && !category.get(row.category_id)) {
        row.category_id = getDefaultCategoryId();
        row.sort_order = 0;
      }
      insert.run(...columns.map(key => row[key]));
    }
  })();
  clearTimeout(timer);
  pendingDeletes.delete(token);
  return rows.length;
}

function deleteNotesBatch(ids) {
  const remove = db.prepare('DELETE FROM notes WHERE id = ?');
  return db.transaction(() => {
    let deleted = 0;
    for (const id of ids) deleted += remove.run(id).changes;
    return deleted;
  })();
}

// SQL identifiers are selected here, never interpolated from renderer input.
function noteOrderColumn(view) {
  if (view === 'all' || view === true) return 'all_sort_order';
  if (view === 'pinned') return 'pinned_sort_order';
  if (view === 'favorites') return 'favorite_sort_order';
  if (view === false || (Number.isSafeInteger(view) && view > 0)) return 'sort_order';
  throw new Error('Invalid note view');
}

function resetNoteOrder(view) {
  const column = noteOrderColumn(view);
  if (view === false) throw new Error('Missing category');
  const scoped = column === 'sort_order';
  const changes = scoped
    ? db.prepare('UPDATE notes SET sort_order = 0 WHERE category_id = ? AND sort_order <> 0').run(view).changes
    : db.prepare(`UPDATE notes SET ${column} = 0 WHERE ${column} <> 0`).run().changes;
  // Undo should not bring back a manual order that the user just cleared.
  for (const batch of pendingDeletes.values()) {
    if (batch.table !== 'notes') continue;
    for (const row of batch.rows) {
      if (!scoped || row.category_id === view) row[column] = 0;
    }
  }
  return changes;
}

function reorderNotes(orderedIds, view = false) {
  const column = noteOrderColumn(view);
  const scope = view === 'pinned' ? ' AND is_pinned = 1'
    : view === 'favorites' ? ' AND is_favorite = 1'
    : Number.isSafeInteger(view) ? ' AND category_id = ?' : '';
  const stmt = db.prepare(`UPDATE notes SET ${column} = ? WHERE id = ?${scope}`);
  const args = Number.isSafeInteger(view) ? [view] : [];
  const updateMany = db.transaction(() => {
    for (const item of orderedIds) {
      if (!stmt.run(item.sort_order, item.id, ...args).changes) throw new Error('Selection changed');
    }
  });
  updateMany();
  return true;
}

/**
 * Kategorilerin sırasını günceller.
 * @param {Array} orderedIds - [{id, sort_order}]
 */
function reorderCategories(orderedIds) {
  const stmt = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
  const updateMany = db.transaction(() => {
    for (const item of orderedIds) {
      stmt.run(item.sort_order, item.id);
    }
  });
  updateMany();
  return true;
}

/**
 * Notun güncelleme tarihini doğrudan değiştirir.
 */
function updateNoteDate(id, newDateStr) {
  const stmt = db.prepare('UPDATE notes SET updated_at = ? WHERE id = ?');
  const result = stmt.run(newDateStr, id);
  return result.changes > 0;
}

// ═══════════════════════════════════════════════════════════════
// Categories CRUD
// ═══════════════════════════════════════════════════════════════

/**
 * Yeni kategori oluşturur.
 */
function addCategory(cat) {
  const stmt = db.prepare(
    'INSERT INTO categories (name, color, icon, sort_order) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(
    cat.name,
    cat.color || '#6366f1',
    cat.icon || '📁',
    cat.sort_order || 0
  );
  return getCategoryById(result.lastInsertRowid);
}

/**
 * Kategoriyi günceller.
 */
function updateCategory(cat) {
  const stmt = db.prepare(
    'UPDATE categories SET name = ?, color = ?, icon = ?, sort_order = ? WHERE id = ?'
  );
  stmt.run(
    cat.name,
    cat.color || '#6366f1',
    cat.icon || '📁',
    cat.sort_order || 0,
    cat.id
  );
  return getCategoryById(cat.id);
}

/**
 * Tek bir kategoriyi id ile getirir.
 */
function getCategoryById(id) {
  const stmt = db.prepare('SELECT * FROM categories WHERE id = ?');
  return stmt.get(id) || null;
}

/**
 * Tüm kategorileri getirir.
 */
function getCategories() {
  const stmt = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC');
  return stmt.all();
}

/**
 * Genel silindiyse kullanıcı sırasındaki ilk kategoriyi kullan.
 */
function getDefaultCategoryId(excludeId = null) {
  const row = db.prepare(`
    SELECT id FROM categories WHERE id IS NOT ?
    ORDER BY (trim(name) = 'Genel' COLLATE NOCASE) DESC, sort_order, id LIMIT 1
  `).get(excludeId);
  return row?.id ?? null;
}

/**
 * Kategorisiz notları varsayılan kategoriye taşır.
 */
function migrateNotesRequireCategory() {
  try {
    const defaultId = getDefaultCategoryId();
    if (!defaultId) return;
    db.prepare('UPDATE notes SET category_id = ? WHERE category_id IS NULL').run(defaultId);
  } catch (err) {
    console.error('Notes require-category migration hatası:', err);
    throw err;
  }
}

/**
 * Kategoriyi siler. Bağlı notlar silinmez; başka (veya varsayılan) kategoriye taşınır.
 * Son kategori silinemez.
 */
function deleteCategory(id) {
  const transaction = db.transaction((catId) => {
    const count = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
    if (count <= 1) {
      throw new Error('En az bir kategori kalmalıdır.');
    }
    const fallbackId = getDefaultCategoryId(catId);
    if (!fallbackId) {
      throw new Error('Yedek kategori bulunamadı.');
    }
    db.prepare('UPDATE notes SET category_id = ?, sort_order = 0 WHERE category_id = ?').run(fallbackId, catId);
    return db.prepare('DELETE FROM categories WHERE id = ?').run(catId).changes > 0;
  });
  return transaction(id);
}

// ═══════════════════════════════════════════════════════════════
// Settings CRUD
// ═══════════════════════════════════════════════════════════════

/**
 * Tek bir ayarı getirir.
 */
function getSetting(key) {
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?');
  const row = stmt.get(key);
  return row ? row.value : (DEFAULT_SETTINGS[key] || null);
}

/**
 * Ayar kaydeder/günceller.
 */
function saveSetting(key, value) {
  const stmt = db.prepare(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)'
  );
  stmt.run(key, String(value));
  return { key, value: String(value) };
}

// Keep the active window and its matching profile consistent on exit.
function saveWindowState(activeKey, profileKey, state, maximized) {
  db.transaction(() => {
    saveSetting(activeKey, state);
    saveSetting(profileKey, state);
    saveSetting('windowMaximized', String(maximized));
  })();
}

/**
 * Tüm ayarları getirir.
 */
function getAllSettings() {
  const stmt = db.prepare('SELECT * FROM settings');
  const rows = stmt.all();
  const settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    settings[row.key] = row.value;
  }
  return settings;
}

// ═══════════════════════════════════════════════════════════════
// İstatistikler
// ═══════════════════════════════════════════════════════════════

/**
 * Uygulama istatistiklerini getirir.
 */
function getStats() {
  // Tüm COUNT sorguları tek transaction içinde — tutarlı anlık görünüm + performans
  const statsTransaction = db.transaction(() => {
    const row = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN content_type = 'text'  THEN 1 ELSE 0 END) AS text,
        SUM(CASE WHEN content_type = 'html'  THEN 1 ELSE 0 END) AS html,
        SUM(CASE WHEN content_type = 'image' THEN 1 ELSE 0 END) AS image,
        SUM(CASE WHEN is_pinned = 1          THEN 1 ELSE 0 END) AS pinned,
        SUM(CASE WHEN is_favorite = 1        THEN 1 ELSE 0 END) AS favorite,
        SUM(CASE WHEN date(created_at) = date('now','localtime') THEN 1 ELSE 0 END) AS today
      FROM clipboard_history
    `).get();

    const notesTotal      = db.prepare('SELECT COUNT(*) as count FROM notes').get().count;
    const categoriesTotal = db.prepare('SELECT COUNT(*) as count FROM categories').get().count;

    return { clip: row, notesTotal, categoriesTotal };
  });

  const { clip, notesTotal, categoriesTotal } = statsTransaction();

  // Veritabanı boyutu (transaction dışı — dosya sistemi işlemi)
  let dbSize = 0;
  try {
    if (dbPath && fs.existsSync(dbPath)) {
      dbSize = fs.statSync(dbPath).size;
    }
  } catch (err) {
    // Boyut alınamazsa 0 kal
  }

  return {
    clipboard: {
      total:    clip.total    || 0,
      text:     clip.text     || 0,
      html:     clip.html     || 0,
      image:    clip.image    || 0,
      pinned:   clip.pinned   || 0,
      favorite: clip.favorite || 0,
      today:    clip.today    || 0,
    },
    notes: {
      total: notesTotal,
    },
    categories: {
      total: categoriesTotal,
    },
    database: {
      path: dbPath,
      size: dbSize,
      sizeFormatted: formatBytes(dbSize),
    },
  };
}

/**
 * Byte değerini okunabilir formata çevirir.
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ═══════════════════════════════════════════════════════════════
// Import / Export
// ═══════════════════════════════════════════════════════════════

/**
 * Şifreli hassas verileri yedekleme işlemi için düz metne çözer.
 */
function decryptSensitiveItem(item) {
  if (item && item.is_sensitive && item.content_type !== 'image') {
    const dbItem = { ...item };
    dbItem.content = decryptFn(dbItem.content);
    if (dbItem.preview) {
      dbItem.preview = decryptFn(dbItem.preview);
    }
    return dbItem;
  }
  return item;
}

/**
 * Tüm veriyi JSON objesi olarak dışa aktarır.
 */
function exportAll() {
  return db.transaction(readBackupSnapshot)();
}

function readBackupSnapshot() {
  const clipboard_history = db.prepare('SELECT * FROM clipboard_history').all().map(decryptSensitiveItem);
  const notes = db.prepare('SELECT * FROM notes').all();
  const categories = db.prepare('SELECT * FROM categories').all();
  const settings = db.prepare('SELECT * FROM settings').all();

  // Görselleri base64 olarak dahil et
  for (const item of clipboard_history) {
    if (item.content_type === 'image') {
      if (!item.image_path) throw new Error('Missing image path');
      const bytes = fs.readFileSync(item.image_path);
      if (!bytes.length) throw new Error('Empty image data');
      item.image_data = bytes.toString('base64');
    }
  }

  return {
    version: '1.0.0',
    exported_at: new Date().toISOString(),
    data: {
      clipboard_history,
      notes,
      categories,
      settings,
    },
  };
}

/**
 * İçe aktarma verisinin şemasını doğrular.
 * @param {Object} data - İçe aktarılacak JSON verisi
 */
function validateImportData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('İçe aktarma verisi bir nesne (object) olmalıdır.');
  }
  if (!data.version || typeof data.version !== 'string') {
    throw new Error('İçe aktarma verisi geçerli bir "version" dizesi içermelidir.');
  }
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('İçe aktarma verisi geçerli bir "data" nesnesi içermelidir.');
  }

  const payload = data.data;

  // 1. categories doğrulaması
  if (payload.categories !== undefined) {
    if (!Array.isArray(payload.categories)) {
      throw new Error('Yedek dosyasındaki "categories" bir dizi (array) olmalıdır.');
    }
    for (let i = 0; i < payload.categories.length; i++) {
      const cat = payload.categories[i];
      if (typeof cat !== 'object' || cat === null) {
        throw new Error(`Kategoriler dizisindeki ${i}. eleman geçersiz bir nesnedir.`);
      }
      if (typeof cat.name !== 'string' || cat.name.trim() === '') {
        throw new Error(`Kategoriler dizisindeki ${i}. elemanın "name" alanı zorunlu ve metin (string) olmalıdır.`);
      }
      if (cat.color !== undefined && typeof cat.color !== 'string') {
        throw new Error(`Kategoriler dizisindeki "${cat.name}" elemanının "color" değeri metin (string) olmalıdır.`);
      }
      if (cat.icon !== undefined && typeof cat.icon !== 'string') {
        throw new Error(`Kategoriler dizisindeki "${cat.name}" elemanının "icon" değeri metin (string) olmalıdır.`);
      }
    }
  }

  // 2. clipboard_history doğrulaması
  if (payload.clipboard_history !== undefined) {
    if (!Array.isArray(payload.clipboard_history)) {
      throw new Error('Yedek dosyasındaki "clipboard_history" bir dizi (array) olmalıdır.');
    }
    for (let i = 0; i < payload.clipboard_history.length; i++) {
      const item = payload.clipboard_history[i];
      if (typeof item !== 'object' || item === null) {
        throw new Error(`Pano geçmişi dizisindeki ${i}. eleman geçersiz bir nesnedir.`);
      }
      if (typeof item.content !== 'string') {
        throw new Error(`Pano geçmişi dizisindeki ${i}. elemanın "content" alanı zorunlu ve metin (string) olmalıdır.`);
      }
      if (item.content_type !== undefined && typeof item.content_type !== 'string') {
        throw new Error(`Pano geçmişi dizisindeki ${i}. elemanın "content_type" değeri metin (string) olmalıdır.`);
      }
      if (item.is_pinned !== undefined && typeof item.is_pinned !== 'number') {
        throw new Error(`Pano geçmişi dizisindeki ${i}. elemanın "is_pinned" değeri sayı (number: 0 veya 1) olmalıdır.`);
      }
      if (item.is_favorite !== undefined && typeof item.is_favorite !== 'number') {
        throw new Error(`Pano geçmişi dizisindeki ${i}. elemanın "is_favorite" değeri sayı (number: 0 veya 1) olmalıdır.`);
      }
    }
  }

  // 3. notes doğrulaması
  if (payload.notes !== undefined) {
    if (!Array.isArray(payload.notes)) {
      throw new Error('Yedek dosyasındaki "notes" bir dizi (array) olmalıdır.');
    }
    for (let i = 0; i < payload.notes.length; i++) {
      const note = payload.notes[i];
      if (typeof note !== 'object' || note === null) {
        throw new Error(`Notlar dizisindeki ${i}. eleman geçersiz bir nesnedir.`);
      }
      if (typeof note.title !== 'string') {
        throw new Error(`Notlar dizisindeki ${i}. elemanın "title" alanı zorunlu ve metin (string) olmalıdır.`);
      }
      if (typeof note.content !== 'string') {
        throw new Error(`Notlar dizisindeki ${i}. elemanın "content" alanı zorunlu ve metin (string) olmalıdır.`);
      }
      if (note.color !== undefined && typeof note.color !== 'string') {
        throw new Error(`Notlar dizisindeki "${note.title}" elemanının "color" değeri metin (string) olmalıdır.`);
      }
    }
  }

  // 4. settings doğrulaması
  if (payload.settings !== undefined) {
    if (!Array.isArray(payload.settings)) {
      throw new Error('Yedek dosyasındaki "settings" bir dizi (array) olmalıdır.');
    }
    for (let i = 0; i < payload.settings.length; i++) {
      const s = payload.settings[i];
      if (typeof s !== 'object' || s === null) {
        throw new Error(`Ayarlar dizisindeki ${i}. eleman geçersiz bir nesnedir.`);
      }
      if (typeof s.key !== 'string' || s.key.trim() === '') {
        throw new Error(`Ayarlar dizisindeki ${i}. elemanın "key" alanı zorunlu ve metin (string) olmalıdır.`);
      }
      if (s.value === undefined) {
        throw new Error(`Ayarlar dizisindeki "${s.key}" elemanının "value" alanı zorunludur.`);
      }
    }
  }
}

/**
 * İçe aktarma sırasında mükerrer pano öğesi kontrolü yapar.
 */
function checkExistingClipboardItem(content, contentType, isSensitive) {
  if (isSensitive && contentType !== 'image' && content) {
    return db.prepare('SELECT id FROM clipboard_history WHERE content_hash = ? AND content_type = ?')
      .get(fingerprintFn(content), contentType) || null;
  }
  const stmt = db.prepare('SELECT id FROM clipboard_history WHERE content = ? AND content_type = ?');
  return stmt.get(content, contentType) || null;
}

/**
 * İçe aktarma sırasında hassas verileri şifreler.
 */
function encryptSensitiveContent(content, isSensitive) {
  if (isSensitive && content) {
    return encryptFn(content);
  }
  return content;
}

/**
 * JSON verisini veritabanına aktarır.
 * Mevcut veriyi temizlemeden ekler. Çakışmalarda mevcut kayıtlar korunur.
 * @param {Object} data - exportAll() formatında veri
 * @returns {Object} İçe aktarma sonuçları
 */
function importAll(data) {
  // JSON Şema Doğrulaması
  validateImportData(data);

  const results = {
    clipboard_history: 0,
    notes: 0,
    categories: 0,
    settings: 0,
  };

  const createdImages = [];
  const importTransaction = db.transaction(() => {
    // 1. Mevcut kategorileri çekerek ad -> yeni_id haritası oluşturalım
    const existingCats = db.prepare('SELECT id, name FROM categories').all();
    const catNameToNewId = {};
    for (const cat of existingCats) {
      catNameToNewId[cat.name] = cat.id;
    }

    const categoryIdMap = {}; // eski_id -> yeni_id haritası

    // Kategorileri içe aktar
    if (Array.isArray(data.data.categories)) {
      const catStmt = db.prepare(
        'INSERT INTO categories (name, color, icon, sort_order) VALUES (?, ?, ?, ?)'
      );
      const selectCatId = db.prepare('SELECT id FROM categories WHERE name = ?');

      for (const cat of data.data.categories) {
        let newId;
        if (catNameToNewId[cat.name]) {
          newId = catNameToNewId[cat.name];
        } else {
          try {
            const r = catStmt.run(cat.name, cat.color, cat.icon, cat.sort_order || 0);
            newId = r.lastInsertRowid;
            catNameToNewId[cat.name] = newId;
            results.categories++;
          } catch (e) {
            const row = selectCatId.get(cat.name);
            newId = row ? row.id : null;
          }
        }
        if (cat.id && newId) {
          categoryIdMap[cat.id] = newId;
        }
      }
    }

    // Clipboard geçmişini içe aktar
    if (Array.isArray(data.data.clipboard_history)) {
      const clipStmt = db.prepare(`
        INSERT INTO clipboard_history (content, content_type, preview, image_path, is_pinned, is_favorite, is_sensitive, source_app, created_at, char_count, content_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const findImages = db.prepare("SELECT image_path FROM clipboard_history WHERE content_type = 'image' AND content = ?");
      for (const item of data.data.clipboard_history) {
        let imagePath = null;
        if (item.content_type === 'image') {
          // The display label only describes file size. Compare actual bytes.
          if (typeof item.image_data !== 'string') throw new Error('Missing image data');
          const bytes = Buffer.from(item.image_data, 'base64');
          if (!bytes.length) throw new Error('Empty image data');
          const duplicate = findImages.all(item.content).some(({ image_path: file }) =>
            file && fs.existsSync(file) && fs.statSync(file).size === bytes.length && fs.readFileSync(file).equals(bytes));
          if (duplicate) continue;
          const imagesDir = path.join(path.dirname(dbPath), 'images');
          fs.mkdirSync(imagesDir, { recursive: true });
          imagePath = path.join(imagesDir, 'imported_' + randomUUID() + '.png');
          createdImages.push(imagePath);
          fs.writeFileSync(imagePath, bytes, { flag: 'wx' });
        } else if (checkExistingClipboardItem(item.content, item.content_type || 'text', item.is_sensitive)) {
          continue;
        }

        // Encrypt the sensitive content on import
        const encryptedContent = encryptSensitiveContent(item.content, item.is_sensitive);

        // Mask/encrypt preview if sensitive
        let preview = item.preview || '';
        if (item.is_sensitive && item.content_type !== 'image') {
          preview = encryptFn(preview || '•••••••••••• (Hassas Veri)');
        }

        clipStmt.run(
          encryptedContent,
          item.content_type || 'text',
          preview,
          imagePath,
          item.is_pinned || 0,
          item.is_favorite || 0,
          item.is_sensitive || 0,
          item.source_app || null,
          item.created_at || new Date().toISOString(),
          item.char_count || 0,
          item.is_sensitive && item.content_type !== 'image'
            ? fingerprintFn(item.content)
            : null
        );
        results.clipboard_history++;
      }
    }

    // Notları içe aktar
    if (Array.isArray(data.data.notes)) {
      const noteStmt = db.prepare(`
        INSERT INTO notes (
          title, content, category_id, color, is_pinned, is_favorite,
          sort_order, all_sort_order, pinned_sort_order, favorite_sort_order, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const fallbackCategory = getDefaultCategoryId();
      // Match each existing note at most once, including identical copies.
      const noteKey = n => JSON.stringify([n.category_id, n.title, n.content, n.created_at]);
      const remaining = new Map();
      for (const row of db.prepare('SELECT category_id, title, content, created_at FROM notes').iterate()) {
        const key = noteKey(row);
        remaining.set(key, (remaining.get(key) || 0) + 1);
      }
      for (const note of data.data.notes) {
        const newCategoryId = note.category_id && categoryIdMap[note.category_id]
          ? categoryIdMap[note.category_id]
          : fallbackCategory;
        const key = noteKey({ ...note, category_id: newCategoryId });
        const count = remaining.get(key);
        if (count) {
          remaining.set(key, count - 1);
          continue;
        }

        noteStmt.run(
          note.title,
          note.content,
          newCategoryId,
          note.color || '#3b82f6',
          note.is_pinned || 0,
          note.is_favorite || 0,
          Number.isInteger(note.sort_order) ? note.sort_order : 0,
          Number.isSafeInteger(note.all_sort_order) ? note.all_sort_order : 0,
          Number.isSafeInteger(note.pinned_sort_order) ? note.pinned_sort_order : (note.is_pinned && Number.isSafeInteger(note.sort_order) ? note.sort_order : 0),
          Number.isSafeInteger(note.favorite_sort_order) ? note.favorite_sort_order : (note.is_favorite && Number.isSafeInteger(note.sort_order) ? note.sort_order : 0),
          note.created_at || new Date().toISOString(),
          note.updated_at || new Date().toISOString()
        );
        results.notes++;
      }
    }

    // Ayarları içe aktar (veri konumu yerel kalmalı)
    if (Array.isArray(data.data.settings)) {
      const settingStmt = db.prepare(
        'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)'
      );
      for (const s of data.data.settings) {
        if (s.key === 'dataLocation') continue;
        settingStmt.run(s.key, s.value);
        results.settings++;
      }
    }
  });

  try {
    importTransaction();
  } catch (error) {
    for (const file of createdImages) {
      try { fs.rmSync(file, { force: true }); } catch (err) { console.error('Image rollback failed', err); }
    }
    throw error;
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════
// Veritabanı Konumu Değiştirme
// ═══════════════════════════════════════════════════════════════

/**
 * Veritabanı konumunu değiştirir.
 * Mevcut veritabanını yeni konuma kopyalar ve yeniden açar.
 * @param {string} newLocation - Yeni klasör yolu
 * @param {string} userDataPath - Fallback userData yolu
 * @returns {boolean}
 */
/**
 * Bir dosyayı kilitlenme veya meşguliyet durumlarına karşı yeniden deneme mekanizması ile kopyalar.
 */
function copyFileWithRetry(src, dest, maxRetries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      fs.copyFileSync(src, dest);
      return true;
    } catch (err) {
      lastErr = err;
      // Busy-wait yerine sadece yeniden dene — senkron ortamda sleep mümkün değil
      // Kısa bir dosya kopyasında WAL checkpoint sonrası kilit genellikle hemen kalkar
    }
  }
  throw lastErr;
}

/**
 * Veritabanı konumunu değiştirir.
 * Mevcut veritabanını yeni konuma kopyalar ve yeniden açar.
 * @param {string} newLocation - Yeni klasör yolu
 * @param {string} userDataPath - Fallback userData yolu
 * @returns {boolean}
 */
function changeLocation(newLocation, userDataPath) {
  if (typeof newLocation !== 'string' || newLocation.trim() === '') {
    throw new Error('Geçerli bir veri konumu seçilmelidir.');
  }
  newLocation = path.resolve(newLocation);
  const oldPath = dbPath;
  const newPath = path.join(newLocation, 'clipboard-prime.db');

  // Aynı konumsa işlem yapma (Windows için büyük/küçük harf duyarsız)
  if (oldPath && newPath && path.normalize(oldPath).toLowerCase() === path.normalize(newPath).toLowerCase()) {
    return true;
  }

  const oldLocation = oldPath ? path.dirname(oldPath) : userDataPath;
  const oldImagesDir = path.join(oldLocation, 'images');
  const newImagesDir = path.join(newLocation, 'images');

  if (fs.existsSync(newPath)) {
    throw new Error('Seçilen klasörde mevcut bir ClipBoardPrime veritabanı bulunuyor. Veri kaybını önlemek için boş bir klasör seçin.');
  }
  if (fs.existsSync(newImagesDir) && fs.readdirSync(newImagesDir).length > 0) {
    throw new Error('Seçilen klasörde dolu bir images klasörü bulunuyor. Veri kaybını önlemek için boş bir klasör seçin.');
  }

  // Disk yazma yetkisi ve boş alan kontrolü
  try {
    if (!fs.existsSync(newLocation)) {
      fs.mkdirSync(newLocation, { recursive: true });
    }
    
    // Disk boş alan kontrolü
    const stats = fs.statfsSync(newLocation);
    // stats.bavail * stats.bsize = kullanılabilir boş alan (byte cinsinden)
    const freeSpace = stats.bavail * stats.bsize;

    // Kopyalanacak dosyaların toplam boyutunu hesapla
    let requiredSpace = 0;
    if (oldPath && fs.existsSync(oldPath)) {
      requiredSpace += fs.statSync(oldPath).size;
      const walPath = oldPath + '-wal';
      const shmPath = oldPath + '-shm';
      if (fs.existsSync(walPath)) requiredSpace += fs.statSync(walPath).size;
      if (fs.existsSync(shmPath)) requiredSpace += fs.statSync(shmPath).size;
    }
    if (fs.existsSync(oldImagesDir)) {
      const files = fs.readdirSync(oldImagesDir);
      for (const file of files) {
        requiredSpace += fs.statSync(path.join(oldImagesDir, file)).size;
      }
    }

    if (freeSpace < requiredSpace) {
      throw new Error('Hedef sürücüde yeterli disk alanı yok!');
    }

    // Yazma yetkisi testi
    const testFilePath = path.join(newLocation, '.write_test_' + Date.now());
    fs.writeFileSync(testFilePath, 'test');
    fs.unlinkSync(testFilePath);
  } catch (writeErr) {
    console.error('Yeni veri konumuna yazma yetkisi veya disk alanı hatası:', writeErr);
    throw new Error(writeErr.message.includes('disk alanı') 
      ? 'Hedef sürücüde yeterli disk alanı yok!' 
      : 'Seçilen klasöre yazma yetkiniz bulunmuyor. Lütfen başka bir klasör seçin.');
  }

  // Kopyalanan dosyaları takip et (hata durumunda güvenli rollback temizliği için)
  const copiedFiles = [];

  try {
    // Mevcut DB'yi kapatmadan önce WAL verisini checkpoint ile ana dosyaya yaz
    if (db) {
      try {
        db.pragma('wal_checkpoint(TRUNCATE)');
      } catch (checkpointErr) {
        console.warn('Veritabanı checkpoint başarısız (kapatma işlemine devam ediliyor):', checkpointErr);
      }
      for (const batch of pendingDeletes.values()) batch.expire();
      db.close();
      db = null;
      _invalidateStatements();
    }

    // Dosyayı kopyala (varsa)
    if (oldPath && fs.existsSync(oldPath)) {
      copyFileWithRetry(oldPath, newPath);
      copiedFiles.push(newPath);

      // WAL ve SHM dosyalarını da kopyala
      const walPath = oldPath + '-wal';
      const shmPath = oldPath + '-shm';
      if (fs.existsSync(walPath)) {
        try {
          copyFileWithRetry(walPath, newPath + '-wal', 2, 100);
          copiedFiles.push(newPath + '-wal');
        } catch (e) {
          console.warn('WAL kopyalanamadı (yoksayılıyor):', e);
        }
      }
      if (fs.existsSync(shmPath)) {
        try {
          copyFileWithRetry(shmPath, newPath + '-shm', 2, 100);
          copiedFiles.push(newPath + '-shm');
        } catch (e) {
          console.warn('SHM kopyalanamadı (yoksayılıyor):', e);
        }
      }
    }

    // Görsel dosyalarını kopyala
    if (fs.existsSync(oldImagesDir)) {
      if (!fs.existsSync(newImagesDir)) {
        fs.mkdirSync(newImagesDir, { recursive: true });
      }
      const files = fs.readdirSync(oldImagesDir);
      for (const file of files) {
        const oldFilePath = path.join(oldImagesDir, file);
        const newFilePath = path.join(newImagesDir, file);
        try {
          copyFileWithRetry(oldFilePath, newFilePath);
          copiedFiles.push(newFilePath);
        } catch (e) {
          console.error(`Görsel kopyalanamadı: ${file}`, e);
          throw new Error(`Görsel dosyası kopyalanamadı (${file}): ${e.message}`);
        }
      }
    }

    // Yeni konumda aç — şifreleme seçeneklerini mutlaka geçir
    initialize(newLocation, '', currentDbOptions);

    // SQLite bütünlük kontrolü yap
    const checkResult = db.pragma('integrity_check');
    if (!checkResult || !checkResult[0] || checkResult[0].integrity_check !== 'ok') {
      throw new Error('Veritabanı bütünlük kontrolü başarısız oldu!');
    }

    // Veritabanındaki görsel yollarını yeni konuma göre güncelle
    if (fs.existsSync(newImagesDir)) {
      const oldImagesPathNormalized = oldImagesDir.replace(/\\/g, '/');
      const newImagesPathNormalized = newImagesDir.replace(/\\/g, '/');

      db.prepare(`
        UPDATE clipboard_history 
        SET image_path = replace(replace(image_path, ?, ?), ?, ?)
        WHERE image_path IS NOT NULL
      `).run(
        oldImagesDir, newImagesDir,
        oldImagesPathNormalized, newImagesPathNormalized
      );
    }

    // Ayarı kaydet
    saveSetting('dataLocation', newLocation);

    // Eski veritabanı dosyalarını ve eski görselleri güvenle sil
    if (oldPath && fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
        const walPath = oldPath + '-wal';
        const shmPath = oldPath + '-shm';
        if (fs.existsSync(walPath)) try { fs.unlinkSync(walPath); } catch (e) {}
        if (fs.existsSync(shmPath)) try { fs.unlinkSync(shmPath); } catch (e) {}
      } catch (e) {
        console.warn('Eski veritabanı dosyaları silinemedi:', e);
      }
    }

    if (fs.existsSync(oldImagesDir)) {
      try {
        const files = fs.readdirSync(oldImagesDir);
        for (const file of files) {
          try { fs.unlinkSync(path.join(oldImagesDir, file)); } catch (e) {}
        }
        try { fs.rmdirSync(oldImagesDir); } catch (e) {}
      } catch (e) {
        console.warn('Eski images klasörü temizlenemedi:', e);
      }
    }

    return true;
  } catch (err) {
    console.error('Veritabanı taşıma hatası:', err);
    
    // Hata durumunda yeni açılan kilitleri temizle ve yarıda kalmış yeni dosyaları sil
    try {
      if (db) {
        for (const batch of pendingDeletes.values()) batch.expire();
        db.close();
        db = null;
      }
      
      // Sadece bu taşıma sırasında kopyalanan dosyaları diskten sil (Rollback)
      for (const file of copiedFiles) {
        if (fs.existsSync(file)) {
          try { fs.unlinkSync(file); } catch (e) {}
        }
      }
      
      // Eğer newImagesDir klasörü tarafımızdan oluşturulup içi boş kaldıysa kaldır
      if (fs.existsSync(newImagesDir)) {
        try {
          const files = fs.readdirSync(newImagesDir);
          if (files.length === 0) {
            fs.rmdirSync(newImagesDir);
          }
        } catch (e) {}
      }
    } catch (cleanupErr) {
      console.warn('Geri dönüş temizliği başarısız:', cleanupErr);
    }

    // Eski konumda tekrar aç ve yükle — şifreleme seçeneklerini koru
    try {
      const oldLocationCustom = oldLocation === userDataPath ? '' : oldLocation;
      initialize(userDataPath, oldLocationCustom, currentDbOptions);
    } catch (fallbackErr) {
      console.error('Fallback açma hatası:', fallbackErr);
    }
    throw err;
  }
}

/**
 * Mevcut veritabanı yolunu döner.
 */
function getDbPath() {
  return dbPath;
}

// ═══════════════════════════════════════════════════════════════
// Module Exports
// ═══════════════════════════════════════════════════════════════

module.exports = {
  // Başlatma & Bağlantı
  initialize,
  close,
  isReady,
  getDbPath,
  changeLocation,

  // Clipboard
  addClipboardItem,
  getClipboardItemById,
  touchClipboardItem,
  updateClipboardItem,
  getClipboardHistory,
  deleteClipboardItem,
  deleteClipboardItemsBatch,
  clearHistory,
  togglePin,
  toggleFavorite,
  cleanupExpiredHistory,

  // Notes
  addNote,
  updateNote,
  getNoteById,
  getNotes,
  deleteNote,
  deleteNotesBatch,
  previewBatch,
  deleteWithUndo,
  undoBatch,
  reorderNotes,
  resetNoteOrder,
  toggleFavoriteNote,
  togglePinNote,
  updateNoteDate,

  // Categories
  addCategory,
  updateCategory,
  getCategoryById,
  getCategories,
  deleteCategory,
  reorderCategories,
  getDefaultCategoryId,

  // Settings
  getSetting,
  saveSetting,
  saveWindowState,
  getAllSettings,

  // Stats
  getStats,

  // Import / Export
  exportAll,
  importAll,
  cleanupOrphanImages,
};

/**
 * Veritabanında kaydı bulunmayan yetim (orphan) görsel dosyalarını diskten siler.
 */
function cleanupOrphanImages() {
  try {
    if (!dbPath) return;
    const baseDir = path.dirname(dbPath);
    const imagesDir = path.join(baseDir, 'images');
    
    if (!fs.existsSync(imagesDir)) return;

    // 1. Veritabanındaki tüm geçerli görsel yollarını al ve normalize et
    const dbImages = db.prepare(
      "SELECT image_path FROM clipboard_history WHERE image_path IS NOT NULL"
    ).all();
    
    const dbPathsSet = new Set(
      dbImages.map(img => path.normalize(img.image_path).toLowerCase())
    );

    for (const batch of pendingDeletes.values()) {
      if (batch.table !== 'clipboard_history') continue;
      for (const row of batch.rows) {
        if (row.image_path) dbPathsSet.add(path.normalize(row.image_path).toLowerCase());
      }
    }

    // 2. Klasördeki tüm dosyaları oku ve listede yoksa sil
    const files = fs.readdirSync(imagesDir);
    
    for (const file of files) {
      if (!/^(?:clip|imported)_[\w-]+\.png$/i.test(file)) continue;
      const filePath = path.join(imagesDir, file);
      const normalizedFilePath = path.normalize(filePath).toLowerCase();
      
      if (!dbPathsSet.has(normalizedFilePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (err) {
          console.error(`Yetim görsel silinemedi (${file}):`, err);
        }
      }
    }
    
  } catch (err) {
    console.error('Yetim görsel temizleme hatası:', err);
  }
}
