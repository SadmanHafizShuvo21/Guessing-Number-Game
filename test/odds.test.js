const test = require('node:test');
const assert = require('node:assert');

test('win chance equals the best single guess, checked by brute force', async () => {
  const { winChance, guessChance, guessesNeeded } = await import('../public/js/odds.js');
  for (let n = 1; n <= 80; n++) {
    for (let k = 1; k <= 7; k++) {
      const best = Math.max(...Array.from({ length: n }, (_, i) => guessChance(1, n, k, i + 1)));
      assert.ok(Math.abs(best - winChance(n, k)) < 1e-9, `n=${n} k=${k}`);
    }
    assert.strictEqual(winChance(n, guessesNeeded(n)), 1);
  }
});
