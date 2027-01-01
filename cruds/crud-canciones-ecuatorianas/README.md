# 🎶 CRUD Canciones Ecuatorianas

CRUD de música nacional (título, artista, género, año) hecho con **Node.js + Express** y una interfaz web sencilla.
Cada operación publica un evento **asíncrono** al **EPN Event Manager** (`POST /events`).

| Acción en el CRUD | Endpoint del CRUD | Evento enviado al hub |
|---|---|---|
| Listar / buscar | `GET /api/canciones?q=` | `QUERY` |
| Ver una | `GET /api/canciones/:id` | `QUERY` |
| Crear | `POST /api/canciones` | `CREATE` |
| Editar | `PUT /api/canciones/:id` | `UPDATE` |
| Eliminar | `DELETE /api/canciones/:id` | `DELETE` |

Ejemplo de evento enviado:
```json
{
  "source": "crud-canciones-ecuatorianas",
  "entity": "cancion",
  "action": "CREATE",
  "title": "Cancion creada",
  "description": "Se agrego \"Chola cuencana\" de Rafael Carpio Abad",
  "payload": { "id": 5, "titulo": "Chola cuencana", "artista": "Rafael Carpio Abad", "genero": "Pasillo", "anio": 1940 }
}
```

## ¿Por qué es asíncrono? (`src/services/event-publisher.service.js`)

1. La ruta del CRUD guarda la canción y llama a `publish(...)`.
2. `publish` **solo mete el evento en una cola en memoria y retorna al instante**: el CRUD responde al usuario sin esperar al hub (*fire‑and‑forget*).
3. Un *worker* en segundo plano vacía la cola y hace `POST /events` al hub.
4. Si el hub está apagado o tarda, el evento **se reintenta** con espera creciente (1 s, 2 s, 4 s, 8 s, máx. 10 s) y **no se pierde**: se envía en cuanto el hub vuelve.
5. Si el hub **rechaza** el evento (HTTP 4xx), se marca como *fallido* (no tiene sentido reintentar).

Así el CRUD **no se acopla** a la disponibilidad del Event Manager.

## Cómo correrlo

Terminal 1 – Event Manager (en `epn-event-manager/` de este repo):
```powershell
npm run start
```

Terminal 2 – CRUD (en esta carpeta):
```powershell
npm install
npm start
```
Abre http://localhost:4000

Variables opcionales: `PORT` (default 4000), `HUB_URL` (default `http://localhost:3000`) y `LOG_LEVEL` (default `INFO`).

## Estructura (arquitectura en capas)
```
src/
  server.js                          punto de entrada: crea las dependencias reales y levanta Express
  app.js                             compone las capas e inyecta dependencias (facilita las pruebas)
  config/constants.js                configuración y reglas de negocio (sin números mágicos)
  routes/index.js                    rutas REST bajo /api
  controllers/                       capa HTTP: cancion.controller.js y monitoreo.controller.js
  services/cancion.service.js        lógica de negocio: valida, usa el repositorio y publica un evento por operación
  services/event-publisher.service.js cola asíncrona con reintentos hacia POST /events
  services/hub.service.js            lectura de /stats y eventos del hub para la UI
  repositories/cancion.repository.js persistencia en data/canciones.json (se crea con 4 canciones de ejemplo)
  validators/cancion.validator.js    validación y limpieza de datos de entrada
  middlewares/                       manejo centralizado de errores y log de cada petición
  utils/logger.js                    logs estructurados en JSON (DEBUG, INFO, WARN, ERROR)
  utils/errors.js                    errores de negocio con su código HTTP
public/index.html                    interfaz: tabla, formulario, panel de la cola y /stats del hub
tests/                               pruebas unitarias y de integración (node:test)
```

## Logs estructurados

Cada línea es un JSON con `timestamp`, `level`, `context` y `message`, por ejemplo:
```json
{"timestamp":"2026-12-14T20:46:02.747Z","level":"WARN","context":"crud-canciones:eventos","message":"Hub no disponible; se reintentara el envio","action":"QUERY","intento":1,"esperaMs":1000}
```
El nivel mínimo se configura con `LOG_LEVEL` (`DEBUG`, `INFO`, `WARN`, `ERROR`; por defecto `INFO`).

## Calidad: linter, pruebas y CI

```bash
npm run lint       # ESLint
npm test           # pruebas unitarias e integración
npm run test:cov   # cobertura con mínimo de 80% en líneas, ramas y funciones de src/
```
El workflow `.github/workflows/ci-crud-canciones.yml` corre estos tres pasos en cada PR que toque esta carpeta.

> Nota: si el Event Manager no tiene aplicado el arreglo **correctivo**, el hub responde `ok` a los `DELETE` pero no los guarda (bug intencional del taller). El CRUD sí los envía; se ve en el panel “Publicador de eventos”.

---

## Guion sugerido para el VIDEO 2 (≈5 min)

1. **(0:00–0:30)** Presentación: “CRUD de Canciones Ecuatorianas” en Node + Express que envía eventos asíncronos al EPN Event Manager.
2. **(0:30–1:30)** Código: abre `services/cancion.service.js` (p. ej. `crear` y su `publicar('CREATE', ...)`) y `services/event-publisher.service.js` (la cola, `setImmediate`, el backoff). Explica que el CRUD **no hace `await`** al hub.
3. **(1:30–3:00)** Demo con todo prendido: crea una canción, edítala, búscala y elimínala. Muestra el panel “Publicador de eventos” (enviados ✔) y `GET /stats` del hub subiendo en vivo. Opcional: abre `http://localhost:3000/events/source/crud-canciones-ecuatorianas`.
4. **(3:00–4:15)** Prueba de asincronía: **apaga el Event Manager** (`Ctrl+C`). Crea otra canción: el CRUD responde igual de rápido, el panel muestra “en cola” y reintentos, y la caja del hub se pone roja. **Prende el hub** de nuevo: los eventos pendientes se envían solos y `/stats` se actualiza.
5. **(4:15–5:00)** Cierre: por qué es asíncrono (desacople, tolerancia a fallos) y relación con el mantenimiento perfectivo (las métricas nuevas `bySource`, `byEntity`, `percentages` muestran tus eventos).
