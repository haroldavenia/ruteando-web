# Informe calidad-seguridad — ACC-004 — 2026-12-14

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `f1a1a720`
- Rama / worktree: `feat/128-auth-profile`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
FAIL

Veredicto: FAIL

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `CurrentUser` (`master/js/modules/services/current_user.js:17-31`) y `AuthSession.store`/`setUser` (`master/js/modules/services/auth_session.js:41-52,190-195`). `5` pruebas unitarias (`tests/unit/auth-profile/auth_profile.spec.js:51-111`), `1` de contrato (`tests/integration/auth-profile/profile.contract.spec.js:25-34`), `1` sonda API (`tests/api/auth-profile.api.test.mjs:19-34`). Verificación externa en `a92bbe54` (Karma `257/257` unit, `32/32` integration; Windows sonda `2/2`). |
| CA-2 | Cumple | `CurrentUser.changes`/`update` (`current_user.js:34-49`) y `ProfileController.saveProfile` (`master/js/custom/profile/profile_controller.js:83-124`): envía solo campos cambiados, omite teléfono vacío, mapea `VALIDATION_ERROR` por lista blanca `PROFILE_FIELDS` sin mostrar texto crudo del servidor. `3` unitarias (`auth_profile.spec.js:115-168`), `1` contrato (`profile.contract.spec.js:36-51`), `1` E2E (`tests/e2e/auth-profile.e2e.mjs:47-65`). Verificación externa en `a92bbe54` (Karma + Playwright `28/28`). |
| CA-3 | Cumple | `ProfileController.changePassword` (`profile_controller.js:128-175`) y `auth_interceptor.js:18-22,37` (excepción acotada a `PUT /api/v1/auth/change-password` con `error !== 'UNAUTHORIZED'`; borra `values.current` en rechazo). `4` unitarias (`auth_profile.spec.js:172-247`), `1` E2E (`auth-profile.e2e.mjs:67-79`), `1` sonda API (`auth-profile.api.test.mjs:36-53` con `fakePassword()` aleatoria → `400 INCORRECT_PASSWORD`, verificada en Windows `2/2`). |
| CA-4 | Cumple | `master/jade/views/partials/top-navbar.jade:36-53` y `master/js/modules/controllers/top_navbar_controller.js:6-23`: usa `ng-bind` para nombre y `domainLabel:'Role'`, con enlaces «Mi perfil» y «Salir». `1` unitaria (`auth_profile.spec.js:251-261`), `1` E2E (`auth-profile.e2e.mjs:35-45`; `tests/e2e/auth-session.e2e.mjs:58-60` abre `#user-menu` antes de salir). Verificación externa en `a92bbe54`. |
| CA-5 | Cumple | `AuthSession.passwordChanged('changed')` (`auth_session.js:181-187`) limpia memoria y `localStorage` (`tokenStorage.resetToken()`) sin llamar a `/auth/logout`; `LoginController` (`master/js/custom/access/login_controller.js:28`) muestra `access.session.PASSWORD_CHANGED` como éxito. `1` unitaria (`auth_profile.spec.js:265-283`), `1` contrato (`profile.contract.spec.js:53-67`), `1` E2E (`auth-profile.e2e.mjs:81-99`). Verificación externa en `a92bbe54`. |
| CA-6 | Cumple | `ProfileController.block`/`showError` (`profile_controller.js:38-57,199-201`): bloquea solo el formulario afectado durante `Retry-After`, cancela `$timeout` en `$destroy` y conserva entradas ante error de red/5xx. `2` unitarias (`auth_profile.spec.js:287-333`). Verificación externa en `a92bbe54`. |
| RNF-1 (i18n) | Cumple | Paridad exacta de `access.session.PASSWORD_CHANGED` y las `23` claves `profile.*` en `master/i18n/es.json`, `en.json`, `pt_BR.json` y `es_AR.json` (`es_AR` idéntico a `es` en todas las claves añadidas); los 6 JSON modificados son válidos. |
| RNF-2 (seguridad) | Cumple | `0` usos de `ng-bind-html`, `$sce`/`trustAsHtml`, atributos `data-*` de Bootstrap 3 (`data-loading-text`, `data-reset-text`, `data-title`, `data-content`), `tooltip`/`popover`, redirecciones externas, CSV/XLSX ni `console.*` en el diff. Secretos en diff: `0` (cadenas ficticias o `randomBytes(12)`). Contraseñas limpiadas en `clearPassword()` y `values.current = ''` tras rechazo. |
| RNF-3 (accesibilidad) | Cumple (observación menor) | Etiquetas `<label for>`, `aria-describedby`, `role="status"`/`role="alert"`, `aria-live="polite"`, `role="menu"`/`role="menuitem"`, texto explícito en errores y carga. Observación Baja en `#4` (`ng-if` en `p#*-error`). |
| Cobertura y Lint | Cumple (proyectado / externo) | ESLint `10.15.0` + `tools/lint-diff.mjs`: `0` problemas en líneas cambiadas (`1` heredado en `master/js/app.init.js:16`). `coverage:tools`: `68/68` (`99.27 %` líneas). `coverage/lcov.info` ausente en sandbox; proyección `diff-coverage.mjs` (`215` líneas ejecutables en `main...HEAD`, `4` en `config.js` fuera de `sources.json` → ≥ `98,1 %` cubriendo las `211` de Karma) + verificación externa en `a92bbe54` (`99,5 %`, `current_user`, `top_navbar_controller` y `profile_controller` sin líneas sin cubrir). |
| Alcance y Arnés | No cumple | Los `26` archivos en `git diff main...HEAD --name-only` están autorizados en `ACC-004` §3 (incluidas D1, D2 y §10 de `ACC-003` con commit `3ef72095`). `specs.mjs lint/legacy-scan/trace/lint-ui` y `validate-harness.mjs` pasan (`exit 0`), pero **`npm test` falla (`exit 1`)** en `[HAR-002 CA-18]` por eliminación de `--test-concurrency=1` en `package.json:45` (ver Hallazgo `#1`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Alta | `HAR-002 CA-18` / `.github/workflows/ci.yml:64` | `package.json:45` | Ejecutar `npm test` o `node --test "tests/tools/*.test.mjs"` → falla `[HAR-002 CA-18] test:api ejecuta las sondas en serie` (`tests/tools/arnes.test.mjs:119-122`), `AssertionError`: `scripts.test:api` contiene `--test-isolation=none` pero perdió `--test-concurrency=1`. | `npm test` termina con `exit 1` (`128/129`, `61/62` en `tests/tools`) y romperá el job bloqueante `test-and-coverage` del CI (`.github/workflows/ci.yml:64`). Corrección mínima: mantener ambos flags (`--test-concurrency=1 --test-isolation=none`) en `package.json:45`. |
| 2 | Baja | Mantenibilidad / duplicación | `master/js/custom/profile/profile_controller.js:36-57` | Inspección comparada con `master/js/custom/access/register_controller.js:31-46` y `master/js/custom/access/reset_controller.js:32,35,87-105`. | Duplicación menor entre controladores del manejo de bloqueo `429 Retry-After` (`isBlocked`/`block`) y `show`/`showError` (dentro de `profile_controller.js` ambos formularios ya comparten helpers). No bloquea. |
| 3 | Baja | Ciclo de sesión / concurrencia | `master/js/modules/services/current_user.js:17-24` | Inspección de `fetch()` frente a `AuthSession.end()`. | La variable `inflight` no se limpia al recibir `session:ended`; si una llamada `GET /auth/me` quedara pendiente entre un cierre y un inicio inmediato sin recargar, `fetch()` reutilizaría esa promesa (mitigado en parte porque `AuthSession.setUser` ignora asignaciones cuando `!hasSession()`). No bloquea. |
| 4 | Baja | `RNF-3` (accesibilidad / ARIA) | `master/jade/views/pages/profile.jade:25-30,50-59` | Inspección de `aria-describedby` en `pf-first-name`, `pf-last-name`, `pw-current`, `pw-repeat` frente a `p#*-error(ng-if=...)`. | Cuando no hay error de validación, el `<p id="...-error">` no existe en el DOM por `ng-if`, dejando temporalmente una referencia `aria-describedby` sin nodo destino (convención heredada de `register.jade`). No bloquea. |

## Comandos ejecutados (literal)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git diff main...HEAD --name-only; Test-Path coverage/lcov.info; Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx\*\node_modules\eslint\bin\eslint.js" -ErrorAction SilentlyContinue; Get-Command gitleaks -ErrorAction SilentlyContinue -> exit 1 (último comando: gitleaks no instalado; 26 archivos en diff, coverage/lcov.info: False, eslint 10.15.0 en caché)
node tools/specs.mjs lint ACC-004 -> exit 0
node tools/specs.mjs legacy-scan --id ACC-004 -> exit 0
node tools/specs.mjs trace -> exit 0
node tools/validate-harness.mjs . -> exit 0
node tools/specs.mjs lint-ui -> exit 0
node tools/specs.mjs dod ACC-004 -> exit 1 (faltan informes de revisores y §10 antes del cierre; legacy-scan 0 y pruebas etiquetadas PASS)
npm test -> exit 1 (128/129 pasan; falla [HAR-002 CA-18] en tests/tools/arnes.test.mjs:119)
node --test "tests/tools/*.test.mjs" -> exit 1 (61/62 pasan; misma falla [HAR-002 CA-18])
npm run coverage:tools -> exit 0 (68/68; all files line 99.27 %, branch 93.94 %, funcs 94.12 %)
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\eslint-acc004.json" $files -> exit 1 (1 problema heredado en master/js/app.init.js:16)
node tools/lint-diff.mjs --report "$env:TEMP\eslint-acc004.json" --base main -> exit 0 (0 problemas en líneas cambiadas; 1 heredado informativo)
node tools/diff-coverage.mjs --lcov "$env:TEMP\empty-acc004.lcov" --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" --base main -> exit 1 (proyección: 215 líneas ejecutables en main...HEAD)
npm run coverage:diff -- --base main -> exit 1 (sin coverage/lcov.info en sandbox: 0/215)
npm audit --audit-level=high -> exit 1 (403 Forbidden - policy del sandbox bloquea POST a registry.npmjs.org)
git log -n 1 --oneline 3ef72095 -> exit 0 (3ef72095 fix(ACC-003): entradas de la verificación focalizada (D4))
git diff a92bbe54..f1a1a720 --name-only -> exit 0 (solo ACC-004-auth-profile.md y tests/api/auth-profile.api.test.mjs)
```

## Limitaciones y no verificado
- `npm run coverage:unit`, `npm run test:integration`, `npm run coverage:server`, `npm run coverage:merge` y `npm run coverage:diff -- --base main` (sobre LCOV real): **No ejecutado en sandbox** (ChromeHeadless y apertura de puertos locales no disponibles en el entorno sandbox; `coverage/lcov.info` no existe en el workspace). Se cita la verificación externa en contenedor Chromium headless sobre `a92bbe54` (código de producto y pruebas Karma/E2E sin cambios respecto a `f1a1a720`): `unit 257/257`, `SUITE=integration 32/32`, cobertura de líneas `99,5 %` (`current_user`, `top_navbar_controller` y `profile_controller` sin líneas sin cubrir).
- `npm run test:e2e`: **No ejecutado en sandbox** (requiere compilación Gulp/Bower, servidor local y Playwright). Se cita la verificación externa en contenedor sobre `a92bbe54`: `28/28` (`4` de ACC-004 + `ACC-001 CA-7`).
- `npm run test:api`: **No ejecutado en sandbox** (sin red al backend compartido; `.env` no leído por regla de seguridad). Se cita la verificación externa en Windows sobre la sonda: `node --test --test-reporter=spec tests/api/auth-profile.api.test.mjs` → `2/2` (`refresh trae user: true`; `contraseña actual incorrecta → HTTP 400 INCORRECT_PASSWORD`).
- `npm audit --audit-level=high` (raíz y `master/`): **No ejecutado con resultado en sandbox** (en raíz falló con `403 Forbidden` por bloqueo de red del sandbox; en `master/` no se ejecutó por la misma restricción). Se verificó manualmente en `git diff main...HEAD -- package.json` que no se modificaron `dependencies` ni `devDependencies`; la auditoría completa queda delegada al job informativo `security / npm-audit` del CI o ejecución en Windows.
- `gitleaks`: **No ejecutado en sandbox** (binario no instalado en el entorno). Mitigado con revisión manual exhaustiva de `git diff main...HEAD` (`0` secretos o credenciales expuestas) y sujeto al job `security / gitleaks` del CI.
