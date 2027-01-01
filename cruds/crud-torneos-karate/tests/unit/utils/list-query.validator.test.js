const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseListQuery } = require('../../../src/utils/validators/list-query.validator');

test('sin query usa los valores por defecto', () => {
  const result = parseListQuery({});

  assert.deepEqual(result.filters, {});
  assert.equal(result.page, 1);
  assert.equal(result.limit, 20);
  assert.deepEqual(result.errors, []);
});

test('parsea todos los filtros permitidos', () => {
  const result = parseListQuery({
    torneoId: 'torneo-1',
    modalidad: 'kata',
    cinturon: 'negro',
    categoriaPeso: 'pesado',
    sexo: 'F',
    estado: 'confirmado',
    medalla: 'null',
    page: '2',
    limit: '100',
  });

  assert.deepEqual(result.filters, {
    torneoId: 'torneo-1',
    modalidad: 'kata',
    cinturon: 'negro',
    categoriaPeso: 'pesado',
    sexo: 'F',
    estado: 'confirmado',
    medalla: 'null',
  });
  assert.equal(result.page, 2);
  assert.equal(result.limit, 100);
  assert.deepEqual(result.errors, []);
});

test('rechaza claves desconocidas', () => {
  const { errors } = parseListQuery({ orden: 'desc' });

  assert.deepEqual(errors, ['Filtro no permitido: orden']);
});

test('rechaza filtros vacíos o que no son texto', () => {
  assert.match(parseListQuery({ modalidad: '' }).errors[0], /texto no vacío/);
  assert.match(parseListQuery({ modalidad: ['kata'] }).errors[0], /texto no vacío/);
});

test('rechaza valores de enum inválidos', () => {
  for (const [field, value] of [
    ['modalidad', 'ambas'],
    ['cinturon', 'morado'],
    ['categoriaPeso', 'gigante'],
    ['sexo', 'X'],
    ['estado', 'dormido'],
    ['medalla', 'platino'],
  ]) {
    const { errors } = parseListQuery({ [field]: value });
    assert.ok(errors.length > 0, `se esperaba error para ${field}`);
  }
});

test('valida la longitud de torneoId', () => {
  assert.match(parseListQuery({ torneoId: 'x'.repeat(101) }).errors[0], /no debe superar 100/);
  assert.deepEqual(parseListQuery({ torneoId: 'x'.repeat(100) }).errors, []);
});

test('valida page y limit', () => {
  for (const query of [
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { page: 'abc' },
    { limit: '0' },
    { limit: '101' },
    { limit: '1.5' },
    { limit: 'abc' },
  ]) {
    assert.ok(parseListQuery(query).errors.length > 0, `se esperaba error en ${JSON.stringify(query)}`);
  }

  assert.equal(parseListQuery({ limit: '1' }).limit, 1);
  assert.equal(parseListQuery({ limit: '100' }).limit, 100);
});
