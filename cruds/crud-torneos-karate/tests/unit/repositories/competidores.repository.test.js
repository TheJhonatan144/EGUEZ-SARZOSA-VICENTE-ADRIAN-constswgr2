const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../../../src/db/connection');
const { migrate } = require('../../../src/db/schema');
const {
  createCompetidoresRepository,
} = require('../../../src/repositories/competidores.repository');

function setup() {
  const db = openDatabase(':memory:');
  migrate(db);
  return { db, repository: createCompetidoresRepository(db) };
}

function makeCompetidor(overrides = {}) {
  return {
    id: 'id-1',
    nombre: 'Juan',
    apellido: 'Pérez',
    edad: 16,
    pesoKg: 62.5,
    cinturon: 'azul',
    modalidad: 'kumite',
    categoriaPeso: 'medio',
    sexo: 'M',
    estado: 'inscrito',
    medalla: null,
    torneoId: 'torneo-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('insert guarda y findById recupera', () => {
  const { repository } = setup();
  const competidor = makeCompetidor();

  assert.equal(repository.insert(competidor), competidor);
  assert.deepEqual(repository.findById('id-1'), competidor);
  assert.equal(repository.findById('no-existe'), null);
});

test('findAll sin filtros devuelve todo y cuenta', () => {
  const { repository } = setup();
  repository.insert(makeCompetidor());
  repository.insert(makeCompetidor({ id: 'id-2', nombre: 'Ana' }));

  const result = repository.findAll({}, 1, 20);

  assert.equal(result.total, 2);
  assert.equal(result.data.length, 2);
  assert.equal(result.page, 1);
  assert.equal(result.limit, 20);
});

test('findAll filtra por cada columna permitida', () => {
  const { repository } = setup();
  repository.insert(makeCompetidor());
  repository.insert(
    makeCompetidor({
      id: 'id-2',
      nombre: 'Ana',
      modalidad: 'kata',
      cinturon: 'negro',
      categoriaPeso: 'pesado',
      sexo: 'F',
      estado: 'confirmado',
      medalla: 'oro',
      torneoId: 'torneo-2',
    }),
  );

  const cases = [
    [{ modalidad: 'kata' }, 'id-2'],
    [{ cinturon: 'azul' }, 'id-1'],
    [{ categoriaPeso: 'pesado' }, 'id-2'],
    [{ sexo: 'F' }, 'id-2'],
    [{ estado: 'inscrito' }, 'id-1'],
    [{ medalla: 'oro' }, 'id-2'],
    [{ medalla: 'null' }, 'id-1'],
    [{ torneoId: 'torneo-2' }, 'id-2'],
  ];

  for (const [filters, expectedId] of cases) {
    const result = repository.findAll(filters, 1, 20);
    assert.equal(result.total, 1, JSON.stringify(filters));
    assert.equal(result.data[0].id, expectedId, JSON.stringify(filters));
  }
});

test('findAll combina filtros y pagina', () => {
  const { repository } = setup();
  for (let index = 0; index < 3; index += 1) {
    repository.insert(
      makeCompetidor({
        id: `id-${index}`,
        createdAt: `2026-01-0${index + 1}T00:00:00.000Z`,
      }),
    );
  }

  const page = repository.findAll({ modalidad: 'kumite' }, 2, 2);

  assert.equal(page.total, 3);
  assert.equal(page.data.length, 1);
  assert.equal(page.data[0].id, 'id-0');
});

test('findAll rechaza filtros no soportados', () => {
  const { repository } = setup();

  assert.throws(() => repository.findAll({ hack: 'x' }, 1, 20), /Filtro no soportado/);
});

test('update modifica y devuelve la fila actualizada', () => {
  const { repository } = setup();
  repository.insert(makeCompetidor());

  const updated = repository.update('id-1', { estado: 'confirmado', pesoKg: 80 });

  assert.equal(updated.estado, 'confirmado');
  assert.equal(updated.pesoKg, 80);
  assert.equal(repository.findById('id-1').estado, 'confirmado');
});

test('update sin cambios devuelve la fila existente', () => {
  const { repository } = setup();
  repository.insert(makeCompetidor());

  assert.equal(repository.update('id-1', {}).id, 'id-1');
  assert.equal(repository.update('no-existe', {}), null);
});

test('update rechaza columnas no permitidas', () => {
  const { repository } = setup();
  repository.insert(makeCompetidor());

  assert.throws(() => repository.update('id-1', { hack: 1 }), /Columna no permitida/);
});

test('insert rechaza columnas no permitidas', () => {
  const { repository } = setup();

  assert.throws(() => repository.insert({ ...makeCompetidor(), hack: 1 }), /Columna no permitida/);
});

test('remove elimina y reporta si existía', () => {
  const { repository } = setup();
  repository.insert(makeCompetidor());

  assert.equal(repository.remove('id-1'), true);
  assert.equal(repository.remove('id-1'), false);
  assert.equal(repository.findById('id-1'), null);
});
