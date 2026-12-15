const { DATA_FILE_PATH } = require('../config/constants');
const { JsonFileRepository } = require('./json-file.repository');

class DessertsRepository {
  constructor(filePath = DATA_FILE_PATH) {
    this.storage = new JsonFileRepository(filePath, []);
  }

  findAll() {
    return this.storage.readAll();
  }

  findById(id) {
    const numericId = Number(id);
    return this.storage.readAll().find((item) => item.id === numericId) || null;
  }

  create(dessertData) {
    const items = this.storage.readAll();
    const nextId = items.length > 0 ? Math.max(...items.map((d) => d.id)) + 1 : 1;
    const newDessert = { id: nextId, ...dessertData };
    items.push(newDessert);
    this.storage.writeAll(items);
    return newDessert;
  }

  update(id, changes) {
    const numericId = Number(id);
    const items = this.storage.readAll();
    const index = items.findIndex((item) => item.id === numericId);
    if (index === -1) {
      return null;
    }
    items[index] = { ...items[index], ...changes, id: numericId };
    this.storage.writeAll(items);
    return items[index];
  }

  delete(id) {
    const numericId = Number(id);
    const items = this.storage.readAll();
    const target = items.find((item) => item.id === numericId);
    if (!target) {
      return null;
    }
    const remaining = items.filter((item) => item.id !== numericId);
    this.storage.writeAll(remaining);
    return target;
  }
}

module.exports = { DessertsRepository };
