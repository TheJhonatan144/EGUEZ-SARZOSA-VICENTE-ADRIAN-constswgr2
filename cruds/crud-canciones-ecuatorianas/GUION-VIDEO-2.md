# Guion – Video 2: CRUD Canciones Ecuatorianas (≈3–4 min)

## Antes de grabar
- **Terminal 1** (en `fork-profe`): `git checkout mantenimiento-perfectivo` → `cd epn-event-manager` → `npm run start`
- **Terminal 2** (en `crud-canciones-ecuatorianas`): `npm start`
- Navegador abierto en **http://localhost:4000**

---

### 1. Presentación (≈20 s)
**Dices:** “Hola, soy [tu nombre]. Este es mi CRUD de **Canciones Ecuatorianas**, hecho en Node.js con Express. Cada acción que hago aquí envía un evento de forma **asíncrona** al EPN Event Manager.”
**Pantalla:** el navegador con la app abierta.

### 2. El código, rápido (≈50 s)
**Dices:** “Cuando creo una canción, primero la guardo y luego llamo a `publish`, que envía el evento CREATE.”
**Pantalla:** `src/server.js`, **líneas 68–72**.

**Dices:** “`publish` no espera al Event Manager: solo pone el evento en una cola y el CRUD responde de inmediato. Un proceso en segundo plano lo envía después.”
**Pantalla:** `src/event-publisher.js`, **líneas 39–43** (`cola.push` y `setImmediate`).

**Dices:** “Si el Event Manager está caído, el evento se reintenta solo, esperando cada vez un poco más, y no se pierde.”
**Pantalla:** `src/event-publisher.js`, **líneas 69–71**.

### 3. Demo del CRUD (≈1 min)
**Dices:** “Creo una canción.”
**Pantalla:** llena el formulario (ej. *Chola cuencana*, *Rafael Carpio Abad*, *Pasillo*, *1940*) → **Guardar**.

**Dices:** “La edito…, la busco…, y la elimino.”
**Pantalla:** **Editar** → cambia el año → **Actualizar**. Escribe “chola” en el buscador → **Buscar**. **Eliminar** → Aceptar.

**Dices:** “A la derecha se ve cada evento enviado: CREATE, UPDATE, QUERY y DELETE. Y abajo las estadísticas del Event Manager subiendo en vivo.”
**Pantalla:** señala el panel **Publicador de eventos** y el cuadro **GET /stats** (mira `bySource`: aparece `crud-canciones-ecuatorianas`).

### 4. Prueba de que es asíncrono (≈1 min)
**Dices:** “Ahora apago el Event Manager.”
**Pantalla:** Terminal 1 → `Ctrl+C`. En la app, el cuadro del hub se pone **rojo**.

**Dices:** “Aun así, el CRUD sigue funcionando: creo otra canción y responde al instante. El evento queda **en cola** y se reintenta.”
**Pantalla:** crea otra canción (ej. *Vasija de barro*). Señala **en cola: 1** y **reintentos** subiendo.

**Dices:** “Prendo el Event Manager otra vez… y el evento pendiente se envía solo.”
**Pantalla:** Terminal 1 → `npm run start`. Espera unos segundos: **en cola** vuelve a 0, el evento sale como *enviado* y el cuadro se pone **verde**.

### 5. Cierre (≈20 s)
**Dices:** “Así el CRUD no depende de que el Event Manager esté disponible: si falla, los eventos esperan y se envían después. Gracias.”
**Pantalla:** la app con todos los eventos enviados.

---

**Ojo:** el DELETE se envía (se ve en el panel), pero el Event Manager no lo guarda por el bug que corrige el compañero de **correctivo**. Si lo ves en `/stats` con `delete: 0`, puedes mencionarlo en una frase.
