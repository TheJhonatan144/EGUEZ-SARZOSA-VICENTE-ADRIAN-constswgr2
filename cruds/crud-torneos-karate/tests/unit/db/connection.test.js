const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDatabase } = require('../../../src/db/connection');
const { migrate } = require('../../../src/db/schema');

test('openDatabase abre una base en memoria y permite migrar', () => {
  const db = openDatabase(':memory:');
  migrate(db);

  const row = db.prepare('SELECT COUNT(*) AS total FROM competidores').get();
  assert.equal(row.total, 0);
  db.close();
});

test('openDatabase crea el directorio de la base si no existe', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karate-db-'));
  const dbPath = path.join(dir, 'nested', 'test.sqlite');

  const db = openDatabase(dbPath);
  migrate(db);
  db.close();

  assert.equal(fs.existsSync(dbPath), true);
  fs.rmSync(dir, { recursive: true, force: true });
});
