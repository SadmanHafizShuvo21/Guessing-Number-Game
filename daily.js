const crypto = require('crypto');

const DAILY = { l: 1, r: 1000, mode: 'hard' };

const today = (now = new Date()) => now.toISOString().slice(0, 10); // resets at 00:00 UTC

/** Same number for everyone on a date; unguessable without the server's key. */
function dailySecret(date, key) {
  const hash = crypto.createHmac('sha256', key).update(date).digest();
  return DAILY.l + (hash.readUInt32BE(0) % (DAILY.r - DAILY.l + 1));
}

module.exports = { DAILY, today, dailySecret };
