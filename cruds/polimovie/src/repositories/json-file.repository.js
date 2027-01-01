const fs = require('node:fs');
const path = require('node:path');

class JsonFileRepository {
  constructor(filePath) {
    this.filePath = filePath;
  }

  ensureFile() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '[]', 'utf8');
    }
  }

  readAll() {
    this.ensureFile();
    const raw = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(raw);
  }

  writeAll(items) {
    this.ensureFile();
    fs.writeFileSync(this.filePath, JSON.stringify(items, null, 2), 'utf8');
  }
}

module.exports = { JsonFileRepository };
