const {
  CINTURONES,
  MODALIDADES,
  SEXOS,
  ESTADOS,
  MEDALLAS,
  CATEGORIAS_PESO,
  PAGINATION,
  TEXT_LIMITS,
} = require('../../config/constants');

const LIST_FILTERS = {
  torneoId: null,
  modalidad: MODALIDADES,
  cinturon: CINTURONES,
  categoriaPeso: CATEGORIAS_PESO,
  sexo: SEXOS,
  estado: ESTADOS,
  medalla: [...MEDALLAS, 'null'],
};

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function validateAllowedKeys(query, errors) {
  const allowedKeys = new Set([...Object.keys(LIST_FILTERS), 'page', 'limit']);
  for (const key of Object.keys(query)) {
    if (!allowedKeys.has(key)) {
      errors.push(`Filtro no permitido: ${key}`);
    }
  }
}

function parseFilter(field, allowed, rawValue, errors, filters) {
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    errors.push(`${field} debe ser un valor de texto no vacío`);
    return;
  }

  const text = rawValue.trim();
  if (field === 'torneoId') {
    if (text.length > TEXT_LIMITS.TORNEO_ID_MAX) {
      errors.push(`torneoId no debe superar ${TEXT_LIMITS.TORNEO_ID_MAX} caracteres`);
    } else {
      filters[field] = text;
    }
    return;
  }

  if (!allowed.includes(text)) {
    errors.push(`${field} debe ser uno de: ${allowed.join(', ')}`);
    return;
  }
  filters[field] = text;
}

function parseFilters(query, errors) {
  const filters = {};

  for (const [field, allowed] of Object.entries(LIST_FILTERS)) {
    if (!has(query, field)) {
      continue;
    }
    parseFilter(field, allowed, query[field], errors, filters);
  }

  return filters;
}

function parsePositiveInteger(rawValue, field, max, errors, defaultValue) {
  if (rawValue === undefined) {
    return defaultValue;
  }

  const value = Number(rawValue);
  const upperBound = max ? ` y menor o igual a ${max}` : '';
  if (!Number.isInteger(value) || value < 1 || (max && value > max)) {
    errors.push(`${field} debe ser un entero mayor o igual a 1${upperBound}`);
    return defaultValue;
  }
  return value;
}

function parseListQuery(query) {
  const errors = [];
  validateAllowedKeys(query, errors);
  const filters = parseFilters(query, errors);

  const page = parsePositiveInteger(query.page, 'page', null, errors, PAGINATION.DEFAULT_PAGE);
  const limit = parsePositiveInteger(
    query.limit,
    'limit',
    PAGINATION.MAX_LIMIT,
    errors,
    PAGINATION.DEFAULT_LIMIT,
  );

  return { filters, page, limit, errors };
}

module.exports = { parseListQuery, LIST_FILTERS };
