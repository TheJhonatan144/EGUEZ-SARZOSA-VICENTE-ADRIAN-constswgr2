const { randomUUID } = require('node:crypto');
const { applyWeightCategory } = require('../domain/competidor');
const { NotFoundError } = require('../domain/errors');

const DEFAULT_ESTADO = 'inscrito';
const DEFAULT_MEDALLA = null;

function createCompetidoresService(options) {
  const repository = options.repository;
  const eventService = options.eventService;
  const generateId = options.generateId || randomUUID;
  const clock = options.clock || (() => new Date());

  function create(data) {
    const now = clock().toISOString();
    const competidor = {
      id: generateId(),
      ...applyWeightCategory(data),
      estado: data.estado || DEFAULT_ESTADO,
      medalla: data.medalla === undefined ? DEFAULT_MEDALLA : data.medalla,
      createdAt: now,
      updatedAt: now,
    };

    repository.insert(competidor);
    eventService.competidorCreated(competidor);
    return competidor;
  }

  function list(filters, page, limit) {
    const result = repository.findAll(filters, page, limit);

    eventService.competidoresQueried({
      filters,
      page,
      limit,
      total: result.total,
      ids: result.data.map((competidor) => competidor.id),
    });

    return result;
  }

  function getById(id) {
    const competidor = repository.findById(id);
    if (!competidor) {
      throw new NotFoundError();
    }

    eventService.competidorQueried(competidor);
    return competidor;
  }

  function update(id, changes) {
    const existing = repository.findById(id);
    if (!existing) {
      throw new NotFoundError();
    }

    const updated = repository.update(id, {
      ...applyWeightCategory(changes),
      updatedAt: clock().toISOString(),
    });

    eventService.competidorUpdated(updated, Object.keys(changes));
    return updated;
  }

  function remove(id) {
    const existing = repository.findById(id);
    if (!existing) {
      throw new NotFoundError();
    }

    repository.remove(id);
    eventService.competidorDeleted(existing);
    return existing;
  }

  return { create, list, getById, update, remove };
}

module.exports = { createCompetidoresService, DEFAULT_ESTADO, DEFAULT_MEDALLA };
