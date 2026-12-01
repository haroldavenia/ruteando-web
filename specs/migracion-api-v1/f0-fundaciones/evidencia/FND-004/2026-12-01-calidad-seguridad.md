# Informe calidad-seguridad — FND-004 — 2026-12-01

- Agente / modelo efectivo: calidad-seguridad / configurado `pro` en `.agents/agents/calidad-seguridad.md` (subagente independiente, contexto limpio; modelo efectivo asignado por el host no expuesto en entorno)
- Commit evaluado: `6e96dd73f9c8a05e291b10655d9c8195b9e195e1` (regularización sobre código integrado en `e72f50a78ba4b942357a5635fc62525b071bb804`)
- Rama / worktree: `feat/97-geo-core` (base `angularjs-main`)

## Veredicto
PASS WITH GAPS — APROBADO CON OBSERVACIONES

## Resultado por criterio

| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/geo_utils.js:12-52`, `tests/unit/geo-core/geo_utils.spec.js:10-20` (`[FND-004 CA-1]`). `geo_utils.js` 26/26 líneas (100 %), 28/28 ramas (100 %) según `coverage/unit/coverage-summary.json` + verificación externa (`b1d1ffc5`). |
| CA-2 | Cumple | `master/js/modules/services/geo_utils.js:23-26,45-47`, `tests/unit/geo-core/geo_utils.spec.js:22-31` (`[FND-004 CA-2]`) usando fixture real `tests/fixtures/api-v1/get__places__id.json` (`[-74.07728, 4.60872]` → `{lat: 4.60872, lng: -74.07728}`, D2). |
| CA-3 | Cumple | `master/js/modules/services/polyline_codec.js:10-62`, `master/js/modules/services/geo_utils.js:55-60`, `tests/unit/geo-core/geo_utils.spec.js:33-45` (`[FND-004 CA-3]`). `polyline_codec.js` 37/37 líneas (100 %), 9/10 ramas (90 %). |
| CA-4 | Cumple | `master/js/modules/services/units.js:132-138,173-182` (compartido con FND-003, sin cambios desde `397eebe0`), `tests/unit/master-domains-svc/units.spec.js:158-165` (`[FND-004 CA-4]`). `units.js` 92/95 líneas (96,84 %). |
| CA-5 | Cumple | `master/js/modules/services/geo_utils.js:8,62-69`, `tests/unit/geo-core/geo_utils.spec.js:47-54` (`[FND-004 CA-5]`). Fórmulas y `EARTH_RADIUS = 6378137` coinciden con `externModules/openLayer3/ol-debug.js:57083,57147-57167` en todo el rango `|lat| <= 85.0511287798` (ver valoración explícita abajo). |

## Valoración explícita de controles y puntos solicitados

### 1. Valoración de `GeoUtils.toWebMercator` (`master/js/modules/services/geo_utils.js:66`) vs `ol.proj.fromLonLat`
- **Diagnóstico:** Es una **decisión válida de exactitud y seguridad numérica** (no es un defecto funcional), con un **matiz documental menor** (H-3).
- **Verificación matemática contra OL3 (`externModules/openLayer3/ol-debug.js:57083-57167`):**
  - `ol.proj.fromLonLat` llama a `ol.proj.EPSG3857.fromEPSG4326`, que calcula `x = 6378137 * Math.PI * lon / 180` y `y = 6378137 * Math.log(Math.tan(Math.PI * (lat + 90) / 360))` sin acotar `lat`. Para `lat = 89`, OL3 devuelve `y = 30240971.958386205`; para `lat = -90`, `Math.tan(0) = 0` hace que OL3 devuelva `-Infinity`; para `lat = 90`, la imprecisión de `Math.tan(Math.PI / 2)` devuelve `238107693.26496765`.
  - `GeoUtils.isValid` valida coordenadas WGS84 (`lat ∈ [-90, 90]`). Acotar `lat` a `±85.0511287798` (`geo_utils.js:66`) corresponde exactamente al cuadrado oficial `ol.proj.EPSG3857.EXTENT = [-20037508.342789244, +20037508.342789244]` (`ol-debug.js:57090-57100`), evita `-Infinity` en el polo sur y desbordes extremos en el polo norte, y está probado explícitamente en `geo_utils.spec.js:52`.
  - Dentro de `|lat| <= 85.0511287798` (toda la operación logística/terrestre y CA-5 en `lat = 4.65`), `GeoUtils.toWebMercator` es matemáticamente idéntico a `ol.proj.fromLonLat`. Solo conviene documentar en `geo_utils.js:62` que recorta a `±85.0511287798` para que nadie delegue ciegamente a `ol.proj.fromLonLat` sin preservar el límite si en el futuro cambia la implementación.

### 2. Cobertura (diff y global por separado)
- **Cobertura del diff (`angularjs-main...HEAD`):** N/A — la rama de regularización solo modifica la spec y archivos de evidencia; el código ya estaba en `e72f50a7`. Verificado con `node tools/diff-coverage.mjs --lcov coverage/unit/lcov.info --base angularjs-main` → `exit 0` (`N/A: el diff no contiene líneas ejecutables de código fuente`).
- **Cobertura por archivo de §3 (verificación externa sobre `b1d1ffc5`, código idéntico a `HEAD` `6e96dd73`, contrastada con `coverage/unit/coverage-summary.json` y `coverage/unit/lcov.info` en disco):**
  - `master/js/modules/services/geo_utils.js`: Lines `26/26` (**100 %**) · Statements `33/33` (100 %) · Functions `12/12` (100 %) · Branches `28/28` (100 %).
  - `master/js/modules/services/polyline_codec.js`: Lines `37/37` (**100 %**) · Statements `38/38` (100 %) · Functions `7/7` (100 %) · Branches `9/10` (90 %; rama no cubierta `BRDA:11,0,1,0` en `precision || 5` dentro de `decode`).
  - `master/js/modules/services/units.js`: Lines `92/95` (**96,84 %**) · Statements `113/117` (96,58 %) · Functions `19/20` (95 %) · Branches `117/121` (96,69 %). Las 3 líneas no cubiertas (`76–78`) pertenecen a `parseNumber` (FND-003; `git diff 397eebe0 HEAD -- master/js/modules/services/units.js` sin cambios).
- **Cobertura global de `coverage:unit` (todos los archivos instrumentados de `tests/helpers/sources.json`):** Statements `97,18 %` (`552/568`) · Branches `97,26 %` (`498/512`) · Functions `98,71 %` (`154/156`) · Lines `96,99 %` (`484/499`).
- **Cobertura de `tools/` (`npm run coverage:tools`):** `99,14 %` líneas (`42/42` pruebas pass, `exit 0`).
- **Cobertura de `server/` (`npm run coverage:server`):** No ejecutable completamente en el sandbox de Windows (`exit 1`, `16` pass, `15` fail con `connect EACCES 127.0.0.1:<puerto>`, `1` skipped por ausencia de `openssl`); `server/` no forma parte de FND-004 y el CI del PR #98 pasó en verde.

### 3. ESLint 10.15.0 y calidad de pruebas
- **ESLint `v10.15.0` (binario de caché local de npx con `eslint.config.mjs` del repo)** sobre los 5 archivos JS autorizados en §3 (`geo_utils.js`, `polyline_codec.js`, `units.js`, `geo_utils.spec.js`, `units.spec.js`): `exit 0`, **0 errores y 0 advertencias** (0 deuda nueva y 0 heredada). `tools/lint-diff.mjs --base angularjs-main` → `exit 0`.
- **Calidad de pruebas:** Etiquetas `[FND-004 CA-1]`..`[FND-004 CA-5]` presentes y verificadas (`tools/specs.mjs dod FND-004`). Aserciones reales (`toEqual`, `toThrowError`, `toBeCloseTo`, `toBe`, `toBeNull`, límites de rango) en todos los casos. Sin `fit`, `xit`, `fdescribe`, `xdescribe`, `.only`, `.skip`, `istanbul ignore` ni `coverage ignore`. `tests/helpers/sources.json` incluye `units.js`, `polyline_codec.js` y `geo_utils.js` (JSON válido).

### 4. Alcance §3 y mantenibilidad
- **Alcance:** Cumplido. Los cambios de la rama `feat/97-geo-core` (`angularjs-main...HEAD`) se limitan a `FND-004-geo-core.md` y `evidencia/FND-004/`. Los archivos excluidos por D3 (`mapsServices.js`, `decoder_services.js`, `pdf_exporter.js`) no fueron modificados (`git log` y búsqueda en `master/js` confirman 0 referencias nuevas a `GeoUtils`/`PolylineCodec`).
- **Complejidad y duplicación:** Funciones pequeñas, cohesivas, ES5 estricto, sin duplicación ni manejo silencioso de errores en las rutas principales (salvo los bordes de validación señalados en H-1 y H-2).

### 5. Dependencias, secretos y riesgos web / DoS
- **`npm audit --audit-level=high` (raíz y `master/`):** No ejecutado con éxito en el sandbox (sin red: `getaddrinfo ENOTFOUND registry.npmjs.org`, `exit 1`). No obstante, `package.json`, `package-lock.json`, `master/package.json` y `master/package-lock.json` no tienen modificaciones en la rama ni en FND-004, y `.github/workflows/security.yml` mantiene `npm-audit` informativo hasta PLT-002 (FND-003 D9).
- **Secretos:** `gitleaks` no está instalado localmente. Revisión manual del diff `angularjs-main...HEAD` y de los archivos de §3 + `get__places__id.json`: sin tokens, contraseñas, `X-Api-Key`, valores de `.env` ni PII.
- **Riesgos web:** Sin `ng-bind-html`/`$sce`/`trustAsHtml`, sin `innerHTML`/`eval`/`Function`, sin `localStorage`/`sessionStorage`, sin redirecciones externas, sin exportación CSV/XLSX y sin `console.log` en los archivos de FND-004.
- **Riesgos DoS / `Object.prototype` / entradas maliciosas:**
  - `PolylineCodec.decode`: complejidad lineal `O(N)` sin bucles infinitos ni regex; `100 000` caracteres decodificados en `4 ms` en Node; polilíneas truncadas lanzan `Error('Polilínea truncada')`. Para coordenadas WGS84 válidas (`[-180, 180]`, precisión 5 o 6), `encode` no desborda enteros con signo de 32 bits (`3.6e8 < 2^31 - 1`).
  - `Object.prototype`: `geo_utils.js` y `polyline_codec.js` no indexan diccionarios con claves dinámicas externas; `units.js` protege `LANGUAGE_LOCALE` (`localeOf`, línea 18) y `FACTORS` (`assertKind`, línea 124) con `Object.prototype.hasOwnProperty.call` en `display` y `toApi` (nota menor preexistente de FND-003: `fromApi` en `units.js:208-211` no invoca `assertKind`, devolviendo `NaN` para `'toString'`).
  - Ver **H-1** y **H-2** sobre validación de caracteres malformados, desplazamiento `>= 32` y entradas `null`/no-string.

## Hallazgos

| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Media | RF-1 / RF-3 (validación de entrada y rango en decodificación) | `master/js/modules/services/polyline_codec.js:10-36,48-60`; `master/js/modules/services/geo_utils.js:55-60` | En Node (`vm`): `PolylineCodec.decode(123)` → `[]`; `PolylineCodec.decode('!!')` (ASCII `< 63`) → `[{"lat":0.00001,"lng":0.00001}]`; `GeoUtils.line('~~~~~~@~~~~~~@')` (`shift >= 32` envuelve bits en JS) → `[{"lat":-10737.41824,"lng":-10737.41824}]`; `PolylineCodec.encode([{lat:NaN,lng:0}])` → `'??'`. | Inconsistencia entre `GeoUtils.line(LineString)` (que valida cada punto vía `fromLonLat` y lanza `RangeError`) y `GeoUtils.line(string)` / `PolylineCodec.decode` (que aceptan caracteres fuera de rango, `shift >= 32` o coordenadas inválidas sin lanzar). No bloquea FND-004 con respuestas válidas del backend, pero conviene endurecer antes de exponer entradas de usuario/archivos externos. |
| H-2 | Baja | Mantenibilidad / manejo de errores | `master/js/modules/services/geo_utils.js:28-31,45-52,58,63-69` | Invocar `GeoUtils.toLonLat(null)`, `GeoUtils.fromWaypoint(null)`, `GeoUtils.fromPosition(null)`, `GeoUtils.toWebMercator(null)` o `GeoUtils.line({type:'LineString'})` lanza `TypeError` genérico del runtime al leer `.lat`/`.coordinates`/`.latitude`/`.map`. | Mensajes de error menos claros al depurar que `fromLonLat` (`TypeError('Se esperaba [lon, lat]')`). |
| H-3 | Baja | CA-5 / mantenibilidad y cobertura de ramas | `master/js/modules/services/geo_utils.js:62`; `master/js/modules/services/polyline_codec.js:11`; `tests/unit/geo-core/geo_utils.spec.js:33-54` | Revisión de código + `coverage/unit/lcov.info` (`BRDA:11,0,1,0` en `polyline_codec.js`). | El JSDoc de `toWebMercator` indica «igual que `ol.proj.fromLonLat`» sin aclarar el recorte intencional en `|lat| > 85.0511287798`; además, `PolylineCodec.decode(str)` sin 2.º argumento no tiene prueba directa (9/10 ramas en `polyline_codec.js`). |

## Comandos ejecutados (literal)
```
node tools/validate-harness.mjs . -> exit 0
  ✔ Configuración de Antigravity válida
node tools/specs.mjs lint FND-004 -> exit 0
  == Resultado: PASS
node tools/specs.mjs dod FND-004 -> exit 1
  [PASS] CA-1..CA-5 tienen prueba etiquetada, sin pruebas enfocadas u omitidas, sección 10 completa, legacy-scan 0; [FAIL] únicamente por informes faltantes (validador, contendiente, calidad-seguridad)
node tools/specs.mjs trace -> exit 0
  Legacy: 112 elementos (0 cerrados). Endpoints: 129 en alcance (1 cerrados), 6 fuera de alcance, 8 retirados por el backend. Trazabilidad: OK
npx --offline eslint@10.15.0 -f json master/js/modules/services/geo_utils.js master/js/modules/services/polyline_codec.js master/js/modules/services/units.js tests/unit/geo-core/geo_utils.spec.js tests/unit/master-domains-svc/units.spec.js > $tmpEslint -> exit 1 (ENOTCACHED al invocar npx sin red; se usó el binario 10.15.0 ya presente en caché local)
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o $tmpEslint master/js/modules/services/geo_utils.js master/js/modules/services/polyline_codec.js master/js/modules/services/units.js tests/unit/geo-core/geo_utils.spec.js tests/unit/master-domains-svc/units.spec.js -> exit 0
  geo_utils.js: 0 errors, 0 warnings · polyline_codec.js: 0/0 · units.js: 0/0 · geo_utils.spec.js: 0/0 · units.spec.js: 0/0
node tools/lint-diff.mjs --report $tmpEslint --base angularjs-main -> exit 0
  Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).
node tools/diff-coverage.mjs --lcov coverage/unit/lcov.info --base angularjs-main -> exit 0
  N/A: el diff no contiene líneas ejecutables de código fuente.
npm run coverage:tools -> exit 0
  tests 42, pass 42, fail 0 · all files line % 99.14
npm run test:quiet -> exit 1
  5 fallos en pruebas HTTP locales de tests/tools por connect EACCES 127.0.0.1:<puerto> en sandbox Windows
npm run coverage:server -> exit 1
  tests 31, pass 16, fail 15 (connect EACCES 127.0.0.1:<puerto> en sandbox Windows), skipped 1 (openssl no disponible)
npm audit --audit-level=high --omit=dev -> exit 1 (getaddrinfo ENOTFOUND registry.npmjs.org)
npm audit --audit-level=high -> exit 1 (getaddrinfo ENOTFOUND registry.npmjs.org)
Push-Location master; npm audit --audit-level=high -> exit 1 (getaddrinfo ENOTFOUND registry.npmjs.org)
Get-Command gitleaks -> sin resultados (binario no instalado localmente)
git diff 397eebe0 HEAD -- master/js/modules/services/units.js -> exit 0 (sin diferencias)
node -e "JSON.parse(require('fs').readFileSync('tests/helpers/sources.json','utf8')); JSON.parse(require('fs').readFileSync('tests/fixtures/api-v1/get__places__id.json','utf8')); console.log('JSON OK')" -> exit 0
node $probe (sonda en proceso sobre GeoUtils y PolylineCodec en $env:TEMP, eliminada tras ejecutar) -> exit 0
```

## Limitaciones y no verificado
- **Karma / `npm run coverage:unit`:** No ejecutado en este subagente por indicación explícita (verificación previa del entorno: `npm run test:unit:quiet` PASS y `npm run coverage:unit` en `b1d1ffc5` + CI de PR #98 en verde; contrastado con `coverage/unit/coverage-summary.json` y `coverage/unit/lcov.info` en disco).
- **`npm run coverage:server` (local completo):** No ejecutado íntegramente en el sandbox porque las pruebas con sockets a `127.0.0.1` fallan con `EACCES` (`16` pruebas en proceso pasaron, `15` fallaron por `EACCES`, `1` omitida por `openssl`). No afecta a FND-004 (`server/` sin cambios) y cuenta con CI en verde en PR #98.
- **`npm audit --audit-level=high` (raíz y `master/`):** No ejecutado contra el registro npm por falta de acceso a red en el sandbox (`ENOTFOUND registry.npmjs.org`). Sin cambios de dependencias en FND-004 ni en el diff; en CI `security / npm-audit` es informativo hasta PLT-002 (FND-003 D9).
- **`gitleaks`:** No ejecutado localmente por no estar instalado el binario en el equipo; sustituido por revisión manual de secretos sobre el diff y los archivos de §3 (sin hallazgos) y cubierto por el job `security / gitleaks` en CI.
- **Archivos temporales:** Todos los temporales se crearon exclusivamente en `$env:TEMP` (`eslint-fnd004.json` y `probe-fnd004.cjs`) y quedaron eliminados (`Test-Path` = `False`); `git status --short` limpio.

## Verificación focalizada 6436d3d8

- Commit revisado: `6436d3d8` (código idéntico en `HEAD` `84c89e5d`; verificado con `git diff 6436d3d8 HEAD --stat`: solo cambia `evidencia/FND-004/2026-12-01-implementador.md`).
- Datos verificados externamente tomados como base: Karma `128/128` (`0` fallos), cobertura por archivo (`geo_utils.js` 35/35, `polyline_codec.js` 50/50, `units.js` 101/104), ESLint 10.15.0 (`0` errores, `0` avisos) y CI en verde en `84c89e5d`.

| Hallazgo | Estado | Prueba / evidencia |
| --- | --- | --- |
| H-1 | Cerrado | `master/js/modules/services/polyline_codec.js:12-28,34-64,77-91` (`factorOf` solo permite precisión 5/6, `decode` exige `string`, `MAX_SHIFT = 25` y ASCII 63..126, `encode` exige arreglo y valida cada punto con `assertPoint`); `master/js/modules/services/geo_utils.js:69-71` (`GeoUtils.line(string)` valida cada punto decodificado con `latLng`). Prueba `[FND-004 CA-3]` en `tests/unit/geo-core/geo_utils.spec.js:49-68`. |
| H-2 | Cerrado | `master/js/modules/services/geo_utils.js:23-38,47-61,72-76,84-91` (`requireObject`, `Array.isArray` en `fromLonLat` y `line` con `LineString`, lanzando `TypeError` explícito del dominio en lugar de errores de runtime). Prueba `[FND-004 CA-1]` en `tests/unit/geo-core/geo_utils.spec.js:70-79`. |
| H-3 | Cerrado | `master/js/modules/services/geo_utils.js:79-83` (JSDoc de `toWebMercator` documenta el recorte intencional a `±85,0511287798°` / `ol.proj.EPSG3857.EXTENT` y que `toLonLat(toWebMercator(p))` no recupera latitudes polares) y `master/js/modules/services/polyline_codec.js:16` (`precision === undefined ? 5 : precision`, cobertura 50/50 = 100 %). Pruebas `[FND-004 CA-3]` en `tests/unit/geo-core/geo_utils.spec.js:45-46` y `[FND-004 CA-5]` en `tests/unit/geo-core/geo_utils.spec.js:87-90`. |

### No regresión sobre `FND-003` en `master/js/modules/services/units.js`
- **Análisis de `units.js` (`33-40,59-76,147-154,189-199,225-230`):**
  - `toNumberOrNull` acepta números finitos y cadenas numéricas no vacías, y devuelve `null` para `null`, `undefined`, `''`, espacios, booleanos, arreglos, objetos o texto no numérico.
  - `display` (`units.js:190`) conserva `if (value === '') { return ''; }` antes de `toNumberOrNull`, manteniendo el comportamiento de campo vacío exigido en FND-003. Los valores numéricos finitos y los no representables (`NaN`, `±Infinity`, `|x| > Number.MAX_SAFE_INTEGER`) producen exactamente las mismas salidas en `display`, `duration` y `formatNumber`; `toApi`, `parseNumber` y `load` no fueron modificados.
  - `fromApi` (`units.js:226-229`) añade `if (kind !== 'duration') { assertKind(kind); }` (cerrando la nota previa de FND-003 sobre magnitudes desconocidas o propiedades de `Object.prototype` como `'toString'`) y aplica `toNumberOrNull` devolviendo `null` ante ausencia de dato, sin alterar conversiones válidas de `FND-003`.
- **Ejecución en proceso (AngularJS `1.3.15` + `angular-mocks` + `jasmine-core` en `$env:TEMP`, temporal eliminado al terminar):**
  - `tests/unit/master-domains-svc/units.spec.js` + `tests/unit/geo-core/geo_utils.spec.js`: `30/30` pruebas `PASSED`, `0` `FAILED`, `0` `SKIPPED`, incluyendo las `22` pruebas de `FND-003` (`[FND-003 CA-6]` y `[FND-003 CA-8]`, con y sin `$translate` y con dobles parciales), las `2` pruebas `[FND-004 CA-4]` de `units.spec.js:158-198` y las `6` pruebas de `geo_utils.spec.js:10-92`. Sin regresiones sobre `FND-003`.

Veredicto focalizado: APROBADO
