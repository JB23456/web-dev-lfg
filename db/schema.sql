PRAGMA foreign_keys = ON;
-- Re-running db:init is a development reset, so dependent tables are dropped first.
DROP TABLE IF EXISTS post_tags;
DROP TABLE IF EXISTS user_preferred_games;
DROP TABLE IF EXISTS lfg_posts;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS games;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 80),
  username TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(username) BETWEEN 3 AND 30),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Games and tags are reference tables shared by posts and user preferences.
CREATE TABLE games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL COLLATE NOCASE UNIQUE,
  max_squad_size INTEGER NOT NULL CHECK(max_squad_size BETWEEN 2 AND 100),
  genre TEXT NOT NULL
);
CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE
);
CREATE TABLE user_preferred_games (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id, game_id)
);
CREATE TABLE lfg_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  play_time TEXT NOT NULL,
  players_needed INTEGER NOT NULL CHECK(players_needed >= 1),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 1000),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE post_tags (
  post_id INTEGER NOT NULL REFERENCES lfg_posts(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY(post_id, tag_id)
);
-- These indexes support the browse filters and the user's post list.
CREATE INDEX idx_posts_game ON lfg_posts(game_id);
CREATE INDEX idx_posts_user ON lfg_posts(user_id);
CREATE INDEX idx_posts_play_time ON lfg_posts(play_time);
CREATE INDEX idx_posts_created ON lfg_posts(created_at);
CREATE INDEX idx_post_tags_tag ON post_tags(tag_id);
