// Data-access entry point: one shared better-sqlite3 connection.
// better-sqlite3 is synchronous, which keeps the code simple and is very fast for a single-file DB.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');

let db = null;

function open(file = config.dbPath) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const conn = new Database(file);
  conn.pragma('journal_mode = WAL');   // safer concurrent reads while writing
  conn.pragma('foreign_keys = ON');    // SQLite needs this switched on per connection
  conn.pragma('busy_timeout = 5000');
  return conn;
}

function getDb() {
  if (!db) db = open();
  return db;
}

// Used by tests and the seed script to swap in a fresh database.
function setDb(conn) {
  db = conn;
}

function close() {
  if (db) db.close();
  db = null;
}

// Small helpers so the rest of the code always uses parameterised queries (no string-built SQL).
const q = {
  get: (sql, ...params) => getDb().prepare(sql).get(...params),
  all: (sql, ...params) => getDb().prepare(sql).all(...params),
  run: (sql, ...params) => getDb().prepare(sql).run(...params),
  tx: (fn) => getDb().transaction(fn)(),
};

module.exports = { open, getDb, setDb, close, q };
