import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarCancion, validarId, normalizarBusqueda } from '../src/validators/cancion.validator.js';
import { ValidationError } from '../src/utils/errors.js';

const valida = { titulo: ' Chola cuencana ', artista: 'Rafael Carpio Abad', genero: 'Pasillo', anio: 1940 };

function erroresDe(fn) {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof ValidationError);
    return error.errores;
  }
  assert.fail('se esperaba ValidationError');
}

test('acepta una cancion completa y limpia espacios', () => {
  assert.deepEqual(validarCancion(valida, { anioActual: 2026 }), { ...valida, titulo: 'Chola cuencana' });
});

test('exige todos los campos al crear', () => {
  const errores = erroresDe(() => validarCancion({}, { anioActual: 2026 }));
  assert.deepEqual(errores, [
    'titulo es obligatorio',
    'artista es obligatorio',
    'genero es obligatorio',
    'anio debe ser un entero valido',
  ]);
});

test('rechaza textos largos, genero fuera de la lista y anio futuro', () => {
  const errores = erroresDe(() =>
    validarCancion({ titulo: 'x'.repeat(101), artista: 'A', genero: 'Reggaeton', anio: 2030 }, { anioActual: 2026 }),
  );
  assert.equal(errores.length, 3);
  assert.match(errores[0], /maximo 100/);
  assert.match(errores[1], /genero debe ser uno de/);
  assert.equal(errores[2], 'anio debe ser un entero valido');
});

test('en modo parcial solo valida lo que llega', () => {
  assert.deepEqual(validarCancion({ anio: '1999' }, { parcial: true, anioActual: 2026 }), { anio: 1999 });
  assert.deepEqual(validarCancion({}, { parcial: true }), {});
});

test('en modo parcial un campo vacio sigue siendo error', () => {
  assert.deepEqual(erroresDe(() => validarCancion({ titulo: '  ' }, { parcial: true })), ['titulo es obligatorio']);
});

test('usa el anio actual por defecto', () => {
  const anioSiguiente = new Date().getFullYear() + 1;
  assert.deepEqual(erroresDe(() => validarCancion({ ...valida, anio: anioSiguiente })), ['anio debe ser un entero valido']);
});

test('validarId acepta enteros positivos', () => {
  assert.equal(validarId('7'), 7);
  for (const malo of ['0', '-1', '1.5', 'abc']) {
    assert.deepEqual(erroresDe(() => validarId(malo)), ['id invalido']);
  }
});

test('normalizarBusqueda recorta y limita la longitud', () => {
  assert.equal(normalizarBusqueda('  pasillo '), 'pasillo');
  assert.equal(normalizarBusqueda('x'.repeat(80)).length, 50);
  assert.equal(normalizarBusqueda(['a']), '');
  assert.equal(normalizarBusqueda(undefined), '');
});
