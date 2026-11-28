const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { dbPath } = require('./config');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS competidores (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    edad INTEGER NOT NULL CHECK (edad BETWEEN 5 AND 100),
    pesoKg REAL NOT NULL CHECK (pesoKg > 0 AND pesoKg <= 200),
    cinturon TEXT NOT NULL CHECK (cinturon IN ('blanco', 'amarillo', 'naranja', 'verde', 'azul', 'marron', 'negro')),
    modalidad TEXT NOT NULL CHECK (modalidad IN ('kata', 'kumite')),
    categoriaPeso TEXT NOT NULL CHECK (categoriaPeso IN ('ligero', 'medio', 'pesado')),
    sexo TEXT NOT NULL CHECK (sexo IN ('M', 'F')),
    estado TEXT NOT NULL DEFAULT 'inscrito' CHECK (estado IN ('inscrito', 'confirmado', 'en_combate', 'eliminado', 'retirado')),
    medalla TEXT CHECK (medalla IN ('oro', 'plata', 'bronce') OR medalla IS NULL),
    torneoId TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_competidores_torneo ON competidores (torneoId);
  CREATE INDEX IF NOT EXISTS idx_competidores_modalidad ON competidores (modalidad);
  CREATE INDEX IF NOT EXISTS idx_competidores_estado ON competidores (estado);
`);

module.exports = db;
