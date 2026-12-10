# Informe calidad-seguridad (verificación focalizada) — ACC-001 — 2026-12-10

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente pro, Antigravity)
- Commit evaluado: `9fbf0e4a`
- Rama / worktree: `feat/116-auth-session`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

Veredicto focalizado: APROBADO

## Verificación focalizada 9fbf0e4a

| Hallazgo (ciclo 1) | Severidad | Estado en `9fbf0e4a` | Verificación / Evidencia |
| --- | --- | --- | --- |
| **H-1** (`eqeqeq` en `master/js/modules/controllers/main.js:29`) | Alta | **Cerrado** | `main.js:29-41` simplifica `gestionarFlowResync()` usando `===` y elimina `cleanStateToGo`. ESLint `v10.15.0` sobre los **25** archivos `.js`/`.mjs` en `main...HEAD` (incluido `tests/integration/auth-session/auth.contract.spec.js`) + `node tools/lint-diff.mjs --report ... --base main` devuelve **`exit 0`**: `Lint del diff: 0 problema(s) en líneas cambiadas; 32 heredado(s) en esos archivos (informativo).` (`0` errores en 22 archivos, incluido `auth.contract.spec.js`). |
| **H-2** (`tests/e2e/ensure-build.mjs:31` exigía `app/views/pages/login2.html`) | Media | **Cerrado** | `tests/e2e/ensure-build.mjs:31` sustituye `'app/views/pages/login2.html'` por `'app/views/pages/login.html'` (y `tests/tools/ensure-build.test.mjs:47`, autorizado en §3 `D4`, verifica `'app/views/pages/login.html'` y `'vendor/openLayer3/ol-debug.js'`). `node --test tests/tools/ensure-build.test.mjs ...` → **`50/50 pass`** (`exit 0`); verificación externa `npm run test:e2e` → **`14/14`**. |
| **H-3** (margen de `coverage:diff` en CI y archivos fuera de `sources.json`) | Baja | **Cerrado** | `tests/helpers/sources.json:12` añade `master/js/modules/services/resincTknRefresh.js`, cubierto por `[ACC-001 CA-14]` en `tests/unit/auth-session/auth_session.spec.js:369-376`; `tests/unit/api-core/auth_response_interceptor.spec.js:49` cubre `interceptor.response('ok')` (`authResponseInterceptor.js:10`); `main.js` reduce líneas modificadas fuera de `sources.json`. Verificación externa Karma en contenedor Chromium headless: **`unit 195/195`**, **`SUITE=integration 22/22`**, cobertura global de líneas **`99,53 %`**. |
| **H-4** (carrera `refresh`/`logout`, `vendor_extern`, `T-2`, §10 `CA-19`/`CA-20`, `D2`/`D3`) | Baja | **Cerrado** | (a) `master/js/modules/services/auth_session.js:27,55,85,92-109` introduce la generación `epoch` y `revoke()` vía `POST /auth/logout` si un `refresh` responde tras `logout()` o un nuevo `login()` (`auth_session.spec.js:282-307`). (b) `master/gulpfile.js:334` restringe `vendor_extern` a `**/*.{js,css}`. (c) Existe `tests/integration/auth-session/auth.contract.spec.js` (`T-2`, 3 pruebas `[ACC-001 CA-1/CA-3/CA-7]` con fixtures reales y 0 errores ESLint), §10 incluye `CA-19` y `CA-20` (`ACC-001-auth-session.md:220-221`), y `D2`/`D3` figuran aprobadas por `Harold Avenia (2026-12-10)` (§11 líneas 234-235). |

### Revisión focalizada adicional sobre las correcciones (máximo 2 entradas)

1. **Concurrencia, `epoch` y manejo de errores en `auth_session.js` y `auth_interceptor.js`** (`auth_session.js:99-136`, `auth_interceptor.js:32-47`):
   - `post(refreshToken, generation)` descarta cualquier respuesta o rechazo fuera de la generación vigente (`generation !== epoch`), revoca el refresh huérfano sin `Authorization` (`/auth/logout` está en `PUBLIC`) y evita expirar la nueva sesión ante un `401` tardío.
   - En `auth_interceptor.js:37-47`, el reintento con token ya rotado por otra petición pasa por `retry()` con `config.authRetried = true` (lo que impide un segundo reintento si vuelve a dar `401`), y cuando `refresh()` falla por red o servidor (`error.status !== 401 && !error.stale`), propaga ese error en lugar de enmascararlo como `401`. Sin hallazgos.
2. **Validación defensiva, almacenamiento, XSS e i18n en `tokenStorage.js`, `login_controller.js`, `login.jade` y `master/i18n/*.json`** (`tokenStorage.js:29-33`, `login_controller.js:58-68,92-104`, `login.jade:12-13`):
   - `tokenStorage.set` escribe primero `refreshToken` en `localStorage` antes de fijar `accessToken` en memoria (evita sesión incoherente ante `QuotaExceededError`) y valida `expiresIn` finito y `>= 0` (si es `NaN`/inválido deja `expiresAt = null`).
   - `login_controller.js` trata un `423` con `details.lockedUntil` inválido o pasado como bloqueo genérico sin fecha inválida ni bloqueo infinito; el reenvío de verificación usa `resending` + `ng-disabled` y se oculta bajo `!isBlocked()`, sin `ng-bind-html`/`$sce`. `access.session.UNAVAILABLE` tiene paridad en `es`, `en`, `es_AR` y `pt_BR`.
   - **Observación (no bloquea)**: `D4` en `specs/migracion-api-v1/f1-acceso/ACC-001-auth-session.md:236` figura aún como `Harold Avenia (pendiente de aprobar)` a la espera de la aprobación humana de cierre. Lo aceptado explícitamente en `D4` (rotación adicional en otra pestaña con access a punto de caducar) no cuenta como abierto.

## Comandos ejecutados (literal)
```
git status --short; git rev-parse --short HEAD; git branch --show-current; Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx" -Filter "package.json" -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -like "*\eslint\package.json" } | ForEach-Object { $p = Get-Content $_.FullName -Raw | ConvertFrom-Json; "$($p.version) -> $($_.DirectoryName)" }; git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs' -> exit 0 (9fbf0e4a, feat/116-auth-session, eslint 10.15.0 en caché _npx, 25 archivos)
$eslint = "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js"; $files = @(git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'); node $eslint -f json -o "$env:TEMP\acc001-eslint-f2.json" @files; $eslintExit = $LASTEXITCODE; node tools/lint-diff.mjs --report "$env:TEMP\acc001-eslint-f2.json" --base main; $lintDiffExit = $LASTEXITCODE -> ESLint exit 1 (32 errores heredados: journeys_form_controller.js 19, main.js 11, gulpfile.js 2; 0 en 22 archivos); lint-diff exit 0 (0 problemas en líneas cambiadas)
node --test tests/tools/ensure-build.test.mjs tests/tools/auth-session.test.mjs tests/tools/i18n.test.mjs tools/test/specs.test.mjs -> exit 0 (50 pass, 0 fail)
node tools/specs.mjs lint ACC-001 -> exit 0 (== Resultado: PASS)
Remove-Item "$env:TEMP\acc001-eslint-f2.json" -Force -ErrorAction SilentlyContinue; Test-Path "$env:TEMP\acc001-eslint-f2.json"; git status --short -> exit 0 (False; worktree limpio)
```

## Limitaciones y no verificado
- **Verificación externa en Windows citada (persona, `2026-12-10` tras las correcciones — no repetida en sandbox)**:
  - `npm test` → **`128/128`** (`128 pass, 0 fail`).
  - `npm run test:e2e` → **`14/14`** (`14 pass, 0 fail`).
  - `npm run test:api` → **`7/7`** (ciclo previo; sin cambios en la sonda `[ACC-001 CA-15]`).
  - Karma en contenedor Chromium headless → **`unit 195/195`**, **`SUITE=integration 22/22`**, cobertura de líneas **`99,53 %`**.
- **Alcance de verificación focalizada**: No se reejecutaron en sandbox Karma, E2E, `test:server`, `test:api`, `npm audit` ni `gitleaks`; la medición exacta de `coverage:diff` del pipeline y `security / npm-audit` + `security / gitleaks` quedan sujetos al CI del PR al abrirse contra `main`.
- **Lectura de `.env`**: No leído conforme a las reglas operativas de seguridad.
