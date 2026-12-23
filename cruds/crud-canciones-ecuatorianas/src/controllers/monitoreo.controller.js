// Endpoints de apoyo para el panel de la UI (estado de la cola y lectura del hub).
export function createMonitoreoController({ publisher, hubService }) {
  return {
    estadoEventos: (_req, res) => res.json(publisher.estado()),

    leerHub: async (req, res) => {
      const { status, cuerpo } = await hubService.obtenerRecurso(req.params.recurso);
      res.status(status).json(cuerpo);
    },
  };
}
