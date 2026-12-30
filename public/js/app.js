import { api } from './api.js';
import { createLine } from './line.js';
import { winChance, guessChance, guessesNeeded } from './odds.js';
import { getStats, record, resetStats, read, write } from './stats.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('en-US');
// Never round an imperfect chance up to 100%.
const pct = (p) => (p >= 1 ? '100%' : p > 0 && p < 0.01 ? 'under 1%' : `${Math.floor(p * 100)}%`);
const line = createLine();
const utcDate = () => new Date().toISOString().slice(0, 10);

let game = null; // { id, l, r, k, mode, date, size, moves }
let view = 'play';
let share = '';

function say(text, tone = '') {
  const el = $('message');
  el.textContent = text;
  el.className = `message ${tone}`;
}

async function busy(button, task) {
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try { await task(); }
  catch (e) { say(e.message, 'error'); return e; }
  finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

// ── Setup ───────────────────────────────────────────────
function preview() {
  const daily = view === 'daily';
  const done = daily && read('daily', {}).date === utcDate();
  const l = daily ? 1 : Number($('l').value || NaN);
  const r = daily ? 1000 : Number($('r').value || NaN);
  const mode = daily ? 'hard' : document.querySelector('[name=mode]:checked').value;
  const valid = Number.isSafeInteger(l) && Number.isSafeInteger(r) && r > l && r - l <= 1e9;

  $('startBtn').disabled = done;
  $('startBtn').textContent = daily ? 'Start today’s challenge' : 'Start game';
  $('dailyNote').textContent = done ? `You have played today’s challenge: ${read('daily', {}).summary} Come back after 00:00 UTC.` : 'One number from 1 to 1,000, the same for everyone today. You get one try.';

  if (!valid) { $('preview').textContent = ''; return; }
  line.reset(l, r);
  const n = r - l + 1;
  const k = mode === 'hard' ? Math.max(1, (r - l).toString(2).length - 1) : guessesNeeded(n);
  const chance = mode === 'devil' ? 'Perfect play wins every time.' : `Perfect play wins ${pct(winChance(n, k))} of the time.`;
  $('preview').textContent = `${k} ${k === 1 ? 'guess' : 'guesses'} for ${fmt(n)} numbers. ${chance}`;
}

function showSetup() {
  game = null;
  $('setup').hidden = false;
  for (const id of ['play', 'result', 'reviewBox']) $(id).hidden = true;
  say('');
  preview();
}

$('setup').addEventListener('input', preview);
document.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
  $('l').value = 1;
  $('r').value = chip.dataset.max;
  preview();
}));

$('setup').addEventListener('submit', (e) => {
  e.preventDefault();
  const daily = view === 'daily';
  busy($('startBtn'), async () => {
    const mode = document.querySelector('[name=mode]:checked').value;
    const data = await api('/api/start', daily ? { daily: true } : { l: $('l').value, r: $('r').value, mode });
    game = { id: data.id, l: data.l, r: data.r, k: data.attempts, mode: data.mode, date: data.date, size: data.r - data.l + 1, moves: [] };
    if (game.date) write('daily', { date: game.date, summary: 'not finished.' });
    line.reset(data.l, data.r);
    $('setup').hidden = true;
    $('play').hidden = false;
    $('result').hidden = true;
    $('reviewBox').hidden = true;
    render();
    say(game.mode === 'devil' ? 'The number is slippery. Halve carefully.' : 'Make your first guess.');
    $('guess').value = '';
    $('guess').focus();
  });
});

// ── Playing ─────────────────────────────────────────────
function render() {
  const n = game.r - game.l + 1;
  $('rangeText').textContent = `${fmt(game.l)} – ${fmt(game.r)}`;
  $('attemptsText').textContent = game.k;
  // Devil mode has no luck in it: either you can still force a win or you cannot.
  const devil = game.mode === 'devil';
  const chance = devil ? Number(game.k >= guessesNeeded(n)) : winChance(n, game.k);
  $('oddsLabel').textContent = devil ? 'Can you force a win?' : 'Win chance';
  $('odds').textContent = devil ? (chance ? 'Yes' : 'No') : pct(chance);
  $('meterFill').style.width = `${chance * 100}%`;
  line.narrow(game.l, game.r);
}

$('guessForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!game || $('guessBtn').disabled) return;
  const guess = Number($('guess').value || NaN);
  const before = { l: game.l, r: game.r, k: game.k };

  busy($('guessBtn'), async () => {
    const res = await api('/api/guess', { id: game.id, guess: $('guess').value });
    if (res.invalid) { reject(res.message); return; }

    const answer = res.status === 'won' ? 'won' : res.direction;
    game.moves.push({ ...before, guess, answer });
    Object.assign(game, { l: res.l, r: res.r, k: res.attempts });
    line.pin(guess, answer);
    render();
    $('guess').value = '';

    if (res.status === 'playing') { say(res.message, res.direction); $('guess').focus(); }
    else finish(res);
  }).then((err) => { if (err?.status === 404) endBoard(); });
});

function reject(message) {
  say(message, 'error');
  $('guess').classList.remove('shake');
  void $('guess').offsetWidth; // restart the animation
  $('guess').classList.add('shake');
  $('guess').select();
}

function endBoard() {
  $('play').hidden = true;
  $('result').hidden = false;
  $('saveForm').hidden = true;
  $('shareBtn').hidden = true;
  $('againBtn').focus();
}

function finish(res) {
  const won = res.status === 'won';
  const used = game.moves.length;
  const tries = `${used} ${used === 1 ? 'guess' : 'guesses'}`;
  record(won, game.size);
  endBoard();
  line.narrow(res.secret, res.secret);
  say(won ? `You found ${fmt(res.secret)} in ${tries}.` : `Out of guesses. The number was ${fmt(res.secret)}.`, won ? 'win' : 'lose');
  $('line').classList.toggle('won', won);
  review();

  const trail = game.moves.map((m) => ({ high: '↓', low: '↑', won: '✓' })[m.answer]).join(' ');
  const label = game.date ? `Daily ${game.date}` : `${game.mode} 1 of ${fmt(game.size)}`;
  share = `Guessing Number Game, ${label}: ${won ? `solved in ${tries}` : 'not solved'}\n${trail}`;
  $('shareBtn').hidden = false;
  if (game.date) {
    write('daily', { date: game.date, summary: won ? `solved in ${tries}.` : 'not solved.' });
    $('saveForm').hidden = !won;
  }
}

function review() {
  const rows = game.moves.map((m) => {
    const n = m.r - m.l + 1;
    let kept;
    let verdict;
    if (game.mode === 'devil') {
      const worst = Math.max(m.guess - m.l, m.r - m.guess);
      const safe = guessesNeeded(worst) <= m.k - 1; // worst is 0 only when the guess is certain
      const could = guessesNeeded(n) <= m.k;
      kept = safe || worst === 0 ? '100%' : '0%';
      verdict = !could ? 'Already out of reach' : safe || worst === 0 ? 'Safe' : 'Let the devil escape';
    } else {
      const best = winChance(n, m.k);
      const ratio = guessChance(m.l, m.r, m.k, m.guess) / best;
      kept = pct(Math.min(1, ratio + 1e-12));
      verdict = ratio > 1 - 1e-9 ? 'Perfect' : ratio > 0.9 ? 'Good' : ratio > 0.6 ? 'Risky' : 'Costly';
    }
    const tr = document.createElement('tr');
    for (const text of [fmt(m.guess), { high: 'Too high', low: 'Too low', won: 'Correct' }[m.answer], kept, verdict]) {
      tr.insertCell().textContent = text;
    }
    return tr;
  });
  $('review').replaceChildren(...rows);
  $('reviewBox').hidden = !rows.length;
}

$('quitBtn').addEventListener('click', () => {
  if (game.date) write('daily', { date: game.date, summary: 'given up.' });
  record(false, game.size);
  showSetup();
});
$('againBtn').addEventListener('click', () => { showSetup(); $('startBtn').focus(); });
$('shareBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(share); say('Result copied.'); }
  catch { say(share); }
});

$('saveForm').addEventListener('submit', (e) => {
  e.preventDefault();
  busy(e.submitter, async () => {
    await api('/api/leaderboard', { id: game.id, name: $('name').value });
    $('saveForm').hidden = true;
    location.hash = 'leaderboard';
  });
});

// ── Other views ─────────────────────────────────────────
async function leaderboard() {
  $('lbTable').hidden = true;
  $('lbRetry').hidden = true;
  $('lbState').textContent = 'Loading today’s results…';
  try {
    const { entries } = await api('/api/leaderboard');
    $('lbState').textContent = entries.length ? '' : 'No results yet today. Win the daily challenge to take first place.';
    $('lbTable').hidden = !entries.length;
    $('lbBody').replaceChildren(...entries.map((entry, i) => {
      const tr = document.createElement('tr');
      for (const text of [i + 1, entry.name, entry.used, entry.seconds]) tr.insertCell().textContent = text;
      return tr;
    }));
  } catch (e) {
    $('lbState').textContent = e.message;
    $('lbRetry').hidden = false;
  }
}
$('lbRetry').addEventListener('click', leaderboard);

function stats() {
  const s = getStats();
  const items = [['Games', s.played], ['Win rate', s.played ? pct(s.won / s.played) : '0%'], ['Current streak', s.streak], ['Best streak', s.bestStreak], ['Widest range won', fmt(s.widest)]];
  $('statsEmpty').hidden = s.played > 0;
  $('statsGrid').hidden = $('resetBtn').hidden = s.played === 0;
  $('statsGrid').replaceChildren(...items.map(([name, value]) => {
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = name;
    dd.textContent = value;
    div.append(dt, dd);
    return div;
  }));
}
$('resetBtn').addEventListener('click', () => { if (confirm('Delete your stats in this browser?')) { resetStats(); stats(); } });

// ── Navigation and theme ────────────────────────────────
function route() {
  const next = ['daily', 'leaderboard', 'stats', 'help'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'play';
  const isGame = next === 'play' || next === 'daily';
  // Keep a game in progress when the player only looks at another page.
  const keep = game && (game.date ? next === 'daily' : next === 'play');
  view = next;
  for (const name of ['game', 'leaderboard', 'stats', 'help']) $(`view-${name}`).hidden = name !== (isGame ? 'game' : view);
  document.querySelectorAll('nav a').forEach((a) => a.toggleAttribute('aria-current', false));
  document.querySelector(`nav a[href="#${view}"]`).setAttribute('aria-current', 'page');

  if (isGame) {
    const daily = view === 'daily';
    $('gameTitle').textContent = daily ? 'Today’s challenge' : 'Close in on the secret number.';
    $('rangeFields').hidden = $('modeFields').hidden = daily;
    $('dailyNote').hidden = !daily;
    if (!keep) showSetup();
  }
  if (view === 'leaderboard') leaderboard();
  if (view === 'stats') stats();
}
window.addEventListener('hashchange', route);

function theme(name) {
  document.documentElement.dataset.theme = name;
  $('themeBtn').textContent = name === 'dark' ? 'Light theme' : 'Dark theme';
}
theme(read('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('themeBtn').addEventListener('click', () => {
  const name = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  theme(name);
  write('theme', name);
});

route();
