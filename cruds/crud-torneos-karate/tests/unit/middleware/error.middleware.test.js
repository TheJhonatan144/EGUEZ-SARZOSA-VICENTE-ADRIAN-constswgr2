const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createErrorMiddleware } = require('../../../src/middleware/error.middleware');
const { AppError } = require('../../../src/domain/errors');

function createRes() {
  return {
    headersSent: false,
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createLogger() {
  const entries = [];
  const push = (level) => (message, meta) => entries.push({ level, message, meta });
  return {
    entries,
    debug: push('debug'),
    info: push('info'),
    warn: push('warn'),
    error: push('error'),
  };
}

function setup() {
  const logger = createLogger();
  return { logger, ...createErrorMiddleware({ logger }) };
}

const req = { id: 'req-1', method: 'GET', originalUrl: '/api/x' };

test('notFound responde 404', () => {
  const { notFound } = setup();
  const res = createRes();

  notFound(req, res);

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error.code, 'RUTA_NO_ENCONTRADA');
  assert.match(res.body.error.message, /GET \/api\/x/);
});

test('errorHandler mapea un AppError 4xx a WARN con details', () => {
  const { errorHandler, logger } = setup();
  const res = createRes();
  const error = new AppError(400, 'VALIDACION', 'Datos inválidos', ['nombre inválido']);

  errorHandler(error, req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    error: { code: 'VALIDACION', message: 'Datos inválidos', details: ['nombre inválido'] },
  });
  assert.equal(logger.entries[0].level, 'warn');
});

test('errorHandler mapea un AppError 5xx a ERROR sin details', () => {
  const { errorHandler, logger } = setup();
  const res = createRes();

  errorHandler(new AppError(503, 'NO_DISPONIBLE', 'Sin servicio'), req, res, () => {});

  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.body, {
    error: { code: 'NO_DISPONIBLE', message: 'Sin servicio' },
  });
  assert.equal(logger.entries[0].level, 'error');
});

test('errorHandler convierte errores desconocidos en 500', () => {
  const { errorHandler, logger } = setup();
  const res = createRes();

  errorHandler(new Error('boom'), req, res, () => {});

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error.code, 'ERROR_INTERNO');
  assert.equal(logger.entries[0].level, 'error');
  assert.equal(logger.entries[0].meta.message, 'boom');
});

test('errorHandler delega si los headers ya se enviaron', () => {
  const { errorHandler } = setup();
  const res = createRes();
  res.headersSent = true;
  const error = new Error('tarde');
  let received;

  errorHandler(error, req, res, (err) => {
    received = err;
  });

  assert.equal(received, error);
});

test('errorHandler mapea JSON inválido a 400', () => {
  const { errorHandler, logger } = setup();
  const res = createRes();

  errorHandler({ type: 'entity.parse.failed' }, req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'JSON_INVALIDO');
  assert.equal(logger.entries.length, 0);
});

test('errorHandler mapea payload demasiado grande a 413', () => {
  const { errorHandler } = setup();
  const res = createRes();

  errorHandler({ type: 'entity.too.large' }, req, res, () => {});

  assert.equal(res.statusCode, 413);
  assert.equal(res.body.error.code, 'PAYLOAD_DEMASIADO_GRANDE');
});
