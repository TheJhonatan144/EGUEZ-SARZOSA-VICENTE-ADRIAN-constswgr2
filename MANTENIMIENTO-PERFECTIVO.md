# Mantenimiento Perfectivo – EPN Event Manager

Rama: `mantenimiento-perfectivo` · Archivos tocados:

- `epn-event-manager/src/modules/events/events.service.ts` (métodos de lectura y `getStats`)
- `epn-event-manager/src/modules/events/events.controller.ts` (paginación opcional en `GET /events`)
- `epn-event-manager/src/modules/events/utils/event-date.util.ts` (nuevo: normalizador de fechas)
- `epn-event-manager/scripts/evidencia-perfectivo.mjs` (nuevo: script de evidencia antes/después)

`registerEvent` (escritura) **no se tocó**: el bug de DELETE es del correctivo y el formato de fecha es del adaptativo.

---

## 1. Diagnóstico (¿qué encontré?)

| # | Endpoint | Incidencia | Por qué aparece |
|---|----------|-----------|-----------------|
| P1 | `GET /events` | El historial sale **desordenado**: eventos de noviembre aparecen antes que los de mayo. | Cada tabla guarda la fecha en una columna distinta (`recorded_at`, `timestamp`, `createdAt`, `event_date`) y como **texto local** (`toLocaleString`). Se ordena con `localeCompare`, o sea alfabéticamente: `"11/27/2026…"` < `"5/5/2026…"` porque `"1"` < `"5"`. Además hay fechas en formato es (`p. m.`) y en-US (`AM`) mezcladas. |
| P2 | `GET /stats` | El `total` no coincide con los eventos reales (7 vs 11). | `getStats` cuenta solo 3 tablas; olvida `query_events`. Sin métricas útiles (por sistema, por entidad, último evento). |
| P3 | `GET /events`, `/source/:s`, `/entity/:e` | Código duplicado: 4 consultas copiadas y pegadas en cada método, ejecutadas una tras otra (`await` secuencial). Sin paginación: siempre devuelve todo. | Consecuencia directa del anti-patrón de 4 tablas. |

## 2. Intervención (antes vs después)

**Antes – `findAll`**
```ts
const creates = await this.createRepo.find();
const updates = await this.updateRepo.find();
const deletes = await this.deleteRepo.find();
const queries = await this.queryRepo.find();
// ...
const ta = ra.recorded_at ?? ra.timestamp ?? ra.createdAt ?? ra.event_date ?? '';
return ta.localeCompare(tb);   // ordena TEXTO, no fechas
```

**Después – catálogo único + consultas en paralelo + fecha normalizada**
```ts
private get tables(): EventTable[] {
  return [
    { name: 'create_events', repo: this.createRepo, dateField: 'recorded_at' },
    { name: 'update_events', repo: this.updateRepo, dateField: 'timestamp' },
    { name: 'delete_events', repo: this.deleteRepo, dateField: 'createdAt' },
    { name: 'query_events',  repo: this.queryRepo,  dateField: 'event_date' },
  ];
}

private async findAcrossTables(where = {}) {
  const results = await Promise.all(
    this.tables.map(async (t) => (await t.repo.findBy(where)).map((r) => this.normalize(r, t))),
  );
  return this.sortChronologically(results.flat());   // ordena por milisegundos
}
```
`normalize` agrega `occurredAt` en ISO‑8601 (UTC) usando `parseEventDate`, que entiende ISO, en‑US y es‑EC. `findAll`, `findBySource` y `findByEntity` ahora reutilizan el mismo método.

**Antes – `getStats`**
```ts
return { create, update, delete, total: create + update + delete };  // falta query
```
**Después**
```ts
{ create, update, delete, total /* incluye query */,
  query, percentages, bySource, byEntity, lastEventAt, generatedInMs }
```
`bySource` / `byEntity` se calculan con `GROUP BY` en SQL (no se traen todas las filas a memoria).

**Nuevo – paginación opcional:** `GET /events?limit=10&offset=0&order=desc`. Sin parámetros responde igual que antes.

## 3. Justificación (¿por qué es PERFECTIVO?)

- El sistema **ya funcionaba** (guardaba y respondía); no se corrige un fallo que lo tumbe → no es correctivo.
- No responde a un cambio del entorno/regla externa → no es adaptativo (no cambié el formato con el que se **guarda** la fecha).
- No es blindaje ante entradas inválidas → no es preventivo.
- Sí es **mejora de algo que funciona**: calidad interna (se elimina duplicación), rendimiento (consultas en paralelo, `GROUP BY` en BD, paginación que reduce el payload ~54 %) y **valor agregado** (nuevas métricas y orden cronológico útil para reportes).
- **Se respeta el contrato**: mismas rutas, mismas claves de respuesta (`create/update/delete/total`, `_table`, campos originales); todo lo nuevo es aditivo. Y se mantiene el anti‑patrón de 4 tablas como pide la guía.

## 4. Evidencia (resultado real del script)

`node scripts/evidencia-perfectivo.mjs http://localhost:3000`

| Prueba | Antes (main) | Después |
|---|---|---|
| Primer evento de `/events` | `11/27/2026 10:59 AM` (el más nuevo ❌) | `2026-05-05T19:21:04Z` (el más antiguo ✅) |
| ¿Orden cronológico? | No confiable | **SI** |
| `/events?limit=5&order=desc` | Ignora parámetros, 11 eventos, 2522 B | 5 eventos, 1364 B (**54 % menos**) |
| `/stats.total` vs eventos reales | 7 vs 11 → **NO COINCIDEN** | 11 vs 11 → **COINCIDEN** |
| Métricas extra | — | `query`, `percentages`, `bySource`, `byEntity`, `lastEventAt` |

> Nota: `delete` sale en 0 porque el bug de `DELETE` (no hace `save`) es del compañero de **correctivo**. Cuando se integre su arreglo, las métricas lo reflejarán solas.
>
> Honestidad técnica: el driver `better-sqlite3` es síncrono, así que `Promise.all` no da un gran salto de velocidad hoy; la ganancia real está en el orden correcto, el `GROUP BY` en SQL, la paginación y el código sin duplicación (y quedaría listo si se cambia a un motor asíncrono como PostgreSQL).

---

## Guion sugerido para el VIDEO 1 (≈5 min)

1. **(0:00–0:30) Intro.** Nombre, tema que te tocó: *Mantenimiento Perfectivo* y qué significa (mejorar algo que ya funciona).
2. **(0:30–1:30) Diagnóstico en vivo con la versión ANTES.** Antes de grabar copia `scripts/evidencia-perfectivo.mjs` a tu Escritorio (al cambiar a `main` desaparece). Luego `git checkout main`, `npm run start`, y en otra terminal `node $HOME\Desktop\evidencia-perfectivo.mjs`. Muestra: orden al revés, `limit` ignorado, total 7 vs 11.
3. **(1:30–2:30) Causa en el código.** Abre `events.service.ts` en `main`: los 4 `await` seguidos, el `localeCompare` sobre textos de fecha, `getStats` sin `queryCount`.
4. **(2:30–3:45) Intervención.** `git checkout mantenimiento-perfectivo`, muestra el diff (`git diff main -- epn-event-manager/src`): catálogo `tables`, `findAcrossTables`, `parseEventDate`, nuevo `getStats`, paginación en el controller.
5. **(3:45–4:30) Prueba después.** Reinicia el server y corre el script: orden SI, 54 % menos, COINCIDEN, nuevas métricas.
6. **(4:30–5:00) Justificación.** Por qué es perfectivo y no correctivo/adaptativo/preventivo (sección 3).
