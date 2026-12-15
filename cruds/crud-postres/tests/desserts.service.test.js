const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DessertsRepository } = require('../src/repositories/desserts.repository');
const {
  DessertsService,
  validateDessertInput,
  calculateMetrics,
} = require('../src/services/desserts.service');

const silentLogger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

describe('DessertsService y validaciones', () => {
  let tempDir;
  let service;
  let emittedEvents;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zaypon-svc-'));
    const repo = new DessertsRepository(path.join(tempDir, 'desserts.json'));
    emittedEvents = [];
    const mockClient = {
      async emitEvent(ev) {
        emittedEvents.push(ev);
        return { delivered: true, status: 201, eventDto: { ...ev, source: 'crud-postres', entity: 'postre' } };
      },
      async checkHealth() {
        return { online: true, status: 200 };
      },
    };
    service = new DessertsService({ repository: repo, eventClient: mockClient, logger: silentLogger });
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('valida entradas de postre y rechaza datos invalidos con 400', () => {
    assert.throws(() => validateDessertInput({}), { statusCode: 400 });
    assert.throws(
      () => validateDessertInput({ nombre: 'Pie', categoria: 'Invalida' }),
      { statusCode: 400 }
    );
    assert.throws(
      () => validateDessertInput({ nombre: 'Pie', categoria: 'Tortas', precio: -2 }),
      { statusCode: 400 }
    );
    assert.throws(
      () => validateDessertInput({ nombre: 'Pie', categoria: 'Tortas', precio: 5, porciones: 0 }),
      { statusCode: 400 }
    );
    assert.throws(
      () =>
        validateDessertInput({
          nombre: 'Pie',
          categoria: 'Tortas',
          precio: 5,
          porciones: 2,
          descripcion: '',
        }),
      { statusCode: 400 }
    );

    const valid = validateDessertInput({
      nombre: 'Torta de Nuez',
      categoria: 'Tortas',
      precio: '4.5',
      porciones: '6',
      descripcion: 'Receta casera',
    });
    assert.equal(valid.precio, 4.5);
    assert.equal(valid.porciones, 6);
    assert.ok(valid.imagen.startsWith('https://'));
  });

  it('calcula metricas vacias y con elementos', () => {
    assert.deepEqual(calculateMetrics([]), { total: 0, totalPortions: 0, averagePrice: 0 });
    assert.deepEqual(
      calculateMetrics([
        { precio: 4, porciones: 5 },
        { precio: 6, porciones: 5 },
      ]),
      { total: 2, totalPortions: 10, averagePrice: 5 }
    );
    assert.deepEqual(calculateMetrics([{}]), { total: 1, totalPortions: 0, averagePrice: 0 });
  });

  it('lista sin parametros opcionales y sin emitir QUERY', async () => {
    const res = await service.listDesserts();
    assert.deepEqual(res.items, []);
    assert.equal(res.hubResult, null);
  });

  it('ejecuta flujo completo CREATE, QUERY, UPDATE, DELETE y salud del Hub', async () => {
    const created = await service.createDessert({
      nombre: 'Cheesecake',
      categoria: 'Cheesecakes',
      precio: 4.5,
      porciones: 8,
      descripcion: 'Suave y cremoso',
    });
    assert.equal(created.dessert.id, 1);
    assert.equal(emittedEvents[0].action, 'CREATE');

    const queried = await service.listDesserts({ search: 'cheese', category: 'Cheesecakes', emitQuery: true });
    assert.equal(queried.items.length, 1);
    assert.equal(emittedEvents[1].action, 'QUERY');

    const updated = await service.updateDessert(1, {
      nombre: 'Cheesecake Maracuya',
      categoria: 'Cheesecakes',
      precio: 5.0,
      porciones: 10,
      descripcion: 'Con coulis fresco',
    });
    assert.equal(updated.dessert.precio, 5.0);
    assert.equal(emittedEvents[2].action, 'UPDATE');

    const deleted = await service.deleteDessert(1);
    assert.equal(deleted.dessert.id, 1);
    assert.equal(emittedEvents[3].action, 'DELETE');

    await assert.rejects(() => service.updateDessert(99, {
      nombre: 'X',
      categoria: 'Tortas',
      precio: 1,
      porciones: 1,
      descripcion: 'D',
    }), { statusCode: 404 });
    await assert.rejects(() => service.deleteDessert(99), { statusCode: 404 });

    const health = await service.checkHubHealth();
    assert.equal(health.online, true);
  });
});
