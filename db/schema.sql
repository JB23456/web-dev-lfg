-- Re-running db:init is a development reset, so dependent tables are dropped first.
DROP TABLE IF EXISTS post_tags;
DROP TABLE IF EXISTS user_preferred_games;
DROP TABLE IF EXISTS lfg_posts;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS games;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 80),
  username VARCHAR(30) NOT NULL UNIQUE CHECK(length(username) BETWEEN 3 AND 30),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Games and tags are reference tables shared by posts and user preferences.
CREATE TABLE games (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL UNIQUE,
  max_squad_size INT NOT NULL CHECK(max_squad_size BETWEEN 2 AND 100),
  genre VARCHAR(100) NOT NULL
);
CREATE TABLE tags (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL UNIQUE
);
CREATE TABLE user_preferred_games (
  user_id INT NOT NULL,
  game_id INT NOT NULL,
  PRIMARY KEY(user_id, game_id)
);
CREATE TABLE lfg_posts (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  game_id INT NOT NULL,
  play_time VARCHAR(40) NOT NULL,
  players_needed INT NOT NULL CHECK(players_needed >= 1),
  description VARCHAR(1000) NOT NULL DEFAULT '' CHECK(length(description) <= 1000),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE post_tags (
  post_id INT NOT NULL,
  tag_id INT NOT NULL,
  PRIMARY KEY(post_id, tag_id)
);
ALTER TABLE user_preferred_games
  ADD CONSTRAINT fk_preferred_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_preferred_game FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE;
ALTER TABLE lfg_posts
  ADD CONSTRAINT fk_post_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_post_game FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE;
ALTER TABLE post_tags
  ADD CONSTRAINT fk_post_tag_post FOREIGN KEY (post_id) REFERENCES lfg_posts(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_post_tag_tag FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE;
-- These indexes support the browse filters and the user's post list.
CREATE INDEX idx_posts_game ON lfg_posts(game_id);
CREATE INDEX idx_posts_user ON lfg_posts(user_id);
CREATE INDEX idx_posts_play_time ON lfg_posts(play_time);
CREATE INDEX idx_posts_created ON lfg_posts(created_at);
CREATE INDEX idx_post_tags_tag ON post_tags(tag_id);
