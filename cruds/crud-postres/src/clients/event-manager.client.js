const {
  HUB_BASE_URL,
  HUB_TIMEOUT_MS,
  EVENT_SOURCE,
  EVENT_ENTITY,
} = require('../config/constants');
const { createLogger } = require('../utils/logger');

class EventManagerClient {
  constructor({
    baseUrl = HUB_BASE_URL,
    timeoutMs = HUB_TIMEOUT_MS,
    fetchImpl = fetch,
    logger = createLogger('EventManagerClient'),
  } = {}) {
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
    this.logger = logger;
  }

  buildEventDto(action, title, description, payload) {
    return {
      source: EVENT_SOURCE,
      entity: EVENT_ENTITY,
      action: String(action).toUpperCase(),
      title,
      description,
      payload,
    };
  }

  async emitEvent({ action, title, description, payload }) {
    const eventDto = this.buildEventDto(action, title, description, payload);
    this.logger.debug('Emitiendo evento al Hub', eventDto);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventDto),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        this.logger.warn('El Hub respondio con error HTTP', { status: response.status });
        return { delivered: false, status: response.status, error: `HTTP ${response.status}`, eventDto };
      }

      this.logger.info('Evento entregado al Hub', { action: eventDto.action, title });
      return { delivered: true, status: response.status, eventDto };
    } catch (error) {
      this.logger.warn('No se pudo conectar con epn-event-manager', { reason: error.message });
      return { delivered: false, status: null, error: error.message, eventDto };
    }
  }

  async checkHealth() {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return { online: response.ok, status: response.status };
    } catch (error) {
      this.logger.warn('Chequeo de salud del Hub fallido', { reason: error.message });
      return { online: false, status: null, error: error.message };
    }
  }
}

module.exports = { EventManagerClient };
