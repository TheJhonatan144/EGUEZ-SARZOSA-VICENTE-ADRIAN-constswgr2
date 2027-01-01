const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DessertsRepository } = require('../src/repositories/desserts.repository');

describe('DessertsRepository', () => {
  let tempDir;
  let filePath;
  let repo;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zaypon-repo-'));
    filePath = path.join(tempDir, 'nested', 'desserts.json');
    repo = new DessertsRepository(filePath);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('inicializa almacenamiento vacio y crea registros con ID autoincremental', () => {
    assert.deepEqual(repo.findAll(), []);

    const first = repo.create({ nombre: 'Flan', precio: 3.5 });
    const second = repo.create({ nombre: 'Brownie', precio: 2.5 });

    assert.equal(first.id, 1);
    assert.equal(second.id, 2);
    assert.equal(repo.findAll().length, 2);
    assert.equal(repo.findById(2).nombre, 'Brownie');
    assert.equal(repo.findById(999), null);
  });

  it('actualiza y elimina registros existentes, y retorna null si no existen', () => {
    const created = repo.create({ nombre: 'Tiramisu', precio: 4.5 });

    const updated = repo.update(created.id, { precio: 5.0 });
    assert.equal(updated.precio, 5.0);
    assert.equal(repo.update(999, { precio: 1 }), null);

    const removed = repo.delete(created.id);
    assert.equal(removed.id, created.id);
    assert.equal(repo.delete(created.id), null);
    assert.deepEqual(repo.findAll(), []);
  });
});
