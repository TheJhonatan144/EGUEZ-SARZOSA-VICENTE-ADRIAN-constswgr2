// Capa HTTP: traduce peticiones y respuestas; la logica vive en el servicio.
import { GENEROS, HTTP } from '../config/constants.js';

export function createCancionController({ cancionService }) {
  return {
    listarGeneros: (_req, res) => res.json(GENEROS),

    listar: async (req, res) => res.json(await cancionService.listar(req.query.q)),

    obtener: async (req, res) => res.json(await cancionService.obtener(req.params.id)),

    crear: async (req, res) => res.status(HTTP.CREATED).json(await cancionService.crear(req.body)),

    actualizar: async (req, res) =>
      res.json(await cancionService.actualizar(req.params.id, req.body)),

    eliminar: async (req, res) => {
      await cancionService.eliminar(req.params.id);
      res.status(HTTP.NO_CONTENT).end();
    },
  };
}
