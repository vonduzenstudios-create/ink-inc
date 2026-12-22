-- A player is a browser. key_hash is a hash of a secret that only that browser has.
CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0 -- set to 1 to take a player off every board
);

-- The best run of each player on each board.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  board TEXT NOT NULL, -- see boardOf in src/scores/rules.js
  player INTEGER NOT NULL REFERENCES players (id),
  used INTEGER NOT NULL, -- thousandths of a unit of ink
  seconds REAL NOT NULL,
  at INTEGER NOT NULL, -- when it was sent, in milliseconds
  replay_hash TEXT NOT NULL,
  replay TEXT NOT NULL,
  UNIQUE (board, player),
  UNIQUE (board, replay_hash)
);

CREATE INDEX runs_by_rank ON runs (board, used, at);
