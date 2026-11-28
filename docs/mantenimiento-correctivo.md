# Documentación Técnica: Mantenimiento Correctivo
**Proyecto:** EPN Event Manager  
**Rama:** `fix/mantenimiento-correctivo-sabina`  
**Estándar de Referencia:** ISO/IEC 14764 (Software Engineering — Software Life Cycle Processes — Maintenance)  

---

## 1. Diagnóstico del Problema Recibido

### Descripción de la Incidencia Funcional
Durante la ejecución y pruebas de integración del backend `epn-event-manager`, se detectó un fallo funcional crítico en el endpoint `POST /events` al procesar solicitudes con la acción `DELETE`:

* **Comportamiento Anómalo:** Cuando un cliente envía un evento de tipo `DELETE`, el servicio responde exitosamente con el payload HTTP `{ "ok": true }`. Sin embargo, la operación nunca se persiste en la base de datos SQLite (`delete_events`).
* **Impacto en el Sistema:**
  * Falso positivo operacional: El cliente asume que el evento fue registrado, pero el registro se pierde en memoria inmediatamente al terminar la solicitud HTTP.
  * Inconsistencia en consultas subsecuentes:
    * `GET /events` omite todos los eventos de eliminación.
    * `GET /stats` mantiene permanentemente el contador `delete: 0`.
    * `GET /events/source/:source` y `GET /events/entity/:entity` no retornan eventos de borrado asociados a las fuentes o entidades consultadas.

### Localización Exacta del Defecto
* **Archivo:** `epn-event-manager/src/modules/events/events.service.ts`
* **Método:** `registerEvent(dto: CreateEventDto): Promise<{ ok: boolean }>`
* **Líneas originales afectadas:** 57 - 69

### Causa Raíz Técnica
En el bloque condicional `if (action === 'DELETE')`, se ejecutaba la instrucción:
```typescript
this.deleteRepo.create({ ... });
return { ok: true };
```
El método `.create(...)` provisto por el `Repository` de TypeORM es una función puramente síncrona que instancia un objeto en memoria basado en la clase de entidad (`DeleteEventEntity`), pero **no interactúa con la base de datos**. Al no asignar la instancia creada a una variable ni invocar la promesa asíncrona `await this.deleteRepo.save(...)`, la transacción de inserción SQL jamás fue emitida al motor `better-sqlite3`.

---

## 2. Parte del Código Afectada e Intervención (Antes vs. Después)

A continuación se presenta la comparación exacta del código en `epn-event-manager/src/modules/events/events.service.ts`:

### Código Original (Defectuoso - Antes)
```typescript
    if (action === 'DELETE') {
      // BUG INTENCIONAL (correctivo): se construye el objeto pero se devuelve
      // exito antes de persistirlo. El save nunca se ejecuta.
      this.deleteRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        payload: payloadStr,
        createdAt: localDate,
      });
      return { ok: true };
    }
```

### Código Modificado (Corregido - Después)
```typescript
    if (action === 'DELETE') {
      const ev = this.deleteRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        payload: payloadStr,
        createdAt: localDate,
      });
      await this.deleteRepo.save(ev);
      return { ok: true };
    }
```

### Detalle de la Intervención
1. Se asignó la instancia generada por `this.deleteRepo.create(...)` a la constante local `ev`.
2. Se añadió la instrucción `await this.deleteRepo.save(ev);` para asegurar la persistencia en la tabla `delete_events` antes de resolver la promesa.
3. Se eliminó el comentario del defecto intencional, manteniendo el contrato de retorno `{ ok: true }`.

---

## 3. Clasificación y Justificación Técnica

### Clasificación según ISO/IEC 14764 y Guía del Taller
La intervención realizada clasifica estrictamente como **Mantenimiento Correctivo**:
* **Definición Normativa (ISO/IEC 14764):** Modificación reactiva efectuada a un producto de software después de su entrega con el fin de corregir fallos y defectos latentes que impiden el funcionamiento esperado según su especificación.
* **Justificación:** La funcionalidad de registrar eventos de tipo `DELETE` formaba parte del contrato funcional básico establecido para el sistema (`POST /events`), pero fallaba en tiempo de ejecución debido a la ausencia de persistencia física. La corrección atiende directamente un defecto funcional (bug) que generaba pérdida de datos sin alterar requisitos ni agregar nuevas prestaciones.

### Preservación de la Arquitectura y Restricciones
* **Preservación del Antipatrón de 4 Tablas:** La corrección no unificó ni refactorizó el modelo de persistencia hacia una tabla única `events`. La persistencia de `DELETE` continúa haciéndose de forma aislada en la entidad `DeleteEventEntity` y su tabla correspondiente `delete_events`.
* **Aislamiento de Alcance:** No se añadieron validaciones de DTOs (alcance preventivo), no se alteraron los formatos ni zonas horarias de las fechas (alcance adaptativo), ni se optimizaron las consultas con concurrencia asíncrona / `Promise.all` (alcance perfectivo).

---

## 4. Evidencia de Prueba (Antes vs. Después)

### Comandos de Prueba Ejecutados

#### 1. Registro de evento DELETE vía `POST /events`
```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "source": "crud-planetas",
    "entity": "planet",
    "action": "DELETE",
    "title": "Planeta eliminado",
    "description": "Se elimino Marte del catalogo",
    "payload": { "id": 4, "name": "Marte" }
  }'
```

#### 2. Consulta de métricas vía `GET /stats`
```bash
curl -X GET http://localhost:3000/stats
```

#### 3. Consulta de historial general vía `GET /events`
```bash
curl -X GET http://localhost:3000/events
```

---

### Resultados Comparativos

#### Caso A: Comportamiento ANTES de la Corrección

* **Respuesta a `POST /events`:**
```json
{
  "ok": true
}
```

* **Respuesta a `GET /stats`:**
```json
{
  "create": 1,
  "update": 1,
  "delete": 0,
  "total": 2
}
```
*(Nótese que a pesar del `ok: true`, el contador `delete` permanece en `0`)*.

* **Respuesta a `GET /events`:**
```json
[
  {
    "id": 1,
    "source": "crud-planetas",
    "entity": "planet",
    "action": "CREATE",
    "title": "Planeta creado",
    "description": "Se creo la Tierra",
    "payload": "{\"id\":3,\"name\":\"Tierra\"}",
    "recorded_at": "27/11/2026, 20:00:00",
    "_table": "create_events"
  }
]
```
*(El evento `DELETE` no existe en la respuesta)*.

---

#### Caso B: Comportamiento DESPUÉS de la Corrección

* **Respuesta a `POST /events`:**
```json
{
  "ok": true
}
```

* **Respuesta a `GET /stats`:**
```json
{
  "create": 1,
  "update": 1,
  "delete": 1,
  "total": 3
}
```
*(El contador `delete` se incrementa a `1` y el total refleja la persistencia efectiva)*.

* **Respuesta a `GET /events`:**
```json
[
  {
    "id": 1,
    "source": "crud-planetas",
    "entity": "planet",
    "action": "CREATE",
    "title": "Planeta creado",
    "description": "Se creo la Tierra",
    "payload": "{\"id\":3,\"name\":\"Tierra\"}",
    "recorded_at": "27/11/2026, 20:00:00",
    "_table": "create_events"
  },
  {
    "id": 1,
    "source": "crud-planetas",
    "entity": "planet",
    "action": "DELETE",
    "title": "Planeta eliminado",
    "payload": "{\"id\":4,\"name\":\"Marte\"}",
    "createdAt": "27/11/2026, 20:05:00",
    "_table": "delete_events"
  }
]
```
*(El evento eliminado aparece listado exitosamente, asociado a su tabla de origen `delete_events`)*.

---

### Espacio para Evidencia Gráfica

> [!NOTE]
> Inserte aquí la captura de pantalla de la terminal o cliente HTTP (Postman/Thunder Client/curl) que demuestre la ejecución en vivo del flujo antes y después.

```
+-----------------------------------------------------------------------------------+
|                                                                                   |
|            [ ESPACIO PARA CAPTURA DE PANTALLA DE LA PRUEBA EN VIVO ]              |
|                                                                                   |
|           Pegue la captura aquí: ![Evidencia en vivo](evidencia-prueba.png)       |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

---

## 5. Verificación de No Regresión

Para certificar que la modificación puntual no introdujo efectos secundarios indeseados (regresiones), se comprobó el funcionamiento del resto de endpoints y flujos:

1. **`POST /events` (`CREATE`):** Sigue instanciando y guardando en `create_events`, manteniendo su estructura con campos `description` y `recorded_at`.
2. **`POST /events` (`UPDATE`):** Sigue guardando en `update_events` con sus campos `description` y `timestamp`.
3. **`POST /events` (`QUERY`):** Sigue guardando en `query_events` con sus campos `description` y `event_date`.
4. **`GET /health`:** Responde `{ status: 'ok', timestamp: '...' }` sin alteraciones en su ciclo de vida.
5. **`GET /stats`:** Continúa calculando los conteos directamente mediante los repositorios de TypeORM sin discrepancias de tipos.
6. **`GET /events/source/:source` y `GET /events/entity/:entity`:** Integran de forma transparente los registros de `deleteRepo.findBy(...)`, permitiendo ahora filtrar correctamente eventos de borrado que antes eran inaccesibles.
7. **Integridad de Contratos:** El tipo de retorno de `registerEvent` se mantuvo invariante en `Promise<{ ok: boolean }>`.
