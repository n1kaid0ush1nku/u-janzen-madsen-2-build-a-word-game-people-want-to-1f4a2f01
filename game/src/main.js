// Boot and the one loop: traces and actions are read every frame, the loom advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title (the how-to-play), play, paused and round over, with a help overlay
// over play.
//
// ?seed=N fixes the loom. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createLoom } from './loom.js';
import { createAudio } from './audio.js';
import {
  ACTION_CLEAR, ACTION_CONFIRM, ACTION_HELP, ACTION_HINT, ACTION_PAUSE,
  ACTION_SHUFFLE, createInput,
} from './input.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const loom = createLoom(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, loom);
  let painted = 0;
  function paint() {
    renderer.draw(loom.state, scene.screen, {
      best: scene.best,
      preview: loom.previewScore(),
      onStart: () => {},
      onSubmit: () => {},
      onClear: () => {},
      onHint: () => {},
      onShuffle: () => {},
      onPause: () => {},
      onRestart: () => {},
    }, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let helpOpen = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastPathLength = 0;
  let lastTickSecond = -1;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRound() {
    loom.reset();
    helpOpen = false;
    accumulator = 0;
    lastTickSecond = -1;
    screen = SCREEN_PLAY;
    announce('Playing. Weave words for 2 and a half minutes.');
  }

  function endRound() {
    screen = SCREEN_OVER;
    if (loom.state.score > best) {
      best = loom.state.score;
      saveBest(best);
    }
    announce(`Round over. Score ${loom.state.score}. Best ${best}.`);
  }

  function weaveNow() {
    const result = loom.weave();
    if (result.ok) {
      audio.weave();
      if (result.pattern) audio.pattern();
    } else {
      audio.error();
    }
    lastPathLength = 0;
  }

  function handleTraces() {
    if (screen !== SCREEN_PLAY || helpOpen) return;
    const traces = input.takeTraces();
    for (const tile of traces) {
      const before = loom.state.path.length;
      loom.trace(tile);
      if (loom.state.path.length > before) {
        audio.wake();
        audio.pick();
      }
    }
    if (loom.state.path.length !== lastPathLength) lastPathLength = loom.state.path.length;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_HELP && screen === SCREEN_PLAY) {
      helpOpen = !helpOpen;
      announce(helpOpen ? 'How to play.' : 'Playing.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.wake();
      if (helpOpen) helpOpen = false;
      else if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startRound();
      else if (screen === SCREEN_PLAY) weaveNow();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_CLEAR) {
      if (helpOpen) helpOpen = false;
      else if (screen === SCREEN_PLAY) loom.clearPath();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_HINT && screen === SCREEN_PLAY && !helpOpen) {
      if (loom.hint()) audio.pick();
      else audio.error();
    }
    if (actions & ACTION_SHUFFLE && screen === SCREEN_PLAY && !helpOpen) {
      if (loom.shuffle()) audio.pick();
      else audio.error();
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY || helpOpen) return;
    loom.tick(STEP);
    const second = Math.ceil(loom.state.timeLeft);
    if (second <= 10 && second !== lastTickSecond && second > 0) {
      lastTickSecond = second;
      audio.tick();
    }
    if (loom.state.roundOver) endRound();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleTraces();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const buttons = renderer.draw(loom.state, screen, {
      best,
      preview: loom.previewScore(),
      helpOpen,
      onStart: () => { audio.wake(); startRound(); },
      onSubmit: () => { audio.wake(); weaveNow(); },
      onClear: () => { loom.clearPath(); },
      onHint: () => { audio.wake(); if (loom.hint()) audio.pick(); },
      onShuffle: () => { audio.wake(); loom.shuffle(); },
      onPause: () => {
        if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
        else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      },
      onRestart: () => { audio.wake(); startRound(); },
      onHelpClose: () => { helpOpen = false; },
    }, now / 16);
    input.setButtons(buttons);
  }

  // M toggles the sound; it is not a game action, so it lives outside the input layer.
  window.addEventListener('keydown', (event) => {
    if ((event.key === 'm' || event.key === 'M') && !event.repeat) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Letterloom. Press Space or click to start weaving.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
