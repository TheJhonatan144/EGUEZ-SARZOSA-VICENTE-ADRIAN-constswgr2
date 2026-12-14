const { CORS_HEADERS, PORT } = require('./config/constants');
const { createEventManagerClient } = require('./clients/event-manager.client');
const { createMoviesRepository } = require('./repositories/movies.repository');
const { createMoviesService } = require('./services/movies.service');
const { createMoviesController } = require('./controllers/movies.controller');
const { sendJson, serveStatic } = require('./utils/http');
const { createLogger } = require('./utils/logger');

function createApp(overrides = {}) {
  const logger = overrides.logger || createLogger('PoliMovieApp');
  const moviesRepository =
    overrides.moviesRepository || createMoviesRepository();
  const eventManagerClient =
    overrides.eventManagerClient || createEventManagerClient();
  const moviesService =
    overrides.moviesService ||
    createMoviesService({ moviesRepository, eventManagerClient });
  const moviesController =
    overrides.moviesController ||
    createMoviesController({ moviesService, eventManagerClient });

  async function requestHandler(req, res) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    const url = new URL(req.url, `http://localhost:${PORT}`);
    try {
      const handled = await moviesController.handleRequest(req, res, url);
      if (!handled) {
        serveStatic(url.pathname, res);
      }
    } catch (err) {
      const status = err.statusCode || 400;
      logger.warn('Error manejando peticion HTTP', {
        method: req.method,
        path: url.pathname,
        error: err.message,
      });
      sendJson(res, status, { error: err.message || 'Error en la solicitud' });
    }
  }

  return {
    requestHandler,
    eventManagerClient,
    moviesService,
  };
}

module.exports = { createApp };
