// Publicador ASINCRONO de eventos hacia el EPN Event Manager.
//
//  - El CRUD NO espera al Event Manager: publish() solo encola y retorna (fire-and-forget).
//  - Un worker en segundo plano vacia la cola y hace POST /events.
//  - Si el hub esta caido o tarda, el evento se reintenta con espera creciente
//    (backoff exponencial con tope). No se pierde: espera hasta que el hub vuelva.
//  - Solo si el hub RECHAZA el evento (HTTP 4xx u ok:false) se marca como fallido.
import { EVENT_SOURCE, PUBLICADOR } from '../config/constants.js';

const HTTP_CLIENT_ERROR_MIN = 400;
const HTTP_SERVER_ERROR_MIN = 500;

class EnvioError extends Error {
  constructor(mensaje, permanente) {
    super(mensaje);
    this.permanente = permanente;
  }
}

/** Calcula la espera antes del siguiente intento: 1s, 2s, 4s, 8s, 10s, 10s... */
export function calcularEspera(intentos, { base = PUBLICADOR.ESPERA_BASE_MS, max = PUBLICADOR.ESPERA_MAX_MS } = {}) {
  return Math.min(base * 2 ** (intentos - 1), max);
}

/** Hace el POST al hub y lanza EnvioError si el hub no acepta el evento. */
export async function enviarAlHub(evento, { hubUrl, fetchFn, timeoutMs }) {
  const respuesta = await fetchFn(`${hubUrl}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(evento),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!respuesta.ok) {
    const esRechazo = respuesta.status >= HTTP_CLIENT_ERROR_MIN && respuesta.status < HTTP_SERVER_ERROR_MIN;
    throw new EnvioError(`HTTP ${respuesta.status}`, esRechazo);
  }
  const cuerpo = await respuesta.json().catch(() => ({}));
  if (cuerpo.ok === false) throw new EnvioError('el hub rechazo el evento', true);
}

export class EventPublisher {
  /** Todas las dependencias externas son inyectables para poder probarlo. */
  constructor({
    hubUrl,
    logger,
    fetchFn = globalThis.fetch,
    programar = setTimeout,
    enSegundoPlano = setImmediate,
    ahora = Date.now,
    timeoutMs = PUBLICADOR.TIMEOUT_MS,
    historialMax = PUBLICADOR.HISTORIAL_MAX,
  }) {
    this.conexion = { hubUrl, fetchFn, timeoutMs };
    this.logger = logger;
    this.reloj = { programar, enSegundoPlano, ahora };
    this.historialMax = historialMax;
    this.cola = [];
    this.historial = [];
    this.stats = { encolados: 0, enviados: 0, reintentos: 0, fallidos: 0 };
    this.trabajando = false;
    this.reintentoProgramado = null;
    this.procesarCola = this.procesarCola.bind(this);
  }

  /**
   * Encola un evento y retorna de inmediato. No bloquea la respuesta HTTP.
   * @param {{action: 'CREATE'|'UPDATE'|'DELETE'|'QUERY', entity: string, title: string, description: string, payload: object}} datos
   */
  publish({ action, entity, title, description, payload }) {
    const evento = { source: EVENT_SOURCE, entity, action, title, description, payload };
    this.cola.push({ evento, intentos: 0, encoladoEn: this.reloj.ahora() });
    this.stats.encolados++;
    this.logger.debug('Evento encolado', { action, title, enCola: this.cola.length });
    if (!this.reintentoProgramado) this.reloj.enSegundoPlano(this.procesarCola);
  }

  /** Procesa la cola en orden. Retorna una promesa para facilitar las pruebas. */
  async procesarCola() {
    this.reintentoProgramado = null;
    if (this.trabajando) return;
    this.trabajando = true;
    try {
      let continuar = true;
      while (continuar && this.cola.length > 0) {
        continuar = await this.procesarPrimero();
      }
    } finally {
      this.trabajando = false;
    }
  }

  /** Intenta enviar el primer evento. Retorna false si hay que esperar un reintento. */
  async procesarPrimero() {
    const item = this.cola[0];
    try {
      await enviarAlHub(item.evento, this.conexion);
      this.marcarEnviado(item);
      return true;
    } catch (error) {
      item.intentos++;
      if (error.permanente) {
        this.marcarFallido(item, error);
        return true;
      }
      this.programarReintento(item, error);
      return false;
    }
  }

  marcarEnviado(item) {
    this.cola.shift();
    item.intentos++;
    this.stats.enviados++;
    this.registrar(item, 'enviado');
    this.logger.info('Evento enviado al hub', {
      action: item.evento.action,
      intentos: item.intentos,
      latenciaMs: this.reloj.ahora() - item.encoladoEn,
    });
  }

  marcarFallido(item, error) {
    this.cola.shift();
    this.stats.fallidos++;
    this.registrar(item, 'fallido', error.message);
    this.logger.error('El hub rechazo el evento', {
      action: item.evento.action,
      intentos: item.intentos,
      causa: error.message,
    });
  }

  programarReintento(item, error) {
    this.stats.reintentos++;
    const espera = calcularEspera(item.intentos);
    this.logger.warn('Hub no disponible; se reintentara el envio', {
      action: item.evento.action,
      intento: item.intentos,
      esperaMs: espera,
      causa: error.message,
    });
    this.reintentoProgramado = this.reloj.programar(this.procesarCola, espera);
  }

  registrar(item, resultado, error = null) {
    this.historial.unshift({
      action: item.evento.action,
      title: item.evento.title,
      estado: resultado,
      intentos: item.intentos,
      error,
      hora: new Date(this.reloj.ahora()).toISOString(),
    });
    this.historial.length = Math.min(this.historial.length, this.historialMax);
  }

  estado() {
    return {
      hub: this.conexion.hubUrl,
      enCola: this.cola.length,
      hubCaido: this.reintentoProgramado !== null,
      ...this.stats,
      ultimos: [...this.historial],
    };
  }
}

export function createEventPublisher(opciones) {
  return new EventPublisher(opciones);
}
