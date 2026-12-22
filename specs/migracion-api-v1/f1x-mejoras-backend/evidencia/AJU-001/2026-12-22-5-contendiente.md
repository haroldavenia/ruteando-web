# Informe contendiente (2.ª verificación focalizada) — AJU-001 — 2026-12-22

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `c448186d` + cambios sin commitear del árbol de trabajo (D2 v2)
- Rama / worktree: `feat/138-login-canal-web`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

*(D2 v2 corrige **H-1** en ambos órdenes de respuesta y elimina por completo las regresiones **N-1…N-5** introducidas por `pendingLogin`; además **H-2 (M6)** queda cubierto por `auth_session.spec.js:105` y ningún refresh antiguo que falle con `401`/`500` expira la sesión nueva ni pisa las alertas del login. El veredicto es `PASS WITH GAPS` por dos hallazgos **Media** preexistentes en ACC-001 —fuera del diff de AJU-001— reproducidos en el foco de peticiones concurrentes (`N-8` en `auth_interceptor.js` y `N-9` ante rotación de otra pestaña durante `login()`) y cuatro observaciones **Baja** (`N-7`, `N-10`, `N-11` y `H-2 M6b/M13`).)*

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/auth_session.js:91-101` abandona la sesión local previa al iniciar el login y envía `X-Client-Channel: web` solo en `POST /auth/login`. En `auth_session.spec.js:54-113`, las mutaciones `M1`–`M3`, `M5`, `M6`, `M-D2-login-no-resetToken`, `M-D2-login-no-epoch` y `M-D2-no-revoke-stale-refresh` mueren. Ver H-2 (`M6b`/`M13`) sobre brechas menores. |
| CA-2 | Cumple | `master/js/custom/access/login_controller.js:57-60,90`. Reproducciones `1-*-loginFail-403`, `5a-places-401-during-login-inflight`, `5a-places-401-after-login-403`, `5a-retried-401-after-login-403` y sección 3 (`12/12`): aviso `warning access.session.DRIVER_APP`, sin tokens en memoria ni `localStorage`, sin `/auth/logout` por el 403, `returnTo` preservado, y sin interferencia de un refresh viejo `401`/`500` ni de un `401` concurrente. Mutaciones `M10` y `M-CAL003-save-403-tokens` muertas. |
| CA-3 | Cumple | `role_guard.js:132-136` y `auth_session.js:204-211` sin cambios; `login_controller.js:93` conserva el corte por `$scope.$$destroyed` (`M-H5-no-destroyed-guard`: `6/7`). E2E no repetido en este sandbox (sin navegador/puertos; citado en `2026-12-22-2-contendiente.md`). |

## Estado por hallazgo
| ID | Estado | Severidad | Archivo:línea | Verificación / descripción |
| --- | --- | --- | --- | --- |
| H-1 | Corregido | Media | `master/js/modules/services/auth_session.js:91-101,122-132` | Se descartó `pendingLogin`; `login()` sube `epoch`, anula `inflight` y limpia `tokenStorage`/`user`/`activeInTab`. En `refFirst` y `logFirst`, con `refresh()`, `restore()` o `authInterceptor 401`, y ante `login()` `403`/`401`/`0`/`200`: nunca queda `R0` muerto en `localStorage` y `R1` rotado fuera de generación se revoca con `POST /auth/logout { refreshToken: 'R1' }` sin `X-Client-Channel`. Sesión previa **en reposo** (sin `refresh` en vuelo): `R0` se borra localmente y **no** se llama a `/auth/logout` (riesgo residual explícito en §9 línea 106 de la spec). |
| N-1 | Corregido | Media | `master/js/modules/services/auth_session.js:91-98,124-126` | Verificado para `logout`, `driverBlocked`, `expire`, `adopt`, `storageClear`, `storageNullKey` y `passwordChanged` en ambos órdenes (`refBeforeInterrupt` y `refAfterLogin403`): los 14/14 casos revocan `R1` sin `X-Client-Channel` y no resucitan la sesión (con `adopt` conservan `AA`/`RA`). |
| N-2 | Corregido | Media | `master/js/modules/services/auth_session.js:91-98,124-126` | Con dos `login()` y `refresh()` respondiendo entre ambos o tras ambos fallos `403`: `a: null`, `ls: null`, `R1` revocado una vez sin `X-Client-Channel`. |
| N-3 | Corregido | Media | `master/js/modules/services/auth_session.js:92,96,166` | Con `refresh1` en vuelo (`R0`) y `login()` iniciado, `GET /api/v1/places` (`ensureFresh()`) ve `getRefreshToken() === null` y no reenvía `R0` (`refCount: 1`, `refBodies: ['R0']`, `pAuth: null`, `pStatus: 401`, `R1` revocado). *(Excepción si **otra pestaña** escribe `R9` durante el login: ver `N-9`.)* |
| N-4 | Corregido | Baja | `master/js/modules/services/auth_session.js:96,124-126` | Si otra pestaña escribe `R9` tras iniciar `login()`, el fallo `403` no sobrescribe `R9` con `R1` (`ls: 'R9'`, `R1` revocado). |
| N-5 | Corregido | Baja | `master/js/modules/services/auth_session.js:96,124-126` | Con `localStorage.setItem` lanzando `QuotaExceededError`, `login()` mantiene el rechazo `403 ROLE_NOT_ALLOWED_ON_CLIENT` (`rev: ['R1']`, `ls: null`) al no existir restauración de sesión aparcada. |
| N-6 | Aceptado | Baja | `master/js/custom/access/login_controller.js:93` | Reproducido (`2-N6`): si `$scope.$$destroyed` ocurre antes de un `200` de `driver`, no navega (`go: []`) y la sesión `AD`/`RD` (`role: 'driver'`) queda guardada hasta entrar a un estado `app.*` donde actúa `RoleGuard`. Documentado en §9 línea 105. |
| H-2 (M1–M3, M10) | Corregido | Baja | `tests/unit/auth-session/auth_session.spec.js:89-101`; `login_controller.spec.js:216-218,259-274` | Mutaciones `M1`, `M2`, `M3` (`5/7`), `M5` (`6/7`) y `M10` (`6/7`) muertas. |
| H-2 (M6) | Corregido | Baja | `tests/unit/auth-session/auth_session.spec.js:103-107` | La nueva aserción sobre `GET /api/v1/places` con `authInterceptor` mata `M6-leak-interceptor-auth-req` (`6/7`). |
| H-2 (M11) | Aceptado | Baja | `master/js/custom/access/login_controller.js:57` | `M11-require-status-403` sobrevive `7/7`; aceptado en §9 línea 104 (se evalúa solo `error.code`). |
| H-2 (M6b, M13) | No corregido | Baja | `tests/unit/auth-session/auth_session.spec.js:103-107`; `login_controller.spec.js:190-192` | `M6b-leak-interceptor-retry` (añadir `X-Client-Channel` solo en `auth_interceptor.js:47-48`) y `M13-leak-register` (en `auth_account.js:52`) sobreviven `7/7`. `login_controller.spec.js` sigue sin registrar `authInterceptor`. |
| H-3 | Corregido | Baja | `tests/e2e/rbac-nav.e2e.mjs:118,126` | Inspección estática: mantiene `AuthSession.hasSession() === false` vía `.injector()` y `expect(logoutCalls).toBe(0)` tras el segundo login (`#/app/home`). Sin cambios desde la revisión anterior. |
| H-4 | Aceptado | Baja | `master/js/custom/access/login_controller.js:102-117` | Preexistente; aceptado en §9 línea 101. |
| H-5 (`EXPIRED` concurrente) | Aceptado | Baja | `master/js/custom/access/login_controller.js:89-97` | Aceptado en §9 línea 102. Con D2 v2, `AuthSession.expire('expired')` durante `login()` encuentra `hasSession() === false`, por lo que no emite `session:ended` ni pisa `DRIVER_APP` (`2-H5`: `alert = DRIVER_APP`, `ev = []`), aunque borra un `notice` previo (`N-10`). |
| H-5 (`$destroy` en `200`) | Corregido | Baja | `master/js/custom/access/login_controller.js:93` | `M-H5-no-destroyed-guard` muerta (`6/7`). |
| N-7 | Nuevo | Baja | `master/js/modules/services/auth_session.js:285-288` | Preexistente de ACC-001 (disparado por `STALE_SESSION` de D2): con `restore()` en vuelo iniciado desde `access.login`, `login()` sube `epoch` y `restore()` rechaza con `{ status: 0, code: 'STALE_SESSION', stale: true }`. La línea 285 solo ignora `error.status === 401`, no `error.stale`, por lo que llama a `AuthSession.setNotice('unavailable')` y `$state.go('access.login')`. Observado (`5d`, `5h`): tras `403`, se ve `DRIVER_APP` pero `pendingNotice` queda en `'access.session.UNAVAILABLE'` y aparece en la siguiente carga de `LoginController`. Esperado: ignorar `error.stale` en línea 285. *(Si `login()` respondió `200` antes y navegó a `app.home`, `stillHere()` evita el aviso.)* |
| N-8 | Nuevo | Media | `master/js/modules/services/auth_interceptor.js:41-44,51-52` | Preexistente de ACC-001 (no modificado por AJU-001; fuera de sus archivos autorizados). Una petición autenticada de la sesión A lanzada **antes** de `login()` que recibe `401` justo **después** de un `login() 200 {A9, R9}` de la sesión B: **(a)** sin `authRetried` (`5a-places`, `5a-authMe`), la línea 52 ve `Authorization !== 'Bearer A9'` y **reintenta la petición de A con el token de B** (devolviendo `[{ id: 'secret-t2-place' }]` al llamador de A; `CurrentUser.fetch` rechaza `STALE_SESSION` al recibir la respuesta, pero el segundo `GET /auth/me` igualmente salió con `Bearer A9`); **(b)** con `authRetried === true` (`5a-retried-401-after-login-200-kills-new-session`), la línea 42 llama a `session().expire('expired')` sin comprobar generación y **cierra la sesión nueva B** (`a: null, r: null, notice: 'access.session.EXPIRED', go: ['access.login']`). Esperado: `authInterceptor` debe guardar `generation` al emitir la petición y no reintentar ni expirar ante un `401` de otra generación. *(Durante `login()` o tras `login() 403` no hay fallo: `hasSession()` es `false`.)* |
| N-9 | Nuevo | Media | `master/js/modules/services/auth_session.js:91,100-102,147` | Preexistente de ACC-001 (presente también en `main`, que solo sube `epoch` al iniciar `login()`): si **otra pestaña** escribe `R9` en `localStorage` mientras `login()` está en vuelo y una petición ejecuta `ensureFresh()`, `refresh('R9')` corre en el **mismo `epoch` (`1`)** que `login()`. Si `login()` responde `200 {A2, R2, bob@t2}` antes: **(a)** si `refresh('R9')` responde `200 {A10, R10, ana@t1}`, sobrescribe la sesión de Bob por la de Ana sin `tenant:changed` (`5e`); **(b)** si `refresh('R9')` responde `401 INVALID_TOKEN`, la línea 147 reintenta `/auth/refresh` con el `R2` recién emitido de Bob, y si ese segundo refresh falla `401`, expira la sesión de Bob (`5e-detail`: `notice: 'access.session.EXPIRED'`, `a: null, r: null`). Esperado: subir `epoch` también al confirmar `store(response, true)` o descartar cualquier `refresh` iniciado antes de ese `login()`. |
| N-10 | Nuevo | Baja | `master/js/modules/services/auth_session.js:80-81` | Efecto menor de abandonar la sesión local en `login()`: si durante `login()` (con `hasSession() === false`) se ejecuta `expire('expired')` (desde un `401` con `authRetried: true` o una llamada directa a `AuthSession.refresh()`), la línea 80 fija `notice = 'access.session.EXPIRED'` y la línea 81, al recibir `!end(...)`, borra `notice = null`, limpiando cualquier aviso previo pendiente (`driverApp`). Reproducido en `5a-retried-401-during-login-wipes-notice` y `5f-direct-refresh-during-login-wipes-notice`. |
| N-11 | Nuevo | Baja | `master/js/modules/services/auth_session.js:93-98`; `master_domains.js:133`; `units.js:169`; `home_controller.js:20`; `top_navbar_controller.js:21` | `login()` abandona la sesión local sin emitir `session:ended`. Reproducido (`5c-caches`): tras `login() 403`, `CurrentUser.fetch()` en vuelo sí se descarta (`STALE_SESSION`), pero `MasterDomains` conserva `'Depósito T1'`, `Units` conserva su caché (unidades fijas de plataforma) y `HomeController`/`TopNavbarController` conservan `'Ana Ruiz'` / `'ana@hanoit.test'` si siguieran montados. Con un `login() 200` posterior del mismo tenant `t1`, `HomeController` y `TopNavbarController` se actualizan vía `session:user`; con un tenant distinto `t2`, `lastTenantId` sigue valiendo `'t1'`, por lo que `tenant:changed` **sí** se emite e invalida `MasterDomains` (`domCallsAfterT2: 2`). |

*(Nota sobre `M-D2-login-no-resetToken` y compañeros: las tres líneas 96–98 de `auth_session.js` fueron verificadas por mutación dirigida en `mut2.mjs` con aserto de reemplazo único. `M-D2-login-no-inflight-null`, `M-D2-login-no-user-null`, `M-D2-login-no-active-false` y `M-D2-post-no-stale-on-err` sobreviven a los 7 specs `[AJU-001]` porque esas líneas no se ejercitan aisladamente en esa sub-suite; `[ACC-001 CA-3]` en `auth_session.spec.js:357` sí cubre `401` tras `login 200`.)*

## Hallazgos
Ver tabla consolidada en `## Estado por hallazgo` (`H-1` y `N-1…N-5` corregidos; `N-8` y `N-9` Media preexistentes de ACC-001; `N-7`, `N-10`, `N-11` y `H-2 M6b/M13` Baja).

## Matriz de reproducciones (Node `vm`)
| Caso | Escenario | Observado | Esperado | Resultado |
| --- | --- | --- | --- | --- |
| `1-refFirst-loginFail-403/401/net0` | `refresh()` `200 {A1, R1}` antes de `login()` `403`/`401`/`0` | `midA/midLs: null`, `R1` revocado sin `X-Client-Channel`, `refErr: STALE_SESSION`, `logCode: ROLE_NOT_ALLOWED_ON_CLIENT`/`INVALID_CREDENTIALS`/`NETWORK_ERROR`, `ev: []` | Sin `R0` muerto, `R1` revocado sin canal | OK |
| `1-logFirst-loginFail-403/401/net0` | `login()` `403`/`401`/`0` antes de `refresh()` `200 {A1, R1}` | `midA/midLs: null`, `finA/finLs: null`, `R1` revocado sin `X-Client-Channel`, `refErr: STALE_SESSION`, `ev: []` | Sin `R0` muerto, `R1` revocado sin canal | OK |
| `1-restore-refFirst/logFirst-login403` | `restore()` (solo `R0`) + `login() 403` (ambos órdenes) | `finA/finLs: null`, `R1` revocado sin canal, `refErr: STALE_SESSION`, `ev: []` | Igual | OK |
| `1-refFirst/logFirst-login200` | `refresh()` `200 {A1, R1}` + `login()` `200 {A9, R9}` (ambos órdenes) | `A9`/`R9` conservados, `R1` revocado sin canal | Sesión nueva intacta, `R1` revocado | OK |
| `1-P18-interceptor401-refresh-login403` | `401` en `GET /places` dispara `refresh()` + `login() 403` (ambos órdenes) | `pStatus: 401`, `placesCalls: 1`, `finA/finLs: null`, `R1` revocado sin canal, `ev: []` | Sin `R0` muerto ni reintento | OK |
| `1-at-rest-R0-no-refresh` | Sesión previa en reposo (`A0`/`R0`, sin refresh) + `login()` `403`/`200` | `midA/midLs: null`, `midRev: 0`; `403` → `null`, `200` → `A9`/`R9`, `finRev: []` | Documentado en §9 línea 106 (riesgo residual) | OK (riesgo residual §9) |
| `2-N1-interruptions` | 7 interrupciones × 2 órdenes (`refBeforeInterrupt` / `refAfterLogin403`) | 14/14: `R1` revocado sin canal; `adopt` mantiene `AA`/`RA`, resto `null` | Sin fuga ni resurrección | OK |
| `2-N2-two-logins` | Dos `login()` `403` + `refresh()` entre ambos o tras ambos | `a: null`, `ls: null`, `R1` revocado sin canal | Sin fuga ni `R0` muerto | OK |
| `2-N3-ensureFresh-during-login` | `refresh1(R0)` en vuelo + `login()` + `GET /places` (`expiresIn: 0`) | `refCount: 1`, `refBodies: ['R0']`, `pAuth: null`, `pStatus: 401`, `R1` revocado | Sin doble envío de `R0` | OK |
| `2-N4-other-tab-writes-R9` | Otra pestaña escribe `R9` durante `login()` `403` | `a: null`, `ls: 'R9'`, `R1` revocado | No pisar `R9` | OK |
| `2-N5-QuotaExceededError` | `setItem` lanza `QuotaExceededError` + `login()` `403` | Rechaza `403 ROLE_NOT_ALLOWED_ON_CLIENT`, `ls: null`, `R1` revocado | Mantener `403` | OK |
| `3-oldRef-401/500-login-200/403/401` (12 casos) | Refresh viejo falla (`401 INVALID_TOKEN` o `500`) antes/después de `login()` `200`/`403`/`401` (con `activeInTab = true`) | 12/12: `rErr: STALE_SESSION`, `ended: 0`, `notice: null`; `200` conserva `A9`/`R9` (`alert: null`); `403` muestra `DRIVER_APP`; `401` muestra `INVALID_CREDENTIALS` | No expirar sesión nueva ni pisar alerta | OK |
| `5a-places-401-during-login-inflight` | `GET /places` previo recibe `401` durante `login()` → luego `403` | `placesErrStatus: 401`, `refCount: 0`, `alert: DRIVER_APP`, `returnTo` intacto, `ev: []`, `notice: null` | No refrescar, no pisar alerta ni `returnTo` | OK |
| `5a-places-401-after-login-403` | `GET /places` previo recibe `401` tras `login() 403` | `placesErrStatus: 401`, `refCount: 0`, `alert: DRIVER_APP`, `returnTo` intacto, `ev: []`, `notice: null` | Igual | OK |
| `5a-places/authMe-401-after-login-200` | Petición previa de A recibe `401` tras `login() 200` de B (`A9`/`R9`) | `placesCount: 2`, `retryAuth: 'Bearer A9'`, `placesRes: [{ id: 'secret-t2-place' }]`; `meCount: 2`, `retryAuth: 'Bearer A9'`, `meErr: 'STALE_SESSION'` | No reintentar petición de A con token de B | **FALLO (N-8a, previo ACC-001)** |
| `5a-retried-401-after-login-200` | Petición previa de A (`authRetried: true`) recibe `401` tras `login() 200` de B | `a: null`, `r: null`, `notice: 'access.session.EXPIRED'`, `session:ended { reason: 'expired' }`, `go: ['access.login']` | No expirar sesión nueva B | **FALLO (N-8b, previo ACC-001)** |
| `5a-retried-401-after-login-403` | Petición previa (`authRetried: true`) recibe `401` tras `login() 403` | `alert: DRIVER_APP`, `notice: null`, sin `session:ended` | No pisar `DRIVER_APP` | OK |
| `5b-places-launched-during-login-inflight` | `GET /places` lanzado durante `login()` (`before401` y `after401`) | `p1Auth: null`; `after401`: `placesCount: 1`, `placesErr: 401`, `finalA: 'A9'`; `before401`: `placesCount: 2`, `p2Auth: 'Bearer A9'` (mismo origen que `N-8a`) | Sin `Authorization` ni refresh en vuelo | OK (`after401`) / **gap `N-8a`** (`before401`) |
| `5c-returnTo-and-LoginController` | `returnTo` guardado → `login() 403` → `login() 200` | `endedCount: 0`, `alert: DRIVER_APP`, y tras `200`: `go: [{ name: 'app.vehicles.list', params: { page: '2' } }]` | Preservar `returnTo`, sin `session:ended` | OK |
| `5c-caches` | `MasterDomains`, `Units`, `CurrentUser.fetch()`, `HomeController`, `TopNavbarController` | `curInflightErr: STALE_SESSION`; tras `403`, cachés/scopes previos siguen poblados; tras `200` `t1`, scopes actualizan por `session:user`; tras `200` `t2`, `tenant:changed` invalida `MasterDomains` (`domCallsAfterT2: 2`) | Documentar efecto de omitir `session:ended` | Obs. **N-11** |
| `5d` / `5h` | Guarda `restore()` desde `access.login` + `login() 403` | `alert: DRIVER_APP`, `pendingNotice: 'access.session.UNAVAILABLE'`; siguiente `LoginController` muestra `UNAVAILABLE` | Ignorar `error.stale` en `auth_session.js:285` | Obs. **N-7** (previo ACC-001) |
| `5e` / `5e-detail` | Otra pestaña escribe `R9` durante `login()` → `ensureFresh()` envía `refresh(R9)` → `login() 200 {A2, R2}` → `refresh(R9)` `200`/`401` | `200`: sobrescribe Bob (`A2`/`R2`) con Ana (`A10`/`R10`) sin `tenant:changed`; `401`: reintenta `refresh(R2)` y si falla `401` expira Bob (`EXPIRED`) | No pisar ni re-rotar sesión de `login() 200` | **FALLO (N-9, previo ACC-001)** |
| `5a-retried-during-login` / `5f` | `expire('expired')` durante `login()` con `notice = 'driverApp'` | `noticeBefore: 'access.session.DRIVER_APP'`, `noticeAfter: null` (`ev: []`) | No borrar `notice` previo cuando `!had` | Obs. **N-10** |
| `5g` | `LoginController` abre con `EXPIRED`, luego `login() 403` | `initAlert: EXPIRED`, `finalAlert: DRIVER_APP`, `notice: null` | Sustituir alerta al reintentar login | OK |

## Resultado de mutaciones sobre `[AJU-001]` (7 specs unitarios, Node `vm`)
- `BASELINE`: `7/7`
- `M1-drop-headers-login`: `5/7` (matado)
- `M2-channel-mobile`: `5/7` (matado)
- `M3-header-lowercase`: `5/7` (matado)
- `M5-revoke-adds-channel`: `6/7` (matado)
- `M6-leak-interceptor-auth-req`: `6/7` (matado en `auth_session.spec.js:105` — **H-2 corregido**)
- `M6b-leak-interceptor-retry`: **`7/7` sobrevive** (H-2 residual, Baja)
- `M10-keep-canResend-login`: `6/7` (matado)
- `M11-require-status-403`: **`7/7` sobrevive** (aceptado en §9)
- `M13-leak-register`: **`7/7` sobrevive** (H-2 residual, Baja)
- `M-D2-login-no-resetToken`: `6/7` (matado en `auth_session.spec.js:67`: `expected "R0" toBeNull`)
- `M-D2-login-no-epoch`: `5/7` (matado en `auth_session.spec.js:64,79`)
- `M-D2-no-revoke-stale-refresh`: `5/7` (matado en `auth_session.spec.js:64,79`)
- `M-D2-login-no-inflight-null`: `7/7` sobrevive (reemplazo único en `login()`)
- `M-D2-login-no-user-null`: `7/7` sobrevive (reemplazo único en `login()`)
- `M-D2-login-no-active-false`: `7/7` sobrevive (reemplazo único en `login()`)
- `M-D2-post-no-stale-on-err`: `7/7` sobrevive en `[AJU-001]` (cubierto fuera de AJU-001 por `[ACC-001 CA-3]` en `auth_session.spec.js:357`)
- `M-H5-no-destroyed-guard`: `6/7` (matado)
- `M-CAL003-save-403-tokens`: `5/7` (matado)

*(Exactitud: en la primera corrida `mut.mjs`, `M-D2-no-resetToken`, `M-D2-no-inflight-null` y `M-D2-no-user-null` coincidieron en `end()` líneas 62–64 en lugar de `login()`; se reejecutaron acotados a `function login(...)` con `assert.ok(tracker.changed === 1)` en `mut2.mjs`, confirmando que `M-D2-login-no-resetToken` sí muere `6/7`.)*

## Oportunidades de backend
Ninguna.

Todos los hallazgos (`N-7`–`N-11` y `H-2 M6b/M13`) residen exclusivamente en el frontend (`auth_session.js`, `auth_interceptor.js`, `tests/unit/auth-session/`). La sección 12 de `specs/migracion-api-v1/f1x-mejoras-backend/AJU-001-login-canal-web.md` (`Ninguna.`) es **fiel**.

## Comandos ejecutados (literal)
```
git status --short; echo "=== DIFF MAIN ==="; git diff main -> exit 0 (HEAD c448186d + 6 archivos modificados y evidencia/AJU-001/ sin seguimiento)
Select-String -Path master/js/**/*.js,master/js/modules/services/*.js,master/js/custom/**/*.js -Pattern "session:ended|X-Client-Channel|pendingLogin|ROLE_NOT_ALLOWED" -ErrorAction SilentlyContinue -> exit 0
git log -n 5 --oneline; Get-ChildItem tests/unit/auth-session/ | Select-Object Name, Length; ... -> exit 0 (HEAD c448186d; auth_session.spec.js, login_controller.spec.js)
Test-Path node_modules/angular/angular.js; Test-Path node_modules/angular-mocks/angular-mocks.js; node -v; echo $env:TEMP -> exit 0 (True, True, v24.24.0, C:\Users\harol\AppData\Local\Temp)
Get-ChildItem -Path master/js -Recurse -File | Select-String -Pattern "tenant:changed|session:user|session:notice|session:ended" ... -> exit 0
node "$env:TEMP\aju001-foco2\probes1.mjs" (tras ajustar shim URL/DocumentFragment/DI) -> exit 0 (secciones 1 y 2: 20/20 OK; sección 3: 12 errores solo por aserto ev.length===0 que incluía session:user)
node "$env:TEMP\aju001-foco2\probes2.mjs" -> exit 0 (sección 3: 12/12 OK comprobando session:ended; sección 5: 14/15 OK, 5c-caches falló por $state.get ausente en shim)
node "$env:TEMP\aju001-foco2\probes3.mjs" (con $state.get en shim) -> exit 0 (4/4 OK: 5c-caches, 5e-detail, 5h, 5i)
node "$env:TEMP\aju001-foco2\mut.mjs" + Remove-Item -Recurse -Force "$env:TEMP\aju001-foco2" -> exit 0 (BASELINE 7/7 + 18 mutaciones; TEMP CLEANED: True)
node "$env:TEMP\aju001-foco2-mutchk\chk.mjs" + Remove-Item -Recurse -Force -> exit 0 (verificado CRLF y coincidencias en lines 89-103; TEMP CLEANED: True)
node "$env:TEMP\aju001-foco2-mut2\mut2.mjs" + Remove-Item -Recurse -Force -> exit 0 (6 mutaciones acotadas a login()/post() con assert tracker.changed===1; TEMP CLEANED: True)
git status --short; Test-Path (Join-Path $env:TEMP 'aju001-foco2') -> exit 0 (árbol sin cambios; False)
```

## Limitaciones y no verificado
- **Independencia de modelo**: contendiente usa Gemini Pro (tier pro) y la sesión principal Gemini 4 Carbon — **Limitación aceptada: misma familia Gemini por costo (D7)**.
- No se ejecutaron Karma (Chrome), `tests/integration`, Playwright E2E ni `npm run test:api`; no se leyó `.env`.
- Todas las reproducciones y mutaciones se ejecutaron en proceso en Node `vm` sobre `angular@1.3.15`, `angular-mocks@1.3.15`, `tests/helpers/app-shim.js` y los 36 archivos de `tests/helpers/sources.json`, con shims mínimos de DOM/`localStorage`/`StorageEvent`; todos los directorios temporales (`aju001-foco2`, `aju001-foco2-mutchk`, `aju001-foco2-mut2`) se eliminaron en `finally`.
- No se modificó ningún archivo del repositorio ni se ejecutaron comandos de escritura en git.
- Los hallazgos **Media** `N-8` (`auth_interceptor.js`) y `N-9` (`auth_session.js` ante escritura externa `R9` durante `login()`) son **preexistentes de ACC-001** (no regresiones de D2 v2) y no bloquean CA-1…CA-3 de AJU-001; se recomienda abrir seguimiento en la deuda técnica de ACC-001 (guardar `generation` en `authInterceptor`, ignorar `error.stale` en `auth_session.js:285`, incrementar `epoch` también en `store(response, true)` y comprobar `!notice` o solo limpiar `notice` si fue fijado en la misma llamada en `expire()`).
