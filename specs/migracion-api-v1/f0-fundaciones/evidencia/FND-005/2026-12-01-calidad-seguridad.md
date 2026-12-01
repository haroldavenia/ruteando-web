# Informe calidad-seguridad — FND-005 — 2026-12-01

- Agente / modelo efectivo: `calidad-seguridad` / subagente `pro` (Antigravity)
- Commit evaluado: `d7f361be1db34635205b5c2ba6884a18b8fee526`
- Rama / worktree: `feat/99-sistema-ui` (base `angularjs-main`; regularización de código integrado previamente en `e72f50a7`, sin diff de código fuente en el PR #101)

## Veredicto
PASS WITH GAPS — APROBADO CON OBSERVACIONES

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `node tools/specs.mjs lint-ui` (exit 0, PASS: 5 secciones obligatorias en `docs/ui/sistema-ui.md`); `node --test "tests/tools/sistema-ui.test.mjs" "tests/tools/i18n.test.mjs"` (exit 0, `[FND-005 CA-1]` en `tests/tools/sistema-ui.test.mjs:11-15` y paridad `es`/`en`/`es_AR` en `tests/tools/i18n.test.mjs:45-50`). |
| CA-2 | Cumple | `node tools/specs.mjs lint FND-005` (exit 0, PASS); `node tools/specs.mjs lint --all` (exit 0, `41 specs: todas cumplen`); `tests/tools/sistema-ui.test.mjs:17-26` (exit 0, verifica anclas en `docs/ui/maquetas/index.html` y ausencia de app móvil conductor). |
| CA-3 | Cumple con observaciones | `master/js/modules/directives/rw-data-table.js:12-105`, `rw-page-head.js`, `rw-form-actions.js`; cobertura 100 % líneas (`43/43`, `3/3`, `3/3`) en verificación externa Karma/ChromeHeadless (129/129 unitarias) + CI verde sobre `d7f361be`. Observación baja en `rw-data-table.js:44,55-60` si `page`/`size` llegan `undefined`. |
| CA-4 | Cumple con observaciones | `master/js/modules/directives/rw-list-state.js:9-34` (`role="status"`, `aria-live="polite"`, `retry`, `create`); `master/js/modules/directives/rw-confirm.js:10-56` (`7/7` y `17/17` líneas, 100 %). Observaciones medias/bajas en `rw-confirm.js:34,47-53` (`ariaLabelledBy` sin efecto en `ui-bootstrap@0.12.1`, limpieza/promesa rechazada). |
| CA-5 | Cumple con observaciones | `master/js/modules/directives/rw-status-badge.js:10-48` (`12/12` líneas, 100 %; `17/17` ramas) y `tests/integration/master-domains-svc/master_domains.contract.spec.js:54-61`. Observaciones medias: lookup sin guarda en `Object.prototype` (`rw-status-badge.js:37,41`), promesa sin control de carrera, 3 iconos de FA 4.4 ausentes en FA 4.3.0 y contraste < 4.5:1 en `ruteando-ui.less:55-61`. |
| CA-6 | Cumple con observaciones | `docs/ui/maquetas/index.html:1-93` (33 pantallas + `#inicio`, sin URLs ni scripts externos) y `tests/e2e/sistema-ui.e2e.mjs:8-31` (2 pruebas `[FND-005 CA-6]`, 0 fallos en verificación externa y CI verde sobre `d7f361be`). Observación baja de contraste en `.rw-badge-*` y `aria-label` faltantes solo en el HTML estático de maqueta. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Media | Seguridad JS (`Object.prototype`) y concurrencia (CA-5 / RF-5) | `master/js/modules/directives/rw-status-badge.js:37,41-45` | Pasar `key="toString"` (o `"constructor"`) a `<rw-status-badge domain="PackageStatus" key="k">`: `(TONES['PackageStatus'] \|\| {})['toString']` devuelve `Object.prototype.toString` (función, truthy), asignando `tone=undefined` e `icon=undefined` (`class="rw-badge rw-badge-"`). Igual ocurre si `domain="toString"`. Además, `MasterDomains.label(...).then(...)` no valida que `key`/`domain` no hayan cambiado antes de resolver y `$watch('key', update)` ignora cambios de `domain`/`label`. | Claves inesperadas rompen el fallback `['muted', 'fa-circle-o']` y una respuesta lenta puede sobrescribir la insignia con una etiqueta obsoleta. |
| 2 | Media | Accesibilidad / Contraste ≥ 4.5:1 (RNF-3, `docs/ui/sistema-ui.md:23,66`) | `master/less/custom/ruteando-ui.less:33,45,55-61` (y `docs/ui/maquetas/index.html:36-38`) | Compilar `ruteando-ui.less` con `master/node_modules/less` y evaluar contraste WCAG sobre `#ffffff`: `.rw-badge-warning` (`#ce6200` / `#ffeedf`) = **3.45:1**; `info` (`#127a9a` / `#def4fb`) = **4.31:1**; `primary` (`#196bd4` / `#e7f0fc`) = **4.46:1**; `muted` (`#61717a` / `#eef1f2`) = **4.46:1**. Además, `.rw-list-state .rw-state` y `.rw-table-foot` usan `@rw-muted` (`#909fa7`), dando **2.73:1** sobre `#ffffff` (**2.54:1** sobre `#f5f7fa`). En `maquetas/index.html:36-38`: `success` 3.98:1, `info` 4.08:1, `warning` 4.26:1, `primary` 4.46:1. | Incumple el umbral de contraste ≥ 4.5:1 definido en `docs/ui/sistema-ui.md` §1 y §4 para texto normal. |
| 3 | Media | Accesibilidad en diálogos (RNF-3, `docs/ui/sistema-ui.md:64`) | `master/js/modules/directives/rw-confirm.js:24-35`; `master/bower.json:28` | Revisar `master/bower_components/angular-bootstrap/ui-bootstrap-tpls.js:2048-2055,4063` (`angular-bootstrap@0.12.1`): `$modalStack.open` solo transfiere `windowTemplateUrl`, `windowClass`, `size`, `index` y `animate` a `template/modal/window.html`; `ariaLabelledBy: 'rw-confirm-title'` se ignora y `0.12.1` no atrapa el foco con Tab. `tests/unit/sistema-ui/rw_components.spec.js:211-219` mockea `$modal` sin asertar `ariaLabelledBy`. | El diálogo `role="dialog"` queda sin `aria-labelledby` en runtime real y el foco de teclado puede salir al fondo. |
| 4 | Media | Compatibilidad de iconos con FontAwesome 4.3.0 (RF-5, RNF-3) | `master/js/modules/directives/rw-status-badge.js:16,20,21`; `master/bower.json:73` | Buscar en `master/bower_components/fontawesome/less/icons.less` (v4.3.0): `fa-calendar-check-o` (`JourneyStatus.planned`), `fa-hand-pointer-o` (`GeocodingStatus.manual`) y `fa-hourglass-o` (`GeocodingStatus.unprocessed`) no existen (se añadieron en FA 4.4.0). | Esos tres estados se muestran sin icono visible (cuadro vacío) en la app compilada con el Bower actual. |
| 5 | Baja | Robustez de valores iniciales en tabla (RF-3) | `master/js/modules/directives/rw-data-table.js:44,55-60` | Montar `<rw-data-table total="0" ...>` con `page` o `size` aún `undefined`: `vm.pages()` protege `(scope.size \|\| 1)`, pero `vm.range()` evalúa `(scope.page + 1) * scope.size` → `to = NaN` y `{{ page + 1 }}` pinta `NaN / 1`. | Parpadeo `NaN` si una vista monta la directiva antes de inicializar `page=0` y `size=20`. |
| 6 | Baja | Mantenibilidad en directiva `rw-confirm` (RF-3 / Calidad) | `master/js/modules/directives/rw-confirm.js:47-53` | Inspección de `rwConfirm.link`: `element.on('click', ...)` no registra `scope.$on('$destroy', ...)` (en jqLite la remoción del nodo limpia listeners, pero no si el scope se destruye aparte); `RwConfirm.ask(...).then(...)` carece de `.catch(...)` al cancelar; línea 52 (`scope.$applyAsync ? ... : scope.$apply()`) deja 1 rama sin cubrir (`15/16` en `coverage/unit/lcov.info:57`). | Promesa `$q` rechazada sin capturar al cancelar el modal y 1 rama defensiva inalcanzable en AngularJS 1.3.15. |
| 7 | Baja | Brechas menores de pruebas, CSS e HTML estático de maqueta | `tests/integration/master-domains-svc/master_domains.contract.spec.js:54-61`; `master/js/modules/directives/rw-status-badge.js:23-26,41`; `master/less/custom/ruteando-ui.less:25-27`; `master/js/modules/directives/rw-form-actions.js:14`; `docs/ui/maquetas/index.html:67` | (a) `master_domains.contract.spec.js:54-61` verifica `RW_STATUS_TONES` solo para `PackageStatus` y `GeocodingStatus`, omitiendo `JourneyStatus`; (b) `Active` e `InvitationStatus` sin `label` renderizan literales crudos (`'true'`/`'false'`, `'pending'`) sin clave i18n; (c) `ruteando-ui.less:25-27` omite `textarea:focus` y botones de modal, y `.rw-form-actions` usa `float: left` sin `.clearfix`; (d) en la maqueta estática `docs/ui/maquetas/index.html` (solo HTML de referencia, fuera de las directivas `rw-*`), 149 botones solo-icono y 26 checkboxes de fila carecen de `aria-label`/`title`. | Cobertura contractual incompleta para `JourneyStatus` y deuda menor de estilos/etiquetas en la maqueta estática. |

## Resumen por control de calidad y seguridad

### 1. Cobertura (diff, por archivo y global por separado)
- **Diff coverage (`angularjs-main...HEAD`)**: `node tools/diff-coverage.mjs --lcov coverage/unit/lcov.info --base angularjs-main` → `exit 0` (`N/A: el diff no contiene líneas ejecutables de código fuente`, regularización tras integración previa en `e72f50a7`).
- **Por archivo de §3 (verificación externa de Harold Avenia sobre `92ed8942`, código idéntico a `HEAD` `d7f361be` comprobado con `git diff 92ed8942 HEAD --stat`, + CI verde en PR #101 + `coverage/unit/coverage-summary.json` / `coverage/unit/lcov.info` en disco)**:
  - `master/js/modules/directives/rw-confirm.js`: **100 % líneas** (`17/17`), 9/9 funciones, 15/16 ramas (93.75 %).
  - `master/js/modules/directives/rw-data-table.js`: **100 % líneas** (`43/43`), 17/17 funciones, 46/48 ramas (95.83 %; líneas 54 y 80).
  - `master/js/modules/directives/rw-form-actions.js`: **100 % líneas** (`3/3`), 2/2 funciones, 0/0 ramas.
  - `master/js/modules/directives/rw-list-state.js`: **100 % líneas** (`7/7`), 4/4 funciones, 0/0 ramas.
  - `master/js/modules/directives/rw-page-head.js`: **100 % líneas** (`3/3`), 2/2 funciones, 0/0 ramas.
  - `master/js/modules/directives/rw-status-badge.js`: **100 % líneas** (`12/12`), 5/5 funciones, 17/17 ramas (100 %).
  - Total directivas FND-005: **85/85 líneas (100 %)**, **39/39 funciones (100 %)**, **78/81 ramas (96.30 %)**.
- **Cobertura global disponible en disco (informativa)**:
  - `coverage/unit/coverage-summary.json` (`coverage/unit/lcov.info`, 16 archivos): **97.16 % líneas** (`514/529`), **97.37 % sentencias** (`593/609`), **98.75 % funciones** (`159/161`), **97.67 % ramas** (`546/559`).
  - `coverage/server/lcov.info` (2 archivos, en disco): **90.09 % líneas** (`209/232`), `15/20` funciones, `59/69` ramas.
  - `coverage/tools/lcov.info` (6 archivos, en disco): **99.14 % líneas** (`1034/1043`), `183/195` funciones, `618/654` ramas.
  - `coverage/lcov.info` (24 archivos, generado `2026-11-30`): **98.57 % líneas** (`1655/1679`).

### 2. ESLint 10.15.0 y `tools/lint-diff.mjs`
- `npx -y eslint@10.15.0` falló por falta de red en el sandbox (`exit 1`, `ENOTFOUND registry.npmjs.org`).
- Ejecutado el binario en caché local de **ESLint `v10.15.0`** sobre los **11** archivos `.js`/`.mjs` de §3 (`rw-confirm.js`, `rw-data-table.js`, `rw-form-actions.js`, `rw-list-state.js`, `rw-page-head.js`, `rw-status-badge.js`, `rw_components.spec.js`, `master_domains.contract.spec.js`, `sistema-ui.test.mjs`, `i18n.test.mjs`, `sistema-ui.e2e.mjs`): **0 errores y 0 advertencias (`exit 0`)**.
- `node tools/lint-diff.mjs --report "$env:TEMP\fnd005-cs-eslint.json" --base angularjs-main`: **0 problemas en líneas cambiadas; 0 heredados (`exit 0`)**.

### 3. Dependencias (`npm audit`)
- `npm audit --audit-level=high` en raíz y en `master/` fallaron en sandbox (`exit 1`, `ENOTFOUND registry.npmjs.org`). FND-005 no modifica `package.json`, `package-lock.json`, `master/package.json` ni `master/package-lock.json` (comprobado en `git log`).

### 4. Secretos
- `gitleaks` no está instalado localmente (`CommandNotFoundException`); cubierto en CI (`security / gitleaks`) y mediante revisión manual de `angularjs-main...HEAD` y todos los archivos de §3: **0 secretos**, sin tokens, `X-Api-Key`, contraseñas ni valores de `.env`.

### 5. Revisión manual web, i18n, accesibilidad y calidad de pruebas
- **XSS / DOM / CSP / almacenamiento / logs / CSV**:
  - `0` usos de `ng-bind-html`, `$sce.trustAsHtml`, `innerHTML`, `outerHTML`, `document.write`, `eval`/`new Function`, `localStorage`/`sessionStorage`, `console.log` o exportaciones CSV/XLSX en los archivos de §3.
  - `docs/ui/maquetas/index.html`: **0 URLs `http://` o `https://`**, 0 scripts/fuentes/imágenes/iframes externos; un único `<script>` en línea usa `textContent` (no `innerHTML`).
  - Riesgo `Object.prototype` detectado en `rw-status-badge.js:37,41` (Hallazgo #1).
- **i18n**: paridad completa de claves `ui.*` y `errors.*` entre `es`, `en` y `es_AR` (`tests/tools/i18n.test.mjs` pasó 4/4, más los 17 keys `ui.*` referenciados en `rw-*.js` verificados presentes en los tres JSON; tono `tú` en `es` y `vos` en `es_AR`).
- **Accesibilidad**: `rw-data-table` expone `aria-sort`, `aria-label` y `title`; `rw-list-state` expone `role="status"` y `aria-live="polite"`; `rw-form-actions` expone `aria-busy` y texto para cambios sin guardar. Pendientes en Hallazgos #2, #3, #4 y #7.
- **Calidad de pruebas, alcance y legacy**: todas las pruebas llevan `[FND-005 CA-1..6]`, sin `fit`/`xit`/`fdescribe`/`xdescribe`/`.only`/`.skip` y sin `coverage ignore` ni exclusiones en `karma.conf.cjs`; `master/less/app.less` compila limpio en memoria (`339084` bytes); `legacy-scan --id FND-005` = `0` bloqueantes; `git diff --name-only angularjs-main...HEAD` toca únicamente la spec y su evidencia en §3.

## Comandos ejecutados (literal)
```powershell
git rev-parse HEAD; git branch --show-current -> exit 0 (d7f361be1db34635205b5c2ba6884a18b8fee526, feat/99-sistema-ui)
git diff 92ed8942 HEAD --stat -> exit 0 (solo evidencia/FND-005/2026-12-01-implementador.md)
git diff --name-only angularjs-main...HEAD -> exit 0 (3 archivos en specs/.../FND-005)
node tools/specs.mjs lint FND-005 -> exit 0 (PASS)
node tools/specs.mjs lint --all -> exit 0 (41 specs: todas cumplen)
node tools/specs.mjs lint-ui -> exit 0 (PASS)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs legacy-scan --id FND-005 -> exit 0 (Total 0; bloqueantes 0)
node tools/specs.mjs legacy-scan -> exit 0 (Total 335; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
node --test "tests/tools/sistema-ui.test.mjs" "tests/tools/i18n.test.mjs" -> exit 0 (6 pass, 0 fail)
npm test -> exit 1 (63 pass, 5 fail en tests/tools/mock-api.test.mjs por EACCES 127.0.0.1:52525 del sandbox)
npx -y eslint@10.15.0 -f json -o "$env:TEMP\fnd005-cs-eslint.json" @files -> exit 1 (ENOTFOUND registry.npmjs.org)
& "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\.bin\eslint.cmd" -f json -o "$env:TEMP\fnd005-cs-eslint.json" @files -> exit 0 (v10.15.0; 0 errores, 0 warnings en 11 archivos)
node tools/lint-diff.mjs --report "$env:TEMP\fnd005-cs-eslint.json" --base angularjs-main -> exit 0 (0 problemas en diff, 0 heredados)
node tools/diff-coverage.mjs --lcov coverage/unit/lcov.info --base angularjs-main -> exit 0 (N/A: sin líneas ejecutables de código en el diff)
npm audit --audit-level=high -> exit 1 (ENOTFOUND registry.npmjs.org en raíz y master/)
```

## Limitaciones y no verificado
- `npm run coverage:unit` y `npm run test:e2e -- --grep FND-005`: No ejecutado en este agente (indicado no repetir Karma/Playwright; sandbox sin sockets locales/navegador). Se cita la verificación externa de Harold Avenia sobre `92ed8942` (código idéntico a `HEAD` `d7f361be`: 129/129 unitarias, 100 % líneas en las 6 directivas, 2/2 E2E), la evidencia en disco en `coverage/unit/` y el CI en verde del PR #101 sobre `d7f361be`.
- `npm run coverage:server`: No ejecutado en este agente (los tests del servidor abren sockets TCP locales bloqueados con `EACCES` en sandbox, y FND-005 no modifica `server/`). Se reporta la cobertura informativa en disco (`coverage/server/lcov.info`: 90.09 %, 209/232 líneas).
- `npm run test:integration`: No ejecutado en este agente (requiere Karma/ChromeHeadless); cubierto por CI en verde del PR #101 sobre `d7f361be`.
- `npm audit --audit-level=high` (raíz y `master/`): No verificado en sandbox por falta de acceso a `registry.npmjs.org` (`ENOTFOUND`, exit 1); FND-005 no modifica dependencias.
- `gitleaks`: No ejecutado localmente por ausencia del binario `gitleaks`; cubierto por CI (`security / gitleaks`) y por revisión manual de los archivos de §3 y del diff.
- `gh` CLI y MCP `codebase-memory`: No ejecutados en sandbox (`gh`: acceso denegado a configuración en `AppData\Roaming`; `codebase-memory`: sin respuesta de aprobación MCP). Se inspeccionaron los archivos directamente.