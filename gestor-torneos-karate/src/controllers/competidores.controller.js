const competidoresService = require('../services/competidores.service');
const { emitEvent } = require('../services/event.service');
const { validateCompetidor, parseListQuery } = require('../utils/validators');

function validationError(res, errors) {
  return res.status(400).json({
    error: {
      code: 'VALIDACION',
      message: 'Datos inválidos',
      details: errors,
    },
  });
}

function notFound(res) {
  return res.status(404).json({
    error: {
      code: 'NO_ENCONTRADO',
      message: 'Competidor no encontrado',
    },
  });
}

function create(req, res) {
  const { value, errors } = validateCompetidor(req.body);
  if (errors.length > 0) return validationError(res, errors);

  const competidor = competidoresService.create(value);

  emitEvent({
    action: 'CREATE',
    title: 'Competidor inscrito',
    description: `Se inscribió a ${competidor.nombre} ${competidor.apellido} en el torneo ${competidor.torneoId}`,
    payload: competidor,
  });

  return res.status(201).json({ data: competidor });
}

function list(req, res) {
  const { filters, page, limit, errors } = parseListQuery(req.query);
  if (errors.length > 0) return validationError(res, errors);

  const result = competidoresService.list(filters, page, limit);

  emitEvent({
    action: 'QUERY',
    title: 'Consulta de competidores',
    description: `Se consultaron competidores (${result.total} resultado(s))`,
    payload: {
      filters,
      page,
      limit,
      total: result.total,
      ids: result.data.map((competidor) => competidor.id),
    },
  });

  return res.json(result);
}

function getById(req, res) {
  const competidor = competidoresService.getById(req.params.id);
  if (!competidor) return notFound(res);

  emitEvent({
    action: 'QUERY',
    title: 'Consulta de competidor',
    description: `Se consultó el competidor ${competidor.nombre} ${competidor.apellido}`,
    payload: { id: competidor.id },
  });

  return res.json({ data: competidor });
}

function update(req, res) {
  const { value, errors } = validateCompetidor(req.body, { partial: true });
  if (errors.length > 0) return validationError(res, errors);

  const competidor = competidoresService.update(req.params.id, value);
  if (!competidor) return notFound(res);

  emitEvent({
    action: 'UPDATE',
    title: 'Competidor actualizado',
    description: `Se actualizó el competidor ${competidor.nombre} ${competidor.apellido}`,
    payload: {
      id: competidor.id,
      changedFields: Object.keys(value),
      competidor,
    },
  });

  return res.json({ data: competidor });
}

function remove(req, res) {
  const competidor = competidoresService.remove(req.params.id);
  if (!competidor) return notFound(res);

  emitEvent({
    action: 'DELETE',
    title: 'Competidor retirado',
    description: `Se eliminó la inscripción de ${competidor.nombre} ${competidor.apellido}`,
    payload: {
      id: competidor.id,
      nombre: competidor.nombre,
      apellido: competidor.apellido,
      torneoId: competidor.torneoId,
    },
  });

  return res.status(204).send();
}

module.exports = { create, list, getById, update, remove };
