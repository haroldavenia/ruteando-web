# Informe contendiente (verificación focalizada) — FND-006 — 2026-12-10

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `cecd0c3f`
- Rama / worktree: `fix/74-bootstrap3-js`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

Veredicto focalizado: APROBADO

## Verificación focalizada cecd0c3f

| # | Severidad previa | Estado en `cecd0c3f` | Evidencia / prueba |
| --- | --- | --- | --- |
| 1 | Media | Cerrado | `master/jade/views/pages/itinerary/itinerary_list.jade:76` cambia `loading-status="true"` a `loading-status="Itinerary.routingLoading"` (compilado en `app/views/pages/itinerary/itinerary_list.html:118`). `FND-006-bootstrap3-js.md:76,88,107` añade `RF-4`, `CA-5` y `T-5` (aprobado en `D1`, §11). `node --test tests/tools/vendor-bootstrap.test.mjs` ejecuta `[FND-006 CA-5]` (`pass`, `exit 0`). Reproducido en Node `vm` (`NEW_1`): con `Itinerary.routingLoading === undefined`, `button('reset')` deja `disabledAfterReset: false`. `tests/e2e/vendor-bootstrap.e2e.mjs:28-38` reemplaza la espera fija de 50 ms por sondeo de condición (`esperar`) usando `globalThis`; cubierto externamente por `npm run test:e2e` (`9/9`). |
| 2 | Media | Cerrado / Aceptado (§9, D1) | `FND-006-bootstrap3-js.md:118,134`: la ventana de doble clic durante `setTimeout(0)` de Bootstrap 3 queda aceptada explícitamente en §9 bajo la decisión `D1` aprobada por Harold Avenia (`login_controller.js:24` ya tiene guardia `account.loading`; todo botón nuevo con `button-loading` exige guardia en su controlador, `JOR-001` para «Rutear»). |
| 3 | Baja | Cerrado | `tests/tools/vendor-bootstrap.test.mjs:12-31`: introduce `esBootstrap` sobre `dependencies`, `devDependencies` y `resolutions` (clave `'bootstrap'`, `twbs/bootstrap`, `bootstrap#...` y archivos `.zip`/`.tar.gz`/`.tgz`), exige exactamente `['dependencies.bootstrap=3.4.1', 'resolutions.bootstrap=3.4.1']` y añade una prueba unitaria positiva/negativa para el detector. Ejecutado `node --test tests/tools/vendor-bootstrap.test.mjs` → `4 pass, 0 fail` (`exit 0`). |
| 4 | Baja | Cerrado / Aceptado (§9, D1) | `FND-006-bootstrap3-js.md:120,134`: `tests/e2e/ensure-build.mjs` sin vigilancia de `bower_components` queda documentado y aceptado en §9 (`D1`) como mejora futura del arnés fuera del alcance de `FND-006` (en CI `bower install` parte de cero). |
| 5 | Baja | Cerrado / Aceptado (§9, D1) | `FND-006-bootstrap3-js.md:119` y `.agents/rules/seguridad.md:9`: riesgo aceptado en §9 (`D1`) y regla operativa añadida en `.agents/rules/seguridad.md` prohibiendo interpolar datos del backend o del usuario en `data-loading-text`, `data-reset-text`, `data-title` y `data-content` (solo texto fijo o claves i18n). |
| 6 | Baja | Cerrado | `docs/plan/issues.md:35`: columna `CA` de `FND-006` actualizada de `2` a `5`, alineada con `CA-1`..`CA-5` de `FND-006-bootstrap3-js.md:84-88`. |

### Entradas nuevas revisadas (máximo 2, solo sobre correcciones)

1. **Observación (no bloquea) — Baja — Captura temprana de `resetText` en carga en frío de `itinerary_list.jade:76` (`button-loading.js:15-17` + `bootstrap.js:210-214`)**:
   - **Pasos**: Reproducción en Node `vm` cargando `Button` de `vendor/bootstrap/js/bootstrap.js` (`3.4.1`) y `master/js/modules/directives/button-loading.js` con `scope.loading === undefined` (`Itinerary.routingLoading` sin definir en `itinerary_controller.js:63`) y simulando que `$translateProvider.useStaticFilesLoader` (`master/js/modules/config.js:484`) resuelve `es.json` después del primer `$digest` y antes del `setTimeout(..., 0)`.
   - **Observado vs. esperado**: `disabledAfterReset` es `false` (el botón «Rutear» **no queda bloqueado**, cerrando `#1`). Sin embargo, como `scope.$watch('loading', ...)` ejecuta `element.button('reset')` en el primer `$digest` sin guardia `if (newVal === oldVal) return`, `Button.prototype.setState` almacena la cadena inicial (`'itinerary.ROUTER'`) en `data.resetText` (`bootstrap.js:210`) y en `setTimeout(0)` llama `$el.html(data.resetText)` (`NEW_1`: `resetTextCached: "itinerary.ROUTER"`, `htmlAfterTimeout: "itinerary.ROUTER"`), lo que desconectaría el nodo de texto interpolado si `es.json` aún no hubiera llegado. Con `es.json` ya cargado o al reemplazar la vista en `JOR-001` no bloquea.

2. **Observación (no bloquea) — Baja — Límites sintácticos en `esBootstrap` y el escáner `CA-5` (`tests/tools/vendor-bootstrap.test.mjs:12,44-48`)**:
   - **Pasos**: Evaluación en Node de `esBootstrap` (`vendor-bootstrap.test.mjs:12`) con `('bootstrap5', '5.3.7')` y `('Bootstrap', '5.3.7')`, y análisis de la expresión `/loading-status=(["'])([^"']*)\1/` (`vendor-bootstrap.test.mjs:47-48`) frente a atributos multilínea en Jade o literales JS como `!0` / `1+1`.
   - **Observado vs. esperado**: `esBootstrap('bootstrap5', '5.3.7')` y `esBootstrap('Bootstrap', '5.3.7')` devuelven `false` (en `master/bower.json` actual no existen esas claves, y en Bower un alias real usa `bootstrap#...` que sí coincide); por su parte, `loading-status='"Rutear"'` sí es rechazado por el escáner porque `[^"']*` no captura comillas dobles internas y `!m` lo marca como fijo (`ca5BypassLiteral: false`), mientras que atributos multilínea o `!0` quedarían sin detectar por línea única. En las 3 vistas reales (`login.jade`, `login2.jade`, `itinerary_list.jade`) los botones usan una sola línea y expresiones de modelo válidas.

## Comandos ejecutados (literal)
```
git rev-parse --short HEAD -> exit 0 (cecd0c3f)
git status --short -> exit 0 (vacío)
node --test tests/tools/vendor-bootstrap.test.mjs -> exit 0 (4 pass, 0 fail)
node tools/specs.mjs lint FND-006 -> exit 0 (== Resultado: PASS; 5 criterios de aceptación)
git show --stat cecd0c3f -> exit 0 (10 files changed, 279 insertions(+), 18 deletions(-))
node $env:TEMP\repro-fnd006-cecd0c3f-<guid>.mjs -> exit 0 (NEW_1 {"version":"3.4.1","disabledAfterReset":false,"resetTextCached":"itinerary.ROUTER","htmlAfterTimeout":"itinerary.ROUTER"}; NEW_2 {"bypassEs1":false,"bypassEs2":false,"ca5BypassLiteral":false}; eliminado tras ejecutarse)
git status --short (tras limpieza) -> exit 0 (vacío)
```

## Limitaciones y no verificado
- **Independencia del modelo**: Limitación aceptada: misma familia Gemini por costo (D7). El contendiente corre en tier `pro` (`Gemini Pro`) y la sesión principal en `Gemini 4 Carbon`, por lo que pertenecen a la misma familia y no se simula independencia de proveedor.
- **Verificación externa en Windows tras las correcciones (citada, no repetida en sandbox)**:
  - `npm run test:e2e` en verde (`9/9`, registrado en `reports/junit-e2e.xml` con `timestamp="2026-12-10T16:52:43.528Z"`, incluyendo los 2 casos `[FND-006 CA-2]` y `[FND-006 CA-3]` de `tests/e2e/vendor-bootstrap.e2e.mjs`).
  - `npm test` ejecutado por la persona en Windows en verde (en sandbox no corre `mock-api.test.mjs` por puertos).
- **Alcance de la reproducción en sandbox**: Sin navegador Chromium ni puertos, la entrada nueva 1 se reprodujo en Node `vm` sobre `vendor/bootstrap/js/bootstrap.js` y `master/js/modules/directives/button-loading.js` con un doble mínimo de jQuery (`2.1.3`) y de scope Angular. No se leyeron secretos ni `.env`, y no se ejecutaron `Karma`, `test:server`, `npm audit`, `gitleaks` ni `node tools/specs.mjs dod FND-006` (pendiente de guardar este informe).
