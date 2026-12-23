const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadConfig, resolveDbPath } = require('../../src/config');

const projectRoot = path.join('repo', 'crud');

test('loadConfig usa valores por defecto', () => {
  const config = loadConfig({}, { projectRoot });

  assert.equal(config.port, 3001);
  assert.equal(config.eventManagerUrl, 'http://localhost:3000/events');
  assert.equal(config.dbPath, path.resolve(projectRoot, 'data', 'gestor-torneos.sqlite'));
  assert.equal(config.logLevel, 'info');
  assert.equal(config.projectRoot, projectRoot);
});

test('loadConfig respeta las variables de entorno', () => {
  const config = loadConfig(
    {
      PORT: '4000',
      EVENT_MANAGER_URL: 'http://hub:3000/events',
      DB_PATH: 'tmp/test.sqlite',
      LOG_LEVEL: 'DEBUG',
    },
    { projectRoot },
  );

  assert.equal(config.port, 4000);
  assert.equal(config.eventManagerUrl, 'http://hub:3000/events');
  assert.equal(config.dbPath, path.resolve(projectRoot, 'tmp', 'test.sqlite'));
  assert.equal(config.logLevel, 'debug');
});

test('loadConfig mantiene rutas absolutas y :memory:', () => {
  const absolute = path.resolve(projectRoot, 'data', 'x.sqlite');

  assert.equal(resolveDbPath(absolute, projectRoot), absolute);
  assert.equal(resolveDbPath(':memory:', projectRoot), ':memory:');
});

test('loadConfig valida el puerto', () => {
  for (const PORT of ['0', '70000', 'abc', '1.5']) {
    assert.throws(() => loadConfig({ PORT }, { projectRoot }), /PORT inválido/);
  }
});

test('loadConfig usa el puerto por defecto si viene vacío', () => {
  assert.equal(loadConfig({ PORT: '' }, { projectRoot }).port, 3001);
});

test('loadConfig valida el nivel de log', () => {
  assert.throws(
    () => loadConfig({ LOG_LEVEL: 'verbose' }, { projectRoot }),
    /LOG_LEVEL inválido/,
  );
});
