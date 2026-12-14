# Informe calidad-seguridad (verificación focalizada) — ACC-004 — 2026-12-14

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `558230e6`
- Rama / worktree: `feat/128-auth-profile`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

## Verificación focalizada `558230e6`

| # | Severidad | Hallazgo previo | Estado en `558230e6` | Evidencia / verificación |
| --- | --- | --- | --- | --- |
| 1 | Alta | `package.json:45`: `test:api` perdió `--test-concurrency=1` y rompía `[HAR-002 CA-18]` (`npm test` `128/129`, `exit 1`). | Cerrado | `package.json:45` incluye ambos flags (`--test-concurrency=1 --test-isolation=none`). Ejecutado `npm test` sobre `558230e6` → `exit 0` (`129/129` pasan, `0` fallos), con `✔ [HAR-002 CA-18] test:api ejecuta las sondas en serie` (`0.3546ms`). Coincide con la adenda (`npm test 129/129`). |
| 2 | Baja | `master/js/custom/profile/profile_controller.js:36-57`: duplicación menor del bloqueo `429 Retry-After` (`isBlocked`/`block`) entre controladores. | Aceptado sin cambio (diferido como `P-2`) | Documentado como pendiente transversal `P-2` en `specs/migracion-api-v1/README.md:78`, autorizado y registrado en la fila **D3** de `specs/migracion-api-v1/f1-acceso/ACC-004-auth-profile.md:88,176` (y adenda `2026-12-11-implementador.md:54`); **D3** figura aún `pendiente de aprobar`. |
| 3 | Baja | `master/js/modules/services/current_user.js`: `inflight` no se limpiaba al recibir `session:ended` ni validaba la generación de sesión. | Cerrado | `AuthSession` (`master/js/modules/services/auth_session.js:28,57,87,96,215`) expone `generation()` (`epoch`, incrementado en `end()`, `login()` y `adopt()`). `CurrentUser` (`master/js/modules/services/current_user.js:14-41,62-64`) limpia `inflight = null` en `$rootScope.$on('session:ended')`, guarda `inflightGeneration`, solo reutiliza `inflight` si `inflightGeneration === generation` (limpiándola en `finally` solo cuando `inflight === request`), y en `apply(generation)` rechaza con `STALE_SESSION` (`stale: true`) sin llamar a `AuthSession.setUser` cuando `generation !== AuthSession.generation() || !AuthSession.hasSession()` (en `fetch` y `update`). Cubierto en `tests/unit/auth-profile/auth_profile.spec.js:113-149` (`[ACC-004 CA-1]`) y verificado en Karma según la adenda (`260/260` unitarias, `32/32` integración). |
| 4 | Baja | `master/jade/views/pages/profile.jade:25-30,50-59`: `aria-describedby` apunta a `p#*-error` con `ng-if` ausente sin error. | Aceptado sin cambio (diferido como `P-3`) | Documentado como pendiente transversal `P-3` en `specs/migracion-api-v1/README.md:79`, autorizado y registrado en la fila **D3** de `specs/migracion-api-v1/f1-acceso/ACC-004-auth-profile.md:88,176` (y adenda `2026-12-11-implementador.md:54`); **D3** figura aún `pendiente de aprobar`. |

## Controles adicionales solicitados (lint, alcance y secretos)
- **ESLint `10.15.0` y `tools/lint-diff.mjs`**: ejecutado el binario local en caché (`C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js`, `v10.15.0`) sobre los **15** archivos `.js`/`.mjs` modificados o añadidos en `main...HEAD` (`git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'`) con salida JSON en `$env:TEMP\eslint-acc004-focal.json` (`ESLint exit: 1`) seguido de `node tools/lint-diff.mjs --report "$env:TEMP\eslint-acc004-focal.json" --base main` → **`exit 0`** (`Lint del diff: 0 problema(s) en líneas cambiadas; 1 heredado(s) en esos archivos (informativo).`, reportado como `master/js/app.init.js:16` en el informe del ciclo 1). El archivo temporal fue borrado al terminar (`Test-Path` → `False`).
- **Alcance del diff (`git diff main...HEAD --name-only`) frente a §3 y D3**: los **30** archivos modificados/añadidos en `main...HEAD` corresponden a «Archivos autorizados» de `specs/migracion-api-v1/f1-acceso/ACC-004-auth-profile.md:67-90` (más la propia spec `ACC-004-auth-profile.md`), incluyendo `package.json` (`test:api` con `--test-concurrency=1 --test-isolation=none`; D2, D3), `specs/migracion-api-v1/README.md` (solo la sección `## Pendientes transversales (aceptados en revisiones)` con `P-1`..`P-3`; §3 línea 88 y **D3** en §11 línea 176) y los informes de evidencia del ciclo 1 en `specs/migracion-api-v1/f1-acceso/evidencia/ACC-004/`. **Estado de aprobación**: la fila **D3** de §11 (`ACC-004-auth-profile.md:176`) figura aún como **`pendiente de aprobar`** por una persona. Preexiste en el árbol de trabajo una modificación ajena no tocada por esta historia en `specs/migracion-api-v1/f1-acceso/evidencia/ACC-003/2026-12-11-4-contendiente.md`.
- **Revisión manual de secretos en `git diff f1a1a720..558230e6`**: inspeccionados los **14** archivos del diff entre `f1a1a720` y `558230e6` (sin leer `.env`): **0 secretos** expuestos (solo tokens y contraseñas ficticias de prueba como `'B1'`, `'RB'`, `'A2'`, `'R2'`, `'corta1!'`, `OLD_PASSWORD`, `NEW_PASSWORD`).

## Hallazgos nuevos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

Sin hallazgos nuevos en la verificación focalizada.

## Comandos ejecutados (literal)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git log --oneline -n 5; git diff main...HEAD --name-only; git diff f1a1a720..558230e6 --stat -> exit 0 (feat/128-auth-profile, 558230e6f5ccfbbebdf7dbbc3df3af67473f77f3, 30 archivos en main...HEAD, 14 archivos en f1a1a720..558230e6)
npm test -> exit 0 (129/129 pasan, 0 fallos; incluye [HAR-002 CA-18])
git diff f1a1a720..558230e6 -- . ':!specs/migracion-api-v1/f1-acceso/evidencia/*' -> exit 0
git diff f1a1a720..558230e6 -- specs/migracion-api-v1/f1-acceso/evidencia/ -> exit 0
Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx\*\node_modules\eslint\bin\eslint.js" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName -> exit 0 (C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js)
$files = git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'; node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" --version; node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\eslint-acc004-focal.json" $files; $eslintExit = $LASTEXITCODE; Write-Output "ESLint exit: $eslintExit"; node tools/lint-diff.mjs --report "$env:TEMP\eslint-acc004-focal.json" --base main; $lintDiffExit = $LASTEXITCODE; Write-Output "lint-diff exit: $lintDiffExit"; Remove-Item "$env:TEMP\eslint-acc004-focal.json" -ErrorAction SilentlyContinue -> exit 0 (v10.15.0; ESLint exit: 1; Lint del diff: 0 problema(s) en líneas cambiadas; 1 heredado(s) en esos archivos (informativo).; lint-diff exit: 0)
git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'; Write-Output "---"; Test-Path "$env:TEMP\eslint-acc004-focal.json"; Write-Output "---"; git status --short -> exit 0 (15 archivos .js/.mjs; Test-Path False; working tree sin archivos de ACC-004 sin confirmar)
```

## Limitaciones y no verificado
- **Verificación externa citada de la adenda (`specs/migracion-api-v1/f1-acceso/evidencia/ACC-004/2026-12-11-implementador.md:58`)**: `Karma unitarias 260/260, integración 32/32; Playwright 28/28; ESLint 0 errores; npm test (herramientas del arnés) 129/129`.
- `npm run test:api` y `npm run test:e2e`: **No ejecutados** en esta verificación focalizada (prohibido en vivo por límite de 5 logins cada 15 minutos en el backend compartido y por ausencia de navegador/puertos en el sandbox; `tests/api/*` no cambió desde `f1a1a720`, donde la sonda `tests/api/auth-profile.api.test.mjs` pasó `2/2` en Windows).
- `npm run coverage:diff -- --base main` (LCOV real de `558230e6`), `npm audit --audit-level=high` (raíz y `master/`) y `gitleaks`: **No ejecutados** en sandbox (sin LCOV real, red bloqueada y binario ausente; la adenda tampoco reporta aún porcentaje de cobertura de `558230e6` ni existe corrida de CI publicada para `558230e6`), por lo que quedan sujetos al CI del PR; la ausencia de secretos en `f1a1a720..558230e6` se verificó manualmente.
- **Aprobación pendiente de D3**: `specs/migracion-api-v1/f1-acceso/ACC-004-auth-profile.md:176` registra `D3` (incluidos `specs/migracion-api-v1/README.md` y la aceptación de `P-1`–`P-3`) como `pendiente de aprobar` por una persona antes del cierre.
- `.env`: no leído conforme a las reglas de seguridad operativa.
