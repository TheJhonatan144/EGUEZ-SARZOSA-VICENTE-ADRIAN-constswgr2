// Logger estructurado: cada linea es un JSON con nivel, fecha, contexto y mensaje.
// Niveles soportados (de menor a mayor): DEBUG, INFO, WARN, ERROR.

export const NIVELES = Object.freeze({ DEBUG: 10, INFO: 20, WARN: 30, ERROR: 40 });

const NIVEL_POR_DEFECTO = 'INFO';

function resolverNivel(nombre) {
  const normalizado = String(nombre ?? '').toUpperCase();
  return NIVELES[normalizado] ? normalizado : NIVEL_POR_DEFECTO;
}

function escribirEnConsola(nivel, linea) {
  if (nivel === 'ERROR') console.error(linea);
  else if (nivel === 'WARN') console.warn(linea);
  else console.log(linea);
}

/**
 * Crea un logger con un contexto fijo (por ejemplo, el nombre del modulo).
 * @param {object} [opciones]
 * @param {string} [opciones.contexto] modulo que emite el log
 * @param {string} [opciones.nivel] nivel minimo a registrar
 * @param {(nivel: string, linea: string) => void} [opciones.salida] destino de las lineas
 * @param {() => Date} [opciones.reloj] fuente de la fecha (inyectable en pruebas)
 */
export function createLogger({
  contexto = 'app',
  nivel = process.env.LOG_LEVEL,
  salida = escribirEnConsola,
  reloj = () => new Date(),
} = {}) {
  const nivelMinimo = NIVELES[resolverNivel(nivel)];

  const registrar = (nombreNivel) => (mensaje, datos = {}) => {
    if (NIVELES[nombreNivel] < nivelMinimo) return;
    const entrada = {
      timestamp: reloj().toISOString(),
      level: nombreNivel,
      context: contexto,
      message: mensaje,
      ...datos,
    };
    salida(nombreNivel, JSON.stringify(entrada));
  };

  return {
    debug: registrar('DEBUG'),
    info: registrar('INFO'),
    warn: registrar('WARN'),
    error: registrar('ERROR'),
    child: (subcontexto) =>
      createLogger({ contexto: `${contexto}:${subcontexto}`, nivel, salida, reloj }),
  };
}
