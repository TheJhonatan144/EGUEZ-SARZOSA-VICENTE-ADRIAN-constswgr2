import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLogger } from '../src/utils/logger.js';

/** Logger que guarda las lineas en memoria en vez de imprimirlas. */
export function crearLoggerDePrueba() {
  const lineas = [];
  const logger = createLogger({
    contexto: 'test',
    nivel: 'DEBUG',
    salida: (_nivel, linea) => lineas.push(JSON.parse(linea)),
  });
  return { logger, lineas };
}

/** Publicador falso que solo recuerda los eventos recibidos. */
export function crearPublicadorFalso() {
  const eventos = [];
  return {
    eventos,
    publish: (evento) => eventos.push(evento),
    estado: () => ({ enCola: 0, publicados: eventos.length }),
  };
}

/** Carpeta temporal para un archivo de datos aislado por prueba. */
export async function crearCarpetaTemporal() {
  const carpeta = await mkdtemp(join(tmpdir(), 'crud-canciones-'));
  return { ruta: join(carpeta, 'canciones.json'), limpiar: () => rm(carpeta, { recursive: true, force: true }) };
}

/** Respuesta minima compatible con fetch. */
export function respuesta(status, cuerpo) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (cuerpo instanceof Error) throw cuerpo;
      return cuerpo;
    },
  };
}
