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

test('daily checks require consent, survive restarts and retain the available version', async t => {
  const file = fixture(t);
  let clock = Date.now(), calls = 0, tag = 'v1.0.7';
  const open = () => createUpdates(file, '1.0.6',
    async () => { calls++; return tag; }, () => clock);
  const updates = open();
  await updates.check();
  assert.equal(calls, 0);
  assert.equal((await updates.setDaily(true)).available, 'v1.0.7');
  await Promise.all([updates.check(), updates.check()]);
  await open().check();
  assert.equal(calls, 1);
  clock += 86400000;
  await open().check();
  assert.equal(calls, 2);
  tag = 'v1.0.8';
  clock += 86400000;
  await open().check();
  assert.equal(open().status().available, 'v1.0.8');
  await updates.setDaily(false);
  clock += 86400000;
  await open().check();
  assert.equal(calls, 3);
});

test('manual checks work offline without reporting a false current version', async t => {
  const updates = createUpdates(fixture(t), '1.0.6', async () => { throw Error('offline'); });
  const result = await updates.check('manual');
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

test('enabling updates after a manual check immediately finds a new release', async t => {
  const file = fixture(t);
  let tag = 'v1.0.10', calls = 0;
  const updates = createUpdates(file, '1.0.10', async () => { calls++; return tag; });
  await updates.check('manual');
  tag = 'v1.0.11';
  const enabling = updates.setDaily(true);
  assert.equal(updates.status().checking, true);
  const result = await enabling;
  assert.equal(result.checking, false);
  assert.equal(result.available, tag);
  await updates.check('startup');
  await updates.check();
  assert.equal(calls, 2);
  assert.equal(updates.status().available, tag);
});

test('daily startup bypasses old attempts and never claims an older installation is current', async t => {
  const file = fixture(t);
  const now = Date.now();
  fs.writeFileSync(file, JSON.stringify({ checked: now, attempt: now, tag: 'v1.0.10', daily: true }));
  let calls = 0;
  const open = () => createUpdates(file, '1.0.10', async () => {
    calls++;
    return 'v1.0.11';
  });
  const updates = open();
  assert.equal(updates.status().checked, 0);
  await Promise.all([updates.check('startup'), updates.check('startup')]);
  await open().check('startup');
  assert.equal(calls, 2);
  assert.equal(open().status().available, 'v1.0.11');
  const upgraded = createUpdates(file, '1.0.11', assert.fail);
  assert.equal(upgraded.status().checked, 0);
  assert.equal(upgraded.status().available, null);
  await upgraded.setDaily(false);
  await upgraded.check('startup');
  assert.equal(upgraded.status().failed, false);
});

test('offline automatic checks retry before the next day and can be cancelled by opting out', async t => {
  let time = Date.now(), count = 0;
  const updates = createUpdates(fixture(t), '1.0.10', async () => {
    if (++count === 1) throw new Error('offline');
    return 'v1.0.11';
  }, () => time);
  assert.equal((await updates.setDaily(true)).failed, true);
  time += 30 * 60 * 1000;
  const retry = updates.check();
  await updates.setDaily(false);
  assert.equal((await retry).daily, false);
  assert.equal((await retry).available, 'v1.0.11');
  assert.equal(count, 2);
});

test('a previous Windows alert does not hide a pending update on an offline restart', async t => {
  const file = fixture(t);
  fs.writeFileSync(file, JSON.stringify({ daily: true, tag: 'v1.0.12', notified: 'v1.0.12' }));
  const updates = createUpdates(file, '1.0.11', async () => { throw Error('offline'); });
  assert.equal(updates.status().available, 'v1.0.12');
  const result = await updates.check('startup');
  assert.ok(result.failed);
  assert.equal(result.available, 'v1.0.12');
  assert.equal(createUpdates(file, '1.0.12').status().available, null);
});
