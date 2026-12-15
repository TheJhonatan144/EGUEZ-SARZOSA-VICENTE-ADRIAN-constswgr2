const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  createEventManagerClient,
} = require('../../../src/clients/event-manager.client');

const URL = 'http://hub:3000/events';
const event = { action: 'CREATE', title: 'Competidor inscrito' };

function createFakeLogger() {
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

function setup(fetchImpl, timeoutMs) {
  const logger = createFakeLogger();
  const client = createEventManagerClient({ url: URL, logger, fetchImpl, timeoutMs });
  return { client, logger };
}

test('send hace POST y devuelve true en éxito', async () => {
  const calls = [];
  const { client, logger } = setup(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 201 };
  });

  assert.equal(await client.send(event), true);
  assert.equal(calls[0].url, URL);
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body), event);
  assert.equal(logger.entries[0].level, 'info');
});

test('send registra WARN si el hub responde error y trunca el detalle', async () => {
  const { client, logger } = setup(async () => ({
    ok: false,
    status: 500,
    text: async () => 'x'.repeat(400),
  }));

  assert.equal(await client.send(event), false);
  assert.equal(logger.entries[0].level, 'warn');
  assert.equal(logger.entries[0].meta.status, 500);
  assert.equal(logger.entries[0].meta.detail.length, 300);
});

test('send tolera que la respuesta de error no tenga cuerpo', async () => {
  const { client, logger } = setup(async () => ({
    ok: false,
    status: 502,
    text: async () => {
      throw new Error('sin cuerpo');
    },
  }));

  assert.equal(await client.send(event), false);
  assert.equal(logger.entries[0].meta.detail, '');
});

test('send registra WARN ante error de red', async () => {
  const { client, logger } = setup(async () => {
    throw new Error('ECONNREFUSED');
  });

  assert.equal(await client.send(event), false);
  assert.match(logger.entries[0].meta.reason, /ECONNREFUSED/);
});

test('send distingue el timeout por AbortError', async () => {
  const { client, logger } = setup(async () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    throw error;
  });

  assert.equal(await client.send(event), false);
  assert.match(logger.entries[0].meta.reason, /timeout/);
});

test('send aborta de verdad al superar el timeout', async () => {
  const { client, logger } = setup(
    (url, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        });
      }),
    5,
  );

  assert.equal(await client.send(event), false);
  assert.match(logger.entries[0].meta.reason, /timeout de 5ms/);
});

test('emit devuelve la promesa del envío', async () => {
  const { client } = setup(async () => ({ ok: true, status: 201 }));

  assert.equal(await client.emit(event), true);
});
