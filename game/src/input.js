// Input: the pointer traces words across the loom, the keyboard drives the rest.
// Buttons are drawn on the canvas, so this also owns hit-testing them: the renderer
// reports each frame's buttons, and a pointer press on one runs its action.

import { BOARD, GRID } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_CLEAR = 2;
export const ACTION_PAUSE = 4;
export const ACTION_HELP = 8;
export const ACTION_HINT = 16;
export const ACTION_SHUFFLE = 32;

/** Which tile, if any, sits under canvas point (`x`, `y`) in logical pixels. */
export function tileAt(x, y) {
  const { tile, gap } = BOARD;
  const col = Math.floor((x - BOARD.x + gap / 2) / (tile + gap));
  const row = Math.floor((y - BOARD.y + gap / 2) / (tile + gap));
  if (col < 0 || col >= GRID || row < 0 || row >= GRID) return -1;
  const left = BOARD.x + col * (tile + gap);
  const top = BOARD.y + row * (tile + gap);
  if (x < left || x > left + tile || y < top || y > top + tile) return -1;
  return row * GRID + col;
}

/** A press is inside `rect` ({ x, y, w, h }) when it lands within its edges. */
export function insideRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createInput(canvas) {
  let actions = 0;
  const traces = [];
  let buttons = [];
  let tracing = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width / window.devicePixelRatio,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height / window.devicePixelRatio,
    };
  }

  function pressButton(x, y) {
    for (const button of buttons) {
      if (insideRect(x, y, button.rect)) {
        button.onPress();
        return true;
      }
    }
    return false;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toLogical(event);
    if (pressButton(x, y)) return;
    const tile = tileAt(x, y);
    if (tile !== -1) {
      tracing = true;
      traces.push(tile);
    }
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!tracing) return;
    const { x, y } = toLogical(event);
    const tile = tileAt(x, y);
    if (tile !== -1) traces.push(tile);
  });

  function endTrace() {
    tracing = false;
  }

  canvas.addEventListener('pointerup', endTrace);
  canvas.addEventListener('pointercancel', endTrace);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.key === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.key === 'Backspace' || event.key === 'Escape') actions |= ACTION_CLEAR;
    else if (event.key === ' ' ) actions |= ACTION_CONFIRM;
    else if (event.key === 'p' || event.key === 'P') actions |= ACTION_PAUSE;
    else if (event.key === 'h' || event.key === 'H') actions |= ACTION_HELP;
    else if (event.key === 'i' || event.key === 'I') actions |= ACTION_HINT;
    else if (event.key === 's' || event.key === 'S') actions |= ACTION_SHUFFLE;
  });

  return {
    /** Take the traces since the last call (tile indices, in order). */
    takeTraces() {
      return traces.splice(0, traces.length);
    },
    /** Take the action bits since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The buttons on screen this frame, for hit-testing. */
    setButtons(next) {
      buttons = next;
    },
  };
}
