# Informe calidad-seguridad (verificación focalizada D2) — ACC-006 — 2026-12-22

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (tier `pro`, Antigravity; versión exacta no expuesta en el entorno)
- Commit evaluado: `e52b73b2` + cambios sin commitear del árbol de trabajo (D2)
- Rama / worktree: `fix/140-endurecer-sesion`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

*(Los hallazgos previos `CS-2`, `CS-3`, `CS-4`, `CS-5` y `CS-6` quedaron corregidos en el árbol de trabajo, y `CS-1` queda acreditado en líneas con el nuevo `coverage/unit/lcov.info` —100 % en ambos archivos y 20/20 en las líneas del diff—, quedando solo regenerar el `coverage/lcov.info` fusionado con `npm run coverage:merge` y validar `coverage:diff` tras commitear o en CI. Sin embargo, el análisis exhaustivo del flujo `retry()` encontró un hallazgo **Nuevo** de severidad **Media** (`CS-7`): en AngularJS 1.3.15, `$http(config)` ejecuta `authInterceptor.request` de forma asíncrona en el siguiente `$digest`, de modo que si `AuthSession.adopt(B)` se intercala entre `retry()` y `request()` —reproducido incluso en un flujo `$http.get()` extremo a extremo vía el evento `session:user` emitido por `refresh()`—, la petición reintentada de la sesión A sale con `Bearer B1` (`authGeneration = genB`), filtra la respuesta de B al llamador de A y, ante un `401`, expira la sesión B. También se registran dos hallazgos **Baja** nuevos (`CS-8` en `LoginController` ante `STALE_SESSION` y `CS-9` por la rama `error.stale` sin cubrir en `auth_session.js:306`).)*

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple (con brecha `CS-7` en `retry()`) | `master/js/modules/services/auth_interceptor.js:35-41,52-54` captura `generation` antes de `ensureFresh()`, solo fija `Authorization` + `config.authGeneration` si la generación no cambió y rechaza con su `401` si falta `Authorization` o cambia `authGeneration` (antes de `authRetried`). Pruebas `[ACC-006 CA-1]` en `tests/unit/auth-session/auth_session.spec.js:55,103,115,126` (citada corrida externa de Windows: `test:unit 295 SUCCESS`, `2026-12-22-1-implementador.md:45`). **Brecha `CS-7`**: el camino de reintento (`auth_interceptor.js:60-63` → `request()`) todavía puede adjuntar `Bearer B1` si `adopt(B)` ocurre antes de que corra `request()`. |
| CA-2 | Cumple | `master/js/modules/services/auth_interceptor.js:52-58`: el corte `!config.headers \|\| !config.headers.Authorization \|\| config.authGeneration !== session().generation()` precede a `if (config.authRetried)`. Verificado también sin `Authorization` + `authRetried: true` (`CS3_AUTH_RETRIED_NO_BEARER`, `CS3_1F_NO_BEARER_RETRY_DURING_LOGIN`). Prueba `[ACC-006 CA-2]` en `auth_session.spec.js:77` (`test:unit 295 SUCCESS`). |
| CA-3 | Cumple | `master/js/modules/services/auth_session.js:31,102-114,152,184,188`: `login()` fija `loginEpoch = mine`, lo limpia en `settle()` solo si `loginEpoch === mine`, y descarta/revoca un `login()` superado (`if (mine !== epoch)`). `refresh()` rechaza `{ status: 0, code: 'STALE_SESSION', stale: true }` y `ensureFresh()` devuelve `token \|\| null`. Pruebas `[ACC-006 CA-3]` en `auth_session.spec.js:89,144` (`test:unit 295 SUCCESS`). |
| CA-4 | Cumple | Tras éxito o error de `login()`, `settle()` libera `loginEpoch` si sigue siendo suyo y las renovaciones vuelven a funcionar (`auth_session.spec.js:178`; `CS4_OVERLAP` confirma que mientras `login2` sigue pendiente, `refresh()` continúa bloqueado aunque `login1` ya haya terminado). |

## Controles focalizados de calidad y seguridad
1. **Cobertura (`CS-1`)**:
   - **Verificación externa citada** (`specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/2026-12-22-1-implementador.md:43-50`, Windows, 2026-12-22):
     - `npm run test:unit -> TOTAL: 295 SUCCESS`
     - `npm run test:integration -> TOTAL: 32 SUCCESS`
     - `npm run test:server -> tests 31, pass 31, fail 0`
     - `npm run test:e2e -> 37 passed (31.9s)`
     - `npm run coverage:unit -> Statements 96.68 %, Branches 91.54 %, Functions 97.67 %, Lines 97.78 %`
   - **Comprobación en disco de frescura**:
     - `master/js/modules/services/auth_interceptor.js` y `auth_session.js`: `12/22/2026 10:12:17 AM`
     - `tests/unit/auth-session/auth_session.spec.js`: `12/22/2026 10:42:17 AM`
     - `coverage/unit/lcov.info` (`57311` bytes) y `coverage/unit/coverage-summary.json` (`11779` bytes): **`12/22/2026 10:43:03 AM`** (actualizados tras los cambios D2). Los totales de `coverage-summary.json` coinciden exactamente con lo reportado por Harold (`Lines 97.78 % [1413/1445]`, `Statements 96.68 % [1660/1717]`, `Functions 97.67 % [463/474]`, `Branches 91.54 % [1310/1431]`).
     - `coverage/lcov.info` (`97693` bytes): **`12/21/2026 7:06:56 PM`** (aún **obsoleto**: falta `npm run coverage:merge` tras `coverage:unit`).
   - **Por archivo** (`node tools/cov-files.mjs master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js`, que lee `coverage/unit/lcov.info` por defecto) -> exit `0`:
     - `auth_interceptor.js`: líneas `33/33 (100.0 %) OK` (statements `36/37 = 97.29 %`, functions `10/10 = 100 %`, branches `45/48 = 93.75 %`; rama sin cubrir preexistente: `59(b15.0=0)`).
     - `auth_session.js`: líneas `159/159 (100.0 %) OK` (statements `184/186 = 98.92 %`, functions `48/48 = 100 %`, branches `144/163 = 88.34 %`; **rama D2 sin cubrir**: `306(b72.0=0)` — ver `CS-9`).
   - **Cobertura del diff**:
     - `npm run coverage:diff -- --base main` -> exit `0`: `N/A: el diff no contiene líneas ejecutables de código fuente.` (`tools/diff-coverage.mjs:189` compara `main...HEAD`, y `HEAD === main === e52b73b2`).
     - Simulación de `computeDiffCoverage` de `tools/diff-coverage.mjs` sobre `git diff -U0 ... main`: con `coverage/unit/lcov.info` (fresco) obtiene **`20/20 (100 %)`** (`auth_interceptor.js`: `6/6`, `auth_session.js`: `14/14`, `uncovered: []`). Con `coverage/lcov.info` (obsoleto) reporta `16/16` desalineado (`7/7` y `9/9`). Tras commitear y ejecutar `coverage:merge` (o en CI), `coverage:diff` medirá las líneas reales del diff.
2. **ESLint `10.15.0` y `tools/lint-diff.mjs`** — **Ejecutado (PASS)**:
   - Binario en caché local (`v10.15.0`) con `-f json -o "$env:TEMP\eslint-acc006-f2-<guid>.json"` sobre `auth_interceptor.js`, `auth_session.js` y `auth_session.spec.js` -> exit `0` (`ERR=0 WARN=0` en los tres archivos).
   - `node tools/lint-diff.mjs --report ... --base main` -> exit `0`: `Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).` Temporal eliminado (`TEMP_EXISTS=False`).
3. **Revisión rigurosa de envío de token entre sesiones (Node `vm`, AngularJS `1.3.15`)**:
   - `request` / `ensureFresh` (`CS-2`): `CS2_B_LOGIN_200` (`auth: null, authGen: null, activeToken: "B1"`) y `CS2_B2_LOGIN_403` (`auth: null, authGen: null, activeToken: null`) — **OK**.
   - `responseError` sin Bearer / `authRetried: true` (`CS-3`): `CS3_UNAUTH_THEN_LOGIN200_THEN_401` (`seenAuth: [null], rejStatus: 401, resVal: null, token: "B1"`), `CS3_AUTH_RETRIED_NO_BEARER` (`sameObj: true, token: "B1"`), `CS3_1F_NO_BEARER_RETRY_DURING_LOGIN` (`sameObj: true, r7During: "R7", tokenAfter: "B1", noticeAfter: null`) — **OK**.
   - `login` solapado o interrumpido (`CS-4`): `CS4_OVERLAP` (`l1Err: STALE_SESSION, refDuringL2: STALE_SESSION, revoked: ["RA1"], token: null`), `CS4_ADOPT_SUPERSEDES_LOGIN` (`l1Err: STALE_SESSION, revoked: ["RA1"], token: "BOB", user: "BOB@hanoit.test"`). *(Nota menor: `CS4_ADOPT_SUPERSEDES_LOGIN_403`: si el `login()` superado responde `403`, rechaza con el `ApiError 403` en lugar de `STALE_SESSION`, sin afectar estado ni `loginEpoch`.)*
   - `restore` durante `login` (`CS-5`): `CS5_RESTORE_DURING_LOGIN` (`notice: null, goCalls: []`) — **OK**.
   - `refresh`: valida `loginPending()` (`:152`) y `generation !== epoch` en éxito (revoca refresh nuevo) y error (`:140-146`). El reintento de línea `164` solo corre con `error.status === 401` (imposible si `generation !== epoch` porque `:146` transforma a `status: 0`). *(Límite conocido preexistente ADR-0004: si otra pestaña sustituye `localStorage.hanoitToken` por el refresh de otra cuenta sin cerrar sesión, esta pestaña comparte `epoch` y adopta ese refresh.)*
   - `logout` / `adopt`: ambos incrementan `epoch`, limpian `inflight` y hacen `loginPending() === false` tras `adopt()`.
   - **`retry()` en `responseError` (`CS-7`, Nuevo, Media)**: **NO aislado totalmente**. En AngularJS 1.3.15, `$http(config)` encadena `authInterceptor.request(config)` de forma asíncrona (`$q.when(config)`). Ni `retry()` (`auth_interceptor.js:60-63`) comprueba `config.authGeneration === session().generation()`, ni `request()` (`auth_interceptor.js:31-41`) verifica `config.authRetried && config.authGeneration !== session().generation()` (ni borra `config.authGeneration` al limpiar `Authorization`). Reproducido en tres sondas:
     - `RETRY_LINE66_ADOPT_BETWEEN_RETRY_AND_REQUEST`: `{"genA2":1,"genB2":2,"bSeenAuth":"Bearer B1","bSeenGen":2,"bStatus":401,"activeTokenAfter":null,"events":[...,["session:ended",{"reason":"expired"}]]}` — envía `Bearer B1` y **expira la sesión B** ante `401`.
     - `RETRY_LINE66_LEAKS_BOB_DATA`: `{"genA":1,"genB":2,"seenAuth":"Bearer B1","seenGen":2,"data":[{"id":"bob-secret"}]}` — filtra datos de B al llamador de A.
     - `E2E_HTTP_REFRESH_ADOPT_LEAK` (vía `$http.get('/api/v1/places')` extremo a extremo, con `adopt(B)` en el listener `session:user` emitido por `refresh()` → `store()`): `{"genA":1,"genB":2,"seen":["Bearer A1","Bearer B1"],"data":[{"id":"bob-secret"}]}`.
     - `RETRY_LINE66_LOGIN_BETWEEN_RETRY_AND_REQUEST`: `{"bSeenAuth":null,"bSeenGen":1,"activeTokenAfter":"B1"}` (`config.authGeneration` residual queda en `1` aunque se borre `Authorization`; inofensivo por `!config.headers.Authorization`, pero conviene limpiarlo).
4. **Riesgo nuevo en `LoginController` ante `STALE_SESSION` (`CS-8`, Nuevo, Baja)**:
   - `master/js/custom/access/login_controller.js:54-84,91-97` no ignora `error && error.stale` (a diferencia de `profile_controller.js:78,118`, `role_guard.js:122` y `auth_session.js:306`). Como `STALE_SESSION` no está en `ErrorMessages.KNOWN` (`error_messages.js:11-19`) y `0` sí está en `STATUSES` (`:20`), un rechazo `STALE_SESSION` con el scope vivo muestra una alerta `errors.status.0` (`LOGIN_CTRL_STALE_SESSION`: `{"alert":{"type":"danger","key":"errors.status.0","params":{}},"loading":false}`).
   - Impacto bajo: el doble clic está bloqueado por `$scope.account.loading` y salir de `access.login` destruye el scope; solo se vería si `adopt()`/`logout()`/`expire()`/`login()` ocurriera externamente sin destruir `LoginController`.
5. **Alcance (§3), secretos, web y arnés**:
   - `git diff main --stat`: exactamente `auth_interceptor.js`, `auth_session.js`, `ACC-006-endurecer-sesion.md` y `auth_session.spec.js` (más `?? specs/migracion-api-v1/f2-maestros/evidencia/`). `AJU-001/2026-12-22-5-contendiente.md` solo tiene cambio LF/CRLF (ya observado en el informe previo).
   - **Secretos y seguridad web**: `Select-String` sobre los 3 JS (sin leer `.env`) -> 0 coincidencias de `ng-bind-html`, `$sce`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, `console.*`, `sessionStorage`, `location.href`, `window.open`, `X-Api-Key`, `client_secret`, `client_id`, `coverage/istanbul/c8 ignore`, `fit`, `xit`, `fdescribe`, `xdescribe`, `.only`, `.skip`. `localStorage.*` solo aparece en el archivo de pruebas. `HEADERS_CHECK`: `{"sentHeaders":["Accept","Authorization"]}` — `config.authGeneration` no viaja como cabecera HTTP.
   - **Coherencia documental menor** (observación): en `ACC-006-endurecer-sesion.md`, §6 línea `84` aún dice «Las peticiones sin Bearer (sin sesión) no llevan generación y siguen como hoy» (contradice D2 `H-1`/`CS-3`), la fila D2 (`:125`) figura «pendiente de aprobar» y §10 (`:113-116`) conserva números de línea anteriores (`74, 86, 100` en vez de `77, 89, 178`).
   - **Arneses**: `node tools/specs.mjs lint ACC-006` -> exit `0` (`PASS`; ahora indexa `4 criterios de aceptación`), `legacy-scan --id ACC-006` -> exit `0` (`Total 0; bloqueantes 0`), `validate-harness.mjs .` -> exit `0`, `npm test` -> exit `0` (`141/141 pass`).

## Oportunidades de backend
Ninguna.

Todos los hallazgos (`CS-1`…`CS-9`) corresponden a código, pruebas, documentación o artefactos locales del frontend. La sección 12 de `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md` (`Ninguna.`) es coherente.

## Comandos ejecutados (literal)
```
git rev-parse main; git rev-parse HEAD; git status --short; git diff main --stat; git diff main -> exit 0 (main === HEAD === e52b73b2c7456137fff1baa4e3afc8010988af7f; 4 files changed, 217 insertions(+), 17 deletions(-))
Get-Item master/js/modules/services/auth_interceptor.js, master/js/modules/services/auth_session.js, tests/unit/auth-session/auth_session.spec.js, coverage/lcov.info, coverage/unit/lcov.info | Select-Object FullName, Length, LastWriteTime -> exit 0 (JS: 12/22/2026 10:12:17 AM; spec: 10:42:17 AM; coverage/unit/lcov.info: 10:43:03 AM; coverage/lcov.info: 12/21/2026 7:06:56 PM)
Get-ChildItem coverage -Recurse | Select-Object FullName, Length, LastWriteTime -> exit 0
Get-ChildItem specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/ | Select-Object Name, Length, LastWriteTime -> exit 0
node tools/cov-files.mjs master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js -> exit 0 (33/33 100.0 % OK; 159/159 100.0 % OK)
npm run coverage:diff -- --base main -> exit 0 (N/A: el diff no contiene líneas ejecutables de código fuente.)
node -e "<inspección de DA/BRDA en coverage/unit/lcov.info para auth_interceptor.js y auth_session.js>" -> exit 0 (auth_interceptor 45/48 branches; auth_session 144/163 branches; BRDA:306,72,0,0)
node -e "<simulación computeDiffCoverage sobre git diff main con coverage/unit/lcov.info y coverage/lcov.info>" -> exit 0 (unit: 20/20 100 %; merged obsoleto: 16/16 desalineado)
node <eslint cached v10.15.0> -f json -o "$env:TEMP\eslint-acc006-f2-<guid>.json" master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js tests/unit/auth-session/auth_session.spec.js && node tools/lint-diff.mjs --report ... --base main (+ Remove-Item) -> exit 0 (0 problema(s) en líneas cambiadas; 0 heredado(s); TEMP_EXISTS=False)
Select-String (patrones web, secretos, skips y coverage ignore sobre los 3 JS) -> exit 0 (sin hallazgos de riesgo)
node tools/specs.mjs lint ACC-006 -> exit 0 (== Resultado: PASS; 4 criterios de aceptación)
node tools/specs.mjs legacy-scan --id ACC-006 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
npm test -> exit 0 (tests 141, pass 141, fail 0, skipped 0, 2247.4264ms)
node "$env:TEMP\acc006-cs2-<guid>\repro.mjs" (+ Remove-Item -Recurse -Force) -> exit 0 (TEMP_EXISTS=False)
node "$env:TEMP\acc006-cs3-<guid>\repro2.mjs" (+ Remove-Item -Recurse -Force) -> exit 0 (TEMP_EXISTS=False)
```

## Limitaciones y no verificado
- **Karma (Chrome), integración, `test:server` y Playwright E2E**: no ejecutados en el sandbox (sin navegador ni puertos); se citan los resultados externos de Windows registrados en `specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/2026-12-22-1-implementador.md:43-50` (`295` unit, `32` integration, `31` server, `37` e2e, `coverage:unit`).
- **`npm run coverage:merge` y `npm run coverage:diff -- --base main` sobre commit**: `coverage/lcov.info` sigue siendo del `2026-12-21` y `HEAD === main`, por lo que `coverage:diff` devuelve `N/A` hasta que se haga commit y se regenere el LCOV fusionado (o en el CI del PR).
- **`npm audit --audit-level=high`** (raíz y `master/`): No ejecutado: requiere red y no existe CI del commit (cambios sin commitear).
- **`gitleaks`**: No ejecutado: no instalado en el sandbox según `2026-12-22-4-calidad-seguridad.md`; sustituido por revisión manual del diff y de los 3 archivos JS modificados.
- **`npm run test:api`**: No ejecutado (no solicitado; no se leyó `.env`).
- No se modificó ningún archivo del repositorio ni se ejecutaron comandos de escritura en git; todos los temporales de `$env:TEMP` fueron eliminados (`TEMP_EXISTS=False`).

## Estado por hallazgo
| ID | Severidad (Alta/Media/Baja) | Estado (Corregido / No corregido / Nuevo / Aceptado) | Archivo:línea | Evidencia / Propuesta |
| --- | --- | --- | --- | --- |
| CS-1 | Media | Corregido | `coverage/unit/lcov.info` (`coverage/lcov.info` obsoleto) | `coverage/unit/lcov.info` y `coverage-summary.json` actualizados (`12/22/2026 10:43:03 AM`): `auth_interceptor.js` `33/33 (100.0 %)`, `auth_session.js` `159/159 (100.0 %)`, simulación `computeDiffCoverage` `20/20 (100 %)`, globales `Lines 97.78 % / Statements 96.68 % / Functions 97.67 % / Branches 91.54 %` (coinciden con la adenda de Harold). Nota operativa: ejecutar `npm run coverage:merge` y verificar `npm run coverage:diff -- --base main` tras commitear o en CI (hoy `coverage/lcov.info` es del `2026-12-21`). |
| CS-2 | Media | Corregido | `master/js/modules/services/auth_interceptor.js:35-41` | `var generation = session().generation();` se captura antes de `ensureFresh()` y solo se fijan `Authorization` y `config.authGeneration` si `token && generation === session().generation()`. Verificado con `CS2_B_LOGIN_200`, `CS2_B2_LOGIN_403` (`auth: null, authGen: null`) y prueba `auth_session.spec.js:115`. |
| CS-3 | Media | Corregido | `master/js/modules/services/auth_interceptor.js:52-54` | `!config.headers \|\| !config.headers.Authorization \|\| config.authGeneration !== session().generation()` rechaza el `401` tal cual antes de `authRetried`, `refresh()` y `expire()`. Verificado con `CS3_UNAUTH_THEN_LOGIN200_THEN_401`, `CS3_AUTH_RETRIED_NO_BEARER`, `CS3_1F_NO_BEARER_RETRY_DURING_LOGIN` y prueba `auth_session.spec.js:103`. |
| CS-4 | Baja | Corregido | `master/js/modules/services/auth_session.js:107-113` | `login()` comprueba `if (mine !== epoch)` tras `settle()`, revoca `response && response.refreshToken` y rechaza `STALE_SESSION`. Verificado con `CS4_OVERLAP`, `CS4_ADOPT_SUPERSEDES_LOGIN` (`revoked: ["RA1"]`) y prueba `auth_session.spec.js:144`. *(Menor: si un `login()` superado falla con `403`, rechaza con `ApiError 403` en vez de `STALE_SESSION`, sin efecto en sesión.)* |
| CS-5 | Baja | Corregido | `master/js/modules/services/auth_session.js:306` | La guarda de navegación evalúa `if (error && (error.status === 401 \|\| error.stale)) { return; }`. Verificado con `CS5_RESTORE_DURING_LOGIN` (`{"notice":null,"goCalls":[]}`). *(Falta prueba unitaria de la rama `true`: ver `CS-9`.)* |
| CS-6 | Baja | Corregido | `tests/unit/auth-session/auth_session.spec.js:55-196` | `CA-1` (`:64-65`) verifica `toBe(stale)` y `events === []`; `CA-3` (`:98`) verifica `{ status: 0, code: 'STALE_SESSION', stale: true }`; se añadieron pruebas de logins solapados e interrumpidos (`:144-176`), petición sin Bearer (`:103`), cambio de sesión durante `ensureFresh()` (`:115`) y renovación fuera de generación (`:126`). |
| CS-7 | Media | Nuevo | `master/js/modules/services/auth_interceptor.js:31-41,60-63` | En AngularJS 1.3.15, `$http(config)` invoca `request()` de forma asíncrona tras `retry()`. Si `adopt(B)` se intercala antes de `request()` (reproducido en `RETRY_LINE66_ADOPT_BETWEEN_RETRY_AND_REQUEST`, `RETRY_LINE66_LEAKS_BOB_DATA` y `E2E_HTTP_REFRESH_ADOPT_LEAK`), la petición reintentada de A sale con `Bearer B1` (`authGeneration = genB`), filtra datos de B (`[{"id":"bob-secret"}]`) y ante `401` expira B (`activeTokenAfter: null`). Además, `request()` no limpia `config.authGeneration` al borrar `Authorization`. **Propuesta**: en `retry()` comprobar `if (config.authGeneration !== session().generation()) { return $q.reject(rejection); }` y en `request()` guardar `var retriedGen = config.authRetried ? config.authGeneration : null; delete config.authGeneration;`, rechazando (o no adjuntando Bearer) si `retriedGen !== null && retriedGen !== session().generation()`, más prueba unitaria de ese intercalado. |
| CS-8 | Baja | Nuevo | `master/js/custom/access/login_controller.js:54-84,91-97` | `LoginController.showError` no ignora `error && error.stale` y `STALE_SESSION` no está en `ErrorMessages.KNOWN`, de modo que un rechazo `STALE_SESSION` de `AuthSession.login()` con el scope vivo pinta `errors.status.0` (`LOGIN_CTRL_STALE_SESSION`). **Propuesta**: ignorar `if (error && error.stale) { return; }` en `showError` (opcionalmente en `ACC-006` si se aprueba ampliar §3, o en historia de seguimiento). |
| CS-9 | Baja | Nuevo | `master/js/modules/services/auth_session.js:306`; `tests/unit/auth-session/auth_session.spec.js` | En `coverage/unit/lcov.info`, la rama `true` de `if (error && (error.status === 401 \|\| error.stale))` (`BRDA:306,72,0,0`) no tiene cobertura unitaria (el 100 % de líneas solo lo da el caso `503`). **Propuesta**: añadir una prueba en `Guarda de navegación de la sesión (ACC-001)` que rechace `restore()` con `{ status: 0, code: 'STALE_SESSION', stale: true }` y aserte `peekNotice() === null` y `$state.go` no llamado. (Aprovechar para alinear `ACC-006-endurecer-sesion.md:84,113-116,125`.) |