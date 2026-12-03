// The loom itself: the grid, the path the player's finger traces, the threads woven
// words leave behind, the pattern cards, the timer and the score. No drawing and no
// input here — only the rules, so the screenshots can drive the same state a player does.

import {
  GRID, MIN_WORD, ROUND_SECONDS, THREAD_LIFE, PATTERN_BONUS, HINT_COST,
  SHUFFLE_COOLDOWN, MESSAGE_SECONDS,
} from './config.js';
import { drawLetter } from './letters.js';
import { isWord } from './dictionary.js';
import { dealPatterns, patternDef } from './patterns.js';
import { findWords, neighbours, wordBaseScore } from './solver.js';

const THREAD_COLOURS = ['gold', 'rose', 'teal'];

/** The tiles a thread covers, as a set of indices, for quick crossing checks. */
function threadCells(threads) {
  const cells = new Set();
  for (const thread of threads) for (const cell of thread.cells) cells.add(cell);
  return cells;
}

/** A fresh grid: letters drawn from the bag, dealt until the loom can spell enough words. */
function dealGrid(random) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const letters = [];
    for (let i = 0; i < GRID * GRID; i += 1) letters.push(drawLetter(random));
    const words = findWords(letters, new Set(), 12);
    if (words.length >= 8) return letters;
  }
  const letters = [];
  for (let i = 0; i < GRID * GRID; i += 1) letters.push(drawLetter(random));
  return letters;
}

export function createLoom(random) {
  const loom = {
    random,
    letters: [],
    path: [],
    threads: [],
    threadColour: 0,
    score: 0,
    words: [],
    played: new Set(),
    patterns: [],
    timeLeft: ROUND_SECONDS,
    roundOver: false,
    message: null,
    messageKind: 'info',
    messageAge: 0,
    hintCells: null,
    hintAge: 0,
    shuffleAge: SHUFFLE_COOLDOWN,
    wordsWoven: 0,
    threadsCrossed: 0,
    patternsDone: 0,
    bestWord: null,
    freshCells: new Set(),
    wordsFound: 0,
  };

  function say(text, kind = 'info') {
    loom.message = text;
    loom.messageKind = kind;
    loom.messageAge = 0;
  }

  function dealFreshPatterns(exclude) {
    loom.patterns = dealPatterns(loom.random, 3, exclude);
  }

  function reset() {
    loom.letters = dealGrid(random);
    loom.path = [];
    loom.threads = [];
    loom.threadColour = 0;
    loom.score = 0;
    loom.words = [];
    loom.played = new Set();
    loom.timeLeft = ROUND_SECONDS;
    loom.roundOver = false;
    loom.message = null;
    loom.hintCells = null;
    loom.hintAge = 0;
    loom.shuffleAge = SHUFFLE_COOLDOWN;
    loom.wordsWoven = 0;
    loom.threadsCrossed = 0;
    loom.patternsDone = 0;
    loom.bestWord = null;
    loom.freshCells = new Set();
    loom.wordsFound = findWords(loom.letters, new Set(), 1).length;
    dealFreshPatterns([]);
    say('Weave a word — drag across touching tiles.', 'info');
  }

  /** The word the current path spells, lower case. */
  function pathWord() {
    return loom.path.map((index) => loom.letters[index].toLowerCase()).join('');
  }

  /** True when `index` touches the last tile of the path (or the path is empty). */
  function touchesPath(index) {
    if (loom.path.length === 0) return true;
    return neighbours(loom.path[loom.path.length - 1]).includes(index);
  }

  /**
   * Trace a tile: the first touch starts a word, a touching tile extends it, touching a
   * tile already in the path rewinds to it, and a far tile starts a fresh word there.
   */
  function trace(index) {
    const at = loom.path.indexOf(index);
    if (at !== -1) {
      loom.path = loom.path.slice(0, at + 1);
      return;
    }
    if (touchesPath(index)) loom.path.push(index);
    else loom.path = [index];
    loom.hintCells = null;
  }

  function clearPath() {
    loom.path = [];
  }

  /** The score the current path would earn if woven now, with its crossed threads. */
  function previewScore() {
    const word = pathWord();
    if (word.length < MIN_WORD || !isWord(word)) return 0;
    return wordBaseScore(word, loom.path, threadCells(loom.threads));
  }

  /** Age the threads by one woven word; a thread fades once its life runs out. */
  function ageThreads() {
    for (const thread of loom.threads) thread.left -= 1;
    loom.threads = loom.threads.filter((thread) => thread.left > 0);
  }

  /**
   * Weave the current path into a word. Returns what happened, so the renderer and the
   * sounds can answer it: { ok, word, score, crossed, pattern } or { ok: false, reason }.
   */
  function weave() {
    const word = pathWord();
    if (word.length < MIN_WORD) {
      say(`Too short — weave at least ${MIN_WORD} letters.`, 'bad');
      return { ok: false, reason: 'short' };
    }
    if (!isWord(word)) {
      say(`“${word.toUpperCase()}” is not in the loom's lexicon.`, 'bad');
      return { ok: false, reason: 'unknown' };
    }
    if (loom.played.has(word)) {
      say(`“${word.toUpperCase()}” is already woven — find a new word.`, 'bad');
      return { ok: false, reason: 'repeat' };
    }
    const covered = threadCells(loom.threads);
    const crossed = loom.path.filter((cell) => covered.has(cell)).length;
    const score = wordBaseScore(word, loom.path, covered);
    loom.score += score;
    loom.played.add(word);
    loom.wordsWoven += 1;
    loom.threadsCrossed += crossed;
    if (!loom.bestWord || score > loom.bestWord.score) loom.bestWord = { word, score };
    loom.words.unshift({ word, score, crossed });
    if (loom.words.length > 6) loom.words.pop();

    // The woven word leaves its thread on the board for the next few words: age the
    // old threads first, so the new one starts its life whole.
    ageThreads();
    loom.threads.push({
      cells: [...loom.path],
      left: THREAD_LIFE,
      colour: THREAD_COLOURS[loom.threadColour % THREAD_COLOURS.length],
    });
    loom.threadColour += 1;

    // Fresh letters rain onto the woven tiles.
    loom.freshCells = new Set(loom.path);
    for (const cell of loom.path) loom.letters[cell] = drawLetter(random);

    // Pattern cards: a match pays the bonus and deals a fresh card in its place.
    let patternDone = null;
    for (const card of loom.patterns) {
      if (!card.done && patternDef(card.id).test(word)) {
        card.done = true;
        loom.patternsDone += 1;
        loom.score += PATTERN_BONUS;
        patternDone = card;
        break;
      }
    }
    if (patternDone) {
      const fresh = dealPatterns(random, 1, loom.patterns.map((card) => card.id));
      loom.patterns = loom.patterns.map((card) => (card === patternDone ? (fresh[0] ?? card) : card));
      if (fresh[0]) fresh[0].done = false;
    }

    // If the fresh board can spell nothing, the loom re-threads itself.
    if (findWords(loom.letters, threadCells(loom.threads), 1).length === 0) {
      loom.letters = dealGrid(random);
      loom.threads = [];
      say(`+${score} — “${word.toUpperCase()}”! The loom re-threads itself.`, 'good');
    } else if (patternDone) {
      say(`+${score} — “${word.toUpperCase()}”! Pattern “${patternDone.name}” +${PATTERN_BONUS}.`, 'good');
    } else if (crossed > 0) {
      say(`+${score} — “${word.toUpperCase()}”! Crossed ${crossed} thread${crossed > 1 ? 's' : ''} — letters paid double.`, 'good');
    } else {
      say(`+${score} — “${word.toUpperCase()}” woven.`, 'good');
    }
    loom.path = [];
    return { ok: true, word, score, crossed, pattern: patternDone };
  }

  /** Spend points on a hint: the loom lights up its best word from here. */
  function hint() {
    if (loom.score < HINT_COST) {
      say(`A hint costs ${HINT_COST} points — weave a little more first.`, 'bad');
      return null;
    }
    const words = findWords(loom.letters, threadCells(loom.threads), 8);
    if (words.length === 0) {
      say('No word to hint at — shuffle the loom instead.', 'bad');
      return null;
    }
    loom.score -= HINT_COST;
    loom.hintCells = words[0].cells;
    loom.hintAge = 0;
    say(`Hint: “${words[0].word.toUpperCase()}” is on the loom, worth ${words[0].score}.`, 'info');
    return words[0];
  }

  /** Re-deal the whole board (free, with a cooldown, and it clears the threads). */
  function shuffle() {
    if (loom.shuffleAge < SHUFFLE_COOLDOWN) {
      say(`Shuffle rests for ${Math.ceil(SHUFFLE_COOLDOWN - loom.shuffleAge)}s more.`, 'bad');
      return false;
    }
    loom.letters = dealGrid(random);
    loom.threads = [];
    loom.path = [];
    loom.hintCells = null;
    loom.shuffleAge = 0;
    say('The loom is re-threaded — fresh letters everywhere.', 'info');
    return true;
  }

  /** Advance the round clock and the message and hint fades by `dt` seconds. */
  function tick(dt) {
    if (!loom.roundOver) {
      loom.timeLeft -= dt;
      if (loom.timeLeft <= 0) {
        loom.timeLeft = 0;
        loom.roundOver = true;
        loom.path = [];
        loom.hintCells = null;
      }
    }
    if (loom.message !== null) {
      loom.messageAge += dt;
      if (loom.messageAge > MESSAGE_SECONDS) loom.message = null;
    }
    if (loom.hintCells !== null) {
      loom.hintAge += dt;
      if (loom.hintAge > 6) loom.hintCells = null;
    }
    loom.shuffleAge += dt;
  }

  reset();

  return {
    state: loom,
    reset,
    trace,
    clearPath,
    weave,
    hint,
    shuffle,
    tick,
    pathWord,
    previewScore,
    say,
  };
}
