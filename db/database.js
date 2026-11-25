// Central SQLite connection helper (better-sqlite3).
// Using a single shared connection with WAL mode and foreign keys enabled
// keeps queries fast, atomic, and safe from orphaned records.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const ROOT = path.join(__dirname, '..');
const DEFAULT_DB = path.join(ROOT, 'db', 'digital-leap-internship-management-system.db');

let db = null;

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

function getDb() {
  if (!db) {
    db = openDatabase();
    applySchema(db);
  }
  return db;
}

function setDb(conn) {
  db = conn;
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

function applySchema(conn = getDb()) {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  conn.exec(schemaSql);
}

module.exports = { getDb, setDb, closeDb, openDatabase, applySchema, resolveDbPath, DEFAULT_DB };
