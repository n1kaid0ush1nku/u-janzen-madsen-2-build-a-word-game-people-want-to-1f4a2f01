// Pattern cards: the loom's standing orders. Each round deals three; weaving a word that
// matches one earns the bonus and deals a fresh card. A card names what to weave, in plain
// words, so the player can plan for it instead of guessing.

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const RARE = new Set(['j', 'q', 'x', 'z']);

function hasDouble(word) {
  for (let i = 1; i < word.length; i += 1) if (word[i] === word[i - 1]) return true;
  return false;
}

function allDifferent(word) {
  return new Set(word).size === word.length;
}

function vowelCount(word) {
  let count = 0;
  for (const letter of word) if (VOWELS.has(letter)) count += 1;
  return count;
}

/** Every pattern the loom can deal: a short name, what it asks for, and its test. */
export const PATTERNS = [
  { id: 'double', name: 'Double trouble', ask: 'a word with a doubled letter (LL, EE, OO …)', test: hasDouble },
  { id: 'long', name: 'Long weave', ask: 'a word of 6 letters or more', test: (word) => word.length >= 6 },
  { id: 'ing', name: 'Still going', ask: 'a word ending in -ING', test: (word) => word.endsWith('ing') },
  { id: 'ed', name: 'Done deed', ask: 'a word ending in -ED', test: (word) => word.endsWith('ed') },
  { id: 'vowel-start', name: 'Open mouth', ask: 'a word starting with a vowel', test: (word) => VOWELS.has(word[0]) },
  { id: 'rare', name: 'Rare thread', ask: 'a word holding J, Q, X or Z', test: (word) => [...word].some((letter) => RARE.has(letter)) },
  { id: 'unique', name: 'No repeats', ask: 'a word of 4+ letters, none repeated', test: (word) => word.length >= 4 && allDifferent(word) },
  { id: 's-start', name: 'S is for…', ask: 'a word starting with S', test: (word) => word.startsWith('s') },
  { id: 'plural', name: 'More than one', ask: 'a word of 4+ letters ending in S', test: (word) => word.length >= 4 && word.endsWith('s') },
  { id: 'vowels', name: 'Vowel heavy', ask: 'a word holding 3 or more vowels', test: (word) => vowelCount(word) >= 3 },
  { id: 'seven', name: 'Seven star', ask: 'a word of 7 letters or more', test: (word) => word.length >= 7 },
  { id: 't-end', name: 'Tied off', ask: 'a word ending in T', test: (word) => word.endsWith('t') },
];

/**
 * Deal `count` pattern cards with `random`, none of them among `exclude` ids, in a fresh
 * order. Returns live cards: { id, name, ask, done } — `done` starts false.
 */
export function dealPatterns(random, count, exclude) {
  const pool = PATTERNS.filter((pattern) => !exclude.includes(pattern.id));
  const dealt = [];
  while (dealt.length < count && pool.length > 0) {
    const index = Math.floor(random() * pool.length);
    const [pattern] = pool.splice(index, 1);
    dealt.push({ id: pattern.id, name: pattern.name, ask: pattern.ask, done: false });
  }
  return dealt;
}

/** The pattern definition behind a live card's id. */
export function patternDef(id) {
  return PATTERNS.find((pattern) => pattern.id === id);
}
