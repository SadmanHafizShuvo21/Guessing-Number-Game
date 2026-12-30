# Guessing Number Game

A web game (Node/Express backend, plain HTML/CSS/JS frontend) where you find a secret number in a range you choose. Each guess narrows the range. Ported from C++; the secret stays on the server.

## Run it

```sh
npm install
npm start     # http://localhost:3000
npm test
```

Requires Node.js 18 or newer.

## Features

- **Three difficulties**, where n is how many numbers are in the range:

  | Mode | Guesses | Notes |
  | --- | --- | --- |
  | Easy | floor(log2 n) + 1 | Binary search always wins |
  | Hard (default) | floor(log2(last − first)) | The original rule; a win is not guaranteed |
  | Devil | floor(log2 n) + 1 | No fixed number; the larger side always survives |

- Live win chance, and a review of each guess after the game
- Daily challenge (1 to 1,000, Hard) with a leaderboard
- Stats and streaks saved in the browser
- Light and dark themes, keyboard support, reduced-motion support

A guess that is out of range or not a whole number does not cost a turn.

## Settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Server port |
| `DATA_DIR` | `./data` | Leaderboard and daily key. Put this on persistent storage when deploying |
| `DAILY_SECRET` | generated | Fixes the key that picks the daily number |

## Limits

- There are no accounts, so one person can post under several names, and the one-try daily rule only applies per browser.
- A script can solve the game, and there is no rate limiting.
- The leaderboard is a JSON file, meant for a single server process.
