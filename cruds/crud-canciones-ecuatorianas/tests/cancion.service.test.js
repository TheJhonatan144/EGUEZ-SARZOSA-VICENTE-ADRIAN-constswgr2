import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCancionService } from '../src/services/cancion.service.js';
import { createCancionRepository } from '../src/repositories/cancion.repository.js';
import { NotFoundError, ValidationError } from '../src/utils/errors.js';
import { crearCarpetaTemporal, crearLoggerDePrueba, crearPublicadorFalso } from './helpers.js';

async function armar(t) {
  const temporal = await crearCarpetaTemporal();
  t.after(temporal.limpiar);
  const publisher = crearPublicadorFalso();
  const service = createCancionService({
    repository: createCancionRepository({ rutaArchivo: temporal.ruta }),
    publisher,
    logger: crearLoggerDePrueba().logger,
  });
  return { service, eventos: publisher.eventos };
}

test('listar publica un QUERY con el numero de resultados', async (t) => {
  const { service, eventos } = await armar(t);
  const canciones = await service.listar();
  assert.equal(canciones.length, 4);
  assert.equal(eventos[0].action, 'QUERY');
  assert.equal(eventos[0].entity, 'cancion');
  assert.equal(eventos[0].title, 'Listado de canciones');
  assert.deepEqual(eventos[0].payload, { termino: null, resultados: 4 });
});

test('listar con termino indica la busqueda', async (t) => {
  const { service, eventos } = await armar(t);
  await service.listar(' julio ');
  assert.equal(eventos[0].title, 'Busqueda de canciones: "julio"');
  assert.deepEqual(eventos[0].payload, { termino: 'julio', resultados: 2 });
});

test('obtener devuelve la cancion o lanza NotFoundError', async (t) => {
  const { service, eventos } = await armar(t);
  assert.equal((await service.obtener('1')).titulo, 'Vasija de barro');
  assert.equal(eventos[0].title, 'Consulta de cancion');
  await assert.rejects(service.obtener('99'), NotFoundError);
  await assert.rejects(service.obtener('x'), ValidationError);
});

test('crear valida, guarda y publica CREATE', async (t) => {
  const { service, eventos } = await armar(t);
  const nueva = await service.crear({ titulo: 'Chola cuencana', artista: 'Rafael Carpio Abad', genero: 'Pasillo', anio: 1940 });
  assert.equal(nueva.id, 5);
  assert.equal(eventos[0].action, 'CREATE');
  assert.equal(eventos[0].description, 'Se agrego "Chola cuencana" de Rafael Carpio Abad');
  await assert.rejects(service.crear({}), ValidationError);
  assert.equal(eventos.length, 1);
});

test('actualizar publica UPDATE con antes y despues', async (t) => {
  const { service, eventos } = await armar(t);
  const actual = await service.actualizar('2', { anio: 1958 });
  assert.equal(actual.anio, 1958);
  assert.equal(eventos[0].action, 'UPDATE');
  assert.equal(eventos[0].payload.anterior.anio, 1957);
  await assert.rejects(service.actualizar('99', { anio: 1958 }), NotFoundError);
  await assert.rejects(service.actualizar('2', { genero: 'Rock' }), ValidationError);
});

test('eliminar publica DELETE y no encuentra lo ya eliminado', async (t) => {
  const { service, eventos } = await armar(t);
  await service.eliminar('4');
  assert.equal(eventos[0].action, 'DELETE');
  assert.equal(eventos[0].description, 'Se elimino "Pobre corazón"');
  await assert.rejects(service.eliminar('4'), NotFoundError);
});
