# Informe contendiente — ACC-006 — 2026-12-22 (verificación focalizada D2)

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `e52b73b2 + cambios sin commitear del árbol de trabajo (D2)`
- Rama / worktree: `fix/140-endurecer-sesion`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

*(Los dos hallazgos de severidad **Media** de la revisión anterior —`H-1` y `H-2`— y las correcciones de código de `H-3`, `H-4` y `H-5` (§6:85) quedan corregidos y reproducidos en Node `vm` sin regresiones en recarga en frío, rotación de `refresh()` ni llamadas concurrentes tras `restore()`; las suites `auth_session.spec.js` (`47/47`), `login_controller.spec.js` (`19/19`) y `auth_profile.spec.js` (`20/20`) pasan y `M9`, `M10`, `M14`, `M16a` y `MD2-1`…`MD2-5` mueren. El veredicto es `PASS WITH GAPS` por hallazgos **Baja** abiertos/nuevos: `N-1` (`LoginController` no contempla el nuevo rechazo `STALE_SESSION` de `AuthSession.login()` y muestra `"Sin conexión."` / sobrescribe avisos previos / libera `loading` si sigue otro login), `N-2` (`login()` no convierte a `STALE_SESSION` un error HTTP tras `mine !== epoch`), `N-3` (ventana preexistente en `retry()` de `auth_interceptor.js:60-63` si `adopt()` ocurre entre `refresh()` y el reintento), `N-4` (§6:84 aún contradice `H-1/CS-3` y §10:114-116 tiene líneas desfasadas), y `N-5` (cuatro mutaciones nuevas de D2 sobreviven `47/47`, en especial `MD2-6`, que deja `H-3` sin prueba unitaria dedicada). Además, la fila D2 de §11 sigue marcada `pendiente de aprobar`.)*

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/auth_interceptor.js:35-40,52-54` captura `generation` antes de `ensureFresh()`, solo adjunta `Authorization`/`authGeneration` si no cambió y en `responseError` exige `Authorization` y coincidencia exacta de generación. `1a`–`1f` resueltos (`placesCalls: 1`, `meCalls: 1`, `refCalls: 0`, `pErrStatus: 401`, `sameObj: true`, sin tocar sesión ni `R7`). Pruebas en `tests/unit/auth-session/auth_session.spec.js:55,103,115,126` matan `M14`, `M16a`, `MD2-1`, `MD2-2`. |
| CA-2 | Cumple | El corte de `auth_interceptor.js:52-54` precede a `if (config.authRetried)` (`:55-58`), incluidas peticiones sin `Authorization` (`1d`, `1e`, `1f`: `sameObj: true, notice: null, tokenAfter: 'B1'`). Prueba `[ACC-006 CA-2]` en `auth_session.spec.js:77`. |
| CA-3 | Cumple | `master/js/modules/services/auth_session.js:102-114,152,184,188` impide renovaciones durante `login()` y descarta/revoca logins superados o interrumpidos (`4e`–`4k`, `4m`: `l1Err: STALE_SESSION, revoked: ['RA1']`). Pruebas en `auth_session.spec.js:89,144` matan `M9`, `M10`, `MD2-3`, `MD2-4`, `MD2-5`. |
| CA-4 | Cumple | `settle()` se ejecuta antes de `store(response, true)` en éxito (`:107`) y en error (`:116`), y solo limpia si `loginEpoch === mine` (`:104`). En `4n-quota`, `QuotaExceededError` en `store()` no bloquea renovaciones posteriores (`afterOk: true, finalToken: 'A6'`). Prueba en `auth_session.spec.js:178`. |
| RNF-1 | Cumple | En Node `vm`: `auth_session.spec.js` `47/47`, `login_controller.spec.js` `19/19`, `auth_profile.spec.js` `20/20`. En Windows (citado de la adenda en `2026-12-22-1-implementador.md:43-50`, no repetido en sandbox): `npm run test:unit` `TOTAL: 295 SUCCESS`, `npm run test:integration` `TOTAL: 32 SUCCESS`, `npm run test:server` `31/31`, `npm run test:e2e` `37 passed (31.9s)`, `npm run coverage:unit` Statements `96.68 %`, Branches `91.54 %`, Functions `97.67 %`, Lines `97.78 %`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| N-1 | Baja | Nuevo contrato de `AuthSession.login()` (D2 / H-2) | `master/js/custom/access/login_controller.js:54-99` (origen: `master/js/modules/services/auth_session.js:112`) | En Node `vm` con `LoginController` vivo y `login1` en vuelo: **(a)** `LC-2-logout` (`AuthSession.logout()` en medio) → `alert: { type: "danger", key: "errors.status.0", text: "Sin conexión." }`. **(b)** `LC-3-adopt` (`adopt(B)` en medio) → mismo falso `"Sin conexión."` (`sessionUser: "bob@t2.test"`). **(c)** `LC-1b-adopt-then-expire` y `LC-4b-adopt-then-pwChanged` → sobrescribe `warning: access.session.EXPIRED` y `success: access.session.PASSWORD_CHANGED` con `danger: errors.status.0` (`"Sin conexión."`). **(d)** `LC-5-external-login2` (`AuthSession.login('bob')` externo mientras `login1` sigue pendiente) → `alert: errors.status.0`, `loading: false` con `otherPendingLogins: 1`. **(e)** `LC-7-destroyed` → muta `$scope.alert` con `$$destroyed === true` (sin `$state.go`). *(Confirmado OK: `LC-6-double-click` bloquea el doble envío (`loginCalls: 1`) y `LC-9-canResend` mantiene `canResend: false`.)* | Falso mensaje `"Sin conexión."` (`app/i18n/es.json:905`), pérdida del aviso previo de sesión y liberación prematura de `loading`. Baja probabilidad en UI real porque `login.jade:24` impide doble clic y los llamadores de `adopt()`/`passwordChanged()`/`driverBlocked()` viven en otros estados (salvo diálogo de logout abierto al volver a login o llamadas concurrentes externas). **Nota de alcance:** `login_controller.js` no está en «Archivos autorizados» de ACC-006. |
| N-2 | Baja | Consistencia de `login()` ante errores superados (D2 / H-2) | `master/js/modules/services/auth_session.js:115-118` | En Node `vm`: **(a)** `4l-stale-429`: iniciar `login1`, iniciar `login2`, responder `login1` con `429 Retry-After: 60` → `{ status: 429, code: "RATE_LIMIT_EXCEEDED", stale: false, retryAfter: 60 }`. **(b)** `LC-8-stale-429`: tras `adopt(B)`, un `429` tardío de `login1` bloquea el formulario 60 s (`isBlocked: true, secondsLeft: 60`). | A diferencia de `post()` (`:146`), el handler de error de `login()` no comprueba `if (mine !== epoch)`, por lo que un login superado puede mostrar error o bloquear el formulario en `LoginController`. |
| N-3 | Baja | RF-1 (ventana preexistente en `retry()`) | `master/js/modules/services/auth_interceptor.js:52,60-63,67` | En Node `vm` (`R6b-earlier-refresh-adopt`): sesión A (`A1/R1`); otro llamador invoca `AuthSession.refresh().then(() => AuthSession.adopt(B))`; `GET /api/v1/places` sale con `Bearer A1`, recibe `401` y se engancha al `inflight`. Al resolver `refresh 200`, el `.then()` previo ejecuta `adopt(B)` y después `retry()` llama `$http(config)` sin comprobar `generation`. Observado: `p1Auth: "Bearer A1", p2Auth: "Bearer B1", retriedAuth: "Bearer B1", pVal: [{"secret":"t2-data"}], curUser: "bob@t2.test"`. En `R6c-earlier-refresh-login`: la petición sale sin Bearer (`p2Sent: true, p2Auth: null`). | Preexistente (no introducido por D2) y sin cadena de llamadas real hoy en `master/js` (`verify_controller.js` no encadena `adopt()` tras `refresh()`). Riesgo teórico de reenviar una petición de A con el Bearer de B si alguien encadena `adopt()` antes de `retry()`. |
| N-4 | Baja | Trazabilidad documental de ACC-006 | `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md:84,114-116` | Lectura directa: §6:84 aún dice «Las peticiones sin Bearer (sin sesión) no llevan generación y siguen como hoy», contradiciendo `auth_interceptor.js:52` (D2 `H-1/CS-3`), y §6 no menciona H-2/CS-4 ni H-3/CS-5; §10:114-116 apuntan a `auth_session.spec.js:74,86,100` en lugar de `:77,:89,:178`. | Documentación interna inconsistente con el código de D2 y la trazabilidad de líneas desfasada. |
| N-5 | Baja | Cobertura de mutaciones D2 (en especial H-3) | `tests/unit/auth-session/auth_session.spec.js:103-176,598-665` | Mutaciones en Node `vm`: sobreviven `47/47`: `MD2-6-guard-drop-error-stale` (`auth_session.js:306`, quitar `\|\| error.stale`), `M16b-drop-no-authorization-check-line52` (`auth_interceptor.js:52`), `MD2-7-login-settle-after-store` (`auth_session.js:107`), `MD2-8-login-settle-uncond-on-error` (`auth_session.js:116`). | Una regresión futura en la guarda de navegación (`H-3`/`MD2-6`) o en las otras tres defensas de D2 pasaría la suite unitaria en verde. |

### Verificación de escenarios solicitados (Node `vm`)
- **`1a`–`1f` (H-1)**:
  - `1a`: `{"p1Auth":null,"placesCalls":1,"refCalls":0,"pErrStatus":401,"tokenAfter":"A9"}`
  - `1b`: `{"p1Auth":null,"placesCalls":1,"refCalls":0,"pErrStatus":401,"tokenAfter":"B1"}`
  - `1c-full`: `{"me1Auth":null,"meCalls":1,"refCalls":0,"meErrStatus":401,"sessionUser":"bob@t2.test"}`
  - `1d`: `{"sameObj":true,"tokenAfter":"B1","notice":null,"stateCalls":[]}`
  - `1e` (`authGeneration === currentGen` sin `Authorization`): `{"sameObj":true,"tokenAfter":"B1","notice":null}`
  - `1f`: `{"sameObj":true,"r7After":"R7","epochBefore":1,"epochAfter401":1,"noticeAfterLogin":null,"tokenAfterLogin":"B1"}`
- **`4e`–`4n` (H-2 y `settle`)**:
  - `4e`: `{"l1Err":{"status":0,"code":"STALE_SESSION","stale":true},"l2ErrStatus":403,"tokenMid":null,"efMid":null,"placesAuth":null,"revoked":["RA1"],"finalToken":null,"finalRefresh":null}`
  - `4f`: `{"l1Err":{"status":0,"code":"STALE_SESSION","stale":true},"l2User":"bob@b.c","finalToken":"B2","finalRefresh":"RB2","finalUser":"bob@b.c","revoked":["RA1"]}`
  - `4g-adopt` / `4h-logout` / `4i-pwChanged` / `4j-expire` / `4k-driverBlocked`: 5/5 `l1Err: STALE_SESSION`, `revoked: ["RA1"]`, sesión vigente/cerrada intacta (`4g`: `bob@b.c` `B1/RB1`; `4h`–`4k`: `null/null/null`).
  - `4l-stale-429`: `{"status":429,"code":"RATE_LIMIT_EXCEEDED","stale":false,"retryAfter":60}` → `N-2`.
  - `4m`: `{"l1Err":{"status":0,"code":"STALE_SESSION","stale":true},"finalToken":"B2","finalUser":"bob@b.c","revoked":["RA1"]}`
  - `4n-quota`: `{"l1Err":"QuotaExceededError","afterOk":true,"finalToken":"A6"}`
- **`5a`, `5b`, `5e` (H-3)**:
  - `5a`: `{"refCalls":0,"notice":null,"stateCalls":[]}`
  - `5e`: `{"refCalls":0,"notice":null,"stateCalls":[]}`
  - `5b-200`: `{"notice":null,"stateCalls":[],"token":null,"revoked":["R2"]}`
  - `5b-503`: `{"notice":null,"stateCalls":[]}`
- **Regresiones D2 (recarga en frío, rotación en misma generación, concurrencia tras `restore()`)**:
  - `R1-cold-reload`: `{"sentBody":{"refreshToken":"R1"},"got":{"gen":0,"auth":"Bearer A2"},"curGen":0}` (OK)
  - `R2-cold-concurrent`: `{"refCount":1,"restU":"ana@b.c","r1":"Bearer A2","r2":"Bearer A2"}` (OK)
  - `R3-cold-then-401`: `{"ok":true,"ref2Body":{"refreshToken":"R2"},"finalToken":"A3","finalRefresh":"R3"}` (OK)
  - `R4-two-401`: `{"refCount":1,"a":"Bearer A2","b":"Bearer A2"}` (OK)
  - `R8-cold-other-tab`: `{"ref1Body":{"refreshToken":"R1"},"ref2Body":{"refreshToken":"R2"},"gotAuth":"Bearer A2","finalRefresh":"R3"}` (OK)
  - `R9-config-reuse`: `{"gen1":0,"auth1":"Bearer A1","gen2":0,"auth2":null}` (OK; `authGeneration` residual `0` neutralizado por `Authorization: null` en línea 52)
  - `R6b-earlier-refresh-adopt` / `R6c-earlier-refresh-login` → `N-3`.
- **Mutaciones sobre `tests/unit/auth-session/auth_session.spec.js` (Node `vm`)**:
  - `M9-unconditional-settle`: `46/47` → **KILLED** (`[ACC-006 CA-3] un login superado por otro...`)
  - `M10-loginPending-ignores-epoch`: `46/47` → **KILLED** (`[ACC-006 CA-3] un login superado por otro...`)
  - `M14-drop-refresh-stale-check-line69`: `46/47` → **KILLED** (`[ACC-006 CA-1] un 401 cuya renovación queda fuera de generación...`)
  - `M16a-authGeneration-even-without-token`: `46/47` → **KILLED** (`[ACC-006 CA-1] si la sesión cambia mientras se obtiene el token...`)
  - `M16b-drop-no-authorization-check-line52`: `47/47` → **SURVIVED** (`N-5`)
  - `MD2-1-gen-after-ensureFresh`: `46/47` → **KILLED** (`[ACC-006 CA-1] si la sesión cambia mientras se obtiene el token...`)
  - `MD2-2-drop-gen-check-in-request-then`: `46/47` → **KILLED** (`[ACC-006 CA-1] si la sesión cambia mientras se obtiene el token...`)
  - `MD2-3-login-no-mine-ne-epoch-check`: `46/47` → **KILLED** (`[ACC-006 CA-3] un login superado por otro...`)
  - `MD2-4-login-no-revoke-stale`: `46/47` → **KILLED** (`[ACC-006 CA-3] un login superado por otro...`)
  - `MD2-5-login-stale-resolves-null`: `46/47` → **KILLED** (`[ACC-006 CA-3] un login superado por otro...`)
  - `MD2-6-guard-drop-error-stale`: `47/47` → **SURVIVED** (`N-5` / falta prueba de `H-3`)
  - `MD2-7-login-settle-after-store`: `47/47` → **SURVIVED** (`N-5`)
  - `MD2-8-login-settle-uncond-on-error`: `47/47` → **SURVIVED** (`N-5`)

## Oportunidades de backend
Ninguna.

Todos los hallazgos (`N-1`…`N-5`) y verificaciones corresponden exclusivamente al frontend (`auth_interceptor.js`, `auth_session.js`, `login_controller.js`, `tests/unit/auth-session/`, y la spec). La sección 12 de `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md` (`Ninguna.`) es **fiel**.

## Comandos ejecutados (literal)
```
git diff main -- master/ tests/ specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md; echo "=== STATUS ==="; git status --short -> exit 0
git diff main -- master/js/modules/services/auth_session.js specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md -> exit 0
Select-String -Path "master/js/**/*.js","master/js/**/**/*.js" -Pattern "AuthSession\.(login|refresh|restore|ensureFresh|adopt|generation)|STALE_SESSION|errors\.status\.0" -ErrorAction SilentlyContinue -> exit 0
node tools/specs.mjs lint ACC-006; echo "=== LOGIN JADE ==="; Get-ChildItem -Path master/jade -Recurse -Filter "*login*" | Select-Object -ExpandProperty FullName -> exit 0 (lint: PASS)
Select-String -Path "master/js/**/*.js","master/js/**/**/*.js" -Pattern "AuthSession\.(expire|logout|passwordChanged|driverBlocked|setUser)" -ErrorAction SilentlyContinue -> exit 0
node "$env:TEMP\acc006-focal-run\p1.mjs" (tras completar shims URL/DOM) -> exit 0 (escenarios 1a-1f, 4e-4n, 5a, 5b-200, 5b-503, 5e OK; suites requirieron specCtx/DOM adicional)
node "$env:TEMP\acc006-focal-run\p2.mjs" -> exit 0 (regresiones D2 R1-R4, R6b, R6c, R8, R9 y LoginController LC-1b..LC-9 ejecutados)
node "$env:TEMP\acc006-focal-mut5\m.mjs" (con Remove-Item -Recurse -Force en finally) -> exit 0 (suites 47/47, 19/19, 20/20; 13 mutaciones ejecutadas; CLEANED: True)
Remove-Item -Recurse -Force "$env:TEMP\acc006-focal-run"; git status --short; git diff main --stat -> exit 0 (RUN_CLEANED: True; repo intacto)
```

## Limitaciones y no verificado
- **Independencia del modelo**: contendiente usa Gemini Pro (tier pro) y la sesión principal Gemini 4 Carbon — **Limitación aceptada: misma familia Gemini por costo (D7)**.
- No se ejecutaron Karma (Chrome), `tests/integration`, `tests/server`, Playwright E2E ni `npm run test:api`; no se leyó `.env` ni se modificó ningún archivo del repositorio (la modificación en `specs/migracion-api-v1/f1x-mejoras-backend/evidencia/AJU-001/2026-12-22-5-contendiente.md` por LF/CRLF ya existía antes de esta ejecución).
- La verificación en Windows de D2 se cita de la adenda en `specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/2026-12-22-1-implementador.md:43-50`: `test:unit` `TOTAL: 295 SUCCESS`, `test:integration` `TOTAL: 32 SUCCESS`, `test:server` `31/31`, `test:e2e` `37 passed (31.9s)`, `coverage:unit` Statements `96.68 %`, Branches `91.54 %`, Functions `97.67 %`, Lines `97.78 %`. No se verificó aquí la salida de cobertura por diff (`coverage:diff`) ni ESLint por diff (`lint-diff`).
- Todas las reproducciones, suites y mutaciones se ejecutaron en proceso en Node `vm` sobre `angular@1.3.15`, `angular-mocks@1.3.15`, `tests/helpers/app-shim.js` y `tests/helpers/sources.json`, con shims mínimos de DOM/`localStorage`/`StorageEvent` y `$rootElement`; los directorios temporales de `$env:TEMP` fueron eliminados (`CLEANED: True`, `RUN_CLEANED: True`).
- La fila D2 de §11 (`ACC-006-endurecer-sesion.md:125`) figura `pendiente de aprobar` por la persona responsable.

## Estado por hallazgo
| ID | Severidad (Alta/Media/Baja) | Estado (Corregido / No corregido / Nuevo / Aceptado) | Archivo:línea | Evidencia / Propuesta |
| --- | --- | --- | --- | --- |
| H-1 | Media | Corregido | `master/js/modules/services/auth_interceptor.js:52-54` | Exige `Authorization` y `config.authGeneration === session().generation()`. `1a`, `1b`, `1c-full`, `1d`, `1e` y `1f` ya no reintentan con B ni expiran/envenenan la sesión ni `R7`. Prueba en `auth_session.spec.js:103-113`. |
| H-2 | Media | Corregido | `master/js/modules/services/auth_session.js:106-114` | `login()` comprueba `if (mine !== epoch)`, llama a `revoke(response && response.refreshToken)` y rechaza `STALE_SESSION`. `4e`–`4k`, `4m` y `4n-quota` OK (`revoked: ["RA1"]`, sesión vigente/cerrada intacta). Prueba en `auth_session.spec.js:144-176` mata `MD2-3`, `MD2-4`, `MD2-5`. |
| H-3 | Baja | Corregido | `master/js/modules/services/auth_session.js:306` | `if (error && (error.status === 401 \|\| error.stale)) { return; }`. `5a`, `5e`, `5b-200`, `5b-503` dan `notice: null, stateCalls: []`. Falta prueba unitaria (`MD2-6` sobrevive → ver `N-5`). |
| H-4 | Baja | Corregido | `master/js/modules/services/auth_interceptor.js:35-40` | Captura `generation` antes de `ensureFresh()` y solo fija `Authorization`/`authGeneration` si coincide al volver. Prueba en `auth_session.spec.js:115-124` mata `MD2-1`, `MD2-2`, `M16a`. |
| H-5 | Baja | Corregido | `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md:85` | N-9 corregida (`ensureFresh()` resuelve sin token, sin propagar rechazo). El desfase restante de N-8 (`:84`) y de §10 (`:114-116`) se registra en `N-4`. |
| H-6 | Baja | Corregido | `tests/unit/auth-session/auth_session.spec.js:126-176` | Las tres mutaciones previas (`M9`, `M10`, `M14`) mueren (`46/47`). Las nuevas mutaciones de D2 que sobreviven se registran en `N-5`. |
| N-1 | Baja | Nuevo | `master/js/custom/access/login_controller.js:54-99` | `showError` no ignora `error.stale` (ni `$scope.$$destroyed`): ante `STALE_SESSION` muestra `danger: errors.status.0` (`"Sin conexión."`), sobrescribe avisos previos (`LC-1b`, `LC-4b`) y libera `loading` con otro login pendiente (`LC-5`). Propuesta (requiere ampliar alcance o ajuste aparte): ignorar `error && error.stale` y `$scope.$$destroyed` en `showError` y no liberar `loading` si fue superado por otro login. |
| N-2 | Baja | Nuevo | `master/js/modules/services/auth_session.js:115-118` | El rechazo HTTP de un `login()` superado no se convierte a `STALE_SESSION` (`4l-stale-429`, `LC-8-stale-429`: bloquea 60 s tras `adopt(B)`). Propuesta: `return $q.reject(mine !== epoch ? { status: 0, code: 'STALE_SESSION', stale: true } : error);`, análogo a `post()` (`:146`). |
| N-3 | Baja | Nuevo | `master/js/modules/services/auth_interceptor.js:60-63` | Preexistente: en `R6b-earlier-refresh-adopt`, si `adopt(B)` ocurre entre `refresh()` y `retry()`, la petición de A se reenvía con `Bearer B1` y lee datos de `t2` (en `R6c`, sale sin Bearer durante login). Propuesta: capturar `var sentGeneration = config.authGeneration;` y en `retry()` devolver `$q.reject(rejection)` si `sentGeneration !== session().generation()`. |
| N-4 | Baja | Nuevo | `specs/migracion-api-v1/f2-maestros/ACC-006-endurecer-sesion.md:84,114-116` | §6:84 aún indica que las peticiones sin Bearer «siguen como hoy», contradiciendo `auth_interceptor.js:52` (D2), y §6 no refleja H-2/H-3; §10:114-116 citan `:74,:86,:100` en vez de `:77,:89,:178`. Propuesta: actualizar §6 y §10 antes de cerrar. |
| N-5 | Baja | Nuevo | `tests/unit/auth-session/auth_session.spec.js:103-176,598-665` | Sobreviven `47/47`: `MD2-6` (`auth_session.js:306`, sin test para `H-3`), `M16b` (`auth_interceptor.js:52`, sin test con `authGeneration === currentGen` sin `Authorization`), `MD2-7` (`QuotaExceededError` en `store()` durante `login()`) y `MD2-8` (`login1` fallando con `403` mientras `login2` sigue pendiente). Propuesta: añadir al menos el test de `restore()` rechazando `STALE_SESSION` (`MD2-6`). |