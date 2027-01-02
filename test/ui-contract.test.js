const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('yönetici oturumunda yeniden başlatma eylemi gizlenir, kalıcı tercih kullanılabilir kalır', async () => {
  const source = read('src/js/settings.js');
  const refresh = source.match(/async function refreshPrivilegeStatus\(\) \{[\s\S]*?\n  \}/)[0];
  const elements = {
    adminStatus: { classList: { toggle() {} } },
    alwaysAdmin: {},
    restartAsAdminBtn: {},
  };
  const data = { isAdministrator: false, canRelaunch: true };
  const window = {
    api: { getPrivilegeStatus: async () => ({ success: true, data }) },
    i18n: { t: key => key },
  };
  const update = require('node:vm').runInNewContext('(' + refresh + ')', { elements, window });
  for (const elevated of [false, true, false]) {
    data.isAdministrator = elevated;
    await update();
    assert.equal(elements.restartAsAdminBtn.hidden, elevated);
    assert.equal(elements.alwaysAdmin.disabled, false);
    assert.equal(elements.adminStatus.textContent, elevated ? 'settings.adminActive' : 'settings.adminNormal');
  }
  assert.match(read('src/index.html'), /id="restart-as-admin-btn"[^>]* hidden/);
  assert.match(read('src/styles/main.css'), /#restart-as-admin-btn\[hidden\][^{]*\{\s*display: none/);
});

test('statik arayüz kodu inline stil üretmez', () => {
  const sources = [
    read('src/index.html'),
    ...fs.readdirSync(path.join(root, 'src', 'js'))
      .filter((filename) => filename.endsWith('.js'))
      .map((filename) => read(path.join('src', 'js', filename))),
  ];

  assert.equal(
    sources.some((source) => /\bstyle\s*=\s*["']/.test(source)),
    false,
    'HTML veya renderer şablonlarında inline style kullanılmamalı',
  );
});

test('CSS geçişleri tüm özellikleri hedeflemez', () => {
  const css = read('src/styles/main.css');
  assert.equal(
    /transition\s*:\s*all\b/.test(css),
    false,
    'transition: all yerine değişen özellikler açıkça belirtilmeli',
  );
});

test('renderer tarafından kullanılan statik element kimlikleri HTML içinde bulunur', () => {
  const html = read('src/index.html');
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  const runtimeIds = new Set([
    'initial-panel-width-style',
    'image-viewer-modal',
    'portable-warning-box',
  ]);
  const missing = [];

  for (const filename of fs.readdirSync(path.join(root, 'src', 'js'))) {
    if (!filename.endsWith('.js')) continue;
    const source = read(path.join('src', 'js', filename));
    for (const match of source.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
      if (!htmlIds.has(match[1]) && !runtimeIds.has(match[1])) {
        missing.push(`${filename}: #${match[1]}`);
      }
    }
  }

  assert.deepEqual(missing, []);
});

test('preload invoke kanallarının ana süreçte bir handler karşılığı vardır', () => {
  const preload = read('preload.js');
  const main = read('main.js');
  const invokeBlock = preload.match(/const ALLOWED_INVOKE_CHANNELS = \[([\s\S]*?)\];/);
  assert.ok(invokeBlock, 'Preload invoke izin listesi bulunamadı');

  const allowed = [...invokeBlock[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  const handlers = new Set(
    [...main.matchAll(/ipcMain\.handle\(['"]([^'"]+)['"]/g)].map((match) => match[1])
  );
  const missing = allowed.filter((channel) => !handlers.has(channel));
  assert.deepEqual(missing, []);
});

test('IPC handlerları renderer penceresi oluşturulmadan önce kaydedilir', () => {
  const mainSource = read('main.js');
  const registerIndex = mainSource.lastIndexOf('registerIPCHandlers();');
  const createIndex = mainSource.lastIndexOf('createWindow();');

  assert.ok(registerIndex >= 0, 'registerIPCHandlers çağrısı bulunamadı');
  assert.ok(createIndex >= 0, 'createWindow çağrısı bulunamadı');
  assert.ok(
    registerIndex < createIndex,
    'Renderer IPC çağrıları başlamadan önce handlerlar kaydedilmelidir'
  );
});

test('pano öğesi olayları öğe kapsamındaki bağlama fonksiyonunda kalır', () => {
  const source = read('src/js/clipboard-panel.js');
  const contextMenuBlock = source.match(
    /function setupContextMenuActions\(\) \{([\s\S]*?)\r?\n  \}\r?\n\r?\n  async function executeItemAction/
  );

  assert.ok(contextMenuBlock, 'setupContextMenuActions fonksiyonu bulunamadı');
  assert.doesNotMatch(
    contextMenuBlock[1],
    /\bel\.addEventListener\b/,
    'Öğe kapsamındaki el değişkeni global context-menu kurulumunda kullanılamaz'
  );
});

test('pencere konumu çalışma alanı modunu zorla değiştirmez', () => {
  const source = read('main.js');
  const resolverBlock = source.match(
    /function resolveWorkspaceOpenMode\(\) \{([\s\S]*?)\n\}/
  );

  assert.ok(resolverBlock, 'resolveWorkspaceOpenMode fonksiyonu bulunamadı');
  assert.doesNotMatch(resolverBlock[1], /windowOpenPosition/);
  assert.match(resolverBlock[1], /workspaceOpenMode/);
});

test('imleç yanında açılış seçili ekranı değiştirmeden yalnızca pencereyi konumlandırır', () => {
  const source = read('main.js');
  const positionBlock = source.match(
    /function positionWindowForOpen\(explicitProfile = false\) \{([\s\S]*?)\n\}/
  );

  assert.ok(positionBlock, 'positionWindowForOpen fonksiyonu bulunamadı');
  assert.match(positionBlock[1], /windowOpenPosition/);
  assert.match(positionBlock[1], /setPosition/);
  assert.doesNotMatch(positionBlock[1], /applyWorkspaceMode/);
  assert.doesNotMatch(source, /cursorPresentationState/);
  assert.match(read('src/js/app.js'), /onWindowVisibilityChanged/);
});

test('onboarding tercihleri anında önizlenir ve pencereye uygulanır', () => {
  const source = read('src/js/onboarding.js');
  assert.match(source, /App\.setWorkspaceMode\(selectedWorkspace,\s*true\)/);
  assert.match(source, /addEventListener\('change', previewTheme\)/);
});

test('modal açıkken blur-to-tray pencereyi gizlemez', () => {
  const source = read('main.js');
  const blurBlock = source.match(
    /const _blurHandlerDebounced = debounce\(\(\) => \{([\s\S]*?)\n\}, 80\);/
  );
  assert.ok(blurBlock, 'blur handler bulunamadı');
  assert.match(blurBlock[1], /if \(isModalOpen \|\| Date\.now\(\) < modalProtectionUntil\) return/);
  assert.match(read('src/js/app.js'), /'#settings-modal'/);
});

test('pencere bounds geçişleri eski zamanlayıcı tarafından erken kapatılamaz', () => {
  const source = read('main.js');
  assert.match(source, /workspaceBoundsTransitionId/);
  assert.match(source, /clearTimeout\(workspaceBoundsReleaseTimer\)/);
  assert.match(source, /transitionId === workspaceBoundsTransitionId/);
});

test('Electron renderer navigasyonu ve izinleri varsayılan olarak reddedilir', () => {
  const source = read('main.js');
  assert.match(source, /setWindowOpenHandler\(\(\) => \(\{ action: 'deny' \}\)\)/);
  assert.match(source, /webContents\.on\('will-navigate'/);
  assert.match(source, /setPermissionRequestHandler/);
});

test('kategori görünüm alanları IPC sınırında doğrulanır', () => {
  const source = read('main.js');
  assert.match(source, /requireHexColor\(cat\.color/);
  assert.match(source, /requireCategoryIcon\(cat\.icon\)/);
});

test('temel etkileşimler klavye ve ekran okuyucu desteği taşır', () => {
  const app = read('src/js/app.js');
  const html = read('src/index.html');
  const css = read('src/styles/main.css');
  // Single-workspace UI: resizer is intentionally unused; keyboard cards remain accessible
  assert.match(app, /setupKeyboardShortcuts/);
  assert.match(html, /id="toast-container" role="status" aria-live="polite"/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('Space önizlemesi metin seçimi sırasında açık kalır', () => {
  const source = read('src/js/clipboard-panel.js');
  const css = read('src/styles/main.css');
  assert.match(source, /let previewPinned = false/);
  assert.match(source, /previewPinned = true;\s*showQuickPreview/);
  assert.match(source, /clipboard-quick-preview-body" tabindex="0"/);
  assert.match(css, /\.clipboard-quick-preview-body\s*\{[^}]*user-select:\s*text/s);
});

test('hover kart seçimi ve göz önizleme butonu', () => {
  const clip = read('src/js/clipboard-panel.js');
  const notes = read('src/js/notes-panel.js');
  const utils = read('src/js/utils.js');
  const html = read('src/index.html');
  assert.match(utils, /function hoverSelectCard/);
  assert.match(clip, /Utils\.hoverSelectCard\(el\)/);
  assert.match(notes, /Utils\.hoverSelectCard\(el\)/);
  assert.match(clip, /preview-btn eye-action-btn/);
  assert.match(notes, /detail-btn eye-action-btn/);
  assert.match(notes, /if \(!e\.repeat\) closeDetailModal\(\)/);
  assert.doesNotMatch(html, /setting-hover-preview/);
  assert.doesNotMatch(clip, /hoverPreviewEnabled/);
});

test('etkileşim ayarları pano ve notlarda ayrı bağlı', () => {
  const clip = read('src/js/clipboard-panel.js');
  const notes = read('src/js/notes-panel.js');
  const settings = read('src/js/settings.js');
  const html = read('src/index.html');
  const main = read('main.js');
  const db = read('database/db.js');
  assert.match(html, /id="setting-clipboard-click-opens-preview"/);
  assert.match(html, /id="setting-clipboard-double-click-paste"/);
  assert.match(html, /id="setting-note-content-click-opens-modal"/);
  assert.match(html, /id="setting-note-double-click-opens-modal"/);
  assert.match(settings, /clipboardClickOpensPreview/);
  assert.match(settings, /noteContentClickOpensModal/);
  assert.match(settings, /migrateInteractionSettings/);
  assert.match(main, /clipboardClickOpensPreview/);
  assert.match(main, /noteContentClickOpensModal/);
  assert.match(db, /clipboardClickOpensPreview:\s*'true'/);
  assert.match(db, /noteDoubleClickOpensModal:\s*'false'/);
  assert.match(notes, /noteContentClickOpensModal/);
  assert.match(notes, /noteDoubleClickOpensModal !== 'true'/);
  assert.match(notes, /spaceAction === 'copy'/);
  assert.match(clip, /clipboardClickOpensPreview/);
  assert.match(clip, /clipboardDoubleClickPaste/);
  assert.match(clip, /openPinnedQuickPreview\(item, el\)/);
});


test('Önizleme içerik uzunluğundan bağımsız olarak büyük açılır', () => {
  const source = read('src/js/clipboard-panel.js');
  const positionBlock = source.match(
    /function positionQuickPreview\(preview, owner\) \{([\s\S]*?)\n  \}/
  );
  assert.ok(positionBlock, 'positionQuickPreview fonksiyonu bulunamadı');
  assert.match(positionBlock[1], /vw - margin - width/);
  assert.match(positionBlock[1], /vh - margin - height/);
  assert.match(positionBlock[1], /const margin = 8/);
  assert.doesNotMatch(positionBlock[1], /scrollHeight|COMPACT_MAX_WIDTH/);
  assert.doesNotMatch(positionBlock[1], /owner\.getBoundingClientRect/);
});

test('hızlı önizleme boyutlandırma ve kapanınca sıfırlama sunar', () => {
  const source = read('src/js/clipboard-panel.js');
  const css = read('src/styles/main.css');
  assert.match(source, /function startPreviewResize\(/);
  assert.match(source, /function scheduleQuickPreviewRelayout\(\)/);
  assert.doesNotMatch(source, /data-preview-expand|togglePreviewExpanded/);
  assert.match(source, /data-preview-close/);
  assert.match(source, /data-preview-resize/);
  assert.match(source, /previewPinned = false;\s*previewCustomSize = null/);
  assert.match(source, /visualViewport/);
  assert.match(css, /max-width:\s*calc\(100vw - 16px\)/);
  assert.match(css, /max-height:\s*calc\(100vh - 16px\)/);
  assert.match(css, /\.clipboard-quick-preview-resize/);
  assert.match(read('src/js/clipboard-panel.js'), /<kbd title="Space">Space<\/kbd>/);
});

test('not ve pano detay modalları viewport ile dinamik büyür', () => {
  const css = read('src/styles/main.css');
  const notes = read('src/js/notes-panel.js');
  const html = read('src/index.html');
  assert.match(css, /#note-detail-modal \.note-detail-dialog/);
  assert.match(css, /#clip-detail-modal \.detail-dialog/);
  assert.match(css, /\.detail-dialog\s*\{[^}]*max-height:\s*calc\(100vh/s);
  assert.match(css, /\.detail-dialog-body\s*\{[^}]*max-height:\s*none/s);
  assert.doesNotMatch(css, /\.detail-dialog-body\s*\{\s*max-height:\s*400px/);
  assert.doesNotMatch(html, /id="note-detail-expand-btn"/);
  assert.match(html, /id="note-detail-modal"[^]*?<kbd title="Space">Space<\/kbd>/);
  assert.match(html, /id="note-detail-resize"/);
  assert.doesNotMatch(notes, /toggleDetailExpanded/);
  assert.match(notes, /function applyDetailDialogSize\(\)/);
  assert.match(notes, /function resetDetailDialogSize\(\)/);
  assert.match(notes, /function resetDetailDialogSize\(\) \{\s*detailCustomSize = null/);
});

test('Pano ve Notlar geçiş kontrolü başlık çubuğunda geometrik olarak ortalanır', () => {
  const css = read('src/styles/main.css');
  assert.match(css, /#titlebar\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*minmax\(0, 1fr\) auto minmax\(0, 1fr\)/s);
  assert.match(css, /\.workspace-switcher\s*\{[^}]*justify-self:\s*center/s);
  assert.match(css, /\.titlebar-actions\s*\{[^}]*justify-self:\s*end/s);
});

test('başlık çubuğu ve native pencere çerçevesi Windows Snap kullanımına uygundur', () => {
  const main = read('main.js');
  const css = read('src/styles/main.css');
  const runner = read('scripts/e2e.js');
  assert.match(main, /frame:\s*true/);
  assert.match(main, /movable:\s*true/);
  assert.match(main, /resizable:\s*true/);
  assert.match(main, /maximizable:\s*true/);
  assert.match(main, /thickFrame:\s*true/);
  assert.match(css, /#titlebar\s*\{[^}]*-webkit-app-region:\s*drag/s);
  assert.match(css, /\.titlebar-logo\s*\{[^}]*-webkit-app-region:\s*drag/s);
  assert.match(runner, /snapEligible/);
});

test('klavye kısayolları güvenli kayıt ve düzenleme alanı koruması kullanır', () => {
  const main = read('main.js');
  const app = read('src/js/app.js');
  const notes = read('src/js/notes-panel.js');
  assert.match(main, /function updateGlobalShortcut/);
  assert.match(main, /globalShortcut\.register\(previous/);
  assert.match(main, /Önceki kısayol korundu/);
  assert.match(app, /target\.matches\('input, textarea, select'\)/);
  assert.match(app, /const closeOrder = \[/);
  assert.match(notes, /'e', 'edit'/);
  assert.match(notes, /if \(action\) \{\s*e\.preventDefault\(\)/);
  assert.match(notes, /e\.key === 'Home' \|\| e\.key === 'End'/);
  const clipboard = read('src/js/clipboard-panel.js');
  assert.match(clipboard, /e\.key === 'Home' \|\| e\.key === 'End'/);
});

test('veri konumu taşmaz ve hover seçimi arama/modal odağından çalmaz', () => {
  const css = read('src/styles/main.css');
  const clipboard = read('src/js/clipboard-panel.js');
  const notes = read('src/js/notes-panel.js');
  const utils = read('src/js/utils.js');
  assert.match(css, /\.data-location-row\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) auto[^}]*min-width:\s*0/s);
  assert.match(css, /\.data-location-path\s*\{[^}]*min-width:\s*0/s);
  // Hover kartı seçer ama input/modal odağından çalmaz
  assert.match(utils, /function canHoverSelectCard/);
  assert.match(utils, /matches\('input, textarea, select'\)/);
  assert.match(utils, /modal-overlay\.active/);
  assert.match(clipboard, /Utils\.hoverSelectCard\(el\)/);
  assert.match(notes, /Utils\.hoverSelectCard\(el\)/);
});

test('pano ve not kartlarında yalnızca kısa özet ve doğrudan önizleme var', () => {
  for (const file of ['src/js/notes-panel.js', 'src/js/clipboard-panel.js', 'src/styles/main.css']) {
    assert.doesNotMatch(read(file), /accordion|has-expand|chevronInvite/i);
  }
  assert.match(read('src/js/notes-panel.js'), /class="note-item-preview"/);
  assert.match(read('src/styles/main.css'), /\.note-item-preview,\s*\.clip-item-preview\s*\{[^}]*-webkit-line-clamp: 2/);
});

test('pano kartları içerik uzunluğundan bağımsız kompakt özet gösterir', () => {
  const css = read('src/styles/main.css');
  assert.match(css, /\.clip-item-preview\s*\{[^}]*max-height:\s*2\.9em[^}]*-webkit-line-clamp:\s*2/s);
  assert.match(css, /\.clip-item-image-preview\s*\{[^}]*height:\s*56px/s);
});

test('yerel görsel protokolü ana süreci bloklamaz ve içerik türünü sınırlar', () => {
  const source = read('main.js');
  assert.match(source, /protocol\.handle\('local-file', async/);
  assert.match(source, /fs\.promises\.readFile/);
  assert.doesNotMatch(source, /'\.svg':\s*'image\/svg\+xml'/);
  assert.match(source, /X-Content-Type-Options/);
});

test('kritik ana süreç hataları yalnızca loglanıp devam etmez', () => {
  const source = read('main.js');
  assert.match(source, /function handleFatalProcessError/);
  assert.match(source, /app\.exit\(1\)/);
  assert.match(source, /process\.on\('uncaughtException'.*handleFatalProcessError/s);
});

test('şema migrasyonları başarısız olduğunda başlangıç durdurulur', () => {
  const source = read('database/db.js');
  for (const label of [
    'Notes sort_order migration hatası:',
    'Notes is_favorite migration hatası:',
    'Kategori ikon migrasyon hatası:',
    'URL migrasyon hatası:',
  ]) {
    const index = source.indexOf(label);
    assert.ok(index >= 0, `${label} bulunamadı`);
    assert.match(source.slice(index, index + 140), /throw err/);
  }
});

test('pencere profili kuralları ana süreçten ayrılmış saf bir modüldedir', () => {
  const profiles = require(path.join(root, 'lib', 'window-profiles'));
  assert.equal(profiles.normalizeWorkspaceMode('invalid'), 'clipboard');
  assert.equal(profiles.workspaceBoundsKey('clipboard'), 'windowBounds');
  assert.equal(profiles.workspaceBoundsKey('notes'), 'windowBounds');
  assert.deepEqual(
    profiles.defaultWorkspaceBounds('notes', { x: 20, y: 30 }),
    { x: 20, y: 30, width: 540, height: 640 }
  );
  assert.match(read('main.js'), /require\('\.\/lib\/window-profiles'\)/);
});

test('ilk görünüm ayarları rendererı bloklayan senkron IPC kullanmaz', () => {
  const preload = read('preload.js');
  const main = read('main.js');
  assert.doesNotMatch(preload, /sendSync/);
  assert.doesNotMatch(main, /ipcMain\.on\('get-cached-settings'/);
  assert.match(main, /additionalArguments: \[`--cbp-bootstrap=/);
  assert.match(preload, /function getBootstrapSettings/);
});

test('güvenlik doğrulamaları saf ve bağımsız bir modülde tutulur', () => {
  const validation = require(path.join(root, 'lib', 'input-validation'));
  assert.equal(validation.requireHexColor('#AABBCC'), '#aabbcc');
  assert.equal(validation.requireCategoryIcon('folder'), 'folder');
  assert.throws(() => validation.requireCategoryIcon('<svg>'));
  assert.equal(validation.validateExternalUrl('https://example.com/'), 'https://example.com/');
  assert.throws(() => validation.validateExternalUrl('javascript:alert(1)'));
});

test('kritik responsive yüzeyler sınıf tabanlı ve dar ekran kurallarıyla tanımlıdır', () => {
  const html = read('src/index.html');
  const css = read('src/styles/main.css');
  assert.match(html, /class="modal detail-dialog"/);
  assert.match(html, /class="modal clip-editor-dialog"/);
  assert.match(css, /\.detail-dialog\s*\{/);
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /\.onboarding-modal/);
  const inlineStyleCount = [...html.matchAll(/\sstyle="/g)].length;
  assert.ok(inlineStyleCount <= 55, `Inline stil sayısı yeniden yükseldi: ${inlineStyleCount}`);
});

test('Electron E2E sürücüsü üretimden izole test profili kullanır', () => {
  const main = read('main.js');
  const runner = read('scripts/e2e.js');
  assert.match(main, /process\.argv\.includes\('--e2e'\)/);
  assert.match(main, /CBP_E2E_USER_DATA/);
  assert.match(runner, /mkdtempSync/);
  assert.match(runner, /CBP_E2E_RESULT/);
});

test('modal durumu blur yarışını önlemek için ana süreç onayı bekler', () => {
  const preload = read('preload.js');
  const main = read('main.js');
  assert.match(preload, /setModalOpen: \(isOpen\) => safeInvoke\('set-modal-open'/);
  assert.match(main, /ipcMain\.handle\('set-modal-open'/);
  assert.doesNotMatch(main, /ipcMain\.on\('set-modal-open'/);
  assert.match(main, /modalProtectionUntil/);
});

test('içerik dönüşüm kuralları ana süreçten ayrılmış saf servistedir', () => {
  const content = require(path.join(root, 'lib', 'content-utils'));
  assert.equal(content.htmlToPlainText('<p>Hello<br>World</p>'), 'Hello\nWorld');
  assert.equal(content.areFormatsEqual(['png', 'text'], ['text', 'png']), true);
  assert.equal(content.areFormatsEqual(['png'], ['text']), false);
});

test('toast mesajı HTML şablonuna birleştirilmeden textContent ile yazılır', () => {
  const source = read('src/js/utils.js');
  assert.match(source, /messageElement\.textContent = String\(message\)/);
});

test('Electron E2E reload ve ekran dışı bounds toparlamasını doğrular', () => {
  const main = read('main.js');
  const runner = read('scripts/e2e.js');
  assert.match(main, /webContents\.reload\(\)/);
  assert.match(main, /boundsRecovered/);
  assert.match(runner, /reloadState/);
  assert.match(runner, /Ekran dışı pencere bounds/);
  assert.match(runner, /boundsPersisted/);
  assert.match(runner, /cursorPositionKeepsRememberedBounds/);
  assert.match(runner, /maximizedStatePersisted/);
});

test('kurulum ve veri ayarları gerçek release davranışını doğru açıklar', () => {
  const html = read('src/index.html');
  const onboarding = read('src/js/onboarding.js');
  const tr = JSON.parse(read('src/locales/tr.json'));
  assert.match(html, /id="onboarding-theme"[\s\S]*?<option value="system"/);
  assert.match(onboarding, /settings\?\.globalShortcut \|\| ''\)\.trim\(\) \|\| 'Ctrl\+Shift\+V'/);
  assert.match(onboarding, /id=\"onboarding-ready\"|get\('onboarding-ready'\)/);
  assert.match(onboarding, /createElement\('kbd'\)/);
  assert.match(tr.onboarding.readyDesc, /\{\{shortcut\}\}/);
  assert.match(tr.settings.exportDesc, /\.cpbackup/);
  assert.match(tr.settings.importDesc, /mevcut içeriğe ekleyin/);
  assert.doesNotMatch(tr.settings.portableDesc, /zero-trace|sıfır iz/i);
});

test('HTML çeviri anahtarları bütün dil dosyalarında tanımlıdır', () => {
  const html = read('src/index.html');
  const keys = new Set();
  for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) {
    for (const part of match[1].trim().split(/\s+/)) {
      keys.add(part.replace(/^\[[^\]]+\]/, ''));
    }
  }

  function hasPath(object, dottedPath) {
    return dottedPath.split('.').every((part) => {
      if (!object || !Object.prototype.hasOwnProperty.call(object, part)) return false;
      object = object[part];
      return true;
    });
  }

  for (const language of ['tr', 'en', 'zh', 'pt-BR']) {
    const locale = JSON.parse(read(`src/locales/${language}.json`));
    const missing = [...keys].filter((key) => !hasPath(locale, key));
    assert.deepEqual(missing, [], `${language} dilinde eksik anahtarlar var`);
  }
});

test('pencere konumu kapanışta güvenle saklanır ve geçici imleç konumu son konumu ezmez', () => {
  const source = read('main.js');
  assert.match(source, /getNormalBounds\(\)/);
  assert.match(source, /windowMaximized/);
  assert.match(source, /saveWindowBoundsNow\(\)/);
  assert.match(source, /transientWindowPosition.original.x/);
  assert.match(source, /mainWindow.on\('will-move'/);
  assert.match(source, /if \(persist\) saveWindowBoundsNow\(\)/);
  const opening = source.match(/function positionWindowForOpen\([^)]*\) \{([\s\S]*?)\n\}/)[1];
  assert.match(opening, /mainWindow\.isFullScreen\(\)\) return/);
  assert.match(opening, /if \(mainWindow\.isMaximized\(\)\) return/);
  assert.match(opening, /explicitProfile \? 'last' : db\.getSetting\('cursorWindowProfile'\)/);
});

test('her zaman üstte ayarı izinli, kalıcı ve anında uygulanır', () => {
  const main = read('main.js');
  const settings = read('src/js/settings.js');
  assert.match(main, /'alwaysOnTop', 'windowMaximized'/);
  assert.match(main, /alwaysOnTop: db\.getSetting\('alwaysOnTop'\) === 'true'/);
  assert.match(main, /mainWindow\.setAlwaysOnTop\(value === 'true'\)/);
  assert.match(settings, /saveSetting\('alwaysOnTop', String\(e\.target\.checked\)\)/);
});

test('aktif pencereye yapıştırma sıralı ve doğrulanmış hedefe güvenli biçimde gönderilir', () => {
  const source = read('main.js');
  assert.match(source, /enqueuePasteOperation\(async \(\) =>/);
  assert.match(source, /isValidTargetWindow\(pasteTargetHwnd\)/);
  assert.match(source, /await focusPasteTarget\(pasteTargetHwnd/);
  assert.match(source, /sameNativeWindow\(GetForegroundWindow\(\), hwnd\)/);
  assert.match(source, /touchPastedClipboardItem\(id\);\s*resolve\(\{ success: true \}\)/);
  assert.doesNotMatch(source, /mshta|WScript\.Shell|SendKeys/);
});

test('workspace totals remain in the status bar only', () => {
  const html = read('src/index.html');
  assert.doesNotMatch(html, /workspace-count|status-pinned|id="(?:clipboard|notes)-count"/);
  for (const id of ['status-clips', 'status-notes']) assert.ok(html.includes('id="' + id + '"'));
});

test('notes title bar puts creation first and deletion next to settings', () => {
  const header = read('src/index.html').split('titlebar-panel-actions-notes')[1].split('</header>')[0];
  assert.deepEqual([...header.matchAll(/<button [^>]*id="([^"]+)"/g)].map(m => m[1]),
    ['new-note-btn', 'manage-categories-btn', 'notes-select-btn', 'settings-btn']);
});

test('ayarlar sekiz sekmede doğru denetimleri içerir', () => {
  const html = read('src/index.html');
  const panels = {
    general: ['setting-theme', 'setting-language', 'reset-window-bounds-btn'],
    clipboard: ['setting-clipboard-open-filter', 'quick-action-settings-list', 'setting-history-limit', 'setting-retention-days', 'setting-hide-after-paste'],
    notes: ['setting-notes-open-filter', 'notes-quick-action-settings-list', 'settings-categories'],
    shortcuts: ['setting-shortcut', 'setting-notes-shortcut', 'setting-space-key-action'],
    advanced: ['setting-sensitive', 'restart-as-admin-btn', 'setting-poll-interval'],
    data: ['change-data-location-btn', 'export-data-btn'],
    guide: ['settings-guide'],
    about: ['check-updates', 'about-app-version'],
  };
  const sections = html.split(/<div class="settings-section(?: active)?"/).slice(1);
  assert.equal(sections.length, 8);
  assert.deepEqual([...html.matchAll(/class="settings-tab(?: active)?" id="tab-([a-z]+)"/g)].map(m => m[1]), Object.keys(panels));
  Object.entries(panels).forEach(([key, controls], index) => {
    assert.ok(html.includes(`aria-controls="settings-${key}"`));
    assert.ok(sections[index].includes(`aria-labelledby="tab-${key}"`));
    for (const id of controls) assert.ok(sections[index].includes(`id="${id}"`), id);
  });
});

test('i18n yalnızca varsayılan İngilizce dile fallback yapar', () => {
  const source = read('src/js/i18n.js');
  assert.match(source, /resolve\(translations\[DEFAULT_LANG\], key\)/);
  assert.doesNotMatch(source, /resolve\(translations\['tr'\], key\)/);
  assert.doesNotMatch(source, /resolve\(translations\['zh'\], key\)/);
  assert.doesNotMatch(source, /resolve\(translations\['pt-BR'\], key\)/);
});

test('dil yalnızca ayar kalıcı olarak kaydedilirse arayüze uygulanır', () => {
  const source = read('src/js/settings.js');
  assert.match(source, /const saved = await saveSetting\('language', lang, false\)/);
  assert.match(source, /if \(!saved\)[\s\S]*?e\.target\.value = window\.i18n\?\.getLanguage\(\) \|\| 'en'/);
  assert.match(source, /if \(!saved\)[\s\S]*?return;[\s\S]*?window\.i18n\.setLanguage\(lang\)/);
});

test('seçim sayacı, silme ve not menüsü dört dilde eksiksizdir', () => {
  for (const lang of ['tr', 'en', 'zh', 'pt-BR']) {
    const locale = JSON.parse(read(`src/locales/${lang}.json`));
    for (const key of ['showDetail', 'copy', 'edit', 'pin', 'unpin', 'favorite', 'unfavoriteNote', 'delete']) {
      assert.ok(locale.tooltip[key]?.trim(), lang + ' / ' + key);
    }
    assert.ok(locale.selection.undo?.trim() && locale.confirm.deleteSelectedTitle?.trim(), lang);
    const counted = [locale.selection.selectedCount, locale.selection.acrossPages,
      locale.selection.selectedTotal, locale.selection.keepPinned, locale.selection.keepFavorites,
      locale.selection.deleteCount, locale.selection.restored, locale.toast.itemsDeleted, locale.toast.itemDeletedCount];
    if (lang === 'en' || lang === 'pt-BR') counted.push(locale.selection.selectedCount_plural);
    for (const label of counted) assert.ok(label?.includes('{{count}}'), lang + ' / ' + label);
  }
});

test('kompakt ve geniş pencere boyutları ayrı tutulur ve etkin ekrana sığar', () => {
  const { windowProfileKey, profileBounds } = require('../lib/window-profiles');
  assert.notEqual(windowProfileKey('wide'), windowProfileKey('compact'));
  assert.throws(() => windowProfileKey('unknown'));
  const area = { x: -1280, y: 0, width: 1280, height: 720 };
  const current = { x: -540, y: 0, width: 540, height: 640 };
  assert.deepEqual(profileBounds('wide', current, area, null), { x: -1000, y: 0, width: 1000, height: 720 });
  const saved = { x: -1230, y: 30, width: 890, height: 660 };
  assert.deepEqual(profileBounds('wide', current, area, saved), saved);
  assert.equal(profileBounds('compact', current, area, saved).width, 540);
  assert.equal(profileBounds('wide', current, area, { ...saved, x: 2000 }).x, -890);
});

test('ekran düzeni değişse de profil aynı köşeye döner ve görev çubuğuna taşmaz', () => {
  const { profileBounds } = require('../lib/window-profiles');
  const workArea = { x: 1920, y: 0, width: 1600, height: 960 };
  const saved = { x: 2980, y: 320, width: 540, height: 640, workArea };
  const area = { x: -1280, y: 40, width: 1280, height: 720 };
  assert.deepEqual(profileBounds('compact', area, area, saved), { x: -540, y: 120, width: 540, height: 640 });
  assert.deepEqual(profileBounds('compact', workArea, workArea, saved), { x: 2980, y: 320, width: 540, height: 640 });
});

test('imleç kenarda olduğunda pencere diğer yana açılır ve yalnızca gerekirse küçülür', () => {
  const { cursorBounds } = require('../lib/window-profiles');
  const area = { x: -1280, y: 0, width: 1280, height: 800 };
  const size = { width: 582, height: 612 };
  assert.deepEqual(cursorBounds({ x: -10, y: 790 }, area, size), { x: -604, y: 166, ...size });
  assert.deepEqual(cursorBounds({ x: -1270, y: 32 }, area, size), { x: -1258, y: 44, ...size });
  assert.deepEqual(cursorBounds({ x: -700, y: 400 }, area, { width: 1500, height: 900 }), area);
});

test('pencere görev çubuğuna taşmadan tüm kenarlara oturur', () => {
  const { fitWorkArea } = require('../lib/window-profiles');
  const area = { x: -1280, y: 40, width: 1280, height: 720 };
  const original = { x: -1200, y: 60, width: 540, height: 640 };
  assert.deepEqual(fitWorkArea(original, area), original);
  assert.deepEqual(fitWorkArea({ ...original, x: -1500, y: -90 }, area),
    { ...original, x: -1280, y: 40 });
  assert.deepEqual(fitWorkArea({ ...original, x: -300, y: 410 }, area),
    { ...original, x: -540, y: 120 });
  const tiny = { x: 1920, y: -50, width: 400, height: 480 };
  assert.deepEqual(fitWorkArea(original, tiny), tiny);
});

test('boyut değişirken sürüklenmeyen köşe sabit kalır', () => {
  const { fitWorkArea } = require('../lib/window-profiles');
  const area = { x: 40, y: 0, width: 1200, height: 800 };
  assert.deepEqual(fitWorkArea({ x: -150, y: -40, width: 900, height: 720 }, area, true),
    { x: 40, y: 0, width: 710, height: 680 });
  assert.deepEqual(fitWorkArea({ x: 530, y: 120, width: 900, height: 720 }, area, true),
    { x: 530, y: 120, width: 710, height: 680 });
});
