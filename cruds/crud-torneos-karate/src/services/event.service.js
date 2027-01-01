const { EVENT_MANAGER } = require('../config/constants');

/**
 * Arma los eventos de dominio que se publican en el hub y delega el envío al cliente.
 */
function createEventService({ client }) {
  function emit(action, title, description, payload) {
    client.emit({
      source: EVENT_MANAGER.SOURCE,
      entity: EVENT_MANAGER.ENTITY,
      action,
      title,
      description,
      payload,
    });
  }

  return {
    competidorCreated(competidor) {
      emit(
        'CREATE',
        'Competidor inscrito',
        `Se inscribió a ${competidor.nombre} ${competidor.apellido} en el torneo ${competidor.torneoId}`,
        competidor,
      );
    },

    competidoresQueried({ filters, page, limit, total, ids }) {
      emit(
        'QUERY',
        'Consulta de competidores',
        `Se consultaron competidores (${total} resultado(s))`,
        { filters, page, limit, total, ids },
      );
    },

    competidorQueried(competidor) {
      emit(
        'QUERY',
        'Consulta de competidor',
        `Se consultó el competidor ${competidor.nombre} ${competidor.apellido}`,
        { id: competidor.id },
      );
    },

    competidorUpdated(competidor, changedFields) {
      emit(
        'UPDATE',
        'Competidor actualizado',
        `Se actualizó el competidor ${competidor.nombre} ${competidor.apellido}`,
        { id: competidor.id, changedFields, competidor },
      );
    },

    competidorDeleted(competidor) {
      emit(
        'DELETE',
        'Competidor retirado',
        `Se eliminó la inscripción de ${competidor.nombre} ${competidor.apellido}`,
        {
          id: competidor.id,
          nombre: competidor.nombre,
          apellido: competidor.apellido,
          torneoId: competidor.torneoId,
        },
      );
    },
  };
}

module.exports = { createEventService };
