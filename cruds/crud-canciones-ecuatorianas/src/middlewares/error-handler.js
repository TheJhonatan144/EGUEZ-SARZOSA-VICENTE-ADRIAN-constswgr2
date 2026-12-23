import { HTTP } from '../config/constants.js';
import { AppError, ValidationError } from '../utils/errors.js';

const JSON_INVALIDO = 'entity.parse.failed';

/** Middleware final: convierte cualquier error en una respuesta JSON coherente. */
export function createErrorHandler({ logger }) {
  return (error, req, res, _next) => {
    if (error instanceof ValidationError) {
      logger.warn('Peticion con datos invalidos', { ruta: req.originalUrl, errores: error.errores });
      return res.status(error.status).json({ errores: error.errores });
    }
    if (error instanceof AppError) {
      logger.warn(error.message, { ruta: req.originalUrl, status: error.status });
      return res.status(error.status).json({ error: error.message });
    }
    if (error.type === JSON_INVALIDO) {
      logger.warn('JSON invalido en la peticion', { ruta: req.originalUrl });
      return res.status(HTTP.BAD_REQUEST).json({ error: 'JSON invalido' });
    }
    logger.error('Error no controlado', { ruta: req.originalUrl, causa: error.message, stack: error.stack });
    return res.status(error.status ?? HTTP.INTERNAL_ERROR).json({ error: 'error interno' });
  };
}
