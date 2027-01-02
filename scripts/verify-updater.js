'use strict';

// Exercise the real Windows handoff using a harmless argument recorder in a temporary folder.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { installUpdate } = require('../lib/install-update');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const fixture = path.resolve(__dirname, '../dist/helper/fixture.exe');

async function verify() {
  if (process.argv[2] === '--child') {
    const portable = process.argv[3] === 'portable';
    const original = portable ? path.join(process.cwd(), 'Portable sample.exe') : null;
    const name = 'ClipBoardPrime.' + (portable ? 'Portable' : 'Setup.Recommended') + '.1.0.12.exe';
    const url = 'https://github.com/MaximusPrime/ClipBoardPrime/releases/download/v1.0.12/' + name;
    process.resourcesPath = path.dirname(fixture);
    global.fetch = async request => {
      if (request === url) return new Response(fs.readFileSync(fixture));
      assert.equal(request, 'https://api.github.com/repos/MaximusPrime/ClipBoardPrime/releases/latest');
      return Response.json({ tag_name: 'v1.0.12', assets: [{
        name, browser_download_url: url, size: fs.statSync(fixture).size,
        digest: 'sha256:' + hash(fixture), state: 'uploaded',
      }] });
    };
    await installUpdate({
      expected: 'v1.0.12', current: '1.0.11', portableFile: original, temp: process.cwd(),
      userData: path.join(process.cwd(), 'data'), signal: new AbortController().signal,
      progress() {}, errorMessage: 'Fixture failed',
    });
    return;
  }
  const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  execFileSync(compiler, ['/nologo', '/target:winexe', '/out:' + fixture,
    path.join(__dirname, 'UpdateFixture.cs')], { windowsHide: true });
  for (const edition of ['portable', 'installer']) {
    const dir = fs.mkdtempSync(path.resolve('dist', 'update test Türkçe-'));
    const hasStaging = () => fs.readdirSync(dir).some(name => name.startsWith('cbp-update-'));
    const original = path.join(dir, 'Portable sample.exe');
    fs.writeFileSync(original, 'old');
    fs.mkdirSync(path.join(dir, 'data'));
    const note = path.join(dir, 'data', 'note.txt');
    fs.writeFileSync(note, 'preserve');
    const marker = path.join(dir, 'launched.txt');
    execFileSync(process.execPath, [__filename, '--child', edition], {
      cwd: dir, windowsHide: true, timeout: 35000, env: { ...process.env, CBP_TEST_MARKER: marker },
    });
    for (let i = 0; i < 150 && (!fs.existsSync(marker) || hasStaging()); i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(fs.readFileSync(marker, 'utf8'), edition === 'portable' ? '' : '/S --updated --force-run');
    assert.ok(!hasStaging());
    if (edition === 'portable') assert.equal(hash(original), hash(fixture));
    assert.equal(fs.readFileSync(note, 'utf8'), 'preserve');
    console.log('Windows update handoff OK:', edition);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
