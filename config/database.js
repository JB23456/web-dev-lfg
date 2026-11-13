import mysql from 'mysql2/promise';
import { env } from './env.js';

// A pool keeps local connections reusable while preserving parameterized queries throughout the app.
const db = mysql.createPool({
  host: env.databaseHost,
  port: env.databasePort,
  user: env.databaseUser,
  password: env.databasePassword,
  database: env.databaseName,
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true,
});

export default db;
