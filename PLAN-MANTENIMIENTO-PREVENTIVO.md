# Plan de mantenimiento preventivo — epn-event-manager

**Proyecto:** EGUEZ-SARZOSA-VICENTE-ADRIAN-constswgr2
**Módulo:** `epn-event-manager` (NestJS + TypeORM + SQLite)
**Tipo de mantenimiento:** Preventivo
**Fecha:** 2026-11-28

## Objetivo

Endurecer validaciones, manejo de errores y robustez del hub de eventos para reducir riesgo operativo futuro, **sin cambiar el contrato funcional** ni eliminar el anti-patrón intencional de las 4 tablas (`create_events`, `update_events`, `delete_events`, `query_events`).

## Alcance

- Validar y limitar la entrada de datos externos.
- Manejar payloads inválidos o demasiado grandes.
- Verificar conectividad real en `/health`.
- Endurecer configuración de base de datos y entidades.
- Estandarizar el manejo de errores.
- Agregar pruebas de los casos preventivos.

**Fuera de alcance:** normalizar las 4 tablas en una sola, corregir el bug de DELETE (correctivo), cambiar la lógica de `getStats` (perfectivo), rediseñar endpoints.

## Preparación

- [ ] Crear rama `preventivo` desde la rama actual.
- [ ] Respaldar `epn-event-manager/db/events.sqlite`.
- [ ] Confirmar que `class-validator` y `class-transformer` ya están en `package.json` (sí están).
- [ ] Tras modificar entidades, borrar `db/events.sqlite` en desarrollo para que `synchronize` regenere el esquema.

---

## Fase 1 — Validación de entrada (DTO)

**Archivo:** `src/modules/events/dto/create-event.dto.ts`

- [ ] Importar decoradores de `class-validator` y `class-transformer`.
- [ ] `source`: `@IsString() @IsNotEmpty() @MaxLength(100)`.
- [ ] `entity`: `@IsString() @IsNotEmpty() @MaxLength(100)`.
- [ ] `action`: `@Transform(({ value }) => String(value).toUpperCase())` + `@IsIn(['CREATE', 'UPDATE', 'DELETE', 'QUERY'])`.
- [ ] `title`: `@IsString() @IsNotEmpty() @MaxLength(200)`.
- [ ] `description`: `@IsOptional() @IsString() @MaxLength(1000)`.
- [ ] `payload`: `@IsOptional()` (la validación de tipo y tamaño se hace en el service).
- [ ] (Opcional) Crear `src/modules/events/dto/event-param.dto.ts` para validar `source`/`entity` de ruta con `@IsString() @IsNotEmpty() @MaxLength(100)`.

**Por qué:** el DTO es la puerta de entrada de datos de cualquier CRUD externo; hoy no valida nada.

## Fase 2 — Validación global y límite de body

**Archivo:** `src/main.ts`

- [ ] Registrar `ValidationPipe` global:
  ```ts
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  ```
- [ ] Limitar el tamaño del body:
  ```ts
  app.use(json({ limit: process.env.BODY_LIMIT ?? '100kb' }));
  ```
- [ ] (Opcional) Habilitar CORS controlado por variable de entorno.
- [ ] (Opcional) Registrar el filtro global de excepciones (Fase 8).

**Por qué:** sin `ValidationPipe` las reglas del DTO no se ejecutan; sin límite de body un payload enorme puede afectar el proceso.

## Fase 3 — Sanitizar parámetros de ruta

**Archivo:** `src/modules/events/events.controller.ts`

- [ ] Aplicar validación a `@Param('source')` y `@Param('entity')` (DTO de params o validación en service).
- [ ] Rechazar valores vacíos o mayores a 100 caracteres con `BadRequestException`.
- [ ] Mantener las mismas rutas y respuestas exitosas.

**Por qué:** los parámetros llegan crudos al service y se usan directamente en las consultas.

## Fase 4 — Endurecer el service

**Archivo:** `src/modules/events/events.service.ts`

- [ ] `registerEvent`:
  - [ ] Validar `action` contra el conjunto permitido; si no, lanzar `BadRequestException`.
  - [ ] Envolver `JSON.stringify(payload)` en `try/catch`; si falla, `BadRequestException('payload inválido')`.
  - [ ] Verificar tamaño serializado ≤ 50 KB; si no, `PayloadTooLargeException`.
  - [ ] Usar `new Date().toISOString()` (UTC) en lugar de `toLocaleString()`.
  - [ ] Envolver `repo.save` en `try/catch` y relanzar como `InternalServerErrorException` con log.
- [ ] `findAll`:
  - [ ] Mantener el orden por fecha (ahora ISO, comparable).
  - [ ] Limitar el resultado a 1000 registros para evitar carga masiva en memoria.
- [ ] `findBySource` / `findByEntity`:
  - [ ] Validar y sanitizar entrada (`trim`, longitud máxima).
  - [ ] Lanzar `BadRequestException` si el parámetro es inválido.
  - [ ] Limitar el número de resultados.
- [ ] No modificar `getStats` (queda para mantenimiento perfectivo).

**Por qué:** el service es donde se materializan los riesgos de payload inválido, acción desconocida, fechas inconsistentes y consultas sin límite.

## Fase 5 — Health check real

**Archivo:** `src/modules/health/health.controller.ts`

- [ ] Inyectar `DataSource`.
- [ ] Ejecutar `SELECT 1` para verificar la conexión.
- [ ] Si OK: `{ status: 'ok', timestamp: new Date().toISOString() }`.
- [ ] Si falla: lanzar `ServiceUnavailableException` (HTTP 503).

**Por qué:** hoy `/health` siempre responde `ok` aunque la base de datos esté caída.

## Fase 6 — Configuración de base de datos

**Archivo:** `src/database/database.module.ts`

- [ ] `synchronize: process.env.NODE_ENV !== 'production'`.
- [ ] `database: process.env.DATABASE_PATH ?? 'db/events.sqlite'` (resolver a ruta absoluta con `path.resolve`).
- [ ] `logging: process.env.DB_LOGGING === 'true'`.

**Por qué:** `synchronize: true` en producción puede alterar el esquema sin control y la ruta relativa depende del directorio de ejecución.

## Fase 7 — Entidades endurecidas

**Archivos:** `src/database/entities/*.entity.ts`

- [ ] Campos obligatorios (`source`, `entity`, `action`, `title`, fechas) con `nullable: false`.
- [ ] Agregar `length` adecuado: `source` 100, `entity` 100, `action` 20, `title` 200, `description` 1000.
- [ ] `description` nullable `true` con `length: 1000` (no todas las tablas la tienen).
- [ ] `payload` tipo `text`, nullable `true`.
- [ ] Agregar `@Index()` en `source`, `entity` y `action`.
- [ ] Mantener los nombres actuales de columnas de fecha (`recorded_at`, `timestamp`, `createdAt`, `event_date`) para no romper el contrato.

**Por qué:** hoy todas las columnas aceptan `NULL` y no hay índices; eso permite datos incompletos y consultas lentas.

## Fase 8 — Filtro global de excepciones

**Archivo nuevo:** `src/common/filters/all-exceptions.filter.ts`

- [ ] Implementar `AllExceptionsFilter` (`@Catch()`).
- [ ] Diferenciar `HttpException` de errores desconocidos.
- [ ] Loguear el error y responder JSON uniforme:
  ```json
  { "statusCode": 400, "message": "...", "timestamp": "...", "path": "/events" }
  ```
- [ ] Registrarlo en `main.ts` con `app.useGlobalFilters(...)`.

**Por qué:** centraliza el manejo de errores y evita filtrar detalles internos o dejar excepciones sin formato consistente.

## Fase 9 — Pruebas

**Archivos:** `test/events.e2e-spec.ts` (nuevo) y specs unitarios si aplica.

- [ ] POST `/events` con campos faltantes → 400.
- [ ] POST `/events` con `title`/`source` demasiado largos → 400.
- [ ] POST `/events` con `action` inválida → 400.
- [ ] POST `/events` con payload sobredimensionado → 413.
- [ ] POST `/events` con payload no serializable → 400.
- [ ] GET `/health` con BD disponible → 200.
- [ ] GET `/health` con BD no disponible → 503.
- [ ] GET `/events` devuelve orden correcto y respeta el límite.
- [ ] GET `/events/source/:source` y `/events/entity/:entity` con parámetros inválidos → 400.

## Fase 10 — Verificación

- [ ] `npm run build` sin errores de TypeScript.
- [ ] `npm run lint`.
- [ ] `npm test`.
- [ ] `npm run test:e2e`.
- [ ] Prueba manual de los 6 endpoints con curl/Postman.
- [ ] Confirmar que los CRUDs clientes siguen integrando con `POST /events`.

---

## Resumen de archivos

| Archivo | Acción |
|---|---|
| `src/modules/events/dto/create-event.dto.ts` | Modificar: validaciones y límites |
| `src/main.ts` | Modificar: ValidationPipe, body limit, filtro |
| `src/modules/events/events.controller.ts` | Modificar: validar params |
| `src/modules/events/events.service.ts` | Modificar: validaciones, try/catch, ISO, límites |
| `src/modules/health/health.controller.ts` | Modificar: verificar BD |
| `src/database/database.module.ts` | Modificar: synchronize condicional y ruta |
| `src/database/entities/*.entity.ts` | Modificar: nullable, length, índices |
| `src/common/filters/all-exceptions.filter.ts` | Nuevo: filtro global |
| `src/modules/events/dto/event-param.dto.ts` | Opcional: validar params |
| `test/events.e2e-spec.ts` | Nuevo: pruebas preventivas |

## Riesgos y decisiones

- Cambiar `nullable` y longitudes requiere recrear la base de datos en desarrollo.
- Rechazar `action` inválida con 400 cambia levemente el comportamiento previo (`{ ok: false }` con 200); se documenta como mejora preventiva.
- No se agrega `@nestjs/throttler` para evitar una dependencia nueva; queda como iteración posterior.
- No se elimina el anti-patrón de 4 tablas: el plan respeta el diseño intencional del taller.

## Criterio de aceptación

El hub sigue aceptando `CREATE`, `UPDATE`, `DELETE` y `QUERY` con payloads válidos, y ahora rechaza con error claro los payloads inválidos, incompletos, sobredimensionados o con parámetros no válidos; `/health` refleja el estado real de la base de datos.
