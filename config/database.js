import Database from 'better-sqlite3';
import { env } from './env.js';

// better-sqlite3 provides synchronous prepared statements, which suits this small server and keeps SQL easy to audit.
const db = new Database(env.databaseFile);
db.pragma('foreign_keys = ON');
// WAL improves read concurrency while the app serves browse requests and writes new posts.
db.pragma('journal_mode = WAL');

export default db;
