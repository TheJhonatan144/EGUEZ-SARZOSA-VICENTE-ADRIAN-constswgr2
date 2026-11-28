function notFound(req, res) {
  return res.status(404).json({
    error: {
      code: 'RUTA_NO_ENCONTRADA',
      message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
    },
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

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

  console.error('[error]', err);
  return res.status(500).json({
    error: {
      code: 'ERROR_INTERNO',
      message: 'Error interno del servidor',
    },
  });
}

module.exports = { notFound, errorHandler };
