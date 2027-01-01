'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { nativeText } = require('../lib/native-i18n');

test('Windows notifications and dialogs are complete in all four languages', () => {
  const keys = ['tray.balloonTitle', 'tray.balloonContent', 'updates.available', 'updates.installError',
    'toast.settingFailed', 'status.paused', ...Object.keys(require('../src/locales/en.json').nativeDialog)
      .map(key => 'nativeDialog.' + key)];
  for (const [locale, language] of [['tr-TR', 'tr'], ['zh-CN', 'zh'], ['pt-BR', 'pt-BR'], ['en-US', 'en']]) {
    const data = require('../src/locales/' + language + '.json');
    for (const key of keys) {
      const text = key.split('.').reduce((value, part) => value?.[part], data);
      assert.ok(text?.trim(), language + ' / ' + key);
      assert.equal(nativeText(key, locale), text);
      assert.equal(nativeText(key, language), text);
    }
    assert.match(data.updates.available, /{{version}}/);
    assert.doesNotMatch(data.tray.balloonContent, /Ctrl/i);
  }
  assert.equal(nativeText('tray.balloonContent', 'de-DE'), nativeText('tray.balloonContent', 'en'));
});
