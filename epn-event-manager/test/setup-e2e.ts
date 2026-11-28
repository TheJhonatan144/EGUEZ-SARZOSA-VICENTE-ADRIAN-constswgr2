import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const worker = process.env.JEST_WORKER_ID ?? '0';
const dbPath = join(__dirname, 'tmp', `events-e2e-${worker}.sqlite`);

mkdirSync(dirname(dbPath), { recursive: true });
if (existsSync(dbPath)) {
  rmSync(dbPath);
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = dbPath;
