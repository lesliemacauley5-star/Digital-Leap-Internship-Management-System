// Migration runner: applies every .sql file in /migrations once, in name order,
// and records it in schema_migrations so it is never applied twice.
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { open, getDb, setDb } = require('./index');

const dir = path.join(__dirname, 'migrations');

function migrate(conn = getDb()) {
  conn.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  const done = new Set(conn.prepare('SELECT name FROM schema_migrations').all().map((r) => r.name));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const applied = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    conn.transaction(() => {
      conn.exec(sql);
      conn.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(file);
    })();
    applied.push(file);
  }
  return applied;
}

// Delete the database file and rebuild it from scratch (used by the seed script).
function fresh() {
  if (config.dbPath !== ':memory:') {
    try { getDb().close(); } catch (e) { /* not open yet */ }
    for (const suffix of ['', '-wal', '-shm']) {
      const f = config.dbPath + suffix;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
  const conn = open();
  setDb(conn);
  migrate(conn);
  return conn;
}

if (require.main === module) {
  const isFresh = process.argv.includes('--fresh');
  if (isFresh) {
    fresh();
    console.log('Database rebuilt from scratch at', config.dbPath);
  } else {
    const applied = migrate();
    console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database already up to date.');
    console.log('Database file:', config.dbPath);
  }
}

module.exports = { migrate, fresh };
