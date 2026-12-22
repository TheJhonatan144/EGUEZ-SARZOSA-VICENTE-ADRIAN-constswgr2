const WRITABLE_COLUMNS = new Set([
  'nombre',
  'apellido',
  'edad',
  'pesoKg',
  'cinturon',
  'modalidad',
  'categoriaPeso',
  'sexo',
  'estado',
  'medalla',
  'torneoId',
]);
const FILTER_COLUMNS = new Set([
  'torneoId',
  'modalidad',
  'cinturon',
  'categoriaPeso',
  'sexo',
  'estado',
  'medalla',
]);
const TIMESTAMP_COLUMNS = new Set(['createdAt', 'updatedAt']);

function createCompetidoresRepository(db) {
  const statementCache = new Map();
  const selectById = db.prepare('SELECT * FROM competidores WHERE id = ?');
  const deleteById = db.prepare('DELETE FROM competidores WHERE id = ?');

  function statement(key, sql) {
    if (!statementCache.has(key)) {
      statementCache.set(key, db.prepare(sql));
    }
    return statementCache.get(key);
  }

  function findById(id) {
    return selectById.get(id) || null;
  }

  function buildWhere(filters) {
    const clauses = [];
    const params = {};

    for (const [field, value] of Object.entries(filters)) {
      if (value === undefined) {
        continue;
      }
      if (!FILTER_COLUMNS.has(field)) {
        throw new Error(`Filtro no soportado: ${field}`);
      }
      if (field === 'medalla' && value === 'null') {
        clauses.push('medalla IS NULL');
        continue;
      }
      clauses.push(`${field} = @${field}`);
      params[field] = value;
    }

    return {
      where: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
      params,
    };
  }

  function findAll(filters, page, limit) {
    const { where, params } = buildWhere(filters);

    const total = statement(`count:${where}`, `SELECT COUNT(*) AS total FROM competidores ${where}`)
      .get(params).total;

    const data = statement(
      `select:${where}`,
      `SELECT * FROM competidores ${where}
       ORDER BY createdAt DESC
       LIMIT @limit OFFSET @offset`,
    ).all({ ...params, limit, offset: (page - 1) * limit });

    return { data, total, page, limit };
  }

  function assertWritableColumns(columns, extraAllowed) {
    for (const column of columns) {
      if (!WRITABLE_COLUMNS.has(column) && !extraAllowed.has(column)) {
        throw new Error(`Columna no permitida: ${column}`);
      }
    }
  }

  function insert(competidor) {
    const columns = Object.keys(competidor);
    assertWritableColumns(columns, new Set(['id', ...TIMESTAMP_COLUMNS]));

    const placeholders = columns.map((column) => `@${column}`);
    const sql = `INSERT INTO competidores (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    statement(`insert:${columns.join(',')}`, sql).run(competidor);
    return competidor;
  }

  function update(id, changes) {
    const fields = Object.keys(changes);
    if (fields.length === 0) {
      return findById(id);
    }
    assertWritableColumns(fields, new Set(['updatedAt']));

    const assignments = fields.map((field) => `${field} = @${field}`);
    statement(
      `update:${fields.join(',')}`,
      `UPDATE competidores SET ${assignments.join(', ')} WHERE id = @id`,
    ).run({ ...changes, id });

    return findById(id);
  }

  function remove(id) {
    return deleteById.run(id).changes > 0;
  }

  return { findById, findAll, insert, update, remove };
}

module.exports = { createCompetidoresRepository, WRITABLE_COLUMNS, FILTER_COLUMNS };
