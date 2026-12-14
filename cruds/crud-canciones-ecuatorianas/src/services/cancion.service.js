// Logica de negocio del CRUD: valida, usa el repositorio y publica un evento por operacion.
import { ENTITY } from '../config/constants.js';
import { NotFoundError } from '../utils/errors.js';
import { validarCancion, validarId, normalizarBusqueda } from '../validators/cancion.validator.js';

const MENSAJE_NO_ENCONTRADA = 'cancion no encontrada';

export function createCancionService({ repository, publisher, logger }) {
  function publicar(action, title, description, payload) {
    publisher.publish({ action, entity: ENTITY, title, description, payload });
  }

  async function buscarOFallar(id) {
    const cancion = await repository.findById(id);
    if (!cancion) throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
    return cancion;
  }

  return {
    async listar(terminoCrudo) {
      const termino = normalizarBusqueda(terminoCrudo);
      const canciones = await repository.findAll(termino);
      const titulo = termino ? `Busqueda de canciones: "${termino}"` : 'Listado de canciones';
      publicar('QUERY', titulo, `Se consultaron ${canciones.length} canciones`, {
        termino: termino || null,
        resultados: canciones.length,
      });
      logger.debug('Canciones listadas', { termino: termino || null, resultados: canciones.length });
      return canciones;
    },

    async obtener(idCrudo) {
      const cancion = await buscarOFallar(validarId(idCrudo));
      publicar('QUERY', 'Consulta de cancion', `Se consulto "${cancion.titulo}"`, cancion);
      return cancion;
    },

    async crear(body) {
      const datos = validarCancion(body);
      const cancion = await repository.create(datos);
      publicar('CREATE', 'Cancion creada', `Se agrego "${cancion.titulo}" de ${cancion.artista}`, cancion);
      logger.info('Cancion creada', { id: cancion.id });
      return cancion;
    },

    async actualizar(idCrudo, body) {
      const id = validarId(idCrudo);
      const datos = validarCancion(body, { parcial: true });
      const resultado = await repository.update(id, datos);
      if (!resultado) throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
      publicar('UPDATE', 'Cancion actualizada', `Se actualizo "${resultado.actual.titulo}"`, resultado);
      logger.info('Cancion actualizada', { id, campos: Object.keys(datos) });
      return resultado.actual;
    },

    async eliminar(idCrudo) {
      const id = validarId(idCrudo);
      const eliminada = await repository.remove(id);
      if (!eliminada) throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
      publicar('DELETE', 'Cancion eliminada', `Se elimino "${eliminada.titulo}"`, eliminada);
      logger.info('Cancion eliminada', { id });
      return eliminada;
    },
  };
}
