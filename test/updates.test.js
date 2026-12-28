const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { createUpdates, isNewer, latestRelease } = require('../lib/updates');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbp-updates-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'updates.json');
}

test('stable tags compare numerically and ignore invalid releases', () => {
  assert.ok(isNewer('v1.0.10','1.0.9'));
  for (const tag of ['v1.0.5','v1.0.6','v2.0.0-beta','v2.0.0/other',null]) {
    assert.equal(isNewer(tag, '1.0.6'), false);
  }
});

test('daily checks require consent, survive restarts and notify once per release', async t => {
  const file = fixture(t);
  const alerts = [];
  let clock = Date.now(), calls = 0, tag = 'v1.0.7';
  const open = () => createUpdates(file, '1.0.6', v => alerts.push(v),
    async () => { calls++; return tag; }, () => clock);
  const updates = open();
  await updates.check();
  assert.equal(calls, 0);
  updates.setDaily(true);
  await Promise.all([updates.check(), updates.check()]);
  await open().check();
  assert.equal(calls, 1);
  clock += 86400000;
  await open().check();
  assert.equal(calls, 2);
  tag = 'v1.0.8';
  clock += 86400000;
  await open().check();
  assert.deepEqual(alerts, ['v1.0.7', 'v1.0.8']);
  updates.setDaily(false);
  clock += 86400000;
  await open().check();
  assert.equal(calls, 3);
});

test('manual checks work offline without reporting a false current version', async t => {
  const updates = createUpdates(fixture(t), '1.0.6', assert.fail, async () => { throw Error('offline'); });
  const result = await updates.check(true);
  assert.ok(result.failed);
  assert.equal(result.checked, 0);
  assert.equal(result.daily, false);
});

test('GitHub request has a fixed endpoint and skips prereleases', async t => {
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/MaximusPrime/ClipBoardPrime/releases/latest');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    return { ok: true, json: async () => ({ tag_name: 'v1.2.0', prerelease: true }) };
  });
  await assert.rejects(latestRelease(), /Invalid stable/);
});

test('update labels and placeholders match in every supported language', () => {
  const english = require('../src/locales/en.json').updates;
  for (const language of ['tr', 'pt-BR', 'zh']) {
    const labels = require('../src/locales/' + language + '.json').updates;
    assert.deepEqual(Object.keys(labels).sort(), Object.keys(english).sort());
    for (const [key, text] of Object.entries(english)) {
      assert.ok(labels[key].trim(), language + '/' + key);
      assert.deepEqual(labels[key].match(/{{\w+}}/g), text.match(/{{\w+}}/g), key);
    }
  }
});
