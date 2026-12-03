// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh loom, steered by a simple autopilot that weaves the best word it
// can find — preferring one that completes a pattern card — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { findWords } from './solver.js';
import { patternDef } from './patterns.js';

/** The cells a thread already covers, for the solver's double-letter scoring. */
function threadedCells(state) {
  const cells = new Set();
  for (const thread of state.threads) for (const cell of thread.cells) cells.add(cell);
  return cells;
}

/** The best word on the board, preferring one that completes a pattern card. */
function pickWord(loom, preferPattern = true) {
  const state = loom.state;
  const words = findWords(state.letters, threadedCells(state), 40);
  if (words.length === 0) return null;
  if (preferPattern) {
    const open = state.patterns.filter((card) => !card.done);
    for (const entry of words) {
      if (open.some((card) => patternDef(card.id).test(entry.word))) return entry;
    }
  }
  return words[0];
}

/** Weave one autopilot word, spending `seconds` of round time on it. */
function weaveOne(loom, seconds, preferPattern = true) {
  const entry = pickWord(loom, preferPattern);
  if (!entry) return false;
  loom.state.path = [...entry.cells];
  loom.weave();
  loom.tick(seconds);
  return true;
}

/**
 * Set `loom` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, loom) {
  loom.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const wordsToWeave = name === 'end' ? 14 : 6;
  for (let i = 0; i < wordsToWeave; i += 1) {
    if (loom.state.roundOver) break;
    // The end scene plays like a person, not a pattern-hunting machine: it chases a
    // pattern card only every other word.
    if (!weaveOne(loom, name === 'end' ? 11 : 9, name !== 'end' || i % 2 === 0)) {
      loom.shuffle();
      if (!weaveOne(loom, 9, false)) break;
    }
  }
  if (name === 'end') {
    // Spend the rest of the round, then let the clock run out.
    while (!loom.state.roundOver) {
      if (!weaveOne(loom, 11, loom.state.wordsWoven % 2 === 0)) loom.shuffle();
      if (loom.state.wordsWoven > 30) break;
    }
    loom.tick(loom.state.timeLeft + 1);
    return { screen: SCREEN_OVER, best: loom.state.score };
  }
  // Play scene: a word traced and ready to weave, threads on the board, words woven,
  // and most of the round still to go.
  const entry = pickWord(loom);
  if (entry) loom.state.path = [...entry.cells];
  loom.state.timeLeft = 95;
  loom.state.message = 'The loom is warm — cross a thread for double letters.';
  loom.state.messageKind = 'info';
  loom.state.messageAge = 0;
  return { screen: SCREEN_PLAY, best: loom.state.score };
}
