const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestApp, validCompetidor } = require('../helpers/app');

function setup() {
  return createTestApp();
}

test('POST /api/competidores crea un competidor y emite CREATE', async () => {
  const { request, events } = setup();

  const response = await request.post('/api/competidores').send(validCompetidor).expect(201);

  assert.equal(response.body.data.id, 'id-1');
  assert.equal(response.body.data.categoriaPeso, 'medio');
  assert.equal(response.body.data.estado, 'inscrito');
  assert.equal(response.body.data.medalla, null);
  assert.equal(response.body.data.createdAt, '2026-01-01T12:00:00.000Z');

  assert.equal(events.length, 1);
  assert.equal(events[0].action, 'CREATE');
  assert.equal(events[0].source, 'gestor-torneos-karate');
  assert.equal(events[0].entity, 'Competidor');
  assert.equal(events[0].payload.id, 'id-1');
});

test('POST acepta estado y medalla explícitos', async () => {
  const { request } = setup();

  const response = await request
    .post('/api/competidores')
    .send({ ...validCompetidor, estado: 'confirmado', medalla: 'oro' })
    .expect(201);

  assert.equal(response.body.data.estado, 'confirmado');
  assert.equal(response.body.data.medalla, 'oro');
});

test('POST rechaza campos de solo lectura', async () => {
  const { request, events } = setup();

  const response = await request
    .post('/api/competidores')
    .send({ ...validCompetidor, categoriaPeso: 'pesado' })
    .expect(400);

  assert.equal(response.body.error.code, 'VALIDACION');
  assert.ok(response.body.error.details.some((detail) => detail.includes('solo lectura')));
  assert.equal(events.length, 0);
});

test('POST rechaza campos desconocidos', async () => {
  const { request } = setup();

  const response = await request
    .post('/api/competidores')
    .send({ ...validCompetidor, apodo: 'el tigre' })
    .expect(400);

  assert.ok(response.body.error.details.includes('Campo no permitido: apodo'));
});

test('POST exige los campos obligatorios', async () => {
  const { request } = setup();

  const response = await request.post('/api/competidores').send({}).expect(400);

  const details = response.body.error.details;
  for (const field of ['nombre', 'apellido', 'edad', 'pesoKg', 'cinturon', 'modalidad', 'sexo', 'torneoId']) {
    assert.ok(details.some((detail) => detail.startsWith(field)), `falta el detalle de ${field}`);
  }
});

test('POST valida edad, peso y enums', async () => {
  const { request } = setup();

  const invalidValues = [
    { edad: 3 },
    { edad: 101 },
    { edad: '16' },
    { pesoKg: 0 },
    { pesoKg: 201 },
    { pesoKg: '60' },
    { cinturon: 'morado' },
    { modalidad: 'ambas' },
    { sexo: 'X' },
    { estado: 'dormido' },
    { medalla: 'platino' },
  ];

  for (const invalid of invalidValues) {
    const response = await request
      .post('/api/competidores')
      .send({ ...validCompetidor, ...invalid })
      .expect(400);
    assert.equal(response.body.error.code, 'VALIDACION');
  }
});

test('POST valida longitudes y tipos de los textos', async () => {
  const { request } = setup();

  const invalidValues = [
    { nombre: '   ' },
    { nombre: 'A' },
    { nombre: 'x'.repeat(81) },
    { apellido: 'B' },
    { apellido: 'y'.repeat(81) },
    { torneoId: 'z'.repeat(101) },
    { torneoId: 42 },
  ];

  for (const invalid of invalidValues) {
    await request
      .post('/api/competidores')
      .send({ ...validCompetidor, ...invalid })
      .expect(400);
  }
});

test('POST rechaza un cuerpo que no es un objeto JSON', async () => {
  const { request } = setup();

  const response = await request.post('/api/competidores').send([validCompetidor]).expect(400);

  assert.deepEqual(response.body.error.details, ['El cuerpo debe ser un objeto JSON']);
});

test('GET /api/competidores lista, filtra y emite QUERY', async () => {
  const { request, events } = setup();

  await request.post('/api/competidores').send(validCompetidor).expect(201);
  await request
    .post('/api/competidores')
    .send({ ...validCompetidor, nombre: 'Ana', modalidad: 'kata' })
    .expect(201);

  const response = await request
    .get('/api/competidores?modalidad=kumite&page=1&limit=10')
    .expect(200);

  assert.equal(response.body.total, 1);
  assert.equal(response.body.page, 1);
  assert.equal(response.body.limit, 10);
  assert.equal(response.body.data.length, 1);

  const queryEvent = events.at(-1);
  assert.equal(queryEvent.action, 'QUERY');
  assert.equal(queryEvent.payload.total, 1);
  assert.deepEqual(queryEvent.payload.ids, ['id-1']);
});

test('GET / api/competidores filtra por medalla null y torneo', async () => {
  const { request } = setup();

  await request.post('/api/competidores').send(validCompetidor).expect(201);
  await request
    .post('/api/competidores')
    .send({ ...validCompetidor, medalla: 'oro' })
    .expect(201);

  const sinMedalla = await request.get('/api/competidores?medalla=null').expect(200);
  assert.equal(sinMedalla.body.total, 1);
  assert.equal(sinMedalla.body.data[0].medalla, null);

  const conMedalla = await request.get('/api/competidores?medalla=oro').expect(200);
  assert.equal(conMedalla.body.total, 1);

  const porTorneo = await request
    .get('/api/competidores?torneoId=torneo-2026-01')
    .expect(200);
  assert.equal(porTorneo.body.total, 2);
});

test('GET /api/competidores pagina los resultados', async () => {
  const { request } = setup();

  for (let index = 0; index < 3; index += 1) {
    await request
      .post('/api/competidores')
      .send({ ...validCompetidor, nombre: `Competidor${index}` })
      .expect(201);
  }

  const response = await request.get('/api/competidores?page=2&limit=2').expect(200);

  assert.equal(response.body.total, 3);
  assert.equal(response.body.data.length, 1);
});

test('GET /api/competidores rechaza filtros y paginación inválidos', async () => {
  const { request } = setup();

  const invalidQueries = [
    'limit=1000',
    'limit=0',
    'page=0',
    'page=1.5',
    'page=abc',
    'estado=desconocido',
    'desconocido=1',
    'modalidad=',
  ];

  for (const query of invalidQueries) {
    const response = await request.get(`/api/competidores?${query}`).expect(400);
    assert.equal(response.body.error.code, 'VALIDACION');
  }
});

test('GET /api/competidores/:id devuelve el competidor o 404', async () => {
  const { request, events } = setup();

  await request.post('/api/competidores').send(validCompetidor).expect(201);

  const found = await request.get('/api/competidores/id-1').expect(200);
  assert.equal(found.body.data.nombre, 'Juan');
  assert.equal(events.at(-1).action, 'QUERY');

  const eventsBefore = events.length;
  const missing = await request.get('/api/competidores/no-existe').expect(404);
  assert.equal(missing.body.error.code, 'NO_ENCONTRADO');
  assert.equal(events.length, eventsBefore);
});

test('PATCH /api/competidores/:id actualiza y recalcula la categoría', async () => {
  const { request, events } = setup();

  await request.post('/api/competidores').send(validCompetidor).expect(201);

  const response = await request
    .patch('/api/competidores/id-1')
    .send({ pesoKg: 78 })
    .expect(200);

  assert.equal(response.body.data.pesoKg, 78);
  assert.equal(response.body.data.categoriaPeso, 'pesado');

  const updateEvent = events.at(-1);
  assert.equal(updateEvent.action, 'UPDATE');
  assert.deepEqual(updateEvent.payload.changedFields, ['pesoKg']);
});

test('PATCH rechaza body vacío, campos de solo lectura y competidor inexistente', async () => {
  const { request } = setup();

  await request.post('/api/competidores').send(validCompetidor).expect(201);

  await request.patch('/api/competidores/id-1').send({}).expect(400);
  await request.patch('/api/competidores/id-1').send({ id: 'otro' }).expect(400);
  await request.patch('/api/competidores/no-existe').send({ estado: 'confirmado' }).expect(404);
});

test('DELETE /api/competidores/:id elimina y emite DELETE', async () => {
  const { request, events } = setup();

  await request.post('/api/competidores').send(validCompetidor).expect(201);

  await request.delete('/api/competidores/id-1').expect(204);

  const deleteEvent = events.at(-1);
  assert.equal(deleteEvent.action, 'DELETE');
  assert.equal(deleteEvent.payload.id, 'id-1');

  await request.delete('/api/competidores/id-1').expect(404);
});

test('GET /health responde ok', async () => {
  const { request } = setup();

  const response = await request.get('/health').expect(200);

  assert.equal(response.body.status, 'ok');
  assert.ok(response.body.timestamp);
});

test('GET / sirve el dashboard estático', async () => {
  const { request } = setup();

  const response = await request.get('/').expect(200);

  assert.match(response.headers['content-type'], /text\/html/);
  assert.match(response.text, /Gestor de Torneos/i);
});

test('OPTIONS responde 204 con cabeceras CORS', async () => {
  const { request } = setup();

  const response = await request.options('/api/competidores').expect(204);

  assert.equal(response.headers['access-control-allow-origin'], '*');
});

test('una ruta inexistente responde 404', async () => {
  const { request } = setup();

  const response = await request.get('/api/desconocido').expect(404);

  assert.equal(response.body.error.code, 'RUTA_NO_ENCONTRADA');
});

test('un JSON malformado responde 400', async () => {
  const { request } = setup();

  const response = await request
    .post('/api/competidores')
    .type('json')
    .send('{"nombre": "Juan"')
    .expect(400);

  assert.equal(response.body.error.code, 'JSON_INVALIDO');
});

test('un body mayor a 100 KB responde 413', async () => {
  const { request } = setup();

  const response = await request
    .post('/api/competidores')
    .send({ ...validCompetidor, nombre: 'x'.repeat(110 * 1024) })
    .expect(413);

  assert.equal(response.body.error.code, 'PAYLOAD_DEMASIADO_GRANDE');
});
