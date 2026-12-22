const {
  CINTURONES,
  MODALIDADES,
  SEXOS,
  ESTADOS,
  MEDALLAS,
  AGE_RANGE,
  WEIGHT_RANGE,
  TEXT_LIMITS,
} = require('../../config/constants');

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

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function validateAllowedFields(input, errors) {
  for (const key of Object.keys(input)) {
    if (READ_ONLY_FIELDS.includes(key)) {
      errors.push(`El campo ${key} es de solo lectura`);
    } else if (!CREATE_FIELDS.includes(key)) {
      errors.push(`Campo no permitido: ${key}`);
    }
  }
}

function validateText(input, field, maxLength, partial, errors, value) {
  if (!has(input, field)) {
    if (!partial) {
      errors.push(`${field} es obligatorio`);
    }
    return;
  }

  const raw = input[field];
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    errors.push(`${field} debe ser un texto no vacío`);
    return;
  }

  const text = raw.trim();
  if (text.length > maxLength) {
    errors.push(`${field} no debe superar ${maxLength} caracteres`);
    return;
  }
  if (
    (field === 'nombre' || field === 'apellido') &&
    text.length < TEXT_LIMITS.NOMBRE_MIN
  ) {
    errors.push(`${field} debe tener al menos ${TEXT_LIMITS.NOMBRE_MIN} caracteres`);
    return;
  }

  value[field] = text;
}

function validateTextFields(input, partial, errors, value) {
  validateText(input, 'nombre', TEXT_LIMITS.NOMBRE_MAX, partial, errors, value);
  validateText(input, 'apellido', TEXT_LIMITS.APELLIDO_MAX, partial, errors, value);
  validateText(input, 'torneoId', TEXT_LIMITS.TORNEO_ID_MAX, partial, errors, value);
}

function validateEdad(input, partial, errors, value) {
  if (!has(input, 'edad')) {
    if (!partial) {
      errors.push('edad es obligatorio');
    }
    return;
  }

  if (
    !Number.isInteger(input.edad) ||
    input.edad < AGE_RANGE.MIN ||
    input.edad > AGE_RANGE.MAX
  ) {
    errors.push(`edad debe ser un entero entre ${AGE_RANGE.MIN} y ${AGE_RANGE.MAX}`);
    return;
  }
  value.edad = input.edad;
}

function validatePeso(input, partial, errors, value) {
  if (!has(input, 'pesoKg')) {
    if (!partial) {
      errors.push('pesoKg es obligatorio');
    }
    return;
  }

  const peso = input.pesoKg;
  if (
    typeof peso !== 'number' ||
    !Number.isFinite(peso) ||
    peso <= WEIGHT_RANGE.MIN_EXCLUSIVE ||
    peso > WEIGHT_RANGE.MAX
  ) {
    errors.push(
      `pesoKg debe ser un número mayor que ${WEIGHT_RANGE.MIN_EXCLUSIVE} y menor o igual a ${WEIGHT_RANGE.MAX}`,
    );
    return;
  }
  value.pesoKg = peso;
}

function validateEnum(input, field, allowed, partial, errors, value) {
  if (!has(input, field)) {
    if (!partial) {
      errors.push(`${field} es obligatorio`);
    }
    return;
  }

  if (!allowed.includes(input[field])) {
    errors.push(`${field} debe ser uno de: ${allowed.join(', ')}`);
    return;
  }
  value[field] = input[field];
}

function validateEstado(input, errors, value) {
  if (!has(input, 'estado')) {
    return;
  }
  if (!ESTADOS.includes(input.estado)) {
    errors.push(`estado debe ser uno de: ${ESTADOS.join(', ')}`);
    return;
  }
  value.estado = input.estado;
}

function validateMedalla(input, errors, value) {
  if (!has(input, 'medalla')) {
    return;
  }
  if (input.medalla !== null && !MEDALLAS.includes(input.medalla)) {
    errors.push(`medalla debe ser null o uno de: ${MEDALLAS.join(', ')}`);
    return;
  }
  value.medalla = input.medalla;
}

function validateCompetidor(input, options = {}) {
  const partial = options.partial === true;

  if (!isPlainObject(input)) {
    return { value: null, errors: ['El cuerpo debe ser un objeto JSON'] };
  }

  const errors = [];
  const value = {};

  validateAllowedFields(input, errors);
  validateTextFields(input, partial, errors, value);
  validateEdad(input, partial, errors, value);
  validatePeso(input, partial, errors, value);
  validateEnum(input, 'cinturon', CINTURONES, partial, errors, value);
  validateEnum(input, 'modalidad', MODALIDADES, partial, errors, value);
  validateEnum(input, 'sexo', SEXOS, partial, errors, value);
  validateEstado(input, errors, value);
  validateMedalla(input, errors, value);

  if (partial && errors.length === 0 && Object.keys(value).length === 0) {
    errors.push('Debe enviar al menos un campo para actualizar');
  }

  return { value, errors };
}

module.exports = { validateCompetidor, CREATE_FIELDS, READ_ONLY_FIELDS };
