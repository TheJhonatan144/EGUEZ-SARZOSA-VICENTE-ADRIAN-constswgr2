import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEventPublisher, calcularEspera } from '../src/services/event-publisher.service.js';
import { crearLoggerDePrueba, respuesta } from './helpers.js';

const EVENTO = { action: 'CREATE', entity: 'cancion', title: 'Cancion creada', description: 'd', payload: { id: 1 } };

/** Arma un publicador con fetch y temporizadores controlados por la prueba. */
function armar(respuestas, opciones = {}) {
  const llamadas = [];
  const pendientesInmediatos = [];
  const reintentos = [];
  const { logger, lineas } = crearLoggerDePrueba();
  const publisher = createEventPublisher({
    hubUrl: 'http://hub',
    logger,
    fetchFn: async (url, init) => {
      llamadas.push({ url, cuerpo: JSON.parse(init.body) });
      const siguiente = respuestas.shift();
      if (siguiente instanceof Error) throw siguiente;
      return siguiente;
    },
    enSegundoPlano: (fn) => pendientesInmediatos.push(fn),
    programar: (fn, ms) => {
      reintentos.push(ms);
      return { fn, ms };
    },
    ahora: () => 1000,
    ...opciones,
  });
  return { publisher, llamadas, pendientesInmediatos, reintentos, lineas };
}

test('calcularEspera crece exponencialmente con un tope', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => calcularEspera(n)), [1000, 2000, 4000, 8000, 10000, 10000]);
});

test('publish encola sin enviar y programa el worker en segundo plano', () => {
  const { publisher, llamadas, pendientesInmediatos } = armar([]);
  publisher.publish(EVENTO);
  assert.equal(llamadas.length, 0);
  assert.equal(pendientesInmediatos.length, 1);
  assert.equal(publisher.estado().enCola, 1);
  assert.equal(publisher.estado().encolados, 1);
});

test('envia el evento con source y lo marca como enviado', async () => {
  const { publisher, llamadas, lineas } = armar([respuesta(201, { ok: true })]);
  publisher.publish(EVENTO);
  await publisher.procesarCola();
  assert.equal(llamadas[0].url, 'http://hub/events');
  assert.deepEqual(llamadas[0].cuerpo, { source: 'crud-canciones-ecuatorianas', ...EVENTO });
  const estado = publisher.estado();
  assert.equal(estado.enviados, 1);
  assert.equal(estado.enCola, 0);
  assert.equal(estado.ultimos[0].estado, 'enviado');
  assert.equal(estado.ultimos[0].intentos, 1);
  assert.ok(lineas.some((l) => l.level === 'INFO' && l.message === 'Evento enviado al hub'));
});

test('si el hub esta caido reintenta con backoff y luego envia', async () => {
  const { publisher, reintentos, lineas } = armar([new Error('ECONNREFUSED'), respuesta(500, {}), respuesta(200, {})]);
  publisher.publish(EVENTO);
  await publisher.procesarCola();
  assert.deepEqual(reintentos, [1000]);
  assert.equal(publisher.estado().hubCaido, true);
  assert.ok(lineas.some((l) => l.level === 'WARN'));

  await publisher.procesarCola();
  assert.deepEqual(reintentos, [1000, 2000]);

  await publisher.procesarCola();
  const estado = publisher.estado();
  assert.equal(estado.enviados, 1);
  assert.equal(estado.reintentos, 2);
  assert.equal(estado.hubCaido, false);
  assert.equal(estado.ultimos[0].intentos, 3);
});

test('mientras hay un reintento programado no agenda otro worker', async () => {
  const { publisher, pendientesInmediatos } = armar([new Error('caido')]);
  publisher.publish(EVENTO);
  await publisher.procesarCola();
  publisher.publish(EVENTO);
  assert.equal(pendientesInmediatos.length, 1);
  assert.equal(publisher.estado().enCola, 2);
});

test('un rechazo 4xx se marca como fallido y sigue con el siguiente', async () => {
  const { publisher, lineas } = armar([respuesta(400, {}), respuesta(201, {})]);
  publisher.publish(EVENTO);
  publisher.publish({ ...EVENTO, action: 'DELETE' });
  await publisher.procesarCola();
  const estado = publisher.estado();
  assert.equal(estado.fallidos, 1);
  assert.equal(estado.enviados, 1);
  assert.deepEqual(estado.ultimos.map((u) => u.estado), ['enviado', 'fallido']);
  assert.equal(estado.ultimos[1].error, 'HTTP 400');
  assert.ok(lineas.some((l) => l.level === 'ERROR'));
});

test('ok:false del hub cuenta como rechazo permanente', async () => {
  const { publisher } = armar([respuesta(200, { ok: false })]);
  publisher.publish(EVENTO);
  await publisher.procesarCola();
  assert.equal(publisher.estado().ultimos[0].error, 'el hub rechazo el evento');
});

test('una respuesta sin JSON valido se considera enviada', async () => {
  const { publisher } = armar([respuesta(204, new SyntaxError('vacio'))]);
  publisher.publish(EVENTO);
  await publisher.procesarCola();
  assert.equal(publisher.estado().enviados, 1);
});

test('no procesa dos veces en paralelo', async () => {
  let liberar;
  const bloqueo = new Promise((r) => (liberar = r));
  const { publisher, llamadas } = armar([], {
    fetchFn: async (url) => {
      llamadas.push(url);
      await bloqueo;
      return respuesta(201, {});
    },
  });
  publisher.publish(EVENTO);
  const primera = publisher.procesarCola();
  await publisher.procesarCola();
  liberar();
  await primera;
  assert.equal(llamadas.length, 1);
});

test('el historial se limita al maximo configurado', async () => {
  const { publisher } = armar([respuesta(201, {}), respuesta(201, {}), respuesta(201, {})], { historialMax: 2 });
  publisher.publish(EVENTO);
  publisher.publish(EVENTO);
  publisher.publish(EVENTO);
  await publisher.procesarCola();
  assert.equal(publisher.estado().ultimos.length, 2);
});

test('usa los temporizadores reales por defecto', async () => {
  const { logger } = crearLoggerDePrueba();
  let resolver;
  const enviado = new Promise((r) => (resolver = r));
  const publisher = createEventPublisher({
    hubUrl: 'http://hub',
    logger,
    fetchFn: async () => {
      resolver();
      return respuesta(201, {});
    },
  });
  publisher.publish(EVENTO);
  await enviado;
});
