// Valores de configuracion y reglas de negocio en un solo lugar (sin numeros magicos).

export const DEFAULT_PORT = 4000;
export const DEFAULT_HUB_URL = 'http://localhost:3000';

export const EVENT_SOURCE = 'crud-canciones-ecuatorianas';
export const ENTITY = 'cancion';

export const GENEROS = Object.freeze([
  'Pasillo',
  'Sanjuanito',
  'Albazo',
  'Yaraví',
  'Danzante',
  'Bomba',
  'Tonada',
  'Bolero',
  'Tecnocumbia',
]);

export const LIMITES = Object.freeze({
  TITULO_MAX: 100,
  ARTISTA_MAX: 80,
  GENERO_MAX: 30,
  BUSQUEDA_MAX: 50,
  ANIO_MIN: 1800,
});

export const JSON_BODY_LIMIT = '50kb';

export const PUBLICADOR = Object.freeze({
  ESPERA_BASE_MS: 1000,
  ESPERA_MAX_MS: 10000,
  TIMEOUT_MS: 3000,
  HISTORIAL_MAX: 20,
});

export const HUB_PROXY_TIMEOUT_MS = 3000;

export const HUB_RECURSOS = Object.freeze({
  stats: '/stats',
  eventos: `/events/source/${EVENT_SOURCE}`,
});

export const HTTP = Object.freeze({
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
});
