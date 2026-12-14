const test = require('node:test');
const assert = require('node:assert/strict');
const { createEventManagerClient } = require('../src/clients/event-manager.client');

const silentLogger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};

test('emitEvent handles success, HTTP error, and offline network error', async () => {
  const okClient = createEventManagerClient({
    baseUrl: 'http://hub.local',
    logger: silentLogger,
    fetchFn: async () => ({ ok: true, json: async () => ({ ok: true }) }),
  });
  const okRes = await okClient.emitEvent({ action: 'CREATE', title: 'T', description: 'D', payload: {} });
  assert.equal(okRes.synced, true);

  const errClient = createEventManagerClient({
    baseUrl: 'http://hub.local',
    logger: silentLogger,
    fetchFn: async () => ({ ok: false, status: 500 }),
  });
  const errRes = await errClient.emitEvent({ action: 'CREATE', title: 'T', description: 'D', payload: {} });
  assert.equal(errRes.synced, false);
  assert.equal(errRes.status, 500);

  const offlineClient = createEventManagerClient({
    baseUrl: 'http://hub.local',
    logger: silentLogger,
    fetchFn: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  const offRes = await offlineClient.emitEvent({ action: 'CREATE', title: 'T', description: 'D', payload: {} });
  assert.equal(offRes.synced, false);
  assert.equal(offRes.offline, true);
});

test('fetchLogsAndStats handles online, HTTP error, and offline states', async () => {
  const okClient = createEventManagerClient({
    baseUrl: 'http://hub.local',
    logger: silentLogger,
    fetchFn: async (url) => {
      if (url.endsWith('/health')) return { ok: true, json: async () => ({ status: 'ok' }) };
      if (url.includes('/events')) return { ok: true, json: async () => [{ id: 1 }] };
      return { ok: true, json: async () => ({ total: 1 }) };
    },
  });
  const online = await okClient.fetchLogsAndStats('crud-polimovie');
  assert.equal(online.online, true);
  assert.equal(online.events.length, 1);

  const badHttp = createEventManagerClient({
    baseUrl: 'http://hub.local',
    logger: silentLogger,
    fetchFn: async () => ({ ok: false, status: 502 }),
  });
  const badRes = await badHttp.fetchLogsAndStats();
  assert.equal(badRes.online, false);

  const offline = createEventManagerClient({
    baseUrl: 'http://hub.local',
    logger: silentLogger,
    fetchFn: async () => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      throw e;
    },
  });
  const offRes = await offline.fetchLogsAndStats();
  assert.equal(offRes.online, false);
  assert.equal(offRes.detail, 'Timeout');
});
