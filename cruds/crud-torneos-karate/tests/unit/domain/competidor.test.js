const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calcularCategoriaPeso, applyWeightCategory } = require('../../../src/domain/competidor');

test('calcularCategoriaPeso respeta los límites', () => {
  assert.equal(calcularCategoriaPeso(0.5), 'ligero');
  assert.equal(calcularCategoriaPeso(54.99), 'ligero');
  assert.equal(calcularCategoriaPeso(55), 'medio');
  assert.equal(calcularCategoriaPeso(69.99), 'medio');
  assert.equal(calcularCategoriaPeso(70), 'pesado');
  assert.equal(calcularCategoriaPeso(200), 'pesado');
});

test('applyWeightCategory agrega la categoría cuando hay peso', () => {
  const result = applyWeightCategory({ pesoKg: 80, nombre: 'Ana' });

  assert.equal(result.categoriaPeso, 'pesado');
  assert.equal(result.nombre, 'Ana');
});

test('applyWeightCategory no agrega categoría si no hay peso', () => {
  const result = applyWeightCategory({ nombre: 'Ana' });

  assert.equal(result.categoriaPeso, undefined);
  assert.deepEqual(result, { nombre: 'Ana' });
});
