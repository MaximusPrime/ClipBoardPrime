'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { isNewer, releaseInfo } = require('./updates');

function selectAsset(release, expected, current, portable) {
  const tag = release.tag_name;
  if (tag !== expected || !isNewer(tag, current) || release.draft || release.prerelease) {
    throw new Error('Release changed or is not newer');
  }
  const name = 'ClipBoardPrime.' + (portable ? 'Portable.' : 'Setup.Recommended.')
    + tag.replace(/^v/, '') + '.exe';
  const url = 'https://github.com/MaximusPrime/ClipBoardPrime/releases/download/' + tag + '/' + name;
  const asset = release.assets?.find(item => item.name === name);
  if (!asset || asset.state !== 'uploaded' || asset.browser_download_url !== url
      || !/^sha256:[a-f0-9]{64}$/i.test(asset.digest)
      || !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > 512 * 1024 * 1024) {
    throw new Error('Missing or invalid Windows release asset');
  }
  return { url, size: asset.size, hash: asset.digest.slice(7).toLowerCase() };
}

async function download(asset, file, signal, progress) {
  const options = { redirect: 'manual', signal, headers: { 'User-Agent': 'ClipBoardPrime' } };
  let response = await fetch(asset.url, options);
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    await response.body?.cancel();
    const target = new URL(response.headers.get('location'));
    if (!['https://release-assets.githubusercontent.com', 'https://objects.githubusercontent.com'].includes(target.origin)
        || target.username || target.password) throw new Error('Unexpected download location');
    response = await fetch(target, options);
  }
  if (response.status !== 200 || !response.body) throw new Error('Download failed');
  let bytes = 0;
  let previous = -1;
  const hash = crypto.createHash('sha256');
  await pipeline(response.body, async function* (source) {
    for await (const chunk of source) {
      bytes += chunk.length;
      if (bytes > asset.size) throw new Error('Unexpected package size');
      hash.update(chunk);
      const percent = Math.floor(bytes * 100 / asset.size);
      if (percent !== previous) progress(percent);
      previous = percent;
      yield chunk;
    }
  }, fs.createWriteStream(file, { flags: 'wx' }), { signal });
  if (bytes !== asset.size || hash.digest('hex') !== asset.hash) throw new Error('Integrity check failed');
}

// Only the bundled helper receives paths. No release content is run as shell text.
function handoff(file, hash, portableFile, errorMessage, signal, helper) {
  return new Promise((resolve, reject) => {
    const child = spawn(helper, [], {
      cwd: path.dirname(helper), detached: true, windowsHide: true, stdio: 'ignore',
      env: {
        ...process.env, CBP_FILE: file, CBP_HASH: hash, CBP_PARENT: String(process.pid),
        CBP_PORTABLE: portableFile || '', CBP_ORIGINAL: process.execPath, CBP_FAILURE: errorMessage,
      },
    });
    // A detached Windows process can outlive the portable launcher. Use
    // a readiness file because it does not inherit the parent's console.
    const dir = path.dirname(file);
    const timer = setTimeout(fail, 25000);
    const polling = setInterval(() => {
      if (signal.aborted) return fail();
      if (!fs.existsSync(path.join(dir, 'ready'))) return;
      try {
        fs.writeFileSync(path.join(dir, 'install'), '', { flag: 'wx' });
      } catch { return fail(); }
      cleanup();
      child.unref();
      resolve();
    }, 100);
    function cleanup() {
      clearTimeout(timer);
      clearInterval(polling);
      child.removeListener('exit', fail);
      child.removeListener('error', fail);
    }
    function fail() {
      cleanup();
      child.kill();
      reject(new Error('Could not start update helper'));
    }
    child.once('error', fail);
    child.once('exit', fail);
  });
}

async function installUpdate({ expected, current, portableFile, temp, userData, signal, progress, errorMessage }) {
  const asset = selectAsset(await releaseInfo(), expected, current, Boolean(portableFile));
  signal.throwIfAborted();
  const base = portableFile ? path.dirname(portableFile) : temp;
  const dir = await fs.promises.mkdtemp(path.join(base, 'cbp-update-'));
  const file = path.join(dir, 'update.exe');
  try {
    await download(asset, file, AbortSignal.any([signal, AbortSignal.timeout(600000)]), progress);
    signal.throwIfAborted();
    // Neither NSIS nor the portable wrapper can replace a running helper.
    const tools = path.join(userData, 'update-tools');
    await fs.promises.mkdir(tools, { recursive: true });
    const helper = path.join(tools, 'ClipBoardPrime.Update.exe');
    const source = path.join(process.resourcesPath, 'ClipBoardPrime.Update.exe');
    await fs.promises.copyFile(source, helper);
    await handoff(file, asset.hash, portableFile, errorMessage, signal, helper);
  } catch (error) {
    await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 3 });
    throw error;
  }
}

module.exports = { installUpdate, selectAsset, download, handoff };
