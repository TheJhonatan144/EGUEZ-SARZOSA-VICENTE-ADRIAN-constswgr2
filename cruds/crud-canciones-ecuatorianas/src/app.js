// Composicion de la aplicacion: arma las capas e inyecta dependencias.
import express from 'express';
import { fileURLToPath } from 'node:url';
import { JSON_BODY_LIMIT } from './config/constants.js';
import { createCancionController } from './controllers/cancion.controller.js';
import { createMonitoreoController } from './controllers/monitoreo.controller.js';
import { createErrorHandler } from './middlewares/error-handler.js';
import { createRequestLogger } from './middlewares/request-logger.js';
import { createRouter } from './routes/index.js';
import { createCancionService } from './services/cancion.service.js';

const CARPETA_PUBLICA = fileURLToPath(new URL('../public', import.meta.url));

/**
 * @param {object} deps
 * @param {object} deps.repository repositorio de canciones
 * @param {object} deps.publisher publicador de eventos
 * @param {object} deps.hubService cliente de lectura del hub
 * @param {object} deps.logger logger estructurado
 */
export function createApp({ repository, publisher, hubService, logger }) {
  const cancionService = createCancionService({
    repository,
    publisher,
    logger: logger.child('servicio'),
  });

  const app = express();
  app.use(createRequestLogger({ logger: logger.child('http') }));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(express.static(CARPETA_PUBLICA));
  app.use(
    '/api',
    createRouter({
      cancionController: createCancionController({ cancionService }),
      monitoreoController: createMonitoreoController({ publisher, hubService }),
    }),
  );
  app.use(createErrorHandler({ logger: logger.child('errores') }));
  return app;
}
