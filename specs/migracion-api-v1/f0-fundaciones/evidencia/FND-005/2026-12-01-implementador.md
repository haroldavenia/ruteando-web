# Informe implementador — FND-005 — 2026-12-01

- Agente / modelo efectivo: implementador (subagente del orquestador) / modelo de la sesión (`inherit`)
- Commit evaluado: `0ff02b62` (rama `feat/99-sistema-ui`; código de la historia en la base desde `e72f50a7`)
- Rama / worktree: `feat/99-sistema-ui` (workspace principal)
- Tipo de trabajo: regularización — verificar y completar, sin reescribir.

> El informe anterior `2026-11-20-implementador.md` no se sobrescribe. Debe moverse a `evidencia/FND-005/historico/` (movimiento que hace la persona con git; ver bloque de commits del orquestador).

## Veredicto
PASS WITH GAPS. Los seis CA tienen pruebas `[FND-005 CA-n]` que fallan con el error introducido y vuelven a pasar con el código real. Hueco: Karma (ChromeHeadless) y Playwright no se pueden ejecutar en el sandbox. Las suites Karma de FND-005 se ejecutaron en un arnés Node con AngularJS 1.3.15 y angular-mocks reales. El E2E de CA-6 se sustituyó por un arnés Node sobre la maqueta. Hace falta ejecutar en CI o en local `npm run test:unit -- --spec FND-005`, `npm run test:integration` y `npm run test:e2e -- --grep FND-005`.

No hizo falta cambiar código ni pruebas: ningún CA quedó sin prueba que lo detecte.

## Resultado por criterio
| CA | Prueba (archivo:línea) | Error introducido (copia o memoria, nunca en el repo) | Con el error | Con el código real | Resultado |
| --- | --- | --- | --- | --- | --- |
| CA-1 | `tests/tools/sistema-ui.test.mjs:11` | En la copia `$env:TEMP\fnd005-mutroot`, el encabezado `## 4. Accesibilidad` se cambia por `## Accesib-retirada` | FAIL (y `node tools/specs.mjs lint-ui`: `[FAIL] sección «Accesibilidad»`, exit 1) | PASS (copia restaurada) | Cumple |
| CA-1 | `tests/tools/i18n.test.mjs:45` | En la copia, se borra `ui.actions.retry` de `master/i18n/es_AR.json` | FAIL | PASS | Cumple |
| CA-2 | `tests/tools/sistema-ui.test.mjs:17` | En la copia de `docs/ui/maquetas/index.html`, `id="paq-002"` pasa a `id="paq-002-roto"` | FAIL (y `node tools/specs.mjs lint PAQ-002`: `[FAIL] maqueta docs/ui/maquetas/index.html#paq-002 existe`, exit 1) | PASS | Cumple |
| CA-3 | `tests/unit/sistema-ui/rw_components.spec.js:37` | `rw-data-table.js`: `scope.page * scope.size + 1` → `scope.page * scope.size` (rango 20–40) | FAIL | PASS | Cumple (arnés Node; Karma no verificado) |
| CA-3 | `tests/unit/sistema-ui/rw_components.spec.js:37` | `scope.onPage({ page: page })` → `scope.onPage({ page: page + 1 })` | FAIL | PASS | Cumple (arnés Node) |
| CA-3 | `tests/unit/sistema-ui/rw_components.spec.js:52` | Se inyecta un `$watch('page')` que vacía `selection` al cambiar de página | FAIL | PASS | Cumple (arnés Node) |
| CA-4 | `tests/unit/sistema-ui/rw_components.spec.js:104` | `rw-list-state.js`: el botón «Reintentar» pasa de `ng-click="vm.retry()"` a `ng-click="vm.current()"` | FAIL (`Expected spy to have been called`) | PASS | Cumple (arnés Node) |
| CA-4 | `tests/unit/sistema-ui/rw_components.spec.js:104` | `vm.hasCreate = !!$attrs.create` → `vm.hasCreate = false` (sin acción de crear) | FAIL | PASS | Cumple (arnés Node) |
| CA-4 | `tests/unit/sistema-ui/rw_components.spec.js:104` | Se ignora `empty-text`: `(vm.emptyText \|\| 'ui.state.empty')` → `('ui.state.empty')` | FAIL | PASS | Cumple (arnés Node) |
| CA-5 | `tests/unit/sistema-ui/rw_components.spec.js:136` | `rw-status-badge.js`: `unattended: ['warning', …]` → `['info', …]` | FAIL | PASS | Cumple (arnés Node) |
| CA-5 | `tests/unit/sistema-ui/rw_components.spec.js:136` | Plantilla sin icono: `<em class="fa {{ icon }}"` → `<em class="fa"` | FAIL (`Expected false to be true`) | PASS | Cumple (arnés Node) |
| CA-5 | `tests/unit/sistema-ui/rw_components.spec.js:136` | La etiqueta del catálogo no se aplica: `scope.text = text` → `scope.text = key` | FAIL | PASS | Cumple (arnés Node) |
| CA-5 | `tests/integration/master-domains-svc/master_domains.contract.spec.js:54` | Se borra la entrada `unattended` de `RW_STATUS_TONES` | FAIL (contrato y unitaria :136) | PASS | Cumple (arnés Node con el fixture real `get__master-domains`) |
| CA-6 | `tests/e2e/sistema-ui.e2e.mjs:8` | Maqueta en memoria: `<details class="states"` → `<details class="statez"` | FAIL en el arnés sustituto (33 fallos) | PASS (33 pantallas, 0 fallos) | No verificado con Playwright; Cumple en el arnés sustituto |
| CA-6 | `tests/e2e/sistema-ui.e2e.mjs:8` | `show()` deja de leer el ancla: `getElementById(id)` → `getElementById('inicio')` | FAIL (34 fallos) | PASS | Ídem |
| CA-6 | `tests/e2e/sistema-ui.e2e.mjs:8` | Error de JS en `show()` (`noExiste();`) | FAIL (`sin errores de script noExiste is not defined`). El arnés termina además con una excepción no capturada; el exit code es 1 igualmente | PASS | Ídem |
| CA-6 | `tests/e2e/sistema-ui.e2e.mjs:24` | El enlace `#emp-001` pasa a `data-roles="super_admin,tenant_admin,agent"` | FAIL (`agent: #emp-001 oculto`) | PASS | Ídem |

Las mutaciones de CA-3 a CA-6 se aplicaron en memoria. El arnés lee el fuente, sustituye el texto (`--mut <json>`) y lo ejecuta en `vm`. Los JSON están en `$env:TEMP\fnd005-harness\mut-*.json`. Las de CA-1 y CA-2 se aplicaron en una copia en `$env:TEMP\fnd005-mutroot` y se restauraron. El repo no se modificó.

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | CA-5 (redacción) | `master/js/modules/directives/rw-status-badge.js` (`scope: { key: '=' }`) | La spec escribe `key='unattended'`, pero `key` es una expresión (`=`). Si se usa el literal tal cual en una vista, se evalúa `scope.unattended` (undefined) y la insignia sale `muted` sin texto. La prueba usa `key="status"` con `status: 'unattended'`, que es el uso correcto; el literal sería `key="'unattended'"`. | Solo documental. No se cambia la spec (fuera del rol); se propone al orquestador aclarar la notación. |
| 2 | Informativa | Arnés | — | `npm run test:unit:quiet` / `test:integration:quiet`: `ChromeHeadless failed 2 times (cannot start)`. Playwright quedó colgado más de 120 s levantando `webServer` (puertos) y se canceló. | Karma y E2E no verificados en el sandbox. |

## Comandos ejecutados (literal)
```
npm run test:unit:quiet -> exit 1: "ERROR [launcher]: ChromeHeadless failed 2 times (cannot start). Giving up." (No verificado: el sandbox no arranca Chrome)
npm run test:integration:quiet -> exit 1: mismo error de ChromeHeadless (No verificado)
npx playwright test tests/e2e/sistema-ui.e2e.mjs -> sin salida en más de 120 s (webServer: mock-api :4010 y server :3100); cancelado. No verificado. No se reintentó `npm run test:e2e` (mismo webServer, más la compilación Gulp).
npx -y eslint@10.15.0 ... -> exit 1: npm ENOTFOUND registry.npmjs.org (sin red)
node "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o $env:TEMP\fnd005-eslint.json master/js/modules/directives/rw-confirm.js master/js/modules/directives/rw-data-table.js master/js/modules/directives/rw-form-actions.js master/js/modules/directives/rw-list-state.js master/js/modules/directives/rw-page-head.js master/js/modules/directives/rw-status-badge.js tests/unit/sistema-ui/rw_components.spec.js tests/integration/master-domains-svc/master_domains.contract.spec.js tests/tools/sistema-ui.test.mjs tests/e2e/sistema-ui.e2e.mjs -> exit 0 (eslint 10.15.0 de la caché de npx; 10 archivos, 0 errores, 0 avisos)
node tools/lint-diff.mjs --report $env:TEMP\fnd005-eslint.json --base angularjs-main -> exit 0: "Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo)."
npm run coverage:diff -- --base angularjs-main -> exit 0: "N/A: el diff no contiene líneas ejecutables de código fuente." (la rama solo cambia la spec respecto de angularjs-main; el código ya está en la base)
node --test --test-name-pattern="FND-005" tests/tools/sistema-ui.test.mjs tests/tools/i18n.test.mjs -> exit 0: 3 pass, 0 fail
node tools/specs.mjs lint-ui -> exit 0: 6 [PASS], "Resultado: PASS"
node tools/specs.mjs lint FND-005 -> exit 0: "Resultado: PASS"
node tools/specs.mjs legacy-scan --id FND-005 -> exit 0: "Total 0; bloqueantes 0"
node tools/specs.mjs dod FND-005 -> FAIL solo por faltar los informes de validador, contendiente y calidad-seguridad (esperado en esta fase)
npm test -> exit 1: 68 tests, 63 pass, 5 fail, todos por "connect EACCES 127.0.0.1" (sockets del sandbox); ninguno de FND-005
node $env:TEMP\fnd005-harness\run.cjs . --grep "[FND-005 " tests/unit/sistema-ui/rw_components.spec.js tests/integration/master-domains-svc/master_domains.contract.spec.js -> exit 0: "Resumen: 12 PASS, 0 FAIL" (11 unitarias + 1 de contrato)
node $env:TEMP\fnd005-harness\run.cjs . --mut $env:TEMP\fnd005-harness\mut-<caso>.json --grep "[FND-005 " <mismas suites> -> exit 1 en los 10 casos de CA-3, CA-4 y CA-5 (tabla)
node $env:TEMP\fnd005-harness\maqueta.cjs docs/ui/maquetas/index.html -> exit 0: "Maqueta CA-6: 33 pantallas, 0 fallo(s)"
node $env:TEMP\fnd005-harness\maqueta.cjs docs/ui/maquetas/index.html --mut $env:TEMP\fnd005-harness\mut-CA6<x>.json -> exit 1 en los 4 casos (tabla)
node --test --test-name-pattern="FND-005" tests/tools/sistema-ui.test.mjs tests/tools/i18n.test.mjs   (en $env:TEMP\fnd005-mutroot, con y sin mutación) -> FAIL con error / PASS restaurado (tabla)
```

Regresión informativa en el arnés Node: todas las suites de `tests/integration` dan 17 PASS y 0 FAIL. `tests/unit` da 110 PASS y 19 FAIL. Los 19 fallos son de FND-002, FND-003 y FND-004 y se deben solo a matchers que el Jasmine mínimo del arnés no implementa (`toBeCloseTo`, `toThrowError`, `jasmine.clock`, `jasmine.objectContaining`, `$provide` en módulo). No son regresiones y no afectan a FND-005.

## Limitaciones y no verificado
- **Karma (ChromeHeadless): No verificado.** El sandbox no arranca Chrome. En su lugar, `$env:TEMP\fnd005-harness\run.cjs` ejecuta en `vm` los archivos reales `angular.js` 1.3.15, `angular-mocks.js`, `tests/helpers/app-shim.js`, todos los `tests/helpers/sources.json` y las suites reales sin modificar. Usa un DOM mínimo propio (`mini-dom.cjs`: parser HTML, jqLite, `querySelector[All]` con descendiente, clase y atributo) y un Jasmine mínimo. `$compile` sí se ejecuta sobre ese DOM (`ng-repeat`, `ng-if`, `ng-switch`, `ng-transclude`, `ng-disabled`, `ng-model`, `form`). Lo que el arnés no replica: el motor de layout y CSS, los eventos nativos (se usa `triggerHandler`, igual que las pruebas) y el parser HTML5 completo (no inserta `tbody` implícito; las plantillas lo traen explícito).
- **Playwright (CA-6): No verificado.** El sustituto `maqueta.cjs` parsea la maqueta real, ejecuta su `<script>` real y deduce la visibilidad de las clases `.on` y `.hide`. Antes comprueba que la CSS de la maqueta mapea esas clases a `display`. No mide visibilidad real ni captura `pageerror` del navegador.
- **Cobertura:** `coverage:diff` da N/A porque el diff contra `angularjs-main` no tiene código. No se pudo regenerar `coverage/unit/lcov.info` (Karma). La cobertura de los `rw-*.js` no se midió en esta sesión.
- ESLint se ejecutó con el binario 10.15.0 de la caché local de npx, porque `npx -y` no tiene red.

## Archivos tocados
- `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-005/2026-12-01-implementador.md` (nuevo; este informe)

Sin cambios en código, pruebas ni spec. Los artefactos del arnés viven solo en `$env:TEMP\fnd005-harness\` y `$env:TEMP\fnd005-mutroot\`.

## Commits propuestos (los ejecuta la persona)
1. `docs(FND-005): informe del implementador de la regularización` + `Spec: FND-005`
   - `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-005/2026-12-01-implementador.md`
2. `chore(FND-005): mover el informe del implementador anterior a histórico` + `Spec: FND-005` (con `git mv`)
   - `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-005/2026-11-20-implementador.md` → `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-005/historico/2026-11-20-implementador.md`

## Adenda 2026-12-01 · verificación externa (Harold Avenia, Windows)

Ejecutado fuera del sandbox sobre `feat/99-sistema-ui` (commit `92ed8942`):

| Comando | Resultado |
| --- | --- |
| `npm run test:unit:quiet` / `coverage:unit` | 129 pruebas, 0 fallos, 0 errores (Karma, ChromeHeadless; `reports/junit-unit.xml`) |
| Cobertura por archivo (`.tmp/cov-files.mjs`) | `rw-confirm.js` 17/17 · `rw-data-table.js` 43/43 · `rw-form-actions.js` 3/3 · `rw-list-state.js` 7/7 · `rw-page-head.js` 3/3 · `rw-status-badge.js` 12/12 (todas 100 %) |
| `npm run test:e2e -- --grep FND-005` | 2 pruebas `[FND-005 CA-6]`, 0 fallos (Playwright, chromium; `reports/junit-e2e.xml`) |
| `coverage:diff --base angularjs-main` | N/A: la rama no cambia código (regularización); se usa la cobertura por archivo |

Los puntos «No verificado» de este informe (Karma y Playwright) quedan verificados.

## Adenda 2 2026-12-01 · correcciones del ciclo 1 de revisión (D6, D7)

Autor: Claude (Cowork), a petición de Harold Avenia («adelante»; idiomas es, pt_BR, en). Sobre `d7f361be`. TDD: las pruebas nuevas se ejecutaron primero contra el código de `d7f361be` y fallaron (Karma: 12 de 141; contrato: `returned`/`planned` inventados; arnés: contraste e i18n), y pasan tras el cambio. Ejecutado en Chromium headless (Linux) con el mismo `karma.conf.cjs`.

| Hallazgo (revisor) | Corrección | Prueba `[FND-005 …]` |
| --- | --- | --- |
| Contendiente 1, 8 | `rw-data-table`: filas no objeto descartadas, rastreo por id solo si todos son únicos (si no, por posición), filas sin id no seleccionables, `selection` no arreglo tolerada, checkbox de cabecera desactivado sin filas seleccionables | CA-3 «filas sin id, duplicadas o nulas…» |
| Contendiente 2; calidad-seguridad 5 | `page`/`size`/`total` normalizados (texto de dígitos, `NaN`, negativos, fuera de rango, `size` 0 → 20); `go()` nunca emite una página inválida o la actual | CA-3 «normaliza page, size y total…» |
| Contendiente 9 | Dirección de orden sin distinguir mayúsculas ni espacios | CA-3 «el orden acepta la dirección en mayúsculas» |
| Contendiente 3; calidad-seguridad 3, 6 | `rw-confirm`: un diálogo por botón, no ejecuta tras `$destroy`, cancelar sin rechazo sin manejar, listener retirado; `rw-dialog` (role, aria-modal, aria-labelledby/-describedby en la ventana `.modal`), `rw-focus-trap`, `rw-autofocus` en «Cancelar» y foco devuelto | CA-4 «doble clic…», «rw-dialog… foco», «abre el modal… devuelve el foco» |
| Contendiente 4, 7; validador 1; calidad-seguridad 1 | `rw-status-badge`: `hasOwnProperty`, contador de petición (respuesta vieja descartada), `$watchGroup(key, domain, label)`, sin clave → «Sin estado», texto `ui.status.<Dominio>.<clave>` antes que el catálogo (que llega en inglés), catálogo que falla tolerado | CA-5 «Object.prototype…», «respuesta vieja…», «sin clave…», «con $translate…» |
| Calidad-seguridad 4 | Iconos de FontAwesome 4.3: `fa-hand-o-up`, `fa-ellipsis-h`; `planned` y `returned` retirados (no existen en el backend) | Contrato CA-5 (incluye `JourneyStatus` y prohíbe claves inventadas) |
| Contendiente 5; calidad-seguridad 2 | Contraste ≥ 4,5:1: oscurecido por tono (18–25 %), `@rw-muted-text` (5,4:1), «Cambios sin guardar» en `darken(@rw-warning, 25%)`; maqueta alineada | Arnés CA-5 «contraste… LESS» y «… maqueta» |
| Contendiente 6 (CSTI) | `rwText` (filtro y servicio, `rw-text.js`): solo traduce claves i18n; cualquier otro texto se muestra tal cual. Usado en todos los `rw-*` y en `RwConfirm` | CA-3 «con angular-translate real… (CSTI)», CA-3/CA-4 textos `{{7*7}}` |
| Contendiente 10 | `rw-list-state`: error objeto → texto genérico; «Reintentar» una vez por estado. `rw-form-actions`: sin formulario → Guardar desactivado. Aviso al salir con cambios: patrón obligatorio por pantalla (`ui.form.leave`) | CA-4 «un error como objeto…», CA-3 cabecera/formulario |
| Validador 2, 3; contendiente 11; calidad-seguridad 7 | Maquetas `#mae-009` y `#jor-003` sin `returned`/`Planificada`; `sistema-ui.md` documenta `create-text`, `id-field`, `caption`, `rwText`, FA 4.3 y la regla CSTI; plural «Seleccionados: N»; §3 con `i18n.test.mjs` | Arnés CA-2 «estados reales del backend» |
| Idiomas (D7) | `master/i18n/pt_BR.json` con `ui.*` y `errors.*`; `ui.status.*` y `ui.form.leave` en es, en, pt_BR y es_AR | Arnés CA-1 (paridad con pt_BR) y CA-5 (etiquetas de estado) |

Resultados:

| Comando | Resultado |
| --- | --- |
| `npm run test:unit:quiet` (Chromium headless) | 141 de 141 |
| `SUITE=integration` Karma | 19 de 19 |
| Cobertura de líneas `rw-*.js` | 100 % en los 7 archivos (`rw-text.js` incluido) |
| `node --test tests/tools/sistema-ui.test.mjs tests/tools/i18n.test.mjs` | 10 de 10 |
| ESLint 10.15.0 (11 archivos) | 0 errores, 0 avisos |
| `specs.mjs lint FND-005` / `lint-ui` | PASS / PASS |

Verificación externa (Harold Avenia, Windows, sobre `c59067cc`):

| Comando | Resultado |
| --- | --- |
| `npm run test:unit:quiet` / `coverage:unit` | 141 de 141; global: líneas 97,62 %, ramas 96,69 % |
| `npm run test:integration:quiet` | 19 de 19 |
| Cobertura por archivo (`.tmp/cov-files.mjs`) | `rw-confirm.js` 60/60 · `rw-data-table.js` 66/66 · `rw-form-actions.js` 3/3 · `rw-list-state.js` 15/15 · `rw-page-head.js` 3/3 · `rw-status-badge.js` 24/24 · `rw-text.js` 17/17 (todas 100 %) |
| `npm run test:e2e -- --grep FND-005` | Gulp recompiló la app (estilos e i18n nuevos); 2 de 2 `[FND-005 CA-6]` |

Pendiente: verificación focalizada (validador y contendiente) sobre `c59067cc`.

## Adenda 3 2026-12-01 · correcciones del ciclo 2 (D8)

Autor: Claude (Cowork), a petición de Harold Avenia. Sobre `c59067cc` y la verificación focalizada (validador APROBADO; contendiente RECHAZADO). TDD: 4 pruebas nuevas fallaban con `c59067cc` y pasan tras el cambio.

| Hallazgo (contendiente, focalizada) | Corrección | Prueba `[FND-005 …]` |
| --- | --- | --- |
| Alta: ui-bootstrap 0.12.1 enfoca la ventana tras `rw-autofocus` y Mayús+Tab escapa | Atributo `autofocus` en «Cancelar» (la ventana ya no se enfoca a sí misma); `rw-focus-trap` escucha en la ventana `.modal` | CA-4 «con la ventana de ui-bootstrap el foco queda en Cancelar…» |
| Alta: dos `ask()` directos apilan dos diálogos | `RwConfirm.ask` devuelve el diálogo abierto | CA-4 «con un diálogo abierto, otra llamada a ask()…» |
| Media: ids `1` y `'1'` rompen `track by` | Unicidad por `String(id)` | CA-3 «filas sin id, duplicadas o nulas…» |
| Media/Baja: la insignia no cambia de idioma | Escucha `$translateChangeSuccess` | CA-5 «la insignia se actualiza al cambiar de idioma» |
| Baja: `driver` y estados por pantalla en maquetas | Fuera de alcance (D6) | — |

Resultados (Chromium headless, Linux): Karma unit 144/144, integración 19/19; cobertura de líneas 100 % en las 7 `rw-*` (`rw-confirm.js` 66/66, `rw-status-badge.js` 25/25); ESLint 0. Comprobación adicional con **ui-bootstrap 0.12.1 real** (`master/bower_components/angular-bootstrap/ui-bootstrap-tpls.js`, Karma aparte, no versionada porque el CI no instala bower): foco en «Cancelar» tras abrir, Mayús+Tab desde la ventana vuelve al último botón, `aria-labelledby` en la ventana, mensaje `{{7*7}}` sin evaluar y `ask()` repetido devuelve el mismo diálogo.

Verificación externa (Harold Avenia, Windows, sobre `a4ff0ed0`): Karma unit e integración en verde, cobertura 100 % en las 7 `rw-*`, E2E `[FND-005 CA-6]` 2 de 2.

Ciclo 3: contendiente APROBADO sobre `a4ff0ed0` (ver `2026-12-01-contendiente.md`).

## Adenda 4 2026-12-01 · observación del ciclo 3 (D9)

Autor: Claude (Cowork). `RwConfirm.ask()` con un diálogo abierto devuelve `$q.reject('busy')` en vez de la promesa del diálogo en curso, para que otra acción nunca herede su confirmación. Prueba `[FND-005 CA-4] con un diálogo abierto, otra llamada a ask() se rechaza (busy)…` (falla con `a4ff0ed0`: la acción B se ejecutaba al confirmar A). Karma 144/144, cobertura `rw-confirm.js` 66/66, ESLint 0; comprobación con ui-bootstrap 0.12.1 real en verde.
