# Informe contendiente — FND-006 — 2026-12-10

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `ff612959`
- Rama / worktree: `fix/74-bootstrap3-js`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/bower.json:64,126` fija `"bootstrap": "3.4.1"` en `dependencies` y `resolutions` sin otra versión en `dependencies`, `devDependencies` ni `resolutions`; `node --test tests/tools/vendor-bootstrap.test.mjs` → `2 pass, 0 fail` (`exit 0`). Gap en el test (hallazgo #3). |
| CA-2 | Cumple | Verificado por la persona en Windows sobre `ff612959`: `npm run test:e2e` → `9/9` (`9 pass, 0 fail`) tras instalar `bootstrap#3.4.1` con bower y recompilar (rojo previo `2/9` con `5.3.9`); `npm test` → `121/121`. Comprobado en disco `vendor/bootstrap/js/bootstrap.js:2,196,963` (`3.4.1`) y `master/bower_components/bootstrap/.bower.json:34` (`3.4.1`). Gap local en `ensure-build.mjs` (hallazgo #4). |
| CA-3 | Cumple (con brechas en flujo real) | Verificado por la persona en Windows (`npm run test:e2e` → `9/9`) sobre `tests/e2e/vendor-bootstrap.e2e.mjs:21-36`. Cumple la aserción literal sobre un `<button>` sintético inyectado tras `50 ms`, pero no prueba la directiva real `button-loading` ni los formularios de la SPA (hallazgos #1, #2, #5). |
| CA-4 | Cumple | `master/js/modules/constants.js:68-69` sin `'loadGoogleMapsJS'`; búsqueda en `master/`, `app/`, `tools/specs.mjs` y `specs/migracion-api-v1/trazabilidad/legacy-inventory.json` con `0` residuos; `node --test tests/tools/vendor-bootstrap.test.mjs` → `pass` (`exit 0`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Media | CA-3 / RF-2 (L1 y §2: botón «Rutear» e «Iniciar Sesión») | `tests/e2e/vendor-bootstrap.e2e.mjs:21-36`; `master/jade/views/pages/itinerary/itinerary_list.jade:76`; `master/js/modules/directives/button-loading.js:11-17` | 1) `vendor-bootstrap.e2e.mjs:25` inyecta un `<button type="button" data-loading-text="Cargando">` sintético en `document.body` y nunca envía `login2.jade:12` ni abre `#/app/itinerary/list`. 2) Reproducido en Node `vm` con `vendor/bootstrap/js/bootstrap.js` + `button-loading.js`: al enlazar `itinerary_list.jade:76` (`loading-status="true"` fijo), `scope.$watch('loading')` llama `element.button('loading')` al instante → tras `setTimeout(0)` queda `disabled="true"` de forma permanente y congela `"{{ 'itinerary.ROUTER' | translate }}"` en la caché `.data()` de jQuery (`master/bower_components/jquery/dist/jquery.js:3721-3747`) si el atributo aún no se interpoló. | El E2E no verifica el flujo real de `button-loading` en `#/access/login` ni detecta que al restaurar Bootstrap 3.4.1 el botón «Rutear» (`itinerary_list.jade:76`, cuyo `Itinerary.routing()` en `itinerary_controller.js:63` es un *stub* vacío que será sustituido en `JOR-001`) arranca bloqueado y con texto de carga congelado. |
| 2 | Media | §2 Historia de usuario (evitar doble clic) / `button-loading` | `vendor/bootstrap/js/bootstrap.js:213-223`; `master/js/modules/directives/button-loading.js:11-17`; `master/js/custom/access/login_controller.js:24` | Reproducido en Node `vm` cargando `vendor/bootstrap/js/bootstrap.js`: tras ejecutar `$b.button('loading')` de forma síncrona, antes de drenar el macrotask `setTimeout(..., 0)` (por el cual `vendor-bootstrap.e2e.mjs:24` espera `50 ms`), `$b.prop('disabled')` sigue siendo `false` y el HTML no cambia (`Iniciar Sesión<span class="fa fa-key"></span>`). Además, al pulsar `<button type="submit">` en `login2.jade:12`, `click` (`button-loading.js:11`) lee `scope.loading` antes de `ng-submit` y agenda `button('reset')` antes del `$watch` que agenda `button('loading')`. | En la ventana entre el clic y el `setTimeout(..., 0)`, el atributo `disabled` del DOM no bloquea un segundo envío. En `login2.jade:12` solo lo frena el guardia JS `if ($scope.account.loading != true)` (`login_controller.js:24`, mostrando aviso); cualquier botón futuro con `.button-loading` sin guardia en controlador queda expuesto a doble envío. |
| 3 | Baja | CA-1 / fiabilidad de prueba | `tests/tools/vendor-bootstrap.test.mjs:15-19` | Reproducido en Node replicando la comprobación de `vendor-bootstrap.test.mjs:15-19`: los manifiestos `{ dependencies: { bootstrap: '3.4.1' }, resolutions: { bootstrap: '3.4.1' }, devDependencies: { bootstrap: '5.3.7' } }` (omitido por `if (clave === 'bootstrap') continue;`), `{ dependencies: { bootstrap: '3.4.1', bootstrap5: '5.3.7' } }` y `{ dependencies: { bootstrap: '3.4.1', bsAlt: 'https://github.com/twbs/bootstrap/archive/v5.3.7.zip' } }` pasan la prueba sin error. | Falso verde si en el futuro se añade `bootstrap` en `devDependencies`, un alias sin `#` o un archivo `.zip`/`.tar.gz`; en el `master/bower.json` actual de `ff612959` no existe ninguna otra entrada de Bootstrap. |
| 4 | Baja | CA-2 / frescura del build local | `tests/e2e/ensure-build.mjs:24,37-44`; `master/gulpfile.js:302-323` | Reproducido en Node importando `needsBuild` desde `tests/e2e/ensure-build.mjs`: en un directorio temporal donde `master/bower.json` pide `3.4.1`, `master/bower_components/bootstrap/.bower.json` tiene `version: "5.3.9"` y `app/.build-stamp` es más reciente que `master/bower.json`, `needsBuild()` devuelve `false` (y `gulp build` copia `bower_components/bootstrap/dist/js/bootstrap.js` sin comprobar su versión ni correr `bower install`). | Al cambiar de rama en local sin ejecutar manualmente `bower install`, `npm run test:e2e` puede validar o empaquetar Bootstrap `5.3.9` obsoleto (ocurrió en la corrida previa a bower en Windows). El job `e2e` de CI (`.github/workflows/ci.yml:110-113`) no sufre este problema porque reinstala bower limpio sin caché. |
| 5 | Baja | Seguridad UI (`.agents/rules/seguridad.md`) / `<input>` vs `<button>` | `vendor/bootstrap/js/bootstrap.js:205,214,1386` | Reproducido en Node `vm` sobre `vendor/bootstrap/js/bootstrap.js`: 1) Con `<button data-loading-text="<img src=x onerror=alert(1)>">`, `Button.prototype.setState` llama `.html(...)` sin pasar por `sanitizeHtml` (el parche de Bootstrap 3.4.1 solo cubre Tooltip/Popover). 2) Con `<input type="submit" value="Enviar" data-loading-text="Cargando">`, actualiza `.val()` mientras `.text()` queda vacío (no cubierto por `vendor-bootstrap.e2e.mjs`). | Riesgo latente de XSS DOM si en una pantalla futura se interpola texto del backend en `data-loading-text` de un `<button>`. Actualmente las 3 vistas con `button-loading` (`login.jade:29`, `login2.jade:12`, `itinerary_list.jade:76`) son `<button>` con texto estático o clave i18n. |
| 6 | Baja | Coherencia documental | `docs/plan/issues.md:35`; `specs/migracion-api-v1/f0-fundaciones/FND-006-bootstrap3-js.md:81-84` | Inspeccionar la columna `CA` de la fila `FND-006` en `docs/plan/issues.md:35` (`2`) frente a los `4` criterios (`CA-1`..`CA-4`) de la spec. | Desfase documental menor en el conteo de criterios de la tabla de backlog. |

## Comandos ejecutados (literal)
```
git branch --show-current -> exit 0 (fix/74-bootstrap3-js)
git rev-parse --short HEAD -> exit 0 (ff612959)
git status --short -> exit 0 (vacío)
node --test tests/tools/vendor-bootstrap.test.mjs -> exit 0 (2 pass, 0 fail)
node tools/specs.mjs lint FND-006 -> exit 0 (DoR FND-006: PASS)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK; 112 legacy, 129 endpoints en alcance)
node tools/specs.mjs legacy-scan -> exit 0 (Total 335; bloqueantes 0)
node tools/specs.mjs legacy-scan --id FND-006 -> exit 0 (Total 0; bloqueantes 0)
node tools/specs.mjs status -> exit 0 (Total 42: Borrador=34, Hecha=5, Lista=1, Descartada=2)
node tools/specs.mjs dod FND-006 -> exit 1 (esperado antes de cerrar: faltan informes de revisores y sección 10)
node $env:TEMP\repro-fnd006-<guid>.mjs -> exit 0 (REPRO_1_OK, REPRO_2_OK, REPRO_3A_OK, REPRO_3B_OK, REPRO_3C_OK, REPRO_3D_OK; eliminado tras ejecutarse)
```

## Limitaciones y no verificado
- **Independencia del modelo**: Limitación aceptada: misma familia Gemini por costo (D7). El contendiente corre en tier `pro` (`Gemini Pro`) y la sesión principal en `Gemini 4 Carbon`, por lo que pertenecen a la misma familia y no se simula independencia de proveedor.
- **Verificación externa en Windows sobre `ff612959` (citada, no repetida en sandbox)**: `npm run test:e2e` → `9/9` (`9 pass, 0 fail`) tras instalar `bootstrap#3.4.1` con bower y recompilar (con rojo previo `2/9` por versión `5.3.9` y botón sin cambio), y `npm test` → `121/121` (`121 pass, 0 fail`).
- **Alcance de la reproducción en sandbox**: Sin navegador Chromium ni puertos, la reproducción de `Button.prototype.setState` + `button-loading.js` se ejecutó en Node `vm` sobre el código real de `vendor/bootstrap/js/bootstrap.js` y `master/js/modules/directives/button-loading.js` con un doble ligero de jQuery (`2.1.3`); el comportamiento en navegador de `#/app/itinerary/list` completo no se levantó en Chromium dentro del sandbox. Tampoco se ejecutaron `Karma`, `test:server`, `npx`, `npm audit` ni `gitleaks` por restricción del sandbox/instrucción del orquestador.
- **No leídos**: `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-006/2026-12-10-implementador.md` ni `.env`.
