const test = require('node:test');
const assert = require('node:assert');
const { createGame, makeGuess, attemptsFor } = require('../game');

function bisect(game) {
  let res;
  do res = makeGuess(game, Math.floor((game.l + game.r) / 2));
  while (res.status === 'playing');
  return res.status;
}

test('hard mode keeps the original guess limit', () => {
  assert.strictEqual(attemptsFor(1, 100, 'hard'), 6);
  assert.strictEqual(attemptsFor(1, 2, 'hard'), 1);
});

test('easy mode: binary search always wins, for every secret', () => {
  for (let n = 2; n <= 70; n++) {
    for (let s = 1; s <= n; s++) assert.strictEqual(bisect(createGame(1, n, 'easy', s)), 'won', `n=${n} s=${s}`);
  }
});

test('devil mode: binary search still wins', () => {
  for (let n = 2; n <= 300; n++) assert.strictEqual(bisect(createGame(1, n, 'devil')), 'won', `n=${n}`);
});

test('devil mode: a careless start loses', () => {
  const game = createGame(1, 100, 'devil');
  let res;
  do res = makeGuess(game, game.l);
  while (res.status === 'playing');
  assert.strictEqual(res.status, 'lost');
  assert.ok(res.secret >= res.l && res.secret <= res.r);
});

test('an invalid guess costs nothing', () => {
  const game = createGame(1, 100);
  for (const bad of [0, 101, 2.5, NaN]) assert.ok(makeGuess(game, bad).invalid);
  assert.strictEqual(game.attempts, 6);
});

test('bad ranges are refused', () => {
  assert.throws(() => createGame(NaN, 5));
  assert.throws(() => createGame(5, 5));
  assert.throws(() => createGame(0, 2e9));
  assert.throws(() => createGame(1, 10, 'nope'));
});
