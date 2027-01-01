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
  let checkedThisSession = false;
  let notifyOnCompletion = false;
  function save(changes) {
    const next = { ...state, ...changes };
    fs.writeFileSync(file, JSON.stringify(next));
    state = next;
  }
  function status() {
    // A result saved before an upgrade cannot confirm the newly installed version.
    const available = isNewer(state.tag, installed) ? state.tag : null;
    const relevant = state.installed === installed || available;
    return {
      daily: state.daily === true,
      checked: relevant && Number.isFinite(state.checked) ? state.checked : 0,
      available,
      checking: Boolean(pending),
      failed: state.failed === true && state.attemptedVersion === installed,
    };
  }
  async function check(reason = 'timer') {
    const automatic = reason !== 'manual';
    if (automatic && !status().daily) return status();
    if (pending) {
      if (automatic) notifyOnCompletion = true;
      return pending;
    }
    const elapsed = now() - state.attempt;
    const interval = state.failed ? 30 * 60 * 1000 : day;
    const startup = reason === 'startup' && !checkedThisSession;
    if (reason !== 'manual' && reason !== 'enabled' && !startup &&
        elapsed >= 0 && elapsed < interval) return status();

    save({ attempt: now(), attemptedVersion: installed });
    checkedThisSession = true;
    notifyOnCompletion = automatic;
    pending = Promise.resolve().then(request).then(tag => {
      if (!parseVersion(tag)) throw new Error('Invalid version');
      save({ tag, installed, checked: now(), failed: false });
    }).catch(() => save({ failed: true })).then(() => {
      const { daily, available, failed } = status();
      if (!failed && notifyOnCompletion && daily && available && state.notified !== available) {
        try {
          if (notify(available) !== false) save({ notified: available });
        } catch (error) {
          console.warn('Update notification:', error.message);
        }
      }
    }).finally(() => { pending = null; }).then(status);
    return pending;
  }
  async function setDaily(daily) {
    if (typeof daily !== 'boolean') throw new TypeError('Invalid update preference');
    const enabled = daily && !status().daily;
    save({ daily });
    return enabled ? check('enabled') : status();
  }
  return { check, status, setDaily };
}

module.exports = { createUpdates, isNewer, latestRelease, releaseInfo };
