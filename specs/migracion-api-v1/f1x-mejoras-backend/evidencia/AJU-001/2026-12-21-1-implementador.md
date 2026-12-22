# Informe implementador — AJU-001 — 2026-12-21

- Agente / modelo efectivo: implementador / Gemini 4 Carbon
- Commit evaluado: sobre `c448186d` (rama `feat/138-login-canal-web`)
- Rama / worktree: `feat/138-login-canal-web`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/auth_session.js:94` envía `{ headers: { 'X-Client-Channel': 'web' } }` únicamente en `POST /auth/login`; `refresh` (`auth_session.js:117`) y `logout`/`revoke` (`auth_session.js:112,177`) no la llevan. Prueba unitaria `[AJU-001 CA-1]` en `tests/unit/auth-session/auth_session.spec.js:54-75`: Rojo (`Expected POST /api/v1/auth/login with different headers`) → Verde (`npm run test:unit -- --spec AJU-001` → `TOTAL: 3 SUCCESS`, `npm run test:unit` → `TOTAL: 283 SUCCESS`). |
| CA-2 | Cumple | `master/js/custom/access/login_controller.js:57-60` trata `error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT'` con `show('warning', 'access.session.DRIVER_APP')`, sin guardar tokens ni llamar a `/auth/logout` y dejando el formulario habilitado y reutilizable (`account.loading === false`), mientras otros `403` (`FORBIDDEN`) siguen `ErrorMessages.resolve`. Pruebas `[AJU-001 CA-2]` en `tests/unit/auth-session/login_controller.spec.js:207-269` y `tests/e2e/rbac-nav.e2e.mjs:83-124`: Rojo (Karma: `Expected $.type = 'danger' to equal 'warning'`, `Expected $.key = 'errors.status.403' to equal 'access.session.DRIVER_APP'`; Playwright: `La solicitud no es válida.` por falta de cabecera) → Verde (`npm run test:unit` `283 SUCCESS`; `$env:E2E_SKIP_BUILD='1'; npm run test:e2e` sobre `app/js/app.js` recién compilado por `scripts_app` → `37 passed`). |
| CA-3 | Cumple | Defensa de `ACC-005` preservada intacta (`master/js/modules/services/role_guard.js` y `AuthSession.driverBlocked` en `master/js/modules/services/auth_session.js:198-205` sin cambios). Pruebas `[AJU-001 CA-3]` y `[ACC-005 CA-5]` en `tests/e2e/rbac-nav.e2e.mjs:73-81,126-142` y `tests/unit/rbac-nav/rbac_nav.spec.js:249-277` en verde (`37 passed` E2E y `283 SUCCESS` unitarias). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| — | — | Sin hallazgos | — | — | — |

## Oportunidades de backend
Ninguna.

## Archivos modificados
- `master/js/modules/services/auth_session.js` (+2/-1 líneas): pasa `{ headers: { 'X-Client-Channel': 'web' } }` exclusivamente en `api().post('/auth/login', body, ...)`.
- `master/js/custom/access/login_controller.js` (+5/-0 líneas): ante `error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT'` muestra `{ type: 'warning', key: 'access.session.DRIVER_APP', params: {} }` reutilizando `show('warning', 'access.session.DRIVER_APP')`.
- `tests/unit/auth-session/auth_session.spec.js` (+24/-0 líneas): caso T-1 `[AJU-001 CA-1]` comprobando cabecera `X-Client-Channel: web` en `POST /api/v1/auth/login` y su ausencia en `POST /api/v1/auth/refresh` y `POST /api/v1/auth/logout` (tanto en `logout()` como en `driverBlocked()`).
- `tests/unit/auth-session/login_controller.spec.js` (+92/-0 líneas): suite `LoginController con canal web (AJU-001)` (T-2 `[AJU-001 CA-2]`) con `AuthSession`, `ApiClient` y `tokenStorage` reales sobre `$httpBackend`, verificando el `403 ROLE_NOT_ALLOWED_ON_CLIENT` (alerta `warning` con `access.session.DRIVER_APP`, sin sesión ni tokens en memoria/`localStorage`, sin llamada a `/auth/logout`, `loading === false` y login posterior exitoso que limpia la alerta) y que un `403 FORBIDDEN` sigue el flujo normal de `ErrorMessages.resolve` (`danger`, `errors.code.FORBIDDEN`).
- `tests/e2e/rbac-nav.e2e.mjs` (+61/-0 líneas): casos T-3 `[AJU-001 CA-2]` y T-4 `[AJU-001 CA-3]`, conservando `[ACC-005 CA-5]` intacto.

No fue necesario crear un fixture adicional en `tests/fixtures/api-v1/`: siguiendo la convención de `login_controller.spec.js`, `auth-session.e2e.mjs` y `rbac-nav.e2e.mjs`, el cuerpo de error documentado en `RESPUESTA_F1X_MEJORAS_BACKEND.md` (§BCK-007) se declara inline en las pruebas.

## Decisiones técnicas
1. **Cabecera acotada a `AuthSession.login`**: `ApiClient.post(path, data, options)` ya propaga `options.headers` a `$http`. Al pasar `{ headers: { 'X-Client-Channel': 'web' } }` únicamente en `AuthSession.login`, ni `refresh` ni `logout` ni `revoke` ni ningún otro endpoint de `/api/v1` reciben la cabecera.
2. **Decisión por código de error (`ROLE_NOT_ALLOWED_ON_CLIENT`) y renderizado idéntico a `ACC-005 CA-5`**: conforme a `.agents/rules/contrato-api-v1.md` («decide por `error`») y a `AJU-001` §6, `LoginController.showError` comprueba `error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT'` y llama a `show('warning', 'access.session.DRIVER_APP')`, generando `{ type: 'warning', key: 'access.session.DRIVER_APP', params: {} }` — idéntico al objeto `$scope.alert` que produce `AuthSession.driverBlocked('driver')` en `login.jade` (`.alert.alert-warning`).
3. **Sin limpieza destructiva de campos en el formulario**: siguiendo la convención de `LoginController` para errores de login, `finally` restablece `account.loading = false` sin invalidar `loginForm` ni bloquear el botón, permitiendo corregir credenciales y reenviar inmediatamente.

## Ciclo TDD (Rojo → Verde)
1. **Fase Roja (antes de tocar `master/js/**`)**:
   - `npm run test:unit -- --spec AJU-001` → `exit 1` (`TOTAL: 2 FAILED, 1 SUCCESS`):
     - `[AJU-001 CA-1]` falló con `Error: Expected POST /api/v1/auth/login with different headers` (`GOT: {"Accept":"application/json, text/plain, */*","Content-Type":"application/json;charset=utf-8"}`).
     - `[AJU-001 CA-2]` falló con `Expected $.type = 'danger' to equal 'warning'` y `Expected $.key = 'errors.status.403' to equal 'access.session.DRIVER_APP'`.
   - `npm run test:e2e -- --grep AJU-001` (con `mock-api` y `server.js` levantados en segundo plano) → `exit 1` (`1 failed, 1 passed`):
     - `[AJU-001 CA-2]` falló porque la petición no llevaba `x-client-channel: web` (el mock devolvió `400 BAD_REQUEST` → `La solicitud no es válida.` en `.alert-danger` en lugar de `Tu cuenta es de conductor: usa la app móvil de Ruteando.` en `.alert-warning`).
     - `[AJU-001 CA-3]` pasó en `740ms` (defensa previa de `ACC-005`).
2. **Fase Verde (tras editar `auth_session.js` y `login_controller.js`)**:
   - `npm run test:unit -- --spec AJU-001` → `exit 0` (`TOTAL: 3 SUCCESS`).
   - `npm run test:unit` → `exit 0` (`TOTAL: 283 SUCCESS`).
   - `npm run test:integration` → `exit 0` (`TOTAL: 32 SUCCESS`).
   - Compilación de `app/js/app.js` ejecutada en `scripts_app` de Gulp (`Finished 'scripts_app' after 1.12 s`) + `$env:E2E_SKIP_BUILD = '1'; npm run test:e2e` → `exit 0` (`37 passed (44.7s)`).

## Comandos ejecutados (literal)
```
npm run test:unit -- --spec AJU-001 (fase ROJA) -> exit 1 (TOTAL: 2 FAILED, 1 SUCCESS)
npm run test:e2e -- --grep AJU-001 (fase ROJA, servidores locales activos) -> exit 1 (1 failed: [AJU-001 CA-2], 1 passed: [AJU-001 CA-3])
npm run test:unit -- --spec AJU-001 (fase VERDE) -> exit 0 (TOTAL: 3 SUCCESS)
npm run test:e2e -- --grep AJU-001 (sin E2E_SKIP_BUILD, sandbox sin red externa) -> exit 1 (scripts_app OK en 1.12 s; styles_app falló con getaddrinfo ENOTFOUND fonts.googleapis.com)
$env:E2E_SKIP_BUILD = '1'; npm run test:e2e -- --grep "AJU-001|ACC-005 CA-5" -> exit 0 (3 passed, 7.9s)
$env:E2E_SKIP_BUILD = '1'; npm run test:e2e -> exit 0 (37 passed, 44.7s)
npm run test:unit -> exit 0 (TOTAL: 283 SUCCESS)
npm run test:integration -> exit 0 (TOTAL: 32 SUCCESS)
npm run coverage:unit -> exit 0 (TOTAL: 283 SUCCESS; Statements 96.57%, Branches 91.41%, Functions 97.66%, Lines 97.75%)
npm run coverage:merge -> exit 0 (lcov: 2/3 archivos -> coverage/lcov.info)
npm run coverage:diff -- --base main -> exit 0 (N/A antes de confirmar commits en git)
node tools/cov-files.mjs master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js -> exit 0 (auth_session.js líneas 144/144 100.0 % OK; login_controller.js líneas 69/69 100.0 % OK)
npm test -> exit 0 (141/141 pass)
node tools/specs.mjs lint AJU-001 -> exit 0 (Resultado: PASS)
node tools/specs.mjs legacy-scan --id AJU-001 -> exit 0 (Total 0; bloqueantes 0)
node <npm-cache>/eslint/bin/eslint.js -f json -o "$env:TEMP\eslint-aju001.json" master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js tests/unit/auth-session/auth_session.spec.js tests/unit/auth-session/login_controller.spec.js tests/e2e/rbac-nav.e2e.mjs -> exit 0 (files: 5, errors: 0, warnings: 0)
node tools/lint-diff.mjs --report "$env:TEMP\eslint-aju001.json" --base main -> exit 0 (0 problemas en líneas cambiadas; 0 heredados)
```

## Propuesta de commits (Conventional Commits, regla `github-flow`)

- **Commit 1** (`feat(access)`): `master/js/modules/services/auth_session.js`, `master/js/custom/access/login_controller.js`, `tests/unit/auth-session/auth_session.spec.js`, `tests/unit/auth-session/login_controller.spec.js` (~123 inserciones, 1 borrado).
```powershell
# Commit 1, parte 1 — preparar y revisar
git add master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js tests/unit/auth-session/auth_session.spec.js tests/unit/auth-session/login_controller.spec.js
git diff --cached --stat
```
```powershell
# Commit 1, parte 2 — solo si el stat cuadra
git commit -m "feat(access): send web channel header on login and warn drivers on 403 (#138)" -m "Spec: AJU-001"
```

- **Commit 2** (`test(access)`): `tests/e2e/rbac-nav.e2e.mjs` (~61 inserciones).
```powershell
# Commit 2, parte 1 — preparar y revisar
git add tests/e2e/rbac-nav.e2e.mjs
git diff --cached --stat
```
```powershell
# Commit 2, parte 2 — solo si el stat cuadra
git commit -m "test(access): cover web login channel 403 and 200 driver fallback in e2e (#138)" -m "Spec: AJU-001"
```

*(El commit `docs(specs)` con la trazabilidad §10 y `evidencia/AJU-001/` lo añadirá el orquestador al cerrar la historia.)*

## Limitaciones y no verificado
- **`npm run test:e2e` sin `E2E_SKIP_BUILD=1` (paso `styles_app` de `gulp build`)**: No verificado completo dentro del sandbox sin acceso a internet porque `clean-css` intenta resolver `@import "http://fonts.googleapis.com/..."` (`getaddrinfo ENOTFOUND fonts.googleapis.com`) tras completar `scripts_app`, y porque el apagado directo de `webServer` en Playwright invoca `taskkill.exe` que queda bloqueado en el sandbox. Sí se verificaron las 37 pruebas E2E de Playwright en Chromium (`37 passed`) contra `app/js/app.js` recién compilado por `scripts_app` usando servidores locales y `E2E_SKIP_BUILD=1`. La persona debe ejecutar `npm run test:e2e` fuera del sandbox en Windows para completar `styles_app` (`app/.build-stamp`) y el ciclo completo de `webServer`.
- **`npm run coverage:diff -- --base main` sobre commits confirmados**: antes de que la persona ejecute `git commit`, `diff-coverage.mjs` evalúa `main...HEAD` y reporta `N/A`; `node tools/cov-files.mjs` confirma `100.0 %` de líneas cubiertas en ambos archivos tocados (`auth_session.js` 144/144 y `login_controller.js` 69/69), por lo que la cobertura del diff será `100.0 %` tras confirmar los commits.
