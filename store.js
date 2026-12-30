// Small JSON-file storage for the daily leaderboard. No database server needed.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function createStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'leaderboard.json');
  const keyFile = path.join(dir, 'daily.key');

  let boards = {};
  if (fs.existsSync(file)) {
    try {
      boards = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      fs.renameSync(file, `${file}.broken-${Date.now()}`); // keep it for inspection
    }
  }
  if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });

  const save = () => {
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(boards));
    fs.renameSync(`${file}.tmp`, file); // atomic replace
  };
  const rank = (a, b) => a.used - b.used || a.seconds - b.seconds;

  return {
    key: process.env.DAILY_SECRET || fs.readFileSync(keyFile, 'utf8'),
    top: (date, limit = 20) => (boards[date] || []).slice(0, limit).map(({ name, used, seconds }) => ({ name, used, seconds })),
    /** Adds a winning result. A name keeps only its first result of the day. */
    add(date, entry) {
      const board = (boards[date] ||= []);
      const same = (e) => e.name.toLowerCase() === entry.name.toLowerCase();
      if (board.some(same)) return false;
      board.push(entry);
      board.sort(rank);
      board.length = Math.min(board.length, 100);
      save();
      return true;
    },
  };
}

module.exports = { createStore };
