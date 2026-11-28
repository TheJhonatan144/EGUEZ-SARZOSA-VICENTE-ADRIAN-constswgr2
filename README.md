# EGUEZ-SARZOSA-VICENTE-ADRIAN-constswgr2

RELEASE 1

## Inicio rápido: Gestor de Torneos de Karate

El backend Express sirve también el dashboard web, así que se usa **un solo puerto (3001)**.

```bash
cd gestor-torneos-karate
npm install
npm start
```

Abre en el navegador:

- **Dashboard:** http://localhost:3001/
- **Health check:** http://localhost:3001/health
- **API:** http://localhost:3001/api/competidores

En la pantalla puedes inscribir competidores, filtrar, cambiar estado y medalla, editar o eliminar. Cada petición CRUD queda registrada en el panel **Bitácora de Eventos Enviados** con hora, acción y código HTTP. El indicador superior verifica `/health` cada 10 segundos.

Para ver los eventos publicados por el backend, levanta también `epn-event-manager` (puerto 3000) y consulta `http://localhost:3000/events/source/gestor-torneos-karate`.

Detalles de endpoints, modelo y contrato de eventos: [gestor-torneos-karate/README.md](gestor-torneos-karate/README.md).
