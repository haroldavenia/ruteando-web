# Informe calidad-seguridad — ACC-006 — 2026-12-22

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `e52b73b2` + cambios sin commitear del árbol de trabajo
- Rama / worktree: `fix/140-endurecer-sesion`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS WITH GAPS

Veredicto: PASS WITH GAPS

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple (con brechas CS-2, CS-3, CS-6) | `master/js/modules/services/auth_interceptor.js:36,47-48` guarda `config.authGeneration` al fijar `Bearer` y corta con `$q.reject(rejection)` si difiere de `session().generation()`, antes de `authRetried` y `/auth/refresh`. Prueba `[ACC-006 CA-1]` (`tests/unit/auth-session/auth_session.spec.js:55-72`) citada en `2026-12-22-1-implementador.md` (`test:unit`: `291 SUCCESS`, Windows, 2026-12-22). Brechas: `CS-2` (generación capturada tras `ensureFresh().then`) y `CS-3` (peticiones sin Bearer durante `login()` quedan sin `authGeneration`). |
| CA-2 | Cumple | `master/js/modules/services/auth_interceptor.js:47-53`: la guarda por `config.authGeneration` se ejecuta antes de `if (config.authRetried)`, por lo que un `401` ya reintentado de una sesión anterior no llama a `expire('expired')`. Verificado también en proceso tras `adopt()` (`SCENARIO_H_ADOPT_STALE_401`: `{"genA":0,"genB":1,"rej":401,"token":"B1"}`). Prueba `[ACC-006 CA-2]` (`auth_session.spec.js:74-84`) citada en `2026-12-22-1-implementador.md`. |
| CA-3 | Cumple | `master/js/modules/services/auth_session.js:31,102-111,146,178,182`: `login()` marca `loginEpoch = mine` y lo limpia en `settle()` (antes de `store()` y en error) si sigue siendo el suyo; `refresh()` rechaza `STALE_SESSION` y `ensureFresh()` devuelve `token \|\| null` sin llamar a `/auth/refresh` cuando `loginPending()` es `true`. Prueba `[ACC-006 CA-3]` (`auth_session.spec.js:86-98`) citada en `2026-12-22-1-implementador.md`. |
| CA-4 | Cumple | Tras éxito o error de `login()` (incluido si `store()` lanzara excepción, pues `settle()` corre antes), `loginEpoch` vuelve a `null` y las renovaciones vuelven a operar. Si dos `login()` se solapan y falla el primero, `if (loginEpoch === mine)` mantiene el bloqueo para el segundo (`SCENARIO_D_LOGIN1_FAIL_NO_UNLOCK`: `{"refErr":{"status":0,"code":"STALE_SESSION","stale":true}}`). Prueba `[ACC-006 CA-4]` (`auth_session.spec.js:100-118`) citada en `2026-12-22-1-implementador.md`. Cobertura de diff no verificable en el árbol actual (`CS-1`). |

## Controles de calidad y seguridad
1. **Cobertura (`coverage:diff` / `cov-files` / global)** — **No verificable sobre los cambios actuales (`CS-1`)**:
   - `npm run coverage:diff -- --base main` -> exit `0`: `N/A: el diff no contiene líneas ejecutables de código fuente.` (`tools/diff-coverage.mjs:189` evalúa `main...HEAD` y `HEAD === main === e52b73b2`, sin los cambios sin commitear).
   - `node tools/cov-files.mjs master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js` -> exit `0`: `auth_interceptor.js` `28/28 (100.0 %)`, `auth_session.js` `144/144 (100.0 %)`. **Advertencia**: `coverage/lcov.info` tiene fecha `2026-12-21 19:06:56` (`97693` bytes), **anterior** a las ediciones de ACC-006 (`2026-12-22 09:47:57`). Por tanto, tanto esas cifras como la cobertura global del mismo archivo (`2909/2951 = 98.58 %`) son previas a ACC-006 y no acreditan el umbral ≥ 90 % sobre las líneas nuevas.
   - `specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/2026-12-22-1-implementador.md` cita `test:unit` (`291 SUCCESS`) y `test:integration` (`32 SUCCESS`) ejecutados en Windows el 2026-12-22, pero no publica `coverage:unit` + `coverage:merge` ni CI del commit; `test:e2e` figura «pendiente de confirmar la corrida completa».
2. **ESLint `10.15.0` y `tools/lint-diff.mjs`** — **Ejecutado (PASS)**:
   - Binario en caché local (`v10.15.0`) con `-f json -o "$env:TEMP\eslint-acc006-rev.json"` sobre `master/js/modules/services/auth_interceptor.js`, `master/js/modules/services/auth_session.js` y `tests/unit/auth-session/auth_session.spec.js` -> exit `0`.
   - `node tools/lint-diff.mjs --report "$env:TEMP\eslint-acc006-rev.json" --base main` -> exit `0`: `Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).` (Como `tools/lint-diff.mjs:60` evalúa `main...HEAD`, `0 heredado(s)` confirma 0 errores y 0 warnings en la totalidad de los 3 archivos JS.) Temporal eliminado.
3. **`npm audit --audit-level=high` (raíz y `master/`)** — **No ejecutado en sandbox** (requiere red; no existe CI del commit al no estar commiteados los cambios).
4. **Secretos en el diff**:
   - `gitleaks`: **No ejecutado en sandbox** (binario no instalado; `Get-Command gitleaks` sin resultado).
   - **Revisión manual** de `git diff main` y de los 3 archivos JS completos (sin leer `.env`): **sin hallazgos**. No hay tokens reales, `X-Api-Key`, `client_id`, `client_secret` ni valores de `.env`. Los literales en `auth_session.spec.js` (`A1`, `R1`, `A9`, `R9`, `R7`, `A5`, `R5`, `A6`, `R6`, `A10`, `R10`, `A-SECRETO`, `'secreta'`, `'x'`) son datos ficticios de prueba.
5. **Revisión manual web**:
   - `ng-bind-html` / `$sce` / `innerHTML` / `outerHTML` / `document.write` / `eval(` / `new Function`: **0 coincidencias** en los 3 archivos JS (sin vistas ni atributos `data-*` de Bootstrap tocados).
   - Almacenamiento de tokens (`ADR-0004`): `tokenStorage.js` mantiene access token y `expiresAt` solo en memoria y el refresh en `localStorage` bajo `hanoitToken`; `auth_session.js` y `auth_interceptor.js` no escriben directamente en `localStorage`/`sessionStorage`.
   - `config.authGeneration`: entero monotónico (`epoch`) en propiedad interna del objeto `config` de `$http`, no en `config.headers`; verificado en proceso (`SCENARIO_E_HEADERS`: `{"sentHeaders":["Accept","Authorization"]}`): **no viaja como cabecera HTTP**.
   - Redirecciones externas: `goToLogin()` navega solo al estado interno `'access.login'` y `returnTo` solo acepta estados `app.*`. Sin `location.href` ni `window.open`.
   - Exportaciones CSV/XLSX: no aplica (sin exportaciones).
   - Logs (`console.*`): **0 coincidencias** en los 3 archivos JS y en el diff.
6. **Complejidad, duplicación, manejo de errores y calidad de pruebas**:
   - Diff mínimo y legible (`+11/-1` en `auth_interceptor.js`, `+16/-1` en `auth_session.js`, sin duplicación). `settle()` se ejecuta antes de `store(response, true)`, por lo que `loginEpoch` se limpia incluso ante `QuotaExceededError`. El rechazo `{ status: 0, code: 'STALE_SESSION', stale: true }` se integra correctamente con `auth_interceptor.js:64` (`!error.stale`) para preservar el `401` original.
   - Pruebas: sin `fit`, `xit`, `fdescribe`, `xdescribe`, `.only`, `.skip`, `coverage ignore`, `istanbul ignore` ni `c8 ignore`; las 4 pruebas llevan `[ACC-006 CA-n]` y aserciones reales (ver `CS-6` para refuerzos menores).
7. **Arneses y notas del árbol de trabajo**:
   - `npm test` -> exit `0` (`141/141` pass, `0` fail, `0` skipped, `2358.031 ms`).
   - `node tools/validate-harness.mjs .` -> exit `0` (`✔ Configuración de Antigravity válida`).
   - `node tools/specs.mjs lint ACC-006` -> exit `0` (`== Resultado: PASS`; informa `3 criterios de aceptación` porque `CA-4` está ligado a `RNF-1`).
   - `node tools/specs.mjs legacy-scan --id ACC-006` -> exit `0` (`Total 0; bloqueantes 0`).
   - `git status --short` lista `M specs/migracion-api-v1/f1x-mejoras-backend/evidencia/AJU-001/2026-12-22-5-contendiente.md`, pero `git diff --ignore-cr-at-eol` y `git diff --stat` están vacíos (solo aviso LF/CRLF, sin cambios de contenido).

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| CS-1 | Media | DoD cobertura ≥ 90 % (`AGENTS.md` §4) | `coverage/lcov.info` | Comparar `LastWriteTime` de `coverage/lcov.info` (`2026-12-21 19:06:56`) con `auth_interceptor.js`/`auth_session.js` (`2026-12-22 09:47:57`); ejecutar `npm run coverage:diff -- --base main` (devuelve `N/A` porque `HEAD === main`). | No es posible acreditar el umbral ≥ 90 % sobre las líneas nuevas de ACC-006 con el `lcov.info` actual (datos obsoletos). |
| CS-2 | Media | RF-1 / CA-1 (aislamiento entre sesiones, línea del diff) | `master/js/modules/services/auth_interceptor.js:33-38` | En Node `vm`: iniciar sesión A (`gen 0`, `A1`), invocar `authInterceptor.request(cfg)` y, antes del `$digest` que resuelve `$q.when('A1')`, iniciar `AuthSession.login('bob')` (`gen 1`). `SCENARIO_B_LOGIN_200`: `{"genA":0,"genB":1,"capturedCfg":{"auth":"Bearer A1","gen":1},"activeToken":"B1"}`; `SCENARIO_B2_LOGIN_403`: `{"genA":0,"genAfter":1,"capturedCfg":{"auth":"Bearer A1","gen":1},"activeToken":null}`. | `config.authGeneration` se lee **después** de `ensureFresh().then(...)`, por lo que un token de la sesión A queda etiquetado con la generación de la sesión B; si `login()` responde `200` y `A1` devuelve `401`, el corte de línea 47 no actúa y la petición de A se reintenta con `B1` (y tras `403`, sale con `Bearer A1` pese a haberse abandonado la sesión). |
| CS-3 | Media | RF-1 / aislamiento en transición de login (diseño §6 D1) | `master/js/modules/services/auth_interceptor.js:34-37,47,61` | En Node `vm`: iniciar `AuthSession.login('bob')`, lanzar `GET /api/v1/places` (sale sin `Authorization` por `loginPending()`, `authGeneration === undefined`), resolver `login()` `200 {B1, RB1}` y luego responder `401` al primer `GET`. `SCENARIO_I_UNAUTH_THEN_LOGIN200_THEN_401`: `{"seenAuth":[null,"Bearer B1"],"placesRes":[{"id":"bob-secret"}]}`. | Una petición lanzada sin Bearer durante la transición de `login()` se reintenta con el token de la sesión nueva al recibir `401` (mismo comportamiento que `5b` en AJU-001). El código respeta la redacción actual de §6/D1 («sin Bearer no llevan generación»). |
| CS-4 | Baja | Robustez ante `login()` solapados (preexistente ACC-001) | `master/js/modules/services/auth_session.js:106-108` | En Node `vm`: lanzar `login('alice')` y después `login('bob')`; resolver `alice` `200` mientras `bob` sigue pendiente y luego rechazar `bob` `401`. `SCENARIO_C_OVERLAP`: `{"mid":{"token":"ALICE","user":"ALICE@hanoit.test","refDuringL2":{"status":0,"code":"STALE_SESSION","stale":true}},"fin":{"token":"ALICE","user":"ALICE@hanoit.test"}}`. | `settle()` respeta `loginEpoch === mine`, pero `store(response, true)` no comprueba `mine !== epoch`, por lo que un `login()` anterior superado por otro (o por `logout`/`adopt`) puede fijar su sesión al responder `200`. |
| CS-5 | Baja | Compatibilidad `restore()` con `STALE_SESSION` (`N-7`, preexistente AJU-001) | `master/js/modules/services/auth_session.js:299` | En Node `vm`: desde `access.login`, iniciar `login() 403`, escribir `R7` en `localStorage` y disparar `$stateChangeStart` hacia `app.places.list`. `SCENARIO_F_RESTORE_DURING_LOGIN`: `{"notice":"access.session.UNAVAILABLE","goCalls":[{"n":"access.login"}]}`. | El rechazo `STALE_SESSION` (`status: 0, stale: true`) que ahora también emite `refresh()` durante `login()` no es ignorado por la guarda (`error.status === 401`), dejando pendiente `access.session.UNAVAILABLE`. |
| CS-6 | Baja | Calidad de pruebas | `tests/unit/auth-session/auth_session.spec.js:55-118` | Inspección estática: `CA-1` invoca `responseError` con `staleRejection` sintético (no `events === []` ni identidad exacta `toBe`); `CA-3` no verifica `direct.code === 'STALE_SESSION'` ni `direct.status === 0`; `CA-4` no ejercita dos `login()` solapados (la guarda `if (loginEpoch === mine)` en `auth_session.js:104` no está cubierta aisladamente). | Menor capacidad de detección ante regresiones o mutaciones en `auth_session.js:104` y en el contrato del objeto de error/rechazo. |

## Oportunidades de backend
Ninguna.

Todos los hallazgos (`CS-1`–`CS-6`) corresponden a cobertura/proceso y código exclusivamente de frontend (`auth_interceptor.js`, `auth_session.js`, `auth_session.spec.js`). La sección 12 de `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md` («Ninguna.») es coherente.

## Comandos ejecutados (literal)
```
git status --short; git rev-parse HEAD; git diff main -> exit 0
git diff main --stat -> exit 0 (4 files changed, 125 insertions(+), 16 deletions(-))
Get-ChildItem specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/ | Select-Object Name, Length, LastWriteTime -> exit 0 (2026-12-22-1-implementador.md, 12/22/2026 9:59:01 AM)
Get-Item master/js/modules/services/auth_interceptor.js, master/js/modules/services/auth_session.js, tests/unit/auth-session/auth_session.spec.js, coverage/lcov.info | Select-Object FullName, Length, LastWriteTime -> exit 0 (JS: 12/22/2026 9:47:57 AM; lcov.info: 12/21/2026 7:06:56 PM)
npm test -> exit 0 (tests 141, pass 141, fail 0, skipped 0, 2358.031ms)
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
node tools/specs.mjs lint ACC-006 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs legacy-scan --id ACC-006 -> exit 0 (Total 0; bloqueantes 0)
node tools/cov-files.mjs master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js -> exit 0 (28/28 100.0 %, 144/144 100.0 % — lcov.info obsoleto)
npm run coverage:diff -- --base main -> exit 0 (N/A: el diff no contiene líneas ejecutables de código fuente.)
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -v -> exit 0 (v10.15.0)
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\eslint-acc006-rev.json" master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js tests/unit/auth-session/auth_session.spec.js -> exit 0
node tools/lint-diff.mjs --report "$env:TEMP\eslint-acc006-rev.json" --base main -> exit 0 (0 problema(s) en líneas cambiadas; 0 heredado(s)) + Remove-Item temporal
Get-Command gitleaks -ErrorAction SilentlyContinue -> exit 0 (sin resultado)
git diff --ignore-cr-at-eol specs/migracion-api-v1/f1x-mejoras-backend/evidencia/AJU-001/2026-12-22-5-contendiente.md -> exit 0 (vacío; solo aviso LF/CRLF)
git rev-parse main; git rev-parse HEAD; git log -n 3 --oneline -> exit 0 (main === HEAD === e52b73b2c7456137fff1baa4e3afc8010988af7f)
node -e "<suma LF/LH de coverage/lcov.info>" -> exit 0 (LF=2951 LH=2909 pct=98.58% — lcov.info obsoleto)
Select-String (patrones de seguridad, secretos, skips y coverage ignore sobre los 3 JS) -> exit 0 (sin coincidencias de riesgo)
node "$env:TEMP\acc006-cs-<guid>\repro.mjs" (en Node vm con angular@1.3.15, angular-mocks@1.3.15 y sources.json) + Remove-Item -Recurse -Force -> exit 0 (TEMP_EXISTS=False)
```

## Limitaciones y no verificado
- **Karma (Chrome), integración y Playwright E2E**: no ejecutados en sandbox (sin navegador ni puertos); se citan `test:unit` (`291 SUCCESS`) y `test:integration` (`32 SUCCESS`) de `2026-12-22-1-implementador.md`. `test:e2e` sigue pendiente de confirmar la corrida completa.
- **Cobertura fresca**: `coverage:unit` + `coverage:merge` + `coverage:diff` (o `cov-files` sobre `lcov.info` regenerado) **no verificados** tras las ediciones del 2026-12-22 (`CS-1`).
- **`npm audit --audit-level=high`** (raíz y `master/`): **No ejecutado en sandbox** (requiere red; sin CI del commit).
- **`gitleaks`**: **No ejecutado en sandbox** (no instalado); sustituido por revisión manual del diff y archivos tocados.
- **`npm run test:api`**: no ejecutado (no solicitado y requiere red/`.env`); no se leyó `.env`.
- Las reproducciones en proceso se ejecutaron en Node `vm` usando únicamente `$env:TEMP`, borrado al terminar (`TEMP_EXISTS=False`), sin modificar ningún archivo del repositorio ni ejecutar comandos de escritura en git.

## Tabla de hallazgos
| ID | Severidad (Alta/Media/Baja) | Archivo:línea | Descripción | Propuesta |
| --- | --- | --- | --- | --- |
| CS-1 | Media | `coverage/lcov.info` | `coverage/lcov.info` es del `2026-12-21 19:06:56` (anterior a las ediciones de ACC-006 del `2026-12-22 09:47:57`) y `coverage:diff -- --base main` devuelve `N/A` sobre cambios sin commitear, por lo que no se puede acreditar el ≥ 90 % del diff. | Ejecutar `npm run coverage:unit`, `npm run coverage:merge` y `node tools/cov-files.mjs` sobre el árbol actual (y `npm run coverage:diff -- --base main` tras commitear o en el CI del PR) y adjuntar la salida como adenda. |
| CS-2 | Media | `master/js/modules/services/auth_interceptor.js:33-38` | `config.authGeneration = session().generation()` se captura tras `ensureFresh().then(...)`. Si `AuthSession.login()` inicia antes de que el `$digest` resuelva la promesa de `ensureFresh()`, el token `A1` de la sesión A queda marcado con la generación de B (`SCENARIO_B_LOGIN_200` y `SCENARIO_B2_LOGIN_403`). | Capturar `var generation = session().generation();` antes de `ensureFresh()` y, dentro de `.then()`, solo adjuntar `Authorization` y `config.authGeneration = generation` si `token && generation === session().generation()`. |
| CS-3 | Media | `master/js/modules/services/auth_interceptor.js:34-37,47,61` | Las peticiones sin Bearer lanzadas durante `login()` quedan con `config.authGeneration === undefined`; si `login()` responde `200` antes de su `401`, el interceptor las reintenta con el token de la sesión nueva (`SCENARIO_I_UNAUTH_THEN_LOGIN200_THEN_401`). Respeta la redacción actual de §6/D1. | Actualizar §6/§11 (aprobación humana) para asignar `config.authGeneration = generation` a toda petición `/api/v1/` no pública (también sin Bearer) y evitar reintentar con otra sesión, o registrar explícitamente el riesgo aceptado. |
| CS-4 | Baja | `master/js/modules/services/auth_session.js:106-108` | Preexistente: en `login()`, el éxito llama a `store(response, true)` sin comprobar `if (mine !== epoch)`, permitiendo que un `login()` anterior superado por otro (o por `logout`/`adopt`) sobrescriba la sesión (`SCENARIO_C_OVERLAP`). | En una historia de seguimiento o ajuste aprobado, comprobar `if (mine !== epoch)` antes de `store(response, true)` (revocando `response.refreshToken` si aplica). |
| CS-5 | Baja | `master/js/modules/services/auth_session.js:299` | Preexistente (`N-7` de AJU-001): la guarda de navegación solo ignora `error.status === 401`, no `error.stale`, por lo que `restore()` rechazado con `STALE_SESSION` durante `login()` deja pendiente `access.session.UNAVAILABLE` (`SCENARIO_F_RESTORE_DURING_LOGIN`). | Tratar `error && (error.status === 401 \|\| error.stale)` en `auth_session.js:299` (en historia de seguimiento junto a `N-7`). |
| CS-6 | Baja | `tests/unit/auth-session/auth_session.spec.js:55-118` | `CA-1` usa `staleRejection` sintético sin comprobar `events === []` ni identidad exacta; `CA-3` no comprueba `code`/`status`; `CA-4` no cubre dos `login()` solapados (`if (loginEpoch === mine)` en `auth_session.js:104`). | Reforzar las aserciones de `CA-1` (idealmente vía `$http` extremo a extremo) y `CA-3` (`code: 'STALE_SESSION'`, `status: 0`), y añadir caso con dos `login()` solapados. |
