// Letterloom — the hand-in program for this make.fun word-game entry.
//
// The game itself is the static app under game/ (open game/index.html in a
// browser and play). This program is what the grader runs: it assembles the
// entry's hand-in in the output directory, in three steps —
//
//   1. game/ is copied across, exactly as it sits beside this file;
//   2. screenshots/ is copied across the same way (the renders of the game
//      its maker captured, the first by name the cover);
//   3. the dossier the judge reads is built from those copies with the
//      vendored dossier library and written as dossier.json.
//
// The output directory is /output inside the grader. For a local dry run,
// point MAKEFUN_OUTPUT_DIR at any folder first:
//
//   MAKEFUN_OUTPUT_DIR=/tmp/hand-in node main.ts
//
// Node 22, standard library only. When the entry breaks one of the gate's
// limits, buildDossier refuses and writes nothing; this program then lists
// every breach it can find on stderr and exits 1, so a local run says what
// to fix before the entry is sent in.

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

/** The folder this file was run from: the repository root, holding game/. */
const repoDir = dirname(fileURLToPath(import.meta.url));

/** Where the hand-in is assembled: /output, or the local stand-in. */
const handInDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The gate's limits, the ones the bounty's rules publish: the dossier text
 * is capped at 160 KiB, an entry shows at most 4 screenshots of at most
 * 256 KiB each, and game/ holds at most 993 entries, 48 MiB of files and
 * no path longer than 1000 bytes. Of these, only the text cap can change
 * the dossier's bytes; the rest only ever refuse an entry.
 */
const gateCaps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

/** Copy a whole folder tree, file by file, making folders as needed. */
function copyTree(sourceDir: string, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const from = join(sourceDir, entry.name);
    const to = join(destDir, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else copyFileSync(from, to);
  }
}

/** The byte length of a string as UTF-8, the measure every cap here uses. */
function utf8Bytes(s: string): number {
  return Buffer.byteLength(s, 'utf8');
}

/**
 * Walk a copied game/ the way the dossier library reads it and gather its
 * shape: how many entries the tree holds, the files' total size, and the
 * longest path under game/, separators counted as '/'.
 */
function surveyGame(gameDir: string): { entries: number; bytes: number; longestPath: number } {
  let entries = 0;
  let bytes = 0;
  let longestPath = 0;
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      longestPath = Math.max(longestPath, utf8Bytes(rel));
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, rel);
      else bytes += lstatSync(full).size;
    }
  };
  walk(gameDir, '');
  return { entries, bytes, longestPath };
}

/** True when the bytes start with the PNG or the JPEG signature. */
function looksLikeImage(bytes: Uint8Array): boolean {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const jpeg = [0xff, 0xd8, 0xff];
  const startsWith = (magic: number[]): boolean =>
    bytes.length >= magic.length && magic.every((b, i) => bytes[i] === b);
  return startsWith(png) || startsWith(jpeg);
}

/**
 * Every breach of the gate's limits this program can find in the assembled
 * hand-in, one plain line each. buildDossier stops at the first breach it
 * meets; this list is the slower, fuller answer, for the maker's eyes.
 */
function findBreaches(root: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(root, 'game');

  if (!existsSync(gameDir)) {
    found.push('game/ is missing: the hand-in holds no game at all');
  } else {
    const shape = surveyGame(gameDir);
    if (caps.game_max_files !== undefined && shape.entries > caps.game_max_files) {
      found.push(`game/ holds ${shape.entries} entries, over the ${caps.game_max_files} allowed`);
    }
    if (caps.game_max_bytes !== undefined && shape.bytes > caps.game_max_bytes) {
      found.push(`game/ files total ${shape.bytes} bytes, over the ${caps.game_max_bytes} allowed`);
    }
    if (caps.game_path_max_bytes !== undefined && shape.longestPath > caps.game_path_max_bytes) {
      found.push(`a path under game/ runs to ${shape.longestPath} bytes, over the ${caps.game_path_max_bytes} allowed`);
    }
    const frontPage = join(gameDir, 'index.html');
    if (!existsSync(frontPage)) {
      found.push('game/index.html is missing: the game has no front page');
    } else if (lstatSync(frontPage).size > INDEX_HTML_MAX_BYTES) {
      found.push(`game/index.html is ${lstatSync(frontPage).size} bytes, over the ${INDEX_HTML_MAX_BYTES} a front page may hold`);
    }
  }

  const shotsDir = join(root, 'screenshots');
  const shotCaps = caps.screenshots ?? { max: 4, max_bytes: 256 * 1024 };
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing: an entry hands in renders of its game');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (names.length === 0) {
      found.push('screenshots/ holds no image: the first by name would be the cover');
    }
    if (names.length > shotCaps.max) {
      found.push(`screenshots/ holds ${names.length} images, over the ${shotCaps.max} allowed`);
    }
    for (const name of names) {
      const bytes = readFileSync(join(shotsDir, name));
      if (bytes.length > shotCaps.max_bytes) {
        found.push(`screenshots/${name} is ${bytes.length} bytes, over the ${shotCaps.max_bytes} one image may hold`);
      }
      if (!looksLikeImage(bytes)) {
        found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  return found;
}

// --- assemble the hand-in -------------------------------------------------

mkdirSync(handInDir, { recursive: true });
copyTree(join(repoDir, 'game'), join(handInDir, 'game'));
mkdirSync(join(handInDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  copyTree(join(repoDir, 'screenshots'), join(handInDir, 'screenshots'));
}

let dossier: Uint8Array;
try {
  dossier = buildDossier(handInDir, gateCaps);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const breaches = findBreaches(handInDir, gateCaps);
  console.error('main.ts: the dossier was not written; this entry breaks the gate:');
  for (const breach of breaches) console.error(`  - ${breach}`);
  console.error(`buildDossier's first refusal: ${err.message}`);
  process.exitCode = 1;
  process.exit();
}
writeFileSync(join(handInDir, 'dossier.json'), dossier);
