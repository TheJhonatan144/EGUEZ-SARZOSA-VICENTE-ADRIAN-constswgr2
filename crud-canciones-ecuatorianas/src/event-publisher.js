// Publicador ASINCRONO de eventos hacia el EPN Event Manager.
//
// Idea clave para el video:
//  - El CRUD NO espera al Event Manager. publish() solo mete el evento en una
//    cola en memoria y retorna al instante (fire-and-forget).
//  - Un "worker" en segundo plano vacia la cola y hace POST /events.
//  - Si el hub esta caido o tarda, el evento se reintenta con espera creciente
//    (backoff, maximo 10 s). Nunca se pierde: espera hasta que el hub vuelva.
//  - Solo si el hub RECHAZA el evento (HTTP 4xx) se marca como fallido.
//  - El usuario del CRUD nunca ve ese error ni esa demora.

const HUB_URL = process.env.HUB_URL ?? 'http://localhost:3000';
const SOURCE = 'crud-canciones-ecuatorianas';
const ESPERA_MAX_MS = 10000;
const TIMEOUT_MS = 3000;

const cola = [];
const historial = []; // ultimos eventos procesados (para el panel de la UI)
const stats = { encolados: 0, enviados: 0, reintentos: 0, fallidos: 0 };
let trabajando = false;
let reintentoProgramado = null; // timer del proximo reintento

const log = (...args) =>
  console.log(`[eventos ${new Date().toLocaleTimeString()}]`, ...args);

/**
 * Encola un evento y retorna de inmediato. No bloquea la respuesta HTTP.
 * @param {'CREATE'|'UPDATE'|'DELETE'|'QUERY'} action
 */
export function publish(action, entity, title, description, payload) {
  const evento = {
    source: SOURCE,
    entity,
    action,
    title,
    description,
    payload,
  };
  cola.push({ evento, intentos: 0, encoladoEn: Date.now() });
  stats.encolados++;
  log(`encolado ${action} -> "${title}" (en cola: ${cola.length})`);
  // Se programa el envio para "despues" sin await: el CRUD sigue su camino.
  if (!reintentoProgramado) setImmediate(procesarCola);
}

async function procesarCola() {
  reintentoProgramado = null;
  if (trabajando) return;
  trabajando = true;
  try {
    while (cola.length > 0) {
      const item = cola[0];
      try {
        await enviar(item.evento);
        cola.shift();
        stats.enviados++;
        registrar(item, 'enviado');
        log(`enviado ${item.evento.action} en ${Date.now() - item.encoladoEn} ms`);
      } catch (err) {
        item.intentos++;
        if (err.permanente) {
          cola.shift();
          stats.fallidos++;
          registrar(item, 'fallido', err.message);
          log(`FALLIDO ${item.evento.action} tras ${item.intentos} intentos: ${err.message}`);
          continue;
        }
        stats.reintentos++;
        const espera = Math.min(1000 * 2 ** (item.intentos - 1), ESPERA_MAX_MS); // 1s,2s,4s,8s,10s...
        log(`hub no disponible (${err.message}); reintento ${item.intentos} en ${espera} ms`);
        reintentoProgramado = setTimeout(procesarCola, espera);
        return; // se libera el worker; el timeout lo reanuda
      }
    }
  } finally {
    trabajando = false;
  }
}

async function enviar(evento) {
  const res = await fetch(`${HUB_URL}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(evento),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.permanente = res.status >= 400 && res.status < 500; // 4xx: no tiene sentido reintentar
    throw err;
  }
  const body = await res.json().catch(() => ({}));
  if (body.ok === false) {
    const err = new Error('el hub rechazo el evento');
    err.permanente = true;
    throw err;
  }
}

function registrar(item, estado, error) {
  historial.unshift({
    action: item.evento.action,
    title: item.evento.title,
    estado,
    intentos: item.intentos + (estado === 'enviado' ? 1 : 0),
    error: error ?? null,
    hora: new Date().toISOString(),
  });
  historial.length = Math.min(historial.length, 20);
}

export function estado() {
  return {
    hub: HUB_URL,
    enCola: cola.length,
    hubCaido: reintentoProgramado !== null,
    ...stats,
    ultimos: historial,
  };
}

export { HUB_URL };
