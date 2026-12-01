# Sistema UI de ruteando-web

Referencia de diseño de la migración a `/api/v1` (FND-005, ADR-0006). Se apoya en el tema Angle/Bootstrap 3 que ya usa la app: no cambia el framework CSS, añade tokens, componentes `rw-*` y patrones de pantalla. Las maquetas navegables están en [`maquetas/index.html`](maquetas/index.html) (una sección por spec, ancla `#<id>`; selector de rol arriba a la derecha).

Fuentes: estilos en `master/less/custom/ruteando-ui.less`; directivas en `master/js/modules/directives/rw-*.js`; textos en `master/i18n/{es,en,pt_BR}.json` (`ui.*`, `errors.*`; `es_AR` se mantiene hasta que una historia de idiomas lo retire).

## 1. Tokens

| Token | Valor | Uso |
| --- | --- | --- |
| `@rw-primary` | `#5d9cec` | Acción principal, enlaces, selección, foco |
| `@rw-success` | `#27c24c` | Atendido, activo, coincidencia exacta |
| `@rw-info` | `#23b7e5` | Pendiente, planificando, aproximada |
| `@rw-warning` | `#ff902b` | No atendido, vencido, cambios sin guardar |
| `@rw-danger` | `#f05050` | Errores, acciones destructivas, sin resultado |
| `@rw-muted` | `#909fa7` | Inactivo, cancelado, bordes e iconos (no texto: 2,7:1) |
| `@rw-muted-text` | `darken(@rw-muted, 20%)` = `#5c6c75` | Textos secundarios (subtítulos, pie de tabla, estados): 5,4:1 sobre blanco |
| `@rw-text` / `@rw-canvas` / `@rw-surface` / `@rw-border` | `#3a3f51` / `#f5f7fa` / `#fff` / `#e4eaec` | Texto, fondo de página, tarjetas, bordes |
| Espaciado | 4 · 8 · 16 · 24 px (`@rw-space-1..4`) | Márgenes y rellenos; nada fuera de la escala |
| Radio | 4 px | Tarjetas, botones, campos; insignias 10 px |
| Tipografía | Source Sans Pro (Angle) 14 px; títulos de pantalla 20 px; etiquetas de campo 12 px | — |
| Foco | `0 0 0 3px` primario al 45 % | Todo control interactivo |

Tonos de insignia (`rw-badge-<tono>`): `success`, `info`, `warning`, `danger`, `primary`, `muted`. Texto oscurecido (18–25 % según el tono) sobre fondo al 15 %, con contraste ≥ 4,5:1 comprobado por `tests/tools/sistema-ui.test.mjs`. Si cambia un token, la prueba indica el tono que no llega.

## 2. Componentes

| Componente | Uso | API |
| --- | --- | --- |
| `<rw-page-head>` | Cabecera de toda pantalla | `title`, `subtitle` (clave i18n o texto); acciones por transclusión (máx. 1 primaria) |
| `<rw-list-state>` | Cargando / vacío / error con «Reintentar» | `state` (`loading`\|`empty`\|`error`\|`ready`), `retry()`, `create()`, `empty-text`, `create-text`, `error-text` (texto ya resuelto con `ErrorMessages.for`; un objeto no se pinta). «Reintentar» se desactiva tras pulsarlo hasta que cambia `state` |
| `<rw-data-table>` | Listados con página de servidor | `items`, `total`, `page` (base 0), `size`, `columns[{key,label,sortable,format}]`, `actions[{label,icon,danger,visible,onClick}]`, `selection` (ids, persiste entre páginas), `id-field` (por defecto `id`; filas sin id no son seleccionables), `sort` (`campo,asc\|desc`, sin distinguir mayúsculas), `caption` (lectores de pantalla), `on-page(page)`, `on-sort(sort)`. `page`/`size`/`total` pueden llegar como texto (URL): se normalizan y nunca se emite una página inválida |
| `<rw-status-badge>` | Estado con color + icono + texto | `domain` (`PackageStatus`, `JourneyStatus`, `GeocodingStatus`, `Active`, `InvitationStatus`), `key`, `label` opcional. Texto: `label` → `ui.status.<Dominio>.<clave>` en el idioma activo → etiqueta del catálogo (`MasterDomains`) → la clave; sin clave, «Sin estado» |
| `RwConfirm.ask()` / `rw-confirm` | Confirmar acciones destructivas o irreversibles | `{title, message, params, confirmText, danger}` → promesa; usa `$modal` de ui-bootstrap. Un diálogo a la vez por botón; no ejecuta si la pantalla se cerró |
| `<rw-form-actions>` | Barra fija de Guardar/Cancelar | `form`, `saving`, `on-cancel()`, `submit-text`; deshabilita Guardar si el formulario es inválido, está guardando o no está enlazado; muestra «Cambios sin guardar» |
| `rwText` (filtro y servicio) | Texto de los componentes | Traduce solo claves i18n (`places.title`); cualquier otro texto se muestra tal cual y nunca se evalúa (ver §5) |
| `ErrorMessages.for(error, overrides)` | Texto de un `ApiError` | Override de pantalla → código del backend → estado HTTP |
| `domainLabel` (filtro) | Etiqueta de una clave de catálogo | `{{ p.type \| domainLabel:'PlaceType' }}` |
| `Units.display/toApi` | Mostrar y capturar magnitudes | g↔kg, cm³↔m³, cm↔m, m→km, s→h:mm |

Iconos: Font Awesome **4.3** del tema (`fa-*`; no usar iconos añadidos en 4.4+, como `fa-hourglass-o` o `fa-hand-pointer-o`), siempre con `aria-hidden="true"` y texto o `aria-label` al lado.

## 3. Patrones de pantalla

**Listado** (`MAE-*`, `PAQ-002`, `JOR-002`, `EMP-001`…): `rw-page-head` con acción primaria «+ Nuevo» → filtros de servidor en una fila (búsqueda, selects de catálogo, «solo activos») → `rw-data-table` con orden por las columnas de la lista blanca (`apiConfig.sortable`) → barra de lote cuando hay selección (eliminar, cambiar estado) → pie con rango «21–40 de 45» y paginación. Estados con `rw-list-state`. Borrado por lote con `ApiClient.runBulk` y **informe**: «3 eliminados, 1 no se pudo: lo usan 2 configuraciones» (409 `details.referencedBy`).

**Formulario** (alta/edición): secciones con `<fieldset>` y leyenda; campos obligatorios con `*`; ayuda bajo el campo (formato, unidad de captura); errores de `VALIDATION_ERROR` (`details`) junto a su campo y resumen arriba; `rw-form-actions` fija abajo. **Obligatorio en cada formulario:** si `form.$dirty` y no se ha guardado, al cambiar de estado (`$stateChangeStart`) o cerrar la pestaña (`beforeunload`) se pide confirmación con `RwConfirm.ask({ message: 'ui.form.leave' })`; lo implementa la historia de cada pantalla. Unidades: se captura en kg/m³/m/min y se envía en g/cm³/cm/s (`Units.toApi`). `PUT` sustituye el registro: el servicio reenvía el registro completo sin campos de solo lectura. Volver con `returnTo` cuando se llegó desde otro flujo.

**Detalle**: cabecera con KPI (`.kpis`) → pestañas o paneles (rutas, paradas, línea de tiempo) → mapa a la derecha en pantallas ≥ 1100 px.

**Asistente** (`JOR-001`, `PAQ-003`): pasos numerados; el botón final se deshabilita durante el envío; espera larga no bloqueante con mensaje («hasta 3 min»); la selección se conserva si falla.

**Mapa** (`MAE-005/006`, `JOR-003/007`, `SEG-001`): OpenLayers 3 con `GeoUtils.toWebMercator`; panel lateral con la lista equivalente (alternativa accesible); colores por ruta en orden primario, success, warning, `#7266ba`; marcador gris para posiciones de más de 15 min.

**Acceso** (`ACC-*`, aceptar invitación): tarjeta centrada sobre fondo primario; mensajes por código (sin revelar si un correo existe en recuperación).

Mapa de pantallas → specs: índice de [`maquetas/index.html`](maquetas/index.html). La app móvil del conductor queda fuera; la gestión web de conductores (MAE-003) y su asignación a vehículos (MAE-002) están dentro.

## 4. Accesibilidad

- Estados con texto e icono, nunca solo color (insignias, posiciones antiguas, cambios sin guardar).
- Foco visible en todo control; orden de tabulación natural; atajos no obligatorios.
- Todo campo con `<label>`; errores asociados al campo (`aria-describedby`) y anunciados (`role="alert"`).
- `rw-list-state` usa `role="status"` y `aria-live="polite"`; las columnas ordenables exponen `aria-sort`.
- Botones solo con icono llevan `aria-label` y `title` traducidos.
- Diálogos (`RwConfirm`): `role="dialog"`, `aria-modal`, `aria-labelledby` (título) y `aria-describedby` (mensaje) puestos por `rw-dialog` (ui-bootstrap 0.12.1 no lo hace); foco inicial en «Cancelar», Tab atrapado (`rw-focus-trap`) y foco devuelto al botón que lo abrió.
- Mapas con alternativa en tabla (vértices de zona, paradas, conductores).
- Contraste ≥ 4,5:1 para todo texto: insignias (tonos oscurecidos), `@rw-muted-text` para secundarios y «Cambios sin guardar» en `darken(@rw-warning, 25%)`. Prueba: `tests/tools/sistema-ui.test.mjs` (LESS y maqueta).

## 5. Textos e i18n

- Idiomas: **español (`es`), inglés (`en`) y portugués de Brasil (`pt_BR`)**. Todo texto nuevo pasa por `angular-translate` con clave en todos ellos (`master/i18n/*.json`; Gulp los copia a `app/i18n`). `es_AR` sigue existiendo para las claves anteriores hasta que una historia de idiomas lo retire. Prueba: `tests/tools/i18n.test.mjs`.
- Espacios de nombres: `ui.*` (componentes), `errors.code.*` y `errors.status.*` (`ErrorMessages`), `<modulo>.*` por pantalla (`places.title`, `places.errors.duplicate`).
- Tono: tú en `es`, você en `pt_BR`, vos en `es_AR`; frases cortas en imperativo para acciones («Guardar», «Reintentar»); mensajes de error que dicen qué pasó y qué hacer.
- Datos del backend siempre como texto (`ng-bind` / `{{ }}`); nunca `ng-bind-html` con datos del servidor.
- **Nunca pasar un dato del servidor por `| translate` ni como clave** (CSTI): angular-translate interpola con `$interpolate` el identificador que no encuentra, así que un nombre con `{{…}}` se ejecutaría. Los componentes usan `rwText`, que solo traduce claves; los datos van como parámetros (`'places.deleted' | translate:{ name: p.name }`) o sin traducir.
- Etiquetas de estado en `ui.status.<Dominio>.<clave>` para todos los dominios de `rw-status-badge` (el catálogo del backend devuelve etiquetas en inglés).
- Números con separadores del idioma (`Units.formatNumber`); fechas en la zona horaria de la empresa (`tenants/me.timezone`).
