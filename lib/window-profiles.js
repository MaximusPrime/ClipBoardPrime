'use strict';

const WORKSPACE_MODES = Object.freeze(['clipboard', 'notes']);

function normalizeWorkspaceMode(mode) {
  return WORKSPACE_MODES.includes(mode) ? mode : 'clipboard';
}

function workspaceBoundsKey() {
  return 'windowBounds';
}

// Match the settings navigation breakpoint, excluding the native window frame.
const WIDE_CONTENT_WIDTH = 769;

function windowProfileKey(mode) {
  if (mode === 'compact') return 'compactProfileBounds';
  if (mode === 'wide') return 'wideProfileBounds';
  throw new Error('Geçersiz pencere modu.');
}

function profileBounds(mode, current, area, saved, frameWidth = 0) {
  const wide = mode === 'wide';
  const threshold = WIDE_CONTENT_WIDTH + frameWidth;
  const valid = saved && Number.isInteger(saved.width) && Number.isInteger(saved.height)
    && saved.width >= 420 && saved.height >= 520 && (saved.width >= threshold) === wide;
  const width = Math.min(area.width, valid ? saved.width : (wide ? 1000 : 540));
  const height = Math.min(area.height, valid ? saved.height : (wide ? 760 : 640));
  // Preserve relative placement when a monitor moves or its work area changes.
  const previous = saved?.workArea;
  if (valid && previous && [previous.x, previous.y, previous.width, previous.height, saved.x, saved.y].every(Number.isFinite)) {
    const place = (offset, span, free) => Math.round(free * (span > 0 ? Math.max(0, Math.min(1, offset / span)) : 0.5));
    return {
      width, height,
      x: area.x + place(saved.x - previous.x, previous.width - saved.width, area.width - width),
      y: area.y + place(saved.y - previous.y, previous.height - saved.height, area.height - height),
    };
  }
  const onDisplay = valid && Number.isInteger(saved.x) && Number.isInteger(saved.y)
    && saved.x + width / 2 >= area.x && saved.x + width / 2 < area.x + area.width
    && saved.y + height / 2 >= area.y && saved.y + height / 2 < area.y + area.height;
  const x = onDisplay ? saved.x : Math.round(current.x + (current.width - width) / 2);
  const y = onDisplay ? saved.y : Math.round(current.y + (current.height - height) / 2);
  return {
    width, height,
    x: Math.min(Math.max(x, area.x), area.x + area.width - width),
    y: Math.min(Math.max(y, area.y), area.y + area.height - height),
  };
}

// Window movement keeps the size. Manual resizing clips the dragged edges
// first so the opposite corner stays anchored.
function fitWorkArea(bounds, area, resizing = false) {
  function axis(start, size, origin, length, minimum) {
    const end = origin + length;
    if (resizing) {
      const far = Math.min(start + size, end);
      start = Math.max(start, origin);
      size = far - start;
    }
    size = Math.min(length, Math.max(minimum, size));
    return [Math.max(origin, Math.min(start, end - size)), size];
  }
  const [x, width] = axis(bounds.x, bounds.width, area.x, area.width, 420);
  const [y, height] = axis(bounds.y, bounds.height, area.y, area.height, 520);
  return { x, y, width, height };
}

// Try the other side of the pointer before clamping against the taskbar.
function cursorBounds(cursor, area, size) {
  const width = Math.min(area.width, size.width);
  const height = Math.min(area.height, size.height);
  function axis(point, start, length, extent) {
    const end = start + length - extent;
    if (point + 12 <= end) return point + 12;
    if (point - 12 - extent >= start) return point - 12 - extent;
    return Math.max(start, Math.min(point + 12, end));
  }
  return {
    x: axis(cursor.x, area.x, area.width, width),
    y: axis(cursor.y, area.y, area.height, height),
    width, height,
  };
}

function defaultWorkspaceBounds(_mode, current = {}) {
  const position = {
    x: Number.isFinite(Number(current.x)) ? Number(current.x) : 100,
    y: Number.isFinite(Number(current.y)) ? Number(current.y) : 100,
  };
  return { ...position, width: 540, height: 640 };
}

module.exports = {
  WORKSPACE_MODES,
  normalizeWorkspaceMode,
  workspaceBoundsKey,
  WIDE_CONTENT_WIDTH,
  windowProfileKey,
  fitWorkArea,
  profileBounds,
  cursorBounds,
  defaultWorkspaceBounds,
};
