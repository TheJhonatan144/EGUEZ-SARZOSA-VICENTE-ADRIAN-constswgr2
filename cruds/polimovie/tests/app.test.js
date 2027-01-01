const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { createMoviesRepository } = require('../src/repositories/movies.repository');

const silentLogger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};

function startTestServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'polimovie-app-'));
  const repo = createMoviesRepository(path.join(dir, 'movies.json'));
  const eventManagerClient = {
    EVENT_MANAGER_URL: 'http://hub.local',
    emitEvent: async () => ({ synced: true }),
    fetchLogsAndStats: async () => ({ online: true, events: [], stats: { total: 0 } }),
  };
  const { requestHandler } = createApp({
    logger: silentLogger,
    moviesRepository: repo,
    eventManagerClient,
  });
  const server = http.createServer(requestHandler);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              fs.rmSync(dir, { recursive: true, force: true });
              done();
            });
          }),
      });
    });
  });
}

test('HTTP API endpoints work end-to-end', async () => {
  const srv = await startTestServer();
  try {
    const optRes = await fetch(`${srv.baseUrl}/api/movies`, { method: 'OPTIONS' });
    assert.equal(optRes.status, 204);

    const logsRes = await fetch(`${srv.baseUrl}/api/event-manager/logs?source=crud-polimovie`);
    assert.equal(logsRes.status, 200);

    const badCreate = await fetch(`${srv.baseUrl}/api/movies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(badCreate.status, 400);

    const createRes = await fetch(`${srv.baseUrl}/api/movies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Arrival', room: 'Sala 1 - IMAX' }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.movie.id, 1);

    const listRes = await fetch(`${srv.baseUrl}/api/movies`);
    assert.equal(listRes.status, 200);
    assert.equal((await listRes.json()).movies.length, 1);

    const getRes = await fetch(`${srv.baseUrl}/api/movies/1`);
    assert.equal(getRes.status, 200);

    const notFoundRes = await fetch(`${srv.baseUrl}/api/movies/999`);
    assert.equal(notFoundRes.status, 404);

    const patchRes = await fetch(`${srv.baseUrl}/api/movies/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Arrival 4K' }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal((await patchRes.json()).movie.title, 'Arrival 4K');

    const delRes = await fetch(`${srv.baseUrl}/api/movies/1`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    const staticRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(staticRes.status, 200);

    const static404 = await fetch(`${srv.baseUrl}/no-existe.html`);
    assert.equal(static404.status, 404);
  } finally {
    await srv.close();
  }
});
