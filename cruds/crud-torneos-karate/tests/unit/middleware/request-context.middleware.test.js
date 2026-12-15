const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const {
  createRequestLogger,
} = require('../../../src/middleware/request-context.middleware');
const { createLogger } = require('../../../src/utils/logger');

function createSink() {
  const entries = { log: [], warn: [], error: [] };
  return {
    entries,
    log: (line) => entries.log.push(JSON.parse(line)),
    warn: (line) => entries.warn.push(JSON.parse(line)),
    error: (line) => entries.error.push(JSON.parse(line)),
  };
}

function setup() {
  const sink = createSink();
  const logger = createLogger({ level: 'debug', context: 'http', sink });
  return { sink, middleware: createRequestLogger({ logger }) };
}

function run(middleware, statusCode) {
  const res = new EventEmitter();
  res.statusCode = statusCode;
  const req = { method: 'GET', originalUrl: '/api/competidores' };
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });
  res.emit('finish');

  return { req, nextCalled };
}

test('asigna requestId y registra inicio y fin', () => {
  const { sink, middleware } = setup();

  const { req, nextCalled } = run(middleware, 200);

  assert.equal(nextCalled, true);
  assert.equal(typeof req.id, 'string');
  assert.equal(sink.entries.log[0].message, 'petición recibida');
  assert.equal(sink.entries.log.at(-1).message, 'petición completada');
  assert.equal(sink.entries.log.at(-1).status, 200);
  assert.equal(typeof sink.entries.log.at(-1).durationMs, 'number');
});

test('usa WARN para respuestas 4xx', () => {
  const { sink, middleware } = setup();

  run(middleware, 404);

  assert.equal(sink.entries.warn.length, 1);
  assert.equal(sink.entries.warn[0].status, 404);
});

test('usa ERROR para respuestas 5xx', () => {
  const { sink, middleware } = setup();

  run(middleware, 500);

  assert.equal(sink.entries.error.length, 1);
  assert.equal(sink.entries.error[0].status, 500);
});
