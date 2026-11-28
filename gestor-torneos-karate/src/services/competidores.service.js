const { randomUUID } = require('node:crypto');
const db = require('../db');

const selectById = db.prepare('SELECT * FROM competidores WHERE id = ?');

function getById(id) {
  return selectById.get(id) || null;
}

function create(data) {
  const now = new Date().toISOString();
  const competidor = {
    id: randomUUID(),
    ...data,
    createdAt: now,
    updatedAt: now,
  };

  const columns = Object.keys(competidor);
  const placeholders = columns.map((column) => `@${column}`);

  db.prepare(
    `INSERT INTO competidores (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`,
  ).run(competidor);

  return competidor;
}

function list(filters, page, limit) {
  const conditions = [];
  const params = {};

  if (filters.torneoId) {
    conditions.push('torneoId = @torneoId');
    params.torneoId = filters.torneoId;
  }
  if (filters.modalidad) {
    conditions.push('modalidad = @modalidad');
    params.modalidad = filters.modalidad;
  }
  if (filters.cinturon) {
    conditions.push('cinturon = @cinturon');
    params.cinturon = filters.cinturon;
  }
  if (filters.categoriaPeso) {
    conditions.push('categoriaPeso = @categoriaPeso');
    params.categoriaPeso = filters.categoriaPeso;
  }
  if (filters.sexo) {
    conditions.push('sexo = @sexo');
    params.sexo = filters.sexo;
  }
  if (filters.estado) {
    conditions.push('estado = @estado');
    params.estado = filters.estado;
  }
  if (filters.medalla === 'null') {
    conditions.push('medalla IS NULL');
  } else if (filters.medalla) {
    conditions.push('medalla = @medalla');
    params.medalla = filters.medalla;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) AS total FROM competidores ${where}`)
    .get(params).total;

  const data = db
    .prepare(
      `SELECT * FROM competidores ${where}
       ORDER BY createdAt DESC
       LIMIT @limit OFFSET @offset`,
    )
    .all({
      ...params,
      limit,
      offset: (page - 1) * limit,
    });

  return { data, total, page, limit };
}

function update(id, changes) {
  const existing = getById(id);
  if (!existing) return null;

  const fields = { ...changes, updatedAt: new Date().toISOString() };
  const assignments = Object.keys(fields).map(
    (field) => `${field} = @${field}`,
  );

  db.prepare(
    `UPDATE competidores SET ${assignments.join(', ')} WHERE id = @id`,
  ).run({ ...fields, id });

  return getById(id);
}

function remove(id) {
  const existing = getById(id);
  if (!existing) return null;

  db.prepare('DELETE FROM competidores WHERE id = ?').run(id);
  return existing;
}

module.exports = { getById, create, list, update, remove };
