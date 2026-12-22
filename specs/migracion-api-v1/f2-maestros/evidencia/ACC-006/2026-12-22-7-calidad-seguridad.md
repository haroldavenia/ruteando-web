# Informe calidad-seguridad (verificación focalizada D2 ronda 2) — ACC-006 — 2026-12-22

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (tier `pro`, Antigravity; versión exacta no expuesta en el entorno)
- Commit evaluado: `e52b73b2` + cambios sin commitear del árbol de trabajo (D2 ronda 2)
- Rama / worktree: `fix/140-endurecer-sesion`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

*(Todos los hallazgos bloqueantes/Media previos —`CS-1`…`CS-7`— y los hallazgos de la segunda verificación —`CS-8`, `CS-9`, `N-1` (parte `STALE_SESSION`), `N-2`, `N-3`, `N-4` y `N-5` (parte `H-3`/`M16b`/`MD2-8`)— quedaron corregidos y verificados en Node `vm` sobre AngularJS `1.3.15` (`auth_session.spec.js`: `51/51`, `login_controller.spec.js`: `20/20`). Las cinco sondas exactas de `retry()` (`RETRY_LINE66_ADOPT_BETWEEN_RETRY_AND_REQUEST`, `RETRY_LINE66_LEAKS_BOB_DATA`, `E2E_HTTP_REFRESH_ADOPT_LEAK`, `R6b_earlier_refresh_adopt` y `R6c_earlier_refresh_login`) ya no envían el Bearer de otra sesión, no filtran datos de B, no expiran B y dejan `config.authGeneration` limpio. ESLint `v10.15.0` y `lint-diff.mjs` dan `0` errores/avisos en los 5 archivos JS modificados. El veredicto es `PASS WITH GAPS` por: (1) un hallazgo **Nuevo** de severidad **Baja** (`CS-10`: un reintento condenado de A aún llama a `ensureFresh()` sobre B cuando `expected !== generation`, pudiendo rotar un token de B próximo a caducar o expirar una sesión B sin access token y con refresh inválido); (2) observaciones residuales **Baja** en `N-1` (`finally` limpia `loading` si sigue otro login externo), `N-5` (rama `true` de `auth_interceptor.js:66`, `delete config.authGeneration` y `MD2-7` sin mutación muerta) y un detalle de formato en `ACC-006-endurecer-sesion.md:118`; y (3) brechas operativas pendientes de commit/CI (`coverage/lcov.info` fusionado obsoleto, `coverage:diff` en `N/A` hasta commitear, adenda del implementador aún con métricas de las `10:43 AM` frente a `coverage/unit` de las `11:09:55 AM`, `npm audit` no ejecutado sin red ni CI del commit, y fila D2 de §11 marcada `pendiente de aprobar`).)*

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/auth_interceptor.js:33-44,55-68` captura `expected` en reintentos, borra `Authorization` y `authGeneration`, solo adjunta Bearer + `authGeneration` si la generación no cambió y coincide con `expected`, corta en `responseError` si falta `Authorization` o cambió `authGeneration` y comprueba `sentGeneration !== session().generation()` en `retry()`. Verificado con las 5 sondas exactas de `retry()` + `RETRY_LINE66_LOGIN_BETWEEN_RETRY_AND_REQUEST`, `RETRY_ADOPT_DURING_ENSUREFRESH` y `auth_session.spec.js:55,103,115,126,178,196` (`51/51` en Node `vm`). |
| CA-2 | Cumple | `master/js/modules/services/auth_interceptor.js:55-60`: el corte `!config.headers \|\| !config.headers.Authorization \|\| config.authGeneration !== session().generation()` precede a `if (config.authRetried)`. Prueba `[ACC-006 CA-2]` en `auth_session.spec.js:77` (`51/51`). |
| CA-3 | Cumple | `master/js/modules/services/auth_session.js:31,102-119,153,185,189,307` y `master/js/custom/access/login_controller.js:56`: `login()` bloquea renovaciones durante el intento, descarta/revoca respuestas `200` superadas, convierte también errores HTTP superados a `STALE_SESSION` (`N-2`), la guarda ignora `error.stale` (`CS-5`/`CS-9`, rama cubierta) y `LoginController.showError` ignora `error.stale` (`CS-8`/`N-1`). Verificado con `N2_4L_STALE_429`, `CS4_SUPERSEDED_403`, `LC_8_STALE_429`, `LC_2_LOGOUT`, `LC_1B_ADOPT_EXPIRE`, `LC_4B_ADOPT_PWCHANGED`, `CS5_RESTORE_DURING_LOGIN_REAL`, `auth_session.spec.js:89,144,206,702` (`51/51`) y `login_controller.spec.js:54` (`20/20`). |
| CA-4 | Cumple | `settle()` corre antes de `store()` en éxito (`auth_session.js:107`) y en error (`:116`), y solo limpia `loginEpoch` si `loginEpoch === mine` (`:104`). Prueba `[ACC-006 CA-4]` en `auth_session.spec.js:225` (`51/51`). |
| RNF-1 | Cumple (parcial en sandbox) | En Node `vm`: `auth_session.spec.js` `51/51`, `login_controller.spec.js` `20/20`. De la corrida externa de Windows previa (`2026-12-22-1-implementador.md:43-50`) constan `test:unit 295`, `test:integration 32`, `test:server 31/31`, `test:e2e 37 passed`; falta actualizar esa adenda con el resultado posterior a las `11:04 AM` (el nuevo `coverage/unit/lcov.info` es de `11:09:55 AM`, coherente con los 5 tests nuevos). |

## Hallazgos y verificación de controles focalizados

### 1. Verificación de `CS-7` / `N-3` y aislamiento entre sesiones (Node `vm`, AngularJS `1.3.15`)
- **Código revisado**:
  - `master/js/modules/services/auth_interceptor.js:31-45`: limpia `Authorization` y `authGeneration` en toda ruta `/api/v1/`, guarda `var expected = config.authRetried ? config.authGeneration : undefined;`, toma `generation` antes de `ensureFresh()` y solo adjunta Bearer + `config.authGeneration` si `token && generation === session().generation() && (expected === undefined || expected === generation)`.
  - `master/js/modules/services/auth_interceptor.js:55-68`: en `responseError` exige `Authorization` y coincidencia exacta de `authGeneration`; en `retry()` comprueba `sentGeneration !== session().generation()` antes de marcar `config.authRetried = true` e invocar `$http(config)`.
- **Sondas exactas solicitadas**:
  - `RETRY_LINE66_ADOPT_BETWEEN_RETRY_AND_REQUEST`: `{"genA":1,"genB":2,"bSent":true,"bSeenAuth":null,"bSeenGen":"UNDEF","bStatus":401,"activeTokenAfter":"B1","ended":[]}` — **Corregido** (sin `Bearer B1`, `authGeneration` limpio, B intacta).
  - `RETRY_LINE66_LEAKS_BOB_DATA`: `{"genA":1,"genB":2,"seenAuth":null,"seenGen":null,"data":null,"errStatus":401,"activeTokenAfter":"B1"}` — **Corregido** (sin fuga de datos de B).
  - `E2E_HTTP_REFRESH_ADOPT_LEAK`: `{"genA":1,"genB":2,"seen":["Bearer A1"],"data":null,"errStatus":401,"activeTokenAfter":"B1"}` — **Corregido** (cortado en `retry()` línea `66`, solo 1 GET).
  - `R6b_earlier_refresh_adopt`: `{"seen":["Bearer A1"],"pVal":null,"pErrStatus":401,"curUser":"bob@t2.test"}` — **Corregido** (cortado en `retry()` línea `66`, solo 1 GET).
  - `R6c_earlier_refresh_login`: `{"seen":["Bearer A1"],"pErrStatus":401,"curUser":"bob@t2.test"}` — **Corregido** (cortado en `retry()` línea `66`, solo 1 GET).
- **Caminos adicionales revisados**:
  - `RETRY_LINE66_LOGIN_BETWEEN_RETRY_AND_REQUEST`: `{"bAuth":null,"bGen":"UNDEF","tokenAfter":"B1"}` — OK (`authGeneration` limpio).
  - `RETRY_ADOPT_DURING_ENSUREFRESH`: `{"auth":null,"gen":"UNDEF"}` — OK.
  - `RETRY_PUBLIC_CLEAN`: `{"auth":"UNDEF","gen":"UNDEF"}` — OK.
  - `PUBLIC_STRIPPED`: `{"auth":"UNDEF","gen":"UNDEF"}` — OK.
  - `NON_API_UNTOUCHED`: `{"auth":"Bearer X","gen":5}` — OK (no API intacto).
  - `RETRY_AUTH_RETRIED_NO_GEN` (sintético, no alcanzable desde `retry()` porque `:55` exige `authGeneration === session().generation()`, entero): `{"auth":"Bearer B1","gen":1}` — informativo.
  - **`CS-10` (Nuevo, Baja) — `request()` ejecuta `ensureFresh()` sobre B en un reintento condenado de A**:
    - En `auth_interceptor.js:33-40`, aunque `expected !== undefined && expected !== session().generation()` ya se cumple al entrar en `request()`, igualmente se llama a `session().ensureFresh()`.
    - Reproducción en Node `vm`:
      - `RETRY_DOOMED_ROTATES_EXPIRING_B` (B adoptada con TTL `10 s`): `{"refB":1,"bAuth":null,"tokenAfter":"B2","refreshAfter":"RB2"}` — rota el token de B (sin enviarlo en la petición de A).
      - `RETRY_DOOMED_EXPIRES_INVALID_B` (B adoptada solo con `refreshToken: 'RB1'` inválido, sin `accessToken`): `{"refB":1,"bAuth":null,"hasSession":false,"ended":[["session:ended",{"reason":"replaced"}]]}` — expira B por culpa del reintento de A.
    - No envía tokens entre sesiones; en uso normal `adopt()` recibe un `LoginResponse` vigente (`expiresIn: 3600`), por lo que es **Baja**. Propuesta: antes de `ensureFresh()`, `if (expected !== undefined && expected !== session().generation()) { return config; }` (conserva el contrato del test `auth_session.spec.js:189`: sale sin Bearer y no toca B).
- **Resumen exhaustivo de caminos**: petición inicial (`request()` + `ensureFresh()`), reintento (`retry()` → `request()`), renovación (`refresh()` + `post()`), `login()` solapado/interrumpido (200 y error), `adopt()`, `logout()` y `restore()`: **ningún camino permite enviar el token de una sesión en nombre de otra**. *(Límite conocido preexistente ADR-0004: si otra pestaña sustituye `localStorage.hanoitToken` por el refresh de otra cuenta sin cerrar sesión, esta pestaña comparte `epoch`.)*

### 2. Verificación de `CS-8`/`CS-9` y `N-1`/`N-2`/`N-4`/`N-5`
- **`CS-8` / `N-1`** (`master/js/custom/access/login_controller.js:56`):
  - Corregido el caso principal: `if (error && error.stale) { return; }`. Sondas: `LC_8_STALE_429` (`alert: null, blocked: false, loading: false`), `LC_2_LOGOUT` (`alert: null, loading: false`), `LC_1B_ADOPT_EXPIRE` (`alert: { type: "warning", key: "access.session.EXPIRED" }`), `LC_4B_ADOPT_PWCHANGED` (`alert: { type: "success", key: "access.session.PASSWORD_CHANGED" }`), `LC_7_DESTROYED_STALE` (`alert: null, go: []`), `LC_6_DOUBLE_CLICK` (`go: 1`).
  - Residuales **Baja**: en `LC_5_EXTERNAL_LOGIN2`, `finally` (`login_controller.js:99-101`) limpia `$scope.account.loading = false` aunque siga un segundo `AuthSession.login()` externo; en `LC_7_DESTROYED_401`, un error no-`stale` tras `$scope.$destroy()` sigue mutando `$scope.alert` (sin efecto visual ni `$state.go`); en `resendVerification` (`:114-115`), `$scope.canResend = true` corre tras `showError` (no usa `AuthSession.login()`).
- **`N-2`** (`master/js/modules/services/auth_session.js:116-118`):
  - Corregido: `return $q.reject(mine !== epoch ? { status: 0, code: 'STALE_SESSION', stale: true } : error);`. Verificado con `N2_4L_STALE_429` y `CS4_SUPERSEDED_403` (ambos devuelven `{ status: 0, code: "STALE_SESSION", stale: true }`).
- **`CS-9` / `N-5`** (`auth_session.js:307`, `tests/unit/auth-session/auth_session.spec.js:178-223,702-709`, `login_controller.spec.js:54-60`):
  - `CS5_RESTORE_DURING_LOGIN_REAL`: `{"notice":null,"goCalls":[]}` y la rama de `auth_session.js:307` ya está cubierta en `coverage/unit/lcov.info` (no aparece en `uncovBr`).
  - Mutaciones en Node `vm`:
    - **KILLED**: `CS7-drop-expected-in-request` (`50/51`), `N2-drop-mine-ne-epoch-on-login-error` (`50/51`), `N1-CS8-drop-stale-in-login-ctrl` (`19/20`), `N5-CS9-MD2-6-drop-error-stale-guard` (`50/51`), `M16b-drop-no-authorization-check` (`50/51`), `MD2-8-settle-uncond-on-error` (`50/51`).
    - **SURVIVED** (Baja / informativo): `CS7-drop-delete-authGeneration` (`51/51`), `CS7-drop-line66-retry-check` (`51/51`; coherente con `uncovBR:66,17,0,0` en `coverage/unit/lcov.info`), `MD2-7-settle-moved-after-store` (`51/51`, preexistente de `N-5`).
- **`N-4`** (`specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md:61,85-88,116-119,128`):
  - Corregido: §3 incluye `login_controller.js`; §6 describe `N-8` (incl. `retry()`), login superado (200 y error), guarda de navegación y `N-9`; §10 apunta exactamente a `auth_session.spec.js:55,77,89,103,115,126,144,178,196,206,225,702` y `login_controller.spec.js:54`.
  - Detalles menores: comillas invertidas anidadas en línea `118` (``; `login_controller.spec.js:54``) y fila D2 (`:128`) aún `pendiente de aprobar` por la persona.

### 3. Cobertura, ESLint, alcance (§3), secretos y arnés
1. **Cobertura**:
   - Timestamps en disco: fuentes JS `12/22/2026 11:04:26 AM`, `auth_session.spec.js` `11:04:43 AM`, `coverage/unit/lcov.info` y `coverage-summary.json` **`12/22/2026 11:09:55 AM`** (frescos). `coverage/lcov.info` (fusionado): **`12/21/2026 7:06:56 PM`** (obsoleto; falta `npm run coverage:merge`).
   - `node tools/cov-files.mjs master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js` -> exit `0`:
     - `auth_interceptor.js`: líneas `37/37 (100.0 %) OK` (`10/10` fn, `50/54` ramas; `uncovBr`: `22,1,1,0`, `29,4,1,0`, `62,16,0,0`, `66,17,0,0`).
     - `auth_session.js`: líneas `159/159 (100.0 %) OK` (`48/48` fn, `147/165` ramas; `:307` cubierta).
     - `login_controller.js`: líneas `71/71 (100.0 %) OK` (`17/17` fn, `56/58` ramas; `:56` cubierta).
   - Cobertura global unit (`coverage/unit/coverage-summary.json`, `11:09:55 AM`): `Lines 97.79 % (1418/1450)`, `Statements 96.69 % (1667/1724)`, `Functions 97.67 % (463/474)`, `Branches 91.61 % (1322/1443)`.
   - `npm run coverage:diff -- --base main` -> exit `0`: `N/A: el diff no contiene líneas ejecutables de código fuente.` (`HEAD === main === e52b73b2`).
   - Simulación `computeDiffCoverage` sobre `git diff -U0 main`: con `coverage/unit/lcov.info` (fresco) obtiene **`25/25 (100.00 %)`** (`login_controller.js`: `1/1`, `auth_interceptor.js`: `10/10` con `uncovBR:66,17,0,0`, `auth_session.js`: `14/14`). Con `coverage/lcov.info` (obsoleto) da `21/21` desalineado.
2. **ESLint `v10.15.0` y `tools/lint-diff.mjs`** — **PASS**:
   - `ERR=0 WARN=0` en los **5** archivos JS modificados: `login_controller.js`, `auth_interceptor.js`, `auth_session.js`, `auth_session.spec.js` y `login_controller.spec.js`.
   - `node tools/lint-diff.mjs --report ... --base main` -> exit `0`: `Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).` Temporal eliminado (`TEMP_EXISTS=False`).
3. **Alcance (§3), secretos, seguridad web y arnés**:
   - `git diff main --stat`: `6 files changed, 293 insertions(+), 17 deletions(-)` — exactamente los 5 archivos autorizados por §3 (incluido `login_controller.js`, añadido en D2) más la spec (`AJU-001/2026-12-22-5-contendiente.md` conserva cambio preexistente LF/CRLF y `specs/migracion-api-v1/f2-maestros/evidencia/` sin seguimiento).
   - Revisión manual web/secretos (`Select-String` sobre los 5 JS, sin leer `.env`): `0` coincidencias de `ng-bind-html`, `$sce`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, `console.*`, `sessionStorage`, `location.href`, `window.open`, `X-Api-Key`, `client_secret`, `client_id`, `data-*` peligrosos, `coverage/istanbul/c8 ignore`, `fit`, `xit`, `fdescribe`, `xdescribe`, `.only`, `.skip` ni tokens Bearer largos. `localStorage.*` solo aparece en los archivos de pruebas (`auth_session.spec.js` y `login_controller.spec.js`). En `login_controller.spec.js:251`, `password = 'secreta-admin'` es dato ficticio de prueba.
   - Arnés: `node tools/specs.mjs lint ACC-006` -> exit `0` (`PASS`), `legacy-scan --id ACC-006` -> exit `0` (`Total 0; bloqueantes 0`), `validate-harness.mjs .` -> exit `0` (`Configuración de Antigravity válida`).

## Oportunidades de backend
Ninguna.

Todos los hallazgos y observaciones (`CS-1`…`CS-10`, `N-1`…`N-5`) corresponden exclusivamente al frontend, sus pruebas o sus artefactos locales. La sección 12 de `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md` (`Ninguna.`) es coherente.

## Comandos ejecutados (literal)
```
git rev-parse main; git rev-parse HEAD; git status --short; git diff main --stat; git diff main -> exit 0 (main === HEAD === e52b73b2c7456137fff1baa4e3afc8010988af7f; 6 files changed, 293 insertions(+), 17 deletions(-))
Get-Item master/js/modules/services/auth_interceptor.js, master/js/modules/services/auth_session.js, master/js/custom/access/login_controller.js, tests/unit/auth-session/auth_session.spec.js, tests/unit/auth-session/login_controller.spec.js, coverage/lcov.info, coverage/unit/lcov.info, coverage/unit/coverage-summary.json | Select-Object FullName, Length, LastWriteTime -> exit 0
node tools/cov-files.mjs master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js -> exit 0 (37/37, 159/159, 71/71 — 100.0 % OK)
npm run coverage:diff -- --base main -> exit 0 (N/A: el diff no contiene líneas ejecutables de código fuente.)
node -e "<inspección de coverage/unit/coverage-summary.json y DA/BRDA en coverage/unit/lcov.info>" -> exit 0
node -e "<simulación diff coverage sobre git diff -U0 main con coverage/unit/lcov.info y coverage/lcov.info>" -> exit 0 (unit: 25/25 100.00 %; merged obsoleto: 21/21 desalineado)
node <eslint cached v10.15.0> -f json -o "$env:TEMP\eslint-acc006-r2-<guid>.json" master/js/custom/access/login_controller.js master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js tests/unit/auth-session/auth_session.spec.js tests/unit/auth-session/login_controller.spec.js && node tools/lint-diff.mjs --report ... --base main (+ Remove-Item) -> exit 0 (ERR=0 WARN=0 en los 5 JS; 0 problema(s) en diff; 0 heredado(s); TEMP_EXISTS=False)
Select-String (patrones web, secretos, skips y coverage ignore sobre los 5 JS) -> exit 0 (cmdlet PowerShell; sin hallazgos de riesgo)
node tools/specs.mjs lint ACC-006 -> exit 0 (PASS; 4 criterios de aceptación)
node tools/specs.mjs legacy-scan --id ACC-006 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
node "$env:TEMP\acc006-r2a-<guid>\p.mjs" (+ Remove-Item -Recurse -Force) -> exit 0 (sondas CS-7/N-3, CS-10, N-1, N-2, CS-8; CLEAN=True)
node "$env:TEMP\acc006-r2b-<guid>\s.mjs" (+ Remove-Item -Recurse -Force) -> exit 0 (CS5_RESTORE_DURING_LOGIN_REAL, RETRY_LINE66_LOGIN_BETWEEN_RETRY_AND_REQUEST, RETRY_PUBLIC_CLEAN, NON_API_UNTOUCHED, PUBLIC_STRIPPED; CLEAN=True)
node "$env:TEMP\acc006-r2d-<guid>\m2.mjs" (+ Remove-Item -Recurse -Force) -> exit 0 (auth_session.spec.js 51/51, login_controller.spec.js 20/20, 10 mutaciones ejecutadas; CLEAN=True)
```

## Limitaciones y no verificado
- **Karma (Chrome), integración, `test:server` y Playwright E2E**: no ejecutados en el sandbox (sin navegador ni puertos). La adenda de Windows (`specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/2026-12-22-1-implementador.md:43-50`) aún refleja la corrida anterior (`295` unit / `97.78 %`); el nuevo `coverage/unit/coverage-summary.json` (`11:09:55 AM`, `97.79 %`) evidencia una corrida más reciente que conviene registrar en la adenda antes de cerrar.
- **`npm run coverage:merge` y `npm run coverage:diff -- --base main` sobre commit**: `coverage/lcov.info` sigue siendo del `2026-12-21` y `HEAD === main`, por lo que `coverage:diff` devuelve `N/A` hasta commitear y regenerar el LCOV fusionado (o en el CI del PR).
- **`npm audit --audit-level=high`** (raíz y `master/`): No ejecutado: requiere red y no existe CI del commit (cambios sin commitear).
- **`gitleaks`**: No ejecutado: no instalado en el sandbox según `2026-12-22-4-calidad-seguridad.md`; sustituido por revisión manual del diff y de los 5 archivos JS modificados.
- **`npm run test:api`**: No ejecutado (no solicitado; no se leyó `.env`).
- **Aprobación humana**: la fila D2 de §11 (`ACC-006-endurecer-sesion.md:128`) figura `pendiente de aprobar` (incluyendo la autorización de `login_controller.js`).
- No se modificó ningún archivo del repositorio ni se ejecutaron comandos de escritura en git; todos los archivos temporales en `$env:TEMP` fueron eliminados (`TEMP_EXISTS=False`, `CLEAN=True`).

## Estado por hallazgo
| ID | Severidad (Alta/Media/Baja) | Estado (Corregido / No corregido / Nuevo / Aceptado) | Archivo:línea | Evidencia / Propuesta |
| --- | --- | --- | --- | --- |
| CS-1…CS-6 | Media / Baja | Corregido | `coverage/unit/lcov.info`; `auth_interceptor.js`; `auth_session.js`; `auth_session.spec.js` | Ya corregidos en la ronda anterior y confirmados vigentes (`auth_interceptor.js` `37/37`, `auth_session.js` `159/159`, `login_controller.js` `71/71`, diff simulado `25/25 = 100.00 %`). Pendiente operativo: `npm run coverage:merge` y `coverage:diff` tras commitear o en CI (y actualizar la adenda del implementador con la corrida de las `11:09 AM`). |
| CS-7 | Media | Corregido | `master/js/modules/services/auth_interceptor.js:33-34,40,63-68` | `expected` preserva `config.authGeneration` en reintentos, borra `config.authGeneration` antes de `ensureFresh()`, solo adjunta Bearer si coincide con `expected` y `generation`, y `retry()` comprueba `sentGeneration !== session().generation()`. Verificado con las 5 sondas exactas (`RETRY_LINE66_ADOPT_BETWEEN_RETRY_AND_REQUEST`, `RETRY_LINE66_LEAKS_BOB_DATA`, `E2E_HTTP_REFRESH_ADOPT_LEAK`, `R6b_earlier_refresh_adopt`, `R6c_earlier_refresh_login`): sin Bearer de B, sin fuga de datos, `authGeneration` limpio (`UNDEF`) y B intacta. Mutación `CS7-drop-expected-in-request` muere (`50/51`). |
| CS-8 | Baja | Corregido | `master/js/custom/access/login_controller.js:56` | `if (error && error.stale) { return; }` evita pintar `errors.status.0` y conserva avisos previos. Verificado con `LC_8_STALE_429`, `LC_2_LOGOUT`, `LC_1B_ADOPT_EXPIRE`, `LC_4B_ADOPT_PWCHANGED`, `LC_7_DESTROYED_STALE` y `login_controller.spec.js:54` (mutación muere `19/20`). |
| CS-9 | Baja | Corregido | `master/js/modules/services/auth_session.js:307`; `tests/unit/auth-session/auth_session.spec.js:702-709` | Prueba añadida para `restore()` rechazando `STALE_SESSION`; la rama de `auth_session.js:307` ya está cubierta en `coverage/unit/lcov.info` y `N5-CS9-MD2-6-drop-error-stale-guard` muere (`50/51`). |
| N-1 | Baja | Corregido | `master/js/custom/access/login_controller.js:56,99-101` | Resueltos `(a)`–`(c)` y `(e)` para `STALE_SESSION` (sin falso `"Sin conexión."`, sin sobrescribir avisos, `login_controller.spec.js:54`). Observación residual no bloqueante: en `LC_5_EXTERNAL_LOGIN2`, `finally` (`:99-101`) pone `loading = false` aunque siga pendiente otro login externo; y en `LC_7_DESTROYED_401`, un error no-`stale` muta `$scope.alert` con scope destruido (sin `$state.go`). |
| N-2 | Baja | Corregido | `master/js/modules/services/auth_session.js:116-118` | El error de un `login()` superado devuelve `{ status: 0, code: 'STALE_SESSION', stale: true }`. Verificado con `N2_4L_STALE_429`, `CS4_SUPERSEDED_403`, `LC_8_STALE_429` y `auth_session.spec.js:206` (mutación muere `50/51`). |
| N-3 | Baja | Corregido | `master/js/modules/services/auth_interceptor.js:33-34,40,63-68` | Misma corrección que `CS-7`: `R6b_earlier_refresh_adopt` y `R6c_earlier_refresh_login` se cortan en `retry()` línea `66` (1 solo GET, sin fuga de `t2-data`, B intacta). |
| N-4 | Baja | Corregido | `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md:61,85-88,116-119` | §3, §6 y §10 actualizados y líneas verificadas (`auth_session.spec.js:55,77,89,103,115,126,144,178,196,206,225,702`, `login_controller.spec.js:54`). Observación menor: comillas invertidas anidadas en `:118` y fila D2 (`:128`) pendiente de aprobación humana. |
| N-5 | Baja | Corregido | `tests/unit/auth-session/auth_session.spec.js:178-223,702-709` | Mueren `MD2-6` (`H-3`), `M16b` (`:55` sin Authorization) y `MD2-8` (`settle` condicional en error). Observación residual no bloqueante: siguen sobreviviendo `51/51` las mutaciones `CS7-drop-line66-retry-check` (`uncovBR:66,17,0,0` en LCOV), `CS7-drop-delete-authGeneration` y `MD2-7-settle-moved-after-store`. |
| CS-10 | Baja | Nuevo | `master/js/modules/services/auth_interceptor.js:33-40` | Si `adopt(B)` ocurre entre `retry()` y `request()`, `request()` llama a `session().ensureFresh()` sobre B pese a que `expected !== session().generation()`. No filtra tokens ni datos, pero en casos límite rota un token de B próximo a caducar (`RETRY_DOOMED_ROTATES_EXPIRING_B`: `refB: 1, B1 -> B2`) o expira una sesión B sin access token y con refresh inválido (`RETRY_DOOMED_EXPIRES_INVALID_B`: `refB: 1, hasSession: false, reason: "replaced"`). **Propuesta** (opcional en esta historia o seguimiento): añadir `if (expected !== undefined && expected !== session().generation()) { return config; }` antes de `ensureFresh()`. |