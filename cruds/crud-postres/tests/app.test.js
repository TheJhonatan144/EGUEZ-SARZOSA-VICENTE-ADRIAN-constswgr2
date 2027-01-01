const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');

const silentLogger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

function invokeHandler(handler, method, url, bodyObj = null) {
  return new Promise((resolve, reject) => {
    const rawBody =
      typeof bodyObj === 'string'
        ? bodyObj
        : bodyObj !== null
          ? JSON.stringify(bodyObj)
          : '';
    const req = Readable.from(rawBody ? [rawBody] : []);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost:3001' };

    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    const chunks = [];
    res.writeHead = (code, headers = {}) => {
      res.statusCode = code;
      res.headers = headers;
    };
    res.write = (chunk) => {
      chunks.push(Buffer.from(chunk));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.from(chunk));
      const text = Buffer.concat(chunks).toString('utf8');
      resolve({ status: res.statusCode, headers: res.headers, text });
    };
    res.on('error', reject);

    Promise.resolve(handler(req, res)).catch(reject);
  });
}

describe('Integracion HTTP - App Zaypon', () => {
  let tempDir;
  let handler;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zaypon-app-'));
    const publicDir = path.join(tempDir, 'public');
    fs.mkdirSync(publicDir, { recursive: true });
    fs.writeFileSync(path.join(publicDir, 'index.html'), '<h1>Zaypon</h1>', 'utf8');

    const mockClient = {
      async emitEvent(ev) {
        return {
          delivered: true,
          status: 201,
          eventDto: { ...ev, source: 'crud-postres', entity: 'postre' },
        };
      },
      async checkHealth() {
        return { online: true, status: 200 };
      },
    };

    handler = createApp({
      dataFilePath: path.join(tempDir, 'desserts.json'),
      publicDirPath: publicDir,
      eventClient: mockClient,
      logger: silentLogger,
    });
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('atiende CRUD completo, health, estaticos y errores HTTP', async () => {
    const htmlRes = await invokeHandler(handler, 'GET', '/');
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.text, /Zaypon/);

    const healthRes = await invokeHandler(handler, 'GET', '/api/hub/health');
    assert.equal(healthRes.status, 200);
    assert.deepEqual(JSON.parse(healthRes.text), { online: true, status: 200 });

    const createRes = await invokeHandler(handler, 'POST', '/api/desserts', {
      nombre: 'Tiramisu',
      categoria: 'Postres Fríos',
      precio: 4.75,
      porciones: 8,
      descripcion: 'Con cafe espresso',
    });
    assert.equal(createRes.status, 201);
    assert.equal(JSON.parse(createRes.text).dessert.id, 1);

    const listRes = await invokeHandler(handler, 'GET', '/api/desserts?emitQuery=true&search=Tira');
    assert.equal(listRes.status, 200);
    assert.equal(JSON.parse(listRes.text).items.length, 1);

    const updateRes = await invokeHandler(handler, 'PUT', '/api/desserts/1', {
      nombre: 'Tiramisu Clasico',
      categoria: 'Postres Fríos',
      precio: 5.25,
      porciones: 10,
      descripcion: 'Con mascarpone',
    });
    assert.equal(updateRes.status, 200);

    const deleteRes = await invokeHandler(handler, 'DELETE', '/api/desserts/1');
    assert.equal(deleteRes.status, 200);

    const badJsonRes = await invokeHandler(handler, 'POST', '/api/desserts', '{invalid-json');
    assert.equal(badJsonRes.status, 400);

    const notFoundApi = await invokeHandler(handler, 'GET', '/api/unknown');
    assert.equal(notFoundApi.status, 404);

    const notFoundStatic = await invokeHandler(handler, 'GET', '/no-existe.js');
    assert.equal(notFoundStatic.status, 404);

    const optionsRes = await invokeHandler(handler, 'OPTIONS', '/api/desserts');
    assert.equal(optionsRes.status, 200);
  });
});
