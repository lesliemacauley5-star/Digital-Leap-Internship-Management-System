// Prints a quick summary of the database: tables, row counts, triggers, indexes.
// Usage: node scripts/db-info.js
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../src/config');

const db = new Database(config.dbPath, { readonly: true, fileMustExist: true });
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
console.log(`Database: ${path.relative(process.cwd(), config.dbPath)}`);
console.log(`${tables.length} tables`);
for (const { name } of tables) {
  const { c } = db.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get();
  console.log(`  ${name.padEnd(26)} ${String(c).padStart(6)} rows`);
}
const count = (type) => db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'").get(type).c;
console.log(`Triggers: ${count('trigger')}   Indexes: ${count('index')}`);
console.log('Foreign key violations:', db.pragma('foreign_key_check').length);
