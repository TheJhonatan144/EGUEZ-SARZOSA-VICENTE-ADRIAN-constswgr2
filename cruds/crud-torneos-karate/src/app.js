const path = require('node:path');
const express = require('express');
const { BODY_LIMIT, CORS } = require('./config/constants');
const { createCompetidoresRoutes } = require('./routes/competidores.routes');

function createApp({ controller, errorMiddleware, requestLogger }) {
  const app = express();

  app.disable('x-powered-by');

  // Permite consumir la API desde otro puerto (por ejemplo un servidor estático).
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', CORS.METHODS);
    res.setHeader('Access-Control-Allow-Headers', CORS.HEADERS);
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.use(requestLogger);
  app.use(express.json({ limit: BODY_LIMIT }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/competidores', createCompetidoresRoutes({ controller }));

  // Dashboard web servido por el mismo Express: un solo puerto, sin problemas de CORS.
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use(errorMiddleware.notFound);
  app.use(errorMiddleware.errorHandler);

  return app;
}

module.exports = { createApp };
