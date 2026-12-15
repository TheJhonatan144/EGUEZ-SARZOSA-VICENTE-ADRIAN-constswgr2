const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateCompetidor,
  CREATE_FIELDS,
  READ_ONLY_FIELDS,
} = require('../../../src/utils/validators/competidor.validator');

const valid = {
  nombre: 'Juan',
  apellido: 'Pérez',
  edad: 16,
  pesoKg: 62.5,
  cinturon: 'azul',
  modalidad: 'kumite',
  sexo: 'M',
  torneoId: 'torneo-2026-01',
};

function expectError(input, options, matcher) {
  const { errors } = validateCompetidor(input, options);
  assert.ok(
    errors.some((error) => matcher.test(error)),
    `se esperaba un error ${matcher} en ${JSON.stringify(errors)}`,
  );
}

test('un competidor completo y válido no genera errores', () => {
  const { value, errors } = validateCompetidor(valid);

  assert.deepEqual(errors, []);
  assert.deepEqual(value, valid);
  assert.equal(value.estado, undefined);
  assert.equal(value.medalla, undefined);
});

test('acepta estado y medalla, incluida medalla null', () => {
  const { value, errors } = validateCompetidor({
    ...valid,
    estado: 'confirmado',
    medalla: null,
  });

  assert.deepEqual(errors, []);
  assert.equal(value.estado, 'confirmado');
  assert.equal(value.medalla, null);
});

test('rechaza cuerpos que no son objetos', () => {
  for (const input of [null, undefined, 'texto', 42, [valid]]) {
    const { value, errors } = validateCompetidor(input);
    assert.equal(value, null);
    assert.deepEqual(errors, ['El cuerpo debe ser un objeto JSON']);
  }
});

test('en modo parcial solo valida los campos enviados', () => {
  const { value, errors } = validateCompetidor({ pesoKg: 80 }, { partial: true });

  assert.deepEqual(errors, []);
  assert.deepEqual(value, { pesoKg: 80 });
});

test('en modo parcial exige al menos un campo', () => {
  expectError({}, { partial: true }, /al menos un campo/);
});

test('rechaza campos de solo lectura', () => {
  for (const field of READ_ONLY_FIELDS) {
    expectError({ ...valid, [field]: 'x' }, undefined, new RegExp(`solo lectura`));
  }
});

test('rechaza campos no permitidos', () => {
  expectError({ ...valid, apodo: 'tigre' }, undefined, /Campo no permitido: apodo/);
});

test('acepta exactamente los campos de creación conocidos', () => {
  const extraValues = { estado: 'inscrito', medalla: null };

  for (const field of CREATE_FIELDS) {
    const input = { ...valid, [field]: valid[field] ?? extraValues[field] };
    assert.deepEqual(validateCompetidor(input).errors, []);
  }
});

test('valida los campos de texto', () => {
  const { nombre: _nombre, ...sinNombre } = valid;
  expectError(sinNombre, undefined, /nombre es obligatorio/);
  expectError({ ...valid, nombre: '' }, undefined, /nombre debe ser un texto no vacío/);
  expectError({ ...valid, nombre: '   ' }, undefined, /nombre debe ser un texto no vacío/);
  expectError({ ...valid, nombre: 12 }, undefined, /nombre debe ser un texto no vacío/);
  expectError({ ...valid, nombre: 'A' }, undefined, /al menos 2 caracteres/);
  expectError({ ...valid, nombre: 'x'.repeat(81) }, undefined, /no debe superar 80/);
  expectError({ ...valid, apellido: 'y'.repeat(81) }, undefined, /no debe superar 80/);
  expectError({ ...valid, torneoId: 'z'.repeat(101) }, undefined, /no debe superar 100/);
});

test('recorta los espacios de los textos', () => {
  const { value } = validateCompetidor({ ...valid, nombre: '  Juan  ' });

  assert.equal(value.nombre, 'Juan');
});

test('valida edad', () => {
  const sinEdad = { ...valid };
  delete sinEdad.edad;
  expectError(sinEdad, undefined, /edad es obligatorio/);
  expectError({ ...valid, edad: 4 }, undefined, /entre 5 y 100/);
  expectError({ ...valid, edad: 101 }, undefined, /entre 5 y 100/);
  expectError({ ...valid, edad: 16.5 }, undefined, /entre 5 y 100/);
  expectError({ ...valid, edad: '16' }, undefined, /entre 5 y 100/);

  assert.deepEqual(validateCompetidor({ ...valid, edad: 5 }).errors, []);
  assert.deepEqual(validateCompetidor({ ...valid, edad: 100 }).errors, []);
});

test('valida pesoKg', () => {
  const sinPeso = { ...valid };
  delete sinPeso.pesoKg;
  expectError(sinPeso, undefined, /pesoKg es obligatorio/);
  expectError({ ...valid, pesoKg: 0 }, undefined, /pesoKg debe ser/);
  expectError({ ...valid, pesoKg: 200.1 }, undefined, /pesoKg debe ser/);
  expectError({ ...valid, pesoKg: '60' }, undefined, /pesoKg debe ser/);
  expectError({ ...valid, pesoKg: Number.POSITIVE_INFINITY }, undefined, /pesoKg debe ser/);

  assert.deepEqual(validateCompetidor({ ...valid, pesoKg: 0.1 }).errors, []);
  assert.deepEqual(validateCompetidor({ ...valid, pesoKg: 200 }).errors, []);
});

test('valida los enums obligatorios', () => {
  for (const [field, invalidValue] of [
    ['cinturon', 'morado'],
    ['modalidad', 'ambas'],
    ['sexo', 'X'],
  ]) {
    expectError({ ...valid, [field]: invalidValue }, undefined, new RegExp(field));

    const withoutField = { ...valid };
    delete withoutField[field];
    expectError(withoutField, undefined, new RegExp(`${field} es obligatorio`));
  }
});

test('valida estado y medalla solo si vienen', () => {
  expectError({ ...valid, estado: 'dormido' }, undefined, /estado debe ser/);
  expectError({ ...valid, medalla: 'platino' }, undefined, /medalla debe ser/);

  assert.deepEqual(validateCompetidor({ ...valid, medalla: 'oro' }).errors, []);
});

test('en modo parcial los campos opcionales ausentes no son obligatorios', () => {
  for (const field of ['edad', 'pesoKg', 'cinturon', 'modalidad', 'sexo']) {
    assert.deepEqual(validateCompetidor({ [field]: valid[field] }, { partial: true }).errors, []);
  }
});
