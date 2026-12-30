const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server');
const { dailySecret, today } = require('../daily');

test('API: validation, daily challenge and leaderboard', async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-'));
  const server = createApp({ dataDir }).listen(0);
  t.after(() => { server.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const base = `http://localhost:${server.address().port}/api`;
  const post = async (url, body, raw) => {
    const res = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw ?? JSON.stringify(body) });
    return { status: res.status, data: await res.json() };
  };

  assert.strictEqual((await post('/start', { l: '', r: '10' })).status, 400, 'blank is not zero');
  assert.strictEqual((await post('/start', null, '{broken')).status, 400);
  assert.strictEqual((await post('/guess', { id: 'missing', guess: 1 })).status, 404);

  const game = (await post('/start', { daily: true })).data;
  const key = fs.readFileSync(path.join(dataDir, 'daily.key'), 'utf8');
  const won = (await post('/guess', { id: game.id, guess: dailySecret(today(), key) })).data;
  assert.strictEqual(won.status, 'won');

  assert.strictEqual((await post('/leaderboard', { id: game.id, name: '   ' })).status, 400);
  const saved = await post('/leaderboard', { id: game.id, name: 'Sadman' });
  assert.deepStrictEqual(saved.data.entries.map((e) => [e.name, e.used]), [['Sadman', 1]]);
  assert.strictEqual((await post('/leaderboard', { id: game.id, name: 'Again' })).status, 404, 'one entry per win');
});
