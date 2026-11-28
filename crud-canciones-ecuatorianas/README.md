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

## ¿Por qué es asíncrono? (`src/event-publisher.js`)

1. La ruta del CRUD guarda la canción y llama a `publish(...)`.
2. `publish` **solo mete el evento en una cola en memoria y retorna al instante**: el CRUD responde al usuario sin esperar al hub (*fire‑and‑forget*).
3. Un *worker* en segundo plano vacía la cola y hace `POST /events` al hub.
4. Si el hub está apagado o tarda, el evento **se reintenta** con espera creciente (1 s, 2 s, 4 s, 8 s, máx. 10 s) y **no se pierde**: se envía en cuanto el hub vuelve.
5. Si el hub **rechaza** el evento (HTTP 4xx), se marca como *fallido* (no tiene sentido reintentar).

Así el CRUD **no se acopla** a la disponibilidad del Event Manager.

## Cómo correrlo

Terminal 1 – Event Manager (en `fork-profe/epn-event-manager`):
```powershell
npm run start
```

Terminal 2 – CRUD (en esta carpeta):
```powershell
npm install
npm start
```
Abre http://localhost:4000

Variables opcionales: `PORT` (default 4000) y `HUB_URL` (default `http://localhost:3000`).

## Estructura
```
src/server.js           rutas REST + validaciones + proxy de lectura al hub (para la UI)
src/event-publisher.js  cola asíncrona con reintentos hacia POST /events
src/repository.js       persistencia en data/canciones.json (se crea con 4 canciones de ejemplo)
public/index.html       interfaz: tabla, formulario, panel de la cola y /stats del hub
```

> Nota: si el Event Manager no tiene aplicado el arreglo **correctivo**, el hub responde `ok` a los `DELETE` pero no los guarda (bug intencional del taller). El CRUD sí los envía; se ve en el panel “Publicador de eventos”.

---

## Guion sugerido para el VIDEO 2 (≈5 min)

1. **(0:00–0:30)** Presentación: “CRUD de Canciones Ecuatorianas” en Node + Express que envía eventos asíncronos al EPN Event Manager.
2. **(0:30–1:30)** Código: abre `server.js` (una ruta, p. ej. `POST`, y la línea `publish('CREATE', ...)` antes del `res.json`) y `event-publisher.js` (la cola, `setImmediate`, el backoff). Explica que el CRUD **no hace `await`** al hub.
3. **(1:30–3:00)** Demo con todo prendido: crea una canción, edítala, búscala y elimínala. Muestra el panel “Publicador de eventos” (enviados ✔) y `GET /stats` del hub subiendo en vivo. Opcional: abre `http://localhost:3000/events/source/crud-canciones-ecuatorianas`.
4. **(3:00–4:15)** Prueba de asincronía: **apaga el Event Manager** (`Ctrl+C`). Crea otra canción: el CRUD responde igual de rápido, el panel muestra “en cola” y reintentos, y la caja del hub se pone roja. **Prende el hub** de nuevo: los eventos pendientes se envían solos y `/stats` se actualiza.
5. **(4:15–5:00)** Cierre: por qué es asíncrono (desacople, tolerancia a fallos) y relación con el mantenimiento perfectivo (las métricas nuevas `bySource`, `byEntity`, `percentages` muestran tus eventos).
