const path = require('node:path');

const PORT = Number(process.env.PORT || 5000);
const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const MAX_BODY_BYTES = 1e6;

const DEFAULT_POSTER =
  'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg';

const ROOM_PRICES = Object.freeze({
  'Sala 1 - IMAX': 8.5,
  'Sala 2 - VIP': 11.0,
  'Sala 3 - 3D': 7.0,
  'Sala 4 - General': 5.5,
});

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
});

const CORS_HEADERS = Object.freeze({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

module.exports = {
  PORT,
  PUBLIC_DIR,
  DATA_DIR,
  MAX_BODY_BYTES,
  DEFAULT_POSTER,
  ROOM_PRICES,
  MIME_TYPES,
  CORS_HEADERS,
};
