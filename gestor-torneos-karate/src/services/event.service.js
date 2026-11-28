const { eventManagerUrl } = require('../config');

const SOURCE = 'gestor-torneos-karate';
const ENTITY = 'Competidor';
const TIMEOUT_MS = 3000;

async function postEvent(event) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(eventManagerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: SOURCE,
        entity: ENTITY,
        action: event.action,
        title: event.title,
        description: event.description,
        payload: event.payload,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.warn(
        `[event-manager] ${event.action} respondió ${response.status}: ${detail.slice(0, 300)}`,
      );
    }
  } catch (error) {
    const reason = error.name === 'AbortError' ? 'timeout de 3s' : error.message;
    console.warn(`[event-manager] no se pudo notificar ${event.action}: ${reason}`);
  } finally {
    clearTimeout(timeout);
  }
}

function emitEvent(event) {
  postEvent(event).catch((error) => {
    console.warn(`[event-manager] error inesperado: ${error.message}`);
  });
}

module.exports = { emitEvent };
