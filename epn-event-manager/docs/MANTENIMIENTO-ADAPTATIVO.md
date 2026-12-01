# Documentación de Mantenimiento Adaptativo — EPN Event Manager

- **Estudiante:** Andrés Veas  
- **Tipo de mantenimiento:** Adaptativo  
- **Rama Git:** `mantenimiento-adaptativo`  

---

## 1. Diagnóstico de la Incidencia

Al analizar el código base de `epn-event-manager` se identificaron dos necesidades de adaptación al entorno externo de ejecución e integración:

1. **Formato de marcas de tiempo dependiente de la configuración regional del servidor:**
   - En `src/modules/events/events.service.ts` (líneas 26-27) y `src/modules/health/health.controller.ts` (línea 8), las fechas se generaban con `new Date().toLocaleString()`.
   - Esto produce formatos heterogéneos según el sistema operativo o idioma del equipo donde se ejecute el backend, incumpliendo el estándar internacional **UTC / ISO-8601** y dificultando la interoperabilidad y ordenamiento cronológico entre clientes externos.

2. **Falta de habilitación de CORS para clientes web externos:**
   - En `src/main.ts`, la aplicación NestJS no habilitaba CORS (`app.enableCors()`), impidiendo que aplicaciones web ejecutándose en otros orígenes o puertos (como `http://localhost:5000`) consuman la API desde el navegador.

---

## 2. Clasificación y Justificación

Estos cambios corresponden a **Mantenimiento Adaptativo** porque:
- No corrigen un fallo que impida la ejecución interna del servidor (mantenimiento correctivo), ni optimizan consultas o métricas internas (mantenimiento perfectivo).
- **Adaptan el software a estándares y reglas del entorno externo** (estándar internacional de fechas **UTC ISO-8601** y políticas **CORS** para interoperabilidad con clientes web), manteniendo intacto el contrato de los endpoints existentes (`POST /events`, `GET /events`, `GET /health`, `GET /stats`, etc.).

---

## 3. Cambios Aplicados (Antes vs. Después)

### 3.1. Estandarización de timestamps a UTC ISO-8601 en eventos
- **Archivo:** `src/modules/events/events.service.ts`
- **Commit:** `a544fcc`

**Antes:**
```ts
const localDate = new Date().toLocaleString();
```

**Después:**
```ts
const utcTimestamp = new Date().toISOString();
```
Aplicado de forma uniforme al registrar eventos `CREATE` (`recorded_at`), `UPDATE` (`timestamp`), `DELETE` (`createdAt`) y `QUERY` (`event_date`).

---

### 3.2. Estandarización de timestamp en `/health`
- **Archivo:** `src/modules/health/health.controller.ts`
- **Commit:** `91372d0`

**Antes:**
```ts
return { status: 'ok', timestamp: new Date().toLocaleString() };
```

**Después:**
```ts
return { status: 'ok', timestamp: new Date().toISOString() };
```

---

### 3.3. Habilitación de CORS en `main.ts`
- **Archivo:** `src/main.ts`
- **Commit:** `ae4d578`

**Antes:**
```ts
const app = await NestFactory.create(AppModule);
await app.listen(process.env.PORT ?? 3000);
```

**Después:**
```ts
const app = await NestFactory.create(AppModule);
app.enableCors();
await app.listen(process.env.PORT ?? 3000);
```

---

## 4. Verificación y Pruebas

Para verificar que los cambios funcionan correctamente y no introducen regresiones en el resto del sistema:

1. **Pruebas unitarias y E2E (dentro de `epn-event-manager/` con Node 22 LTS):**
   ```powershell
   npm run build
   npm test
   npm run test:e2e
   ```
2. **Pruebas funcionales sobre los endpoints:**
   - `GET http://localhost:3000/health` $\rightarrow$ devuelve `timestamp` en formato ISO-8601 UTC (ej. `2026-11-30T00:00:00.000Z`).
   - `POST http://localhost:3000/events` $\rightarrow$ registra eventos con marca de tiempo UTC en `db/events.sqlite`.
   - `GET http://localhost:3000/events` $\rightarrow$ lista los eventos manteniendo compatibilidad con los clientes conectados (ej. `crud-polimovie` en el puerto `5000`).
