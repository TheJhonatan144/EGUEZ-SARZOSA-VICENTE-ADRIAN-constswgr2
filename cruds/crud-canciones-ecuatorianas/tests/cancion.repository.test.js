import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createCancionRepository, CANCIONES_INICIALES } from '../src/repositories/cancion.repository.js';
import { crearCarpetaTemporal, crearLoggerDePrueba } from './helpers.js';

let temporal;
let repo;
let registro;

beforeEach(async () => {
  temporal = await crearCarpetaTemporal();
  registro = crearLoggerDePrueba();
  repo = createCancionRepository({ rutaArchivo: temporal.ruta, logger: registro.logger });
});

afterEach(() => temporal.limpiar());

test('si no hay archivo crea los datos iniciales y avisa con WARN', async () => {
  const canciones = await repo.findAll();
  assert.deepEqual(canciones, CANCIONES_INICIALES);
  assert.deepEqual(JSON.parse(await readFile(temporal.ruta, 'utf8')), CANCIONES_INICIALES);
  assert.equal(registro.lineas[0].level, 'WARN');
});

test('busca por titulo, artista o genero sin importar mayusculas', async () => {
  assert.equal((await repo.findAll('JULIO')).length, 2);
  assert.equal((await repo.findAll('danzante')).length, 1);
  assert.equal((await repo.findAll('vasija')).length, 1);
  assert.equal((await repo.findAll('no existe')).length, 0);
});

test('findById devuelve la cancion o null', async () => {
  assert.equal((await repo.findById(2)).titulo, 'Nuestro juramento');
  assert.equal(await repo.findById(99), null);
});

test('create asigna el siguiente id y guarda en disco', async () => {
  const nueva = await repo.create({ titulo: 'Chola cuencana', artista: 'Rafael Carpio Abad', genero: 'Pasillo', anio: 1940 });
  assert.equal(nueva.id, 5);
  assert.equal((await repo.findById(5)).titulo, 'Chola cuencana');
});

test('create con archivo vacio empieza en id 1', async () => {
  await writeFile(temporal.ruta, '[]');
  const nueva = await repo.create({ titulo: 'A', artista: 'B', genero: 'Bomba', anio: 2000 });
  assert.equal(nueva.id, 1);
});

test('update mezcla los datos y devuelve antes y despues', async () => {
  const resultado = await repo.update(1, { anio: 1951, id: 77 });
  assert.equal(resultado.anterior.anio, 1950);
  assert.deepEqual(resultado.actual, { ...CANCIONES_INICIALES[0], anio: 1951 });
  assert.equal(await repo.update(99, { anio: 2000 }), null);
});

test('remove elimina y devuelve la cancion, o null si no existe', async () => {
  assert.equal((await repo.remove(3)).titulo, 'El aguacate');
  assert.equal(await repo.findById(3), null);
  assert.equal(await repo.remove(3), null);
});

test('funciona sin logger', async () => {
  const sinLogger = createCancionRepository({ rutaArchivo: temporal.ruta });
  assert.equal((await sinLogger.findAll()).length, CANCIONES_INICIALES.length);
});
