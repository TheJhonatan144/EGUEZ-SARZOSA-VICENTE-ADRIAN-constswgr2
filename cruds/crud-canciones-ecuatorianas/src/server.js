// Punto de entrada: lee la configuracion, crea las dependencias reales y levanta el servidor.
import { createApp } from './app.js';
import { DEFAULT_HUB_URL, DEFAULT_PORT } from './config/constants.js';
import { createCancionRepository } from './repositories/cancion.repository.js';
import { createEventPublisher } from './services/event-publisher.service.js';
import { createHubService } from './services/hub.service.js';
import { createLogger } from './utils/logger.js';

const port = Number(process.env.PORT ?? DEFAULT_PORT);
const hubUrl = process.env.HUB_URL ?? DEFAULT_HUB_URL;
const logger = createLogger({ contexto: 'crud-canciones' });

const app = createApp({
  repository: createCancionRepository({ logger: logger.child('repositorio') }),
  publisher: createEventPublisher({ hubUrl, logger: logger.child('eventos') }),
  hubService: createHubService({ hubUrl, logger: logger.child('hub') }),
  logger,
});

app.listen(port, () => {
  logger.info('CRUD Canciones Ecuatorianas iniciado', { url: `http://localhost:${port}`, hubUrl });
});
