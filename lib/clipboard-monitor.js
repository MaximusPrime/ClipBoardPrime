'use strict';

// Windows advances the sequence even when the user copies the same text.
// History deletions must never move this cursor.
function createClipboardMonitor(sequence, read, signature, save) {
  let paused = false;
  let lastSequence = 0;
  let lastSignature = '';

  function setPaused(value) {
    if (value === paused) return;
    if (!value) baseline(); // Mark the paused clipboard as seen before accepting events.
    paused = value;
  }

  function baseline() {
    lastSequence = sequence();
    if (!lastSequence) lastSignature = signature(read());
  }

  function check() {
    if (paused) return;
    const before = sequence();
    if (before && before === lastSequence) return;
    const snapshot = read();
    // A writer or delayed rendering changed the clipboard during the read.
    if (before && before !== sequence()) return;
    if (!snapshot.imageHash && !snapshot.text && !snapshot.html) return;
    const key = before ? '' : signature(snapshot);
    if (!before && (!key || key === lastSignature)) return;
    if (save(snapshot)) {
      lastSequence = before;
      lastSignature = key;
    }
  }
  return { baseline, check, setPaused, get paused() { return paused; } };
}

module.exports = { createClipboardMonitor };
