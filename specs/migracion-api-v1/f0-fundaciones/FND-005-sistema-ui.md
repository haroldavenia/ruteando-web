# FND-005: Sistema de interfaz y maquetas de las pantallas nuevas

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f0-fundaciones` |
| Clave anterior | F0-05 · `UI-SYSTEM` |
| Depende de | FND-001, FND-003 |
| Issue | #99 |
| Rama | `feat/99-sistema-ui` |
| Pull Request | #101 |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | — |
| Maqueta | `docs/ui/maquetas/index.html#fnd-005` |
| ADR relacionados | ADR-0002, ADR-0004, ADR-0006 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Definir y construir los componentes y patrones de interfaz que usarán todas las pantallas migradas y nuevas (listado, formulario, detalle, mapa, asistente, estados de carga/vacío/error, diálogos, insignias de estado), sobre el tema Angle/Bootstrap 3 existente, con maquetas navegables como referencia para cada spec.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | Listados con paginación de cliente, buscador y selección (`table-checkall`, `pagination`) | `master/js/modules/directives/table-checkall.js; pagination.js` | Cambia: `rw-data-table` con página de servidor |
| L2 | Mensajes con `message.show` / `notify` | `master/js/modules/services/message.js; notify.service.js` | Se mantiene; se usa desde `rw-list-state` y `ErrorMessages` |
| L3 | Confirmaciones con `ngDialog` y plantillas `tpl.*` | `controladores *_controller.js` | Cambia: `rw-confirm` reutilizable |
| L4 | Menú lateral desde `server/sidebar-menu.json` | `modules/controllers/sidebar-menu.js` | Cambia: menú por rol (ACC-005) con iconos y secciones |

### Contrato `/api/v1`

Sin endpoints propios (historia transversal).

## 2. Historia de usuario

Como integrante del equipo (diseño, desarrollo, QA), quiero un sistema de interfaz y maquetas navegables de todas las pantallas, para implementar y revisar cada pantalla contra una referencia común.

## 3. Alcance

**Incluye**

- `docs/ui/sistema-ui.md`, `docs/ui/maquetas/index.html` (todas las pantallas salvo la app móvil del conductor), directivas AngularJS reutilizables (`rw-list-state`, `rw-data-table`, `rw-status-badge`, `rw-confirm`, `rw-form-actions`, `rw-page-head`), estilos en `master/less/custom/ruteando-ui.less`, claves i18n base (`ui.*` en `master/i18n`).

**Excluye (no tocar)**

- Rediseño de marca o cambio de framework CSS.
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (lista inicial; el orquestador la confirma antes de `Lista` y registra cambios en la sección 11)

- `docs/ui/**`
- `master/js/modules/directives/rw-*.js`
- `master/less/custom/ruteando-ui.less`
- `master/less/app.less` (import)
- `master/i18n/{es,en,es_AR,pt_BR}.json` (ui.*, errors.*; `pt_BR.json` nuevo; D7)
- `tests/tools/i18n.test.mjs` (pruebas `[FND-005 …]`; D6)
- `tests/helpers/sources.json`
- `tests/unit/sistema-ui/**`
- `tests/integration/master-domains-svc/**` (tonos de insignia)
- `tests/tools/sistema-ui.test.mjs`
- `tests/e2e/sistema-ui.e2e.mjs`
- `.agents/skills/disenar-pantalla/SKILL.md`
- `docs/architecture/adr/0006-sistema-ui.md`
- `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-005/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Documentar tokens (color, tipografía, espaciado), patrones de pantalla y reglas de accesibilidad en `docs/ui/sistema-ui.md`
- **RF-2** — Publicar maquetas HTML navegables de cada pantalla en alcance, con un ancla por spec (`#<id>`)
- **RF-3** — Implementar las directivas base reutilizables con pruebas unitarias
- **RF-4** — Mostrar estados de carga, vacío y error uniformes en listados y detalles
- **RF-5** — Mostrar insignias de estado con color y texto (nunca solo color) desde los catálogos

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en los idiomas de la plataforma: `es`, `en` y `pt_BR` (y `es_AR` mientras exista; D7).
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado `docs/ui/sistema-ui.md`, Cuando `node tools/specs.mjs lint-ui`, Entonces lista las secciones obligatorias (tokens, componentes, patrones, accesibilidad, i18n) sin faltantes
- **CA-2** (RF-2) — Dado cada spec con cambios de interfaz, Cuando `node tools/specs.mjs lint <ID>`, Entonces su campo Maqueta apunta a un ancla existente en `docs/ui/maquetas/index.html`
- **CA-3** (RF-3) — Dado `<rw-data-table>` con 45 elementos y página 2 de 20, Entonces muestra «21–40 de 45», emite `onPage(2)` al cambiar y la selección persiste entre páginas
- **CA-4** (RF-4) — Dado `<rw-list-state state='error' retry='reload()'>`, Cuando pulso «Reintentar», Entonces se llama `reload()`; con `state='empty'` muestra el texto de vacío y la acción de crear
- **CA-5** (RF-5) — Dado `<rw-status-badge domain="PackageStatus" key="'unattended'">` (`key` es una expresión AngularJS; en pantallas, `key="pkg.status"`), Entonces muestra la etiqueta en el idioma activo (`ui.status.PackageStatus.unattended`; si falta, la del catálogo), un icono y el tono de advertencia
- **CA-6** (RF-2) — Dado las maquetas navegables, Cuando corro el E2E, Entonces cada pantalla abre por su ancla sin errores, documenta su estado de error y el menú respeta el rol (la comparación maqueta↔pantalla de paquetes pasa a PAQ-002, D3)

## 6. Diseño y restricciones técnicas

Implementado (ver §11):

- `docs/ui/sistema-ui.md`: tokens, componentes, patrones, accesibilidad e i18n (validado por `node tools/specs.mjs lint-ui`).
- `docs/ui/maquetas/index.html`: maquetas navegables con un ancla por spec (`#<id>`) y selector de rol para el menú (D4).
- Directivas `master/js/modules/directives/rw-*.js` (`rw-list-state`, `rw-data-table`, `rw-status-badge`, `rw-confirm`, `rw-form-actions`, `rw-page-head`) con plantilla en línea, sin `rw-*.jade` (D2); registradas en `tests/helpers/sources.json`.
- `rw-status-badge`: catálogo local de tonos e iconos por dominio (`PackageStatus`, `JourneyStatus`, `GeocodingStatus`, `InvitationStatus`); etiqueta desde i18n; la prueba de contrato contra los catálogos reales vive en `tests/integration/master-domains-svc/` (FND-003).
- Estilos en `master/less/custom/ruteando-ui.less`, importado desde `master/less/app.less`. Paleta del tema Angle actual, ajustable por tokens (D5).
- Textos `ui.*` en `master/i18n/{es,en,pt_BR,es_AR}.json` (versionados; `app/i18n` es salida del build); etiquetas de estado en `ui.status.<Dominio>.<clave>` (D6).
- `rwText` (`rw-text.js`, filtro y servicio): los componentes traducen solo claves i18n; cualquier otro texto se muestra tal cual y nunca se evalúa (CSTI, D6).
- Robustez (D6): `rw-data-table` normaliza `page`/`size`/`total` y filas sin id o nulas; `rw-confirm` abre un solo diálogo, no ejecuta tras destruir la pantalla, nombra el diálogo (`rw-dialog`) y atrapa el foco (`rw-focus-trap`); `rw-status-badge` usa `hasOwnProperty`, descarta respuestas viejas y observa `key`, `domain` y `label`; iconos de FontAwesome 4.3.
- Contraste ≥ 4,5:1 en insignias y textos secundarios (`@rw-muted-text`), comprobado por `tests/tools/sistema-ui.test.mjs` sobre el LESS y la maqueta (D6).
- Pruebas: `tests/tools/sistema-ui.test.mjs` e `i18n.test.mjs` (CA-1, CA-2), `tests/unit/sistema-ui/rw_components.spec.js` (CA-3, CA-4, CA-5), `master_domains.contract.spec.js` (CA-5), `tests/e2e/sistema-ui.e2e.mjs` (CA-6).

**Pantallas y flujos.** Patrones: listado (cabecera + filtros + tabla/tarjetas + paginación + acciones por fila/lote), formulario (secciones + acciones fijas + cambios sin guardar), detalle (resumen + pestañas), asistente (pasos), mapa (panel lateral + capa). Ver `docs/ui/sistema-ui.md`. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

| Estado ui-router | Vista | Roles | Cambio |
| --- | --- | --- | --- |
| `(transversal)` | directivas `rw-*` (plantilla en línea) | todos | Componentes base |

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[FND-005 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | arnés | `tests/tools/i18n.test.mjs` |
| T-2 | CA-1 | arnés | `tests/tools/sistema-ui.test.mjs` |
| T-3 | CA-2 | arnés | `tests/tools/sistema-ui.test.mjs` |
| T-4 | CA-3 | unitaria | `tests/unit/sistema-ui/rw_components.spec.js` |
| T-5 | CA-4 | unitaria | `tests/unit/sistema-ui/rw_components.spec.js` |
| T-6 | CA-5 | contrato | `tests/integration/master-domains-svc/master_domains.contract.spec.js` |
| T-7 | CA-5 | unitaria | `tests/unit/sistema-ui/rw_components.spec.js` |
| T-8 | CA-6 | e2e | `tests/e2e/sistema-ui.e2e.mjs` |
| T-9 | CA-5 | arnés | `tests/tools/sistema-ui.test.mjs` (contraste), `tests/tools/i18n.test.mjs` (etiquetas de estado) |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: FND-001 (Hecha) y FND-003 (Hecha: catálogos de estado para `rw-status-badge`).
- Regularización: el código se integró en `angularjs-main` antes de aprobar la spec (commit `e72f50a7`, sin PR). Falta la revisión independiente (validador, contendiente, calidad-seguridad) sobre todos los archivos de la §3.
- Riesgos: El tema Angle usa Bootstrap 3 y jQuery: las directivas no deben depender de plugins nuevos.
- Pregunta resuelta (D5): paleta del tema Angle actual, ajustable por tokens.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/tools/i18n.test.mjs`, `tests/tools/sistema-ui.test.mjs` | `e72f50a7`, `c59067cc` | `evidencia/FND-005/2026-12-01-implementador.md` (adendas 1–4), `2026-12-01-validador.md`, `2026-12-01-contendiente.md` (veredicto final; ciclos en `historico/`), `2026-12-01-calidad-seguridad.md`; CI PR #101 verde |
| CA-2 | `tests/tools/sistema-ui.test.mjs` | `e72f50a7`, `c59067cc` | `evidencia/FND-005/2026-12-01-implementador.md` (adendas 1–4), `2026-12-01-validador.md`, `2026-12-01-contendiente.md` (veredicto final; ciclos en `historico/`), `2026-12-01-calidad-seguridad.md`; CI PR #101 verde |
| CA-3 | `tests/unit/sistema-ui/rw_components.spec.js` | `e72f50a7`, `c59067cc`, `a4ff0ed0` | `evidencia/FND-005/2026-12-01-implementador.md` (adendas 1–4), `2026-12-01-validador.md`, `2026-12-01-contendiente.md` (veredicto final; ciclos en `historico/`), `2026-12-01-calidad-seguridad.md`; CI PR #101 verde |
| CA-4 | `tests/unit/sistema-ui/rw_components.spec.js` | `e72f50a7`, `c59067cc`, `a4ff0ed0`, D9 | `evidencia/FND-005/2026-12-01-implementador.md` (adendas 1–4), `2026-12-01-validador.md`, `2026-12-01-contendiente.md` (veredicto final; ciclos en `historico/`), `2026-12-01-calidad-seguridad.md`; CI PR #101 verde |
| CA-5 | `tests/integration/master-domains-svc/master_domains.contract.spec.js`, `tests/unit/sistema-ui/rw_components.spec.js` | `e72f50a7`, `c59067cc`, `a4ff0ed0` | `evidencia/FND-005/2026-12-01-implementador.md` (adendas 1–4), `2026-12-01-validador.md`, `2026-12-01-contendiente.md` (veredicto final; ciclos en `historico/`), `2026-12-01-calidad-seguridad.md`; CI PR #101 verde |
| CA-6 | `tests/e2e/sistema-ui.e2e.mjs` | `e72f50a7` | `evidencia/FND-005/2026-12-01-implementador.md` (adendas 1–4), `2026-12-01-validador.md`, `2026-12-01-contendiente.md` (veredicto final; ciclos en `historico/`), `2026-12-01-calidad-seguridad.md`; CI PR #101 verde |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-20 | Spec nueva: sistema UI y maquetas (pedido de Harold) | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-20 | **[D1]** Implementación propuesta de F0 a petición del usuario (alcance «Arnés + F0 implementado»), antes de la aprobación formal de la spec: los gates G0 (Lista) y G5 (merge) siguen pendientes de una persona. | Pedido explícito del usuario 2026-11-20 | Harold Avenia (2026-12-01) |
| 2026-11-20 | **[D2]** Directivas con plantilla en línea (no `rw-*.jade`) para probarlas en Karma sin `templateUrl`; estilos en `master/less/custom/ruteando-ui.less` importado desde `master/less/app.less`. | Probabilidad y convención del tema | Harold Avenia (2026-12-01) |
| 2026-11-20 | **[D3]** CA-6: la comparación maqueta↔pantalla de paquetes se traslada a PAQ-002 (la pantalla no existe en F0); aquí CA-6 verifica que cada pantalla de la maqueta abre por su ancla, documenta sus estados y el menú respeta el rol. | PAQ-002 aún no implementada | Harold Avenia (2026-12-01) |
| 2026-11-20 | **[D4]** Maquetas: 33 pantallas (todas las specs con interfaz salvo la app móvil del conductor). | Alcance | Harold Avenia (2026-12-01) |
| 2026-12-01 | **[D5]** Paleta del tema Angle actual, ajustable por tokens en `docs/ui/sistema-ui.md` y `ruteando-ui.less`; FND-005 pasa a depender de FND-003 (catálogos de estado). | Pregunta abierta de la §9 | Harold Avenia (2026-12-01) |
| 2026-12-01 | Regularización: §3, §5 (CA-6, según D3), §6, §9 y §10 alineadas con lo implementado; la historia pasa por las puertas G0–G7 sobre el código ya integrado (`e72f50a7`). | El código entró en la base sin PR | — |
| 2026-12-01 | Estado → Lista | — | Harold Avenia |
| 2026-12-01 | **[D6]** Correcciones del ciclo 1 de revisión (contendiente FAIL; validador y calidad-seguridad con observaciones): `rw-data-table` robusto (filas sin id/nulas, page/size/total normalizados, orden sin distinguir mayúsculas, cabecera desactivada sin filas); `rw-confirm` (un diálogo por botón, no ejecuta tras `$destroy`, `rw-dialog` + `rw-focus-trap` + foco devuelto); `rw-status-badge` (`hasOwnProperty`, respuesta vieja descartada, `$watchGroup`, sin clave → «Sin estado», etiquetas `ui.status.*`, iconos FA 4.3); `rwText` contra CSTI en todos los componentes; contraste ≥ 4,5:1 (LESS y maqueta); `rw-list-state` (error objeto → genérico, «Reintentar» una vez); `rw-form-actions` sin formulario → deshabilitado; prueba de contrato con `JourneyStatus` y sin estados inventados (`returned`, `planned` retirados de tonos y maquetas); §3 incluye `tests/tools/i18n.test.mjs`. Queda para cada pantalla de formulario el aviso al salir con cambios sin guardar (patrón obligatorio en `sistema-ui.md`, clave `ui.form.leave`). | Hallazgos de las revisiones del 2026-12-01 | Harold Avenia (2026-12-01) |
| 2026-12-01 | **[D7]** Idiomas de la plataforma: español (`es`), inglés (`en`) y portugués de Brasil (`pt_BR`). FND-005 crea `master/i18n/pt_BR.json` con `ui.*` y `errors.*`; `es_AR` se mantiene para las claves existentes. Retirar `es_AR`, traducir el resto del diccionario a `pt_BR`, añadirlo al selector de idioma y a `Units` (`pt-BR`) queda para una historia de idiomas aparte. | Indicación de Harold Avenia (2026-12-01) | Harold Avenia (2026-12-01) |
| 2026-12-01 | **[D8]** Correcciones del ciclo 2 (verificación focalizada del contendiente, RECHAZADO): `rw-confirm` con atributo `autofocus` en «Cancelar» (ui-bootstrap 0.12.1 enfocaba la ventana después) y `rw-focus-trap` escuchando en la ventana `.modal`; `RwConfirm.ask` devuelve el diálogo abierto en vez de apilar otro; `rw-data-table` compara ids como texto (`1` y `'1'`); `rw-status-badge` se actualiza con `$translateChangeSuccess`. Se mantiene fuera de alcance (D6): rol `driver` en la maqueta (app móvil excluida) y estados por pantalla en las maquetas. | Verificación focalizada del 2026-12-01 | Harold Avenia (2026-12-01) |
| 2026-12-01 | **[D9]** Observación Baja del contendiente (ciclo 3): una segunda llamada a `RwConfirm.ask()` con otro diálogo abierto heredaba su confirmación (D8 devolvía la misma promesa). Ahora se rechaza con `'busy'`: nunca ejecuta una acción no confirmada. Cambio que solo restringe; probado en Karma y con ui-bootstrap 0.12.1 real; sin nuevo ciclo de revisión (máximo de 3 alcanzado). | Observación del contendiente, ciclo 3 | Harold Avenia (2026-12-01) |
| 2026-12-02 | Estado → Hecha | — | true |
