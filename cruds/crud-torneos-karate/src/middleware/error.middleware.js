const { AppError } = require('../domain/errors');

function createErrorMiddleware({ logger }) {
  function notFound(req, res) {
    return res.status(404).json({
      error: {
        code: 'RUTA_NO_ENCONTRADA',
        message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
      },
    });
  }

  function handleBodyParserError(err, res) {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: {
          code: 'JSON_INVALIDO',
          message: 'El cuerpo de la petición no es JSON válido',
        },
      });
    }

    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        error: {
          code: 'PAYLOAD_DEMASIADO_GRANDE',
          message: 'El cuerpo de la petición supera el límite de 100 KB',
        },
      });
    }

    return null;
  }

  function handleAppError(err, req, res) {
    const level = err.status >= 500 ? 'error' : 'warn';
    logger[level]('error de aplicación', {
      requestId: req.id,
      code: err.code,
      status: err.status,
      details: err.details,
    });

    const error = { code: err.code, message: err.message };
    if (err.details !== undefined) {
      error.details = err.details;
    }
    return res.status(err.status).json({ error });
  }

  function errorHandler(err, req, res, next) {
    if (res.headersSent) {
      return next(err);
    }

    const bodyParserResponse = handleBodyParserError(err, res);
    if (bodyParserResponse) {
      return bodyParserResponse;
    }

    if (err instanceof AppError) {
      return handleAppError(err, req, res);
    }

    logger.error('excepción no controlada', {
      requestId: req.id,
      message: err.message,
      stack: err.stack,
    });

    return res.status(500).json({
      error: {
        code: 'ERROR_INTERNO',
        message: 'Error interno del servidor',
      },
    });
  }

  return { notFound, errorHandler };
}

module.exports = { createErrorMiddleware };
