// The maths of perfect binary search, used for the win chance and the review.

/** Guesses needed to be certain of finding one of n numbers: floor(log2 n) + 1. */
export const guessesNeeded = (n) => n.toString(2).length;

/** Best possible chance of winning with k guesses left and n equally likely numbers. */
export const winChance = (n, k) => (n <= 0 ? 0 : Math.min(1, (2 ** k - 1) / n));

/** Chance of winning if you make this guess now and play perfectly afterwards. */
export function guessChance(l, r, k, guess) {
  if (k <= 0) return 0;
  const covered = 2 ** (k - 1) - 1;
  return (Math.min(guess - l, covered) + 1 + Math.min(r - guess, covered)) / (r - l + 1);
}
