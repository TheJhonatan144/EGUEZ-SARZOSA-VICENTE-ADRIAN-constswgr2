import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHubService } from '../src/services/hub.service.js';
import { AppError, NotFoundError } from '../src/utils/errors.js';
import { crearLoggerDePrueba, respuesta } from './helpers.js';

test('lee stats del hub y devuelve status y cuerpo', async () => {
  let urlPedida;
  const hub = createHubService({
    hubUrl: 'http://hub',
    logger: crearLoggerDePrueba().logger,
    fetchFn: async (url) => {
      urlPedida = url;
      return respuesta(200, { total: 3 });
    },
  });
  assert.deepEqual(await hub.obtenerRecurso('stats'), { status: 200, cuerpo: { total: 3 } });
  assert.equal(urlPedida, 'http://hub/stats');
});

test('rechaza recursos desconocidos, incluso los heredados del prototipo', async () => {
  const hub = createHubService({ hubUrl: 'http://hub', logger: crearLoggerDePrueba().logger, fetchFn: async () => assert.fail() });
  await assert.rejects(hub.obtenerRecurso('otro'), NotFoundError);
  await assert.rejects(hub.obtenerRecurso('toString'), NotFoundError);
});

test('si el hub no responde lanza 503 y registra WARN', async () => {
  const { logger, lineas } = crearLoggerDePrueba();
  const hub = createHubService({
    hubUrl: 'http://hub',
    logger,
    fetchFn: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  await assert.rejects(hub.obtenerRecurso('eventos'), (error) => error instanceof AppError && error.status === 503);
  assert.equal(lineas[0].level, 'WARN');
});
