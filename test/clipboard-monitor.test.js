'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { htmlToPlainText } = require('../lib/content-utils');
const { createClipboardMonitor } = require('../lib/clipboard-monitor');

test('liste, tablo, paragraf ve kod satırları korunur', () => {
  const html = '<style>body{}</style><h2>Başlık</h2><ol start="3"><li><p>A &amp; B</p>' +
    '<ul><li>Alt</li></ul></li><li>C<br>D</li></ol><script>no()</script>' +
    '<table><tr><td>Ad</td><td>Sayı</td></tr><tr><td>Elma</td><td>2</td></tr></table>' +
    '<pre>  a\n    b</pre>';
  assert.equal(htmlToPlainText(html), 'Başlık\n3. A & B\n  • Alt\n4. C\nD\nAd\tSayı\nElma\t2\n  a\n    b');
});

test('silinen metin yeniden kopyalanınca alınır, değişmeyen pano okunmaz', () => {
  let seq = 1;
  let reads = 0;
  const history = [];
  const watcher = createClipboardMonitor(() => seq, () => {
    reads++;
    return { text: 'Not Defteri' };
  }, () => assert.fail('unnecessary hashing'), item => history.push(item.text));
  watcher.baseline();
  seq++;
  watcher.check();
  history.length = 0;
  for (let i = 0; i < 10000; i++) watcher.check();
  assert.equal(history.length, 0);
  assert.equal(reads, 1);
  seq++;
  watcher.check();
  assert.deepEqual(history, ['Not Defteri']);
});

test('değişen, kilitli veya kaydedilemeyen pano tekrar denenir', () => {
  let seq = 1;
  let reads = 0;
  let writes = 0;
  const watcher = createClipboardMonitor(() => seq, () => {
    if (++reads === 1) seq++;
    return { text: reads === 2 ? '' : 'test' };
  }, () => '', () => ++writes > 1);
  for (let i = 0; i < 8; i++) watcher.check();
  assert.equal(reads, 4);
  assert.equal(writes, 2);
});

test('sıra numarası yoksa içerik karşılaştırması kullanılır', () => {
  let text = 'a';
  let writes = 0;
  const watcher = createClipboardMonitor(() => 0, () => ({ text }), s => s.text, () => ++writes);
  watcher.baseline();
  watcher.check();
  text = 'b';
  watcher.check();
  watcher.check();
  assert.equal(writes, 1);
});

for (const native of [true, false]) {
  test('duraklatılan kopyalar devam edildiğinde atlanır: ' + (native ? 'Windows' : 'imza'), () => {
    let seq = 7;
    let text = 'initial';
    let reads = 0;
    const saved = [];
    const monitor = createClipboardMonitor(() => native ? seq : 0,
      () => { reads++; return { text }; }, snapshot => snapshot.text, item => saved.push(item.text));
    monitor.baseline();
    monitor.setPaused(true);
    const before = reads;
    for (const copy of ['private first', 'private last']) {
      seq++;
      text = copy;
      monitor.check();
    }
    assert.equal(reads, before);
    monitor.setPaused(false);
    monitor.check();
    assert.deepEqual(saved, []);
    seq++;
    text = 'public';
    monitor.check();
    assert.deepEqual(saved, ['public']);
  });
}
