# Informe contendiente (verificación focalizada) — AJU-001 — 2026-12-22

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `c448186d` + cambios sin commitear del árbol de trabajo (D2)
- Rama / worktree: `feat/138-login-canal-web`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
FAIL

Veredicto focalizado: FAIL

*(La corrección D2 para **H-1** solo funciona si `POST /auth/refresh` responde `200` **antes** de que falle `POST /auth/login`; en el orden inverso —frecuente ante un `403` rápido— se reproduce H-1 íntegro (`P2`/`P18`). Además, `pendingLogin` introduce tres regresiones nuevas de severidad **Media**: fuga sin revocar del refresh rotado aparcado `R1` ante `logout()`/`driverBlocked()`/`expire()`/`adopt()`/`storage` (`N-1`), pérdida sin revocar ni restaurar de `R1` ante un segundo `login()` (`N-2`), y doble envío de `R0` con expiración espuria `replaced` o regresión `R2`→`R1` porque `login()` anula `inflight` (`N-3`).)*

## Estado por hallazgo
| ID | Estado | Severidad | Archivo:línea | Verificación / descripción |
| --- | --- | --- | --- | --- |
| H-1 | No corregido | Media | `master/js/modules/services/auth_session.js:94-108,130-135` | Parcialmente corregido. Si `refresh()` resuelve `200` **antes** de que falle `login()` (`403`/`401`/`status: 0` o vía `restore()`/`authInterceptor`), `A1`/`R1` y `user` se restauran sin `/auth/logout` (`P1a`–`P1d`, `P18 refFirst`, `P1a-ensureFresh`). Si `login()` falla **antes** de que resuelva `refresh()` `200`, `pendingLogin` ya es `null` y `epoch` sigue incrementado: `post()` revoca `R1` válido y deja `A0`/`R0` muerto en `localStorage` (`P2`, `P18 logFirst`). |
| H-2 (M1–M3, M10) | Corregido | Baja | `tests/unit/auth-session/login_controller.spec.js:216-218,259-274` | Mutación en Node `vm` sobre los 7 specs `[AJU-001]`: `M1` (sin headers), `M2` (`'mobile'`), `M3` (minúsculas) matados `5/7` (incluido `login_controller.spec.js:216-218`); `M10` en línea 90 (no resetear `$scope.canResend = false` en `login()`) matado `6/7` por el caso `EMAIL_NOT_VERIFIED` → `403`. |
| H-2 (M11) | Aceptado sin cambio (D2) | Baja | `master/js/custom/access/login_controller.js:57` | Registrado en §9 (`AJU-001-login-canal-web.md:104`): el 403 se reconoce solo por `error.code`, coherente con el contrato; `M11` sigue sobreviviendo `7/7`. |
| H-2 (M6, M13) | No corregido | Baja | `tests/unit/auth-session/login_controller.spec.js:190-192`; `tests/unit/auth-session/auth_session.spec.js:82-104` | `login_controller.spec.js` sigue sin registrar `authInterceptor` y `auth_session.spec.js` no comprueba la ausencia de `X-Client-Channel` en peticiones no públicas ni en `AuthAccount.register`. Mutaciones `M6` (fuga en interceptor) y `M13` (fuga en `register`, línea 52 de `auth_account.js`) sobreviven `7/7`. |
| H-3 | Corregido | Baja | `tests/e2e/rbac-nav.e2e.mjs:118,126` | Línea 118 verifica `AuthSession.hasSession() === false` vía `.injector()` (cubre access token en memoria y refresh en `localStorage`); línea 126 mueve `expect(logoutCalls).toBe(0)` al final tras completarse el segundo login (`#/app/home`), dejando margen a llamadas diferidas. *(Observación menor no bloqueante: no se afirma `Object.keys(req.postDataJSON())` en E2E; sí cubierto en `auth_session.spec.js:86`.)* |
| H-4 | Aceptado sin cambio (D2) | Baja | `master/js/custom/access/login_controller.js:86-97,100-115` | Registrado en §9 (`AJU-001-login-canal-web.md:101`): carrera de respuesta tardía de `resendVerification()` fuera de AJU-001. |
| H-5 (EXPIRED concurrente) | Aceptado sin cambio (D2) | Baja | `master/js/custom/access/login_controller.js:89-96` | Registrado en §9 (`AJU-001-login-canal-web.md:102`): un 403 concurrente puede pisar un aviso `EXPIRED` recién emitido; sin cambio. |
| H-5 (navegación tras `$destroy`) | Corregido | Baja | `master/js/custom/access/login_controller.js:93`; `tests/unit/auth-session/login_controller.spec.js:276-289` | Reproducción `H5-destroyed-200` y mutación `M-H5-no-destroyed` (`6/7`): con `$scope.$$destroyed === true`, un `200` (tanto `tenant_admin` como `driver`) no llama a `$state.go`, ni consume `returnTo`/`notice`. Ver observación `N-6` sobre el estado de sesión en `driver`. |
| N-1 | Nuevo | Media | `master/js/modules/services/auth_session.js:62-71,106,112-119,185-194,212-219` | Con `R1` ya aparcado en `pendingLogin.parked`, si ocurre `logout()`, `driverBlocked()`, `expire()`, `adopt()` o un evento `storage` de cierre/limpieza antes de que `login()` falle con `403`: la sesión **no** resucita (correcto), **pero `R1` nunca se revoca** (`logout()` y `driverBlocked()` revocan `R0`, ya rotado/muerto en backend; `expire()`, `adopt()` y `storage` no envían ningún `/auth/logout`). Causa: `end()`/`adopt()` no revocan ni limpian `pendingLogin.parked`, y la línea 106 carece de `else { revoke(attempt.parked.refreshToken); }`. |
| N-2 | Nuevo | Media | `master/js/modules/services/auth_session.js:94-108,132` | Un segundo `login()` en medio con `R1` ya aparcado en `attempt1`: si ambos fallan con `403` (`P13a`), `attempt1.epoch !== epoch`, por lo que `R1` no se restaura **ni se revoca** (`rev: []`) y `R0` muerto queda en `localStorage`. Si `refresh()` resuelve `200` después del segundo `login()` y ambos fallan (`P13b`), `generation === epoch - 1` es falso (`0 !== 1`), revoca `R1` y deja `R0` muerto. |
| N-3 | Nuevo | Media | `master/js/modules/services/auth_session.js:95,106,144,158` | `login()` pone `inflight = null` (línea 95) mientras `refresh1()` sigue en vuelo con `R0`. Una petición posterior con token próximo a caducar (`GET /api/v1/places` vía `ensureFresh()`) lanza `refresh2()` reenviando **`R0` una segunda vez** en el nuevo `epoch`. (`P14a`) Si `refresh1()` aparca `R1` y `refresh2()` recibe `401 INVALID_TOKEN`, `generation === epoch` dispara `expire('replaced')`, cierra la sesión y deja `R1` sin revocar. (`P14b`) Si `refresh2()` devuelve `200 {A2, R2}` y luego `login()` falla `403`, `store(attempt.parked, false)` sobrescribe `A2`/`R2` con `A1`/`R1` más antiguo (`rev: []`). |
| N-4 | Nuevo | Baja | `master/js/modules/services/auth_session.js:106` | Si otra pestaña rota `localStorage` de `R0` a `R9` (sin evento de cierre) mientras `R1` está aparcado y `login()` falla `403`, `store(attempt.parked, false)` sobrescribe `R9` con `R1` (`P15`). |
| N-5 | Nuevo | Baja | `master/js/modules/services/auth_session.js:106`; `tokenStorage.js:30` | Si `localStorage.setItem` lanza `QuotaExceededError` al restaurar `attempt.parked` en el manejador de error de `login()`, la excepción reemplaza el rechazo `403 ROLE_NOT_ALLOWED_ON_CLIENT` por `QuotaExceededError` (`P16`). |
| N-6 | Nuevo | Baja | `master/js/custom/access/login_controller.js:93` | Observación (no bloquea): si el usuario sale de `#/access/login` (`$scope.$$destroyed`) antes de un `200` con `user.role = 'driver'`, no se navega (H-5 cerrado), pero la sesión `driver` queda guardada en memoria y `localStorage` hasta que el usuario entre a un estado `app.*` donde actúa `RoleGuard` (`H5-destroyed-200`). |

*(Nota sobre **CAL-003**: `tests/unit/auth-session/login_controller.spec.js:215-240` incluye `accessToken: 'A-FICTICIO'` y `refreshToken: 'R-FICTICIO'` en el cuerpo 403 y comprueba que no se guardan; verificado en revisión y en mutación `M-CAL003-save-403-tokens`: `4/7`.)*

## Verificación específica de `pendingLogin` y matriz de reproducciones (Node `vm`)
Nota previa: se confirmó por búsqueda estática que `AuthSession` **no usa temporizador de renovación** (`setTimeout`/`setInterval`/`$timeout`/`$interval`); la renovación es bajo demanda en `ensureFresh()` (`EARLY_REFRESH_MS = 60000`, `auth_session.js:14,170-176`) y ante `401` en `auth_interceptor.js:53`. Por ello se verificó `expiresAt` (`tokenStorage.getExpiresAt() !== null`) y una llamada posterior a `ensureFresh()`.

| Caso | Escenario | Observado | Esperado | Resultado |
| --- | --- | --- | --- | --- |
| `P1a` | `refresh()` `200 {A1, R1, user}` **antes** de `login()` `403` (con tokens falsos `AF`/`RF`) | `mid`: `A0`/`R0`, `refErr: STALE_SESSION`. Final: `A1`/`R1`, `expiresAtSet: true`, `role: tenant_admin`, `session:user` emitido, `logouts: 0`, `le: ROLE_NOT_ALLOWED_ON_CLIENT`, `X-Client-Channel: web` | Recuperar `A1`/`R1` sin revocar ni aceptar tokens del `403` | OK |
| `P1a-ensureFresh` | `ensureFresh()` tras `P1a` | Devuelve `A1` sin un nuevo `POST /auth/refresh` (`refCount: 1`) | Reutilizar `A1` | OK |
| `P1b` | `refresh()` `200 {A1, R1}` sin `user` antes de `login()` `403` | Conserva `user: ana@hanoit.test`, `ev: []`, `A1`/`R1` | Conservar `user` previo | OK |
| `P1c` | `refresh()` `200 {A1, R1}` antes de `login()` `401` y error de red (`0`) | Ambos recuperan `A1`/`R1`, `logouts: 0` | Recuperar sesión previa | OK |
| `P1d` | `restore()` (solo `R0`, sin access, `user: null`) `200` antes de `login()` `403` | `A1`/`R1`, `u: ana@hanoit.test`, `logouts: 0` | Recuperar sesión restaurada | OK |
| `P2` | `login()` falla (`403`, `401`, red `0`) **antes** de `refresh()` `200 {A1, R1}` | En los tres casos: `a: A0`, `r: R0`, `revoked: ["R1"]`, `re: STALE_SESSION` | Recuperar `A1`/`R1` sin revocar `R1` ni dejar `R0` muerto | **FALLO (H-1)** |
| `P18` | `authInterceptor` `401` dispara `refresh()`, luego `login()` `403` | `refFirst`: `A1`/`R1`, `rev: []`. `logFirst`: `A0`/`R0`, `rev: ["R1"]` (`placesStatus: 401` en ambos) | En ambos órdenes conservar `A1`/`R1` | **FALLO en `logFirst` (H-1)** |
| `P3` / `P4` | `login()` `200 {A9, R9}` con `refresh()` `200 {A1, R1}` antes (`P3`) o después (`P4`) | En ambos: `A9`/`R9`, `POST /auth/logout { refreshToken: "R1" }` con `X-Client-Channel: null` | Revocar `R1` sin `X-Client-Channel` y dejar `A9`/`R9` | OK |
| `P5` | `refresh()` falla (`401 INVALID_TOKEN` antes/después, o `500`) + `login()` `200 {A9, R9}` | En los tres casos: `A9`/`R9`, `re: STALE_SESSION`, sin `session:ended`, `logouts: 0` | No expirar la sesión nueva (`ACC-001 D4`) | OK |
| `P6` | `refresh()` falla `401 INVALID_TOKEN` + `login()` falla `403` (ambos órdenes) | Justo tras fallar: `A0`/`R0`, `ev: []`. En la siguiente petición API (`GET /places` → `401` → `refresh` `401`): `a: null`, `r: null`, `session:ended { reason: "replaced" }`, aviso `access.session.REPLACED` | Sin corrupción de sesión; nota: `A0`/`R0` muerto sobrevive temporalmente hasta la siguiente petición API (no bloquea, pero consume una petición extra) | OK (degradación menor) |
| `P7`–`P12` | `R1` aparcado, luego interrupción, luego `login()` falla `403` | `logout`: `a: null, r: null, rev: ["R0"], R1Revoked: false`. `driverBlocked`: `a: null, r: null, rev: ["R0"], R1Revoked: false`. `expire`: `a: null, r: null, rev: [], R1Revoked: false`. `adopt`: `a: AA, r: RA, rev: [], R1Revoked: false`. `storageClear` / `storageNullKey`: `a: null, r: null, rev: [], R1Revoked: false`. `passwordChanged`: `a: null, r: null, rev: []` (backend ya revoca todos) | No resucitar sesión cerrada y **revocar `R1`** (salvo `passwordChanged`, ya revocado en backend) | **FALLO (N-1)** |
| `logout-then-login200` | `R1` aparcado, luego `logout()`, luego `login()` `200 {A9, R9}` | `a: A9, r: R9, rev: ["R0", "R1"]` | Revocar `R0`/`R1` y abrir `A9`/`R9` | OK |
| `P13a` | `R1` aparcado en `login1`, entra `login2`, ambos fallan `403` | `a: A0, r: R0, rev: []` | Revocar `R1` (o restaurarlo si ambos fallan) y no dejar `R0` muerto | **FALLO (N-2)** |
| `P13b` | `login1`, luego `login2`, luego `refresh()` `200 {A1, R1}`, ambos fallan `403` | `a: A0, r: R0, rev: ["R1"]` | No dejar `R0` muerto tras fallar todos los intentos | **FALLO (N-2)** |
| `P13c` | `R1` aparcado en `login1`, entra `login2`, `login1` `200 {A8, R8}`, `login2` `403` | `a: A8, r: R8, rev: ["R1"]` | `R1` revocado (la carrera `login1` vs `login2` es preexistente) | OK (revoca `R1`) |
| `P14a` | `refresh1` en vuelo con `R0`, `login()` anula `inflight`, `ensureFresh()` lanza `refresh2` con `R0` → `refresh1` `200 {A1, R1}`, `refresh2` `401 INVALID_TOKEN`, `login()` `403` | `rc: 2, rb: ["R0","R0"], a: null, r: null, rev: [], ev: [["session:ended",{"reason":"replaced"}]]` | No enviar `R0` dos veces, no expirar la sesión espuria ni dejar `R1` sin revocar | **FALLO (N-3)** |
| `P14b` | Igual que `P14a`, pero `refresh2` responde `200 {A2, R2}` antes de `login()` `403` | `mid: A2/R2`; tras `403`: `a: A1, r: R1, rev: []` | No sobrescribir `A2`/`R2` con `A1`/`R1` más antiguo | **FALLO (N-3)** |
| `two-refreshes-before-login403` | Dos `refresh()` antes de `login()`, luego `403` | `rc: 1, a: A1, r: R1, rev: 0` | Single-flight correcto antes del `login()` | OK |
| `two-logins-no-refresh` | `login1` + `login2` sin refresh; `login1` falla `403` primero | `a: A0, r: R0, rev: 0` (`pendingLogin` de `login2` no se pisa) | Aislar `pendingLogin` por `attempt` | OK |
| `P15` | Otra pestaña deja `R9` mientras `R1` está aparcado; `login()` `403` | `a: A1, r: R1, logouts: 0` (sobrescribe `R9`) | No pisar `R9` más reciente | **FALLO (N-4)** |
| `P16` | `localStorage.setItem` lanza `QuotaExceededError` al restaurar `R1` tras `403` | Rechaza `login()` con `QuotaExceededError` en lugar de `ROLE_NOT_ALLOWED_ON_CLIENT`; deja `A0`/`R0` | Mantener rechazo `403` | **FALLO (N-5)** |

## Resultado de mutaciones sobre `[AJU-001]` (7 specs unitarios, Node `vm`)
- `BASELINE`: `7/7`
- `M1-drop-headers-login`: `5/7` (matado en `auth_session.spec.js` y `login_controller.spec.js`)
- `M2-channel-mobile`: `5/7` (matado)
- `M3-header-lowercase`: `5/7` (matado)
- `M5-leak-revoke`: `6/7` (matado)
- `M6-leak-interceptor`: **`7/7` SOBREVIVE** (H-2)
- `M10-line90-keep-canResend`: `6/7` (matado por el nuevo spec `EMAIL_NOT_VERIFIED` → `403`)
- `M11-require-status-403`: **`7/7` SOBREVIVE** (aceptado sin cambio en §9)
- `M13-leak-register`: **`7/7` SOBREVIVE** (H-2)
- `M-H1-no-park`: `6/7` (matado)
- `M-H1-no-restore`: `6/7` (matado)
- `M-H1-no-revoke`: `6/7` (matado)
- `M-H5-no-destroyed`: `6/7` (matado)
- `M-CAL003-save-403-tokens`: `4/7` (matado)
- `M-H1-no-epoch-check` (sobre `spec0`): **SOBREVIVE** (ninguna prueba unitaria verifica aún `logout()`/`expire()` con `R1` aparcado)

*(Nota de exactitud: en la primera corrida `M10-keep-canResend` reemplazó la línea 23 por coincidir antes que la línea 90; se reejecutó con regex específica sobre la línea 90 y murió `6/7`. El mensaje `[$rootScope:inprog] $digest already in progress` en `M1`/`M2`/`M3`/`M5`/`M-H1-no-park` proviene del fallo real de `$httpBackend.expectPOST` dentro de `$httpBackend.flush()`.)*

## Oportunidades de backend
Ninguna.

Los hallazgos pendientes (`H-1`/`P2`, `N-1`–`N-6` y `H-2 M6/M13`) son exclusivamente del frontend (`master/js/modules/services/auth_session.js`, `master/js/custom/access/login_controller.js` y `tests/unit/auth-session/`). La sección 12 de `specs/migracion-api-v1/f1x-mejoras-backend/AJU-001-login-canal-web.md` (`Ninguna.`) es **fiel**.

## Comandos ejecutados (literal)
```
git status --short; git diff main -> exit 0 (HEAD c448186d + 6 archivos modificados y evidencia/AJU-001/ sin seguimiento)
git log -n 3 --oneline; Select-String -Path master/js/modules/services/auth_session.js,master/js/modules/services/auth_interceptor.js,master/js/modules/services/tokenStorage.js -Pattern "setTimeout|setInterval|\$timeout|\$interval|pendingLogin|EARLY_REFRESH" -> exit 0 (sin temporizadores; solo EARLY_REFRESH_MS = 60000)
Get-ChildItem tests\helpers\ ... Test-Path node_modules\angular\angular.js ... -> exit 0 (True, True)
node "$env:TEMP\aju001-foco\probes.mjs" (tras añadir querySelector al shim DOM) + Remove-Item -Recurse -Force -> exit 0 (15 grupos ejecutados; TEMP CLEANED: True)
node "$env:TEMP\aju001-mut\mut.mjs" (tras añadir inject/innerHTML al shim) + Remove-Item -Recurse -Force -> exit 0 (BASELINE 7/7 + 13 mutaciones; TEMP CLEANED: True)
node "$env:TEMP\aju001-mut2\mut2.mjs" + Remove-Item -Recurse -Force -> exit 0 (M10 línea 90 matado 6/7, M1 en login_controller matado, M-H1-no-epoch-check sobrevive en spec0; TEMP CLEANED: True)
node "$env:TEMP\aju001-extra\extra.mjs" + Remove-Item -Recurse -Force; git status --short -> exit 0 (logout-then-login200, two-refreshes-before-login403, two-logins-no-refresh, P1a-ensureFresh; TEMP CLEANED: True; árbol sin cambios)
```

## Limitaciones y no verificado
- **Independencia de modelo**: contendiente usa Gemini Pro (tier pro) y la sesión principal Gemini 4 Carbon — **Limitación aceptada: misma familia Gemini por costo (D7)**.
- No se ejecutaron Karma (Chrome), `tests/integration`, Playwright E2E ni `npm run test:api` (fuera de alcance / sin navegador ni puertos en el sandbox); no se leyó `.env`.
- Todas las reproducciones y mutaciones se ejecutaron en proceso con Node `vm` sobre `angular@1.3.15`, `angular-mocks@1.3.15`, `tests/helpers/app-shim.js` y los 36 archivos de `tests/helpers/sources.json`, con shim mínimo de DOM/`localStorage`/`StorageEvent`; todos los directorios temporales en `$env:TEMP` (`aju001-foco`, `aju001-mut`, `aju001-mut2`, `aju001-extra`) se eliminaron en `finally` (`TEMP CLEANED: True`).
- No se modificó ningún archivo del repositorio ni se ejecutaron comandos de escritura en git.
- La comprobación de `H-3` (`document.querySelector('.ng-scope').injector().get('AuthSession').hasSession()`) se verificó por inspección estática (sin Playwright en vivo); en AngularJS 1.3.15 los elementos `.ng-scope` heredan `$injector` vía `inheritedData('$injector')`.

## Propuesta mínima para cerrar H-1 y N-1…N-3
1. En `AuthSession.end()` (y en `adopt()`), si `pendingLogin && pendingLogin.parked`, revocar `pendingLogin.parked.refreshToken` (salvo en `passwordChanged`, o en general pues revocar un token muerto es inocuo) y limpiar `pendingLogin = null`.
2. En el manejador de error de `login()` (`auth_session.js:106`), añadir `else if (attempt.parked) { revoke(attempt.parked.refreshToken); }` para evitar fugas en `N-1` y `N-2`.
3. No anular `inflight` al iniciar `login()` (o impedir un segundo `refresh()` con el mismo `R0` mientras haya un `refresh()` de la sesión anterior en vuelo) para cerrar `N-3`.
4. Para cerrar `P2`/`P18 logFirst` (orden `login` falla **antes** que `refresh 200`): no descartar el `refresh()` de la generación anterior solo porque `login()` ya haya rechazado; alternativamente, incrementar `epoch` únicamente al confirmar el `200` en `store(response, true)` y, si hubo un `logout()`/`expire()`/`adopt()` entre medias, descartar el `200` del refresh antiguo.
5. Proteger `store(attempt.parked, false)` con `try/catch` (`N-5`), evitar pisar un `localStorage` ya rotado a un token distinto (`N-4`), y añadir pruebas unitarias que cubran `P2`, `N-1` (`logout` + `driverBlocked` con `R1` aparcado), `N-2` (`login2`), `N-3` (`ensureFresh` durante `login`) y la ausencia de `X-Client-Channel` en una petición no pública / `register` (`H-2`).
