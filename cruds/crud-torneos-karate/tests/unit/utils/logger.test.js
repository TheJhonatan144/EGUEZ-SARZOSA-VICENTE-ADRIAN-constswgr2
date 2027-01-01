const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLogger } = require('../../../src/utils/logger');

function createSink() {
  const entries = { log: [], warn: [], error: [] };
  return {
    entries,
    log: (line) => entries.log.push(line),
    warn: (line) => entries.warn.push(line),
    error: (line) => entries.error.push(line),
  };
}

test('el logger escribe JSON con timestamp, nivel, contexto y metadata', () => {
  const sink = createSink();
  const logger = createLogger({ level: 'info', context: 'test', sink });

  logger.info('hola', { id: 1 });

  assert.equal(sink.entries.log.length, 1);
  const entry = JSON.parse(sink.entries.log[0]);
  assert.equal(entry.level, 'INFO');
  assert.equal(entry.context, 'test');
  assert.equal(entry.message, 'hola');
  assert.equal(entry.id, 1);
  assert.ok(!Number.isNaN(Date.parse(entry.timestamp)));
});

test('el logger filtra por nivel', () => {
  const sink = createSink();
  const logger = createLogger({ level: 'info', sink });

  logger.debug('oculto');
  logger.info('visible');
  logger.warn('advertencia');
  logger.error('error');

  assert.equal(sink.entries.log.length, 1);
  assert.equal(sink.entries.warn.length, 1);
  assert.equal(sink.entries.error.length, 1);
});

test('el nivel debug muestra también los mensajes debug', () => {
  const sink = createSink();
  const logger = createLogger({ level: 'debug', sink });

  logger.debug('detalle');

  assert.equal(sink.entries.log.length, 1);
});

test('el nivel silent no escribe nada', () => {
  const sink = createSink();
  const logger = createLogger({ level: 'silent', sink });

  logger.debug('a');
  logger.info('b');
  logger.warn('c');
  logger.error('d');

  assert.deepEqual(sink.entries, { log: [], warn: [], error: [] });
});

test('un nivel inválido cae a info', () => {
  const sink = createSink();
  const logger = createLogger({ level: 'inventado', sink });

  logger.debug('oculto');
  logger.info('visible');

  assert.equal(sink.entries.log.length, 1);
});

test('child agrega contexto sin perder configuración', () => {
  const sink = createSink();
  const logger = createLogger({ level: 'info', context: 'app', sink });

  logger.child('db').info('consulta');

  const entry = JSON.parse(sink.entries.log[0]);
  assert.equal(entry.context, 'app:db');
});
