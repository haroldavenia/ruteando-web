# Informe implementador — FND-006 — 2026-12-10

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `ca974275` (rama `fix/74-bootstrap3-js`)
- Rama / worktree: `fix/74-bootstrap3-js`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: las pruebas `[FND-006 CA-1..4]` se escribieron antes del cambio y fallaron (herramienta 2/2 en rojo en la VM de la carpeta; E2E 2/2 en rojo en Windows con la SPA compilada: versión `5.3.9` y botón sin estado de carga); pasan tras el cambio.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `master/bower.json`: `dependencies.bootstrap` y `resolutions.bootstrap` = `3.4.1` (antes solo `resolutions` = `5.3.7`, instalado 5.3.9); ninguna otra dependencia fija Bootstrap (`tests/tools/vendor-bootstrap.test.mjs`) |
| CA-2 | Cumple | `#/access/login` carga `vendor/bootstrap/js/bootstrap.js` 3.4.1: `$.fn.button.Constructor.VERSION` y `$.fn.modal.Constructor.VERSION` = `3.4.1`, sin `pageerror` (`tests/e2e/vendor-bootstrap.e2e.mjs`) |
| CA-3 | Cumple | `button('loading')` pone «Cargando» y `disabled`; `button('reset')` restaura «Enviar» y habilita (antes, con 5.3.9: sin cambio) (`tests/e2e/vendor-bootstrap.e2e.mjs`) |
| CA-4 | Cumple | `master/js/modules/constants.js` sin `loadGoogleMapsJS` (`tests/tools/vendor-bootstrap.test.mjs`) |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | Arnés E2E local (fuera de alcance) | `tests/e2e/ensure-build.mjs` | Con un `bower_components` ya instalado, `bower install` no reemplaza Bootstrap 5.3.9 aunque `bower.json` fije 3.4.1, y `ensure-build` no vigila `bower_components` («app/ al día»): hace falta `bower install bootstrap#3.4.1` y recompilar | Solo en máquinas con instalación previa; el CI instala desde cero. Candidato a mejora del arnés |

## Comandos ejecutados (literal)
```
node --test tests/tools/vendor-bootstrap.test.mjs (antes del cambio) -> exit 1 (2 fail; VM de la carpeta)
node --test tests/tools/vendor-bootstrap.test.mjs -> exit 0 (2 pass)
node tools/specs.mjs lint FND-006 -> PASS
npx playwright test (persona, Windows, build con Bootstrap 5.3.9) -> 7 pass, 2 fail ([FND-006 CA-2] recibe 5.3.9; [FND-006 CA-3] botón sin cambio)
cd master; npx --yes bower@1.8.14 install bootstrap#3.4.1 --config.interactive=false (persona) -> bootstrap#3.4.1 instalado (jquery#2.1.3)
npm run test:e2e (persona, Windows, recompilado) -> 9 pass, 0 fail
```

## Limitaciones y no verificado
- `npm test` (Karma, servidor, herramientas) en Windows: lo ejecuta la persona (verificación externa).
- Instalación limpia de bower con `resolutions` en el CI: se verifica en el job `e2e` del PR.
- Revisión visual de pantallas que usan `button-loading` (login, «Rutear»): cubierta por CA-3 sobre el plugin; sin prueba con backend real.

## Adenda — correcciones del ciclo 1 (D1), 2026-12-10

En respuesta a `2026-12-10-3-calidad-seguridad.md` (FAIL: #1 Alta) y `2026-12-10-2-contendiente.md` (#1 y #2 Media, #3–#6 Baja).

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| C-S #1 Alta (ESLint `no-undef` en la E2E) | `tests/e2e/vendor-bootstrap.e2e.mjs` usa `globalThis` en el código del navegador | `npx --yes eslint@10.15.0 tests/e2e/vendor-bootstrap.e2e.mjs tests/tools/vendor-bootstrap.test.mjs master/js/modules/constants.js` → exit 0, sin problemas |
| Contendiente #1 Media («Rutear» bloqueado con Bootstrap 3) | `itinerary_list.jade:76`: `loading-status="true"` → `Itinerary.routingLoading`; RF-4/CA-5 | `[FND-006 CA-5]` (rojo antes del cambio de la vista, verde después) |
| Contendiente #2 Media (ventana de `setTimeout(0)`) | Aceptado en §9: guardia en el controlador (login ya la tiene; JOR-001 para «Rutear») | — |
| Contendiente #3 Baja (falso verde en CA-1) | Detector `esBootstrap` (clave, repositorio `twbs/bootstrap`, `bootstrap#…`, archivos `.zip`/`.tar.gz`) en los tres bloques; exige exactamente `dependencies` y `resolutions` = 3.4.1 | `[FND-006 CA-1]` (2 pruebas) |
| Contendiente #4 Baja (`ensure-build`) | Anotado en §9 como mejora futura del arnés | — |
| Contendiente #5 / C-S #2 Baja (HTML sin sanitizar en `data-loading-text`) | Regla en `.agents/rules/seguridad.md` | — |
| Contendiente #6 Baja (columna CA del plan) | `docs/plan/issues.md`: 5 | — |
| C-S #3 Baja (espera fija de 50 ms) | La E2E espera por condición (máx. 2 s) | `[FND-006 CA-3]` |

```
node --test tests/tools/vendor-bootstrap.test.mjs -> exit 0 (4 pass; antes del cambio de la vista: CA-5 en rojo)
node tools/specs.mjs lint FND-006 -> PASS (5 criterios de aceptación)
node tools/validate-harness.mjs . -> exit 0
npx --yes eslint@10.15.0 (3 archivos JS/MJS del diff) -> exit 0
```
Pendiente de la persona: `npm run test:e2e` y `npm test` en Windows tras estas correcciones.
