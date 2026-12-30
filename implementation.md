# Implementation guide

## Structure

```
server.js        Express app and API (createApp is exported for tests)
game.js          Rules: modes, guess limits, devil answers
daily.js         Daily number: HMAC of the UTC date
store.js         Leaderboard in a JSON file, written atomically
public/
  index.html     All views; switched by the URL hash
  style.css      Design tokens (light and dark) and components
  js/app.js      Game flow, views, theme
  js/line.js     Number line
  js/odds.js     Win chance and guess quality
  js/stats.js    localStorage stats
  js/api.js      fetch wrapper with readable errors
  fonts/         Bricolage Grotesque, Atkinson Hyperlegible (see LICENSE.txt)
test/            node:test suites
```

## API

| Route | Body | Reply |
| --- | --- | --- |
| `POST /api/start` | `{l, r, mode}` or `{daily: true}` | `{id, l, r, mode, attempts, date}` |
| `POST /api/guess` | `{id, guess}` | `{status, message, l, r, attempts, used, direction?, secret?, invalid?}` |
| `GET /api/leaderboard` | | `{date, entries: [{name, used, seconds}]}` |
| `POST /api/leaderboard` | `{id, name}` | the updated board |

Errors are `{error}` with status 400, 404 or 409. Games idle for 30 minutes are removed, and at most 5,000 are held.

## Win chance

With k guesses and n equally likely numbers, at most 2^k − 1 numbers can be told apart, so the best chance is min(1, (2^k − 1)/n). A guess splitting the range into a lower and b higher numbers keeps (min(a, c) + 1 + min(b, c))/n, where c = 2^(k−1) − 1. `test/odds.test.js` checks the two agree.

In devil mode there is no probability: a position is winnable only if floor(log2 n) + 1 ≤ k.

## Design

The number line is the centrepiece: the amber window is what survives, and each pin is a guess (red too high, teal too low). The rest of the page stays quiet.
