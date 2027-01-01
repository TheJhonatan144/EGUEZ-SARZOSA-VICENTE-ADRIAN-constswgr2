const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  createCompetidoresService,
} = require('../../../src/services/competidores.service');

const FIXED_DATE = new Date('2026-01-01T12:00:00.000Z');

function createFakeRepository(initial = []) {
  const rows = new Map(initial.map((row) => [row.id, row]));
  const calls = [];

  return {
    rows,
    calls,
    findById: (id) => rows.get(id) || null,
    findAll(filters, page, limit) {
      const data = [...rows.values()];
      return { data, total: data.length, page, limit };
    },
    insert(competidor) {
      calls.push(['insert', competidor]);
      rows.set(competidor.id, competidor);
    },
    update(id, changes) {
      calls.push(['update', id, changes]);
      const updated = { ...rows.get(id), ...changes };
      rows.set(id, updated);
      return updated;
    },
    remove(id) {
      calls.push(['remove', id]);
      rows.delete(id);
    },
  };
}

function createFakeEventService() {
  const calls = [];
  const record = (name) => (...args) => calls.push([name, ...args]);

  return {
    calls,
    competidorCreated: record('competidorCreated'),
    competidoresQueried: record('competidoresQueried'),
    competidorQueried: record('competidorQueried'),
    competidorUpdated: record('competidorUpdated'),
    competidorDeleted: record('competidorDeleted'),
  };
}

function setup(initial = []) {
  const repository = createFakeRepository(initial);
  const eventService = createFakeEventService();
  let counter = 0;
  const service = createCompetidoresService({
    repository,
    eventService,
    generateId: () => `id-${++counter}`,
    clock: () => FIXED_DATE,
  });

  return { service, repository, eventService };
}

const validData = {
  nombre: 'Juan',
  apellido: 'Pérez',
  edad: 16,
  pesoKg: 62.5,
  cinturon: 'azul',
  modalidad: 'kumite',
  sexo: 'M',
  torneoId: 'torneo-1',
};

const persisted = {
  id: 'id-1',
  ...validData,
  categoriaPeso: 'medio',
  estado: 'inscrito',
  medalla: null,
  createdAt: FIXED_DATE.toISOString(),
  updatedAt: FIXED_DATE.toISOString(),
};

test('create aplica defaults, categoría y timestamps', () => {
  const { service, repository, eventService } = setup();

  const competidor = service.create(validData);

  assert.equal(competidor.id, 'id-1');
  assert.equal(competidor.categoriaPeso, 'medio');
  assert.equal(competidor.estado, 'inscrito');
  assert.equal(competidor.medalla, null);
  assert.equal(competidor.createdAt, FIXED_DATE.toISOString());
  assert.equal(competidor.updatedAt, FIXED_DATE.toISOString());

  assert.deepEqual(repository.calls[0], ['insert', competidor]);
  assert.deepEqual(eventService.calls[0], ['competidorCreated', competidor]);
});

test('create respeta estado y medalla explícitos', () => {
  const { service } = setup();

  const competidor = service.create({ ...validData, estado: 'confirmado', medalla: 'oro' });

  assert.equal(competidor.estado, 'confirmado');
  assert.equal(competidor.medalla, 'oro');
});

test('getById devuelve y emite QUERY', () => {
  const { service, eventService } = setup([persisted]);

  assert.deepEqual(service.getById('id-1'), persisted);
  assert.deepEqual(eventService.calls[0], ['competidorQueried', persisted]);
});

test('getById lanza NotFoundError si no existe', () => {
  const { service, eventService } = setup();

  assert.throws(() => service.getById('no-existe'), { name: 'NotFoundError' });
  assert.equal(eventService.calls.length, 0);
});

test('list delega y emite el resumen de la consulta', () => {
  const { service, eventService } = setup([persisted]);

  const result = service.list({ modalidad: 'kumite' }, 1, 20);

  assert.equal(result.total, 1);
  assert.deepEqual(eventService.calls[0], [
    'competidoresQueried',
    {
      filters: { modalidad: 'kumite' },
      page: 1,
      limit: 20,
      total: 1,
      ids: ['id-1'],
    },
  ]);
});

test('update recalcula categoría, updatedAt y emite campos cambiados', () => {
  const { service, repository, eventService } = setup([persisted]);

  const updated = service.update('id-1', { pesoKg: 80 });

  assert.equal(updated.pesoKg, 80);
  assert.equal(updated.categoriaPeso, 'pesado');
  assert.equal(updated.updatedAt, FIXED_DATE.toISOString());

  const [, id, changes] = repository.calls[0];
  assert.equal(id, 'id-1');
  assert.equal(changes.categoriaPeso, 'pesado');

  assert.deepEqual(eventService.calls[0], ['competidorUpdated', updated, ['pesoKg']]);
});

test('update sin peso no toca la categoría', () => {
  const { service } = setup([persisted]);

  const updated = service.update('id-1', { estado: 'confirmado' });

  assert.equal(updated.categoriaPeso, 'medio');
  assert.equal(updated.estado, 'confirmado');
});

test('update lanza NotFoundError si no existe', () => {
  const { service, repository } = setup();

  assert.throws(() => service.update('no-existe', { estado: 'confirmado' }), {
    name: 'NotFoundError',
  });
  assert.equal(repository.calls.length, 0);
});

test('remove elimina, emite DELETE y devuelve el competidor', () => {
  const { service, repository, eventService } = setup([persisted]);

  const removed = service.remove('id-1');

  assert.equal(removed.id, 'id-1');
  assert.deepEqual(repository.calls[0], ['remove', 'id-1']);
  assert.deepEqual(eventService.calls[0], ['competidorDeleted', persisted]);
});

test('remove lanza NotFoundError si no existe', () => {
  const { service, repository } = setup();

  assert.throws(() => service.remove('no-existe'), { name: 'NotFoundError' });
  assert.equal(repository.calls.length, 0);
});
