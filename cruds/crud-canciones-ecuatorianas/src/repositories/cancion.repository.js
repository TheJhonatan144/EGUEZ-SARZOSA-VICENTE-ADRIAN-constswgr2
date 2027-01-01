// Capa de persistencia: guarda las canciones en un archivo JSON.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RUTA_POR_DEFECTO = fileURLToPath(new URL('../../data/canciones.json', import.meta.url));

export const CANCIONES_INICIALES = Object.freeze([
  { id: 1, titulo: 'Vasija de barro', artista: 'Dúo Benítez y Valencia', genero: 'Danzante', anio: 1950 },
  { id: 2, titulo: 'Nuestro juramento', artista: 'Julio Jaramillo', genero: 'Bolero', anio: 1957 },
  { id: 3, titulo: 'El aguacate', artista: 'Julio Jaramillo', genero: 'Pasillo', anio: 1960 },
  { id: 4, titulo: 'Pobre corazón', artista: 'Guillermo Garzón', genero: 'Sanjuanito', anio: 1950 },
]);

const ESPACIOS_JSON = 2;

function coincideConTermino(cancion, termino) {
  return [cancion.titulo, cancion.artista, cancion.genero].some((valor) =>
    valor.toLowerCase().includes(termino),
  );
}

function siguienteId(canciones) {
  return Math.max(0, ...canciones.map((c) => c.id)) + 1;
}

/**
 * Crea el repositorio de canciones.
 * @param {object} [opciones]
 * @param {string} [opciones.rutaArchivo] archivo JSON donde se guardan los datos
 * @param {object[]} [opciones.semilla] datos iniciales si el archivo no existe
 * @param {object} [opciones.logger]
 */
export function createCancionRepository({
  rutaArchivo = RUTA_POR_DEFECTO,
  semilla = CANCIONES_INICIALES,
  logger,
} = {}) {
  async function guardar(canciones) {
    await mkdir(dirname(rutaArchivo), { recursive: true });
    await writeFile(rutaArchivo, JSON.stringify(canciones, null, ESPACIOS_JSON));
  }

  async function cargar() {
    try {
      return JSON.parse(await readFile(rutaArchivo, 'utf8'));
    } catch (error) {
      logger?.warn('No se pudo leer el archivo de datos; se usan las canciones iniciales', {
        archivo: rutaArchivo,
        causa: error.code ?? error.message,
      });
      const iniciales = structuredClone([...semilla]);
      await guardar(iniciales);
      return iniciales;
    }
  }

  return {
    async findAll(termino = '') {
      const canciones = await cargar();
      if (!termino) return canciones;
      const buscado = termino.toLowerCase();
      return canciones.filter((cancion) => coincideConTermino(cancion, buscado));
    },

    async findById(id) {
      const canciones = await cargar();
      return canciones.find((c) => c.id === id) ?? null;
    },

    async create(datos) {
      const canciones = await cargar();
      const cancion = { id: siguienteId(canciones), ...datos };
      canciones.push(cancion);
      await guardar(canciones);
      return cancion;
    },

    async update(id, datos) {
      const canciones = await cargar();
      const indice = canciones.findIndex((c) => c.id === id);
      if (indice === -1) return null;
      const anterior = canciones[indice];
      canciones[indice] = { ...anterior, ...datos, id };
      await guardar(canciones);
      return { anterior, actual: canciones[indice] };
    },

    async remove(id) {
      const canciones = await cargar();
      const indice = canciones.findIndex((c) => c.id === id);
      if (indice === -1) return null;
      const [eliminada] = canciones.splice(indice, 1);
      await guardar(canciones);
      return eliminada;
    },
  };
}
