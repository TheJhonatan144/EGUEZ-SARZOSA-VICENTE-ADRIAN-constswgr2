const { randomUUID } = require('node:crypto');

/**
 * Asigna un requestId y registra el inicio y el fin de cada petición HTTP.
 */
function createRequestLogger({ logger }) {
  return function requestLogger(req, res, next) {
    const requestId = randomUUID();
    req.id = requestId;
    const startedAt = process.hrtime.bigint();

    logger.debug('petición recibida', {
      requestId,
      method: req.method,
      path: req.originalUrl,
    });

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const level =
        res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

      logger[level]('petición completada', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(durationMs),
      });
    });

    next();
  };
}

module.exports = { createRequestLogger };
