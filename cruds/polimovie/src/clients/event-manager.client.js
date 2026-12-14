const { createLogger } = require('../utils/logger');

const DEFAULT_URL = process.env.EVENT_MANAGER_URL || 'http://localhost:3000';
const SOURCE_NAME = 'crud-polimovie';
const ENTITY_NAME = 'movie';
const TIMEOUT_MS = 2500;

function createEventManagerClient({
  baseUrl = DEFAULT_URL,
  fetchFn = fetch,
  logger = createLogger('EventManagerClient'),
} = {}) {
  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetchFn(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function emitEvent({ action, title, description, payload }) {
    const body = {
      source: SOURCE_NAME,
      entity: ENTITY_NAME,
      action,
      title,
      description,
      payload,
    };

    try {
      logger.debug('Emitiendo evento al EPN Event Manager', { action, title });
      const res = await fetchWithTimeout(`${baseUrl}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        logger.warn('EPN Event Manager devolvio error HTTP', {
          status: res.status,
        });
        return {
          synced: false,
          status: res.status,
          error: `EPN Event Manager respondió con estado HTTP ${res.status}`,
        };
      }

      const data = await res.json();
      return { synced: Boolean(data.ok !== false), data };
    } catch (err) {
      logger.warn('EPN Event Manager inaccesible al emitir evento', {
        error: err.message,
      });
      return {
        synced: false,
        offline: true,
        error: `EPN Event Manager está apagado o inaccesible en ${baseUrl} (${err.name === 'AbortError' ? 'tiempo de espera agotado' : err.message})`,
      };
    }
  }

  async function fetchLogsAndStats(filterSource = '') {
    try {
      const eventsUrl = filterSource
        ? `${baseUrl}/events/source/${encodeURIComponent(filterSource)}`
        : `${baseUrl}/events`;

      const [healthRes, eventsRes, statsRes] = await Promise.all([
        fetchWithTimeout(`${baseUrl}/health`),
        fetchWithTimeout(eventsUrl),
        fetchWithTimeout(`${baseUrl}/stats`),
      ]);

      if (!healthRes.ok || !eventsRes.ok || !statsRes.ok) {
        return {
          online: false,
          url: baseUrl,
          error: `Error al consultar EPN Event Manager (HTTP ${healthRes.status}/${eventsRes.status}/${statsRes.status})`,
        };
      }

      const [health, events, stats] = await Promise.all([
        healthRes.json(),
        eventsRes.json(),
        statsRes.json(),
      ]);

      return {
        online: true,
        url: baseUrl,
        health,
        stats,
        events: Array.isArray(events) ? events : [],
      };
    } catch (err) {
      logger.warn('Fallo al consultar logs en EPN Event Manager', {
        error: err.message,
      });
      return {
        online: false,
        url: baseUrl,
        error: `No se pudo conectar con EPN Event Manager en ${baseUrl}. Verifica que el servidor esté encendido.`,
        detail: err.name === 'AbortError' ? 'Timeout' : err.message,
      };
    }
  }

  return {
    EVENT_MANAGER_URL: baseUrl,
    SOURCE_NAME,
    emitEvent,
    fetchLogsAndStats,
  };
}

module.exports = {
  createEventManagerClient,
};
