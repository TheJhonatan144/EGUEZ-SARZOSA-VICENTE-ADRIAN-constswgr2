const path = require('node:path');

require('dotenv').config({
  path: path.join(__dirname, '..', '.env'),
  quiet: true,
});

const { loadConfig } = require('./config');
const { createLogger } = require('./utils/logger');
const { openDatabase } = require('./db/connection');
const { migrate } = require('./db/schema');
const { createCompetidoresRepository } = require('./repositories/competidores.repository');
const { createEventManagerClient } = require('./clients/event-manager.client');
const { createEventService } = require('./services/event.service');
const { createCompetidoresService } = require('./services/competidores.service');
const { createCompetidoresController } = require('./controllers/competidores.controller');
const { createErrorMiddleware } = require('./middleware/error.middleware');
const { createRequestLogger } = require('./middleware/request-context.middleware');
const { createApp } = require('./app');

const config = loadConfig();
const logger = createLogger({ level: config.logLevel, context: 'server' });

const db = openDatabase(config.dbPath);
migrate(db);

const repository = createCompetidoresRepository(db);
const eventManagerClient = createEventManagerClient({
  url: config.eventManagerUrl,
  logger: logger.child('event-manager'),
});
const eventService = createEventService({ client: eventManagerClient });
const competidoresService = createCompetidoresService({ repository, eventService });
const competidoresController = createCompetidoresController({
  service: competidoresService,
});

const app = createApp({
  controller: competidoresController,
  errorMiddleware: createErrorMiddleware({ logger: logger.child('http') }),
  requestLogger: createRequestLogger({ logger: logger.child('http') }),
});

const server = app.listen(config.port, () => {
  logger.info('servidor iniciado', {
    port: config.port,
    eventManagerUrl: config.eventManagerUrl,
    dbPath: config.dbPath,
  });
});

function shutdown(signal) {
  logger.info('apagando servidor', { signal });
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
