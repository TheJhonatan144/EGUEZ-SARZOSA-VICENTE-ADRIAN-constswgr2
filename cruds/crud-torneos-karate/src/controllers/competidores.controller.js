const { validateCompetidor } = require('../utils/validators/competidor.validator');
const { parseListQuery } = require('../utils/validators/list-query.validator');
const { ValidationError } = require('../domain/errors');

function createCompetidoresController({ service }) {
  function create(req, res) {
    const { value, errors } = validateCompetidor(req.body);
    if (errors.length > 0) {
      throw new ValidationError(errors);
    }

    return res.status(201).json({ data: service.create(value) });
  }

  function list(req, res) {
    const { filters, page, limit, errors } = parseListQuery(req.query);
    if (errors.length > 0) {
      throw new ValidationError(errors);
    }

    return res.json(service.list(filters, page, limit));
  }

  function getById(req, res) {
    return res.json({ data: service.getById(req.params.id) });
  }

  function update(req, res) {
    const { value, errors } = validateCompetidor(req.body, { partial: true });
    if (errors.length > 0) {
      throw new ValidationError(errors);
    }

    return res.json({ data: service.update(req.params.id, value) });
  }

  function remove(req, res) {
    service.remove(req.params.id);
    return res.status(204).send();
  }

  return { create, list, getById, update, remove };
}

module.exports = { createCompetidoresController };
