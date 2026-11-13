import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import db from '../config/database.js';
import { env } from '../config/env.js';

const schema = fs.readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');
// The schema intentionally resets local data so students can always reproduce the marked demo state.
for (const statement of schema
  .split(';')
  .map((statement) => statement.trim())
  .filter(Boolean)) {
  await db.execute(statement);
}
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
for (const game of games) {
  await db.execute('INSERT INTO games (title, max_squad_size, genre) VALUES (?, ?, ?)', game);
}
for (const tag of tags) {
  await db.execute('INSERT INTO tags (name) VALUES (?)', [tag]);
}
// Seed accounts use a real bcrypt hash; the plain demo password is only read from .env/default config.
const passwordHash = await bcrypt.hash(env.demoPassword, 12);
for (const [index, name] of [
  'Alex Morgan',
  'Jamie Lee',
  'Taylor Reed',
  'Morgan Stone',
  'Sam Patel',
  'Casey Byrne',
].entries()) {
  await db.execute('INSERT INTO users (name, username, password_hash) VALUES (?, ?, ?)', [
    name,
    `player${index + 1}`,
    passwordHash,
  ]);
}
const [gameRows] = await db.execute('SELECT id FROM games ORDER BY id');
const gameIds = gameRows.map((row) => row.id);
const [tagRows] = await db.execute('SELECT id FROM tags ORDER BY id');
const tagIds = tagRows.map((row) => row.id);
// Deterministic cycling gives the browse page varied, repeatable data without a large SQL dump.
for (let index = 0; index < 40; index += 1) {
  const gameId = gameIds[index % gameIds.length];
  const userId = (index % 6) + 1;
  const [post] = await db.execute(
    'INSERT INTO lfg_posts (user_id, game_id, play_time, players_needed, description) VALUES (?, ?, ?, ?, ?)',
    [
      userId,
      gameId,
      new Date(Date.now() + (index + 1) * 3600000).toISOString(),
      (index % 3) + 1,
      index % 2
        ? 'Looking for friendly teammates for a relaxed session.'
        : "Let's build a squad and communicate clearly.",
    ],
  );
  await db.execute('INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)', [
    post.insertId,
    tagIds[index % tagIds.length],
  ]);
  if (index % 4 === 0) {
    await db.execute('INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)', [
      post.insertId,
      tagIds[(index + 2) % tagIds.length],
    ]);
  }
}
console.log(`Database initialised in MySQL database ${env.databaseName}`);
console.log(`Demo login: player1 / ${env.demoPassword}`);
await db.end();
