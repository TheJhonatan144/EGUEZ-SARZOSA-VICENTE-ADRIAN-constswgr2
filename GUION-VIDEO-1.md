# Guion – Video 1: Mantenimiento Perfectivo (≈5 min)

## Antes de grabar (preparación, no se graba)

1. VS Code abierto en `fork-profe`, con **2 terminales**: T1 (servidor) y T2 (comandos).
2. T1: `git checkout main` → `cd epn-event-manager` → `npm run start`.
3. **Solo si la base no tiene ya un evento de hoy** (ahora sí lo tiene, el que mandaste antes, así que puedes saltarte este paso), manda uno en T2. Si mandas más eventos, los números del guion (9 y 6) cambiarán un poco: di los que te salgan.
   ```powershell
   Invoke-RestMethod -Method Post -Uri http://localhost:3000/events -ContentType 'application/json' -Body '{"source":"crud-canciones","entity":"cancion","action":"CREATE","title":"Cancion creada","description":"demo","payload":{"id":1,"nombre":"Vasija de barro"}}'
   ```
4. Ten a mano `$HOME\Downloads\evidencia-perfectivo.mjs`.
5. Sube el tamaño de fuente de la terminal y del editor (Ctrl + `+`) para que se lea en el video.

---

## 1. Introducción (0:00 – 0:30)

| Lo que dices | Lo que se ve en pantalla |
|---|---|
| “Hola, soy **[tu nombre]**. En este video presento el **mantenimiento perfectivo** del EPN Event Manager.” | VS Code con el árbol de `fork-profe` y la carpeta `epn-event-manager` abierta. |
| “El mantenimiento perfectivo consiste en **mejorar algo que ya funciona**: el rendimiento, la calidad del código o agregar valor, sin cambiar lo que el sistema promete a sus clientes.” | La misma vista (o el archivo `MANTENIMIENTO-PERFECTIVO.md`, sección 3). |
| “El Event Manager es un backend en NestJS que recibe eventos de varios CRUD y los guarda en **cuatro tablas separadas**: create, update, delete y query. Ese diseño es malo a propósito.” | Expande `src/database/entities` y muestra los 4 archivos `*-event.entity.ts`. |

## 2. Diagnóstico: el problema en vivo (0:30 – 1:30)

| Lo que dices | Lo que se ve en pantalla |
|---|---|
| “Primero muestro la versión **original**, que está en la rama main.” | T1 con el servidor corriendo; abajo a la izquierda se ve la rama **main**. |
| “Voy a correr un script que prueba los endpoints de lectura: el historial, la paginación y las estadísticas.” | T2: escribes `node $HOME\Downloads\evidencia-perfectivo.mjs` y presionas Enter. |
| “**Problema 1, el orden.** El historial debería ir del evento más antiguo al más nuevo, pero el primero que aparece es el de **hoy, noviembre**, antes que los de **mayo**. Está desordenado.” | Señala con el mouse la sección **1. GET /events**, la línea `create_events 11/27/2026…` arriba de las de `5/5/2026`. |
| “Además, las fechas vienen en formatos distintos: unas en inglés con AM, otras en español con ‘p. m.’.” | Señala `AM` y `p. m.` en las líneas. |
| “**Problema 2, no hay paginación.** Pedí solo 5 eventos y me devolvió todos.” | Sección **2**: `Eventos devueltos: 9` y `La API ignora limit/order`. |
| “**Problema 3, las estadísticas mienten.** Stats dice que hay 6 eventos, pero en realidad hay 9.” | Sección **3**: el JSON con `"total": 6` y la línea `NO COINCIDEN`. |

## 3. Causa en el código (1:30 – 2:30)

| Lo que dices | Lo que se ve en pantalla |
|---|---|
| “¿Por qué pasa esto? Vamos al servicio de eventos.” | Abre `src/modules/events/events.service.ts` (rama main). |
| “En `findAll` se hacen **cuatro consultas, una tras otra**, una por cada tabla. Y este mismo bloque está **copiado y pegado** en `findBySource` y `findByEntity`.” | Ve a la **línea 88–93** (los 4 `await this.xxxRepo.find()`), luego baja a la **línea 116** para mostrar que se repite. |
| “Para ordenar, compara las fechas **como texto** con `localeCompare`. Alfabéticamente ‘11’ va antes que ‘5’, porque compara el primer carácter: ‘1’ es menor que ‘5’. Por eso noviembre sale antes que mayo.” | **Línea 110**: `return ta.localeCompare(tb);` (selecciónala). |
| “Y en `getStats` el total solo suma create, update y delete. **Se olvida de la tabla query.**” | **Líneas 133–142**: resalta `total: createCount + updateCount + deleteCount`. |
| “El sistema funciona, guarda y responde, pero los datos de lectura no son confiables. Eso es lo que voy a mejorar.” | La misma vista. |

## 4. Intervención: la solución (2:30 – 3:45)

| Lo que dices | Lo que se ve en pantalla |
|---|---|
| “Mi solución está en la rama `mantenimiento-perfectivo`.” | T1: `Ctrl+C` para detener el servidor. T2: `git checkout mantenimiento-perfectivo`. La barra inferior cambia de rama. |
| “Este es el diff contra el código original.” | T2: `git diff main --stat` (se ven los 4 archivos cambiados). |
| “**Uno:** creé un catálogo único de las cuatro tablas, con el nombre de la columna de fecha de cada una. Así se elimina el código repetido.” | `events.service.ts`, **línea 100**: `private get tables()`. |
| “**Dos:** un solo método, `findAcrossTables`, consulta las cuatro tablas **en paralelo** con `Promise.all`. Lo usan `findAll`, `findBySource` y `findByEntity`.” | **Línea 114** (`findAcrossTables`), luego **líneas 160–174** para mostrar que los 3 métodos lo reutilizan. |
| “**Tres:** cada evento se normaliza y se le agrega `occurredAt`, la fecha en formato ISO en UTC. Para eso hice un parser que entiende fechas ISO, en inglés y en español.” | **Línea 130** (`normalize`), luego abre `utils/event-date.util.ts` y muestra el comentario de arriba con los 3 formatos. |
| “**Cuatro:** se ordena por milisegundos reales, no por texto.” | **Línea 141**: `sortChronologically`. |
| “**Cinco:** agregué paginación opcional con `limit`, `offset` y `order`. Si no se mandan, responde igual que antes.” | Abre `events.controller.ts`, **línea 24** (`@Get()` con los `@Query`). |
| “**Seis:** las estadísticas ahora cuentan las cuatro tablas y agregan métricas nuevas: porcentajes, eventos por sistema, por entidad y el último evento. Los agrupados se calculan con `GROUP BY` en la base de datos.” | `events.service.ts`, **línea 178** (`countGroupedBy`) y **línea 200–210** (`getStats`, la línea `const total = ... + queryCount`). |
| “No toqué la forma en que se guardan los eventos: eso corresponde a mis compañeros de correctivo y adaptativo. Y mantuve las cuatro tablas, como pide el taller.” | Sube a `registerEvent` (arriba del archivo) para mostrar que sigue igual. |

## 5. Prueba: el después (3:45 – 4:30)

| Lo que dices | Lo que se ve en pantalla |
|---|---|
| “Levanto el servidor con la versión mejorada.” | T1: `npm run start`, espera a `Nest application successfully started`. |
| “Corro exactamente el mismo script.” | T2: `node $HOME\Downloads\evidencia-perfectivo.mjs`. |
| “Ahora el orden es correcto: primero mayo, y el evento de hoy queda al final. El script lo confirma con **SI**.” | Sección **1**: últimas líneas con `2026-11-28T…` al final y `Orden cronologico correcto: SI`. |
| “La fecha sale como 28 de noviembre porque está en **UTC**, la Z del final. Ecuador está cinco horas atrás. Guardarla en UTC es lo correcto para ordenar sin ambigüedad.” | Señala la `Z` de la fecha. |
| “La paginación funciona: pedí 5 y llegaron 5, con una respuesta más liviana.” | Sección **2**: `Eventos devueltos: 5` y `% mas liviana`. |
| “Y las estadísticas cuadran: total 9, igual que los eventos reales. Además se ven las métricas nuevas: porcentajes, eventos por sistema y por entidad.” | Sección **3**: `"total": 9`, `COINCIDEN`, y señala `percentages`, `bySource`, `byEntity`, `lastEventAt`. |
| “Delete sale en cero por un bug que corrige mi compañero de **correctivo**: los DELETE no se guardan. Cuando se integre su arreglo, mis métricas lo van a contar solas.” | Señala `"delete": 0`. |

## 6. Justificación y cierre (4:30 – 5:00)

| Lo que dices | Lo que se ve en pantalla |
|---|---|
| “¿Por qué esto es **perfectivo**? No es correctivo, porque el sistema no se caía: funcionaba, pero mal optimizado. No es adaptativo, porque no responde a un cambio externo. Y no es preventivo, porque no agregué validaciones de entrada.” | `MANTENIMIENTO-PERFECTIVO.md`, sección **3. Justificación**. |
| “Es perfectivo porque **mejoré algo que ya funcionaba**: eliminé código duplicado, el ordenamiento es correcto, hay paginación y nuevas métricas, **sin romper el contrato**: mismas rutas y mismas claves de respuesta.” | Sección **4. Evidencia**, la tabla Antes / Después. |
| “Eso es todo, gracias.” | La misma tabla. |

---

### Consejos rápidos
- Practícalo una vez completo antes de grabar; si te pasas de tiempo, acorta la parte 4 (muestra solo `tables`, `findAcrossTables` y `getStats`).
- Si algo falla en vivo, detén la grabación y repite esa sección: luego unes los cortes.
- Si el profe pregunta por el rendimiento: `better-sqlite3` es síncrono, así que `Promise.all` no acelera mucho hoy; la ganancia real es el orden correcto, la paginación, el `GROUP BY` en la base y el código sin duplicar.
