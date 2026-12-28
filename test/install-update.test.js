const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const { selectAsset, download, installUpdate } = require('../lib/install-update');

const data = Buffer.from('test package');
const hash = crypto.createHash('sha256').update(data).digest('hex');
function asset(type) {
  const name = 'ClipBoardPrime.' + type + '.1.0.8.exe';
  return {
    name, state: 'uploaded', size: data.length, digest: 'sha256:' + hash,
    browser_download_url: 'https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.8/' + name,
  };
}
const release = { tag_name: 'v1.0.8', assets: [asset('Portable'), asset('Setup.Recommended')] };
const choose = (info, portable = false) => selectAsset(info, 'v1.0.8', '1.0.7', portable);

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbp-package-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('update uses the installed edition and exact GitHub download URL', () => {
  assert.match(choose(release).url, /Setup\.Recommended/);
  assert.match(choose(release, true).url, /Portable/);
  assert.equal(choose(release).hash, hash);
  for (const invalid of [{ draft: true }, { prerelease: true }, { tag_name: 'v1.0.9' }, { assets: [] }]) {
    assert.throws(() => choose({ ...release, ...invalid }));
  }
  assert.throws(() => selectAsset(release, 'v1.0.8', '1.0.8', false));
  assert.throws(() => selectAsset(release, 'v1.0.8', '1.1.0', false));
  for (const invalid of [{ digest: null }, { size: -2 }, { state: 'new' },
    { browser_download_url: 'https://example.org/file.exe' }, { size: 600000000 }]) {
    assert.throws(() => choose({ ...release, assets: [{ ...release.assets[1], ...invalid }] }));
  }
});

test('update streams the expected package and reports completion', async t => {
  const file = path.join(fixture(t), 'test.exe');
  const progress = [];
  t.mock.method(global, 'fetch', async url => url === choose(release).url
    ? Response.redirect('https://release-assets.githubusercontent.com/test', 302) : new Response(data));
  await download(choose(release), file, new AbortController().signal, p => progress.push(p));
  assert.equal(progress.at(-1), 100);
  assert.deepEqual(fs.readFileSync(file), data);
});

test('update rejects unrelated download hosts, damaged data and cancelled transfers', async t => {
  const temp = fixture(t);
  let response;
  t.mock.method(global, 'fetch', async url => url.includes('api.github.com')
    ? Response.json(release) : response);
  for (response of [Response.redirect('https://example.org/file.exe'), new Response('bad'),
    new Response('test packagE'), new Response('too many bytes'), new Response(null, { status: 403 })]) {
    await assert.rejects(installUpdate({ expected: 'v1.0.8', current: '1.0.7', temp,
      signal: new AbortController().signal, progress() {} }));
    assert.deepEqual(fs.readdirSync(temp), []);
  }
  await assert.rejects(installUpdate({ expected: 'v1.0.8', current: '1.0.7', temp,
    signal: AbortSignal.abort(), progress() {} }), { name: 'AbortError' });
  assert.deepEqual(fs.readdirSync(temp), []);
});
