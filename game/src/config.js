// Every tuning number, colour and layout constant in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of weaving in one round. */
export const ROUND_SECONDS = 150;

/** The loom is a square of this many tiles a side. */
export const GRID = 6;

/** The shortest word the loom accepts. */
export const MIN_WORD = 3;

/** How many words a woven thread stays on the board for. */
export const THREAD_LIFE = 3;

/** Points for completing a pattern card. */
export const PATTERN_BONUS = 75;

/** Points a hint costs; a shuffle is free but has a cooldown. */
export const HINT_COST = 15;
export const SHUFFLE_COOLDOWN = 8;

/** Score thresholds for one, two and three stars at the end of a round. */
export const STAR_LINES = [400, 800, 1300];

/** Board geometry: 6 tiles of 84 px with 10 px gaps. */
export const BOARD = { x: 48, y: 96, tile: 84, gap: 10 };

/** The right-hand panel holding the timer, score, word, patterns and buttons. */
export const PANEL = { x: 640, y: 96, width: 592 };

/** How long a feedback message stays on screen, in seconds. */
export const MESSAGE_SECONDS = 2.6;

export const PALETTE = {
  backdrop: '#191a2e',
  backdropWeave: '#20213a',
  board: '#262847',
  boardEdge: '#34365e',
  tile: '#f5ead6',
  tileEdge: '#d9c9a3',
  tileText: '#2b2440',
  tileSelected: '#ffd166',
  tileHint: '#9be7c4',
  threadGold: '#f2c94c',
  threadRose: '#ef6f8a',
  threadTeal: '#45c4b0',
  panel: '#22234a',
  panelEdge: '#3a3c6b',
  text: '#f2ede4',
  muted: '#a9a8c2',
  accent: '#f2c94c',
  good: '#7ddba3',
  bad: '#ef6f8a',
  button: '#3d3f73',
  buttonEdge: '#56589a',
  buttonText: '#f2ede4',
  overlay: 'rgba(16, 17, 34, 0.88)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letterloom.best';
