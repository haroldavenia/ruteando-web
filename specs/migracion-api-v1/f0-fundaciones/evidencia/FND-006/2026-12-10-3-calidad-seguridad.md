# Informe calidad-seguridad — FND-006 — 2026-12-10

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `ff612959`
- Rama / worktree: `fix/74-bootstrap3-js`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
FAIL

Motivo del rechazo: la verificación de ESLint `v10.15.0` con `tools/lint-diff.mjs` falla (`exit 1`) con **7 errores `no-undef` en líneas añadidas** de `tests/e2e/vendor-bootstrap.e2e.mjs` (`window` y `document`), lo que bloqueará el job `lint` del CI al abrir el PR contra `main`.

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/bower.json:64,126` (`"bootstrap": "3.4.1"` en `dependencies` y `resolutions`); `node --test tests/tools/vendor-bootstrap.test.mjs` (`exit 0`, `[FND-006 CA-1]` en `tests/tools/vendor-bootstrap.test.mjs:11-21`); `master/bower_components/bootstrap/.bower.json` (`"version": "3.4.1"`) y revisión de `.bower.json` instalados sin fijaciones a otra versión de Bootstrap. |
| CA-2 | Cumple con observaciones | Funcionalmente verificado por la persona en Windows (`npm run test:e2e` -> `9/9`, tras rojo previo `2/9` con 5.3.9; `tests/e2e/vendor-bootstrap.e2e.mjs:14-19`, `vendor/bootstrap/js/bootstrap.js:196`). Bloqueado en calidad/CI: `tests/e2e/vendor-bootstrap.e2e.mjs:10,16` falla ESLint (`no-undef` para `window`). |
| CA-3 | Cumple con observaciones | Funcionalmente verificado por la persona en Windows (`npm run test:e2e` -> `9/9`; `tests/e2e/vendor-bootstrap.e2e.mjs:21-36`, `master/bower_components/bootstrap/dist/js/bootstrap.js:202-224`, `master/js/modules/directives/button-loading.js:12,16`). Bloqueado en calidad/CI: `tests/e2e/vendor-bootstrap.e2e.mjs:25` falla ESLint (`no-undef` para `window` y `document`). Observaciones bajas de temporización fija (`50 ms`) y de vector XSS residual en `Button.prototype.setState` si en el futuro se interpolaran datos del servidor. |
| CA-4 | Cumple | `master/js/modules/constants.js` (retirado `'loadGoogleMapsJS'`); `node --test tests/tools/vendor-bootstrap.test.mjs` (`exit 0`, `[FND-006 CA-4]` en `tests/tools/vendor-bootstrap.test.mjs:23-26`); ESLint `v10.15.0` sobre `constants.js` (`0` errores); búsqueda en `master/js`, `master/jade`, `server`, `tests` con `0` referencias activas restantes. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Alta | ESLint `no-undef` / job bloqueante `lint` del CI (`.github/workflows/ci.yml:132-157`, `eslint.config.mjs:48-50`) | `tests/e2e/vendor-bootstrap.e2e.mjs:10,16,25` | Ejecutar ESLint `v10.15.0` sobre `tests/e2e/vendor-bootstrap.e2e.mjs` y filtrar con `node tools/lint-diff.mjs --report ... --base main`: devuelve `exit 1` con 7 errores en líneas nuevas (`'window' is not defined.` en `:10` ×3, `:16` ×2, `:25` ×1; `'document' is not defined.` en `:25` ×1), porque `eslint.config.mjs:48-50` solo asigna `nodeGlobals` a `tests/**/*.mjs`. | El job `lint` del CI fallará al abrir el PR contra `main`, impidiendo la integración. Corrección acotada a §3: añadir `/* global window, document */` al encabezado de `tests/e2e/vendor-bootstrap.e2e.mjs` (o usar `globalThis.window`/`globalThis.document`). |
| 2 | Baja | Seguridad web / dependencia EOL: `Button.prototype.setState` en Bootstrap 3.4.1 inserta HTML sin sanitizar | `master/bower.json:64,126`; `master/bower_components/bootstrap/dist/js/bootstrap.js:202-224`; `master/js/modules/directives/button-loading.js:12,16` | Inspeccionar `master/bower_components/bootstrap/dist/js/bootstrap.js:205,214`: `var val = $el.is('input') ? 'val' : 'html'` y `$el[val](data[state] == null ? this.options[state] : data[state])`. En `<button>`, `button('loading')`/`('reset')` evalúa `data-loading-text` y `data-reset-text` con `.html(...)` sin pasar por `sanitizeHtml` (a diferencia de `Tooltip`/`Popover` en `:1386-1427,2015-2018`, que sí están parcheados en `3.4.1`). Además, Bootstrap 3.x está en EOL (2011–2019). Se auditó todo `master/jade/` y `master/js/`: solo `login.jade:29` (`"Autenticando..."`), `login2.jade:12` (`"Autenticando..."`) e `itinerary_list.jade:76` (`"{{ 'itinerary.ROUTER' | translate }}"`, clave estática en `master/i18n/{es,es_AR,en}.json`) usan `data-loading-text`/`button-loading`, y `register_two.jade:83` usa `data-title="Check All"` estático sin inicializar. | Sin vector explotable en las vistas actuales (ninguna interpola datos del servidor ni entrada de usuario en atributos `data-*` de Bootstrap), pero queda como regla obligatoria que futuras historias no interpolen valores dinámicos del backend o del usuario en `data-loading-text`/`data-reset-text`/`data-title`/`data-content`, y asumir que 3.4.1 no recibirá nuevos parches por EOL. |
| 3 | Baja | Calidad de pruebas E2E: espera fija de 50 ms sobre botón sintético | `tests/e2e/vendor-bootstrap.e2e.mjs:24-31` | Revisar `[FND-006 CA-3]`: crea un `<button>` sintético en `document.body` y espera exactamente `setTimeout(r, 50)` tras `$b.button('loading')` y `$b.button('reset')` (debido al `setTimeout(..., 0)` interno de `bootstrap.js:213`), en lugar de esperar condición o ejercitar el botón real de `login2.jade:12`. | Riesgo menor de inestabilidad bajo carga elevada en CI si el temporizador de `50 ms` se desajusta; cobertura indirecta de `button-loading.js` (aunque CA-3 de la spec se verifica literalmente). |

## Resumen por control de calidad y seguridad

### 1. Cobertura (diff, por archivo y global por separado)
- **Diff coverage**:
  - `node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$"` -> `exit 0` (`N/A: el diff no contiene líneas ejecutables de código fuente.`).
  - `npm run coverage:diff -- --base main` (sobre `coverage/lcov.info` en disco) -> `exit 0` (`N/A: el diff no contiene líneas ejecutables de código fuente.`).
  - Justificación: `master/js/modules/constants.js` solo elimina 1 línea de un literal de configuración (`'loadGoogleMapsJS'`) y no añade código ejecutable (spec §8: sin excepciones ni código JS de producto nuevo).
- **Por archivo (`node tools/cov-files.mjs`)**: No ejecutado: FND-006 no es una regularización y `master/js/modules/constants.js` no pertenece a `tests/helpers/sources.json` ni tiene código ejecutable modificado.
- **Cobertura global (informativa, separada del diff)**:
  - `coverage/tools/lcov.info` (generada en esta sesión por `npm run coverage:tools`, `65/65` pruebas): 8 archivos, **99.27 %** líneas (`1361/1371`).
  - `coverage/unit/lcov.info` (en disco, `2026-12-01`, no re-ejecutada en sandbox): 17 archivos, **97.65 %** líneas (`624/639`).
  - `coverage/server/lcov.info` (en disco, `2026-12-01`, no re-ejecutada en sandbox): 2 archivos, **90.09 %** líneas (`209/232`).
  - `coverage/lcov.info` (fusionada previa en disco, `2026-11-30`): 24 archivos, **98.57 %** líneas (`1655/1679`).

### 2. ESLint `10.15.0` y `tools/lint-diff.mjs`
- Ejecutado con el binario en caché local de **ESLint `v10.15.0`** (sin `npx` por ausencia de red) sobre los 3 archivos `.js`/`.mjs` cambiados en `main...HEAD`:
  - `master/js/modules/constants.js`: `0` errores, `0` advertencias.
  - `tests/tools/vendor-bootstrap.test.mjs`: `0` errores, `0` advertencias.
  - `tests/e2e/vendor-bootstrap.e2e.mjs`: **`7` errores `no-undef`** en líneas cambiadas (`:10`, `:16`, `:25`), `exit 1`.
- `node tools/lint-diff.mjs --report "$env:TEMP\fnd006-eslint.json" --base main`: `exit 1` (`7 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).`). Archivo temporal eliminado al terminar.

### 3. Dependencias (`npm audit` y dependencias Bower)
- `npm audit --audit-level=high` (raíz y `master/`): **No ejecutado** en el sandbox (requiere red y está excluido por las instrucciones del entorno). Verificado en el diff que FND-006 no modifica `package.json`, `package-lock.json`, `master/package.json` ni `master/package-lock.json` (solo `master/bower.json`). Queda pendiente del job `security / npm-audit` en CI al abrir el PR (`.github/workflows/security.yml:43-66`).
- **Auditoría de Bootstrap 3.4.1 (Bower)**:
  - `master/bower.json:64,126` fija `"bootstrap": "3.4.1"` tanto en `dependencies` como en `resolutions`. Revisados los `.bower.json` en `master/bower_components/`: ningún otro paquete fija otra versión de `bootstrap` (rangos compatibles `>=2.3`, `~3.2.0`, `>=3.0.1`, `~3.0.3`, `"bootstrap"`).
  - Frente a `5.3.7` (que resolvía a `5.3.9` sin Popper y rompía `$.fn.button('loading')`), `3.4.1` es la última versión publicada de la rama 3.x (EOL desde 2019), pero incluye `sanitizeHtml` y `DISALLOWED_ATTRIBUTES` en `Tooltip`/`Popover` (`bootstrap.js:1298-1427,1508,1523,1741,2015-2018`, corrección de CVE-2019-8331).
  - Riesgo residual detectado en `Button.prototype.setState` (`bootstrap.js:205,214`), que usa `.html(...)` sin sanitizar (Hallazgo #2, severidad Baja con las vistas actuales). En `master/jade/` y `master/js/` hay `0` usos de `data-slide`, `data-target`, `data-content`, `data-html`, `data-template`, `data-reset-text`, `.carousel(`, `.popover(`, `.modal(`.

### 4. Secretos en el diff
- `gitleaks`: **No ejecutado** en el sandbox (excluido por las instrucciones del entorno / binario externo); quedará cubierto por el job `security / gitleaks` en CI al abrir el PR (`.github/workflows/security.yml:18-41`).
- **Revisión manual** de `git diff main...HEAD` (excluyendo el informe del implementador): **0 secretos** (sin tokens, `X-Api-Key`, contraseñas ni valores de `.env`).

### 5. Revisión manual web
- `ng-bind-html` / `$sce`: `0` usos introducidos en el diff; en el repositorio solo existen 2 usos heredados ajenos a FND-006 (`master/jade/views/pages/assigned_services/form.jade:23,34`) y `0` llamadas a `$sce.trustAsHtml` en `master/js/`.
- Tokens en `localStorage` / `sessionStorage`: `0` cambios en el diff.
- Redirecciones a URL externas: `0` cambios en el diff (`tests/e2e/vendor-bootstrap.e2e.mjs` solo navega a `/#/access/login`).
- Celdas CSV/XLSX sin protección de fórmulas: `0` cambios en el diff.
- `console.log` con datos: `0` usos en el diff.

### 6. Calidad de código, pruebas y alcance
- **Alcance (§3)**: Los 7 archivos cambiados (`docs/plan/issues.md`, `master/bower.json`, `master/js/modules/constants.js`, `specs/migracion-api-v1/f0-fundaciones/FND-006-bootstrap3-js.md`, `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-006/2026-12-10-implementador.md`, `tests/e2e/vendor-bootstrap.e2e.mjs`, `tests/tools/vendor-bootstrap.test.mjs`) coinciden con los autorizados en §3 (más la spec). `master/gulpfile.js` no requirió cambios.
- **Pruebas**: `0` `fit`/`xit`/`.only`/`.skip` y `0` `coverage ignore`. Todas llevan etiquetas `[FND-006 CA-n]` y aserciones reales (`assert.equal`, `assert.doesNotMatch`, `toEqual`). `tests/e2e/vendor-bootstrap.e2e.mjs` reutiliza el helper `abrirLogin(page)` y verifica `pageerror` vacío (`errors`).
- **Arnés y specs**: `validate-harness.mjs`, `specs.mjs lint FND-006`, `specs.mjs trace` y `specs.mjs legacy-scan --id FND-006` pasan (`exit 0`).

### 7. Verificación externa citada (persona en Windows, 2026-12-10 — no repetida en sandbox)
- `npx playwright test` sobre build previo con Bootstrap `5.3.9` -> `7 pass, 2 fail` (rojo previo: `[FND-006 CA-2]` recibe `5.3.9`; `[FND-006 CA-3]` botón sin cambio).
- Instalación de `bootstrap#3.4.1` con bower + recompilación -> `npm run test:e2e` -> **`9/9` (`9 pass, 0 fail`)**.
- `npm test` -> **`121/121` (`121 pass, 0 fail`)**.

## Comandos ejecutados (literal)
```
npm run coverage:tools -> exit 0
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" -> exit 0
npm run coverage:diff -- --base main -> exit 0
node --test tests/tools/vendor-bootstrap.test.mjs -> exit 0
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" --version -> exit 0
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\fnd006-eslint.json" master/js/modules/constants.js tests/e2e/vendor-bootstrap.e2e.mjs tests/tools/vendor-bootstrap.test.mjs -> exit 1
node tools/lint-diff.mjs --report "$env:TEMP\fnd006-eslint.json" --base main -> exit 1
node tools/validate-harness.mjs . -> exit 0
node tools/specs.mjs lint FND-006 -> exit 0
node tools/specs.mjs trace -> exit 0
node tools/specs.mjs legacy-scan --id FND-006 -> exit 0
git status --short -> exit 0
```

## Limitaciones y no verificado
- `npm run test:e2e`, `npm test` completo, suites Karma (`test:unit`, `coverage:unit`, `test:integration`) y `npm run test:server`: No ejecutados en el sandbox por restricciones del entorno (navegador/puertos); las suites E2E (`9/9`) y de herramientas (`121/121`) quedan cubiertas por la verificación externa de la persona en Windows sobre el cambio.
- `npx -y eslint@10.15.0`: No ejecutado vía `npx` por ausencia de red en el sandbox; ejecutado con el binario exacto `v10.15.0` en la caché local de `_npx`.
- `npm audit --audit-level=high` (raíz y `master/`): No ejecutado en el sandbox (sin red / excluido por entorno); FND-006 no modifica archivos `package*.json` y quedará validado por `security / npm-audit` en CI al abrir el PR.
- `gitleaks`: No ejecutado en el sandbox (excluido por entorno); sustituido por revisión manual completa de `git diff main...HEAD` (`0` secretos) y quedará validado por `security / gitleaks` en CI al abrir el PR.
- `node tools/cov-files.mjs`: No ejecutado por no tratarse de una regularización ni modificar código JS ejecutable de producto (§8).
- Independencia de modelo respecto a la sesión principal (`Gemini 4 Carbon`): calidad-seguridad se ejecuta en subagente `pro` (misma familia Gemini por decisión HAR-002 D7).
