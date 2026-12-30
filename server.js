const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { createGame, makeGuess } = require('./game');
const { DAILY, today, dailySecret } = require('./daily');
const { createStore } = require('./store');

const IDLE_LIMIT = 30 * 60 * 1000;
const MAX_GAMES = 5000;

/** Turns form input into a number; blank or missing input is NaN, never 0. */
const toNumber = (v) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN);

function createApp({ dataDir = process.env.DATA_DIR || path.join(__dirname, 'data') } = {}) {
  const app = express();
  const store = createStore(dataDir);
  const games = new Map(); // gameId -> game state (in memory)
  const wins = new Map(); // gameId -> finished daily win waiting for a name

  const sweep = () => {
    const cutoff = Date.now() - IDLE_LIMIT;
    for (const map of [games, wins]) {
      for (const [id, item] of map) if (item.touched < cutoff) map.delete(id);
    }
  };
  setInterval(sweep, 60_000).unref();

  app.use(express.json({ limit: '2kb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.post('/api/start', (req, res) => {
    const { l, r, mode = 'hard', daily = false } = req.body || {};
    try {
      const date = today();
      const game = daily
        ? createGame(DAILY.l, DAILY.r, DAILY.mode, dailySecret(date, store.key))
        : createGame(toNumber(l), toNumber(r), mode);
      if (games.size >= MAX_GAMES) games.delete(games.keys().next().value); // drop the oldest
      const id = crypto.randomUUID();
      Object.assign(game, { date: daily ? date : null, started: Date.now(), touched: Date.now() });
      games.set(id, game);
      res.json({ id, l: game.l, r: game.r, mode: game.mode, attempts: game.attempts, date: game.date });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  app.post('/api/guess', (req, res) => {
    const { id, guess } = req.body || {};
    const game = games.get(id);
    if (!game) return res.status(404).json({ error: 'This game has expired. Start a new one.' });

    game.touched = Date.now();
    const result = makeGuess(game, toNumber(guess));
    if (result.status === 'won' || result.status === 'lost') games.delete(id);
    if (result.status === 'won' && game.date) {
      wins.set(id, { date: game.date, used: game.used, seconds: Math.round((Date.now() - game.started) / 1000), touched: Date.now() });
    }
    res.json(result);
  });

  app.get('/api/leaderboard', (req, res) => {
    const date = today();
    res.json({ date, entries: store.top(date) });
  });

  app.post('/api/leaderboard', (req, res) => {
    const { id, name } = req.body || {};
    const win = wins.get(id);
    if (!win) return res.status(404).json({ error: 'No daily win is waiting to be saved.' });
    const clean = String(name ?? '').replace(/[\p{C}]/gu, '').trim();
    if (clean.length < 1 || clean.length > 20) return res.status(400).json({ error: 'Use a name of 1 to 20 characters.' });
    if (!store.add(win.date, { name: clean, used: win.used, seconds: win.seconds })) {
      return res.status(409).json({ error: 'That name is already on today’s board. Try another.' });
    }
    wins.delete(id);
    res.json({ date: win.date, entries: store.top(win.date) });
  });

  // Answer bad JSON with JSON instead of an HTML stack trace.
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err.status ? 'That request could not be read.' : 'Something went wrong on the server.' });
  });

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  createApp().listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`));
}

module.exports = { createApp };
