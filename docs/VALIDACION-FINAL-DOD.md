# Validación final de DoD y Revisión Cruzada (Issue #14)

| Campo | Valor |
|---|---|
| Issue | [#14 — \[Task\] Revisión cruzada (Peer Code Review) y validación final de DoD](https://github.com/TheJhonatan144/EGUEZ-SARZOSA-VICENTE-ADRIAN-constswgr2/issues/14) |
| Rama | `docs/14-validacion-final-dod` |
| Responsable | Jeimy-Jhair |
| Fecha de validación | 2026-12-14 |
| Base evaluada | `origin/main` @ `683d7bc` |
| Repositorio | `TheJhonatan144/EGUEZ-SARZOSA-VICENTE-ADRIAN-constswgr2` |
| Tablero | [GitHub Project #1](https://github.com/users/AndresVeas/projects/1) |

---

## 1. Resumen ejecutivo

**Veredicto global: ❌ DoD NO cumplido todavía.** El issue #14 no puede cerrarse.

| Criterio DoD | Veredicto | Motivo |
|---|---|---|
| 1. Clean Code y arquitectura | ⚠️ Parcial | Capas correctas en los CRUDs; `events.service.ts` del hub aún concentra validación + persistencia (mejora en PR #21) |
| 2. Logs estructurados | ⚠️ Parcial | CRUDs con logger de 4 niveles; hub usa `Logger` de Nest solo en 2 archivos (issue #4 abierto) |
| 3. Pruebas y cobertura ≥ 80% | ❌ No | Cobertura real del hub = **0%**; el paso de CI es vacuo (ver H-01). Issue #7 abierto |
| 4. Pipeline de CI en verde | ⚠️ Parcial | Runs recientes en verde, pero #16 y #17 se mergearon sin checks y el gate de cobertura no mide nada |
| 5. Documentación | ⚠️ Parcial | READMEs de CRUDs y estándar #20 presentes; pendiente integrar |
| 6. Code Review aprobado (≥ 1) | ❌ No | **0 aprobaciones** en los 8 PRs del repositorio |

Criterios de aceptación del issue:

- [ ] Todos los PRs integrados cuentan con ≥ 1 aprobación de par → **NO** (0 aprobaciones).
- [ ] Tablero actualizado con todos los tickets en `Done` → **NO VERIFICABLE** con el token actual (falta scope `read:project`).

---

## 2. Metodología

Fuentes de evidencia, todas consultadas el 2026-12-14:

- `gh pr list/view` (estado, revisiones, checks, archivos cambiados, revisor solicitado).
- `gh run list/view --log` (resultado y salida de cobertura de cada pipeline).
- `git show origin/<rama>:<archivo>` (inspección estática sin alterar ramas).
- Ejecución local en `epn-event-manager`: `npx eslint`, `npm run build`, `npm test` y `npx jest --coverage` (con la invocación del CI y con la invocación corregida).
- Tablero: intento de consulta vía GraphQL (`gh project item-list`), bloqueado por permisos.

No se modificó ningún código de producción; esta rama solo agrega este documento.

---

## 3. Revisión por Pull Request

| PR | Issue | Rama | Autor | Revisor del anillo | CI | Aprobaciones | Veredicto DoD |
|---|---|---|---|---|---|---|---|
| #15 | #1 | `chore/1-governance-ci` | AndresVeas | Jeimy-Jhair | ✅ verde | ❌ 0 | ❌ Mergeado sin aprobación |
| #16 | #2 | `mantenimiento-adaptativo` | AndresVeas | Jeimy-Jhair | ❌ sin checks | ❌ 0 | ❌ Mergeado sin CI ni aprobación |
| #17 | #2 | `feat/2-consolidar-mantenimientos` | AndresVeas | Jeimy-Jhair | ❌ sin checks | ❌ 0 | ❌ Mergeado sin CI ni aprobación |
| #18 | #10 | `feat/10-crud-canciones` | TheJhonatan144 | AndresVeas | — | — | ➖ Cerrado (duplicado de #19) |
| #19 | #10 | `feat/10-crud-canciones` | TheJhonatan144 | AndresVeas | ✅ verde | ❌ 0 (pendiente) | ⚠️ Técnicamente aprobable, sin aprobación |
| #20 | #8 | `docs/8-crud-clean-code-standard` | AndresVeas | Jeimy-Jhair | ✅ verde | ❌ 0 (pendiente) | ⚠️ Técnicamente aprobable, sin aprobación |
| #21 | #3 | `refactor/3-events-service-srp` | AndresVeas | Jeimy-Jhair | ✅ verde | ❌ 0 (pendiente) | ⚠️ Aprobable con observación, sin aprobación |
| #22 | #9 | `feat/9-crud-polimovie` | AndresVeas | Jeimy-Jhair | ✅ verde | ❌ 0 (pendiente) | ⚠️ Técnicamente aprobable, sin aprobación |

### Notas de revisión

- **#15 (mergeado):** CI en verde, pero se mergeó con `reviewDecision = REVIEW_REQUIRED` y 0 revisiones.
- **#16 y #17 (mergeados):** sin checks registrados en el PR y sin revisiones. Incumplen el DoD en el momento del merge.
- **#18:** cerrado sin merge; su contenido se reabrió como #19 sobre la misma rama.
- **#19 (canciones):** arquitectura por capas (`controllers`, `services`, `repositories`, `middlewares`, `validators`, `utils/logger.js`), 7 archivos de tests, CI propio del CRUD con cobertura real 100% stmts / 98.83% ramas. Revisor solicitado: AndresVeas.
- **#20 (estándar CRUDs):** documento `docs/ESTANDAR-CRUDS-T06.md` con la arquitectura, reglas de Clean Code, niveles de log, umbral ≥ 80% y plantilla de CI. Sin código ejecutable.
- **#21 (SRP events):** introduce un mapa de handlers por acción (`Strategy`) y un `events.service.spec.ts` de 178 líneas con repos mockeados (8 tests en CI). Elimina la cadena de `if (action === ...)`. Observación: no corrige el gate de cobertura (H-01).
- **#22 (polimovie):** capas completas, logger de 4 niveles, 5 archivos de tests, `c8 --check-coverage` con umbrales 80 en `package.json` y CI propio. Cobertura en CI: 99.1% stmts, 81.39% ramas, 100% funciones.
- Todos los PRs abiertos están en estado `BLOCKED` por falta de revisión (el merge está bloqueado, no la rama).

---

## 4. Estado por módulo

| Módulo | Ubicación | Integrado en `main` | CI | Tests | Cobertura real | Estado |
|---|---|---|---|---|---|---|
| `epn-event-manager` | raíz | ✅ | ✅ verde (gate vacuo) | 1 test unitario; e2e no ejecutados en CI | ❌ 0% en `src/modules/**` | ❌ No cumple criterio 3 |
| PoliMovie | PR #22 | ❌ | ✅ CRUD verde | ✅ 5 archivos | ✅ 99.1% stmts / 81.39% ramas | ⚠️ Pendiente aprobación y merge |
| Canciones ecuatorianas | PR #19 | ❌ | ✅ CRUD verde | ✅ 7 archivos | ✅ 100% stmts / 98.83% ramas | ⚠️ Pendiente aprobación y merge |
| Torneos Karate-Do | `feat/11-crud-karate` (sin PR) | ❌ | ❌ sin workflow | Por validar | Por validar (c8 configurado al 80%) | ❌ Pendiente PR |
| Postres | `feat/crud-postres` (sin PR) | ❌ | ❌ sin workflow | Por validar | Por validar | ❌ Pendiente PR |

> `cruds/` no existe en `origin/main`: ninguno de los 4 CRUDs está integrado todavía.

---

## 5. Hallazgos

### H-01 ❌ El gate de cobertura del hub es vacuo (crítico)

El `jest` del hub tiene `rootDir: "src"`, pero el CI mide `--collectCoverageFrom="src/modules/**/*.ts"`, ruta que desde `src/` resuelve a `src/src/modules/**` y no coincide con ningún archivo. El reporte sale vacío y el umbral pasa porque el porcentaje de un total de 0 sentencias es 100%.

Evidencia:

```text
# CI main, run 49385249594, paso "Coverage Check (>= 80%)"
File      | % Stmts | % Branch | % Funcs | % Lines
All files |       0 |        0 |       0 |       0        → paso SUCCESS
```

```text
# Local, misma invocación del CI → exit 0
All files |       0 |        0 |       0 |       0
# Local, invocación corregida (modules/** relativo a rootDir=src)
All files              | 0 | 0 | 0 | 0
  events.controller.ts | 0 | 0 | 0 | 0
  events.service.ts    | 0 | 0 | 0 | 0
  event-date.util.ts   | 0 | 0 | 0 | 0
  health.controller.ts | 0 | 0 | 0 | 0
  stats.controller.ts  | 0 | 0 | 0 | 0
```

Además se reproduce en la rama del PR #21: con 8 tests pasando, el paso de cobertura sigue reportando `All files 0`. **La “cobertura ≥ 80%” del hub no está demostrada en ningún PR.**

### H-02 ❌ PRs mergeados sin aprobación (DoD criterio 6)

#15, #16 y #17 se mergearon con 0 revisiones (`reviewDecision = REVIEW_REQUIRED`).

### H-03 ❌ PRs mergeados sin CI

#16 y #17 no registran checks en el PR. En `main`, sin embargo, el pipeline corre en verde: la validación posterior no sustituye al gate previo al merge.

### H-04 ❌ PRs abiertos sin revisión

#19 (revisor AndresVeas), #20, #21 y #22 (revisora Jeimy-Jhair) llevan horas esperando aprobación. Ningún PR del repositorio tiene al menos una aprobación.

### H-05 ❌ Cobertura real del hub por debajo del 80%

Solo existe `app.controller.spec.ts` (1 test). Los e2e de `test/` no se ejecutan en CI (`npm test` no corre `test:e2e`). Issues #7 (cobertura), #3, #4, #5 y #6 siguen abiertos.

### H-06 ⚠️ Lint inconsistente entre Windows y CI

Local (Windows, CRLF): 558 errores `prettier/prettier` (`Delete ␍`). En CI (Linux, LF): verde. El repo no tiene `.gitattributes` que normalice finales de línea y el script `npm run lint` usa `--fix`, lo que reescribiría archivos enteros en Windows.

### H-07 ⚠️ Tablero no verificable

La cuenta de `gh` autenticada carece del scope `read:project`; el token solo tiene `gist, read:org, repo, workflow`. El criterio “tablero con todos los tickets en Done” queda pendiente de verificación manual o de `gh auth refresh -s read:project`.

### H-08 ⚠️ CRUDs no integrados y ramas sin PR

- `cruds/` no existe en `main`.
- `feat/11-crud-karate` (karate) y `feat/crud-postres` (postres) no tienen PR abierto.
- #13 (mejora de UI de los CRUDs) sigue abierto.

### H-09 ℹ️ E2E fuera del pipeline

`epn-event-manager/test/*.e2e-spec.ts` existen pero el CI solo ejecuta pruebas unitarias. Se recomienda agregar `npm run test:e2e` al pipeline.

---

## 6. Checklist DoD (criterios de `GOVERNANCE-DOR-DOD.md`)

| # | Criterio | `epn-event-manager` | CRUDs (PRs #19/#22) | Global |
|---|---|---|---|---|
| 1 | Clean Code, SRP, capas, sin God Objects | ⚠️ Mejora en #21; `events.service.ts` 285 líneas | ✅ Capas separadas | ⚠️ |
| 2 | Logs DEBUG/INFO/WARN/ERROR | ⚠️ Solo 2 archivos usan Logger (#4 abierto) | ✅ Logger de 4 niveles | ⚠️ |
| 3 | Tests al 100% y cobertura ≥ 80% | ❌ 0% real | ✅ 99.1% / 100% | ❌ |
| 4 | CI: lint → build → tests → coverage | ⚠️ Verde pero gate vacuo | ✅ Verde y real | ⚠️ |
| 5 | Documentación actualizada | ✅ README del hub | ✅ READMEs + estándar #20 | ⚠️ |
| 6 | ≥ 1 aprobación técnica | ❌ | ❌ | ❌ |

---

## 7. Acciones requeridas antes de cerrar #14

| # | Acción | Responsable sugerido | Issue/PR origen |
|---|---|---|---|
| A-01 | Corregir el gate de cobertura (paths relativos a `rootDir` o quitar `rootDir` del CLI) | Jeimy-Jhair | #7 / #14 |
| A-02 | Escribir tests de `events`, `health` y `stats` hasta ≥ 80% real | Jeimy-Jhair | #7 |
| A-03 | Revisar y aprobar (o rechazar con comentarios) los PRs abiertos | Jeimy-Jhair (#20, #21, #22) y AndresVeas (#19) | #14 |
| A-04 | Mergear #19–#22 una vez aprobados y con CI verde | Autores | #14 |
| A-05 | Abrir PRs de karate (#11) y postres (#12) con su CI | Jeimy-Jhair / SabinaZabala | #11, #12 |
| A-06 | Cerrar #3, #4, #5, #6, #7, #8 y #13 o moverlos a `Done` | Equipo | #14 |
| A-07 | Verificar/actualizar el tablero Project #1 con todos los tickets en `Done` | Jeimy-Jhair (requiere scope `read:project`) | #14 |
| A-08 | Normalizar finales de línea (`.gitattributes` + `endOfLine`) | Equipo | Mejora |

---

## 8. Veredicto final

| Criterio de aceptación | Resultado |
|---|---|
| Todos los PRs integrados con ≥ 1 aprobación de par | ❌ No cumplido (0/8 PRs aprobados) |
| Tablero con todos los tickets en `Done` | ⏳ No verificable con el token actual |

**#14 queda ABIERTO.** La revisión cruzada está preparada (ver §3 y §5), pero el DoD no se cumple hasta resolver A-01 a A-07.

---

## 9. Anexo: comandos de evidencia

```bash
# PRs y revisiones
gh pr list --state all --limit 50 --json number,title,state,author,reviewDecision
gh pr view <n> --json reviews,reviewDecision,statusCheckRollup,mergeStateStatus,reviewRequests,files
# CI
gh run list --limit 60 --json databaseId,workflowName,headBranch,conclusion
gh run view <id> --log   # filtrar "All files" / "% Stmts"
# Cobertura local del hub
cd epn-event-manager
npx jest --coverage --collectCoverageFrom="src/modules/**/*.ts" \
  --collectCoverageFrom="!src/modules/**/*.module.ts" \
  --collectCoverageFrom="!src/modules/**/*.dto.ts" \
  --coverageThreshold='{"global":{"branches":80,"functions":80,"lines":80,"statements":80}}'
npx jest --coverage --collectCoverageFrom="modules/**/*.ts" \
  --collectCoverageFrom="!modules/**/*.module.ts" \
  --collectCoverageFrom="!modules/**/*.dto.ts"
# Tablero
gh project item-list 1 --owner AndresVeas   # requiere read:project
```
