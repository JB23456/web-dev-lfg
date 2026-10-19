import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import session from 'express-session';
import SQLiteStoreFactory from 'connect-sqlite3';
import bcrypt from 'bcrypt';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import db from './config/database.js';
import { env } from './config/env.js';

const SQLiteStore = SQLiteStoreFactory(session);
const app = express();
const publicDir = path.join(process.cwd(), 'public');
const jsonError = (res, status, message, details = []) =>
  res.status(status).json({ error: { status, message, details } });
const clean = (value, max = 1000) =>
  String(value ?? '')
    .trim()
    .slice(0, max);
const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  createdAt: user.created_at,
});
// These helpers keep authentication, CSRF, and response shaping consistent across route groups.
const getUser = (req) =>
  req.session.userId
    ? db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId)
    : null;
const requireAuth = (req, res, next) => {
  if (!getUser(req)) return jsonError(res, 401, 'Authentication required');
  next();
};
const requireCsrf = (req, res, next) => {
  if (!req.session.csrf || req.get('x-csrf-token') !== req.session.csrf)
    return jsonError(res, 403, 'Invalid CSRF token');
  next();
};
const hydratePost = (row) => ({
  ...row,
  fullness: Math.max(
    0,
    Math.min(1, (row.max_squad_size - row.players_needed) / row.max_squad_size),
  ),
  tags: row.tags ? row.tags.split(',') : [],
});
const postQuery = `SELECT p.id, p.user_id, p.game_id, p.play_time, p.players_needed, p.description, p.created_at, p.updated_at, u.username, u.name, g.title AS game_title, g.genre, g.max_squad_size, GROUP_CONCAT(t.name) AS tags FROM lfg_posts p JOIN users u ON u.id = p.user_id JOIN games g ON g.id = p.game_id LEFT JOIN post_tags pt ON pt.post_id = p.id LEFT JOIN tags t ON t.id = pt.tag_id`;

// Security middleware runs before static files and APIs so every response receives the same baseline protections.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
      },
    },
  }),
);
app.use(express.json({ limit: '20kb' }));
app.use(morgan('tiny'));
app.use(
  session({
    store: new SQLiteStore({ db: 'sessions.sqlite', dir: './db' }),
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      maxAge: 1000 * 60 * 60 * 8,
    },
  }),
);
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7' }));
app.use(express.static(publicDir));

// A token is created lazily and stored in the session; state-changing fetch calls send it in a header.
app.get('/api/csrf', (req, res) => {
  req.session.csrf ??= crypto.randomBytes(24).toString('hex');
  res.json({ token: req.session.csrf });
});
// Authentication routes regenerate the session after login to prevent session fixation.
app.get('/api/auth/me', (req, res) =>
  res.json({ user: getUser(req) ? publicUser(getUser(req)) : null }),
);
app.post('/api/auth/register', requireCsrf, async (req, res, next) => {
  try {
    const name = clean(req.body.name, 80);
    const username = clean(req.body.username, 30).toLowerCase();
    const password = String(req.body.password || '');
    if (name.length < 2 || !/^[a-z0-9_]{3,30}$/.test(username) || password.length < 8)
      return jsonError(res, 422, 'Please provide valid registration details.');
    if (db.prepare('SELECT id FROM users WHERE username = ?').get(username))
      return jsonError(res, 409, 'That username is already in use.');
    const result = db
      .prepare('INSERT INTO users (name, username, password_hash) VALUES (?, ?, ?)')
      .run(name, username, await bcrypt.hash(password, 12));
    req.session.userId = result.lastInsertRowid;
    res
      .status(201)
      .json({
        user: publicUser(
          db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid),
        ),
      });
  } catch (error) {
    next(error);
  }
});
app.post('/api/auth/login', requireCsrf, async (req, res, next) => {
  try {
    const user = db
      .prepare('SELECT * FROM users WHERE username = ?')
      .get(clean(req.body.username, 30).toLowerCase());
    const valid =
      user && (await bcrypt.compare(String(req.body.password || ''), user.password_hash));
    if (!valid) return jsonError(res, 401, 'Invalid username or password.');
    await new Promise((resolve, reject) =>
      req.session.regenerate((error) => (error ? reject(error) : resolve())),
    );
    req.session.userId = user.id;
    req.session.csrf = crypto.randomBytes(24).toString('hex');
    res.json({ user: publicUser(user), csrfToken: req.session.csrf });
  } catch (error) {
    next(error);
  }
});
app.post('/api/auth/logout', requireAuth, requireCsrf, (req, res) =>
  req.session.destroy(() => res.status(204).end()),
);

// Public reference data powers the home page, filters, and post forms without duplicating seed data in the browser.
app.get('/api/games', (req, res) =>
  res.json({
    games: db.prepare('SELECT id, title, genre, max_squad_size FROM games ORDER BY title').all(),
  }),
);
app.get('/api/games/popular', (req, res) =>
  res.json({
    games: db
      .prepare(
        'SELECT g.id, g.title, g.genre, COUNT(p.id) AS post_count FROM games g LEFT JOIN lfg_posts p ON p.game_id = g.id GROUP BY g.id ORDER BY post_count DESC, g.title LIMIT 3',
      )
      .all(),
  }),
);
app.get('/api/tags', (req, res) =>
  res.json({ tags: db.prepare('SELECT id, name FROM tags ORDER BY name').all() }),
);
app.get('/api/posts', (req, res, next) => {
  try {
    const clauses = [];
    const params = [];
    const add = (sql, value) => {
      clauses.push(sql);
      params.push(value);
    };
    if (req.query.game) add('g.id = ?', Number(req.query.game));
    if (req.query.genre) add('g.genre = ?', clean(req.query.genre, 40));
    if (req.query.username) add('u.username LIKE ?', `%${clean(req.query.username, 30)}%`);
    if (req.query.q) {
      const q = `%${clean(req.query.q, 80)}%`;
      clauses.push('(g.title LIKE ? OR p.description LIKE ?)');
      params.push(q, q);
    }
    if (req.query.spots) add('p.players_needed <= ?', Math.max(1, Number(req.query.spots)));
    if (req.query.fullness === 'starting')
      clauses.push('(g.max_squad_size - p.players_needed) * 1.0 / g.max_squad_size < .5');
    if (req.query.fullness === 'almost')
      clauses.push('(g.max_squad_size - p.players_needed) * 1.0 / g.max_squad_size >= .75');
    if (req.query.tag) {
      clauses.push(
        'EXISTS (SELECT 1 FROM post_tags filter_pt JOIN tags filter_t ON filter_t.id = filter_pt.tag_id WHERE filter_pt.post_id = p.id AND filter_t.name = ?)',
      );
      params.push(clean(req.query.tag, 40));
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const sort = req.query.sort === 'oldest' ? 'ASC' : 'DESC';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
    const total = db
      .prepare(
        `SELECT COUNT(*) AS count FROM lfg_posts p JOIN users u ON u.id=p.user_id JOIN games g ON g.id=p.game_id${where}`,
      )
      .get(...params).count;
    // The ID tie-breaker keeps newest-first ordering stable when SQLite timestamps share a second.
    const rows = db
      .prepare(
        `${postQuery}${where} GROUP BY p.id ORDER BY p.created_at ${sort}, p.id ${sort} LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, (page - 1) * limit)
      .map(hydratePost);
    res.json({ posts: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});
app.get('/api/posts/:id', (req, res) => {
  const post = db.prepare(`${postQuery} WHERE p.id = ? GROUP BY p.id`).get(Number(req.params.id));
  return post ? res.json({ post: hydratePost(post) }) : jsonError(res, 404, 'Post not found');
});

// Validate the selected game's squad limit before writing so the database cannot receive an impossible post.
const validatePost = (body) => {
  const gameId = Number(body.gameId);
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
  const players = Number(body.playersNeeded);
  if (
    !game ||
    !Number.isInteger(players) ||
    players < 1 ||
    players > game.max_squad_size - 1 ||
    !body.playTime
  )
    return null;
  return {
    game,
    gameId,
    players,
    playTime: clean(body.playTime, 40),
    description: clean(body.description, 1000),
    tags: Array.isArray(body.tags) ? body.tags.slice(0, 5).map((tag) => Number(tag)) : [],
  };
};
const writeTags = (postId, tags) => {
  db.prepare('DELETE FROM post_tags WHERE post_id = ?').run(postId);
  const insert = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)');
  tags.forEach((tagId) => insert.run(postId, tagId));
};
app.post('/api/posts', requireAuth, requireCsrf, (req, res) => {
  const input = validatePost(req.body);
  if (!input) return jsonError(res, 422, 'Check the game, play time, and players needed.');
  const result = db
    .prepare(
      'INSERT INTO lfg_posts (user_id, game_id, play_time, players_needed, description) VALUES (?, ?, ?, ?, ?)',
    )
    .run(req.session.userId, input.gameId, input.playTime, input.players, input.description);
  writeTags(result.lastInsertRowid, input.tags);
  res
    .status(201)
    .json({
      post: hydratePost(
        db.prepare(`${postQuery} WHERE p.id = ? GROUP BY p.id`).get(result.lastInsertRowid),
      ),
    });
});
app.put('/api/posts/:id', requireAuth, requireCsrf, (req, res) => {
  const existing = db.prepare('SELECT * FROM lfg_posts WHERE id = ?').get(Number(req.params.id));
  if (!existing) return jsonError(res, 404, 'Post not found');
  if (existing.user_id !== req.session.userId)
    return jsonError(res, 403, 'You can only edit your own posts.');
  const input = validatePost(req.body);
  if (!input) return jsonError(res, 422, 'Check the game, play time, and players needed.');
  db.prepare(
    "UPDATE lfg_posts SET game_id=?, play_time=?, players_needed=?, description=?, updated_at=datetime('now') WHERE id=?",
  ).run(input.gameId, input.playTime, input.players, input.description, existing.id);
  writeTags(existing.id, input.tags);
  res.json({
    post: hydratePost(db.prepare(`${postQuery} WHERE p.id = ? GROUP BY p.id`).get(existing.id)),
  });
});
app.delete('/api/posts/:id', requireAuth, requireCsrf, (req, res) => {
  const post = db.prepare('SELECT * FROM lfg_posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return jsonError(res, 404, 'Post not found');
  if (post.user_id !== req.session.userId)
    return jsonError(res, 403, 'You can only delete your own posts.');
  db.prepare('DELETE FROM lfg_posts WHERE id = ?').run(post.id);
  res.status(204).end();
});
app.get('/api/users/me', requireAuth, (req, res) => {
  const user = getUser(req);
  const preferredGames = db
    .prepare(
      'SELECT g.id, g.title FROM games g JOIN user_preferred_games p ON p.game_id=g.id WHERE p.user_id=?',
    )
    .all(user.id);
  res.json({ user: publicUser(user), preferredGames });
});
app.get('/api/users/me/posts', requireAuth, (req, res) =>
  res.json({
    posts: db
      .prepare(`${postQuery} WHERE p.user_id = ? GROUP BY p.id ORDER BY p.created_at DESC`)
      .all(req.session.userId)
      .map(hydratePost),
  }),
);
app.put('/api/users/me', requireAuth, requireCsrf, (req, res) => {
  const name = clean(req.body.name, 80);
  const username = clean(req.body.username, 30).toLowerCase();
  if (name.length < 2) return jsonError(res, 422, 'Name is too short.');
  if (!/^[a-z0-9_]{3,30}$/.test(username))
    return jsonError(
      res,
      422,
      'Username must be 3-30 characters and use only letters, numbers, or underscores.',
    );
  if (
    db
      .prepare('SELECT id FROM users WHERE username = ? AND id != ?')
      .get(username, req.session.userId)
  )
    return jsonError(res, 409, 'That username is already in use.');
  db.prepare('UPDATE users SET name=?, username=? WHERE id=?').run(
    name,
    username,
    req.session.userId,
  );
  res.json({ user: publicUser(getUser(req)) });
});
app.put('/api/users/me/password', requireAuth, requireCsrf, async (req, res) => {
  const user = getUser(req);
  if (!(await bcrypt.compare(String(req.body.currentPassword || ''), user.password_hash)))
    return jsonError(res, 403, 'Current password is incorrect.');
  if (String(req.body.newPassword || '').length < 8)
    return jsonError(res, 422, 'New password must be at least 8 characters.');
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(
    await bcrypt.hash(req.body.newPassword, 12),
    user.id,
  );
  res.status(204).end();
});
app.delete('/api/users/me', requireAuth, requireCsrf, async (req, res) => {
  const user = getUser(req);
  if (!(await bcrypt.compare(String(req.body.password || ''), user.password_hash)))
    return jsonError(res, 403, 'Password is incorrect.');
  db.prepare('DELETE FROM users WHERE id=?').run(user.id);
  req.session.destroy(() => res.status(204).end());
});

// The final handlers keep unknown API paths and unexpected errors in the same JSON shape as validation errors.
app.use('/api', (req, res) => jsonError(res, 404, 'API endpoint not found'));
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  return jsonError(
    res,
    500,
    env.nodeEnv === 'production' ? 'Internal server error' : error.message,
  );
});
export default app;
