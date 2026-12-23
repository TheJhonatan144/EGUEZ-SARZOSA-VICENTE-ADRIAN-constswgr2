// Lectura de recursos del EPN Event Manager para el panel de la UI.
import { HUB_PROXY_TIMEOUT_MS, HUB_RECURSOS, HTTP } from '../config/constants.js';
import { AppError, NotFoundError } from '../utils/errors.js';

export function createHubService({ hubUrl, logger, fetchFn = globalThis.fetch, timeoutMs = HUB_PROXY_TIMEOUT_MS }) {
  return {
    /** Devuelve { status, cuerpo } del recurso pedido en el hub. */
    async obtenerRecurso(nombre) {
      if (!Object.hasOwn(HUB_RECURSOS, nombre)) throw new NotFoundError('recurso desconocido');
      const ruta = HUB_RECURSOS[nombre];
      try {
        const respuesta = await fetchFn(hubUrl + ruta, { signal: AbortSignal.timeout(timeoutMs) });
        return { status: respuesta.status, cuerpo: await respuesta.json() };
      } catch (error) {
        logger.warn('No se pudo consultar el Event Manager', { recurso: nombre, causa: error.message });
        throw new AppError('Event Manager no disponible', HTTP.SERVICE_UNAVAILABLE);
      }
    },
  };
}
