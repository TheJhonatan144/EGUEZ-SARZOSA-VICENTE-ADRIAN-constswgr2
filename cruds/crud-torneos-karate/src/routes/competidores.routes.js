const { Router } = require('express');

function createCompetidoresRoutes({ controller }) {
  const router = Router();

  router.post('/', controller.create);
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}

module.exports = { createCompetidoresRoutes };
