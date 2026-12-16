# Informe contendiente — ACC-005 — 2026-12-14

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `b2e11b5e`
- Rama / worktree: `feat/130-rbac-nav`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
FAIL

Veredicto: FAIL

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | Node `vm` (`angular@1.3.15` + `angular-ui-router@0.2.13` + `config.js` + `sources.json`): 75 estados `app.*`, `missingRoles: []`, `withDriver: []`, `app.submenu`/`app.test` ausentes; estado `app.orphan` falla cerrado en `RoleGuard.canEnter`. Verificado también por la persona en `af30c5dd` (Karma `unit 274/274`, `integration 32/32`, Playwright `35/35`). |
| CA-2 | No cumple | Enlaces directos por URL de `agent`/`tenant_admin`/`super_admin` aterrizan en `app.forbidden` y `restore()`/`CurrentUser.ensure()` conservan `$stateParams`. Sin embargo, `master/js/modules/services/role_guard.js:28,107-123` cae en recursión infinita (`Maximum call stack size exceeded`) cuando `user.role` falta, es `null`/`""`, desconocido o `'DRIVER'` (#1), deja pantalla en blanco permanente si `/auth/me` falla con `500`/red/`null` (#2) y sobrescribe navegaciones posteriores durante `/auth/me` en vuelo (#3). |
| CA-3 | Cumple con observaciones | `NavItems` (`master/js/modules/services/nav_items.js`) y `SidebarController` filtran Operación/Gestión/Empresa correctamente para sesión estable en Node `vm` y E2E (`35/35` en `af30c5dd`). Pero `AuthSession.store()` no emite `session:user` al cambiar `user` vía `refresh()` o `adopt()` (#4) y `master/i18n/es_AR.json` carece de `sidebar.nav.CATALOG` (#6). |
| CA-4 | Cumple con observaciones | `ROLES.PLATFORM`, `ROLES.MANAGEMENT` (`super_admin`, `tenant_admin`) y menú de `super_admin` probados en Node `vm` y verificación externa (`af30c5dd`). Mismo desfase de `session:user` en `AuthSession.store()` (#4) e inclusión de `app.platform.migration` cuya spec `PLA-004` está `Descartada` (#6). |
| CA-5 | Cumple con observaciones | Reproducido en Node `vm` con `LoginController` montado en `ui-view` sobre `access.login`, con `returnTo` a `#/app/platform/tenants`, con `POST /auth/logout` en `200` y `500`, y en recarga con refresh con y sin `user` (`/auth/me` → `driver`): revoca, limpia memoria + `localStorage` + `returnTo` y muestra `access.session.DRIVER_APP`. En login directo desde `access.login`, `notice` queda sin consumir y reaparece al volver desde `access.register` (#5). |
| CA-6 | Cumple | Node `vm` con `ProfileController` + `authInterceptor` + `SidebarController` (`PUT /auth/me` → `403 FORBIDDEN`): muestra `errors.code.FORBIDDEN`, no dispara refresh ni `session:ended`, mantiene `isAuthenticated() === true` y menú intacto (`sbCount: 12`), y permite reintentar; Karma `274/274` en `af30c5dd`. |
| CA-7 | Cumple con observaciones | `HomeController` usa `NavItems.forRole` (Node `vm` + Playwright `af30c5dd`); no escucha `session:ended` ni actualiza si `AuthSession.store()` cambia de usuario sin `setUser()` (#4). |
| CA-8 | Cumple | Revisión estática de `tests/api/rbac-nav.api.test.mjs` + `tests/api/_client.mjs` (`--test-isolation=none --test-concurrency=1`): `admin` usa `login()` compartido sin hacer logout y cada cuenta por rol usa sus credenciales de `.env` y cierra en `finally`. Verificado en vivo por la persona: `node --test --test-reporter=spec tests/api/rbac-nav.api.test.mjs` → `1/1` (`agent` 403, `driver` 403, `tenant_admin` 200, `super_admin` 200 en `GET /users`). |
| CA-9 | Cumple | Node `vm` (`app.zones.list` → `ComingSoonController.soon = { story: 'MAE-006', title: 'sidebar.nav.ZONES' }` y `SidebarController.getMenuItemPropClasses` con clase `active`) y verificación externa en `af30c5dd` (Karma `274/274`, Playwright `35/35`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Alta | `ACC-005 RF-2`, `CA-2` | `master/js/modules/services/role_guard.js:28,120-123` | En Node `vm` (`angular@1.3.15` + `angular-ui-router@0.2.13` + `config.js` + `sources.json`): ejecutar `AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: {} })` (igual con `{ role: null }`, `{ role: '' }`, `{ role: 'viewer' }` o `{ role: 'DRIVER' }`), seguido de `$state.go('app.home'); $rootScope.$digest();`. | **Observado:** `RoleGuard` redirige a `app.forbidden`, cuyo `data.roles` es `ROLES.WEB` (`['super_admin', 'tenant_admin', 'agent']`); al fallar de nuevo `RoleGuard.canEnter(user.role, toState)`, vuelve a llamar `$state.go('app.forbidden')` en recursión sincrónica infinita hasta lanzar `RangeError: Maximum call stack size exceeded`. **Esperado:** `app.forbidden` nunca debe redirigir a sí misma ni colapsar la pestaña; ante rol inválido/ausente o `'DRIVER'` debe fallar de forma segura (p. ej. sin bucle o cerrando sesión). |
| 2 | Alta | `ACC-005 RF-2`, `CA-2` / `ACC-001 CA-6` | `master/js/modules/services/role_guard.js:107-114` | En Node `vm`: arrancar en `http://localhost/#/app/users/list` con `localStorage.setItem('hanoitToken', 'R1')`; responder `200 { accessToken: 'A2', refreshToken: 'R2', expiresIn: 3600 }` (sin `user`) a `POST /api/v1/auth/refresh`, y responder `500` (`INTERNAL_ERROR`), error de red (`status: -1`) o `200 null` a `GET /api/v1/auth/me`. | **Observado:** `CurrentUser.ensure().then(function (loaded) { if (loaded) { $state.go(...); } })` no tiene callback de error ni rama para `!loaded`; como `event.preventDefault()` ya canceló la transición inicial, `$state.current.name` permanece en `''` (pantalla totalmente en blanco, `isAuthenticated() === true`, `user === null`, `notice === null`). **Esperado:** llevar a `access.login` con aviso (`unavailable`, como `auth_session.js:271-278`) o pantalla con reintento cuando `/auth/me` falla en recarga. |
| 3 | Media | `ACC-005 RF-2` (concurrencia en navegación) | `master/js/modules/services/role_guard.js:107-114` | En Node `vm`: arrancar en `http://localhost/#/app/places/list` con `hanoitToken = 'R1'`, responder `200` sin `user` a `/auth/refresh`; mientras `GET /api/v1/auth/me` está pendiente, ejecutar `$state.go('access.recovery'); $rootScope.$digest();` (`$state.current.name === 'access.recovery'`); luego responder `200 { id: 'u1', role: 'tenant_admin' }` a `/auth/me`. | **Observado:** `RoleGuard` no comprueba un contador de navegación ni `stillHere()`; al resolverse `/auth/me`, el callback antiguo ejecuta `$state.go('app.places.list', {})` y saca al usuario de `access.recovery` de vuelta a `/app/places/list`. **Esperado:** respetar la navegación más reciente (`access.recovery`), tal como sí hace `auth_session.js:259,266`. |
| 4 | Media | `ACC-005 RF-3`, `RF-6`, `CA-3`, `CA-4`, `CA-7` | `master/js/modules/services/auth_session.js:41-52,95-102`; `master/js/custom/home/home_controller.js:13-20`; `master/js/modules/controllers/sidebar-menu.js:51-57` | En Node `vm`: abrir sesión `tenant_admin` (`expiresIn: 0`), instanciar `SidebarController`, `HomeController` y `TopNavbarController` (`sbLen: 21`, `hmAreas: ['operation','management','company']`, `nbRole: 'tenant_admin'`); ejecutar `AuthSession.refresh()` respondiendo `200` con `user.role = 'agent'` (o `AuthSession.adopt(...)` en caliente). | **Observado:** `AuthSession.getUser().role` pasa a `'agent'` (que `RoleGuard` aplica al navegar), pero `store()` no emite `session:user`, por lo que `SidebarController` (`21` entradas), `HomeController` (`['operation','management','company']`) y `TopNavbarController` (`tenant_admin`) quedan desactualizados. Además, `HomeController` no escucha `session:ended`. **Esperado:** emitir `session:user` cuando `store()` actualiza `user` y limpiar `HomeController` en `session:ended`. |
| 5 | Baja | `ACC-005 RF-4`, `CA-5` | `master/js/custom/access/login_controller.js:30-31,114-117`; `master/js/modules/services/auth_session.js:193-200` | En Node `vm` (con `LoginController` montado en `ui-view` sobre `access.login`): enviar `login()` con `user.role = 'driver'`; inspeccionar `AuthSession.peekNotice()`; navegar a `access.register` y volver a `access.login`. | **Observado:** estando ya en `access.login`, `LoginController` lee `peekNotice()` en `session:ended` sin consumirlo porque `ui-router` no reinstancia el estado; `AuthSession.peekNotice()` conserva `'access.session.DRIVER_APP'` y vuelve a mostrar la alerta al regresar desde `access.register`. **Esperado:** consumir el aviso una vez mostrado en `access.login`. |
| 6 | Baja | `ACC-005 RF-3`, `RF-7`, `RNF-1` | `master/js/modules/services/role_guard.js:59`; `master/js/modules/services/nav_items.js:39`; `master/i18n/es_AR.json:38-39` | (a) Comparar `role_guard.js:59` y `nav_items.js:39` con `specs/migracion-api-v1/README.md:66` y `PLA-004-data-migration.md:5,19`. (b) Verificar las 37 claves de menú/home/RBAC en `master/i18n/{es,en,es_AR,pt_BR}.json`. | **Observado:** (a) se registra y anuncia «Migración de datos — Próximamente (historia PLA-004)» para `super_admin` aunque `PLA-004` está `Descartada` (la spec ACC-005 §6 la mantuvo explícitamente); (b) falta la clave preexistente `sidebar.nav.CATALOG` en `es_AR.json` (`MISSING es_AR sidebar.nav.CATALOG`). **Esperado:** alinear el catálogo con historias no descartadas y completar `sidebar.nav.CATALOG` en `es_AR.json`. |

## Comandos ejecutados (literal)
```
node tools/validate-harness.mjs . -> exit 0
node tools/specs.mjs lint ACC-005 -> exit 0 (PASS)
node tools/specs.mjs legacy-scan -> exit 0
npm test -> exit 0 (129/129 pass, 0 fail, 0 skipped)
git diff main...HEAD -- master/i18n/ -> exit 0
git diff main...HEAD -- master/jade/ master/js/modules/config.js master/js/modules/controllers/sidebar-menu.js master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js -> exit 0
node <script Node en $env:TEMP con es/en/es_AR/pt_BR.json> -> exit 0 (37 claves; MISSING es_AR sidebar.nav.CATALOG)
node $env:TEMP\acc005_attacks.cjs -> exit 0 (reproducción de recursión infinita en role_guard.js, estado caliente de Sidebar/Home y driver notice no consumido)
node $env:TEMP\acc005_attacks2.cjs -> exit 0 (reproducción de pantalla en blanco tras /auth/me 500 y 401->503, carrera /auth/me vs access.recovery, conservación de returnTo)
node $env:TEMP\run_audit.cjs -> exit 0 (auditoría de 82 estados ui-router, stale menu/home/navbar tras refresh con cambio de rol, query params, 403 FORBIDDEN y ComingSoon)
node $env:TEMP\run_extra.cjs -> exit 0 (reload con $stateParams + query, #/app/forbidden directo, /auth/me 200 null y error de red -1)
node $env:TEMP\run_dbg_uiview6.cjs -> exit 0 (LoginController montado en ui-view sobre access.login enviando submit de driver)
Remove-Item "$env:TEMP\acc005_*.cjs","$env:TEMP\run_*.cjs","$env:TEMP\dbg_*.cjs" -> exit 0 (limpieza de temporales en $env:TEMP y git status limpio)
```

Verificación externa citada (no repetida en sandbox por navegador/red/cupo de login):
- Sonda API en vivo (`Windows`): `node --test --test-reporter=spec tests/api/rbac-nav.api.test.mjs` → `1/1` (`agent` 403, `driver` 403, `tenant_admin` 200, `super_admin` 200 en `GET /users`).
- Karma en contenedor Chromium headless (commit `af30c5dd`, código de producto idéntico en `b2e11b5e`): `unit 274/274`, `SUITE=integration 32/32`.
- Playwright en contenedor con SPA recompilada (commit `af30c5dd`): `35/35` (`7` de ACC-005).

## Limitaciones y no verificado
- Modelo de la sesión principal (`Gemini 4 Carbon`) y modelo de este revisor (`Gemini Pro`) pertenecen a la misma familia Gemini — Limitación aceptada: misma familia Gemini por costo (D7).
- No se ejecutaron Karma, `test:server`, E2E ni sondas API en vivo (`npm run test:api`) dentro del sandbox (prohibido por cupo de login de 5/15 min y dependencias de navegador/red); se cita la verificación externa aportada sobre `af30c5dd` y Windows.
- Los escenarios de navegación completa con `angular@1.3.15` + `angular-ui-router@0.2.13` + `config.js` se ejecutaron en Node `vm` con un shim mínimo de DOM, `$templateCache` precargado y stubs de `$ocLazyLoad`, `$translate`, `ngDialog` y `AppController` (equivalentes en enrutamiento y ciclo `$digest`, sin renderizado visual CSS ni lazy-load de scripts externos).
- No se ejecutó `eslint` en el sandbox (requiere descarga con `npx -y`).
