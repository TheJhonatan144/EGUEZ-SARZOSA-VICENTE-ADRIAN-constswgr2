const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createEventService } = require('../../../src/services/event.service');

const competidor = {
  id: 'id-1',
  nombre: 'Juan',
  apellido: 'Pérez',
  torneoId: 'torneo-1',
  pesoKg: 62.5,
  categoriaPeso: 'medio',
};

function setup() {
  const events = [];
  const service = createEventService({ client: { emit: (event) => events.push(event) } });
  return { service, events };
}

test('competidorCreated arma el evento CREATE', () => {
  const { service, events } = setup();

  service.competidorCreated(competidor);

  assert.equal(events[0].source, 'gestor-torneos-karate');
  assert.equal(events[0].entity, 'Competidor');
  assert.equal(events[0].action, 'CREATE');
  assert.equal(events[0].title, 'Competidor inscrito');
  assert.match(events[0].description, /Juan Pérez/);
  assert.equal(events[0].payload, competidor);
});

test('competidoresQueried arma el evento QUERY de lista', () => {
  const { service, events } = setup();

  service.competidoresQueried({
    filters: { modalidad: 'kata' },
    page: 1,
    limit: 20,
    total: 2,
    ids: ['a', 'b'],
  });

  assert.equal(events[0].action, 'QUERY');
  assert.match(events[0].description, /2 resultado/);
  assert.deepEqual(events[0].payload, {
    filters: { modalidad: 'kata' },
    page: 1,
    limit: 20,
    total: 2,
    ids: ['a', 'b'],
  });
});

test('competidorQueried arma el evento QUERY individual', () => {
  const { service, events } = setup();

  service.competidorQueried(competidor);

  assert.equal(events[0].action, 'QUERY');
  assert.deepEqual(events[0].payload, { id: 'id-1' });
});

test('competidorUpdated arma el evento UPDATE con campos cambiados', () => {
  const { service, events } = setup();

  service.competidorUpdated(competidor, ['pesoKg']);

  assert.equal(events[0].action, 'UPDATE');
  assert.deepEqual(events[0].payload.changedFields, ['pesoKg']);
  assert.equal(events[0].payload.competidor, competidor);
});

test('competidorDeleted arma el evento DELETE', () => {
  const { service, events } = setup();

  service.competidorDeleted(competidor);

  assert.equal(events[0].action, 'DELETE');
  assert.deepEqual(events[0].payload, {
    id: 'id-1',
    nombre: 'Juan',
    apellido: 'Pérez',
    torneoId: 'torneo-1',
  });
});
