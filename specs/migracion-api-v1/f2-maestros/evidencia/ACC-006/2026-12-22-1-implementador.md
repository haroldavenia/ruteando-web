# Informe implementador — ACC-006 — 2026-12-22

- Agente / modelo efectivo: orquestador en Cowork (Claude Opus 5.5) actuando como implementador, a petición de Harold Avenia
- Commit evaluado: sobre `e52b73b2` (rama `fix/140-endurecer-sesion`, sin commit todavía)
- Rama / worktree: `fix/140-endurecer-sesion`
- Contexto: misma sesión de orquestación (las revisiones las hacen subagentes limpios en Antigravity)
- Modelo de la sesión principal: Claude Opus 5.5

## Veredicto
PASS

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `auth_interceptor.js` guarda `config.authGeneration = session().generation()` al poner el Bearer y, en `responseError`, rechaza con su 401 una petición de otra generación antes de mirar `authRetried` (sin reintento ni `/auth/refresh`). Prueba `[ACC-006 CA-1]` en `tests/unit/auth-session/auth_session.spec.js:55` (también comprueba que las peticiones de la sesión nueva llevan su generación). |
| CA-2 | Cumple | El mismo corte va antes de `config.authRetried`, así que un 401 reintentado de la sesión anterior no llama a `expire`. Prueba `[ACC-006 CA-2]` en `auth_session.spec.js:74` (sesión nueva abierta, refresh R9 intacto, sin `session:ended`). |
| CA-3 | Cumple | `auth_session.js`: `login()` marca `loginEpoch` y lo limpia al terminar si sigue siendo el suyo; `refresh()` con login en curso se rechaza `STALE_SESSION` sin backend y `ensureFresh()` deja salir la petición sin Bearer. Prueba `[ACC-006 CA-3]` en `auth_session.spec.js:86` (refresh de otra pestaña en `localStorage`, ningún `POST /auth/refresh`, queda la sesión del login). |
| CA-4 | Cumple | Tras un login 403 y tras un login 200 las renovaciones funcionan: refresh directo y 401 → refresh → reintento con el token nuevo. Prueba `[ACC-006 CA-4]` en `auth_session.spec.js:100`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| — | — | Sin hallazgos | — | — | — |

## Oportunidades de backend
Ninguna.

## Archivos modificados
- `master/js/modules/services/auth_interceptor.js`: generación por petición y corte del 401 de otra generación.
- `master/js/modules/services/auth_session.js`: `loginEpoch`, `loginPending()`, guardas en `refresh()` y `ensureFresh()`.
- `tests/unit/auth-session/auth_session.spec.js`: bloque `varios logins y pestañas (ACC-006)` con CA-1…CA-4.
- `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md`: §10.

## Comandos ejecutados (literal)
```
node --check (archivos tocados) -> exit 0
node tools/specs.mjs lint ACC-006 -> PASS
npm run test:unit -> TOTAL: 291 SUCCESS (Windows, Harold Avenia, 2026-12-22)
npm run test:integration -> TOTAL: 32 SUCCESS (Windows, 2026-12-22)
npm run test:e2e -> pendiente de confirmar la corrida completa (el archivo subido terminaba en la prueba 15)
```

### Tras las correcciones de la revisión (D2), Windows, 2026-12-22
```
npm run test:unit -> TOTAL: 295 SUCCESS
npm run test:integration -> TOTAL: 32 SUCCESS
npm run test:server -> tests 31, pass 31, fail 0
npm run test:e2e -> 37 passed (31.9s)
npm run coverage:unit -> Statements 96.68 %, Branches 91.54 %, Functions 97.67 %, Lines 97.78 %
```

## Limitaciones y no verificado
- El entorno de Cowork no tiene Chrome: las suites de navegador las ejecuta Harold en Windows.
- Las pruebas rojas no se ejecutaron por separado antes del código (implementación y pruebas en el mismo paso); la verificación de que fallan sin el cambio queda para el contendiente (mutaciones).
- Sin E2E nuevas: la historia no cambia pantallas.

### Tras la 2.ª verificación focal (CS-7, N-1…N-5, CS-10), Windows, 2026-12-22
```
npm run test:unit -> TOTAL: 300 SUCCESS
npm run coverage:unit -> Statements 96.69 %, Branches 91.63 %, Functions 97.67 %, Lines 97.79 %
npm run test:e2e -> corrida completa (ver la línea «passed» confirmada antes del commit)
```
