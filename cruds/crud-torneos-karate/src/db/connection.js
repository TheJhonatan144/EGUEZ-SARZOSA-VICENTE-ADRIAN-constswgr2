const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

/**
 * Abre (o crea) la base SQLite. No ejecuta el esquema: eso es responsabilidad de migrate().
 * Acepta ':memory:' para pruebas.
 */
function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

module.exports = { openDatabase };
