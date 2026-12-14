const fs = require('node:fs');
const path = require('node:path');
const {
  CORS_HEADERS,
  MAX_BODY_BYTES,
  MIME_TYPES,
  PUBLIC_DIR,
} = require('../config/constants');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...CORS_HEADERS,
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        reject(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res, publicDir = PUBLIC_DIR) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const fullPath = path.join(publicDir, path.normalize(safePath));

  if (
    !fullPath.startsWith(publicDir) ||
    !fs.existsSync(fullPath) ||
    fs.statSync(fullPath).isDirectory()
  ) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }

  const ext = path.extname(fullPath);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
  });
  fs.createReadStream(fullPath).pipe(res);
}

module.exports = {
  sendJson,
  readBody,
  serveStatic,
};
