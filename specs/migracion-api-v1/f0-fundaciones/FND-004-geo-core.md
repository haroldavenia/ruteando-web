# FND-004: Utilidades geográficas, polilíneas y unidades

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f0-fundaciones` |
| Clave anterior | F0-04 · `GEO-CORE` |
| Depende de | FND-001, FND-003 |
| Issue | #97 |
| Rama | `feat/97-geo-core` |
| Pull Request | #98 |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | — |
| Maqueta | — |
| ADR relacionados | ADR-0002, ADR-0004 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Centralizar conversiones GeoJSON `[lon,lat]` ↔ `{lat,lng}` ↔ OpenLayers 3, decodificación de polilínea precisión 5/6 y formateo de metros/segundos.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | Decodificación de geometría de rutas OSRM | `modules/services/decoder_services.js` | Cambia: `PolylineCodec.decode(str, 5)` |
| L2 | Mapeo de puntos `{x: lon, y: lat}` y `latitude/longitude` sueltos | `mapping_services.js, map_gen_latlong_controller.js` | Cambia: `{lat,lng}` en dominio |
| L3 | Conversión minutos/kilómetros/m³ en PDF | `pdf_exporter.js:473-485` | Cambia: `Units` compartido |

### Contrato `/api/v1`

Sin endpoints propios (historia transversal).

## 2. Historia de usuario

Como desarrollador del frontend, quiero conversiones geográficas, de polilíneas y de unidades centralizadas, para que mapas, tablas y exportaciones muestren lo mismo.

## 3. Alcance

**Incluye**

- `GeoUtils`, `PolylineCodec` y los formatos de distancia y duración de `Units` (km, h:mm), compartido con FND-003.

**Excluye (no tocar)**

- Pantallas de mapa concretas (MAE-005, JOR-003, JOR-007, SEG-001) y la adaptación de `mapsServices.js`, `decoder_services.js` y `pdf_exporter.js` (D3).
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (lista inicial; el orquestador la confirma antes de `Lista` y registra cambios en la sección 11)

- `master/js/modules/services/geo_utils.js`
- `master/js/modules/services/polyline_codec.js`
- `master/js/modules/services/units.js` (formatos y regla de «sin dato», compartido con FND-003; D5)
- `tests/helpers/sources.json`
- `tests/unit/geo-core/**`
- `tests/unit/master-domains-svc/units.spec.js` (solo pruebas `[FND-004 CA-4]`; D4, D5)
- `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-004/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Convertir GeoJSON Point a `{lat,lng}` y viceversa validando rangos
- **RF-2** — Convertir `waypoints[].coordinates` `[lon,lat]` a `{lat,lng}`
- **RF-3** — Decodificar polilíneas de precisión 5 y 6 y GeoJSON LineString a `{lat,lng}[]`
- **RF-4** — Formatear metros como km con 1 decimal, segundos como `h:mm`, gramos como kg y cm³ como m³ (delegando en `Units` de FND-003)
- **RF-5** — Proyectar `{lat,lng}` a EPSG:3857 para OpenLayers 3

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `es_AR`.
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado `{type:'Point',coordinates:[-74.07728,4.60872]}`, Cuando `fromGeoJson`, Entonces `{lat:4.60872,lng:-74.07728}`; con lat 95 lanza error
- **CA-2** (RF-2) — Dado las coordenadas `[lon,lat]` de un fixture real (`get__places__id.json`; `get__journeys__id.json` aún no trae waypoints, D2), Cuando las convierto como waypoint, Entonces lat∈[-90,90] y lng∈[-180,180] y el orden lon/lat no se invierte
- **CA-3** (RF-3) — Dado la polilínea de ejemplo de Google `_p~iF~ps|U_ulLnnqC_mqNvxq`@`, Cuando decodifico con precisión 5, Entonces obtengo 3 puntos (38.5,-120.2)…
- **CA-4** (RF-4) — Dado 48200 m y 23400 s, Cuando formateo, Entonces '48,2 km' (es) y '6:30'
- **CA-5** (RF-5) — Dado `{lat:4.65,lng:-74.08}`, Cuando proyecto, Entonces coincide con `ol.proj.fromLonLat([-74.08,4.65])`

## 6. Diseño y restricciones técnicas

Implementado (ver §11):

- `master/js/modules/services/geo_utils.js`: servicio `GeoUtils` (`fromLonLat`, `toLonLat`, `fromGeoJson`, `toGeoJson`, `fromWaypoint`, `fromPosition`, `line`, `toWebMercator`) con validación de rangos.
- `master/js/modules/services/polyline_codec.js`: servicio `PolylineCodec` (`decode`/`encode` con precisión 5 y 6).
- `master/js/modules/services/units.js` (FND-003): `display('distance'|'duration')`, `duration`, `formatNumber` según D4 de FND-003 (decimal del idioma, sin separador de miles).
- `toWebMercator` reproduce la fórmula de `ol.proj.fromLonLat` sin cargar OpenLayers en Karma; la prueba de CA-5 usa los valores de referencia de `ol.proj.fromLonLat([-74.08, 4.65])`. La API existe en `externModules/openLayer3/ol.js`.
- Contrato de errores (D5): `TypeError` = forma incorrecta (entrada ausente, no arreglo, LineString sin coordenadas, polilínea que no es texto); `RangeError` = fuera de rango o precisión no soportada. Nunca un error crudo del motor.
- `PolylineCodec` falla pronto (D5): solo precisión 5 (por defecto) o 6; alfabeto ASCII 63..126; máximo 6 bloques de 5 bits por valor; `encode` rechaza puntos ausentes, no finitos o fuera de rango. `GeoUtils.line(string)` valida cada punto decodificado: una polyline6 leída con precisión 5 lanza `RangeError` en vez de dibujarse mal.
- Normalización (D6): ninguna salida de `GeoUtils` arrastra `-0`; solo `null`/`undefined` significan «sin geometría».
- `toWebMercator` recorta la latitud a ±85,0511287798° (límite de `ol.proj.EPSG3857.EXTENT`) para no producir ±Infinity; dentro de ese rango coincide con `ol.proj.fromLonLat` (D5).
- `Units` (D5): una sola regla de «sin dato» (`toNumberOrNull`) para `display`, `duration`, `formatNumber` y `fromApi`: `null`, `''`, espacios, booleanos, arreglos u objetos → '—' (o `null` en `fromApi`), nunca '0:00' ni '0'. `display(kind, '')` sigue devolviendo '' (campo vacío, FND-003). `fromApi` valida la magnitud como `display` y `toApi`.
- `mapsServices.js`, `decoder_services.js` y `pdf_exporter.js` no se tocan en esta historia (D3).
- Pruebas: `tests/unit/geo-core/geo_utils.spec.js` (CA-1, CA-2, CA-3, CA-5) y `tests/unit/master-domains-svc/units.spec.js` (CA-4).

**Pantallas y flujos.** No aplica. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[FND-004 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `tests/unit/geo-core/geo_utils.spec.js` |
| T-2 | CA-2 | unitaria | `tests/unit/geo-core/geo_utils.spec.js` |
| T-3 | CA-3 | unitaria | `tests/unit/geo-core/geo_utils.spec.js` |
| T-4 | CA-4 | unitaria | `tests/unit/master-domains-svc/units.spec.js` |
| T-5 | CA-5 | unitaria | `tests/unit/geo-core/geo_utils.spec.js` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: FND-001 (Hecha) y FND-003 (Hecha, `Units`).
- Regularización: el código se integró en `angularjs-main` antes de aprobar la spec (commit `e72f50a7`, sin PR). Falta la revisión independiente (validador, contendiente, calidad-seguridad) sobre todos los archivos de la §3.
- FND-004 hereda D4 de FND-003: `formatNumber` sin separador de miles y con el decimal del idioma (p. ej. '1234567,89' en es_AR); CA-4 ('48,2 km' en es) es coherente.
- Riesgo resuelto: `ol.proj.fromLonLat` existe en `externModules/openLayer3/ol.js` y `ol-debug.js` (verificado 2026-12-01).
- Preguntas abiertas: ninguna.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/geo-core/geo_utils.spec.js` | `e72f50a7`, `6436d3d8`, `9767797f` | `evidencia/FND-004/2026-12-01-implementador.md` (adendas 1, 2 y 3), `2026-12-01-validador.md`, `2026-12-01-contendiente.md`, `2026-12-01-calidad-seguridad.md` (con verificación focalizada `6436d3d8`); CI PR #98 verde en `84c89e5d` y `9767797f` |
| CA-2 | `tests/unit/geo-core/geo_utils.spec.js` | `e72f50a7` | `evidencia/FND-004/2026-12-01-implementador.md` (adendas 1, 2 y 3), `2026-12-01-validador.md`, `2026-12-01-contendiente.md`, `2026-12-01-calidad-seguridad.md` (con verificación focalizada `6436d3d8`); CI PR #98 verde en `84c89e5d` y `9767797f` |
| CA-3 | `tests/unit/geo-core/geo_utils.spec.js` | `e72f50a7`, `6436d3d8` | `evidencia/FND-004/2026-12-01-implementador.md` (adendas 1, 2 y 3), `2026-12-01-validador.md`, `2026-12-01-contendiente.md`, `2026-12-01-calidad-seguridad.md` (con verificación focalizada `6436d3d8`); CI PR #98 verde en `84c89e5d` y `9767797f` |
| CA-4 | `tests/unit/master-domains-svc/units.spec.js` | `e72f50a7`, `6436d3d8`, `9767797f` | `evidencia/FND-004/2026-12-01-implementador.md` (adendas 1, 2 y 3), `2026-12-01-validador.md`, `2026-12-01-contendiente.md`, `2026-12-01-calidad-seguridad.md` (con verificación focalizada `6436d3d8`); CI PR #98 verde en `84c89e5d` y `9767797f` |
| CA-5 | `tests/unit/geo-core/geo_utils.spec.js` | `e72f50a7`, `6436d3d8` | `evidencia/FND-004/2026-12-01-implementador.md` (adendas 1, 2 y 3), `2026-12-01-validador.md`, `2026-12-01-contendiente.md`, `2026-12-01-calidad-seguridad.md` (con verificación focalizada `6436d3d8`); CI PR #98 verde en `84c89e5d` y `9767797f` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-19 | v3: respuesta del backend 2026-11-19 (unidades fijas) | Documentación del backend | — |
| 2026-11-20 | v4: formato de la plantilla harness-engineering | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-20 | **[D1]** Implementación propuesta de F0 a petición del usuario (alcance «Arnés + F0 implementado»), antes de la aprobación formal de la spec: los gates G0 (Lista) y G5 (merge) siguen pendientes de una persona. | Pedido explícito del usuario 2026-11-20 | Harold Avenia (2026-12-01) |
| 2026-11-20 | **[D2]** CA-2 usa las coordenadas `[lon,lat]` del fixture de lugares: `get__journeys__id.json` no trae waypoints; recapturar una jornada planificada en JOR-003. | Fixture sin waypoints | Harold Avenia (2026-12-01) |
| 2026-11-20 | **[D3]** `mapsServices.js`, `decoder_services.js` y `pdf_exporter.js` se adaptan en las historias de mapa/exportación (MAE-005, JOR-003, JOR-005, JOR-007), no en F0. | Alcance mínimo de F0 | Harold Avenia (2026-12-01) |
| 2026-12-01 | **[D4]** Alcance: se autoriza `tests/unit/master-domains-svc/units.spec.js` solo para la prueba `[FND-004 CA-4]`, y FND-004 pasa a depender de FND-003 (`Units`). Hereda D4 de FND-003 (números según el idioma, sin separador de miles). | La prueba de CA-4 vive junto a las de `Units` | Harold Avenia (2026-12-01) |
| 2026-12-01 | Regularización: §3, §5 (CA-2), §6, §9 y §10 alineadas con lo implementado; la historia pasa por las puertas G0–G7 sobre el código ya integrado (`e72f50a7`). | El código entró en la base sin PR | — |
| 2026-12-01 | **[D5]** Correcciones de cierre de las revisiones (validador, contendiente, calidad-seguridad): A) `PolylineCodec`/`GeoUtils.line` rechazan polilíneas inválidas y validan el rango; B) contrato de errores `TypeError`/`RangeError` en `GeoUtils`; C) `encode` rechaza `NaN`/`Infinity`/fuera de rango y se documenta el recorte de `toWebMercator`; D) `Units`: regla única de «sin dato» ('—' en vez de '0:00'/'0') y `fromApi` con `assertKind`. Se amplía la §3 a `units.js` (código de FND-003) para corregir D en este PR (opción 2). | Hallazgos medios H-1/H-2 (contendiente, calidad-seguridad) y H-4 (contendiente); los fixtures reales traen duraciones `null` | Harold Avenia (2026-12-01) |
| 2026-12-01 | **[D6]** Se corrigen ahora (no queda deuda) los 4 residuales de severidad Baja de la verificación focalizada del contendiente: 1) toda salida de `GeoUtils` normaliza `-0` a `0`; 2) un arreglo donde se espera un punto `{lat,lng}` lanza `TypeError` (como en OpenLayers: coordenadas = arreglos, dominio = objetos); 3) `Units.display` valida la magnitud antes que el valor; 4) `GeoUtils.line`: solo `null`/`undefined` = sin geometría, `''` = polilínea sin puntos (como `ol.format.Polyline#readGeometry('')`), `false`/`0`/arreglos → `TypeError`. | Pedido de Harold Avenia: mejor práctica, sin deuda | Harold Avenia (2026-12-01) |
| 2026-12-01 | Estado → Hecha | — | true |
