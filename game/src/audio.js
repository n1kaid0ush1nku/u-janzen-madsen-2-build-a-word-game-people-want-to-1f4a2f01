// Tiny sounds, synthesised with WebAudio — no audio files to ship. A short pluck as the
// finger crosses a tile, a rising arpeggio for a woven word, a low thud for a rejected
// one, a chime when a pattern card completes. Silent until the first gesture wakes it.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** A single note: `freq` in Hz, `seconds` long, `type` of oscillator, `gain` loudness. */
  function note(freq, seconds, type = 'sine', gain = 0.08, when = 0) {
    const audio = ensure();
    if (!audio || muted) return;
    try {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = freq;
      const start = audio.currentTime + when;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(gain, start + 0.01);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(envelope).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    /** Wake the audio on a real gesture, so later notes are allowed to play. */
    wake() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    pick() {
      note(660, 0.09, 'triangle', 0.05);
    },
    weave() {
      note(523, 0.12, 'triangle', 0.07);
      note(659, 0.12, 'triangle', 0.07, 0.07);
      note(784, 0.18, 'triangle', 0.08, 0.14);
    },
    pattern() {
      note(880, 0.15, 'sine', 0.07);
      note(1174, 0.22, 'sine', 0.07, 0.1);
    },
    error() {
      note(160, 0.18, 'sawtooth', 0.05);
    },
    tick() {
      note(440, 0.06, 'sine', 0.04);
    },
  };
}
