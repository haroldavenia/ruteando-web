# Informe calidad-seguridad — ACC-002 — 2026-12-11

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `53e23aac`
- Rama / worktree: `feat/124-auth-register`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS

Resumen: ESLint `10.15.0` filtrado con `tools/lint-diff.mjs` devuelve **`exit 0`** (`0` problemas en líneas cambiadas y `0` heredados en los 13 archivos `.js`/`.mjs` modificados o añadidos). Los controles de seguridad web (`ADR-0004`, prevención de enumeración `RF-7`, retirada del token de un solo uso de la URL con `{ location: 'replace' }`, ausencia de open redirect, XSS, `data-*` y secretos), el contrato `RegisterRequest` y el arnés (`specs.mjs lint/trace/legacy-scan`, `validate-harness.mjs`, `tests/tools/*`) cumplen sin hallazgos Críticos, Altos ni Medios. Con los 5 archivos JS migrados en `tests/helpers/sources.json` al `100 %` en la verificación externa de Karma (`99,48 %` global) frente a `7` líneas ejecutables fuera de LCOV (`config.js` y `authHttp.js`), `coverage:diff` proyecta ~`95 %` en `ci / test-and-coverage` (holgadamente sobre el `90 %`), pendiente únicamente de la ejecución de CI y de los jobs `security / npm-audit` y `security / gitleaks` al abrir el PR. Se registran 3 observaciones de severidad Baja (`H-1`–`H-3`).

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/auth_account.js:22-32,47`, `master/js/custom/access/register_controller.js:48-73`, `master/jade/views/pages/register.jade:7-106`. Verificado externamente en Karma (`auth_register.spec.js:37-59,139-148`, `register.contract.spec.js:23-32`) y E2E (`auth-register.e2e.mjs:19-28`, `20/20`). |
| CA-2 | Cumple | `auth_account.js:11`, `register_controller.js:32,41-42`, `register.jade:88-95`. Verificado externamente en Karma (`auth_register.spec.js:61-83`). |
| CA-3 | Cumple | `auth_account.js:34-40`, `register_controller.js:75-83`, `register.jade:104-105`. Verificado externamente en Karma (`auth_register.spec.js:150-162`) y E2E (`auth-register.e2e.mjs:30-38`). |
| CA-4 | Cumple | `verify_controller.js:16,24-31,61`, `master/js/modules/services/auth_session.js:93-97,189`, `master/js/modules/services/authHttp.js:1-28`, `master/js/modules/config.js:49-53`. Verificado externamente en Karma (`auth_register.spec.js:181-193,223-232`, `register.contract.spec.js:52-61`) y E2E (`auth-register.e2e.mjs:54-58`). |
| CA-5 | Cumple | `master/js/modules/config.js:17-19` (`$urlRouterProvider.when('/access/activate/:token', ...)` con `encodeURIComponent($match.token)`), eliminados `activate.jade`, `register_two.jade`, `activate_controller.js` y `path.signup` (`constant.js`); `legacy-scan --id ACC-002` → `exit 0`. Verificado externamente en E2E (`auth-register.e2e.mjs:60-64`). |
| CA-6 | Cumple | `register_controller.js:63-64`, `register.jade:81-83` (`ui-sref="access.recovery"`). Verificado externamente en Karma (`auth_register.spec.js:115-123`, `register.contract.spec.js:43-50`). |
| CA-7 | Cumple | `verify_controller.js:16-18,33-45,48-59`, `master/jade/views/pages/access/verify.jade:10-17`. Verificado externamente en Karma (`auth_register.spec.js:195-221`) y E2E (`auth-register.e2e.mjs:72-83`). |
| CA-8 | Cumple | `auth_account.js:13,16,44-45`, `register_controller.js:33,38-40,43`, `register.jade:18-31,58-66,84-87`. Verificado externamente en Karma (`auth_register.spec.js:85-99`) y E2E (`auth-register.e2e.mjs:21`). |
| CA-9 | Cumple | `register_controller.js:53-60` (`tenant.name`, `trial.endsAt` convertido a `Date` local, sin `$state.go`), `register.jade:100-106` (`sent.trialEndsAt \| date:'mediumDate'`). Verificado externamente en Karma (`auth_register.spec.js:101-113`, `register.contract.spec.js:23-32`). |
| CA-10 | Cumple | `server/app.js:13-28` (`EMAIL_REDIRECTS['/verify-email'] = '/#/access/verify'` con `encodeURIComponent(token)`). Verificado externamente en E2E (`auth-register.e2e.mjs:66-70`). |
| CA-11 | Cumple | `master/js/modules/services/error_messages.js:18`, `master/i18n/{es,en,es_AR,pt_BR}.json` (`errors.code.PASSWORD_POLICY_VIOLATION`), `register_controller.js:65-66`. En sandbox: `tests/tools/i18n.test.mjs` (`exit 0`). Verificado externamente en Karma (`auth_register.spec.js:125-137`, `register.contract.spec.js:34-41`). |
| CA-12 | Cumple | `auth_account.js:34-40`, `register_controller.js:78-79`, `verify_controller.js:51-52`, `master/js/custom/access/login_controller.js:100-101`. Verificado externamente en Karma (`auth_register.spec.js:164-171,201-205`, `login_controller.spec.js:125-131`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Baja | Calidad de validación / UX bajo `novalidate` + `type="email"` | `master/jade/views/pages/access/verify.jade:11-15`; `master/js/custom/access/verify_controller.js:48-49`; `master/jade/views/pages/register.jade:10,80`; `master/js/custom/access/register_controller.js:39` | En AngularJS 1.3 con `<form novalidate="">` e `<input type="email">`, si se escribe una cadena sin formato de correo (p. ej. `ana`), el parser de `ngModel` deja `$scope.resendEmail` o `$scope.form.email` en `undefined`. En `verify.jade` (cuyo botón no tiene `ng-disabled` por validez del form) pulsar «Enviar un enlace nuevo» retorna en `!String($scope.resendEmail \|\| '').trim()` sin aviso visible; en `register.jade` muestra `REQUIRED` («Campo obligatorio.») aunque el campo tenga texto inválido. | No compromete la seguridad ni permite peticiones inválidas al backend (ambos bloquean el envío), pero dificulta que la persona usuaria distinga correo ausente de correo mal formado cuando `novalidate` suprime el aviso nativo del navegador. |
| H-2 | Baja | Cobertura de ramas secundarias en unitarias y clave i18n legacy residual | `master/js/custom/access/register_controller.js:76,85`; `master/i18n/es.json:139`; `master/i18n/en.json:139` | En `tests/unit/auth-register/auth_register.spec.js` no se invoca `$scope.cancel()` (`L85`, aunque la línea se marca hit al instanciar el controlador por ser expresión de una línea) ni la guarda de doble clic en `$scope.resend()` (`L76`, `if ($scope.resending \|\| !$scope.sent)`). Adicionalmente, `master/i18n/{es,en}.json:139` conservan el bloque legacy `"registerTwo"` tras eliminar `register_two.jade` (sin impacto funcional). | Riesgo despreciable en cobertura (`register_controller.js` reporta `100 %` de líneas en Karma) y limpieza menor diferible. |
| H-3 | Baja | Formalidades de spec para cierre (`dod` y firmas §11) | `specs/migracion-api-v1/f1-acceso/ACC-002-auth-register.md:161-175,185,187` | La tabla §10 (`10. Trazabilidad`) lista filas de `CA-1` a `CA-10` y omite filas para `CA-11` y `CA-12` (añadidos en `D1`); `tools/specs.mjs:284-285` exigirá una fila por cada CA al ejecutar `dod`. Además, `D1` y `D2` en §11 constan aún como `Harold Avenia (pendiente de aprobar)`. | No bloquea calidad/seguridad del código, pero debe completarse antes de cerrar la historia con `node tools/specs.mjs dod ACC-002`. |

## Resumen por control de calidad y seguridad

### 1. Cobertura (diff, por archivo y global por separado)
- **Diff coverage y auditoría de `tests/helpers/sources.json`**:
  - El archivo `coverage/lcov.info` en disco data de `2026-11-30` (anterior a `ACC-002`), por lo que `npm run coverage:diff -- --base main` en el sandbox devuelve `exit 1` con `0% (0/154 líneas)` (todos los archivos de `ACC-002` aparecen con `En LCOV: no` o sin instrumentación reciente).
  - Auditoría de los **9 archivos** de `master/js/**` modificados o añadidos en `main...HEAD` (sin contar `activate_controller.js`, eliminado y excluido por `--diff-filter=d`):
    - **En `tests/helpers/sources.json`** (**5 archivos** con líneas contables en el diff = **147** líneas; más `error_messages.js:18`, línea de literal en array `KNOWN` sin `DA:` ejecutable):
      - `master/js/modules/services/auth_account.js`: **33** líneas contables (`100 %` en Karma externo).
      - `master/js/custom/access/register_controller.js`: **61** líneas contables (`100 %` en Karma externo).
      - `master/js/custom/access/verify_controller.js`: **47** líneas contables (`100 %` en Karma externo).
      - `master/js/modules/services/auth_session.js`: **5** líneas contables (`L93-96, L189`, cubiertas en `auth_register.spec.js:182` y `register.contract.spec.js:57`).
      - `master/js/custom/access/login_controller.js`: **1** línea contable (`L101`, cubierta en `login_controller.spec.js:125-131`).
    - **Fuera de `tests/helpers/sources.json`** (**7** líneas contables al `0 %` en `tools/diff-coverage.mjs`):
      - `master/js/modules/config.js`: **6** líneas contables (`L17-18, L49-52`).
      - `master/js/modules/services/authHttp.js`: **1** línea contable (`L13`).
      - `master/js/custom/config/constant.js`: **0** líneas añadidas (solo 1 línea eliminada).
    - Los archivos bajo `tests/` quedan excluidos del denominador por `--exclude`.
  - **Proyección para `ci / test-and-coverage`**: con `147` líneas en `sources.json` al `100 %` (verificación externa Karma) frente a `7` líneas fuera de LCOV, la cobertura proyectada del diff es `147/154 ≈ 95,45 %` (manteniéndose ~`94–95 %` según las sentencias `DA:` generadas por Istanbul), por encima del umbral de `90 %`. Queda pendiente de confirmación por el job `ci / test-and-coverage` del PR.
- **Cobertura por archivo (`node tools/cov-files.mjs`)**: No ejecutado como regularización (no es regularización y `coverage/unit/lcov.info` en disco es del `2026-12-01`, anterior a `ACC-002`).
- **Cobertura global (informativa, separada del diff)**:
  - `npm run coverage:tools` (ejecutado en sandbox, `68/68` pass): **99.27 %** líneas, **93.94 %** ramas, **94.12 %** funciones (`tools/specs.mjs` **99.86 %** líneas).
  - Karma (`coverage:unit`, verificada externamente por la persona en contenedor Chromium headless): **`unit 212/212`**, **`SUITE=integration 26/26`**, cobertura global de líneas **`99,48 %`** (`auth_account.js`, `register_controller.js`, `verify_controller.js` al **`100 %`**).

### 2. ESLint `10.15.0` y `tools/lint-diff.mjs`
- Ejecutado con el binario local `eslint.js` `v10.15.0` de `$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js` sobre los **13 archivos** `.js`/`.mjs` añadidos o modificados en `main...HEAD` (`master/js/custom/access/{login_controller,register_controller,verify_controller}.js`, `master/js/custom/config/constant.js`, `master/js/modules/config.js`, `master/js/modules/services/{authHttp,auth_account,auth_session,error_messages}.js`, `tests/e2e/auth-register.e2e.mjs`, `tests/integration/auth-register/register.contract.spec.js`, `tests/unit/auth-register/auth_register.spec.js`, `tests/unit/auth-session/login_controller.spec.js`) con salida en `$env:TEMP\acc002-eslint.json` (eliminado al finalizar) → **`exit 0`**.
- `node tools/lint-diff.mjs --report "$env:TEMP\acc002-eslint.json" --base main` → **`exit 0`** (`Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).`).

### 3. `npm audit --audit-level=high` (raíz y `master/`)
- **No ejecutado**: prohibido ejecutar `npm audit` y sin red en el sandbox. `ACC-002` no modifica `package.json` ni `package-lock.json` en raíz ni en `master/`; queda delegado al job informativo `security / npm-audit` del CI al abrir el PR (`.github/workflows/security.yml:43-66`).

### 4. Secretos en el diff (`gitleaks` y revisión manual)
- **`gitleaks`**: **No ejecutado** en sandbox por restricción operativa; queda cubierto por el job `security / gitleaks` al abrir el PR (`.github/workflows/security.yml:18-41`).
- **Revisión manual del diff** (`git diff main...HEAD` sobre todos los archivos cambiados, excluyendo `evidencia/ACC-002/2026-12-10-implementador.md` y sin leer `.env`): **0 secretos expuestos** (sin tokens reales, `X-Api-Key`, contraseñas de `.env` ni credenciales; las pruebas solo emplean valores ficticios como `Abcdefghijklmno1!`, `SeguraClave2026!x`, `acceso-ficticio`, `refresco-verificado`).

### 5. Revisión manual web y seguridad (`seguridad.md`, `ADR-0004`, `RF-7`)
- **Contrato `RegisterRequest` y validación**:
  - `auth_account.js:11-32` valida la política exacta (`PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{16,}$/`), teléfono E.164 (`PHONE = /^\+[1-9]\d{9,14}$/`), normaliza `email` (`trim().toLowerCase()`), preserva `password` sin recortar espacios, envía los 6 campos obligatorios (`email`, `password`, `firstName`, `lastName`, `tenantName`, `country`) y solo incluye los opcionales (`phone`, `timezone`, `companySize`, `industry`, `trialPlan`) cuando tienen valor no vacío.
  - `register.jade` define atributos `autocomplete` apropiados: `organization` (`#su-tenant`), `given-name` (`#su-first`), `family-name` (`#su-last`), `email` (`#su-email`), `tel` (`#su-phone`), `new-password` (`#su-password`, `#su-password2`); `verify.jade` usa `autocomplete="email"` (`#verify-email`).
- **Prevención de enumeración de cuentas (`RF-7` / `CA-12`)**:
  - `auth_account.js:34-40` trata el `404` de `POST /auth/resend-verification` igual que un `200`, de modo que tanto `RegisterController.resend()` (`register_controller.js:78-79`) como `VerifyController.resend()` (`verify_controller.js:51-52`) muestran el aviso neutro `access.signup.RESEND_OK`.
  - `login_controller.js:100-101` trata el `404` de `/auth/resend-verification` devolviendo el mismo aviso neutro `access.login.RESEND_OK` que con `200`.
  - Ningún controlador pinta `error.message` crudo del backend; todos los errores se traducen por código (`ErrorMessages.resolve` / claves `access.signup.errors.*` / `access.verify.*`).
- **Token de verificación en URL, `AuthSession.adopt` y `AuthSession.isPublic`**:
  - `verify_controller.js:24-31,61` ejecuta `AuthAccount.verify(token)` una sola vez (bloquea reintentos mientras `status === 'pending' || status === 'done'`), abre sesión con `AuthSession.adopt(response)` (`auth_session.js:93-97`: incrementa `epoch`, limpia `inflight` y reutiliza `store(response, true)` manteniendo `accessToken` solo en memoria y `refreshToken` en `localStorage['hanoitToken']` conforme a `ADR-0004`), y navega con `$state.go('app.home', {}, { location: 'replace' })`, retirando `?token=...` de la barra de direcciones y del historial antes de entrar a `app.*` (evitando fugas por `Referer` hacia orígenes externos como los tiles OSM).
  - `auth_session.js:15,32-34` incluye `register`, `verify-email` y `resend-verification` en `PUBLIC`, por lo que `authInterceptor.request` (`auth_interceptor.js:20-21`) elimina cualquier `Authorization` previo y no adjunta `Bearer`.
- **Redirección de `#/access/activate/:token` y `/verify-email?token=`**:
  - `config.js:17-19` redirige internamente `/access/activate/:token` a `'/access/verify?token=' + encodeURIComponent($match.token)` (ruta interna fija + codificación de parámetro: sin open redirect ni inyección de parámetros).
  - `server/app.js:13-28` redirige `GET /verify-email` únicamente a la ruta allowlisted `/#/access/verify` con `encodeURIComponent(token)` sobre el primer string no vacío.
- **XSS, `data-*`, accesibilidad, CSV/XLSX, logs y decisiones `D1`/`D2`**:
  - `register.jade` y `verify.jade`: `0` usos de `ng-bind-html`, `$sce.trustAsHtml`, atributos `data-*` de Bootstrap (`data-loading-text`, `data-reset-text`, `data-title`, `data-content`), `console.log` o exportaciones CSV/XLSX. Todo texto dinámico (`sent.email`, `sent.tenantName`, fechas, alertas) se interpola como texto vía `{{ ... | translate:... }}` (`ng-class` solo recibe tipos fijos locales `'success'|'danger'|'warning'`).
  - Accesibilidad (`RNF-3`): todos los `<input>`/`<select>` tienen `<label for="...">` emparejado, `#su-password` enlaza `aria-describedby="su-password-rule"`, estados y errores se comunican en texto (`role="alert"`, `aria-live="polite"`, `role="status"`, `p.help-block`).
  - Decisiones `D1` y `D2` (§11): ambas son coherentes con el alcance y la arquitectura (retirada de `path.signup` de `constant.js` para cerrar `legacy-scan`, sin cambios necesarios en `mock-api`, eliminación de `ng-controller` duplicado en `register.jade`), pendientes de firma humana (H-3).

### 6. Pruebas, arnés y calidad de código
- `node --test tests/tools/i18n.test.mjs tests/tools/ensure-build.test.mjs tests/tools/vendor-bootstrap.test.mjs`: **`15/15 pass`** (`exit 0`). Adicionalmente se verificó paridad completa de las 42 claves nuevas de `access.signup.*` y `access.verify.*` en `es`, `en`, `es_AR` y `pt_BR` (`0` claves faltantes o sobrantes).
- `tests/unit/auth-register/auth_register.spec.js` (`16` pruebas), `tests/integration/auth-register/register.contract.spec.js` (`4` pruebas / `5` etiquetas), `tests/e2e/auth-register.e2e.mjs` (`6` pruebas) y `tests/unit/auth-session/login_controller.spec.js` (`+1` prueba): `0` `fit`/`fdescribe`/`xit`/`xdescribe`/`.only`/`.skip` y `0` `coverage ignore`; todas etiquetadas `[ACC-002 CA-n]` con aserciones reales.
- `node tools/specs.mjs lint ACC-002` (`PASS`), `node tools/specs.mjs trace` (`Trazabilidad: OK`), `node tools/specs.mjs legacy-scan --id ACC-002` (`Total 0; bloqueantes 0`) y `node tools/validate-harness.mjs .` (`✔ Configuración de Antigravity válida`): todos **`exit 0`**.
- Calidad/complejidad: funciones pequeñas y modulares en `AuthAccount`, `RegisterController` y `VerifyController`, sin duplicación relevante (mantener `ApiClient.post` en `LoginController.resendVerification` evita acoplar `ACC-001` a `AuthAccount`).

### 7. Verificación externa citada (persona en Windows, 2026-12-11 — no repetida en sandbox)
- `npm test` → verde.
- `npm run test:e2e` → **`20/20`** (`20 pass, 0 fail`; `reports/junit-e2e.xml` del `2026-12-11 09:58`).
- Karma en contenedor Chromium headless → **`unit 212/212`**, **`SUITE=integration 26/26`**, cobertura global de líneas **`99,48 %`** (`auth_account.js`, `register_controller.js` y `verify_controller.js` al **`100 %`**).

## Comandos ejecutados (literal)
```
git status --short -> exit 0 (vacío al inicio y al final)
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD -> exit 0 (feat/124-auth-register / 53e23aac2283fee5a7fd3456da9ba58c8ac7a05e)
git diff --name-status main...HEAD -> exit 0 (26 archivos en diff: A/M/D)
$eslint = "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js"; node $eslint --version; $files = @(git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'); node $eslint -f json -o "$env:TEMP\acc002-eslint.json" @files; node tools/lint-diff.mjs --report "$env:TEMP\acc002-eslint.json" --base main -> eslint v10.15.0 exit 0; lint-diff exit 0 (Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).)
npm run coverage:tools -> exit 0 (68 pass, 0 fail; all files: 99.27 % line, 93.94 % branch, 94.12 % funcs)
npm run coverage:diff -- --base main -> exit 1 (0% 0/154 líneas sobre coverage/lcov.info obsoleto del 2026-11-30)
node --test tests/tools/i18n.test.mjs tests/tools/ensure-build.test.mjs tests/tools/vendor-bootstrap.test.mjs -> exit 0 (15 pass, 0 fail)
node tools/specs.mjs lint ACC-002 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs trace -> exit 0 (Legacy: 112 elementos (5 cerrados). Endpoints: 129 en alcance (4 cerrados), 6 fuera de alcance, 8 retirados por el backend. / Trazabilidad: OK)
node tools/specs.mjs legacy-scan --id ACC-002 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node "$env:TEMP\check-i18n.cjs" -> exit 0 (signup+verify keys: 42; paridad es/en/es_AR/pt_BR verificada)
Remove-Item "$env:TEMP\acc002-eslint.json", "$env:TEMP\check-i18n.cjs" -Force -ErrorAction SilentlyContinue; Test-Path "$env:TEMP\acc002-eslint.json"; Test-Path "$env:TEMP\check-i18n.cjs"; git status --short -> exit 0 (False, False, árbol de trabajo limpio)
```

## Limitaciones y no verificado
- **Karma (`coverage:unit`, `test:integration`), E2E (`test:e2e`), `test:server`, `test:api` y `npm test` completo**: No ejecutados en el sandbox por restricciones de navegador/puertos/red y reglas operativas; `npm test`, `test:e2e` (`20/20`) y Karma (`unit 212/212`, `integration 26/26`, `99,48 %` líneas) se citan de la verificación externa de la persona (`2026-12-11`). El cálculo exacto de `coverage:diff` sobre el LCOV generado en `53e23aac` queda pendiente del job `ci / test-and-coverage` al abrir el PR.
- **`npm audit --audit-level=high` (raíz y `master/`), `npx` y `gitleaks`**: No ejecutados en el sandbox por falta de red y exclusión operativa; quedan pendientes de los jobs `security / npm-audit` y `security / gitleaks` del CI al abrir el PR (`gitleaks` sustituido por revisión manual del diff).
- **`node tools/cov-files.mjs`**: No ejecutado porque `ACC-002` no es una regularización y `coverage/unit/lcov.info` en disco es previo a `ACC-002`.
- **Lectura omitida**: No se leyeron `specs/migracion-api-v1/f1-acceso/evidencia/ACC-002/2026-12-10-implementador.md` ni `.env`, conforme a las instrucciones de independencia y seguridad operativa.
- **Independencia de modelo**: La sesión principal usa `Gemini 4 Carbon` y este subagente ejecuta en tier `pro` (`Gemini Pro`, misma familia Gemini según HAR-002 D7).
