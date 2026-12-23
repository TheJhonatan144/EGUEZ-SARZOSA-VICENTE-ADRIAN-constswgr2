import { GENEROS, LIMITES } from '../config/constants.js';
import { ValidationError } from '../utils/errors.js';

const CAMPOS_TEXTO = [
  { campo: 'titulo', max: LIMITES.TITULO_MAX },
  { campo: 'artista', max: LIMITES.ARTISTA_MAX },
  { campo: 'genero', max: LIMITES.GENERO_MAX },
];

function validarTexto(body, { campo, max }, parcial) {
  const valor = body?.[campo];
  if (valor === undefined && parcial) return { omitido: true };
  if (typeof valor !== 'string' || valor.trim() === '') return { error: `${campo} es obligatorio` };
  const limpio = valor.trim();
  if (limpio.length > max) return { error: `${campo} admite maximo ${max} caracteres` };
  return { valor: limpio };
}

function validarAnio(body, parcial, anioActual) {
  if (body?.anio === undefined && parcial) return { omitido: true };
  const anio = Number(body?.anio);
  const esValido = Number.isInteger(anio) && anio >= LIMITES.ANIO_MIN && anio <= anioActual;
  return esValido ? { valor: anio } : { error: 'anio debe ser un entero valido' };
}

function validarCamposTexto(body, parcial, errores, datos) {
  for (const regla of CAMPOS_TEXTO) {
    const resultado = validarTexto(body, regla, parcial);
    if (resultado.error) errores.push(resultado.error);
    else if (!resultado.omitido) datos[regla.campo] = resultado.valor;
  }
}

function validarGenero(datos, errores) {
  if (datos.genero && !GENEROS.includes(datos.genero)) {
    errores.push(`genero debe ser uno de: ${GENEROS.join(', ')}`);
  }
}

function validarCampoAnio(body, parcial, anioActual, errores, datos) {
  const anio = validarAnio(body, parcial, anioActual);
  if (anio.error) errores.push(anio.error);
  else if (!anio.omitido) datos.anio = anio.valor;
}

/**
 * Valida y limpia los datos de una cancion.
 * @param {object} body cuerpo recibido
 * @param {object} [opciones]
 * @param {boolean} [opciones.parcial] true para actualizaciones (PUT)
 * @param {number} [opciones.anioActual] inyectable para pruebas
 * @returns {object} datos limpios
 * @throws {ValidationError} si hay errores
 */
export function validarCancion(body, { parcial = false, anioActual = new Date().getFullYear() } = {}) {
  const errores = [];
  const datos = {};
  validarCamposTexto(body, parcial, errores, datos);
  validarGenero(datos, errores);
  validarCampoAnio(body, parcial, anioActual, errores, datos);
  if (errores.length > 0) throw new ValidationError(errores);
  return datos;
}

/** Convierte el id de la URL en entero positivo o lanza ValidationError. */
export function validarId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError(['id invalido']);
  return id;
}

/** Limpia el termino de busqueda: solo texto y con longitud maxima. */
export function normalizarBusqueda(valor) {
  return typeof valor === 'string' ? valor.trim().slice(0, LIMITES.BUSQUEDA_MAX) : '';
}
