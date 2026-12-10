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
