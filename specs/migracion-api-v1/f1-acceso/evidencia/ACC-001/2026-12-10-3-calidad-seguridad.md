# Informe calidad-seguridad — ACC-001 — 2026-12-10

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `a422023c`
- Rama / worktree: `feat/116-auth-session`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
FAIL

Motivo del rechazo: ESLint `10.15.0` filtrado con `tools/lint-diff.mjs` devuelve **`exit 1`** por **1 error `eqeqeq` en una línea modificada** (`master/js/modules/controllers/main.js:29`, `==` en lugar de `===`), lo que bloqueará el job `ci / lint` del Pull Request contra `main` (`.github/workflows/ci.yml:132-157`). Además, se detecta un hallazgo de severidad Media en el detector de compilación E2E (`tests/e2e/ensure-build.mjs:31` sigue exigiendo el artefacto eliminado `app/views/pages/login2.html`). En el plano de seguridad web, manejo de tokens (`ADR-0004`), single-flight, rotación estricta, `returnTo` interno, XSS/i18n y ausencia de secretos, la implementación es sólida.

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple con observaciones | `master/js/modules/services/auth_session.js:78-83`, `master/js/custom/access/login_controller.js:73-85`, `master/js/modules/config.js:32-36,74-76`. Verificado externamente en Karma (`179/179`, `auth_session.spec.js:42-52`, `login_controller.spec.js:40-46`) y E2E (`14/14`, `auth-session.e2e.mjs:18-27`). Observaciones: `tests/e2e/ensure-build.mjs:31` exige `login2.html` (H-2) y falta `tests/integration/auth-session/` citada en `T-2` (H-4). |
| CA-2 | Cumple | `master/js/modules/services/auth_interceptor.js:12-26`, `auth_session.js:15,29-31`, `config.js:497`. Verificado externamente en Karma (`auth_session.spec.js:54-62`). |
| CA-3 | Cumple | `auth_session.js:92-114`, `auth_interceptor.js:27-43`. Verificado externamente en Karma (`auth_session.spec.js:64-80`). |
| CA-4 | Cumple | `auth_interceptor.js:32-35`, `auth_session.js:65-76`. Verificado externamente en Karma (`auth_session.spec.js:82-95`). |
| CA-5 | Cumple | `auth_session.js:13,117-123`, `tokenStorage.js:30,57`. Verificado externamente en Karma con `jasmine.clock` (`auth_session.spec.js:97-127`). |
| CA-6 | Cumple con bloqueante de lint | `auth_session.js:126-129,177-193`, `master/js/modules/controllers/main.js:23-52`. Verificado externamente en Karma (`auth_session.spec.js:139-149,309-324`) y E2E (`auth-session.e2e.mjs:40-51`). Bloqueado en calidad/CI por `main.js:29` (`eqeqeq`, H-1). |
| CA-7 | Cumple | `auth_session.js:14,132-142`, `master/js/custom/access/logout_controller.js:12-20`. Verificado externamente en Karma (`auth_session.spec.js:151-171`, `login_controller.spec.js:134-140`) y E2E (`auth-session.e2e.mjs:53-63`). |
| CA-8 | Cumple | `auth_session.js:65-76,166-167,183-191`, `login_controller.js:80-81,96-99`. Verificado externamente en Karma (`auth_session.spec.js:129-137,302-307`, `login_controller.spec.js:48-52,121-132`) y E2E (`auth-session.e2e.mjs:65-78`). |
| CA-9 | Cumple | `login_controller.js:18,50-56,69-70`, `master/jade/views/pages/login.jade:9-10`, `master/i18n/{es,en,es_AR,pt_BR}.json`. Verificado externamente en Karma (`login_controller.spec.js:54-58,108-112`) y E2E (`auth-session.e2e.mjs:29-38`). |
| CA-10 | Cumple | `login_controller.js:37-48,57-63`, `login.jade:23,26`. Verificado externamente en Karma (`login_controller.spec.js:60-69`). |
| CA-11 | Cumple | `login_controller.js:37-48,64-68`, `login.jade:11,23,26`. Verificado externamente en Karma con `jasmine.clock` (`login_controller.spec.js:71-90`). |
| CA-12 | Cumple | `login_controller.js:54,87-92`, `login.jade:12-13`. Verificado externamente en Karma (`login_controller.spec.js:92-101`). |
| CA-13 | Cumple | `login_controller.js:18,52-55`, `master/i18n/{es,en,es_AR,pt_BR}.json`. Verificado externamente en Karma (`login_controller.spec.js:103-106`). |
| CA-14 | Cumple | Retirados `CLIENT_ID`/`CLIENT_SECRECT`/`Basic`/OAuth de `constant.js`, `authHttp.js`, `authResponseInterceptor.js`, `journeys_form_controller.js`, `resincTknRefresh.js` y eliminados `authRequestInterceptor.js`, `tokenManager.js`, `login2.jade`; `tools/specs.mjs:43,296-297` (`D2`). En sandbox: `node tools/specs.mjs legacy-scan --id ACC-001` (`exit 0`, `Total 0; bloqueantes 0`), `node --test tests/tools/auth-session.test.mjs ...` (`exit 0`), y `auth_response_interceptor.spec.js:24-41` en Karma externo. |
| CA-15 | Cumple | `tests/api/auth-session.api.test.mjs:20-37`. Verificado externamente por la persona (`npm run test:api` contra AWS por Tailscale -> `7/7`). |
| CA-16 | Cumple | `auth_session.js:38-39,159`, `tokenStorage.js:13-14,27-32` (`accessToken` solo en memoria). Verificado externamente en Karma (`auth_session.spec.js:173-181`). |
| CA-17 | Cumple | `auth_session.js:16,22,40,54,69,99,107`, `master/i18n/{es,en,es_AR,pt_BR}.json`. Verificado externamente en Karma (`auth_session.spec.js:183-200`, `login_controller.spec.js:114-119`). |
| CA-18 | Cumple | `auth_session.js:94,100-105,145-153` (lee `hanoitToken` en `localStorage`, reintenta una vez si otra pestaña rotó, cierra al borrarse vía `storage`). Verificado externamente en Karma (`auth_session.spec.js:202-233`). |
| CA-19 | Cumple | `auth_interceptor.js:17-26`, `auth_session.js:15,29-31`. Verificado externamente en Karma (`auth_session.spec.js:235-252`). |
| CA-20 | Cumple | `auth_session.js:41-45,50-57` (emite `session:ended` una sola vez vía `had` y `tenant:changed` si cambia `tenantId`). Verificado externamente en Karma (`auth_session.spec.js:254-279`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Alta | ESLint `eqeqeq` / job bloqueante `ci / lint` (`.github/workflows/ci.yml:132-157`, `eslint.config.mjs:29`) | `master/js/modules/controllers/main.js:29` | Ejecutar ESLint `v10.15.0` sobre los 23 archivos `.js`/`.mjs` cambiados en `main...HEAD` y filtrar con `node tools/lint-diff.mjs --report ... --base main`: devuelve `exit 1` con `master/js/modules/controllers/main.js:29  error  Expected '===' and instead saw '=='.  (eqeqeq)` en `$rootScope.locationChange.newState == '/access/login'`. | Bloquea el job `ci / lint` del PR contra `main` (requiere cambiar `==` por `===` en esa línea; los 40 errores heredados restantes en `main.js`, `journeys_form_controller.js` y `gulpfile.js` quedan informativos). |
| H-2 | Media | Coherencia de artefactos requeridos para build E2E (`D3`) | `tests/e2e/ensure-build.mjs:31` (y `tests/tools/ensure-build.test.mjs:47`) | `ACC-001` eliminó `master/jade/views/pages/login2.jade` y migró `config.js:34` a `app/views/pages/login.html`, pero `REQUIRED_OUTPUTS` en `tests/e2e/ensure-build.mjs:31` sigue exigiendo `'app/views/pages/login2.html'` (que hoy solo existe en disco como resto local de compilaciones anteriores: `Test-Path app/views/pages/login2.html -> True`). | En un checkout limpio sin restos previos en `app/`, `gulp build` no genera `app/views/pages/login2.html`, por lo que `needsBuild()` devolverá `true` permanentemente y forzará recompilación en cada ejecución de `npm run test:e2e`, además de no validar `'app/views/pages/login.html'`. (Actualizar también `tests/tools/ensure-build.test.mjs:47` requiere autorización en §3/§11). |
| H-3 | Baja | Margen de `coverage:diff` en `ci / test-and-coverage` (ADR-0005, `tests/helpers/sources.json`) | `master/js/modules/services/resincTknRefresh.js:6-10`; `master/js/modules/controllers/main.js:20,25,29,51`; `master/js/modules/config.js:34,75,497`; `master/js/modules/services/authResponseInterceptor.js:10` | En `git diff main...HEAD`, **3 archivos** con líneas ejecutables modificadas en `master/js/**` no están en `tests/helpers/sources.json` (`resincTknRefresh.js`: 5 líneas contables; `main.js`: 4; `config.js`: 3 → **12 líneas** contadas al 0 % por `tools/diff-coverage.mjs`). Además, `tests/unit/api-core/auth_response_interceptor.spec.js` no ejercita `interceptor.response()` (`authResponseInterceptor.js:10`, 1 línea). `tools/specs.mjs` sí cubre 5/5 líneas en `coverage/tools/lcov.info`. | Con los 6 archivos en `sources.json` (286 líneas contables brutas; ~175–200 líneas `DA:` estimadas por tasa Istanbul 62–70 % observada en `coverage/unit/lcov.info`) al ~100 % según la verificación externa Karma (`99,51 %` global), la cobertura proyectada en CI queda en torno a **93–94 %** (supera el 90 %, con margen ajustado). Añadir `resincTknRefresh.js` (sin dependencias) a `sources.json` y cubrir `authResponseInterceptor.response()` reduciría a 7 las líneas fuera de LCOV. |
| H-4 | Baja | Carrera menor `refresh` vs `logout`, superficie `/vendor/` de `vendor_extern`, y formalidades de spec | `master/js/modules/services/auth_session.js:85-114,132-142`; `master/gulpfile.js:326-338`; `specs/migracion-api-v1/f1-acceso/ACC-001-auth-session.md:156,197-219,231-232` | (a) Si un `refresh()` está en vuelo y se invoca `logout()` antes de que responda `200`, `store(response, false)` reescribiría sesión localmente tras `end('logout')`. (b) `vendor_extern` copia `**/*` (104 archivos) de 6 carpetas antiguas de `externModules/` (`alasql@0.1.9`, `jsPDF@1.1.239-git`, `ol3@3.7.0`, `fakerJS`, `json2html`, `openLayerSwitcher`) a `/vendor/`, incluyendo `fakerJS/index.html` y `fakerJS/ReadMe.md` no usados por `constants.js`. (c) Falta la carpeta `tests/integration/auth-session/` de `T-2` (§7), faltan `CA-19`/`CA-20` en la tabla §10, y `D2`/`D3` en §11 constan aún como `pendiente de aprobar`. | Riesgo operativo bajo (`externModules/` ya estaba versionado y `vendor_extern` solo expone estáticos; la carrera `refresh`/`logout` exige concurrencia exacta previa a la revocación), y documentación pendiente de cierre/aprobación humana en §10/§11. |

## Resumen por control de calidad y seguridad

### 1. Cobertura (diff, por archivo y global por separado)
- **Diff coverage y riesgo en `ci / test-and-coverage`**:
  - Los archivos `coverage/lcov.info` (`2026-11-30`) y `coverage/unit/lcov.info` (`2026-12-01`) en disco son anteriores a `ACC-001`, por lo que `npm run coverage:diff -- --base main` en local reporta `3.95% (12/304 líneas)` (`exit 1`, falso negativo por LCOV obsoleto) y `node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main ...` reporta `1.65% (5/303 líneas)` (`exit 1`, con `tools/specs.mjs` al **5/5 = 100 %**).
  - **Auditoría de `tests/helpers/sources.json` vs `master/js/**` modificados**:
    - En `sources.json` (**6 archivos**, **286** líneas contables en el diff): `login_controller.js` (70), `logout_controller.js` (14), `authResponseInterceptor.js` (9), `auth_interceptor.js` (29), `auth_session.js` (125), `tokenStorage.js` (39).
    - Fuera de `sources.json` (**3 archivos con líneas ejecutables**, **12** líneas contables al 0 % en `diff-coverage.mjs`): `config.js` (3: líneas `34, 75, 497`), `main.js` (4: líneas `20, 25, 29, 51`), `resincTknRefresh.js` (5: líneas `6-10`). `constant.js`, `authHttp.js` y `journeys_form_controller.js` suman `0` líneas ejecutables añadidas. `master/gulpfile.js` está excluido por el filtro `--exclude` del CI.
    - Citando la verificación externa en contenedor Chromium headless (`179/179 SUCCESS`, `99,51 %` líneas global; los 5 archivos principales al `100 %` líneas), el job `ci / test-and-coverage` proyecta superar el `90 %` (~`93–94 %` considerando la densidad de sentencias `DA:` de Istanbul), sujeto a confirmación del CI tras corregir H-1 (ver H-3).
- **Por archivo (`node tools/cov-files.mjs`)**: No aplicable como regularización; ejecutado sobre LCOV obsoleto (`exit 1`) solo para registro (`authResponseInterceptor.js` `14/26` antiguo; nuevos archivos ausentes en disco).
- **Cobertura global (informativa, separada del diff)**:
  - `coverage/tools/lcov.info` (generada en sandbox por `npm run coverage:tools`, `66/66`): **99.27 %** líneas, **93.92 %** ramas, **94.12 %** funciones (`tools/specs.mjs` **99.86 %** líneas).
  - Karma (`coverage:unit`, verificada externamente por la persona): **99,51 %** líneas (`179/179`).
  - `coverage/server/lcov.info` (en disco `2026-12-01`, no re-ejecutada; `server/` sin cambios en `ACC-001`): **90.09 %** líneas.

### 2. ESLint `10.15.0` y `tools/lint-diff.mjs`
- Ejecutado con el binario exacto `v10.15.0` de la caché local de `_npx` (sin usar `npx` por restricción de sandbox) sobre los 23 archivos `.js`/`.mjs` añadidos o modificados en `main...HEAD`, con reporte JSON en `$env:TEMP\acc001-eslint.json` (eliminado al terminar):
  - **20 archivos** con `0` errores y `0` advertencias.
  - `master/js/modules/controllers/main.js`: **1 error en línea cambiada** (`L29:90 eqeqeq`) + `19` heredados.
  - `master/js/custom/journeys/journeys_form_controller.js`: `0` en diff, `19` heredados.
  - `master/gulpfile.js`: `0` en diff, `2` heredados (`L21, L94 no-unused-vars`).
- `node tools/lint-diff.mjs --report "$env:TEMP\acc001-eslint.json" --base main` → **`exit 1`** (`1 problema(s) en líneas cambiadas; 40 heredado(s) en esos archivos (informativo).`).

### 3. `npm audit --audit-level=high` (raíz y `master/`)
- **No ejecutado**: prohibido ejecutar `npm audit` y sin acceso a red en sandbox. `ACC-001` no modifica `package.json` ni `package-lock.json` (ni en raíz ni en `master/`); queda cubierto por el job informativo `security / npm-audit` en CI (`.github/workflows/security.yml:43-66`).

### 4. Secretos en el diff (`gitleaks` y revisión manual)
- **`gitleaks`**: **No ejecutado** en sandbox según instrucciones del entorno; quedará validado por `security / gitleaks` al abrir el PR (`.github/workflows/security.yml:18-41`).
- **Revisión manual del diff** (`git diff main...HEAD`, excluyendo `evidencia/ACC-001/2026-12-10-implementador.md` y sin leer `.env`): **0 secretos expuestos** (sin tokens reales, `X-Api-Key`, contraseñas de `.env` ni credenciales en `tests/api/auth-session.api.test.mjs`, que solo lee `process.env.SDD_TEST_EMAIL`/`SDD_TEST_PASSWORD` y usa fixtures ficticios).

### 5. Revisión manual web, tokens, navegación y decisiones `D1`–`D3`
- **Almacenamiento de tokens (`ADR-0004`, `.agents/rules/seguridad.md`)**: `tokenStorage.js:13-14,27-32` guarda `accessToken` y `expiresAt` **exclusivamente en memoria**; solo el refresh token se persiste en `localStorage` bajo `hanoitToken`, y `resetToken()` limpia además `hanoitTokenExpiresDate`. Eliminados `CLIENT_ID`, `CLIENT_SECRECT` y cabeceras `Basic SEFOT0lULUFQUDoxMjM0NTY=` de `constant.js`, `authHttp.js`, `authRequestInterceptor.js`, `tokenManager.js` y `journeys_form_controller.js`.
- **Renovación única, rotación y fuga de `Authorization`**: `auth_interceptor.js:12-26` solo adjunta `Bearer` si `url.indexOf('/api/v1/') === 0` (`apiConfig.baseUrl + '/'`), eliminando cualquier cabecera previa y excluyendo orígenes externos y todas las rutas públicas de `/api/v1/auth/*` (`auth_session.js:15`). `refresh()` comparte `inflight`, relee `localStorage` antes y tras `401` si otra pestaña rotó el token, distingue `replaced` vs `expired` con `activeInTab` y reintenta un máximo de una vez (`config.authRetried`).
- **Guarda de navegación y `returnTo`**: `config.js` mantiene todas las rutas protegidas bajo el prefijo `app.*` y `$urlRouterProvider.otherwise('/access/login')`. La guarda en `auth_session.js:178-192` solo actúa sobre estados `app.*` y `setReturnTo` / `consumeReturnTo` / `login_controller.js:80-81` únicamente redirigen mediante `$state.go(target.name, target.params)` (sin URLs externas ni parámetros de query -> sin open redirect).
- **XSS, `data-*` y accesibilidad**: `login.jade` usa exclusivamente interpolación `{{ ... | translate:... }}` (sin `ng-bind-html`, sin `$sce.trustAsHtml`, sin atributos `data-*` de Bootstrap al retirarse `button-loading`); `account.loading || isBlocked() || loginForm.$invalid` bloquea el doble envío. Etiquetas `<label for="login-email|login-password">`, `autocomplete="username|current-password"`, `role="alert"` y `aria-live="polite"` presentes. Celdas CSV/XLSX y `console.log` con datos sensibles: `0` introducidos en el diff (observación en `D3` sobre `alasql_xlsx` heredado en `/vendor/`, sin llamadas en `ACC-001`).
- **Decisiones `D1`, `D2`, `D3` (§11)**: `D1` aprobada (`2026-12-10`); `D2` (`LEGACY_FILES` asignando `server/legacy-satellizer.js` —ya desactivado por defecto tras `LEGACY_SATELLIZER=1` en `server/server.js:20`— a `CIE-001`, retirada de social login/`button-loading`) y `D3` (`vendor_extern` copiando 6 carpetas de `externModules/**`, ajuste en `main.js` y `ensure-build.mjs`) son coherentes con el alcance técnico salvo H-2 y H-4(b), y constan aún como `pendiente de aprobar` en §11.

### 6. Pruebas, arnés y calidad de código
- `node --test tests/tools/auth-session.test.mjs tests/tools/vendor-bootstrap.test.mjs tests/tools/i18n.test.mjs tools/test/specs.test.mjs`: **46/46** (`exit 0`); paridad i18n de `access.login.*` y `access.session.*` verificada en `es`, `en`, `es_AR` y `pt_BR`.
- `tests/unit/auth-session/`, `tests/unit/api-core/auth_response_interceptor.spec.js`, `tests/e2e/auth-session.e2e.mjs`, `tests/api/auth-session.api.test.mjs`: `0` `fit`/`xit`/`fdescribe`/`xdescribe`/`.only`/`.skip` y `0` `coverage ignore`; todas etiquetadas con `[ACC-001 CA-n]` y aserciones reales.
- `validate-harness.mjs .`, `specs.mjs lint ACC-001`, `specs.mjs trace` y `specs.mjs legacy-scan --id ACC-001`: todos `exit 0`.

### 7. Verificación externa citada (persona en Windows, 2026-12-10 — no repetida en sandbox)
- `npm test` → **`126/126`** (`126 pass, 0 fail`).
- `npm run test:e2e` → **`14/14`** (`14 pass, 0 fail`).
- `npm run test:api` contra el backend de AWS por Tailscale → **`7/7`** (incluye `[ACC-001 CA-15]`).
- Karma en contenedor Chromium headless → **`179/179 SUCCESS`** y `COVERAGE=1 karma` → líneas **`99,51 %`** (`auth_session.js`, `auth_interceptor.js`, `tokenStorage.js`, `login_controller.js`, `logout_controller.js` al **`100 %`** líneas).

## Comandos ejecutados (literal)
```
git status --short -> exit 0 (vacío al inicio y al final)
git diff --name-status main...HEAD -> exit 0 (33 archivos en diff: A/M/D; más evidencia del implementador no leída)
npm run coverage:tools -> exit 0 (66 pass, 0 fail; all files: 99.27 % line, 93.92 % branch, 94.12 % funcs)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" -> exit 1 (1.65%: 5/303 líneas; tools/specs.mjs 5/5)
npm run coverage:diff -- --base main -> exit 1 (3.95%: 12/304 líneas sobre coverage/lcov.info obsoleto del 2026-11-30)
node tools/cov-files.mjs master/js/custom/access/login_controller.js master/js/custom/access/logout_controller.js master/js/modules/services/authResponseInterceptor.js master/js/modules/services/auth_interceptor.js master/js/modules/services/auth_session.js master/js/modules/services/tokenStorage.js tools/specs.mjs -> exit 1 (sobre LCOV obsoleto del 2026-11-30)
node --test tests/tools/auth-session.test.mjs tests/tools/vendor-bootstrap.test.mjs tests/tools/i18n.test.mjs tools/test/specs.test.mjs -> exit 0 (46 pass, 0 fail)
node tools/specs.mjs lint ACC-001 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs trace -> exit 0 (Legacy: 112 elementos (0 cerrados). Endpoints: 129 en alcance (1 cerrados)... Trazabilidad: OK)
node tools/specs.mjs legacy-scan --id ACC-001 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
$eslint = 'C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js'; $files = @(git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'); node $eslint -f json -o "$env:TEMP\acc001-eslint.json" @files; node tools/lint-diff.mjs --report "$env:TEMP\acc001-eslint.json" --base main -> ESLint exit 1; lint-diff exit 1 (1 problema en diff: main.js:29 eqeqeq; 40 heredados)
Remove-Item "$env:TEMP\acc001-eslint.json" -Force -ErrorAction SilentlyContinue; git status --short -> exit 0 (vacío)
```

## Limitaciones y no verificado
- **Karma (`coverage:unit`, `test:integration`), E2E (`test:e2e`), `test:server`, `test:api` y `npm test` completo**: No ejecutados en el sandbox por restricciones de navegador/puertos/red y por reglas operativas; los resultados de `npm test`, `test:e2e`, `test:api` y Karma se citan de la verificación externa de la persona en Windows (`2026-12-10`). El cálculo exacto de `coverage:diff` en `ci / test-and-coverage` sobre el LCOV generado en `a422023c` (o tras el fix de H-1) queda pendiente del run de CI al abrir el PR.
- **`npm audit --audit-level=high` (raíz y `master/`), `npx` y `gitleaks`**: No ejecutados en el sandbox por falta de red y por exclusión operativa; quedan pendientes de los jobs `security / npm-audit` y `security / gitleaks` en CI al abrir el PR (`gitleaks` sustituido manualmente sobre el diff).
- **Lectura omitida**: No se leyeron `specs/migracion-api-v1/f1-acceso/evidencia/ACC-001/2026-12-10-implementador.md` ni `.env`, conforme a las instrucciones de independencia y seguridad operativa.
- **Independencia de modelo**: La sesión principal usa `Gemini 4 Carbon` y este subagente ejecuta en tier `pro` (`Gemini Pro`, misma familia Gemini por decisión HAR-002 D7).
