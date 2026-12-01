# Informe implementador — FND-004 — 2026-12-01

- Agente / modelo efectivo: implementador (subagente del orquestador) / `inherit` (modelo de la sesión)
- Commit evaluado: `fb4ff092` (rama `feat/97-geo-core`; el código llegó a la base en `e72f50a7`)
- Rama / worktree: `feat/97-geo-core` / workspace principal
- Tipo: **regularización**. Se verifica y completa; no se reescribe.
- El informe anterior `2026-11-20-implementador.md` **no se ha modificado**; debe moverse a `evidencia/FND-004/historico/` (movimiento que hace la persona con git; el implementador no ejecuta `git mv`).

## Veredicto
PASS WITH GAPS — los cinco CA tienen prueba `[FND-004 CA-n]` verde y cada una se pone roja con un mutante del comportamiento que verifica. Las brechas son de entorno: Karma (ChromeHeadless) no arranca en el sandbox, ni se llega a la red para `npx eslint`. Ver «Limitaciones».

## Resultado por criterio
Las pruebas se ejecutaron con un arnés Node temporal (AngularJS 1.3.15, angular-mocks 1.3.15 y jasmine-core 4.6.1 reales de `node_modules`, en `node:vm`). El arnés vive en `%TEMP%\fnd004-harness\run.cjs`, fuera del repo. Carga los mismos archivos que `karma.conf.cjs`, en el mismo orden: `app-shim.js`, `sources.json`, `fixtures.js`, `bootstrap.spec.js` y las suites.

| CA | Resultado | Prueba (archivo:línea) | Evidencia verde | Evidencia roja (mutante en memoria) |
| --- | --- | --- | --- | --- |
| CA-1 | Cumple | `tests/unit/geo-core/geo_utils.spec.js:10` | `PASS … [FND-004 CA-1] convierte GeoJSON Point ↔ {lat,lng} y valida rangos` | `latLng(coordinates[1], coordinates[0])`→`[0],[1]`: FAIL CA-1/CA-2/CA-3. Rango lat ±90→±100: FAIL CA-1 |
| CA-2 | Cumple | `tests/unit/geo-core/geo_utils.spec.js:22` | `PASS … [FND-004 CA-2] convierte waypoints [lon,lat] de una jornada a {lat,lng} en rango` (fixture real `get__places__id`) | lon/lat invertido: FAIL CA-2 |
| CA-3 | Cumple | `tests/unit/geo-core/geo_utils.spec.js:33` | `PASS … [FND-004 CA-3] decodifica la polilínea de ejemplo de Google con precisión 5 y 6` | `lat += next();`→`lat -= next();`: FAIL CA-3 |
| CA-4 | Cumple | `tests/unit/master-domains-svc/units.spec.js:158` | `PASS Units (FND-003, FND-004) [FND-004 CA-4] formatea 48200 m como 48,2 km y 23400 s como 6:30` | `distance: 'km'`→`'mi'`: FAIL CA-4. `hours + ':'`→`'.'`: FAIL CA-4 |
| CA-5 | Cumple | `tests/unit/geo-core/geo_utils.spec.js:47` | `PASS … [FND-004 CA-5] proyecta a EPSG:3857 igual que ol.proj.fromLonLat` | `EARTH_RADIUS = 6378137`→`6371008`: FAIL CA-5 |

Contraste de CA-5 con OpenLayers: `externModules/openLayer3/ol-debug.js:57147-57167` (`ol.proj.EPSG3857.fromEPSG4326`) con `RADIUS = 6378137` (`:57083`) da `-8246547.8780 518204.8120` para `[-74.08, 4.65]`. Coincide con los valores de referencia de la prueba (`geo_utils.spec.js:50-51`).

Nota: «Cumple» se basa en el arnés Node, no en Karma. La ejecución en Karma/ChromeHeadless queda **No verificada** en este entorno y debe confirmarla la CI.

## Archivos tocados
| Archivo | Motivo |
| --- | --- |
| `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-004/2026-12-01-implementador.md` | Este informe (nuevo) |

No se modificó código ni pruebas: los cinco CA ya estaban cubiertos y en verde. No hizo falta ningún ciclo TDD de corrección.

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja (informativo, no bloquea ningún CA) | RF-5 «igual que `ol.proj.fromLonLat`» | `master/js/modules/services/geo_utils.js:66`; prueba `tests/unit/geo-core/geo_utils.spec.js:52` | `toWebMercator` limita la latitud a ±85.0511287798. `ol.proj.EPSG3857.fromEPSG4326` (`ol-debug.js:57161-57164`) no la limita: con lat 89 OL devuelve y≈30 240 972 m y GeoUtils ≈20 037 508 m (`node -p` con la fórmula de `ol-debug.js:57163-57164`) | Solo diverge con \|lat\| > 85.05 (fuera de la zona operativa). Comportamiento deliberado y probado. Se deja para que lo valoren el contendiente y el validador |

## Comandos ejecutados (literal)
```
npm run test:unit:quiet -> exit 1
  ERROR [launcher]: Cannot start ChromeHeadless (x3) … ChromeHeadless failed 2 times (cannot start). Giving up.

npm run lint -> exit 1
  npm error Missing script: "lint"

npx -y eslint@10.15.0 -f json <5 archivos> > $env:TEMP\fnd004-eslint.json -> exit 1
  npm error network request to https://registry.npmjs.org/eslint failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org

node %LOCALAPPDATA%\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js -f json -o $env:TEMP\fnd004-eslint.json master/js/modules/services/geo_utils.js master/js/modules/services/polyline_codec.js master/js/modules/services/units.js tests/unit/geo-core/geo_utils.spec.js tests/unit/master-domains-svc/units.spec.js -> exit 0
  (ESLint 10.15.0 de la caché local de npx; config del repo eslint.config.mjs)
  geo_utils.js errors=0 warnings=0 · polyline_codec.js 0/0 · units.js 0/0 · geo_utils.spec.js 0/0 · units.spec.js 0/0
node tools/lint-diff.mjs --report $env:TEMP\fnd004-eslint.json --base angularjs-main -> exit 0
  Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).

npm run coverage:unit -> exit 1   (ChromeHeadless failed 2 times (cannot start). Giving up.)
npm run coverage:diff -> exit 2   (diff-coverage: Faltan --lcov y/o --base; el script no fija --base)
npm run coverage:diff -- --base angularjs-main -> exit 0
  N/A: el diff no contiene líneas ejecutables de código fuente.
  (la rama solo cambia la spec; coverage/lcov.info es del 2026-11-30 20:52 y no se pudo regenerar)

node %TEMP%\fnd004-harness\run.cjs <repo> --grep "[FND-004 " --specs tests/unit/geo-core/geo_utils.spec.js,tests/unit/master-domains-svc/units.spec.js --lcov %TEMP%\fnd004-harness\cov\lcov.info -> exit 0
  5 PASS ([FND-004 CA-1..CA-5]); Resumen: 5 superadas, 0 fallidas, 24 excluidas por filtro; estado global=passed
  Cobertura solo con las pruebas FND-004: geo_utils.js 26/26 líneas, polyline_codec.js 37/37, units.js 44/95 (el resto de units.js es FND-003)
node %TEMP%\fnd004-harness\run.cjs <repo> --specs <mismos 2 archivos> -> exit 0
  Resumen: 29 superadas, 0 fallidas, 0 excluidas por filtro; estado global=passed
node %TEMP%\fnd004-harness\run.cjs … --mutate <archivo::buscar::reemplazo> (6 mutantes, tabla de arriba) -> exit 1 en los 6

node tools/diff-coverage.mjs --lcov %TEMP%\fnd004-harness\cov\lcov.info --base "e72f50a7^" --threshold 90 --include "^master/js/modules/services/(geo_utils|polyline_codec)\.js$" -> exit 2
  sh.exe: *** fatal error - NtCreateDirectoryObject … 0xC0000022 / fatal: unable to read files to diff (sandbox)

node tools/specs.mjs legacy-scan --id FND-004 -> exit 0   Total 0; bloqueantes 0
node tools/specs.mjs lint FND-004 -> exit 0              == Resultado: PASS
Select-String fit|xit|fdescribe|xdescribe|.only(|.skip( en las 2 suites -> sin coincidencias
```

## Limitaciones y no verificado
- **No verificado: Karma** (`npm run test:unit:quiet`, `npm run coverage:unit`). ChromeHeadless no arranca en el sandbox. Los resultados por CA salen del arnés Node con AngularJS/angular-mocks reales. El arnés solo sustituye `$rootElement` de ngMock (sin DOM) y emula un DOM mínimo (`document`, `<a>` para `urlResolve` y `XMLHttpRequest` que sirve `/base/` desde el disco para `fixtures.js`). La CI debe confirmar el resultado en ChromeHeadless.
- **`npm run lint` no existe** en `package.json`. Se usó el comando verificado de AGENTS.md con el binario ESLint 10.15.0 de la caché local de npx, porque no hay red.
- **No verificado: diff de cobertura de la regularización** (`e72f50a7^…HEAD`), por un fallo de `sh.exe` (msys) del sandbox en `git diff`. Como sustituto se aporta la cobertura del archivo completo con solo las pruebas FND-004: geo_utils.js y polyline_codec.js al 100 % de líneas. `npm run coverage:diff -- --base angularjs-main` da N/A, porque la rama no cambia código. `coverage/lcov.info` no se regeneró (es del 2026-11-30).
- `npm run test:integration` y `npm run test:e2e` no aplican: la historia no tiene endpoints ni vistas. Además, la integración también requiere ChromeHeadless.
- Pendiente para la persona: mover `evidencia/FND-004/2026-11-20-implementador.md` a `evidencia/FND-004/historico/`.

## Adenda 2026-12-01 · verificación externa (Harold Avenia, Windows)

Ejecutado fuera del sandbox sobre `feat/97-geo-core` (commit `b1d1ffc5`):

| Comando | Resultado |
| --- | --- |
| `npm run test:unit:quiet` | PASS (todas las pruebas, Karma/ChromeHeadless) |
| `npm run coverage:unit` | Statements 97,18 % · Branches 97,26 % · Functions 98,71 % · Lines 96,99 % |
| Cobertura por archivo (`.tmp/cov-fnd004.mjs`) | `geo_utils.js` 26/26 (100 %) · `polyline_codec.js` 37/37 (100 %) · `units.js` 92/95 (96,8 %) |
| `coverage:diff --base angularjs-main` | N/A: la rama no cambia código (regularización); se usa la cobertura por archivo, todas ≥ 90 % |

Los puntos «No verificado» de este informe (Karma y coverage:unit) quedan verificados.

## Adenda 2 2026-12-01 · correcciones de cierre (D5)

Autor: Claude (Cowork), a petición de Harold Avenia (opción 2). Commit `6436d3d8`. TDD: las 4 pruebas nuevas se escribieron primero y fallaban con el código de `5ea7e231` (rojo); pasan tras el cambio (verde). Comparación antes/después de todas las pruebas de `Units` y `GeoUtils`: solo cambian esas 4.

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| A (contendiente H-1, calidad-seguridad H-1, validador H-2) | `PolylineCodec.decode`: solo texto, precisión 5/6, alfabeto ASCII 63..126, máximo 6 bloques por valor; `GeoUtils.line(string)` valida cada punto (polyline6 leída con precisión 5 → `RangeError`) | `[FND-004 CA-3] rechaza polilíneas inválidas…` |
| B (contendiente H-2/H-7, calidad-seguridad H-2) | `requireObject` y `Array.isArray`: `TypeError` del dominio en `toLonLat`, `toGeoJson`, `fromWaypoint`, `fromPosition`, `toWebMercator`, `fromLonLat`, `line` | `[FND-004 CA-1] entradas mal formadas…` |
| C (contendiente H-3/H-6, calidad-seguridad H-3, validador H-1) | `encode` rechaza puntos ausentes, `NaN`/`Infinity` o fuera de rango; JSDoc de `toWebMercator` documenta el recorte a ±85,0511287798°; prueba de `decode` sin precisión | `[FND-004 CA-3]` y `[FND-004 CA-5]` (polos) |
| D (contendiente H-4/H-5) | `Units.toNumberOrNull`: regla única de «sin dato» en `display`, `duration`, `formatNumber`, `fromApi` ('—' / `null`); `fromApi` con `assertKind` | `[FND-004 CA-4] sin dato…` (duración `null` real de `post__journeys__plan.json`) |

Verificación externa (Harold Avenia, Windows, sobre `6436d3d8`):

| Comando | Resultado |
| --- | --- |
| `npm run test:unit:quiet` / `coverage:unit` | 128 pruebas, 0 fallos, 0 errores (`reports/junit-unit.xml`) |
| Cobertura por archivo | `geo_utils.js` 35/35 (100 %) · `polyline_codec.js` 50/50 (100 %) · `units.js` 101/104 (97,1 %) |
| ESLint 10.15.0 (5 archivos JS) | 0 errores, 0 avisos |
| `specs.mjs lint FND-004` / `dod FND-004` | PASS / PASS |

Pendiente: verificación focalizada de los revisores sobre `6436d3d8`.

## Adenda 3 2026-12-01 · residuales de la verificación focalizada (D6)

Autor: Claude (Cowork), a petición de Harold Avenia («sin deuda, mejor práctica según OpenLayers»). Sobre `9d7174d0`. TDD: pruebas nuevas en rojo con el código anterior y en verde tras el cambio; las pruebas de FND-003 dan el mismo resultado antes y después.

| Residual (contendiente) | Corrección | Prueba |
| --- | --- | --- |
| `-0` en salidas de `GeoUtils` | `latLng` normaliza con `x + 0`; `toLonLat` y `toWebMercator` usan el punto normalizado | `[FND-004 CA-1] normaliza -0 a 0 en todas las salidas` |
| Arreglo en lugar de punto → `RangeError` | `requireObject` rechaza arreglos → `TypeError` (coordenadas = arreglos, dominio = objetos, como OpenLayers) | `[FND-004 CA-1] entradas mal formadas…` |
| `display(kind, null/'')` antes de `assertKind` | `display` valida la magnitud primero | `[FND-004 CA-4] sin dato…` |
| `line(false/0)` → `[]` | Solo `null`/`undefined` → `[]`; `''` → `[]` (como `ol.format.Polyline#readGeometry('')`); `false`/`0`/arreglos → `TypeError` | `[FND-004 CA-1] entradas mal formadas…` |

Verificación externa (Harold Avenia, Windows, 2026-12-01 19:06, mismo código que el commit de D6):

| Comando | Resultado |
| --- | --- |
| `npm run coverage:unit` | 129 pruebas, 0 fallos, 0 errores (`reports/junit-unit.xml`); global: líneas 97,16 %, ramas 97,67 % |
| Cobertura por archivo | `geo_utils.js` 34/34 (100 %) · `polyline_codec.js` 50/50 (100 %) · `units.js` 101/104 (97,1 %) |
| ESLint 10.15.0 | 0 errores, 0 avisos |
| `specs.mjs lint` / `dod FND-004` | PASS / PASS |
