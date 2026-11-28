const CINTURONES = [
  'blanco',
  'amarillo',
  'naranja',
  'verde',
  'azul',
  'marron',
  'negro',
];
const MODALIDADES = ['kata', 'kumite'];
const SEXOS = ['M', 'F'];
const ESTADOS = ['inscrito', 'confirmado', 'en_combate', 'eliminado', 'retirado'];
const MEDALLAS = ['oro', 'plata', 'bronce'];
const CATEGORIAS_PESO = ['ligero', 'medio', 'pesado'];

const CREATE_FIELDS = [
  'nombre',
  'apellido',
  'edad',
  'pesoKg',
  'cinturon',
  'modalidad',
  'sexo',
  'torneoId',
  'estado',
  'medalla',
];
const READ_ONLY_FIELDS = ['id', 'categoriaPeso', 'createdAt', 'updatedAt'];
const LIST_FILTERS = {
  torneoId: null,
  modalidad: MODALIDADES,
  cinturon: CINTURONES,
  categoriaPeso: CATEGORIAS_PESO,
  sexo: SEXOS,
  estado: ESTADOS,
  medalla: [...MEDALLAS, 'null'],
};

function calcularCategoriaPeso(pesoKg) {
  if (pesoKg < 55) return 'ligero';
  if (pesoKg < 70) return 'medio';
  return 'pesado';
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function validateCompetidor(input, { partial = false } = {}) {
  const errors = [];

  if (!isPlainObject(input)) {
    return { value: null, errors: ['El cuerpo debe ser un objeto JSON'] };
  }

  for (const key of Object.keys(input)) {
    if (READ_ONLY_FIELDS.includes(key)) {
      errors.push(`El campo ${key} es de solo lectura`);
    } else if (!CREATE_FIELDS.includes(key)) {
      errors.push(`Campo no permitido: ${key}`);
    }
  }

  const value = {};

  for (const [field, maxLength] of Object.entries({
    nombre: 80,
    apellido: 80,
    torneoId: 100,
  })) {
    if (!has(input, field)) {
      if (!partial) errors.push(`${field} es obligatorio`);
      continue;
    }

    const raw = input[field];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      errors.push(`${field} debe ser un texto no vacío`);
      continue;
    }

    const text = raw.trim();
    if (text.length > maxLength) {
      errors.push(`${field} no debe superar ${maxLength} caracteres`);
      continue;
    }
    if ((field === 'nombre' || field === 'apellido') && text.length < 2) {
      errors.push(`${field} debe tener al menos 2 caracteres`);
      continue;
    }

    value[field] = text;
  }

  if (!partial || has(input, 'edad')) {
    if (!has(input, 'edad')) {
      if (!partial) errors.push('edad es obligatorio');
    } else if (!Number.isInteger(input.edad) || input.edad < 5 || input.edad > 100) {
      errors.push('edad debe ser un entero entre 5 y 100');
    } else {
      value.edad = input.edad;
    }
  }

  if (!partial || has(input, 'pesoKg')) {
    if (!has(input, 'pesoKg')) {
      if (!partial) errors.push('pesoKg es obligatorio');
    } else if (
      typeof input.pesoKg !== 'number' ||
      !Number.isFinite(input.pesoKg) ||
      input.pesoKg <= 0 ||
      input.pesoKg > 200
    ) {
      errors.push('pesoKg debe ser un número mayor que 0 y menor o igual a 200');
    } else {
      value.pesoKg = input.pesoKg;
      value.categoriaPeso = calcularCategoriaPeso(input.pesoKg);
    }
  }

  for (const [field, allowed] of Object.entries({
    cinturon: CINTURONES,
    modalidad: MODALIDADES,
    sexo: SEXOS,
  })) {
    if (!partial || has(input, field)) {
      if (!has(input, field)) {
        if (!partial) errors.push(`${field} es obligatorio`);
      } else if (!allowed.includes(input[field])) {
        errors.push(`${field} debe ser uno de: ${allowed.join(', ')}`);
      } else {
        value[field] = input[field];
      }
    }
  }

  if (!partial || has(input, 'estado')) {
    if (!has(input, 'estado')) {
      if (!partial) value.estado = 'inscrito';
    } else if (!ESTADOS.includes(input.estado)) {
      errors.push(`estado debe ser uno de: ${ESTADOS.join(', ')}`);
    } else {
      value.estado = input.estado;
    }
  }

  if (!partial || has(input, 'medalla')) {
    if (!has(input, 'medalla')) {
      if (!partial) value.medalla = null;
    } else if (input.medalla !== null && !MEDALLAS.includes(input.medalla)) {
      errors.push(`medalla debe ser null o uno de: ${MEDALLAS.join(', ')}`);
    } else {
      value.medalla = input.medalla;
    }
  }

  if (partial && errors.length === 0 && Object.keys(value).length === 0) {
    errors.push('Debe enviar al menos un campo para actualizar');
  }

  return { value, errors };
}

function parseListQuery(query) {
  const errors = [];
  const filters = {};
  const allowedKeys = new Set([...Object.keys(LIST_FILTERS), 'page', 'limit']);

  for (const key of Object.keys(query)) {
    if (!allowedKeys.has(key)) errors.push(`Filtro no permitido: ${key}`);
  }

  for (const [field, allowed] of Object.entries(LIST_FILTERS)) {
    if (!has(query, field)) continue;

    const raw = query[field];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      errors.push(`${field} debe ser un valor de texto no vacío`);
      continue;
    }

    const text = raw.trim();
    if (field === 'torneoId') {
      if (text.length > 100) errors.push('torneoId no debe superar 100 caracteres');
      else filters[field] = text;
      continue;
    }

    if (!allowed.includes(text)) {
      errors.push(`${field} debe ser uno de: ${allowed.join(', ')}`);
    } else {
      filters[field] = text;
    }
  }

  let page = 1;
  let limit = 20;

  if (has(query, 'page')) {
    const value = Number(query.page);
    if (!Number.isInteger(value) || value < 1) {
      errors.push('page debe ser un entero mayor o igual a 1');
    } else {
      page = value;
    }
  }

  if (has(query, 'limit')) {
    const value = Number(query.limit);
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      errors.push('limit debe ser un entero entre 1 y 100');
    } else {
      limit = value;
    }
  }

  return { filters, page, limit, errors };
}

module.exports = {
  CINTURONES,
  MODALIDADES,
  SEXOS,
  ESTADOS,
  MEDALLAS,
  CATEGORIAS_PESO,
  calcularCategoriaPeso,
  validateCompetidor,
  parseListQuery,
};
