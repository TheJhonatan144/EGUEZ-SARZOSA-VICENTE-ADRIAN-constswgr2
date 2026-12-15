const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventManagerClient } = require('../src/clients/event-manager.client');

const silentLogger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

describe('EventManagerClient', () => {
  it('construye el DTO exacto y entrega eventos exitosamente', async () => {
    let capturedUrl;
    let capturedOptions;
    const mockFetch = async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return { ok: true, status: 201 };
    };

    const client = new EventManagerClient({
      baseUrl: 'http://localhost:3000',
      fetchImpl: mockFetch,
      logger: silentLogger,
    });

    const result = await client.emitEvent({
      action: 'create',
      title: 'Postre creado',
      description: 'Detalle',
      payload: { id: 1 },
    });

    assert.equal(capturedUrl, 'http://localhost:3000/events');
    assert.equal(capturedOptions.method, 'POST');
    assert.equal(result.delivered, true);
    assert.equal(result.status, 201);
    assert.equal(result.eventDto.source, 'crud-postres');
    assert.equal(result.eventDto.entity, 'postre');
    assert.equal(result.eventDto.action, 'CREATE');
  });

  it('maneja respuestas HTTP de error sin lanzar excepcion', async () => {
    const client = new EventManagerClient({
      fetchImpl: async () => ({ ok: false, status: 500 }),
      logger: silentLogger,
    });

    const result = await client.emitEvent({
      action: 'DELETE',
      title: 'T',
      description: 'D',
      payload: {},
    });

    assert.equal(result.delivered, false);
    assert.equal(result.status, 500);
    assert.equal(result.error, 'HTTP 500');
  });

  it('maneja fallos de red en emitEvent y checkHealth', async () => {
    const client = new EventManagerClient({
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
      logger: silentLogger,
    });

    const emitResult = await client.emitEvent({
      action: 'QUERY',
      title: 'T',
      description: 'D',
      payload: {},
    });
    assert.equal(emitResult.delivered, false);
    assert.equal(emitResult.error, 'ECONNREFUSED');

    const healthResult = await client.checkHealth();
    assert.equal(healthResult.online, false);
    assert.equal(healthResult.error, 'ECONNREFUSED');
  });

  it('reporta online cuando /health responde ok', async () => {
    const client = new EventManagerClient({
      fetchImpl: async () => ({ ok: true, status: 200 }),
      logger: silentLogger,
    });

    const health = await client.checkHealth();
    assert.deepEqual(health, { online: true, status: 200 });
  });
});
