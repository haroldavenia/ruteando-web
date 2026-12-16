# Informe contendiente (verificación focalizada) — ACC-005 — 2026-12-15

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `a3752b4b`
- Rama / worktree: `feat/130-rbac-nav`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS

Veredicto focalizado: PASS

## Verificación focalizada `a3752b4b`

| # | Severidad | Hallazgo previo | Estado en `a3752b4b` | Evidencia / verificación |
| --- | --- | --- | --- | --- |
| 1 | Alta | Bucle infinito en `role_guard.js` hacia `app.forbidden` cuando `user.role` falta, es `null`/`""`, desconocido o `'DRIVER'` | Cerrado | `RoleGuard.isWebRole(role)` (`master/js/modules/services/role_guard.js:97,129-133`) comprueba pertenencia estricta a `ROLES.WEB` (`['super_admin', 'tenant_admin', 'agent']`) antes de `canEnter`; cualquier otro rol (probado en Node `vm` con `{}`, `{ role: null }`, `{ role: '' }`, `{ role: 'viewer' }`, `{ role: 'DRIVER' }`, `{ role: 123 }`) cancela la transición y llama `AuthSession.driverBlocked('noWebAccess')`, revocando `POST /api/v1/auth/logout`, limpiando sesión (`isAuthenticated() === false`) y mostrando `access.session.NO_WEB_ACCESS` en `access.login` sin recursión; `'driver'` emite `DRIVER_APP` y `'agent'` en `app.users.list` entra a `app.forbidden` sin bucle. Confirmado además en verificación externa (Karma `279/279`). |
| 2 | Alta | Pantalla en blanco permanente si `GET /api/v1/auth/me` falla tras recarga (`500`, red `-1`, `200 null`, `401→401`, `401→503`) | Cerrado | `master/js/modules/services/role_guard.js:114-125` añade rama `!loaded` y callback de rechazo: reproducido en Node `vm` arrancando en `#/app/users/list` con refresh en `localStorage` y `/auth/refresh` sin `user`: ante `/auth/me` `500` y `-1` fija aviso `unavailable` y navega a `access.login`; ante `200 null` ejecuta `AuthSession.expire('unavailable')` limpiando tokens y `localStorage`; ante `401→401` (`INVALID_TOKEN`) respeta `error.stale` y conserva `access.session.REPLACED` sin sobrescribirlo con `UNAVAILABLE`; ante `401→503` navega a `access.login` con `UNAVAILABLE`. Confirmado además en verificación externa (Karma `279/279`). |
| 3 | Media | Carrera en `RoleGuard` durante `/auth/me` en vuelo sobrescribe navegaciones posteriores | Cerrado | `master/js/modules/services/role_guard.js:102-125` incrementa `navigation` en cada `$stateChangeStart` y descarta resoluciones o errores tardíos si `mine !== navigation`. Reproducido en Node `vm` desde `#/app/places/list`: navegando a `access.recovery` mientras `/auth/me` está pendiente (tanto en respuesta `200` como en `500`), el estado permanece en `access.recovery` sin fijar aviso ni redirigir; navegando a `app.home` mientras `app.places.list` estaba pendiente, prevalece `app.home`. |
| 4 | Media | `AuthSession.store()` no emitía `session:user` en `refresh()`/`adopt()` y `HomeController` no escuchaba `session:ended` | Cerrado | `master/js/modules/services/auth_session.js:44-48` emite `$rootScope.$broadcast('session:user', user)` cuando `user` está presente en `store()`; `master/js/custom/home/home_controller.js:20` escucha `session:ended` y limpia con `refresh(null)`. Reproducido en Node `vm` con `SidebarController`, `HomeController` y `TopNavbarController`: tras `refresh()` con cambio `tenant_admin` → `agent`, pasan de 21 a 12 entradas, `areas` de `['operation','management','company']` a `['operation']` y `navbar.currentUser.role` a `'agent'`; con `adopt()` a `super_admin` actualiza a `['operation','management','platform']`; con `expire('expired')` vacía `home.areas`, `home.fullName`, `sidebar.menuItems` y `navbar.currentUser`. |
| 5 | Baja | Aviso de `driver` no consumido cuando `LoginController` ya estaba montado en `ui-view` sobre `access.login` | Cerrado | `master/js/custom/access/login_controller.js:116` invoca `AuthSession.consumeNotice()` dentro de `$scope.$on('session:ended')`. Reproducido en Node `vm` con `LoginController` montado en `ui-view` sobre `#/access/login`: al enviar `login()` con `role: 'driver'` se revoca la sesión, `ls1.alert` muestra `access.session.DRIVER_APP`, `AuthSession.peekNotice()` queda en `null` y tras navegar a `access.register` y volver a `access.login` el nuevo `LoginController` tiene `alert === null`. |
| 6 | Baja | Inclusión de `app.platform.migration` (`PLA-004` `Descartada`) y ausencia de `sidebar.nav.CATALOG` en `es_AR.json` | Cerrado | Retirada `PLA-004` de `role_guard.js`, `nav_items.js`, `es/en/es_AR/pt_BR.json`, `ACC-005-rbac-nav.md`, `tests/unit/rbac-nav/rbac_nav.spec.js` y `tests/e2e/rbac-nav.e2e.mjs`. Verificado en Node `vm` con `config.js`: 73 estados `app.*`, `missingRoles: []`, `withDriver: []`, `app.platform.migration`, `app.submenu` y `app.test` ausentes (`null`). Añadida `sidebar.nav.CATALOG` en `master/i18n/es_AR.json:53` (`"Catalogo"`, igual que `es.json`) y `access.session.NO_WEB_ACCESS` en los cuatro diccionarios; 40/40 claves de ACC-005 presentes en `es/en/es_AR/pt_BR` y `sidebar.nav.DATA_MIGRATION` eliminada de todos. |

### Entradas nuevas sobre las correcciones (máx. 2)
1. **Reintento tras `/auth/me` `500` con sesión activa sin `user` estando ya en `access.login`** (`role_guard.js:121-125` + `auth_session.js:243,273`): comprobado en Node `vm` qué ocurre con `returnTo` y con el aviso si el usuario ya está en `access.login` y vuelve a disparar `/auth/me` `500` → origina observación Baja #1.
2. **Inspección de consistencia de `login_controller.js:112-116` tras el cambio a `consumeNotice()`**: revisado el bloque modificado y sus comentarios → origina observación Baja #2.

## Hallazgos nuevos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | `ACC-005 RF-2`, `ACC-001` (observación, no bloquea) | `master/js/modules/services/role_guard.js:121-125`; `master/js/modules/services/auth_session.js:243,273` | En Node `vm`: arrancar en `#/app/users/list` con refresh en `localStorage`, responder `200` sin `user` a `/auth/refresh` y `500` a `/auth/me` (llega a `access.login` con `isAuthenticated() === true` y `returnTo === null`); fallar un login (`401 INVALID_CREDENTIALS`, `ls.alert.key` pasa a `access.login.errors.INVALID_CREDENTIALS`); navegar de nuevo a `app.users.list` y responder `500` a `/auth/me`. | **Observado:** `AuthSession.setNotice('unavailable'); $state.go('access.login');` no recarga `LoginController` ni emite `session:ended`, por lo que `ls.alert` conserva `INVALID_CREDENTIALS` en lugar de `UNAVAILABLE` y `AuthSession.peekNotice()` queda sin consumir (`'access.session.UNAVAILABLE'`), reapareciendo si luego visita `access.register` y vuelve a `access.login`. Además `returnTo` se perdió al entrar por primera vez a `RoleGuard`. **Esperado:** mostrar el aviso de indisponibilidad de forma consistente si ya está en login o consumirlo al mostrarlo. (Baja: escenario de doble fallo ya recuperado de la pantalla en blanco.) |
| 2 | Baja | Mantenibilidad (observación, no bloquea) | `master/js/custom/access/login_controller.js:112-116` | Comparar líneas 112–113 con 115–116 en `master/js/custom/access/login_controller.js`. | **Observado:** el comentario heredado de ACC-001 en las líneas 112–113 sigue afirmando «el aviso se muestra al recibir el evento sin consumirlo, por si la vista se recrea», contradiciendo el comentario y código añadidos justo debajo en 115–116 (`AuthSession.consumeNotice()`). **Esperado:** actualizar o retirar el comentario obsoleto. (Baja: no afecta la ejecución.) |

## Oportunidades de backend
Valoración de la **sección 12 (`12. Mejoras del backend`)** de `specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md`:

1. **Fila 1 (`GET /users` 200 para `super_admin` vs `migration-guide §2`) — Fiel y vigente:** recoge correctamente la discrepancia verificada en la sonda `ACC-005 CA-8` del 2026-12-14 (`GET /users` responde `200` a `super_admin`, mientras `migration-guide.md §2` línea 174 solo marca `tenant_admin`).
   - *Matiz de documentación complementario:* la misma restricción a solo `tenant_admin` figura también en `docs/contracts/source/migration-guide.md:389` (`### Usuarios — tenant_admin`) y en `docs/contracts/source/endpoints.md:596` (`POST /api/v1/users/{id}/reset-password` indica `TENANT_ADMIN`, a diferencia de las líneas 122–128 que ya indican `TENANT_ADMIN+`); además, de cara a `EMP-001`, conviene que el backend aclare si `GET /users` para `super_admin` filtra por su `tenantId` o admite ámbito multi-tenant.
2. **Fila 2 (`Invitaciones, Mi empresa y Auditoría` para `super_admin`: `migration-guide §2` vs maqueta) — Fiel y vigente:** recoge con exactitud la divergencia abierta en §1 / D1 (`migration-guide.md §2, §5` y `endpoints.md:574-588,627,629` asignan `/tenants/me`, `/invitations`, `/audit-logs` y `/audit-logs/{id}` solo a `TENANT_ADMIN`, frente a `docs/ui/maquetas/index.html` `emp-002`, `emp-003`, `emp-006` con `super_admin,tenant_admin`). Como `CA-8` solo sondeó `GET /users`, procede que el backend confirme el comportamiento real de esos tres módulos y actualice la documentación.
3. **Oportunidad adicional del lado backend (menor, no bloqueante):**
   - **`POST /api/v1/auth/login` frente a cuentas `driver` en panel web (`ACC-005 CA-5`):** al compartir el endpoint de login con la app móvil del conductor, cuando un `driver` intenta entrar en la web el backend emite `200 LoginResponse` (creando/rotando un refresh token) y el frontend debe emitir una segunda llamada `POST /api/v1/auth/logout` para revocarlo inmediatamente. Si el backend distinguiera canal web vs móvil (p. ej. cabecera/indicador de cliente) podría rechazar con `403` antes de emitir tokens. (Sin otras oportunidades adicionales detectadas en ACC-005.)

## Comandos ejecutados (literal)
```
git log -n 5 --oneline; git diff --stat b2e11b5e..a3752b4b; git diff b2e11b5e..a3752b4b -> exit 0 (HEAD a3752b4b, 17 archivos en diff b2e11b5e..a3752b4b)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint ACC-005 -> exit 0 (== Resultado: PASS, 9 criterios)
npm test -> exit 0 (129/129 pass, 0 fail, 0 skipped)
node $env:TEMP\acc005_focalized_final.cjs (con limpieza inmediata Remove-Item en finally) -> exit 0:
  VERIFIED #1: invalid/empty/unknown/DRIVER roles -> logout + access.login + NO_WEB_ACCESS (no loop); driver -> DRIVER_APP; agent -> app.forbidden
  VERIFIED #2: /auth/me 500, -1, 200 null, 401->401 (REPLACED), 401->503 (UNAVAILABLE) all recover cleanly to access.login
  VERIFIED #3: navigation during pending /auth/me (200/500 to access.recovery, or app.home) respects latest state
  VERIFIED #4: AuthSession.store() emits session:user on refresh & adopt; HomeController clears on session:ended
  VERIFIED #5: LoginController consumes notice on session:ended; does not repeat on revisit
  VERIFIED #6: appStates=73, missingRoles=0, withDriver=0, app.platform.migration absent, 40 i18n keys OK in es/en/es_AR/pt_BR
  PROBE_OBS1: {"state":"access.login","isAuthenticated":true,"returnToAfterMe500":null,"loginAlertKey":"access.login.errors.INVALID_CREDENTIALS","unconsumedNotice":"access.session.UNAVAILABLE"}
node -e "<comprobación de es/en/es_AR/pt_BR CATALOG y NO_WEB_ACCESS>" -> exit 0 (es.CATALOG: Catalogo, ar.CATALOG: Catalogo; NO_WEB_ACCESS presente en los 4 idiomas)
Test-Path (Join-Path $env:TEMP "acc005_*.cjs"); git status --short; git rev-parse --short HEAD -> exit 0 (False; único no rastreado preexistente HAR-006; HEAD a3752b4b)
```

Verificación externa citada de la adenda (commit `a3752b4b`, no repetida en sandbox por navegador/red/cupo):
- Karma unitarias `279/279`, integración `32/32`; Playwright `35/35`; ESLint `0` errores.
- Sonda API en vivo previa (`CA-8`, Windows): `node --test --test-reporter=spec tests/api/rbac-nav.api.test.mjs` → `1/1` (`agent` 403, `driver` 403, `tenant_admin` 200, `super_admin` 200 en `GET /users`).

## Limitaciones y no verificado
- Modelo de la sesión principal (`Gemini 4 Carbon`) y modelo de este revisor (`Gemini Pro`) pertenecen a la misma familia Gemini — Limitación aceptada: misma familia Gemini por costo (D7).
- No se ejecutaron Karma, `test:server`, `npm run test:e2e`, `npm run test:api` ni `eslint` dentro del sandbox (prohibido por alcance y restricciones de navegador/puertos/red/cupo); se cita la verificación de la adenda del implementador (`Karma unitarias 279/279, integración 32/32; Playwright 35/35; ESLint 0 errores`) y la sonda API `1/1` previa.
- Las reproducciones en proceso con Node `vm` (`angular@1.3.15` + `angular-ui-router@0.2.13` + `angular-mocks@1.3.15` + `config.js` + `sources.json`) utilizan un shim mínimo de DOM, `$templateCache` precargado y stubs de `$ocLazyLoad`, `$translate`, `cfpLoadingBar`, `$tooltip`, `$auth`, `config`, `ngDialog`, `Utils`, `tempStorageData`, `AppController`, `AddressController` y `GeocodingFormController`.
