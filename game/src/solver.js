// The solver: what words the loom can actually spell from here. It walks the grid the
// way a finger does — adjacent tiles, diagonals included, never the same tile twice —
// pruning every path the lexicon cannot extend. The hint button and the screenshot
// autopilot both use it; the player never has to.

import { GRID, MIN_WORD } from './config.js';
import { PREFIX_SET, WORD_SET } from './dictionary.js';
import { lengthMultiplier, letterValue } from './letters.js';

const MAX_WORD = 8;

/** The row and column of a tile index. */
export function tileRow(index) {
  return Math.floor(index / GRID);
}

export function tileCol(index) {
  return index % GRID;
}

/** Tiles next to `index`, diagonals included, inside the grid. */
export function neighbours(index) {
  const row = tileRow(index);
  const col = tileCol(index);
  const found = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID && c >= 0 && c < GRID) found.push(r * GRID + c);
    }
  }
  return found;
}

/**
 * The score a word would earn from these `cells`, before the length multiplier, with
 * `threaded` marking the cells a thread already covers (they pay double).
 */
export function wordBaseScore(word, cells, threaded) {
  let sum = 0;
  for (let i = 0; i < word.length; i += 1) {
    const value = letterValue(word[i].toUpperCase());
    sum += threaded && threaded.has(cells[i]) ? value * 2 : value;
  }
  return Math.round(sum * lengthMultiplier(word.length));
}

/**
 * Every word the grid can spell, best first. `letters` is the grid's letter per tile,
 * `threaded` the set of tile indices a thread covers. Caps the search so a busy board
 * never stalls the frame; the best words surface first anyway.
 */
export function findWords(letters, threaded, limit = 60) {
  const found = new Map();
  const used = new Array(letters.length).fill(false);
  const path = [];
  const word = [];

  function walk() {
    const text = word.join('');
    if (text.length >= MIN_WORD && WORD_SET.has(text)) {
      const score = wordBaseScore(text, path, threaded);
      if (!found.has(text) || found.get(text).score < score) {
        found.set(text, { word: text, cells: [...path], score });
      }
      if (found.size >= limit * 4) return;
    }
    if (text.length >= MAX_WORD) return;
    if (text.length > 0 && !PREFIX_SET.has(text)) return;
    const last = path.length === 0 ? null : path[path.length - 1];
    const next = last === null ? letters.map((_, i) => i) : neighbours(last);
    for (const index of next) {
      if (used[index]) continue;
      used[index] = true;
      path.push(index);
      word.push(letters[index].toLowerCase());
      walk();
      word.pop();
      path.pop();
      used[index] = false;
      if (found.size >= limit * 4) return;
    }
  }

  walk();
  return [...found.values()].sort((a, b) => b.score - a.score || b.word.length - a.word.length).slice(0, limit);
}
