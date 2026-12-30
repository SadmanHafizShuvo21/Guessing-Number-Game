// Per-browser stats. Every storage call is guarded: private windows can refuse it.
export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* not saved */ }
}

const EMPTY = { played: 0, won: 0, streak: 0, bestStreak: 0, widest: 0 };
export const getStats = () => ({ ...EMPTY, ...read('stats', {}) });
export const resetStats = () => write('stats', EMPTY);

export function record(won, size) {
  const s = getStats();
  s.played++;
  s.streak = won ? s.streak + 1 : 0;
  if (won) {
    s.won++;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    s.widest = Math.max(s.widest, size);
  }
  write('stats', s);
}
