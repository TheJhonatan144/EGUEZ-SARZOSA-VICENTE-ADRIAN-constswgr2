# Estándar de Clean Code, Logs, Pruebas (≥ 80%) y CI para los 4 CRUDs (T.06)

Guía técnica común para los 4 CRUDs ubicados en `cruds/` (`polimovie`, `crud-canciones-ecuatorianas`, `crud-torneos-karate`, `crud-postres`).

---

## 1. Arquitectura en Capas (SRP)

Cada CRUD debe separar responsabilidades en directorios claros bajo `src/`:

- `src/config/`: Constantes y variables de entorno (sin *magic numbers* ni URLs hardcodeadas en la lógica).
- `src/controllers/`: Solo lectura de `req`, invocación de servicios y envío de respuestas HTTP (`res`).
- `src/services/`: Reglas de negocio, validaciones de dominio y emisión de eventos al `epn-event-manager`.
- `src/repositories/` (o `src/stores/`): Persistencia pura (archivos JSON, SQLite o memoria).
- `src/clients/`: Cliente HTTP desacoplado para comunicarse con `epn-event-manager`.
- `src/utils/logger.js`: Logger estructurado con niveles `DEBUG`, `INFO`, `WARN`, `ERROR`.
- `src/server.js` (o `app.js`): Solo configuración de rutas/middlewares y arranque del servidor.

---

## 2. Reglas de Clean Code (Capítulo 3)

1. **Nombrado auto-explicativo:** Nombres de funciones con verbo + sustantivo (`createMovie`, `validateEventPayload`); evitar abreviaturas ambiguas (`d`, `res1`, `tmp`).
2. **Funciones cortas y SRP:** Máximo ~25–30 líneas por función; una única razón para cambiar.
3. **Sin *God Objects*:** Dividir archivos monolíticos (ej. `server.js` o `app.js` de +150 líneas) en módulos pequeños.
4. **Sin valores mágicos:** Extraer puertos, límites, códigos de estado y rutas base a `src/config/constants.js`.

---

## 3. Estrategia de Logs Estructurados

Cada entrada de log debe incluir `timestamp` (UTC ISO-8601), `level`, `context` y `message`:

- **`DEBUG`**: Trazas internas (filtros, payloads recibidos, rutas evaluadas).
- **`INFO`**: Operaciones exitosas (arranque del servidor, creación/actualización/eliminación de recurso).
- **`WARN`**: Entradas inválidas (`400`), recurso no encontrado (`404`), o fallo temporal al notificar a `epn-event-manager`.
- **`ERROR`**: Fallos de disco/BD o excepciones no controladas (`500`).

---

## 4. Pruebas Unitarias y Cobertura ≥ 80%

- Usar `node:test` + `c8` (o Jest/Vitest) cubriendo al menos **80% de líneas, ramas y funciones** en la lógica de negocio (`services`, `validators`, `repositories`, `clients`).
- Configurar en `package.json`:
  - `"lint"`: `eslint src tests`
  - `"build"`: `node --check src/server.js` (o `tsc`/`nest build` si usa TypeScript)
  - `"test"`: ejecución de pruebas
  - `"test:cov"`: ejecución con umbral `--lines 80 --branches 80 --functions 80`

---

## 5. Plantilla de Pipeline CI (`.github/workflows/ci-crud-<nombre>.yml`)

```yaml
name: CI Pipeline - CRUD <Nombre>

on:
  pull_request:
    branches: [main, develop]
    paths:
      - "cruds/<nombre>/**"
      - ".github/workflows/ci-crud-<nombre>.yml"
  push:
    branches: [main, develop]
    paths:
      - "cruds/<nombre>/**"

jobs:
  quality-gate:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: cruds/<nombre>
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - run: npm ci
      - run: npm run lint
      - run: npm run build
      - run: npm test
      - run: npm run test:cov
```
