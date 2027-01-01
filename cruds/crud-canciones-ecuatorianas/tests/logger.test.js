import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../src/utils/logger.js';

const relojFijo = () => new Date('2026-12-14T10:00:00.000Z');

function loggerEnMemoria(nivel) {
  const salidas = [];
  const logger = createLogger({ contexto: 'demo', nivel, reloj: relojFijo, salida: (n, l) => salidas.push([n, JSON.parse(l)]) });
  return { logger, salidas };
}

test('escribe una linea JSON con nivel, fecha, contexto y datos', () => {
  const { logger, salidas } = loggerEnMemoria('DEBUG');
  logger.info('hola', { id: 1 });
  assert.deepEqual(salidas, [
    ['INFO', { timestamp: '2026-12-14T10:00:00.000Z', level: 'INFO', context: 'demo', message: 'hola', id: 1 }],
  ]);
});

test('respeta el nivel minimo configurado', () => {
  const { logger, salidas } = loggerEnMemoria('WARN');
  logger.debug('a');
  logger.info('b');
  logger.warn('c');
  logger.error('d');
  assert.deepEqual(salidas.map(([nivel]) => nivel), ['WARN', 'ERROR']);
});

test('usa INFO cuando el nivel no es valido', () => {
  const { logger, salidas } = loggerEnMemoria('ruido');
  logger.debug('oculto');
  logger.info('visible');
  assert.equal(salidas.length, 1);
});

test('child agrega el subcontexto', () => {
  const { logger, salidas } = loggerEnMemoria('DEBUG');
  logger.child('repo').debug('x');
  assert.equal(salidas[0][1].context, 'demo:repo');
});

test('la salida por defecto usa console segun el nivel', (t) => {
  const log = t.mock.method(console, 'log', () => {});
  const warn = t.mock.method(console, 'warn', () => {});
  const error = t.mock.method(console, 'error', () => {});
  const logger = createLogger({ nivel: 'DEBUG' });
  logger.info('i');
  logger.warn('w');
  logger.error('e');
  assert.equal(log.mock.callCount(), 1);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(error.mock.callCount(), 1);
});
