import { Router } from 'express';

export function createRouter({ cancionController, monitoreoController }) {
  const router = Router();

  router.get('/generos', cancionController.listarGeneros);
  router.get('/canciones', cancionController.listar);
  router.get('/canciones/:id', cancionController.obtener);
  router.post('/canciones', cancionController.crear);
  router.put('/canciones/:id', cancionController.actualizar);
  router.delete('/canciones/:id', cancionController.eliminar);

  router.get('/eventos/estado', monitoreoController.estadoEventos);
  router.get('/hub/:recurso', monitoreoController.leerHub);

  return router;
}
