CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pin_hash TEXT NOT NULL,
  pin_salt TEXT NOT NULL,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL
);

CREATE TABLE words (
  jamo TEXT PRIMARY KEY,
  word TEXT NOT NULL,
  length INTEGER NOT NULL,
  is_answer INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX words_answers ON words (length) WHERE is_answer = 1;

CREATE TABLE daily_puzzles (
  mode TEXT NOT NULL CHECK (mode IN ('daily', 'challenge')),
  date TEXT NOT NULL,
  number INTEGER NOT NULL,
  word TEXT NOT NULL,
  jamo TEXT NOT NULL,
  length INTEGER NOT NULL,
  PRIMARY KEY (mode, date)
);

CREATE TABLE games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  mode TEXT NOT NULL CHECK (mode IN ('daily', 'challenge', 'endless')),
  puzzle_date TEXT,
  answer_word TEXT NOT NULL,
  answer_jamo TEXT NOT NULL,
  length INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'playing' CHECK (status IN ('playing', 'won', 'lost')),
  attempts INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE UNIQUE INDEX games_one_per_day ON games (user_id, mode, puzzle_date);
CREATE UNIQUE INDEX games_one_endless ON games (user_id) WHERE mode = 'endless' AND status = 'playing';
CREATE INDEX games_board ON games (mode, puzzle_date, status);
CREATE INDEX games_recent ON games (user_id, mode, started_at);

CREATE TABLE guesses (
  game_id INTEGER NOT NULL REFERENCES games(id),
  turn INTEGER NOT NULL,
  jamo TEXT NOT NULL,
  result TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (game_id, turn),
  UNIQUE (game_id, jamo)
);
