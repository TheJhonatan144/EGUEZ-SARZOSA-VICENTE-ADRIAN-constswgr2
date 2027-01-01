const path = require('node:path');

const SERVER_PORT = Number(process.env.PORT) || 3001;
const HUB_BASE_URL = process.env.HUB_BASE_URL || 'http://localhost:3000';
const HUB_TIMEOUT_MS = Number(process.env.HUB_TIMEOUT_MS) || 3000;

const EVENT_SOURCE = 'crud-postres';
const EVENT_ENTITY = 'postre';

const EVENT_ACTIONS = Object.freeze({
  CREATE: 'CREATE',
  QUERY: 'QUERY',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
});

const VALID_CATEGORIES = Object.freeze([
  'Cheesecakes',
  'Tortas',
  'Pies y Tartaletas',
  'Postres Fríos',
]);

const FALLBACK_IMAGE_URL =
  'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80';

const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  INTERNAL_ERROR: 500,
});

const DATA_FILE_PATH = path.join(__dirname, '..', '..', 'data', 'desserts.json');
const PUBLIC_DIR_PATH = path.join(__dirname, '..', '..', 'public');

module.exports = {
  SERVER_PORT,
  HUB_BASE_URL,
  HUB_TIMEOUT_MS,
  EVENT_SOURCE,
  EVENT_ENTITY,
  EVENT_ACTIONS,
  VALID_CATEGORIES,
  FALLBACK_IMAGE_URL,
  HTTP_STATUS,
  DATA_FILE_PATH,
  PUBLIC_DIR_PATH,
};
