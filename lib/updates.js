'use strict';

const fs = require('node:fs');
const endpoint = 'https://api.github.com/repos/MaximusPrime/ClipBoardPrime/releases/latest';
const day = 86400000;

function parseVersion(tag) {
  if (typeof tag !== 'string' || !/^v?\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(tag)) return null;
  return tag.replace(/^v/, '').split('.').map(Number);
}

function isNewer(tag, installed) {
  const next = parseVersion(tag);
  const current = parseVersion(installed);
  if (!next || !current) return false;
  const i = next.findIndex((part, index) => part !== current[index]);
  return i >= 0 && next[i] > current[i];
}

async function releaseInfo() {
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'ClipBoardPrime' },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('GitHub HTTP ' + response.status);
  const release = await response.json();
  if (release.draft || release.prerelease || !parseVersion(release.tag_name)) {
    throw new Error('Invalid stable release');
  }
  return release;
}

async function latestRelease() {
  return (await releaseInfo()).tag_name;
}

// Device preferences stay outside imported database settings.
function createUpdates(file, installed, notify, request = latestRelease, now = Date.now) {
  let state = {};
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data && typeof data === 'object' && !Array.isArray(data)) state = data;
  } catch { /* Missing preferences start with network access off. */ }
  let pending;
  function save(changes) {
    const next = { ...state, ...changes };
    fs.writeFileSync(file, JSON.stringify(next));
    state = next;
  }
  function status() {
    return {
      daily: state.daily === true,
      checked: Number.isFinite(state.checked) ? state.checked : 0,
      available: isNewer(state.tag, installed) ? state.tag : null,
      failed: state.failed === true,
    };
  }
  async function check(manual = false) {
    if (pending) return pending;
    const elapsed = now() - state.attempt;
    if (!manual && (!status().daily || (elapsed >= 0 && elapsed < day))) return status();
    save({ attempt: now() });
    pending = Promise.resolve().then(request).then(tag => {
      if (!parseVersion(tag)) throw new Error('Invalid version');
      save({ tag, checked: now(), failed: false });
      if (!manual && status().daily && status().available && state.notified !== tag) {
        notify(tag);
        save({ notified: tag });
      }
    }, () => save({ failed: true })).then(status).finally(() => { pending = null; });
    return pending;
  }
  function setDaily(daily) {
    if (typeof daily !== 'boolean') throw new TypeError('Invalid update preference');
    save({ daily });
    return status();
  }
  return { check, status, setDaily };
}

module.exports = { createUpdates, isNewer, latestRelease, releaseInfo };
