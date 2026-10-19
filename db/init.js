import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import db from '../config/database.js';
import { env } from '../config/env.js';

const schema = fs.readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');
// The schema intentionally resets local data so students can always reproduce the marked demo state.
db.exec(schema);
const games = [
  ['Apex Legends', 3, 'Battle Royale'],
  ['Valorant', 5, 'FPS'],
  ['Overwatch 2', 5, 'FPS'],
  ['Rocket League', 3, 'Sports'],
  ['Fortnite', 4, 'Battle Royale'],
  ['Minecraft', 8, 'Sandbox'],
  ['League of Legends', 5, 'MOBA'],
  ["Baldur's Gate 3", 4, 'RPG'],
  ['Helldivers 2', 4, 'Co-op'],
  ['Destiny 2', 6, 'FPS'],
  ['Monster Hunter Wilds', 4, 'RPG'],
  ['Sea of Thieves', 4, 'Adventure'],
  ['Final Fantasy XIV', 8, 'MMO'],
  ['The Finals', 3, 'FPS'],
  ['Phasmophobia', 4, 'Horror'],
];
const tags = [
  'casual',
  'ranked',
  'farming',
  'competitive',
  'chill',
  'beginner-friendly',
  'mic-required',
  'no-mic',
];
const addGame = db.prepare('INSERT INTO games (title, max_squad_size, genre) VALUES (?, ?, ?)');
games.forEach((game) => addGame.run(...game));
const addTag = db.prepare('INSERT INTO tags (name) VALUES (?)');
tags.forEach((tag) => addTag.run(tag));
// Seed accounts use a real bcrypt hash; the plain demo password is only read from .env/default config.
const passwordHash = bcrypt.hashSync(env.demoPassword, 12);
const addUser = db.prepare('INSERT INTO users (name, username, password_hash) VALUES (?, ?, ?)');
['Alex Morgan', 'Jamie Lee', 'Taylor Reed', 'Morgan Stone', 'Sam Patel', 'Casey Byrne'].forEach(
  (name, index) => addUser.run(name, `player${index + 1}`, passwordHash),
);
const gameIds = db
  .prepare('SELECT id FROM games ORDER BY id')
  .all()
  .map((row) => row.id);
const tagIds = db
  .prepare('SELECT id FROM tags ORDER BY id')
  .all()
  .map((row) => row.id);
const addPost = db.prepare(
  'INSERT INTO lfg_posts (user_id, game_id, play_time, players_needed, description) VALUES (?, ?, ?, ?, ?)',
);
const addPostTag = db.prepare('INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)');
// Deterministic cycling gives the browse page varied, repeatable data without a large SQL dump.
for (let index = 0; index < 40; index += 1) {
  const gameId = gameIds[index % gameIds.length];
  const userId = (index % 6) + 1;
  const post = addPost.run(
    userId,
    gameId,
    new Date(Date.now() + (index + 1) * 3600000).toISOString(),
    (index % 3) + 1,
    index % 2
      ? 'Looking for friendly teammates for a relaxed session.'
      : "Let's build a squad and communicate clearly.",
  );
  addPostTag.run(post.lastInsertRowid, tagIds[index % tagIds.length]);
  if (index % 4 === 0) addPostTag.run(post.lastInsertRowid, tagIds[(index + 2) % tagIds.length]);
}
console.log(`Database initialised at ${path.resolve(env.databaseFile)}`);
console.log(`Demo login: player1 / ${env.demoPassword}`);
db.close();
