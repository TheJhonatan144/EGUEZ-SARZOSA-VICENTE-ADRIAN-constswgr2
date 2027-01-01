const fs = require('node:fs');
const path = require('node:path');

class JsonFileRepository {
  constructor(filePath, defaultData = []) {
    this.filePath = filePath;
    this.defaultData = defaultData;
  }

  ensureStorage() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify(this.defaultData, null, 2), 'utf8');
    }
  }

  readAll() {
    this.ensureStorage();
    const content = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(content);
  }

  writeAll(items) {
    this.ensureStorage();
    fs.writeFileSync(this.filePath, JSON.stringify(items, null, 2), 'utf8');
  }
}

module.exports = { JsonFileRepository };
