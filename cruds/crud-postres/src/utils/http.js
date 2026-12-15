const fs = require('node:fs');
const path = require('node:path');
const { HTTP_STATUS } = require('../config/constants');

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
});

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const error = new Error('El cuerpo JSON de la solicitud es invalido');
        error.statusCode = HTTP_STATUS.BAD_REQUEST;
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, publicDir, requestPath) {
  const safePath = requestPath === '/' ? 'index.html' : requestPath.replace(/^\/+/, '');
  const resolved = path.resolve(publicDir, safePath);

  if (!resolved.startsWith(path.resolve(publicDir))) {
    sendJson(res, HTTP_STATUS.NOT_FOUND, { error: 'Ruta no encontrada' });
    return true;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return false;
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(HTTP_STATUS.OK, { 'Content-Type': contentType });
  fs.createReadStream(resolved).pipe(res);
  return true;
}

module.exports = {
  MIME_TYPES,
  sendJson,
  readJsonBody,
  serveStaticFile,
};
