const crypto = require('crypto');

const MAX_SPAN = 1_000_000_000;

// hard:  floor(log2(r - l)) guesses, the original rule
// easy:  just enough guesses for binary search to always win
// devil: same budget as easy, but no number is fixed in advance
const MODES = ['easy', 'hard', 'devil'];

const neededFor = (n) => n.toString(2).length;

function attemptsFor(l, r, mode) {
  const span = r - l;
  // same idea as std::__lg(tnum - 1); at least 1 so tiny ranges are playable
  return mode === 'hard' ? Math.max(1, 31 - Math.clz32(span)) : neededFor(span + 1);
}

function createGame(l, r, mode = 'hard', secret = null) {
  if (!Number.isSafeInteger(l) || !Number.isSafeInteger(r)) throw new Error('Enter two whole numbers.');
  if (r <= l) throw new Error('The last number must be greater than the first.');
  if (r - l > MAX_SPAN) throw new Error('That range is too large. The widest allowed is 1,000,000,000.');
  if (!MODES.includes(mode)) throw new Error('Unknown difficulty.');

  return {
    l,
    r,
    mode,
    secret: mode === 'devil' ? null : secret ?? crypto.randomInt(l, r + 1),
    attempts: attemptsFor(l, r, mode),
    used: 0,
    finished: false,
  };
}

/** Devil mode: keep whichever side of the guess still has more numbers. */
function devilAnswer(game, num) {
  const below = num - game.l;
  const above = game.r - num;
  if (below === 0 && above === 0) return num; // nowhere left to hide
  const keepBelow = below === above ? crypto.randomInt(2) === 0 : below > above;
  return keepBelow ? game.l : game.r; // any number on the surviving side
}

function makeGuess(game, num) {
  if (game.finished) return { status: 'over', message: 'This game has already finished.' };

  // A typo or an out-of-range number does not cost a guess.
  if (!Number.isInteger(num) || num < game.l || num > game.r) {
    return { ...view(game), status: 'playing', invalid: true, message: `Guess a whole number from ${game.l} to ${game.r}.` };
  }

  game.attempts--;
  game.used++;
  const answer = game.mode === 'devil' ? devilAnswer(game, num) : game.secret;

  if (num === answer) {
    game.finished = true;
    return { ...view(game), status: 'won', secret: num, message: 'You found it.' };
  }

  const direction = num > answer ? 'high' : 'low';
  if (direction === 'high') game.r = num - 1;
  else game.l = num + 1;

  if (game.attempts <= 0) {
    game.finished = true;
    // In devil mode, any surviving number is a truthful reveal.
    const secret = game.secret ?? crypto.randomInt(game.l, game.r + 1);
    return { ...view(game), status: 'lost', direction, secret, message: 'No guesses left.' };
  }
  return { ...view(game), status: 'playing', direction, message: `Too ${direction}. It is between ${game.l} and ${game.r}.` };
}

const view = (g) => ({ l: g.l, r: g.r, attempts: g.attempts, used: g.used });

module.exports = { createGame, makeGuess, attemptsFor, MODES, MAX_SPAN };
