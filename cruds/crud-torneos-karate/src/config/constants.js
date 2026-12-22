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

const WEIGHT_LIMITS = {
  LIGERO_MAX_KG: 55,
  MEDIO_MAX_KG: 70,
};

const AGE_RANGE = { MIN: 5, MAX: 100 };
const WEIGHT_RANGE = { MIN_EXCLUSIVE: 0, MAX: 200 };

const TEXT_LIMITS = {
  NOMBRE_MAX: 80,
  APELLIDO_MAX: 80,
  TORNEO_ID_MAX: 100,
  NOMBRE_MIN: 2,
};

const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};

const BODY_LIMIT = '100kb';

const EVENT_MANAGER = {
  SOURCE: 'gestor-torneos-karate',
  ENTITY: 'Competidor',
  TIMEOUT_MS: 3000,
  DETAIL_MAX_LENGTH: 300,
};

const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'silent'];

const CORS = {
  METHODS: 'GET, POST, PATCH, DELETE, OPTIONS',
  HEADERS: 'Content-Type',
};

module.exports = {
  CINTURONES,
  MODALIDADES,
  SEXOS,
  ESTADOS,
  MEDALLAS,
  CATEGORIAS_PESO,
  WEIGHT_LIMITS,
  AGE_RANGE,
  WEIGHT_RANGE,
  TEXT_LIMITS,
  PAGINATION,
  BODY_LIMIT,
  EVENT_MANAGER,
  LOG_LEVELS,
  CORS,
};
