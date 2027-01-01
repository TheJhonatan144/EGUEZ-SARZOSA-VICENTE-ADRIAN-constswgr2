const { EVENT_MANAGER } = require('../config/constants');

/**
 * Cliente HTTP del epn-event-manager. Solo sabe enviar un evento ya construido.
 * Nunca lanza hacia el caller: registra el fallo y devuelve false.
 */
function createEventManagerClient(options) {
  const url = options.url;
  const logger = options.logger;
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs || EVENT_MANAGER.TIMEOUT_MS;

  async function send(event) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        logger.warn('el event-manager respondió con error', {
          action: event.action,
          status: response.status,
          detail: detail.slice(0, EVENT_MANAGER.DETAIL_MAX_LENGTH),
        });
        return false;
      }

      logger.info('evento enviado al event-manager', { action: event.action });
      return true;
    } catch (error) {
      const reason =
        error.name === 'AbortError' ? `timeout de ${timeoutMs}ms` : error.message;
      logger.warn('no se pudo notificar al event-manager', {
        action: event.action,
        reason,
      });
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  function emit(event) {
    return send(event);
  }

  return { send, emit };
}

module.exports = { createEventManagerClient };
