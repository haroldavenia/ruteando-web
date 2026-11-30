# Informe implementador (verificación y completado) — FND-003 — 2026-11-30

- Agente / modelo efectivo: implementador (subagente 4928e7d4; segunda pasada H4/H5: subagente c6a72b29; tercera pasada D4/CA-8: subagente df0e112e) / inherit
- Commit evaluado: `cb3aeb5e` + cambios sin confirmar del working tree (los confirma el orquestador)
- Rama / worktree: `feat/85-master-domains-units` (workspace principal; sin commits ni escrituras en `.git` por este rol)

## Veredicto
PASS WITH GAPS — pruebas escritas/reforzadas para CA-1…CA-8; defectos H1–H3 corregidos en la primera pasada, H4–H5 en la segunda y la regla numérica D4 reescrita (captura y visualización según el idioma activo, CA-8) en la tercera (decisiones de Harold Avenia, 2026-11-30; D4 en la §11 de la spec). **Ninguna suite Karma se pudo ejecutar en el sandbox** (ChromeHeadless no arranca). Las pruebas quedan "No verificado" hasta que el orquestador las ejecute con Chrome disponible.

## Resultado por criterio
| CA | Pruebas `[FND-003 CA-n]` (archivo:línea) | Resultado |
| --- | --- | --- |
| CA-1 | `tests/unit/master-domains-svc/master_domains.spec.js:19` (dos llamadas → 1 GET), `:29` (llamada posterior servida de caché, `verifyNoOutstandingRequest`) | No verificado (Karma no arranca) |
| CA-2 | `master_domains.spec.js:41` (MeasurementUnit inactivo excluido, orden por sortOrder, null al final), `:55` (audit_actions inactivo excluido), `:69` (los catálogos de enum del fixture salen completos en `activeValues`); `tests/integration/master-domains-svc/master_domains.contract.spec.js:5` (forma de los valores), `:19` (enum siempre activos en el fixture) | No verificado (Karma no arranca) |
| CA-3 | `master_domains.spec.js:84`, `:99` (corregidas en a098a2c4, sin cambios), `:262` (filtro `domainLabel`) | No verificado en esta sesión (el orquestador las ejecutó en verde sobre a098a2c4; ver `2026-11-30-implementador.md`) |
| CA-4 | `master_domains.spec.js:114` (500 → fallback + 1 `$log.warn`), `:130` (aviso con dominio y `INTERNAL_ERROR`; el fallo no se cachea y la siguiente carga usa datos del backend), `:148` (estado 0 → fallback + aviso `NETWORK_ERROR`), `:160` (**nuevo, H4**: 500 en `IdentifierType` y `MeasurementUnit` → claves del fallback, `fallback:true` en cada valor, 2 avisos `$log.warn` con el dominio); `master_domains.contract.spec.js:42` (fallback = claves activas del fixture ordenadas por `sortOrder` en 13 dominios; **añadidos `IdentifierType` y `MeasurementUnit`**, y comprobación de que cada dominio existe en el fixture) | No verificado (Karma no arranca) |
| CA-5 | `master_domains.spec.js:180` (session:ended y tenant:changed → nueva petición), `:194` (tras session:ended se ve el dato nuevo), `:207` ×2 (session:ended / tenant:changed invalidan la caché síncrona del filtro), `:222` (respuesta del tenant anterior en vuelo no contamina ni lanza), `:236` (fallo del tenant anterior en vuelo no descarta la carga nueva) | No verificado (Karma no arranca) |
| CA-6 | `tests/unit/master-domains-svc/units.spec.js:16` (idioma es: 2 500 000 g → '2500 kg' según D4 —ver discrepancia de texto D-1—, 12 000 000 cm³ → '12 m³', '2,5' → 2500; '2.5', '1.200,5' y '1 000 000' → `null`), `:40` (0, undefined/NaN, redondeo, negativos, sin '-0'), `:55` (enteros hacia la API, coma decimal, vacío/null, negativos; '2 500' → `null`, ' 2500 ' → 2 500 000; ida y vuelta '2500' → '2500 kg' y '2,5' → '2,5 kg'), `:80` (H5: `toApi` con magnitud desconocida lanza el mismo error que `display`; ±Infinity → `null`; `display(magnitud, '')` → `''`), `:101` (D4 con idioma es: '2,5' → 2500 g, '1,200' → 1200 g, '1.200' → `null`; un tercer argumento no cambia la lectura), `:162` (GET /units una vez por sesión); sonda `tests/api/master-domains-svc.api.test.mjs:7` | No verificado (Karma no arranca; sonda sin acceso al backend) |
| CA-8 | `tests/unit/master-domains-svc/units.spec.js:110` (idioma es: '1,5' → 1500 g; '1.5', '1.200', '1.200,5' → `null`; '1200' → 1 200 000 g; display(1200500 g) → '1200,5 kg'), `:120` (idioma en: '1.5' → 1500 g; '1,5', '1,200.5' → `null`; '1200' → 1 200 000 g; display → '1200.5 kg'), `:129` (idioma es_AR: coma decimal, '1.5' y '1.200,5' → `null`, display '1200,5 kg'; idioma `undefined`/''/'fr' → es-CO; el cambio de idioma se aplica en la llamada siguiente; signo '-'/'+' opcional; '1,5kg' y ',5' → `null`) | No verificado (Karma no arranca) |
| CA-7 | `master_domains.contract.spec.js:28` (Role del fixture recapturado: minúsculas, `tenant_admin`, fallback = fixture, servido tal cual), `master_domains.spec.js:250` (Role del fixture vía servicio; etiqueta de `tenant_admin`); sonda `master-domains-svc.api.test.mjs:14` | No verificado (Karma no arranca; sonda sin acceso al backend) |

Comprobación auxiliar (NO es evidencia de CA): arneses Node fuera del repo que cargan los servicios con dobles mínimos.
- Primera pasada (`<appData>/brain/4928e7d4…/scratch/sanity.cjs`, H1–H3): antes `RESULT: 4 FAIL` (`-0 kg` ×2, contaminación entre tenants, 3ª petición tras fallo antiguo); después `RESULT: ALL OK`.
- Segunda pasada (`<appData>/brain/c6a72b29…/scratch/h45.cjs`, H4–H5/D4): antes de los cambios de producción `RESULT: 7 FAIL` (toApi magnitud desconocida → `NaN`; toApi Infinity/-Infinity/duration Infinity → `Infinity`/`-Infinity`; `display('weight','')` → `0 kg`; fallback `IdentifierType` y `MeasurementUnit` → `[]`); los 3 casos D4 ya pasaban (comportamiento existente). Después: `RESULT: ALL OK`.
- Tercera pasada (`<appData>/brain/df0e112e…/scratch/d4.cjs`, D4 reescrita/CA-8): ejecuta `units.spec.js` tal cual con dobles mínimos de `module`/`inject`/`expect` y de `$translate` (salta la prueba de `/units`, que necesita `$httpBackend`). Con las pruebas nuevas y el código anterior: `RESULT: 2 pass, 7 fail, 1 skip` (p. ej. `esperaba "2500 kg", obtuvo "2 500 kg"`; `esperaba null, obtuvo 1500` para '1.5' en es; `esperaba "1200.5 kg", obtuvo "1 200,5 kg"` en en; `esperaba "1234567,89", obtuvo "1.234.567,89"`). Tras el cambio de producción: `RESULT: 9 pass, 0 fail, 1 skip` (salidas en `scratch/d4-red.txt` y `scratch/d4-green.txt`).

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H1 | Media | RF-5 / CA-5 | `master/js/modules/services/master_domains.js` `labelNow` (antes: `resolved[code][v.key] = …` evaluado al resolver) | `labelNow` en vuelo → `tenant:changed` → llega la respuesta antigua. Sin nueva llamada: `TypeError` (resolved[code] indefinido). Con nueva llamada: etiquetas del tenant anterior en la caché del nuevo | **Corregido**: se rellena el mapa capturado al iniciar la carga (`var target = resolved[code] = {}`) |
| H2 | Baja | RF-1 / RF-5 | `master_domains.js` `values` (antes: `delete cache[code]` incondicional en el error) | carga A en vuelo → `tenant:changed` → carga B en vuelo → A falla → borra la promesa de B → una 3ª llamada hace otra petición | **Corregido**: solo se borra si `cache[code] === request` |
| H3 | Baja | RF-6 | `master/js/modules/services/units.js` `formatNumber` | `Units.display('weight', -1)` → `'-0 kg'` | **Corregido**: el signo solo se pinta si el valor redondeado no es cero |
| H4 | Baja | RF-4 / CA-4 | `master_domains.js` `MASTER_DOMAINS_FALLBACK` | El fixture trae 13 dominios de enum; el fallback no incluía `IdentifierType` ni `MeasurementUnit` (devolvían `[]` si fallaba la carga) | **Corregido** (decisión de Harold Avenia, 2026-11-30): añadidos `IdentifierType: ['citizen_id','itin','plate','code','license']` y `MeasurementUnit: ['g','cm3','cm','m','s']`, claves activas del fixture en orden de `sortOrder`. Pruebas: `master_domains.spec.js:160`, `master_domains.contract.spec.js:42` |
| H5 | Baja | RF-6 / CA-6 / D4 | `units.js` `display`/`toApi` | `toApi` con magnitud desconocida devolvía `NaN` (display lanzaba); `toApi('weight', Infinity)` devolvía `Infinity`; `display('weight', '')` → `'0 kg'`; `'1,200'` se lee como 1,2 también con locale `en` | **Corregido** (decisión de Harold Avenia, 2026-11-30): helper `assertKind` compartido → `toApi` lanza `Error('Magnitud desconocida: <kind>')`, el mismo que `display` (se usa `hasOwnProperty`, así `'toString'` tampoco cuenta como magnitud); ±Infinity → `null`, **siguiendo el patrón existente de `toApi` para entradas inválidas** (`isNaN` → `isFinite`); `display(kind, '')` → `''`. Lectura de `'1.200'`/`'1,200'` → 1,2 se mantuvo en la segunda pasada; **sustituida en la tercera por la D4 reescrita** (separador decimal del idioma activo: en es '1,200' → 1200 g y '1.200' → `null`). Pruebas: `units.spec.js:80`, `:101` |
| H6 | Informativo | Proceso | — | Durante la primera pasada, una reescritura con PowerShell 5 (`Get-Content -Raw` + `Set-Content -Encoding utf8`) corrompió temporalmente la codificación de los 3 specs; se revirtió el mojibake con Node | **Revisado por Harold Avenia (2026-11-30)**: los tres archivos de prueba están en UTF-8 válido. Recomprobado en la segunda pasada: sin BOM, sin mojibake, `utf8ok=true` en los 5 archivos tocados |

## Cambios de producción
- `master/js/modules/services/master_domains.js`: H1 y H2 (5 líneas netas); H4 (2 dominios en `MASTER_DOMAINS_FALLBACK`).
- `master/js/modules/services/units.js`: H3 (2 líneas); H5 (`assertKind`, `display('')` → `''`, `toApi` valida magnitud y rechaza ±Infinity). Tercera pasada (D4/CA-8): la factoría inyecta `$translate`; `display` y `toApi` leen el idioma con `$translate.use()` en cada llamada; `LANGUAGE_LOCALE` (`es`→`es-CO`, `es_AR`→`es-AR`, `en`→`en-US`; desconocido o vacío → `es-CO`); `decimalSeparator` toma el símbolo de `Intl.NumberFormat(locale).formatToParts(1.5)`; `formatNumber` sin separador de miles; `parseNumber(text, language)` acepta solo `^[+-]?\d+(<decimal>\d+)?$` tras `trim()` (cualquier otro separador, espacio interior o carácter → `NaN` → `toApi` devuelve `null`). Se elimina la tabla `SEPARATORS`.
- `master/js/modules/filters/domain_label.js`: sin cambios.

### Decisiones de la tercera pasada (D4)
- **Idioma desconocido o vacío → `es-CO`** (instrucción del orquestador): `$translate.use()` puede devolver `undefined` mientras carga el idioma; también se aplica a códigos no mapeados (p. ej. `fr`). Probado en `units.spec.js:129`.
- **Signo opcional = `-` o `+`** (la D4 dice «signo opcional» sin precisar; `+1,5` → 1500 g). Si se quiere solo `-`, es un cambio de una línea.
- **Espacios exteriores** se ignoran (`trim()`); un espacio interior ('2 500') es separador de miles → `null`.
- **`options.locale` de `display` se conserva** como anulación explícita del idioma (código de idioma, p. ej. `'en'`), porque la usan las pruebas existentes (`units.spec.js:16`, `:153`, FND-004 CA-4). Sin ella manda `$translate.use()`.
- **`$translate` en Karma**: el módulo `angle` de prueba no lo provee; se inyecta un doble con `$provide.value('$translate', …)` dentro de `units.spec.js` (`:5-8`). No se tocó `tests/helpers/sources.json` ni `app-shim.js`. `Units` no lo inyecta ninguna otra suite (búsqueda en `master/js` y `tests`). En la app real `$translate` lo aporta `pascalprecht.translate`.
- **Aserción de FND-004 ajustada** (`units.spec.js:159`): `formatNumber(1234567.891, 2, 'es_AR')` pasa de `'1.234.567,89'` a `'1234567,89'` (D4: sin separador de miles). El texto de FND-004 CA-4 ('48,2 km' y '6:30') no cambia y sigue cubierto en `:154-157`. Se mantiene la etiqueta `[FND-004 CA-4]`.

## Comandos ejecutados (literal)
Primera pasada (subagente 4928e7d4):
```
npm run test:unit -- --spec FND-003 -> exit 1 — ERROR [launcher]: Cannot start ChromeHeadless … ChromeHeadless failed 2 times (cannot start). Giving up.
npm run test:integration -- --spec FND-003 -> exit 1 — mismo error de ChromeHeadless
npm run test:unit -> exit 1 — mismo error de ChromeHeadless
npm run test:integration -> exit 1 — mismo error de ChromeHeadless
npm run coverage:unit -> exit 1 — mismo error de ChromeHeadless (coverage/unit/lcov.info existente es de 11:56, anterior a estos cambios: no se usa)
npm run test:api -> exit 1 — ℹ tests 6 · pass 0 · fail 6; FND-003 CA-6 y CA-7 ✖ con "Error: getaddrinfo ENOTFOUND <host de BACKEND_URL>" (sin red en el sandbox)
node tools/specs.mjs lint FND-003 -> exit 0 — == Resultado: PASS
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 — Total 0; bloqueantes 0
npx -y eslint@10.15.0 -f json <5 archivos> > .tmp/eslint.json -> exit 1 — npm error network request to https://registry.npmjs.org/eslint failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org
node tools/lint-diff.mjs --report .tmp/eslint.json --base angularjs-main -> exit 2 — lint-diff: reporte ilegible (Unexpected end of JSON input)
node --check <3 specs> -> exit 0
node <scratch>/sanity.cjs <repo> -> antes de los arreglos: RESULT: 4 FAIL; después: RESULT: ALL OK
```

Segunda pasada H4/H5 (subagente c6a72b29):
```
npm run test:unit -- --spec FND-003 -> exit 1 — 30 11 2026 14:11:30.397:ERROR [launcher]: ChromeHeadless failed 2 times (cannot start). Giving up.
npm run test:integration -- --spec FND-003 -> exit 1 — 30 11 2026 14:12:56.743:ERROR [launcher]: ChromeHeadless failed 2 times (cannot start). Giving up.
node <scratch>/h45.cjs <repo> (pruebas nuevas, antes del cambio de producción) -> exit 1 — RESULT: 7 FAIL
node <scratch>/h45.cjs <repo> (tras el cambio de producción) -> exit 0 — RESULT: ALL OK (12 comprobaciones)
node --check master/js/modules/services/units.js -> exit 0
node --check master/js/modules/services/master_domains.js -> exit 0
node --check tests/unit/master-domains-svc/units.spec.js -> exit 0
node --check tests/unit/master-domains-svc/master_domains.spec.js -> exit 0
node --check tests/integration/master-domains-svc/master_domains.contract.spec.js -> exit 0
node tools/specs.mjs lint FND-003 -> exit 0 — == Resultado: PASS
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 — Total 0; bloqueantes 0
node -e <comprobación de codificación> <5 archivos> -> BOM=false, mojibake=false, utf8ok=true en los 5; finales de línea sin mezclar (master_domains.spec.js CRLF, el resto LF)
```

Tercera pasada D4/CA-8 (subagente df0e112e):
```
node <scratch>/d4.cjs . (pruebas nuevas, antes del cambio de producción) -> exit 1 — RESULT: 2 pass, 7 fail, 1 skip
node <scratch>/d4.cjs . (tras el cambio de producción) -> exit 0 — RESULT: 9 pass, 0 fail, 1 skip
node --check master/js/modules/services/units.js -> exit 0
node --check tests/unit/master-domains-svc/units.spec.js -> exit 0
node tools/specs.mjs lint FND-003 -> exit 0 — [PASS] 8 criterios de aceptación … [PASS] CA-8 en formato Dado … Entonces · [PASS] CA-8 tiene caso de prueba en la sección 7 · == Resultado: PASS
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 — Total 0; bloqueantes 0
npm run test:unit -- --spec FND-003 -> exit 1 — 30 11 2026 14:27:04.769:ERROR [launcher]: ChromeHeadless failed 2 times (cannot start). Giving up.
node -e <comprobación de codificación> units.js units.spec.js -> crlf 0, bom false, utf8ok true, mojibake false (ambos LF, como estaban)
```

## Limitaciones y no verificado
- No verificado: todas las pruebas Karma (unit, integration, cobertura) — ChromeHeadless no arranca en el sandbox. Pendiente: el orquestador ejecuta `npm run test:unit -- --spec FND-003`, `npm run test:integration -- --spec FND-003`, `npm run test:unit`, `npm run test:integration`, `npm run coverage:unit` y `node tools/diff-coverage.mjs --lcov coverage/lcov.info --base angularjs-main` tras confirmar.
- No verificado: sondas `tests/api` (sin resolución DNS del backend en el sandbox).
- No verificado: ESLint de líneas cambiadas (sin acceso a registry.npmjs.org).
- No hay salida roja/verde de Karma por CA; la única evidencia roja→verde es el arnés auxiliar, que no sustituye a Karma.
- `.tmp/eslint.json` quedó vacío (ignorado por git, no se confirma).

## Pendientes para decisión
- **P1 — Resuelto por D4 (Harold Avenia, 2026-11-30, reescrita en la §11):** la captura usa solo el separador decimal del idioma activo y no admite separador de miles; cualquier otro separador → `null`. Aplicado en la tercera pasada: `'1.200,5'`, `'2 500'`, `'1 000 000'` y `'2.5'` (idioma es) → `null` (`units.spec.js:27-29`, `:66`); ida y vuelta con `'2500'` (`:75`). Pruebas CA-8 en `:110`, `:120`, `:129`.
- **D-1 — Discrepancia de texto en CA-6 (para que el orquestador la registre; la spec no se tocó):** CA-6 dice «Entonces '2 500 kg' y '12 m³'», pero D4 manda visualizar sin separador de miles, así que la prueba de CA-6 (`units.spec.js:18`, idioma es) espera `'2500 kg'`. «'2,5' kg → 2500 g» sigue cumpliéndose con idioma es (`:25`, `:102`). Propuesta: redactar CA-6 como «… Entonces '2500 kg' y '12 m³' (idioma es) …».

## Decisiones humanas registradas por el orquestador (2026-11-30)
- Signo `+` y `-` aceptados en la captura; espacios al inicio y al final ignorados; espacio en medio → `null`. Aprobó: Harold Avenia (2026-11-30).
- D-1 resuelto: CA-6 alineado con D4 en la §5 de la spec ('2500 kg' y '12 m³', idioma es) y registrado en la §11. Aprobó: Harold Avenia (2026-11-30).
- FND-004 hereda D4 (`formatNumber` sin separador de miles); anotado en la §9 de FND-003. Aprobó: Harold Avenia (2026-11-30).

