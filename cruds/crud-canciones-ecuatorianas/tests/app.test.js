// Pruebas de integracion: levantan la app real en un puerto libre y la consultan con fetch.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createCancionRepository } from '../src/repositories/cancion.repository.js';
import { AppError } from '../src/utils/errors.js';
import { crearCarpetaTemporal, crearLoggerDePrueba, crearPublicadorFalso } from './helpers.js';

let servidor;
let base;
let temporal;
let publisher;
let registro;

const hubServiceFalso = {
  async obtenerRecurso(nombre) {
    if (nombre === 'stats') return { status: 200, cuerpo: { total: 10 } };
    throw new AppError('Event Manager no disponible', 503);
  },
};

before(async () => {
  temporal = await crearCarpetaTemporal();
  publisher = crearPublicadorFalso();
  registro = crearLoggerDePrueba();
  const repository = createCancionRepository({ rutaArchivo: temporal.ruta });
  // Fuerza un error inesperado para probar el manejador final.
  const repositoryConFallo = {
    ...repository,
    findAll: async (termino) => {
      if (termino === 'explota') throw new Error('disco lleno');
      return repository.findAll(termino);
    },
  };
  const app = createApp({ repository: repositoryConFallo, publisher, hubService: hubServiceFalso, logger: registro.logger });
  await new Promise((resolve) => {
    servidor = app.listen(0, resolve);
  });
  base = `http://localhost:${servidor.address().port}`;
});

after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
  await temporal.limpiar();
});

const pedir = (ruta, opciones = {}) =>
  fetch(base + ruta, { headers: { 'Content-Type': 'application/json' }, ...opciones });

test('GET /api/generos devuelve la lista de generos', async () => {
  const res = await pedir('/api/generos');
  assert.equal(res.status, 200);
  assert.ok((await res.json()).includes('Pasillo'));
});

test('GET /api/canciones lista y busca', async () => {
  assert.equal((await (await pedir('/api/canciones')).json()).length, 4);
  assert.equal((await (await pedir('/api/canciones?q=julio')).json()).length, 2);
});

test('flujo completo crear, ver, editar y eliminar', async () => {
  const creada = await pedir('/api/canciones', {
    method: 'POST',
    body: JSON.stringify({ titulo: 'Chola cuencana', artista: 'Rafael Carpio Abad', genero: 'Pasillo', anio: 1940 }),
  });
  assert.equal(creada.status, 201);
  const { id } = await creada.json();

  assert.equal((await (await pedir(`/api/canciones/${id}`)).json()).titulo, 'Chola cuencana');

  const editada = await pedir(`/api/canciones/${id}`, { method: 'PUT', body: JSON.stringify({ anio: 1941 }) });
  assert.equal((await editada.json()).anio, 1941);

  assert.equal((await pedir(`/api/canciones/${id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await pedir(`/api/canciones/${id}`)).status, 404);

  const acciones = publisher.eventos.map((e) => e.action);
  for (const accion of ['CREATE', 'QUERY', 'UPDATE', 'DELETE']) assert.ok(acciones.includes(accion));
});

test('datos invalidos responden 400 con la lista de errores', async () => {
  const res = await pedir('/api/canciones', { method: 'POST', body: JSON.stringify({ titulo: '' }) });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).errores.includes('titulo es obligatorio'));
  assert.ok(registro.lineas.some((l) => l.level === 'WARN' && l.message === 'Peticion con datos invalidos'));
});

test('id invalido responde 400', async () => {
  const res = await pedir('/api/canciones/abc');
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { errores: ['id invalido'] });
});

test('JSON mal formado responde 400', async () => {
  const res = await pedir('/api/canciones', { method: 'POST', body: '{ no es json' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'JSON invalido' });
});

test('un error inesperado responde 500 y se registra como ERROR', async () => {
  const res = await pedir('/api/canciones?q=explota');
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'error interno' });
  assert.ok(registro.lineas.some((l) => l.level === 'ERROR' && l.causa === 'disco lleno'));
});

test('monitoreo: estado de la cola y lectura del hub', async () => {
  assert.equal((await pedir('/api/eventos/estado')).status, 200);
  const stats = await pedir('/api/hub/stats');
  assert.deepEqual(await stats.json(), { total: 10 });
  const caido = await pedir('/api/hub/eventos');
  assert.equal(caido.status, 503);
  assert.deepEqual(await caido.json(), { error: 'Event Manager no disponible' });
});

test('registra cada peticion HTTP en nivel DEBUG', () => {
  assert.ok(registro.lineas.some((l) => l.level === 'DEBUG' && l.message === 'Peticion HTTP'));
});

test('sirve la interfaz web', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /<html/i);
});
