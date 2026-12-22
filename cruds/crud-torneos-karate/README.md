# Gestor de Torneos de Karate

CRUD de competidores inscritos en un torneo de karate. Cada operación `CREATE`, `QUERY`, `UPDATE` y `DELETE` notifica de forma asíncrona al hub local `epn-event-manager` mediante `POST /events`.

Incluye un dashboard web (HTML/CSS/JS vanilla) servido por el mismo Express en `http://localhost:3001/`.

## Stack

- Node.js 20+ (probado con Node 24)
- Express 5
- SQLite con `better-sqlite3`
- `dotenv`
- Calidad: ESLint, `node:test`, `c8` y `supertest`

## Configuración

```bash
npm install
```

El archivo `.env` ya incluye:

```env
PORT=3001
EVENT_MANAGER_URL=http://localhost:3000/events
DB_PATH=./data/gestor-torneos.sqlite
LOG_LEVEL=info
```

> `epn-event-manager` escucha por defecto en `http://localhost:3000`, por eso este CRUD usa el puerto `3001`.

## Ejecución

```bash
npm start     # producción / ejecución normal
npm run dev   # recarga automática con node --watch
```

La tabla `competidores` y sus índices se crean automáticamente al iniciar. La base SQLite se guarda en `data/gestor-torneos.sqlite`.

## Calidad, logs y pruebas

```bash
npm run lint      # ESLint sobre src y tests
npm run build     # verificación de sintaxis del entrypoint
npm test          # pruebas unitarias y de integración (node:test)
npm run test:cov  # cobertura con umbral >= 80% (c8)
```

- Arquitectura en capas: `controllers` (HTTP), `services` (negocio), `repositories` (SQLite), `clients` (HTTP al hub), `middleware` y `utils`.
- Logs estructurados en JSON con `timestamp`, `level`, `context`, `message` y metadata. Niveles: `DEBUG`, `INFO`, `WARN`, `ERROR` (configurable con `LOG_LEVEL`).
- Cobertura mínima del 80% en líneas, ramas, funciones y sentencias.
- CI: `.github/workflows/ci-crud-torneos-karate.yml` ejecuta lint → build → tests → cobertura en cada PR.

### Dashboard web

Con el servidor en marcha, abre **http://localhost:3001/**. No hace falta iniciar otro proceso: Express sirve `public/index.html`, `public/styles.css` y `public/app.js`.

El dashboard permite inscribir competidores (la categoría de peso calculada se muestra al guardar), filtrar por modalidad, cinturón, estado y torneo, cambiar estado/medalla, editar datos y eliminar con confirmación. Cada llamada `POST/GET/PATCH/DELETE` se muestra en la **Bitácora de Eventos Enviados** con hora, acción y respuesta HTTP. El indicador superior consulta `/health` cada 10 segundos.

También se habilitaron cabeceras CORS (`Access-Control-Allow-Origin: *` y preflight `OPTIONS`), por si se decide servir el frontend desde otro puerto.

## Modelo `Competidor`

| Campo | Tipo | Restricción |
|---|---|---|
| `id` | string (UUID) | Generado automáticamente |
| `nombre` | string | Obligatorio, 2–80 caracteres |
| `apellido` | string | Obligatorio, 2–80 caracteres |
| `edad` | integer | Obligatorio, 5–100 |
| `pesoKg` | number | Obligatorio, > 0 y ≤ 200 |
| `cinturon` | enum | `blanco`, `amarillo`, `naranja`, `verde`, `azul`, `marron`, `negro` |
| `modalidad` | enum | `kata`, `kumite` |
| `categoriaPeso` | enum | Calculada: `< 55` → `ligero`, `55–69.99` → `medio`, `≥ 70` → `pesado` |
| `sexo` | enum | `M`, `F` |
| `estado` | enum | `inscrito` (default), `confirmado`, `en_combate`, `eliminado`, `retirado` |
| `medalla` | enum / null | `oro`, `plata`, `bronce` o `null` (default) |
| `torneoId` | string | Obligatorio, máx. 100 caracteres |
| `createdAt` | string ISO-8601 | Generado automáticamente |
| `updatedAt` | string ISO-8601 | Actualizado automáticamente |

`categoriaPeso`, `id`, `createdAt` y `updatedAt` son de solo lectura: si se envían en el body, la API responde `400`.

## Endpoints

Base: `http://localhost:3001/api/competidores`

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/` | Inscribe un competidor |
| `GET` | `/` | Lista y filtra competidores |
| `GET` | `/:id` | Consulta un competidor por id |
| `PATCH` | `/:id` | Actualiza campos de un competidor |
| `DELETE` | `/:id` | Elimina físicamente la inscripción |

Además, `GET /health` responde `{ "status": "ok", "timestamp": "..." }` para verificar que el servicio está activo.

### Filtros de `GET /`

`torneoId`, `modalidad`, `cinturon`, `categoriaPeso`, `sexo`, `estado`, `medalla` (`oro|plata|bronce|null`), `page` (≥ 1) y `limit` (1–100, default 20).

La respuesta es:

```json
{
  "data": [],
  "total": 0,
  "page": 1,
  "limit": 20
}
```

### Errores

```json
{
  "error": {
    "code": "VALIDACION",
    "message": "Datos inválidos",
    "details": ["pesoKg debe ser un número mayor que 0 y menor o igual a 200"]
  }
}
```

## Ejemplos `curl`

> En PowerShell usa `curl.exe` y comillas dobles escapadas, o ejecuta los ejemplos desde Git Bash/WSL.

### Crear

```bash
curl -X POST http://localhost:3001/api/competidores \
  -H "Content-Type: application/json" \
  -d '{
    "nombre": "Juan",
    "apellido": "Pérez",
    "edad": 16,
    "pesoKg": 62.5,
    "cinturon": "azul",
    "modalidad": "kumite",
    "sexo": "M",
    "torneoId": "torneo-2026-01"
  }'
```

### Listar y filtrar

```bash
curl "http://localhost:3001/api/competidores?modalidad=kumite&estado=inscrito&page=1&limit=10"
curl "http://localhost:3001/api/competidores?torneoId=torneo-2026-01&categoriaPeso=medio"
curl "http://localhost:3001/api/competidores?medalla=null"
```

### Consultar por id

```bash
curl http://localhost:3001/api/competidores/REEMPLAZAR-ID
```

### Actualizar

```bash
curl -X PATCH http://localhost:3001/api/competidores/REEMPLAZAR-ID \
  -H "Content-Type: application/json" \
  -d '{"estado": "eliminado", "medalla": "oro"}'
```

Si se actualiza `pesoKg`, `categoriaPeso` se recalcula automáticamente:

```bash
curl -X PATCH http://localhost:3001/api/competidores/REEMPLAZAR-ID \
  -H "Content-Type: application/json" \
  -d '{"pesoKg": 78}'
```

### Eliminar

```bash
curl -X DELETE http://localhost:3001/api/competidores/REEMPLAZAR-ID -i
```

Respuesta esperada: `204 No Content`.

## Contrato enviado a `epn-event-manager`

El hub recibe un objeto plano. Este CRUD envía `source = gestor-torneos-karate`, `entity = Competidor` y `action` en mayúsculas.

### CREATE

```json
{
  "source": "gestor-torneos-karate",
  "entity": "Competidor",
  "action": "CREATE",
  "title": "Competidor inscrito",
  "description": "Se inscribió a Juan Pérez en el torneo torneo-2026-01",
  "payload": {
    "id": "uuid",
    "nombre": "Juan",
    "apellido": "Pérez",
    "edad": 16,
    "pesoKg": 62.5,
    "cinturon": "azul",
    "modalidad": "kumite",
    "categoriaPeso": "medio",
    "sexo": "M",
    "estado": "inscrito",
    "medalla": null,
    "torneoId": "torneo-2026-01",
    "createdAt": "2026-11-28T12:00:00.000Z",
    "updatedAt": "2026-11-28T12:00:00.000Z"
  }
}
```

### QUERY

```json
{
  "source": "gestor-torneos-karate",
  "entity": "Competidor",
  "action": "QUERY",
  "title": "Consulta de competidores",
  "description": "Se consultaron competidores (3 resultado(s))",
  "payload": {
    "filters": { "modalidad": "kumite", "estado": "inscrito" },
    "page": 1,
    "limit": 20,
    "total": 3,
    "ids": ["uuid-1", "uuid-2", "uuid-3"]
  }
}
```

### UPDATE

```json
{
  "source": "gestor-torneos-karate",
  "entity": "Competidor",
  "action": "UPDATE",
  "title": "Competidor actualizado",
  "description": "Se actualizó el competidor Juan Pérez",
  "payload": {
    "id": "uuid",
    "changedFields": ["estado", "medalla"],
    "competidor": { "...": "objeto completo actualizado" }
  }
}
```

### DELETE

```json
{
  "source": "gestor-torneos-karate",
  "entity": "Competidor",
  "action": "DELETE",
  "title": "Competidor retirado",
  "description": "Se eliminó la inscripción de Juan Pérez",
  "payload": {
    "id": "uuid",
    "nombre": "Juan",
    "apellido": "Pérez",
    "torneoId": "torneo-2026-01"
  }
}
```

### Comportamiento del notificador

- Se ejecuta **sin `await`** en el controlador: nunca bloquea ni retrasa la respuesta del CRUD.
- Timeout de **3 segundos** con `AbortController`.
- `try/catch` con log por `console.warn` si el hub está caído, responde error o expira.
- Si el evento falla, la operación CRUD ya respondió correctamente.

> Nota del taller: el `epn-event-manager` actual tiene una incidencia conocida en la persistencia de eventos `DELETE`. El cliente envía el evento correctamente; la verificación del registro depende de esa incidencia del hub.

## Pruebas manuales sugeridas

| # | Caso | Resultado esperado |
|---|---|---|
| 1 | `POST` con todos los campos válidos | `201`, `categoriaPeso` calculada, evento `CREATE` |
| 2 | `POST` sin `nombre` | `400` con detalle, sin evento |
| 3 | `POST` con `edad: 3` | `400` |
| 4 | `POST` con `pesoKg: 0` o `201` | `400` |
| 5 | `POST` con `cinturon: "morado"` | `400` |
| 6 | `POST` con `categoriaPeso` en el body | `400` (campo de solo lectura) |
| 7 | `GET /` sin filtros | `200`, paginación y evento `QUERY` |
| 8 | `GET /?limit=1000` | `400` |
| 9 | `GET /?estado=desconocido` | `400` |
| 10 | `GET /:id` existente | `200`, evento `QUERY` |
| 11 | `GET /:id` inexistente | `404`, sin evento |
| 12 | `PATCH` solo `pesoKg` | `200`, `categoriaPeso` recalculada, evento `UPDATE` |
| 13 | `PATCH` con body vacío | `400` |
| 14 | `PATCH` intentando cambiar `id` | `400` |
| 15 | `DELETE` existente | `204`, evento `DELETE` |
| 16 | `DELETE` inexistente | `404`, sin evento |
| 17 | Hub caído | El CRUD responde igual; se registra un `console.warn` |
| 18 | JSON malformado | `400` |
| 19 | Body > 100 KB | `413` |

### Verificar eventos en el hub

```bash
curl http://localhost:3000/events
curl http://localhost:3000/events/source/gestor-torneos-karate
curl http://localhost:3000/events/entity/Competidor
```

## Estructura

```
cruds/crud-torneos-karate/
├── .env.example
├── .gitignore
├── eslint.config.js
├── package.json
├── README.md
├── public/
│   ├── index.html   # dashboard
│   ├── styles.css   # paleta marcial: blanco, carbón, carmesí y dorado
│   └── app.js       # peticiones CRUD + bitácora en vivo
├── src/
│   ├── app.js                      # createApp: middlewares y rutas
│   ├── server.js                   # composition root y apagado
│   ├── clients/
│   │   └── event-manager.client.js  # POST /events con timeout
│   ├── config/
│   │   ├── constants.js            # enums, límites y timeouts
│   │   └── index.js                # carga y valida variables de entorno
│   ├── controllers/
│   │   └── competidores.controller.js
│   ├── db/
│   │   ├── connection.js           # apertura de SQLite
│   │   └── schema.js               # tabla e índices
│   ├── domain/
│   │   ├── competidor.js           # reglas de dominio
│   │   └── errors.js               # AppError, ValidationError, NotFoundError
│   ├── middleware/
│   │   ├── error.middleware.js
│   │   └── request-context.middleware.js
│   ├── repositories/
│   │   └── competidores.repository.js
│   ├── routes/
│   │   └── competidores.routes.js
│   ├── services/
│   │   ├── competidores.service.js
│   │   └── event.service.js
│   └── utils/
│       ├── logger.js
│       └── validators/
│           ├── competidor.validator.js
│           └── list-query.validator.js
└── tests/
    ├── helpers/
    ├── integration/
    └── unit/
```
