# FND-006: Alinear el JavaScript de Bootstrap con el CSS de Bootstrap 3

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f0-fundaciones` |
| Clave anterior | — |
| Depende de | FND-001 |
| Issue | #74 |
| Rama | `fix/74-bootstrap3-js` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/` (dependencias bower y build), `master/js` |
| Endpoints `/api/v1` | — |
| Maqueta | — |
| ADR relacionados | — |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Claude (Cowork) a petición de Harold Avenia / 2026-12-10 |

## 1. Objetivo y contexto

La interfaz está hecha con Bootstrap 3: los estilos salen de `master/less/bootstrap/` (Bootstrap 3.3, `app/css/bootstrap.css` empieza con `normalize.css v3.0.2`), y las directivas de `angular-bootstrap` 0.12.1 son de la línea 3. Pero el JavaScript que se carga es Bootstrap 5:

- `master/bower.json` fija `"bootstrap": "5.3.7"` en `resolutions` (sin entrada en `dependencies`; hoy se instala 5.3.9).
- `master/gulpfile.js` (`VENDOR_FIXED`) copia `bower_components/bootstrap/dist/js/bootstrap.js` a `vendor/bootstrap/js/bootstrap.js`.
- `master/js/modules/constants.js:112` lo registra como `'bootstrap'` y `master/js/modules/config.js:26` y `:79` lo cargan bajo demanda en el estado `access` (login) y en el estado raíz de la aplicación.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | Bootstrap 5 sustituye `$.fn.button`; su interfaz jQuery solo acepta `'toggle'`, así que `element.button('loading')`/`('reset')` no hace nada: los botones «Iniciar Sesión» y «Rutear» no muestran el texto de carga ni se deshabilitan (permite envíos dobles) | `master/js/modules/directives/button-loading.js:12,16`; `login.jade:29`, `login2.jade:12`, `itinerary_list.jade:76` | Cambia: Bootstrap 3.4.1 restaura `button('loading')` |
| L2 | Bootstrap 5 sin Popper: los componentes que lo necesitan (desplegables, tooltips) fallan si se usan por su API | `vendor/bootstrap/js/bootstrap.js` | Cambia: Bootstrap 3 no usa Popper |
| L3 | Entrada `'loadGoogleMapsJS'` sin uso (resto de la tarea #90) | `master/js/modules/constants.js:69` | Se retira |

### Contrato `/api/v1`

Sin endpoints (historia transversal).

## 2. Historia de usuario

Como usuario de Ruteando, quiero que los botones de iniciar sesión y de rutear muestren que están trabajando y no acepten un segundo clic, para no enviar la misma operación dos veces.

## 3. Alcance

**Incluye**

- Fijar Bootstrap a 3.4.1 (última de la línea 3, con las correcciones de seguridad de tooltip/popover) en `dependencies` y `resolutions` de `master/bower.json`; el build sigue copiando `dist/js/bootstrap.js`.
- Prueba E2E sobre la SPA compilada y prueba de herramienta sobre `bower.json`.
- Retirar la constante sin uso `'loadGoogleMapsJS'`.

**Excluye (no tocar)**

- Los estilos (`master/less/bootstrap/`, `app/css/bootstrap*.css`): ya son Bootstrap 3.
- Migrar a Bootstrap 5 o actualizar `angular-bootstrap` (otra decisión, otra historia).
- `register_two.jade` (`data-toggle="tooltip"` sin inicializar: sin cambio de comportamiento).

**Archivos autorizados** (lista inicial; el orquestador la confirma antes de `Lista` y registra cambios en la sección 11)

- `master/bower.json`
- `master/js/modules/constants.js` (solo la entrada `'loadGoogleMapsJS'`)
- `master/gulpfile.js` (solo si la copia de `VENDOR_FIXED` necesita otra ruta)
- `master/jade/views/pages/itinerary/itinerary_list.jade` (solo `loading-status` del botón «Rutear»; D1)
- `.agents/rules/seguridad.md` (regla de atributos `data-*` de Bootstrap; D1)
- `tests/e2e/vendor-bootstrap.e2e.mjs`
- `tests/tools/vendor-bootstrap.test.mjs`
- `docs/plan/issues.md` (fila de FND-006)
- `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-006/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — `master/bower.json` declara `"bootstrap": "3.4.1"` en `dependencies` y en `resolutions`; ninguna otra versión de Bootstrap queda fijada.
- **RF-2** — En la SPA compilada, al entrar en `#/access/login`, el Bootstrap cargado es 3.4.1 (`$.fn.button.Constructor.VERSION`, `$.fn.modal.Constructor.VERSION`) y `button('loading')` pone el texto de `data-loading-text` y deshabilita el botón; `button('reset')` lo devuelve a su estado inicial.
- **RF-3** — `constants.js` no contiene `'loadGoogleMapsJS'`.
- **RF-4** — Ningún botón con la clase `button-loading` enlaza `loading-status` a un valor fijo: el botón «Rutear» de `itinerary_list.jade` usa `Itinerary.routingLoading` (hoy indefinido, falso; JOR-001 lo conecta al ruteo real), para que no arranque deshabilitado con Bootstrap 3.

**No funcionales**

- **RNF-1** (compatibilidad) — Sin errores de página (`pageerror`) al cargar `#/access/login` con el nuevo Bootstrap; `npm test` y el job `e2e` del CI en verde.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado `master/bower.json`, Entonces `dependencies.bootstrap` y `resolutions.bootstrap` valen `3.4.1` y ninguna otra clave fija otra versión de `bootstrap`.
- **CA-2** (RF-2) — Dado la SPA compilada en `#/access/login`, Cuando se carga, Entonces `jQuery.fn.button.Constructor.VERSION` y `jQuery.fn.modal.Constructor.VERSION` valen `3.4.1` y no hay errores de página.
- **CA-3** (RF-2) — Dado un botón con `data-loading-text="Cargando"` en esa página, Cuando se llama `button('loading')`, Entonces muestra «Cargando» y queda deshabilitado; Cuando se llama `button('reset')`, Entonces recupera su texto y se habilita.
- **CA-4** (RF-3) — Dado `master/js/modules/constants.js`, Entonces no contiene `loadGoogleMapsJS` ni `load-google-maps`.
- **CA-5** (RF-4) — Dado `master/jade/**/*.jade`, Entonces ninguna línea con `.button-loading` tiene `loading-status` vacío, literal (`true`, `false`, número o cadena) o ausente, y el botón «Rutear» usa `loading-status="Itinerary.routingLoading"`.

## 6. Diseño y restricciones técnicas

- Bootstrap 3.4.1 requiere jQuery ≥ 1.9.1 y < 4: la app usa jQuery 2.1.3 (`master/bower.json`).
- `bower install` del CI (`ci.yml`, job `e2e`) instala la versión fijada; `vendor_fixed` sigue copiando `dist/js/bootstrap.js` (mismo nombre en 3.4.1).
- Las pruebas E2E usan `tests/e2e/_base.mjs` (sin red externa) y la SPA compilada por `ensure-build.mjs`.
- TDD: CA-1 a CA-3 fallan antes del cambio (hoy carga 5.3.x).

**Pantallas y flujos.** Sin pantallas nuevas; cambia el estado «cargando» de los botones con `button-loading`.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[FND-006 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | herramienta | `tests/tools/vendor-bootstrap.test.mjs` |
| T-2 | CA-2 | E2E | `tests/e2e/vendor-bootstrap.e2e.mjs` |
| T-3 | CA-3 | E2E | `tests/e2e/vendor-bootstrap.e2e.mjs` |
| T-4 | CA-4 | herramienta | `tests/tools/vendor-bootstrap.test.mjs` |
| T-5 | CA-5 | herramienta | `tests/tools/vendor-bootstrap.test.mjs` |

## 8. Excepciones de cobertura

Ninguna (sin código JS de producto nuevo; `constants.js` solo pierde una entrada).

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: FND-001 (Hecha; arnés E2E).
- Riesgo: algún plugin bower declara Bootstrap como dependencia con rango ≥ 4 y `bower install` lo resuelve distinto; `resolutions` lo fija y CA-2 lo detecta en la SPA compilada.
- Riesgo: alguna pantalla usa sin saberlo una API de Bootstrap 5 (`data-bs-*`, `bootstrap.Modal`); búsqueda previa en `master/jade` y `master/js`: 0 usos.
- Riesgo aceptado (D1, contendiente #2): Bootstrap 3 aplica `disabled` en un `setTimeout(0)`; durante ese instante el botón no bloquea un segundo clic. El login lo cubre con su guardia (`login_controller.js:24`, `account.loading`); todo botón nuevo con `button-loading` necesita la misma guardia en su controlador (JOR-001 para «Rutear»).
- Riesgo aceptado (D1): Bootstrap 3.4.1 inserta `data-loading-text` como HTML sin sanitizar; hoy los tres textos son fijos o claves i18n. Regla añadida en `.agents/rules/seguridad.md`.
- Mejora futura del arnés (fuera de alcance): `tests/e2e/ensure-build.mjs` no detecta cambios en `bower_components` y `bower install` no sustituye un paquete ya instalado; en local hace falta `bower install bootstrap#3.4.1` y recompilar (el CI instala desde cero).
- Preguntas abiertas: ninguna.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/tools/vendor-bootstrap.test.mjs` | `ff612959`, `cecd0c3f` | `evidencia/FND-006/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `cecd0c3f`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada `cecd0c3f`: `2026-12-10-5-calidad-seguridad.md`, APROBADO); `npm run test:e2e` 9/9 y `npm test` en Windows; CI del PR |
| CA-2 | `tests/e2e/vendor-bootstrap.e2e.mjs` | `ff612959`, `cecd0c3f` | `evidencia/FND-006/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `cecd0c3f`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada `cecd0c3f`: `2026-12-10-5-calidad-seguridad.md`, APROBADO); `npm run test:e2e` 9/9 y `npm test` en Windows; CI del PR |
| CA-3 | `tests/e2e/vendor-bootstrap.e2e.mjs` | `ff612959`, `cecd0c3f` | `evidencia/FND-006/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `cecd0c3f`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada `cecd0c3f`: `2026-12-10-5-calidad-seguridad.md`, APROBADO); `npm run test:e2e` 9/9 y `npm test` en Windows; CI del PR |
| CA-4 | `tests/tools/vendor-bootstrap.test.mjs` | `ff612959` | `evidencia/FND-006/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `cecd0c3f`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada `cecd0c3f`: `2026-12-10-5-calidad-seguridad.md`, APROBADO); `npm run test:e2e` 9/9 y `npm test` en Windows; CI del PR |
| CA-5 | `tests/tools/vendor-bootstrap.test.mjs` | `cecd0c3f` | `evidencia/FND-006/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `cecd0c3f`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada `cecd0c3f`: `2026-12-10-5-calidad-seguridad.md`, APROBADO); `npm run test:e2e` 9/9 y `npm test` en Windows; CI del PR |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Decisión | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-10 | Se crea desde el Issue #74 (bug de base antes de MAE-004/ACC-001) | Recomendación aceptada por Harold Avenia | Harold Avenia |
| 2026-12-10 | Estado → Lista | — | Harold Avenia |
| 2026-12-10 | **[D1]** Correcciones del ciclo 1 de revisión (calidad-seguridad FAIL: ESLint `no-undef`; contendiente 2 Media): la E2E usa `globalThis` y espera por condición; RF-4/CA-5: el botón «Rutear» deja `loading-status="true"` (quedaba deshabilitado para siempre con Bootstrap 3) por `Itinerary.routingLoading`; prueba de `bower.json` estricta con alias y archivos; columna CA del plan = 5; regla de atributos `data-*` en `seguridad.md`. Alcance: `itinerary_list.jade` y `.agents/rules/seguridad.md`. Aceptados en §9: ventana de doble clic de `setTimeout(0)` (guardia en el controlador) y `ensure-build` sin vigilar `bower_components` | Revisiones del 2026-12-10 | Harold Avenia (2026-12-10) |
| 2026-12-10 | Estado → Hecha | — | Harold Avenia |
