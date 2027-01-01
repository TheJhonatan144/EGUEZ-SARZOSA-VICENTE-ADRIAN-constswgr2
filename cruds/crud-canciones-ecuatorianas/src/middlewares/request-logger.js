/** Registra cada peticion HTTP con su duracion (nivel DEBUG para no saturar). */
export function createRequestLogger({ logger, ahora = Date.now }) {
  return (req, res, next) => {
    const inicio = ahora();
    res.on('finish', () => {
      logger.debug('Peticion HTTP', {
        metodo: req.method,
        ruta: req.originalUrl,
        status: res.statusCode,
        duracionMs: ahora() - inicio,
      });
    });
    next();
  };
}
