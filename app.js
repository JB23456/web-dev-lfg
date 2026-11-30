import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import bcrypt from 'bcrypt';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import db from './config/database.js';
import { env } from './config/env.js';

const MySQLStore = MySQLStoreFactory(session);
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
const get = async (query, params = []) => {
  const [rows] = await db.execute(query, params);
  return rows[0];
};
const all = async (query, params = []) => {
  const [rows] = await db.execute(query, params);
  return rows;
};
const run = async (query, params = []) => {
  const [result] = await db.execute(query, params);
  return result;
};
// These helpers keep authentication, CSRF, and response shaping consistent across route groups.
const getUser = async (req) =>
  req.session.userId ? get('SELECT * FROM users WHERE id = ?', [req.session.userId]) : null;
const requireAuth = async (req, res, next) => {
  try {
    if (!(await getUser(req))) return jsonError(res, 401, 'Authentication required');
    next();
  } catch (error) {
    next(error);
  }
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
    store: new MySQLStore({
      host: env.databaseHost,
      port: env.databasePort,
      user: env.databaseUser,
      password: env.databasePassword,
      database: env.databaseName,
    }),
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

// A token is created lazily and stored in the session; state-changing fetch calls send it in a header.
app.get('/api/csrf', (req, res) => {
  req.session.csrf ??= crypto.randomBytes(24).toString('hex');
  res.json({ token: req.session.csrf });
});
// Authentication routes regenerate the session after login to prevent session fixation.
app.get('/api/auth/me', async (req, res, next) => {
  try {
    const user = await getUser(req);
    res.json({ user: user ? publicUser(user) : null });
  } catch (error) {
    next(error);
  }
});
app.post('/api/auth/register', requireCsrf, async (req, res, next) => {
  try {
    const name = clean(req.body.name, 80);
    const username = clean(req.body.username, 30).toLowerCase();
    const password = String(req.body.password || '');
    if (name.length < 2 || !/^[a-z0-9_]{3,30}$/.test(username) || password.length < 8)
      return jsonError(res, 422, 'Please provide valid registration details.');
    if (await get('SELECT id FROM users WHERE username = ?', [username]))
      return jsonError(res, 409, 'That username is already in use.');
    const result = await run('INSERT INTO users (name, username, password_hash) VALUES (?, ?, ?)', [
      name,
      username,
      await bcrypt.hash(password, 12),
    ]);
    req.session.userId = result.insertId;
    res.status(201).json({
      user: publicUser(await get('SELECT * FROM users WHERE id = ?', [result.insertId])),
    });
  } catch (error) {
    next(error);
  }
});
app.post('/api/auth/login', requireCsrf, async (req, res, next) => {
  try {
    const user = await get('SELECT * FROM users WHERE username = ?', [
      clean(req.body.username, 30).toLowerCase(),
    ]);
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
app.get('/api/games', async (req, res, next) => {
  try {
    res.json({
      games: await all('SELECT id, title, genre, max_squad_size FROM games ORDER BY title'),
    });
  } catch (error) {
    next(error);
  }
});
app.get('/api/games/popular', async (req, res, next) => {
  try {
    res.json({
      games: await all(
        'SELECT g.id, g.title, g.genre, COUNT(p.id) AS post_count FROM games g LEFT JOIN lfg_posts p ON p.game_id = g.id GROUP BY g.id ORDER BY post_count DESC, g.title LIMIT 3',
      ),
    });
  } catch (error) {
    next(error);
  }
});
app.get('/api/tags', async (req, res, next) => {
  try {
    res.json({ tags: await all('SELECT id, name FROM tags ORDER BY name') });
  } catch (error) {
    next(error);
  }
});
app.get('/api/posts', async (req, res, next) => {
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
    const total = (
      await get(
        `SELECT COUNT(*) AS count FROM lfg_posts p JOIN users u ON u.id=p.user_id JOIN games g ON g.id=p.game_id${where}`,
        params,
      )
    ).count;
    // The ID tie-breaker keeps newest-first ordering stable when timestamps share a second.
    const rows = (
      await all(
        `${postQuery}${where} GROUP BY p.id ORDER BY p.created_at ${sort}, p.id ${sort} LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit],
      )
    ).map(hydratePost);
    res.json({ posts: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});
app.get('/api/posts/:id', async (req, res, next) => {
  try {
    const post = await get(`${postQuery} WHERE p.id = ? GROUP BY p.id`, [Number(req.params.id)]);
    return post ? res.json({ post: hydratePost(post) }) : jsonError(res, 404, 'Post not found');
  } catch (error) {
    next(error);
  }
});

// Validate the selected game's squad limit before writing so the database cannot receive an impossible post.
const validatePost = async (body) => {
  const gameId = Number(body.gameId);
  const game = await get('SELECT * FROM games WHERE id = ?', [gameId]);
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
const writeTags = async (postId, tags) => {
  await run('DELETE FROM post_tags WHERE post_id = ?', [postId]);
  await Promise.all(
    tags.map((tagId) =>
      run('INSERT IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)', [postId, tagId]),
    ),
  );
};
app.post('/api/posts', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const input = await validatePost(req.body);
    if (!input) return jsonError(res, 422, 'Check the game, play time, and players needed.');
    const result = await run(
      'INSERT INTO lfg_posts (user_id, game_id, play_time, players_needed, description) VALUES (?, ?, ?, ?, ?)',
      [req.session.userId, input.gameId, input.playTime, input.players, input.description],
    );
    await writeTags(result.insertId, input.tags);
    res.status(201).json({
      post: hydratePost(await get(`${postQuery} WHERE p.id = ? GROUP BY p.id`, [result.insertId])),
    });
  } catch (error) {
    next(error);
  }
});
app.put('/api/posts/:id', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const existing = await get('SELECT * FROM lfg_posts WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return jsonError(res, 404, 'Post not found');
    if (existing.user_id !== req.session.userId)
      return jsonError(res, 403, 'You can only edit your own posts.');
    const input = await validatePost(req.body);
    if (!input) return jsonError(res, 422, 'Check the game, play time, and players needed.');
    await run(
      'UPDATE lfg_posts SET game_id=?, play_time=?, players_needed=?, description=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [input.gameId, input.playTime, input.players, input.description, existing.id],
    );
    await writeTags(existing.id, input.tags);
    res.json({
      post: hydratePost(await get(`${postQuery} WHERE p.id = ? GROUP BY p.id`, [existing.id])),
    });
  } catch (error) {
    next(error);
  }
});
app.delete('/api/posts/:id', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const post = await get('SELECT * FROM lfg_posts WHERE id = ?', [Number(req.params.id)]);
    if (!post) return jsonError(res, 404, 'Post not found');
    if (post.user_id !== req.session.userId)
      return jsonError(res, 403, 'You can only delete your own posts.');
    await run('DELETE FROM lfg_posts WHERE id = ?', [post.id]);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
app.get('/api/users/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getUser(req);
    const preferredGames = await all(
      'SELECT g.id, g.title FROM games g JOIN user_preferred_games p ON p.game_id=g.id WHERE p.user_id=?',
      [user.id],
    );
    res.json({ user: publicUser(user), preferredGames });
  } catch (error) {
    next(error);
  }
});
app.get('/api/users/me/posts', requireAuth, async (req, res, next) => {
  try {
    res.json({
      posts: (
        await all(`${postQuery} WHERE p.user_id = ? GROUP BY p.id ORDER BY p.created_at DESC`, [
          req.session.userId,
        ])
      ).map(hydratePost),
    });
  } catch (error) {
    next(error);
  }
});
app.put('/api/users/me', requireAuth, requireCsrf, async (req, res, next) => {
  try {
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
      await get('SELECT id FROM users WHERE username = ? AND id != ?', [
        username,
        req.session.userId,
      ])
    )
      return jsonError(res, 409, 'That username is already in use.');
    await run('UPDATE users SET name=?, username=? WHERE id=?', [
      name,
      username,
      req.session.userId,
    ]);
    res.json({ user: publicUser(await getUser(req)) });
  } catch (error) {
    next(error);
  }
});
app.put('/api/users/me/password', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const user = await getUser(req);
    if (!(await bcrypt.compare(String(req.body.currentPassword || ''), user.password_hash)))
      return jsonError(res, 403, 'Current password is incorrect.');
    if (String(req.body.newPassword || '').length < 8)
      return jsonError(res, 422, 'New password must be at least 8 characters.');
    await run('UPDATE users SET password_hash=? WHERE id=?', [
      await bcrypt.hash(req.body.newPassword, 12),
      user.id,
    ]);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
app.delete('/api/users/me', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const user = await getUser(req);
    if (!(await bcrypt.compare(String(req.body.password || ''), user.password_hash)))
      return jsonError(res, 403, 'Password is incorrect.');
    await run('DELETE FROM users WHERE id=?', [user.id]);
    req.session.destroy(() => res.status(204).end());
  } catch (error) {
    next(error);
  }
});

// Do not serve the edit form to logged-out visitors; the update API also verifies post ownership.
app.get('/edit-post.html', async (req, res, next) => {
  try {
    if (!(await getUser(req))) return res.redirect('/login.html');
    res.sendFile(path.join(publicDir, 'edit-post.html'));
  } catch (error) {
    next(error);
  }
});
app.use(express.static(publicDir));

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
