// The renderer: everything the player sees, painted on one canvas in a fixed 1280x720
// logical space. Four screens — title (which is also the how-to-play), play, paused and
// round over — plus the help overlay. It also reports the buttons it drew, so the input
// layer can hit-test them. No game logic here: it only reads the loom's state.

import {
  BOARD, FIELD, FONT, GRID, MESSAGE_SECONDS, MIN_WORD, PALETTE, PANEL,
  PATTERN_BONUS, ROUND_SECONDS, SHUFFLE_COOLDOWN, STAR_LINES,
} from './config.js';
import { isWord } from './dictionary.js';
import { letterValue } from './letters.js';
import { tileCol, tileRow } from './solver.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const THREAD_RGB = {
  gold: '#f2c94c',
  rose: '#ef6f8a',
  teal: '#45c4b0',
};

function tileCenter(index) {
  const { tile, gap } = BOARD;
  const x = BOARD.x + tileCol(index) * (tile + gap) + tile / 2;
  const y = BOARD.y + tileRow(index) * (tile + gap) + tile / 2;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function text(string, x, y, size, colour, weight = 400, align = 'left') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(string, x, y);
  }

  function drawBackdrop() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // A faint woven cross-hatch, like threads running through the cloth.
    ctx.strokeStyle = PALETTE.backdropWeave;
    ctx.lineWidth = 1;
    for (let x = -FIELD.height; x < FIELD.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + FIELD.height, FIELD.height);
      ctx.stroke();
    }
  }

  function drawHeader(best) {
    text('LETTERLOOM', 48, 56, 38, PALETTE.text, 800);
    text('weave words · cross the threads', 48, 80, 15, PALETTE.muted, 400);
    text(`BEST  ${best}`, 1232, 56, 20, PALETTE.accent, 700, 'right');
  }

  function drawBoard(state, tick) {
    const { tile, gap } = BOARD;
    ctx.fillStyle = PALETTE.board;
    roundRect(ctx, BOARD.x - 14, BOARD.y - 14, GRID * (tile + gap) - gap + 28, GRID * (tile + gap) - gap + 28, 16);
    ctx.fill();

    // Threads run underneath the tiles, showing in the gaps like yarn under cloth.
    for (const thread of state.threads) {
      ctx.strokeStyle = THREAD_RGB[thread.colour];
      ctx.globalAlpha = 0.35 + 0.2 * thread.left;
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      thread.cells.forEach((cell, i) => {
        const c = tileCenter(cell);
        if (i === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const threaded = new Set();
    const threadColour = new Map();
    for (const thread of state.threads) {
      for (const cell of thread.cells) {
        threaded.add(cell);
        threadColour.set(cell, THREAD_RGB[thread.colour]);
      }
    }
    const inPath = new Set(state.path);
    const hinted = new Set(state.hintCells ?? []);

    for (let index = 0; index < GRID * GRID; index += 1) {
      const x = BOARD.x + tileCol(index) * (tile + gap);
      const y = BOARD.y + tileRow(index) * (tile + gap);
      const letter = state.letters[index];
      const selected = inPath.has(index);
      ctx.fillStyle = selected ? PALETTE.tileSelected : PALETTE.tile;
      roundRect(ctx, x, y, tile, tile, 12);
      ctx.fill();
      if (hinted.has(index)) {
        ctx.strokeStyle = PALETTE.tileHint;
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(tick * 0.12);
        roundRect(ctx, x + 3, y + 3, tile - 6, tile - 6, 10);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (threaded.has(index) && !selected) {
        ctx.strokeStyle = threadColour.get(index);
        ctx.lineWidth = 3;
        roundRect(ctx, x + 4, y + 4, tile - 8, tile - 8, 10);
        ctx.stroke();
        text('×2', x + tile - 8, y + 20, 13, threadColour.get(index), 800, 'right');
      }
      if (state.freshCells.has(index)) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        roundRect(ctx, x + 7, y + 7, tile - 14, tile - 14, 9);
        ctx.stroke();
      }
      text(letter, x + tile / 2, y + tile / 2 + 22, 44, PALETTE.tileText, 700, 'center');
      text(String(letterValue(letter)), x + tile - 10, y + tile - 8, 14, '#8a7a55', 700, 'right');
    }

    // The path the finger is tracing, drawn over the tiles.
    if (state.path.length > 0) {
      ctx.strokeStyle = '#2b2440';
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      state.path.forEach((cell, i) => {
        const c = tileCenter(cell);
        if (i === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
      state.path.forEach((cell, i) => {
        const c = tileCenter(cell);
        ctx.fillStyle = '#2b2440';
        ctx.beginPath();
        ctx.arc(c.x, c.y, i === 0 ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawTimer(state) {
    const fraction = Math.max(0, state.timeLeft / ROUND_SECONDS);
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = Math.floor(state.timeLeft % 60);
    const colour = fraction > 0.5 ? PALETTE.good : fraction > 0.2 ? PALETTE.accent : PALETTE.bad;
    text('TIME', PANEL.x, PANEL.y + 2, 13, PALETTE.muted, 700);
    text(`${minutes}:${String(seconds).padStart(2, '0')}`, PANEL.x + PANEL.width, PANEL.y + 2, 18, colour, 800, 'right');
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y + 10, PANEL.width, 10, 5);
    ctx.fill();
    ctx.fillStyle = colour;
    if (fraction > 0) {
      roundRect(ctx, PANEL.x, PANEL.y + 10, Math.max(10, PANEL.width * fraction), 10, 5);
      ctx.fill();
    }
  }

  function drawWordBox(state, preview) {
    const y = PANEL.y + 52;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, y, PANEL.width, 66, 12);
    ctx.fill();
    const word = state.path.map((index) => state.letters[index]).join('');
    if (word.length === 0) {
      text('Drag across the tiles to spell a word…', PANEL.x + 18, y + 41, 19, PALETTE.muted, 400);
      return;
    }
    const valid = word.length >= MIN_WORD && isWord(word.toLowerCase());
    const colour = valid ? PALETTE.good : word.length < MIN_WORD ? PALETTE.text : PALETTE.bad;
    text(word, PANEL.x + 18, y + 43, 34, colour, 800);
    if (valid) {
      text(`+${preview} pts`, PANEL.x + PANEL.width - 18, y + 41, 22, PALETTE.good, 800, 'right');
    } else if (word.length < MIN_WORD) {
      text(`${MIN_WORD - word.length} more letter${MIN_WORD - word.length > 1 ? 's' : ''}…`, PANEL.x + PANEL.width - 18, y + 41, 17, PALETTE.muted, 400, 'right');
    } else {
      text('not in the lexicon', PANEL.x + PANEL.width - 18, y + 41, 17, PALETTE.bad, 400, 'right');
    }
  }

  function drawMessage(state) {
    if (!state.message) return;
    const colour = state.messageKind === 'good' ? PALETTE.good : state.messageKind === 'bad' ? PALETTE.bad : PALETTE.muted;
    ctx.globalAlpha = Math.max(0, Math.min(1, (MESSAGE_SECONDS - state.messageAge) / 0.5));
    text(state.message, PANEL.x, PANEL.y + 148, 17, colour, 600);
    ctx.globalAlpha = 1;
  }

  function drawPatterns(state) {
    const y = PANEL.y + 168;
    text(`PATTERN CARDS — match one for +${PATTERN_BONUS}`, PANEL.x, y, 14, PALETTE.muted, 700);
    state.patterns.forEach((card, i) => {
      const cy = y + 12 + i * 52;
      ctx.fillStyle = card.done ? '#2f4a3a' : PALETTE.panel;
      roundRect(ctx, PANEL.x, cy, PANEL.width, 44, 10);
      ctx.fill();
      ctx.strokeStyle = card.done ? PALETTE.good : PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      roundRect(ctx, PANEL.x, cy, PANEL.width, 44, 10);
      ctx.stroke();
      text(card.done ? '✓' : '◆', PANEL.x + 16, cy + 29, 18, card.done ? PALETTE.good : PALETTE.accent, 700);
      text(card.name, PANEL.x + 44, cy + 20, 16, PALETTE.text, 700);
      text(`weave ${card.ask}`, PANEL.x + 44, cy + 37, 13, PALETTE.muted, 400);
      if (card.done) text(`+${PATTERN_BONUS}`, PANEL.x + PANEL.width - 14, cy + 29, 16, PALETTE.good, 800, 'right');
    });
  }

  function drawButton(label, x, y, w, h, onPress, enabled = true) {
    ctx.fillStyle = enabled ? PALETTE.button : '#2a2c4e';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.buttonEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + 7, 18, enabled ? PALETTE.buttonText : PALETTE.muted, 700, 'center');
    return { rect: { x, y, w, h }, onPress: enabled ? onPress : () => {} };
  }

  function drawButtons(state, ui) {
    const y = PANEL.y + 348;
    const buttons = [];
    buttons.push(drawButton('WEAVE  ⏎', PANEL.x, y, 168, 46, ui.onSubmit, state.path.length >= MIN_WORD));
    buttons.push(drawButton('CLEAR', PANEL.x + 180, y, 110, 46, ui.onClear, state.path.length > 0));
    buttons.push(drawButton('HINT −15', PANEL.x + 302, y, 128, 46, ui.onHint, state.score >= 15));
    const cooling = state.shuffleAge < SHUFFLE_COOLDOWN;
    buttons.push(drawButton(cooling ? `SHUFFLE ${Math.ceil(SHUFFLE_COOLDOWN - state.shuffleAge)}s` : 'SHUFFLE', PANEL.x + 442, y, 150, 46, ui.onShuffle, !cooling));
    return buttons;
  }

  function drawWords(state) {
    const y = PANEL.y + 424;
    text('WOVEN WORDS', PANEL.x, y, 14, PALETTE.muted, 700);
    text(`SCORE  ${state.score}`, PANEL.x + PANEL.width, y, 20, PALETTE.text, 800, 'right');
    if (state.words.length === 0) {
      text('Nothing woven yet — your words will land here.', PANEL.x, y + 28, 15, PALETTE.muted, 400);
      return;
    }
    state.words.forEach((entry, i) => {
      const ry = y + 26 + i * 24;
      text(entry.word.toUpperCase(), PANEL.x, ry, 17, PALETTE.text, 700);
      text(`+${entry.score}${entry.crossed > 0 ? `  ✕${entry.crossed} thread` : ''}`, PANEL.x + PANEL.width, ry, 16, PALETTE.muted, 400, 'right');
    });
  }

  function drawFooter() {
    text('Drag tiles to spell · Enter weaves · Backspace clears · I hint · S shuffle · P pause · M sound', 48, 692, 14, PALETTE.muted, 400);
  }

  function drawMiniLoom(ctx2, x, y, size) {
    // A pocket board on the how-to screen: the word WEAVE threaded, and a gold thread
    // from an earlier word crossing it — the twist, drawn small.
    const letters = ['W', 'E', 'A', 'V', 'E', 'R', 'T', 'O', 'P', 'S', 'L', 'M', 'N', 'Q', 'U', 'I'];
    const tile = size / 4;
    const path = [0, 1, 2, 3, 4];
    const thread = [8, 9, 10];
    ctx2.save();
    ctx2.translate(x, y);
    for (let i = 0; i < 16; i += 1) {
      const cx = (i % 4) * tile;
      const cy = Math.floor(i / 4) * tile;
      ctx2.fillStyle = path.includes(i) ? PALETTE.tileSelected : PALETTE.tile;
      roundRect(ctx2, cx + 3, cy + 3, tile - 6, tile - 6, 6);
      ctx2.fill();
      ctx2.fillStyle = PALETTE.tileText;
      ctx2.font = `700 ${Math.floor(tile * 0.42)}px ${FONT}`;
      ctx2.textAlign = 'center';
      ctx2.textBaseline = 'middle';
      ctx2.fillText(letters[i], cx + tile / 2, cy + tile / 2 + 1);
    }
    // The old thread, drawn over the tiles so the gold yarn shows: it runs along the
    // second row, underneath the word being woven.
    ctx2.strokeStyle = THREAD_RGB.gold;
    ctx2.globalAlpha = 0.9;
    ctx2.lineWidth = 6;
    ctx2.lineJoin = 'round';
    ctx2.lineCap = 'round';
    ctx2.beginPath();
    thread.forEach((cell, i) => {
      const cx = (cell % 4) * tile + tile / 2;
      const cy = Math.floor(cell / 4) * tile + tile / 2;
      if (i === 0) ctx2.moveTo(cx, cy);
      else ctx2.lineTo(cx, cy);
    });
    ctx2.stroke();
    ctx2.globalAlpha = 1;
    ctx2.strokeStyle = '#2b2440';
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    path.forEach((cell, i) => {
      const cx = (cell % 4) * tile + tile / 2;
      const cy = Math.floor(cell / 4) * tile + tile / 2;
      if (i === 0) ctx2.moveTo(cx, cy);
      else ctx2.lineTo(cx, cy);
    });
    ctx2.stroke();
    ctx2.restore();
  }

  function drawHowTo(ui, startLabel) {
    ctx.fillStyle = PALETTE.overlay;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const x = 150;
    const w = FIELD.width - 300;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, 36, w, 648, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 36, w, 648, 18);
    ctx.stroke();

    text('LETTERLOOM', FIELD.width / 2, 108, 54, PALETTE.text, 800, 'center');
    text('Weave words. Cross the threads.', FIELD.width / 2, 140, 19, PALETTE.accent, 400, 'center');

    const lx = x + 36;
    text('HOW TO PLAY', lx, 188, 16, PALETTE.muted, 700);
    const lines = [
      ['1', 'Drag across touching tiles — sideways, up, down, diagonals — to spell a word of 3+ letters.'],
      ['2', 'Press Enter or WEAVE. The woven letters are replaced with fresh ones from the bag.'],
      ['3', 'Every woven word leaves a glowing THREAD on the board for your next 3 words.'],
      ['4', 'Cross a thread and those letters pay DOUBLE — plan your path through old threads.'],
      ['5', 'Match a PATTERN CARD (a word ending in -ING, a doubled letter…) for +75 and a fresh card.'],
    ];
    lines.forEach(([num, line], i) => {
      const ly = 214 + i * 30;
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(lx + 12, ly - 6, 12, 0, Math.PI * 2);
      ctx.fill();
      text(num, lx + 12, ly - 1, 15, '#2b2440', 800, 'center');
      text(line, lx + 34, ly, 16, PALETTE.text, 400);
    });

    drawMiniLoom(ctx, x + 36, 392, 150);
    text('The twist, drawn small:', x + 210, 420, 16, PALETTE.text, 700);
    text('“WEAVE” is being spelled across the top row,', x + 210, 448, 15, PALETTE.muted, 400);
    text('while a gold thread from an earlier word', x + 210, 472, 15, PALETTE.muted, 400);
    text('runs underneath it — cross it and the', x + 210, 496, 15, PALETTE.muted, 400);
    text('shared letters pay double.', x + 210, 520, 15, PALETTE.muted, 400);

    text('One round lasts 2½ minutes — weave as much as you can.', FIELD.width / 2, 596, 17, PALETTE.text, 600, 'center');
    text('Mouse: drag to spell  ·  Enter: weave  ·  Backspace: clear  ·  I: hint (−15)  ·  S: shuffle  ·  P: pause  ·  M: sound', FIELD.width / 2, 624, 14, PALETTE.muted, 400, 'center');

    const button = drawButton(startLabel, FIELD.width / 2 - 130, 640, 260, 44, ui.onHelpClose ?? ui.onStart);
    return [button];
  }

  function drawPaused(ui) {
    ctx.fillStyle = PALETTE.overlay;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, 330, 52, PALETTE.text, 800, 'center');
    text('The loom waits. Press P or click below to keep weaving.', FIELD.width / 2, 372, 18, PALETTE.muted, 400, 'center');
    const button = drawButton('KEEP WEAVING', FIELD.width / 2 - 110, 404, 220, 46, ui.onPause);
    return [button];
  }

  function drawOver(state, best, ui) {
    ctx.fillStyle = PALETTE.overlay;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const x = 290;
    const w = FIELD.width - 580;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, 84, w, 552, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 84, w, 552, 18);
    ctx.stroke();

    text('ROUND OVER', FIELD.width / 2, 158, 46, PALETTE.text, 800, 'center');
    const stars = STAR_LINES.filter((line) => state.score >= line).length;
    text('★'.repeat(stars) + '☆'.repeat(3 - stars), FIELD.width / 2, 208, 40, PALETTE.accent, 400, 'center');
    text(`${state.score} points`, FIELD.width / 2, 262, 34, PALETTE.accent, 800, 'center');
    text(state.score >= best && state.score > 0 ? 'A new best — the loom remembers.' : `Best: ${best}`, FIELD.width / 2, 292, 16, PALETTE.muted, 400, 'center');

    const stats = [
      ['Words woven', String(state.wordsWoven)],
      ['Best word', state.bestWord ? `${state.bestWord.word.toUpperCase()}  +${state.bestWord.score}` : '—'],
      ['Pattern cards', `${state.patternsDone} completed`],
      ['Threads crossed', String(state.threadsCrossed)],
    ];
    stats.forEach(([label, value], i) => {
      const ry = 336 + i * 40;
      text(label, x + 48, ry, 18, PALETTE.muted, 400);
      text(value, x + w - 48, ry, 18, PALETTE.text, 700, 'right');
      if (i < stats.length - 1) {
        ctx.strokeStyle = PALETTE.panelEdge;
        ctx.beginPath();
        ctx.moveTo(x + 48, ry + 14);
        ctx.lineTo(x + w - 48, ry + 14);
        ctx.stroke();
      }
    });

    text('Press Space or click below to weave another round.', FIELD.width / 2, 536, 16, PALETTE.muted, 400, 'center');
    const button = drawButton('WEAVE AGAIN', FIELD.width / 2 - 110, 566, 220, 46, ui.onRestart);
    return [button];
  }

  /**
   * Paint the current screen. `ui` carries the best score and the button callbacks.
   * Returns the buttons drawn this frame, for hit-testing.
   */
  function draw(state, screen, ui, tick) {
    drawBackdrop();
    if (screen === SCREEN_TITLE) {
      drawBoard(state, tick);
      drawTimer(state);
      drawWordBox(state, 0);
      drawPatterns(state);
      drawWords(state);
      drawFooter();
      return drawHowTo(ui, 'START WEAVING');
    }
    drawHeader(ui.best);
    drawBoard(state, tick);
    if (screen === SCREEN_PLAY) {
      drawTimer(state);
      drawWordBox(state, ui.preview ?? 0);
      drawMessage(state);
      drawPatterns(state);
      const buttons = drawButtons(state, ui);
      drawWords(state);
      drawFooter();
      if (ui.helpOpen) return drawHowTo(ui, 'BACK TO THE LOOM');
      return buttons;
    }
    if (screen === SCREEN_PAUSED) {
      drawTimer(state);
      drawWordBox(state, 0);
      drawPatterns(state);
      drawWords(state);
      drawFooter();
      return drawPaused(ui);
    }
    drawTimer(state);
    drawWordBox(state, 0);
    drawPatterns(state);
    drawWords(state);
    drawFooter();
    return drawOver(state, ui.best, ui);
  }

  return { draw, resize };
}
