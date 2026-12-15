const supertest = require('supertest');
const { createApp } = require('../../src/app');
const { createLogger } = require('../../src/utils/logger');
const { openDatabase } = require('../../src/db/connection');
const { migrate } = require('../../src/db/schema');
const {
  createCompetidoresRepository,
} = require('../../src/repositories/competidores.repository');
const { createEventService } = require('../../src/services/event.service');
const { createCompetidoresService } = require('../../src/services/competidores.service');
const {
  createCompetidoresController,
} = require('../../src/controllers/competidores.controller');
const { createErrorMiddleware } = require('../../src/middleware/error.middleware');
const {
  createRequestLogger,
} = require('../../src/middleware/request-context.middleware');

const FIXED_DATE = new Date('2026-01-01T12:00:00.000Z');

function createSilentLogger() {
  return createLogger({ level: 'silent' });
}

function createTestApp(serviceOverrides = {}) {
  const db = openDatabase(':memory:');
  migrate(db);

  const events = [];
  const logger = createSilentLogger();
  const repository = createCompetidoresRepository(db);
  const client = { emit: (event) => events.push(event) };
  const eventService = createEventService({ client });

  let idCounter = 0;
  const service = createCompetidoresService({
    repository,
    eventService,
    generateId: () => `id-${++idCounter}`,
    clock: () => FIXED_DATE,
    ...serviceOverrides,
  });

  const app = createApp({
    controller: createCompetidoresController({ service }),
    errorMiddleware: createErrorMiddleware({ logger }),
    requestLogger: createRequestLogger({ logger }),
  });

  return { app, db, events, repository, service, request: supertest(app) };
}

const validCompetidor = {
  nombre: 'Juan',
  apellido: 'Pérez',
  edad: 16,
  pesoKg: 62.5,
  cinturon: 'azul',
  modalidad: 'kumite',
  sexo: 'M',
  torneoId: 'torneo-2026-01',
};

module.exports = { createTestApp, createSilentLogger, validCompetidor, FIXED_DATE };
