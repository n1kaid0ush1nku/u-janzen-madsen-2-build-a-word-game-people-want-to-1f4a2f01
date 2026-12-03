# u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/n1kaid0ush1nku/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/n1kaid0ush1nku/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letterloom** — a word game about weaving. Drag across touching letter tiles to spell words of 3+ letters, and every word you weave leaves a glowing **thread** on the board for your next 3 words. Cross a thread and those letters pay **double** — so the game is about planning your path through your own old words, not just finding the longest one. Pattern cards (a word ending in -ING, a doubled letter, a 7-letter weave…) pay +75 each. One round lasts 2½ minutes.

All art is drawn in code on canvas and all sound is synthesized with WebAudio — no image or audio files, no network requests, no build step.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

**Controls:** mouse drag across tiles to spell · Enter or WEAVE to weave the word · Backspace clears the path · I hint (−15) · S shuffle · H help · P pause · M mute · Space or click to start / weave again.

## How it plays

- The loom is a 6×6 grid of letters. A word must run through touching tiles (sideways, up, down, diagonals), never reusing a tile.
- Letter values follow the usual word-game scale; longer weaves multiply the sum, up to ×3 for 8 letters.
- A woven word's letters are replaced with fresh ones from the bag, and its path stays behind as a thread in gold, rose or teal. Threads fade after 3 words.
- A hint lights up the loom's best word from here for 15 points. Shuffle re-deals the whole board (free, 8 s cooldown).
- Round end shows your score, stars (400 / 800 / 1300), best word, patterns completed and threads crossed. Your best score is kept in the browser.

---

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
