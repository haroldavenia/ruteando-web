# Informe implementador (ciclo 2) — FND-003 — 2026-11-30

- Agente / modelo efectivo: `implementador` (subagente del orquestador) / modelo de la sesión (`inherit`); la etiqueta exacta del panel no es visible desde el subagente
- Commit evaluado: `cc9163e3` (HEAD de la rama) + cambios del ciclo 2 sin confirmar en el árbol de trabajo, incluido el ajuste de la decisión **D7** (2026-11-30, reintento del filtro con espera de 30 s)
- Rama / worktree: `feat/85-master-domains-units` (base `angularjs-main`), workspace principal

## Veredicto
PASS WITH GAPS — los 18 casos nuevos de las correcciones pasan de rojo a verde en el arnés Node (`vm`); el ajuste D7 añade/ajusta 9 casos (rojo 46 pass, 9 fail → verde 55 pass, 0 fail) y las pruebas existentes de FND-003 y `[FND-004 CA-4]` siguen en verde. Karma, cobertura y diff-coverage no se pudieron ejecutar en el sandbox (ver «Limitaciones»).

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple (arnés) | `master_domains.spec.js:420` verde; casos previos `:19`, `:29` verdes. Arnés: «55 pass, 0 fail». |
| CA-2 | Cumple (arnés) | Sin cambios de comportamiento; `master_domains.spec.js:41,55,69` y contrato `master_domains.contract.spec.js` verdes. |
| CA-3 | Cumple (arnés) | `master_domains.spec.js:441`, `:461` verdes (rojo en HEAD); `:84`, `:99`, `:262` siguen verdes. |
| CA-4 | Cumple (arnés) | D7: `master_domains.spec.js:284` (constante), `:288` (digests, 29 999/30 000 ms) y `:319` (×4 estados) verdes (rojo sin D7); `:401` (×5 cuerpos) verde (rojo en HEAD); `:114`, `:130`, `:148`, `:160` siguen verdes. |
| CA-5 | Cumple (arnés) | D7: `master_domains.spec.js:351` (×2 eventos) y `:369` verdes (rojo sin D7); `:180`–`:236` siguen verdes. D5: nadie emite aún `session:ended`/`tenant:changed` (ACC-001). |
| CA-6 | Cumple (arnés) / sonda API No verificada | `units.spec.js:190`, `:220`, `:258` verdes (rojo en HEAD); `:16`–`:99`, `:162` siguen verdes. `npm run test:api` (T-8) no ejecutado: sin `.env` ni red. |
| CA-7 | Cumple (arnés) / sonda API No verificada | `master_domains.spec.js:250` y contrato verdes; T-10 no ejecutado (sin backend). |
| CA-8 | Cumple (arnés) | `units.spec.js:205`, `:280` verdes (rojo en HEAD); `:110`, `:120`, `:129` siguen verdes. |

«Cumple (arnés)» = verificado con las suites Karma reales ejecutadas en Node; **Karma: No verificado: ChromeHeadless no arranca en el sandbox**.

## Hallazgo → corrección → prueba
Rojo = suites del árbol de trabajo con los 3 archivos de producción cargados de `HEAD` (`HARNESS_REF=HEAD`); verde = árbol de trabajo. Salida literal resumida del arnés.

| Hallazgo | Corrección (archivo:línea) | Prueba `[FND-003 CA-n]` (archivo:línea) | Rojo antes | Verde después |
| --- | --- | --- | --- | --- |
| Cont H-1 (A) — `labelNow` fijado con el fallback tras 500/429/401/red; **D7**: sin `$$postDigest` y sin reintento en cada digest | `master_domains.js:26-27` (`App.constant('MASTER_DOMAINS_RETRY_MS', 30000)`), `:29-30` (inyección), `:100-117`: tras un fallo se guarda `failedAt[code] = Date.now()` (`:113`, solo si el mapa sigue siendo el de esta sesión); mientras `Date.now() - failedAt[code] < RETRY_MS` se sirve el mapa con el fallback o la clave sin pedir; pasada la espera se crea un mapa nuevo y se pide (`:104-110`). `load()` `:56-72` devuelve `{list, ok}`. `$$postDigest` eliminado | `master_domains.spec.js:284` CA-4 (constante = 30000); `:288` CA-4 (500, filtro en `$watch`: 3 digests y una llamada directa sin petición, 29 999 ms sin petición, 30 000 ms petición y `'Pendiente'`); `:319` CA-4 (500, 429, 401, 0: espera del filtro y `label` explícito que reintenta) | Rojo (código del ciclo 2 sin D7, `HARNESS_MD_FILE=master_domains.pre-d7.js`): `FAIL … MASTER_DOMAINS_RETRY_MS es 30000 …` — `Error: [$injector:unpr] Unknown provider: MASTER_DOMAINS_RETRY_MSProvider <- MASTER_DOMAINS_RETRY_MS`; `FAIL … tras un 500 los digests siguientes no piden …` y `FAIL … tras un fallo 500/429/401/0 domainLabel espera 30 s …` — `Error: Unexpected request: GET /api/v1/master-domains/PackageStatus/values` / `Error: [$rootScope:inprog] $digest already in progress` | `PASS` ×6 |
| Cont H-1 (B) — `session:ended` en `$apply` con el filtro montado y recarga 401; **D7**: sin bucle | Igual (`master_domains.js:100-117`); `invalidate()` `:119-123` limpia también `failedAt` | `master_domains.spec.js:369` CA-5 (recarga 401: ni el digest del fallo, ni 2 digests más, ni uno a los 29 999 ms piden; a los 30 000 ms pide y pinta `'Después'`); `:351` CA-5 (`session:ended` y `tenant:changed` limpian la marca: la siguiente consulta pide en el acto, sin avanzar el reloj) | `FAIL … session:ended en un $apply … no piden hasta 30 s después`, `FAIL … session:ended limpia la marca …`, `FAIL … tenant:changed limpia la marca …` — `Error: Unexpected request: GET /api/v1/master-domains/PackageStatus/values` / `Error: [$rootScope:inprog] $digest already in progress` | `PASS` ×3 |
| Cont H-2 — 200 con cuerpo `null`/`''`/no arreglo cachea un rechazo | `master_domains.js:65-69`: cuerpo que no es arreglo → `failure('respuesta no válida')` (fallback + `$log.warn`, sin caché) `:59-64`. 401/429 sin cambios | `master_domains.spec.js:401` CA-4 (`null`, `""`, `{}`, `{"values":[]}`, `"texto"`) | `TypeError: Cannot read properties of null (reading 'slice')` / `values.slice is not a function` / `values.slice(...).sort is not a function` | `PASS` ×5 |
| Cont H-4, Val H2, C-S H-3 — claves de `Object.prototype`; `|| key`; `$q` sin uso | `master_domains.js:29-30` (sin `$q`), `:32`, `:100-101`, `:110`, `:120-122` (`Object.create(null)`), `:34-36`, `:39` (`own(FALLBACK, code)`), `:116` (`own(labels, key)`, etiqueta `''` respetada) | `master_domains.spec.js:420` CA-1; `:441` CA-3 | `toString: Expected 'undefined' to be 'function'.` / `TypeError: promise.then is not a function`; `Expected Function to be 'toString'.` / `Expected null({  }) to be '__proto__'.` / `Expected 'k1' to be ''.` | `PASS` ×2 |
| Cont H-8 (domainLabel) — sin código pide `/master-domains/undefined/values` | `domain_label.js:12`: código no texto o vacío → devuelve la clave sin pedir | `master_domains.spec.js:461` CA-3 | `Error: Unexpected request: GET /api/v1/master-domains/undefined/values` | `PASS` |
| Cont H-3, C-S H-4.3 — carrera en `Units.load()` | `units.js:92-99`: el `.catch` solo limpia si `cache === request` | `units.spec.js:190` CA-6 | `Error: Unexpected request: GET /api/v1/units` | `PASS` |
| Cont H-5 — idioma durante la carga asíncrona | `units.js:111`: `$translate.proposedLanguage() || $translate.use()` | `units.spec.js:205` CA-8 | `Expected null to be 1500.` / `Expected '1200,5 kg' to be '1200.5 kg'.` | `PASS` |
| C-S H-2 — `$translate` obligatorio | `units.js:88` (inyecta `$injector`), `:108-112` (`$injector.has('$translate')`; sin él → `undefined` → es-CO) | `units.spec.js:280` CA-8 (describe sin `$translate`) | `Error: [$injector:unpr] Unknown provider: $translateProvider <- $translate <- Units` | `PASS` |
| Cont H-6 — deriva binaria, `-0`, `Infinity`, > `MAX_SAFE_INTEGER` | `units.js:40-52` (`canonicalText`), `:59-70` (`shiftDecimal` sobre el texto, redondeo de `Math.round`), `:133-145` (`toApi`: `null` si no finito o > `MAX_SAFE_INTEGER`, `-0` → `0`, negativos aceptados D6) | `units.spec.js:220` CA-6 | `Expected 100 to be 101.` / `Expected 14 to be 15.` / `-0: Expected false to be true.` / `Expected Infinity to be null.` / `Expected 9007199254740992000 to be null.` / `Expected 1e+24 to be null.` / `Expected 6000000000000000000 to be null.` | `PASS` |
| C-S H-4.1 y H-4.2 — `display` no finito y duración negativa | `units.js:120` (`!isFinite(value)` → `'—'`); `:81-86` (`duration` con signo delante y magnitud redondeada) | `units.spec.js:258` CA-6 | `Expected 'Infinity kg' to be '—'.` / `Expected 'Infinity:NaN' to be '—'.` / `Expected '-1:0-1' to be '-0:01'.` / `Expected '-7:0-30' to be '-6:30'.` | `PASS` |

Totales del arnés (filtro `\[FND-00[34] `, suites `master_domains.spec.js`, `units.spec.js`, `master_domains.contract.spec.js`): rojo `Resultado: 33 pass, 18 fail (estado global: failed)` → verde `Resultado: 51 pass, 0 fail (estado global: passed)` (antes de D7).

Ajuste D7 (mismas suites y filtro; rojo = árbol de trabajo con `master_domains.js` del ciclo 2 previo a D7, copiado a `%TEMP%\fnd003-harness\master_domains.pre-d7.js`): rojo `Resultado: 46 pass, 9 fail (estado global: failed)` → verde `Resultado: 55 pass, 0 fail (estado global: passed)`. Las pruebas H-1 (A) y (B) previas (`:274`, `:300` del ciclo 2) se sustituyeron por `:319` y `:369`, que exigen la espera; ninguna otra aserción cambió.

## Decisiones de diseño
- **Reintento de `labelNow` con espera (D7, Harold Avenia 2026-11-30).** Se retira `$rootScope.$$postDigest` (API interna). Tras un fallo de carga de un dominio, `labelNow` guarda `failedAt[code] = Date.now()` (mapa sin prototipo) y conserva el mapa con las etiquetas del fallback; mientras no pasen `MASTER_DOMAINS_RETRY_MS` (30 000 ms, `App.constant` junto a `MASTER_DOMAINS_FALLBACK`) el filtro devuelve esas etiquetas o la clave sin pedir, en cualquier número de digests. Pasada la espera, la siguiente consulta crea un mapa nuevo y pide una vez. La marca solo se guarda si el mapa sigue siendo el de la sesión actual (un fallo que llega tras invalidar no marca la sesión nueva). `session:ended` y `tenant:changed` (`invalidate()`) limpian `failedAt` junto con `cache` y `resolved`.
- **`values()`/`label()` no respetan la espera (decisión D7).** Siguen reintentando en la siguiente llamada explícita, como antes: son llamadas puntuales de controladores/formularios, no se repiten en cada digest y no pueden provocar el bucle que motivó D7; aplicarles la espera cambiaría CA-4 («el fallo no se cachea», `master_domains.spec.js:130`, `:401`) sin necesidad. Consecuencia aceptada: si durante la espera una llamada explícita a `values()` tiene éxito, el filtro sigue mostrando el fallback hasta cumplirse los 30 s (entonces la nueva consulta se sirve de la caché ya cargada, sin petición).
- **Reloj en las pruebas.** `Date.now()` en producción y `jasmine.clock().install()` + `mockDate(new Date(2026, 10, 30, 12, 0, 0))` + `tick(ms)` en las pruebas (`master_domains.spec.js:274-282`, `describe` anidado con `uninstall()` en `afterEach`). Jasmine de Karma: `jasmine-core` 4.6.1 (`node_modules/jasmine-core/package.json`; `karma-jasmine` ^5.1.0 en `package.json`), que soporta `mockDate`/`tick`. Se elige frente a un reloj inyectable por ser el patrón más simple (sin servicio ni constante adicional).
- **Cuerpo inválido.** Un 200 cuyo cuerpo no es arreglo sigue el mismo camino que un error HTTP: fallback, `$log.warn('[MasterDomains] <code>: usando fallback local (respuesta no válida)')` y no se cachea. No se valida cada elemento del arreglo (fuera de lo pedido). 401/429 sin cambios (fuera de alcance).
- **`display` con valores no finitos → `'—'`.** `''` → `''` (campo vacío, nada que marcar); `null`, `undefined`, `NaN`, `Infinity` y `-Infinity` → `'—'`, el marcador que ya se usaba para «sin valor» (`null`/`NaN`). Se elige `'—'` y no `''` para no cambiar la aserción existente `display('weight', NaN) → '—'` (`units.spec.js:44`) y para que un valor no representable se vea como ausente y no como vacío. Vale también para `duration`.
- **Duración negativa.** `duration(s)` redondea la magnitud a minutos (`Math.round(|s| / 60)`) y antepone `-`: `-60` → `'-0:01'`, `-3660` → `'-1:01'`, `-23400` → `'-6:30'`, `-90` → `'-0:02'` (simétrico con `90` → `'0:02'`). Lo que redondea a cero minutos se muestra `'0:00'`, nunca `'-0:00'`. Los positivos no cambian (`[FND-004 CA-4]` verde).
- **Captura sobre el texto.** `toApi` normaliza el texto con el decimal del idioma (D4) a `[+-]d+(.d+)?` y desplaza el punto `log10(factor)` posiciones (g 3, cm³ 6, cm 2, m 3). Redondeo idéntico a `Math.round` sobre el valor decimal exacto (la mitad exacta hacia +∞: `'-1,0005'` kg → -1000, `'-1,00051'` → -1001). Una entrada numérica se pasa por `String(n)`; si sale en notación exponencial (|x| ≥ 1e21 o < 1e-6) se calcula en coma flotante (resultado `null` o `0`). `duration` (factor 60) mantiene la multiplicación con los mismos límites (`null` si no finito o > `MAX_SAFE_INTEGER`, nunca `-0`). `parseNumber` conserva su firma y comportamiento.
- **Ajuste de prueba existente.** El doble de `$translate` de `units.spec.js:6-14` añade `proposedLanguage()` (devuelve `undefined` por defecto) porque `Units` lo llama ahora; ninguna aserción antigua se cambió.

### Decisiones humanas registradas por el orquestador (2026-11-30)
- **D7** (§11 de la spec): reintento del filtro `domainLabel`/`labelNow` con espera mínima de 30 s tras un fallo (`MASTER_DOMAINS_RETRY_MS = 30000`, marca por dominio, limpiada por `session:ended` y `tenant:changed`); sin `$rootScope.$$postDigest` ni reintento en cada digest. Aprobó: Harold Avenia (2026-11-30).
- `values()` y `label()` no respetan la espera y reintentan en la siguiente llamada explícita. Aprobó: Harold Avenia (2026-11-30).
- Durante la espera el filtro sigue mostrando el fallback (o la clave) hasta cumplir los 30 s, aunque una llamada explícita a `values()` haya tenido éxito. Aprobó: Harold Avenia (2026-11-30).
- Reloj: `Date.now()` en producción; `jasmine.clock()` (`install`/`mockDate`/`tick`/`uninstall`) en las pruebas, sin reloj inyectable. Aprobó: Harold Avenia (2026-11-30).
- Sin temporizador: la espera se comprueba al consultar el filtro. Aprobó: Harold Avenia (2026-11-30).
- `display` con valores no finitos → `'—'` y formato de duraciones negativas (`-60` → `'-0:01'`, nunca `'-0:00'`). Aprobó: Harold Avenia (2026-11-30).

## Archivos modificados
- `master/js/modules/services/master_domains.js` — H-1 con D7 (`MASTER_DOMAINS_RETRY_MS`, marca `failedAt`, sin `$$postDigest`), H-2, H-4 (mapas sin prototipo, `load()` con `{list, ok}`, cuerpo inválido, `$q` retirado).
- `master/js/modules/filters/domain_label.js` — H-8 (sin código no hay petición).
- `master/js/modules/services/units.js` — H-3, H-5, C-S H-2, H-6, C-S H-4.
- `tests/unit/master-domains-svc/master_domains.spec.js` — 5 bloques nuevos; con D7 los bloques H-1 (A) y (B) se sustituyen por el `describe('reintento del filtro tras un fallo (D7)')` (`:274-398`, 9 casos con los parametrizados, reloj de Jasmine). Finales de línea CRLF conservados, UTF-8 sin BOM.
- `tests/unit/master-domains-svc/units.spec.js` — doble de `$translate` con `proposedLanguage`, 4 casos nuevos y un `describe` sin `$translate`; finales LF conservados.
- Este informe.

## Comandos ejecutados (literal)
```
# Ajuste D7 (run2.cjs = run.cjs + HARNESS_MD_FILE para cargar master_domains.js desde un archivo; fuera del repo)
node %TEMP%\fnd003-harness\run2.cjs . "\[FND-00[34] " <3 suites FND-003> con HARNESS_MD_FILE=%TEMP%\fnd003-harness\master_domains.pre-d7.js -> exit 1 (Resultado: 46 pass, 9 fail (estado global: failed))
node %TEMP%\fnd003-harness\run2.cjs . "\[FND-00[34] " <3 suites FND-003> -> exit 0 (Resultado: 55 pass, 0 fail (estado global: passed))
node %TEMP%\fnd003-harness\run2.cjs . "." tests/helpers/bootstrap.spec.js <todas las tests/unit> -> exit 1 (Resultado: 98 pass, 10 fail: solo los 10 FND-005 rw-* de siempre)
node %TEMP%\fnd003-harness\run2.cjs . "." <todas las tests/integration> -> exit 0 (Resultado: 17 pass, 0 fail)
Select-String master/js/modules/services/master_domains.js -Pattern postDigest -> 0 coincidencias
node --check master/js/modules/services/master_domains.js | domain_label.js | master_domains.spec.js -> exit 0 (los tres)
node tools/specs.mjs lint FND-003 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 (Total 0; bloqueantes 0)
node "%LOCALAPPDATA%\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" --version -> v10.15.0
node "…\eslint.js" -f json -o "%TEMP%\fnd003-harness\eslint-d7.json" <3 archivos de producción + 2 suites> -> exit 0
node tools/lint-diff.mjs --report "%TEMP%\fnd003-harness\eslint-d7.json" --base angularjs-main -> exit 0 (Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).)
# Ciclo 2 previo a D7
node %TEMP%\fnd003-harness\run.cjs . "\[FND-00[34] " <3 suites FND-003> con HARNESS_REF=HEAD -> exit 1 (Resultado: 33 pass, 18 fail)
node %TEMP%\fnd003-harness\run.cjs . "\[FND-00[34] " <3 suites FND-003> -> exit 0 (Resultado: 51 pass, 0 fail)
node %TEMP%\fnd003-harness\run.cjs . "." tests/helpers/bootstrap.spec.js <todas las tests/unit> -> exit 1 (94 pass, 10 fail: solo FND-005 rw-*, que necesitan $compile sobre un DOM real; con HARNESS_REF=HEAD fallan los mismos 10 + los 18 nuevos)
node %TEMP%\fnd003-harness\run.cjs . "." <todas las tests/integration> -> exit 0 (17 pass, 0 fail)
npm run test:unit -- --spec FND-003 -> exit 1 (ERROR [launcher]: Cannot start ChromeHeadless … failed 2 times (cannot start). Giving up.)
node --check master/js/modules/services/master_domains.js -> exit 0
node --check master/js/modules/services/units.js -> exit 0
node --check master/js/modules/filters/domain_label.js -> exit 0
node --check tests/unit/master-domains-svc/master_domains.spec.js -> exit 0
node --check tests/unit/master-domains-svc/units.spec.js -> exit 0
node "%LOCALAPPDATA%\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "%TEMP%\fnd003-harness\eslint.json" <3 archivos de producción + 2 suites>   (ESLint 10.15.0) -> exit 0
node tools/lint-diff.mjs --report "%TEMP%\fnd003-harness\eslint.json" --base angularjs-main -> exit 0 (Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).)
node tools/specs.mjs lint FND-003 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 (Total 0; bloqueantes 0)
```
El arnés (`%TEMP%\fnd003-harness\run.cjs`, fuera del repo) carga en `node:vm` Jasmine 4.6.1 (`node_modules/jasmine-core`), `angular` y `angular-mocks` 1.3.15 de `node_modules`, `tests/helpers/app-shim.js`, los archivos de `tests/helpers/sources.json` en el orden de `karma.conf.cjs`, un `fixtureBody` que lee `tests/fixtures/api-v1/` del disco y las suites reales, sobre un DOM mínimo simulado. Con `HARNESS_REF=<commit>` toma los 3 archivos de producción de FND-003 con `git show <commit>:<ruta>` (solo lectura).

## Limitaciones y no verificado
- **Karma: No verificado: ChromeHeadless no arranca en el sandbox.** Tampoco `npm run test:integration`, `npm run coverage:unit` ni `node tools/diff-coverage.mjs` (dependen de Karma); deben correr en CI tras confirmar.
- Las 10 pruebas FND-005 (`rw-*`) no se pueden ejecutar en el arnés (DOM simulado sin `$compile` real); fallan igual con el código de `HEAD`. `rw-status-badge` usa `MasterDomains.label`, cuyo resultado con listas válidas no cambia.
- `npm run test:api` (T-8, T-10) no ejecutado: sin `.env` ni red en el sandbox.
- Fuera de alcance de este ciclo y sin cambios: tratamiento de 401/429 (`Retry-After`) en `MasterDomains`; Cont H-7 (`get__units.json`); Cont H-8 puntos 2 y 3 (`formatNumber` sin `decimals`, `options.locale` BCP-47); `display('weight', '   ' | false)` → `'0 kg'` y `1e24` → `'1e+21 kg'`; `fromApi` sin validar magnitud.
- Con D7, con el filtro montado y el backend fallando, se pide como mucho una vez cada 30 s por dominio (la espera se comprueba al consultar el filtro, no hay temporizador). Durante la espera el filtro no se entera de un éxito de una llamada explícita a `values()` (ver «Decisiones»).
- La rama `resolved[code] !== target` de `master_domains.js:113` (fallo que llega tras invalidar) no tiene prueba propia con el filtro; la cobertura de líneas no se ve afectada (misma línea). Cobertura y diff-coverage: No verificado (Karma).
- Sin `git add`/`commit`; no se tocaron specs, `historico/` ni otros informes.
