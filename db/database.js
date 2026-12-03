// Dual-engine database layer:
//   - Local / Tests: SQLite (better-sqlite3) when DATABASE_URL is not set
//   - Production (Render): PostgreSQL (pg.Pool) when DATABASE_URL is set
// Exposes a unified async query API (queryOne, queryAll, execute, withTransaction)
// so models and controllers work identically on both SQLite and PostgreSQL.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const ROOT = path.join(__dirname, '..');
const DEFAULT_DB = path.join(ROOT, 'db', 'digital-leap-internship-management-system.db');

let sqliteDb = null;
let pgPool = null;

function isPostgres() {
  return Boolean(process.env.DATABASE_URL && process.env.NODE_ENV !== 'test');
}

function getPgPool() {
  if (!pgPool) {
    const { Pool, types } = require('pg');
    // Parse BIGINT (OID 20, e.g. COUNT(*)) as JS integer just like SQLite
    types.setTypeParser(20, (val) => parseInt(val, 10));
    const useSsl = process.env.PG_SSL !== 'false' && (process.env.NODE_ENV === 'production' || String(process.env.DATABASE_URL || '').includes('render.com'));
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      options: '-c search_path=digital_leap,public',
    });
  }
  return pgPool;
}

function resolveDbPath() {
  if (process.env.NODE_ENV === 'test' && !process.env.TEST_DB_FILE) return ':memory:';
  if (process.env.TEST_DB_FILE) return path.resolve(ROOT, process.env.TEST_DB_FILE);
  return process.env.DB_PATH ? path.resolve(ROOT, process.env.DB_PATH) : DEFAULT_DB;
}

function openDatabase(dbPath = resolveDbPath()) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const conn = new Database(dbPath);
  conn.pragma('journal_mode = WAL');
  conn.pragma('foreign_keys = ON');
  conn.pragma('busy_timeout = 5000');
  return conn;
}

function ensureProfileColumns(conn) {
  const existingCols = new Set(conn.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
  const profileCols = ['avatar_path', 'headline', 'bio', 'skills', 'interests', 'location', 'website_url'];
  for (const col of profileCols) {
    if (!existingCols.has(col)) {
      conn.exec(`ALTER TABLE users ADD COLUMN ${col} TEXT`);
    }
  }
}

function applySchema(conn = getDb()) {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  conn.exec(schemaSql);
  ensureProfileColumns(conn);
}

function getDb() {
  if (!sqliteDb) {
    sqliteDb = openDatabase();
    applySchema(sqliteDb);
  }
  return sqliteDb;
}

function setDb(conn) {
  sqliteDb = conn;
}

async function closeDb() {
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
}

// Convert SQLite-style SQL (?, datetime('now'), LIKE) to PostgreSQL ($1, NOW(), ILIKE)
function toPgSql(sql, { returningId = false } = {}) {
  let out = sql.replace(/datetime\s*\(\s*'now'\s*\)/gi, "to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')");
  out = out.replace(/\bLIKE\b/g, 'ILIKE');

  // Replace ? placeholders outside single-quoted string literals
  let paramIdx = 0;
  let inQuote = false;
  let converted = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (ch === "'" && out[i - 1] !== '\\') {
      inQuote = !inQuote;
      converted += ch;
    } else if (ch === '?' && !inQuote) {
      paramIdx += 1;
      converted += `$${paramIdx}`;
    } else {
      converted += ch;
    }
  }

  if (returningId && /^\s*INSERT\s+INTO\s+/i.test(converted) && !/\bRETURNING\b/i.test(converted)) {
    const match = converted.match(/^\s*INSERT\s+INTO\s+([a-zA-Z0-9_"]+)/i);
    const tbl = match ? match[1].replace(/"/g, '').toLowerCase() : '';
    if (tbl !== 'settings') {
      converted = `${converted.trim().replace(/;$/, '')} RETURNING id`;
    }
  }
  return converted;
}

async function initDatabase() {
  if (isPostgres()) {
    const pool = getPgPool();
    await pool.query('CREATE SCHEMA IF NOT EXISTS digital_leap');
    const schemaPg = fs.readFileSync(path.join(__dirname, 'schema.pg.sql'), 'utf8');
    await pool.query(schemaPg);
    return;
  }
  getDb();
}

async function queryOne(sql, params = [], client = null) {
  if (isPostgres()) {
    const target = client || getPgPool();
    const res = await target.query(toPgSql(sql), params);
    return res.rows[0] || null;
  }
  return getDb().prepare(sql).get(...params) || null;
}

async function queryAll(sql, params = [], client = null) {
  if (isPostgres()) {
    const target = client || getPgPool();
    const res = await target.query(toPgSql(sql), params);
    return res.rows;
  }
  return getDb().prepare(sql).all(...params);
}

async function execute(sql, params = [], client = null) {
  if (isPostgres()) {
    const target = client || getPgPool();
    const res = await target.query(toPgSql(sql, { returningId: true }), params);
    const id = res.rows && res.rows[0] && res.rows[0].id !== undefined ? res.rows[0].id : null;
    return { changes: res.rowCount || 0, lastInsertRowid: id };
  }
  const info = getDb().prepare(sql).run(...params);
  return { changes: info.changes, lastInsertRowid: info.lastInsertRowid };
}

async function withTransaction(fn) {
  if (isPostgres()) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const tx = {
        queryOne: (sql, params = []) => queryOne(sql, params, client),
        queryAll: (sql, params = []) => queryAll(sql, params, client),
        execute: (sql, params = []) => execute(sql, params, client),
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getDb();
  const tx = {
    queryOne: (sql, params = []) => Promise.resolve(db.prepare(sql).get(...params) || null),
    queryAll: (sql, params = []) => Promise.resolve(db.prepare(sql).all(...params)),
    execute: (sql, params = []) => {
      const info = db.prepare(sql).run(...params);
      return Promise.resolve({ changes: info.changes, lastInsertRowid: info.lastInsertRowid });
    },
  };
  db.exec('BEGIN');
  try {
    const result = await fn(tx);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = {
  isPostgres,
  getPgPool,
  getDb,
  setDb,
  closeDb,
  openDatabase,
  applySchema,
  initDatabase,
  resolveDbPath,
  DEFAULT_DB,
  queryOne,
  queryAll,
  execute,
  withTransaction,
};
