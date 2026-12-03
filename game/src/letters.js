// The loom's letters: what each letter is worth, and the bag new tiles are drawn from.
// The bag is weighted by how often letters turn up in English, so vowels and common
// consonants appear often and Q, Z, J, X stay rare treats.

// Scrabble-style values, written out by hand for this game.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** One copy of each letter per entry: drawing from this string deals weighted letters. */
export const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

/** The value of one letter, by its upper-case form. */
export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

/** Draw one letter from the bag with `random`. */
export function drawLetter(random) {
  return LETTER_BAG[Math.floor(random() * LETTER_BAG.length)];
}

/**
 * The score multiplier for a word of `length` letters: longer weaves pay more than the
 * sum of their letters, so reaching further across the loom is always worth it.
 */
export function lengthMultiplier(length) {
  if (length <= 3) return 1;
  if (length === 4) return 1.2;
  if (length === 5) return 1.5;
  if (length === 6) return 2;
  if (length === 7) return 2.5;
  return 3;
}
