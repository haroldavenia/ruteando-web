# Informe implementador — FND-002 — 2026-11-28 (ciclo 2 de correcciones)

- Agente / modelo efectivo: implementador (subagente de Antigravity) / No verificado (modelo `inherit`; Antigravity no lo expone al subagente)
- Commit evaluado: `5a3b2cbf` (HEAD de `feat/80-api-core`) + cambios **sin confirmar** en el árbol (los confirma el orquestador; ver «División en commits propuesta»)
- Rama / worktree: `feat/80-api-core` (base `angularjs-main`)

## Veredicto
PASS WITH GAPS

Están corregidos todos los hallazgos del bloque B (Con H-3 a H-11, C-S H-1 y H-3 a H-7, Val 3 a 6). Cada uno tiene una prueba `[FND-002 CA-n]` que vi fallar antes del cambio y pasar después, salvo los refuerzos de aserción cuyo comportamiento ya era correcto (lo indico en la tabla). El hueco es que ChromeHeadless, Playwright y los sockets locales siguen bloqueados en el sandbox. Por eso Karma y las pruebas de servidor se ejecutaron **en proceso** con dos utilidades temporales que están fuera del repositorio (ver «Limitaciones»). El E2E no se ejecutó, y Karma, `test:server` y el E2E reales quedan pendientes de verificar fuera del sandbox o en la CI.

## Archivos modificados (todos en la §3)
| Archivo | Cambio |
| --- | --- |
| `server/proxy.js` | Abortos del cliente, guardia de `sendError`, error tardío del upstream, `X-Forwarded-For`, validación de `BACKEND_URL`/PEM (503 + aviso en el log), timeouts positivos, `/journeys/plan/`, no reenviar `transfer-encoding`, 502 sin `err.message` |
| `server/app.js` | Redirecciones de correo: barra final y token repetido (primer token no vacío); `hasOwnProperty` en el mapa |
| `master/js/modules/services/api_client.js` | `url()` rechaza la promesa (no lanza), detecta `/api/v1` exacto y rutas no texto; `normalizePage` acepta arreglo plano; `sortParam` con `hasOwnProperty`; `listAll` `truncated` si descarta; `runBulk` corrige `concurrency`; `batchDelete` valida entradas, normaliza barras y conserva el progreso parcial |
| `master/js/modules/services/api_error.js` | Cuerpo con BOM o espacios, `error` vacío, `Retry-After` en fecha HTTP, un `Error` JS pasa a ser `UNEXPECTED_ERROR` (status `null`, `client:true`) |
| `master/js/modules/services/error_messages.js` | Claves de respaldo `errors.fallback.*` si falta el parámetro; `params` con `ids/field/value/readOnlyCodes`; `hasOwnProperty` en overrides; `fieldErrors` ignora arreglos |
| `master/i18n/{es,en,es_AR}.json` | Claves nuevas `errors.fallback.{RATE_LIMIT_EXCEEDED, ACCOUNT_LOCKED, INVALID_OTP}` |
| `tests/mock-api/server.mjs` | 401 con `Bearer undefined/null`/vacío; registra el `sha256` del cuerpo; `POST /packages/upload` multipart → 200 `{totalRows:0, successCount:0, errorCount:0, errors:[]}` (ver Adenda) |
| `tests/mock-api/store.mjs` | `page`/`size` límite (page<0 o NaN → 0; size<1 o NaN → 20; decimales truncados) |
| `tests/server/proxy.test.mjs` | Pruebas nuevas (suite «robustez del proxy (en proceso, sin sockets)», CA-14 token repetido, mock 401, store límite); CA-3 con SHA-256, sin aceptar 404 y también en streaming chunked; el doble `res` de la prueba de 240 000 ms pasa a ser un `EventEmitter` |
| `tests/unit/api-core/api_client.spec.js` | Pruebas nuevas CA-1/6/7/8/9/10/13/17; CA-2 comprueba de verdad `apiV1`; CA-12 incluye 201; CA-17 comprueba los ids y su orden |
| `tests/unit/api-core/error_messages.spec.js` | Pruebas nuevas CA-10/CA-11 |
| `tests/tools/i18n.test.mjs` | Prueba nueva CA-10 (claves de respaldo en los 3 idiomas, sin `{{}}`) |
| `tests/e2e/api-core.e2e.mjs` | CA-14 estricto: comprueba la cadena de redirección del navegador (302 con `location` exacto `/#/access/verify?token=abc`) |
| `specs/.../evidencia/FND-002/2026-11-28-implementador.md` | Este informe |

No toqué `authRequestInterceptor.js`, `tokenStorage.js`, `config.js`, `security.yml`, `PASSWORD_POLICY_VIOLATION`, la deuda de D12, los informes del ciclo 1 ni `.env`.

## Hallazgo → corrección → prueba → rojo/verde
Leyenda: **R→V** = vi la prueba fallar con el código de HEAD y pasar con el cambio. **Refuerzo** = la aserción se endureció y el comportamiento ya era correcto, así que no hubo rojo.

| Hallazgo | Corrección (archivo:línea) | Prueba `[FND-002 CA-n]` | Rojo / verde |
| --- | --- | --- | --- |
| Con H-3 / C-S H-1 (aborto: timer, upstream, 504 sobre respuesta cerrada) | `server/proxy.js:155-163` (`abort` en `req` aborted/error y `res` close sin terminar), `:33-37` (`sendError` no escribe sobre una respuesta enviada, terminada o destruida), `:116-119` (respuesta tardía del backend → `resume()`) | `[FND-002 CA-5] si el cliente se va (req aborted / req error / res close) …` (3 pruebas) | R→V (rojo: `actual: false, expected: true` upstream sin destruir y `actual: 504, expected: null`; `req error` sin listener) |
| Validador §Limitaciones / Con H-3: `res.destroy()` de un 504 o 502 ya enviado cuando el upstream emite un error tardío | `server/proxy.js:141-147` | `[FND-002 CA-5] tras un 504 o un 502, un error tardío del upstream no destruye la respuesta ya enviada`; también `[FND-002 CA-5] backend lento → 504; backend caído → 502` (existente) | R→V (rojo: `destroyed` true; la prueba existente se quedaba colgada 8 s con el transporte en memoria porque el 504 se cortaba) |
| Con H-4 (X-Forwarded-For) | `server/proxy.js:99-102` (**sustituye** el valor recibido por `req.socket.remoteAddress`; sin IP de socket la cabecera se elimina) — corregido en la Adenda por decisión de Harold Avenia | `[FND-002 CA-2] X-Forwarded-For se sustituye por la IP real del socket (nunca reenvía el valor del cliente)` | R→V (`actual: '9.9.9.9, 8.8.8.8, 10.0.0.5', expected: '10.0.0.5'`) |
| Con H-4 (`BACKEND_URL` inválida, PEM ausente o no válido) | `server/proxy.js:49-71` (`resolveTarget`), `:81` (un `console.error` claro que no repite la URL), `:85-88` (503 genérico) | `[FND-002 CA-4] BACKEND_URL inválida o PEM ausente/no válido: no lanza, avisa en el log y responde 503 sin exponer la configuración` | R→V (rojo: `ERR_INVALID_PROTOCOL` sin capturar con `hanoit:8000`) |
| Con H-9 / C-S H-5 (timeout negativo o no numérico) | `server/proxy.js:43-47` (`positiveMs`), `:78-79` | `[FND-002 CA-15] timeouts negativos, cero o no numéricos usan el valor por defecto; /journeys/plan/ con barra final usa el de plan` | R→V (`actual: 504, expected: null` con `-1`) |
| Con H-9 (`/journeys/plan/` con barra final) | `server/proxy.js:40` (`plan\/?(\?\|$)`) | misma prueba CA-15 | R→V |
| Con H-9 / C-S H-3 (`transfer-encoding` reenviado) | `server/proxy.js:102`: se quitó la copia y queda filtrado como hop-by-hop | `[FND-002 CA-3] no reenvía transfer-encoding (hop-by-hop) …` + `[FND-002 CA-3] un multipart de 1 MB llega íntegro (streaming)` (variante chunked sin content-length) | R→V (`actual: 'chunked', expected: undefined`); el streaming chunked de CA-3 sigue en verde |
| Con H-9 / C-S H-4 (502 con `err.message`) | `server/proxy.js:148-151` (solo `err.code` con forma `[A-Z0-9_]+`, si no, texto genérico) | `[FND-002 CA-5] el 502 no expone host, IP ni el mensaje interno del error` | R→V (expone `backend.internal` / `()`) |
| Con H-5 (batchDelete: progreso parcial, `/` inicial, entradas inválidas) | `api_client.js:165-172` (validación → `INVALID_ARGUMENT`, barras normalizadas), `:192-195` (`error.partial` = resumen + `pending`) | `[FND-002 CA-17] si falla un lote posterior rechaza con ApiError y conserva el progreso parcial`; `[FND-002 CA-17] normaliza las barras del recurso y rechaza la promesa (sin lanzar) con entradas inválidas` | R→V (`Cannot read properties of undefined (reading 'deleted')`; `Unexpected request: POST /api/v1//settings//batch-delete`) |
| Con H-6 (`truncated`) | `api_client.js:110` | `[FND-002 CA-8] listAll marca truncated si descarta elementos aunque totalElements no supere el tope` | R→V (`Expected false to be true`) |
| Con H-7 / C-S H-6 (concurrency < 1) | `api_client.js:126-127` (no numérico o < 1 → `bulkConcurrency`; decimal → `floor`) | `[FND-002 CA-9] runBulk corrige una concurrencia < 1, no numérica o decimal y siempre termina` | R→V (`concurrency -1 debe terminar`) |
| Con H-7 (Error JS como `NETWORK_ERROR`) | `api_error.js:58-61` | `[FND-002 CA-9] runBulk no disfraza un Error de JavaScript como NETWORK_ERROR`; `[FND-002 CA-11] fieldErrors … un error local inesperado usa el texto genérico` | R→V (`Expected 'NETWORK_ERROR' to be 'UNEXPECTED_ERROR'`) |
| Con H-8 (mensajes rotos sin `Retry-After`/`details`) | `error_messages.js:22,44-49,59`; claves `errors.fallback.*` en `es.json:813`, `en.json:813`, `es_AR.json:347` | `[FND-002 CA-10] sin Retry-After (o con 0) usa el texto de respaldo …`; `[FND-002 CA-11] ACCOUNT_LOCKED e INVALID_OTP sin details …`; `[FND-002 CA-10] los textos de respaldo … no dejan {{huecos}}` (i18n) | R→V |
| Con H-8 (`Retry-After` en fecha HTTP) | `api_error.js:43-55` (IMF-fixdate → segundos ≥ 0; otro formato → `null`) | `[FND-002 CA-10] Retry-After en fecha HTTP se convierte en segundos; ausente o inválido queda null` | R→V (`Expected null to be greater than 27`; `'12abc'` daba 12) |
| Con H-8 (`params` sin `ids/field/value/readOnlyCodes`) | `error_messages.js:28-42` | `[FND-002 CA-11] expone ids, field, value y readOnlyCodes de details` | R→V |
| Con H-10 (BOM, espacios, `{error:''}`) | `api_error.js:32-41,65-66` | `[FND-002 CA-6] lee el cuerpo JSON con BOM o espacios iniciales y no acepta un código vacío` | R→V |
| Con H-10 (`get()` con URL absoluta lanza; `/api/v1` exacto) | `api_client.js:11-22` (`url`), `:27-32` (`request` rechaza) | `[FND-002 CA-1] una URL absoluta o con la base repetida rechaza la promesa con INVALID_PATH (no lanza) y no pide` (sustituye las aserciones `toThrow` de la prueba CA-1 anterior) | R→V (`Expected function not to throw, but it threw ApiError`) |
| Con H-10 (`page()` sobre un arreglo plano) | `api_client.js:51-55` | `[FND-002 CA-7] page() sobre un listado no paginado (arreglo plano) devuelve sus elementos` | R→V |
| Con H-10 (`fieldErrors` con arreglo) | `error_messages.js:77-78` | `[FND-002 CA-11] fieldErrors con details en arreglo devuelve {} …` | R→V |
| C-S H-6 (claves del prototipo) | `api_client.js:71` (`sortable`), `error_messages.js:24-26,56` (overrides) | `[FND-002 CA-13] un recurso con nombre de propiedad del prototipo se rechaza con INVALID_SORT, no con TypeError`; `[FND-002 CA-11] los códigos y overrides ignoran las propiedades del prototipo` | R→V (`TypeError: allowed.indexOf is not a function`; `Expected Function to be 'errors.status.400'`) |
| Con H-11 (token repetido o barra final) | `server/app.js:19-29` | `[FND-002 CA-14] con el token repetido o con barra final se conserva el (primer) token` | R→V (en proceso con el transporte en memoria) |
| Con H-11 (`page`/`size` límite en el mock) | `tests/mock-api/store.mjs:55-57` | `[FND-002 CA-7] mock-api normaliza page negativa o no numérica y size < 1 (sin totalPages infinito)` | R→V (`actual: -1, expected: 0`) |
| Orquestador: mock acepta `Bearer undefined` | `tests/mock-api/server.mjs:86-91` | `[FND-002 CA-2] mock-api responde 401 a Authorization: Bearer undefined, null o vacío` | R→V (en proceso con el transporte en memoria) |
| Val 3 (E2E de CA-14 laxo) | `tests/e2e/api-core.e2e.mjs:4-16` | `[FND-002 CA-14] el enlace del correo /verify-email?token= abre la SPA con el token` | **No verificado** (Playwright no arranca en el sandbox) |
| Val 4 (CA-3 por tamaño y acepta 404) | `tests/server/proxy.test.mjs` (CA-3: SHA-256, estado 200 y cuerpo del contrato, variante chunked); mock `server.mjs:60` (`sha256`), `:126-134` (upload) | `[FND-002 CA-3] un multipart de 1 MB llega íntegro (streaming)`; `[FND-002 CA-3] mock-api: POST /packages/upload multipart responde 200 con {totalRows, successCount, errorCount, errors}` (Adenda) | R→V (rojo: 404 sin fixture y sin `sha256`; Adenda: cuerpo sin `totalRows`/`errorCount`) |
| Orquestador / Harold Avenia: forma de la respuesta del upload en el mock | `tests/mock-api/server.mjs:126-134` | `[FND-002 CA-3] mock-api: POST /packages/upload multipart responde 200 con {totalRows, successCount, errorCount, errors}` | R→V (ver Adenda) |
| Val 5 (la prueba de `apiV1` no lo comprobaba) | `api_client.spec.js`, describe «ApiClient y el interceptor legacy» (interceptor de prueba que registra `config.apiV1`) | `[FND-002 CA-2] marca cada petición con apiV1:true para que el interceptor legacy no la altere` | Refuerzo (verde; el código ya marcaba `apiV1`) |
| Val 6 (CA-17 sin ids ni orden) | `api_client.spec.js` (CA-17: `sentIds`, `results` en orden, `deleted` exacto, ids de `conflicts`) | `[FND-002 CA-17] parte 150 ids en lotes de 100 y 50 …` | Refuerzo (verde) |
| C-S H-7 (201 sin cuerpo) | `api_client.spec.js` (CA-12 con 201 sin cuerpo y 201 `''`; registra los rechazos) | `[FND-002 CA-12] trata 201/202/204 sin cuerpo como éxito` | Refuerzo (verde) |
| C-S H-7 (1) `apiV1` y (3) E2E | ver Val 5 y Val 3 | — | — |
| C-S H-7 (4)/(5) (líneas heredadas de `authResponseInterceptor.js`, `server.js`/`gulpfile.js` sin instrumentar) | Sin cambios: `authResponseInterceptor.js` queda fuera de este bloque (ACC-001 / D12) y la instrumentación de `server.js` no se pidió | — | Pendiente (fuera del bloque B) |

## Decisiones
1. **`X-Forwarded-For`: se sustituye** (revisada en la Adenda). Harold Avenia decidió el 2026-11-28 sobre Con H-4 que la cabecera se sustituye por la IP real del socket y que el valor recibido del cliente nunca se reenvía. Así desaparece el riesgo residual de la versión anterior, que añadía la IP a la lista recibida y dejaba falseable la primera IP.
2. **Configuración no válida → 503 + un `console.error`.** La app web arranca y sirve estáticos. El log no repite `BACKEND_URL` (puede llevar credenciales) e imprime la ruta del PEM, que no es secreta. El cuerpo 503 es genérico.
3. **`UNEXPECTED_ERROR` con `status: null` y `client: true`** para un `Error` JS. `ErrorMessages` lo traduce a `errors.unknown` (no a «Sin conexión»). No se añadió a `KNOWN`, así que no necesita clave i18n propia.
4. **Respaldo i18n en `errors.fallback.<código>`** (claves nuevas en los 3 idiomas). Se usa si falta el parámetro: `seconds` ≤ 0 o ausente, `lockedUntil` o `attemptsRemaining` ausentes. `attemptsRemaining: 0` es un valor válido.
5. **`batchDelete` con fallo de un lote**: rechaza con el `ApiError` del lote (CA-17 sigue igual) y le añade `partial = {results, deleted, notFound, conflicts, pending}`, donde `pending` son los ids del lote que falló y de los siguientes. Las entradas no válidas rechazan con `ApiError.client('INVALID_ARGUMENT')`. El recurso debe cumplir `^[a-z0-9][a-z0-9-]*$` tras quitar las barras.
6. **Token repetido en las redirecciones de correo**: se usa el primer token que sea texto no vacío; `?token[a]=` se ignora.
7. **Mock `POST /packages/upload`**: no interpreta el CSV y responde 200 `{totalRows: 0, successCount: 0, errorCount: 0, errors: []}`, la forma completa del contrato (`migration-guide.md` §8 y `GEOCODING_API.md` §4; ver la Adenda). Un cuerpo que no sea multipart da 400. Es solo para que CA-3 pueda exigir un estado distinto de 404; no es un fixture capturado del backend.
8. **Límites de página del mock**: el contrato no documenta el caso. El mock usa page<0 o NaN → 0 y size<1 o NaN → 20, valores propios del mock y no del contrato.
9. **CA-1**: la prueba anterior exigía `toThrow()`. El bloque B pide rechazar la promesa, así que la prueba se reescribió en dos: base relativa, y rechazo `INVALID_PATH` sin lanzar ni pedir. Harold Avenia aprobó este cambio de la prueba el 2026-11-28 (Con H-10; ver la Adenda).

## Estado por CA
| CA | Estado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple (en proceso) | Karma en proceso: `[FND-002 CA-1]` ×2 ✔; `node --test tests/server/legacy-urls.test.mjs` ✔; `legacy-scan --id FND-002` → `Total 0` |
| CA-2 | Cumple (en proceso); E2E No verificado | `test:server` con transporte en memoria: CA-2 ×5 ✔ (incluidos XFF y mock 401); Karma en proceso: `apiV1` ✔ |
| CA-3 | Cumple (en proceso) | CA-3 con SHA-256 + chunked ✔; `transfer-encoding` ✔ |
| CA-4 | Cumple (en proceso) | CA-4 ×3 ✔ |
| CA-5 | Cumple (en proceso) | CA-5 ×7 ✔ (incluida la prueba existente de 504/502, antes colgada) |
| CA-6 | Cumple (en proceso) | Karma unit + integration en proceso ✔ |
| CA-7 | Cumple (en proceso) | Karma ✔ (arreglo plano); store límite ✔; integration 12/12 ✔ |
| CA-8 | Cumple (en proceso) | Karma CA-8 ×3 ✔ |
| CA-9 | Cumple (en proceso) | Karma CA-9 ×3 ✔ |
| CA-10 | Cumple (en proceso) | Karma CA-10 ✔; `node --test tests/tools/i18n.test.mjs` 4/4 ✔ |
| CA-11 | Cumple (en proceso) | Karma CA-11 ×7 ✔ |
| CA-12 | Cumple (en proceso) | Karma CA-12 ✔ (201/202/204) |
| CA-13 | Cumple (en proceso) | Karma CA-13 ×2 ✔ |
| CA-14 | Cumple en servidor (en proceso); E2E No verificado | CA-14 ×2 ✔ en `test:server` con transporte en memoria |
| CA-15 | Cumple (en proceso) | CA-15 ×3 ✔ |
| CA-16 | Cumple (en proceso) | Karma CA-16 ×4 ✔ (sin cambios) |
| CA-17 | Cumple (en proceso) | Karma CA-17 ×4 ✔ + integration ×2 ✔ + mock ×2 ✔ |
| CA-18 | Cumple | i18n ✔ y Karma ✔ |

«En proceso» quiere decir que se ejecutó en el sandbox con las utilidades descritas en «Limitaciones», no con ChromeHeadless ni con sockets reales.

## Comandos ejecutados (literal, salida resumida)
```
npm run test:unit -- --spec FND-002   -> exit 1 (ERROR [launcher]: ChromeHeadless failed 2 times (cannot start)) — antes de empezar
# Karma en proceso (utilidad temporal fuera del repo, ver Limitaciones)
node <scratch>/karma-node.mjs . unit "[FND-002 "          (HEAD, línea base) -> 21 SUCCESS, 0 FAILED
node <scratch>/karma-node.mjs . unit "[FND-002 "          (pruebas nuevas, código HEAD) -> 21 SUCCESS, 15 FAILED   [rojo]
node <scratch>/karma-node.mjs . unit "[FND-002 "          (con las correcciones) -> 36 SUCCESS, 0 FAILED          [verde]
node <scratch>/karma-node.mjs . integration "[FND-002 "   -> 12 SUCCESS, 0 FAILED (antes y después)
node <scratch>/karma-node.mjs . integration               -> 17 SUCCESS, 0 FAILED
node --test tests/tools/i18n.test.mjs                     -> rojo: pass 3 fail 1 / verde: pass 4 fail 0
node --test --test-name-pattern="robustez|mock-api normaliza" tests/server/proxy.test.mjs   (nativo, sin transporte en memoria) -> rojo: pass 0 fail 10 / verde: pass 10 fail 0
$env:NODE_OPTIONS="--import=file:///<scratch>/inproc-net.mjs"; node --test --test-timeout=8000 "tests/server/*.test.mjs"
   -> rojo (proxy.js, app.js y mock de HEAD): tests 29, pass 15, fail 13, cancelled 1
   -> verde: tests 29, pass 29, fail 0 (1 bloque TLS omitido: openssl no disponible)
$env:NODE_OPTIONS=...inproc-net.mjs; npm test              -> tests 62, pass 62, fail 0
$env:NODE_OPTIONS=...inproc-net.mjs; npm run coverage:server -> pass 29; app.js 100 % líneas / 95,45 % ramas; proxy.js 100 % / 91,67 %
node --test --experimental-test-coverage --test-coverage-include=... <scratch>/karma-node.mjs   (unit completa en proceso)
   -> api_client.js 100 % líneas / 98,21 % ramas; api_error.js 100/100; error_messages.js 100/100; api_config.js 100/100
      (en esa ejecución sin filtro fallan 10 pruebas de FND-005 rw-* porque el DOM mínimo de la utilidad no las soporta; FND-002 no se ve afectada)
node tools/merge-lcov.mjs .tmp/lcov-fnd002.info .tmp/unit-lcov.info coverage/server/lcov.info -> 2/2 archivos
node <scratch>/diff-coverage-worktree.mjs --lcov .tmp/lcov-fnd002.info --base angularjs-main --threshold 90
   -> 100 % (165/165 líneas) PASA [api_client 45/45, api_error 20/20, error_messages 24/24, app.js 6/6, proxy.js 70/70]
   (mismo tools/diff-coverage.mjs con `git diff -U0 angularjs-main` del árbol en lugar de `angularjs-main...HEAD`, porque no hay commits)
node <npx-cache>/eslint/bin/eslint.js (v10.15.0) -f json -o .tmp/eslint.json <12 archivos cambiados .js/.mjs> -> exit 0 (0 problemas)
node tools/lint-diff.mjs --report .tmp/eslint.json --base angularjs-main -> 0 problema(s) en líneas cambiadas
node tools/specs.mjs legacy-scan --id FND-002 -> Total 0; bloqueantes 0
node tools/validate-harness.mjs . -> ✔ Configuración de Antigravity válida
node tools/specs.mjs lint FND-002 -> PASS
node tools/specs.mjs dod FND-002 -> exit 1: solo «veredicto de validador: sin veredicto» y «veredicto de contendiente: FAIL» (ciclo 1); 18/18 CA etiquetados, sin enfocadas u omitidas, legacy-scan 0
```
Salidas completas guardadas (fuera del repo) en `<scratch>/rojo-*.txt` y `<scratch>/verde-*.txt`, donde `<scratch>` = `C:\Users\harol\.gemini\antigravity\brain\24d238e4-9ffb-494a-a3e3-8b0e6fcd0ab3\scratch`.

## Limitaciones y no verificado
- **Utilidades en proceso (fuera del repo, en `<scratch>`; no se proponen para commit):**
  - `karma-node.mjs`: carga en Node angular 1.3.15, angular-mocks 1.3.15 y jasmine-core 4.6.1 de `node_modules`, un DOM mínimo, `app-shim.js`, `sources.json`, `fixtures.js` y las specs de `tests/unit` o `tests/integration`. Así ejecuta las mismas specs que Karma, pero no en Chrome.
  - `inproc-net.mjs` (con `NODE_OPTIONS=--import`): `listen()` registra el servidor en un mapa y `connect()` usa `stream.duplexPair()`. No abre puertos ni hace red, y así permite ejecutar `tests/server/*.test.mjs` y `npm test` sin sockets.
  - Las pruebas de la suite «robustez del proxy» no dependen de ninguna de las dos y pasan en el sandbox de forma nativa.
- **No verificado** (hay que ejecutarlo fuera del sandbox o verlo en la CI):
  - `npm run test:unit -- --spec FND-002`, `npm run test:integration`, `npm run coverage:unit` (ChromeHeadless).
  - `npm run test:server` y `npm test` con sockets reales.
  - `npm run test:e2e -- --grep FND-002` (Val 3: la prueba CA-14 estricta no se ha ejecutado nunca).
  - `npm run coverage:diff` tras los commits.
  - `test:api` (backend real; no aplica a estos cambios).
  - El bloque TLS de `tls.test.mjs` (sin `openssl` en Windows).
- `npx -y eslint@10.15.0` no tiene red. Usé el binario 10.15.0 que ya estaba en la caché de npx (el mismo que usó calidad-seguridad).
- Pendiente fuera del bloque B: C-S H-7 (4)(5). El riesgo residual de `X-Forwarded-For` queda cerrado en la Adenda.

## División en commits propuesta (en este orden; cada uno deja sus pruebas coherentes)
1. `fix(FND-002): el proxy libera recursos al abortar el cliente y no corta un 504/502 ya enviado (#80)`
   `server/proxy.js` y `tests/server/proxy.test.mjs`. Body: `Spec: FND-002` / `Refs: #80`. Incluye además XFF, la validación de la config, los timeouts, `/plan/`, `transfer-encoding` y el 502 sin `err.message`. Las pruebas viven en el mismo archivo de test, así que dividirlo exigiría `git add -p`. Si el orquestador lo divide, la parte de CA-3 SHA-256 debe ir con el commit 3.
2. `fix(FND-002): redirecciones de correo con barra final o token repetido (#80)`
   `server/app.js`. Su prueba está en `tests/server/proxy.test.mjs` (commit 1); si se confirma antes del 2, la prueba CA-14 nueva queda en rojo hasta este commit, así que conviene confirmar 1 y 2 juntos o con `git add -p`.
3. `test(FND-002): mock-api con 401 para Bearer vacío, SHA-256 del cuerpo, upload y límites de página (#80)`
   `tests/mock-api/server.mjs` y `tests/mock-api/store.mjs` (pruebas en `tests/server/proxy.test.mjs`).
   → **Recomendación:** confirmar 1+2+3 en un solo commit `fix(FND-002): robustez del proxy, redirecciones de correo y mock-api (#80)` con los 4 archivos de servidor, el mock y `tests/server/proxy.test.mjs`. Es la única división en la que todo commit deja `test:server` en verde sin `add -p`.
4. `fix(FND-002): ApiError y ErrorMessages sin mensajes rotos ni claves del prototipo (#80)`
   `master/js/modules/services/api_error.js`, `master/js/modules/services/error_messages.js`, `master/i18n/{es,en,es_AR}.json`, `tests/unit/api-core/error_messages.spec.js`, `tests/tools/i18n.test.mjs`.
   Nota: `error_messages.spec.js` usa `ApiError.fromResponse(new Error())`, que depende de `api_error.js`, que está en este mismo commit. Coherente.
5. `fix(FND-002): ApiClient rechaza en vez de lanzar, valida batchDelete y conserva el progreso parcial (#80)`
   `master/js/modules/services/api_client.js`, `tests/unit/api-core/api_client.spec.js`. La spec de CA-6/CA-9/CA-10 usa el `ApiError` del commit 4.
6. `test(FND-002): E2E de CA-14 estricto con el token (#80)`
   `tests/e2e/api-core.e2e.mjs`.
7. `docs(FND-002): informe del implementador, ciclo 2 (#80)`
   `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-002/2026-11-28-implementador.md`.

Todos con el cuerpo `Spec: FND-002` y `Refs: #80`.

## Adenda (2026-11-28): X-Forwarded-For y respuesta de upload
Encargo del orquestador con las decisiones de Harold Avenia del 2026-11-28. Las dos correcciones se hicieron con la prueba primero, sobre los cambios sin confirmar del ciclo 2, sin commits y sin `BypassSandbox`.

### 1. `X-Forwarded-For` se sustituye (decisión sobre Con H-4)
- **Código:** `server/proxy.js:99-102`. Se borra la `x-forwarded-for` recibida del cliente y, si hay `req.socket.remoteAddress`, se pone esa IP. Si no hay IP de socket, la cabecera no se reenvía. Ya no se antepone ni se añade nada al valor del cliente. Node entrega los nombres de cabecera en minúsculas, así que basta con borrar `headers['x-forwarded-for']`.
- **Prueba:** `tests/server/proxy.test.mjs:451`, `[FND-002 CA-2] X-Forwarded-For se sustituye por la IP real del socket (nunca reenvía el valor del cliente)`. Sustituye a la prueba anterior `… añade la IP real del socket al valor recibido`, que esperaba la lista concatenada. Casos:
  - `9.9.9.9, 8.8.8.8` con socket `10.0.0.5` → `10.0.0.5`
  - sin cabecera con socket `10.0.0.6` → `10.0.0.6`
  - `1.1.1.1` con socket `::ffff:10.0.0.7` → `::ffff:10.0.0.7`
  - `9.9.9.9` sin IP de socket → la cabecera no se reenvía

  Ninguna llamada al backend lleva `9.9.9.9`, `8.8.8.8` ni `1.1.1.1`.
- **Rojo** (código del ciclo 2): `not ok 6 … expected: '10.0.0.5' actual: '9.9.9.9, 8.8.8.8, 10.0.0.5'`.
- **Verde:** `ok 6`.
- Nota: el primer verde falló en el caso «sin IP de socket» por un error de la prueba, no del código. Pasar `undefined` activaba el valor por defecto `'10.0.0.5'` de `fakeReq`. Se corrigió pasando `null`.

### 2. Mock `POST /api/v1/packages/upload` con la forma completa del contrato
- **Contrato** (los nombres coinciden exactamente, así que no hubo que detenerse):
  - `docs/contracts/source/migration-guide.md:1194` (§8): «Es `{ totalRows, successCount, errorCount, errors: [{ row, message }] }` con HTTP 200 aunque haya filas malas.»
  - `docs/contracts/source/migration-guide.md:728`: «200 | Siempre que el archivo se pudo leer …».
  - `docs/contracts/source/GEOCODING_API.md:153-164` (§4, Respuestas): ejemplo `{"totalRows": 150, "successCount": 148, "errorCount": 2, "errors": [{"row": 46, "message": …}]}`.
- **Código:** `tests/mock-api/server.mjs:126-134`. Con multipart responde 200 `{ totalRows: 0, successCount: 0, errorCount: 0, errors: [] }`; sin multipart sigue respondiendo 400 `BAD_REQUEST`. El comentario cita el contrato en lugar de `BACKEND_PENDIENTES_RESPUESTA` D16.
- **Pruebas:**
  - Nueva, en proceso y sin sockets: `tests/server/proxy.test.mjs:466`, `[FND-002 CA-3] mock-api: POST /packages/upload multipart responde 200 con {totalRows, successCount, errorCount, errors}`. Hace `createMockApi().server.emit('request', req, res)` con dobles. Comprueba `deepEqual` del cuerpo 200 y el 400 `BAD_REQUEST` sin multipart.
  - Ajustada: `tests/server/proxy.test.mjs:103`. La prueba `[FND-002 CA-3] un multipart de 1 MB llega íntegro (streaming)` ahora también exige ese cuerpo a través del proxy. Necesita sockets; ver «No verificado».
- **Rojo:** `not ok 7` (`deepStrictEqual`: el cuerpo era `{successCount:0, errors:[]}`).
- **Verde:** `ok 7`.

### 3. Decisión de Harold Avenia sobre la prueba de CA-1 (Con H-10)
Harold Avenia aprobó el 2026-11-28 que la prueba de CA-1 exija que la promesa se rechace con `ApiError` `INVALID_PATH`, sin lanzar y sin hacer la petición, en lugar de la excepción síncrona (`toThrow()`) que pedía antes. Así queda la prueba `[FND-002 CA-1] una URL absoluta o con la base repetida rechaza la promesa con INVALID_PATH (no lanza) y no pide` del ciclo 2 (Decisión 9). En este encargo no cambié código ni pruebas de CA-1.

### Comandos (literal, salida resumida)
```
node --test --test-reporter=tap --test-timeout=8000 --test-name-pattern="robustez" tests/server/proxy.test.mjs
   rojo  (pruebas nuevas, código del ciclo 2): tests 10, pass 8, fail 2  (not ok 6 XFF, not ok 7 upload)
   verde (con las correcciones):               tests 10, pass 10, fail 0
node --test --experimental-test-coverage --test-coverage-include="server/proxy.js" --test-coverage-include="tests/mock-api/server.mjs" --test-reporter=spec --test-timeout=8000 --test-name-pattern="robustez" tests/server/proxy.test.mjs
   pass 10; proxy.js sin líneas sin cubrir en 99-102 (sin cubrir: 22 90-92 122-131, todas ajenas a esta adenda);
   server.mjs sin líneas sin cubrir en 126-134
node <npx-cache>/eslint/bin/eslint.js (v10.15.0) -f json -o .tmp/eslint.json server/proxy.js tests/mock-api/server.mjs tests/server/proxy.test.mjs -> exit 0
node tools/lint-diff.mjs --report .tmp/eslint.json --base angularjs-main -> 0 problema(s) en líneas cambiadas
node tools/specs.mjs legacy-scan --id FND-002 -> Total 0; bloqueantes 0
```
Salidas completas (fuera del repo): `C:\Users\harol\.gemini\antigravity\brain\c7b64c05-6857-4a84-af0f-b66d89e296d4\scratch\{rojo-xff-upload.txt, verde-xff-upload-2.txt, cov-xff-upload.txt}`. El proceso de `node --test` tarda unos 60 s en salir después de las pruebas porque los `describe` con sockets no pueden escuchar en el sandbox. Las pruebas en proceso terminan en menos de 50 ms.

### No verificado en esta adenda
- `npm run test:server` y `npm test` con sockets reales, incluida la aserción nueva del cuerpo en `[FND-002 CA-3] un multipart de 1 MB llega íntegro (streaming)`. Motivo: el sandbox no permite sockets locales, y las utilidades en proceso del ciclo 2 (`inproc-net.mjs`) están en un directorio temporal de otra conversación al que no tengo acceso. Hay que ejecutar fuera: `npm run test:server` y `npm run coverage:server && npm run coverage:merge && node tools/diff-coverage.mjs --lcov coverage/lcov.info --base angularjs-main`.
- Siguen pendientes, como en el ciclo 2, Karma con ChromeHeadless y el E2E. Esta adenda no toca código de Karma ni vistas.

### Tabla de hallazgos y commits
- Actualicé la tabla de hallazgos: Con H-4 X-Forwarded-For, Val 4 y una fila nueva para la forma del upload. También actualicé las Decisiones 1, 7 y 9, la fila de `tests/mock-api/server.mjs` en «Archivos modificados» y la línea de pendientes de «Limitaciones».
- La división en commits no cambia. `server/proxy.js` y `tests/server/proxy.test.mjs` siguen en el commit 1 (o en el 1+2+3 recomendado), y `tests/mock-api/server.mjs` en el commit 3. La prueba nueva del upload está en `tests/server/proxy.test.mjs` y depende del mock, lo que refuerza la recomendación de confirmar 1+2+3 juntos.

## Correcciones de cierre (2026-11-30)
Encargo del orquestador tras el ciclo 2 de revisión, con las decisiones de Harold Avenia del 2026-11-30. Rama `feat/80-api-core`, base `angularjs-main`. Partí de HEAD `c6531880` y dejé los cambios **sin confirmar**. No usé `BypassSandbox` y no toqué los archivos ya preparados en el índice: la spec FND-002, HAR-002 y los informes `2026-11-30-*.md`. Todos los archivos tocados están en la §3. No cambié ningún CA. D11–D15 quedan fuera de alcance.

### Hallazgo → corrección → prueba
| Hallazgo | Corrección (archivo:línea) | Prueba | Rojo | Verde |
| --- | --- | --- | --- | --- |
| Con H-1 (Media): 5 timers reales de 60 000 ms sin limpiar retienen `node --test` | `tests/server/proxy.test.mjs:453-454` y `:508`: `t.mock.timers.enable({ apis: ['setTimeout'] })` en `[FND-002 CA-2] X-Forwarded-For …` y `[FND-002 CA-3] no reenvía transfer-encoding …`. `t.mock` se restaura al acabar cada prueba y descarta los timers simulados. Las aserciones no cambian. | Las mismas dos pruebas. Medido con el tiempo de ejecución y con `process.getActiveResourcesInfo()` (sonda temporal) | `robustez del proxy`: 10/10 en **60,5 s**. La sonda a 1 s ve **5 `Timeout`** activos. `test:server` (en proceso): 30/30 en **62 s** | `robustez del proxy`: 11/11 en **0,5 s**. El proceso sale antes de la sonda de 1 s y al salir hay **0 `Timeout`**. `test:server` (en proceso): 31/31 en **2,1 s** |
| Con H-3 (1), C-S H-2: `page(null)` rechazaba con `TypeError` | `master/js/modules/services/api_client.js:92`: `page()` valida la ruta con `url(path)` antes de calcular el recurso del `sort`. Una ruta no textual o absoluta rechaza con `ApiError` `INVALID_PATH`, también si se pasa `sort`. | `tests/unit/api-core/api_client.spec.js:259` `[FND-002 CA-1] page() y listAll() con una ruta no textual o absoluta rechazan con ApiError INVALID_PATH (no TypeError) y no piden` | `Expected $[0] = 'TypeError: Cannot read properties of null (reading 'replace')' to equal 'INVALID_PATH'.` | ✔ |
| Con H-3 (2): `listAll` con `max: -5` devolvía 1 elemento | `api_client.js:100-104` (`positiveInt`) y `:112`. **Decisión:** un `max` negativo, cero, no numérico o infinito usa `apiConfig.listAllMax`, y un decimal se trunca. Es el mismo criterio que ya seguía `runBulk` con `concurrency` y que sigue `server/proxy.js` con los timeouts: valor por defecto, no rechazo. `runBulk` reutiliza `positiveInt` (`:142`); el único efecto nuevo es que `concurrency: Infinity` también pasa a usar el valor por defecto. | `api_client.spec.js:237` `[FND-002 CA-8] listAll con max negativo, cero, no numérico o infinito usa el tope por defecto; un decimal se trunca` | `Expected $[0][1] = 1 to equal 4.` | ✔ |
| C-S H-3: `truncated: false` aunque quedaran páginas sin leer | `api_client.js:121`: `truncated = items.length > max \|\| result.total > max \|\| index + 1 < result.totalPages` | `api_client.spec.js:218` `[FND-002 CA-8] listAll marca truncated si corta antes de la última página aunque totalElements no supere el tope` (3 páginas, `totalElements` 195, `max` 200; solo se piden las páginas 0 y 1) | `Expected false to be true.` | ✔ |
| Con H-3 (3), C-S H-4, Val N-4: `runBulk(null)` lanzaba un `TypeError` síncrono | `api_client.js:139-141`: si `ids` no es un arreglo, rechaza con `ApiError.client('INVALID_ARGUMENT', …)` (igual que `batchDelete`), sin lanzar y sin llamar a `fn`. JSDoc actualizado (`:134-137`). | `api_client.spec.js:353` `[FND-002 CA-9] runBulk con ids que no son un arreglo rechaza con ApiError INVALID_ARGUMENT (no lanza) y no llama a fn` (`null`, `undefined`, `'id1'`, `42`, `{length:2}`) | `Expected function not to throw, but it threw TypeError: Cannot read properties of null (reading 'slice').` | ✔ |
| Con H-4 (b): `res.req.headers` daba 500 al probar sin socket | `tests/mock-api/server.mjs:114,118`: `batchDelete(req, res, …)` lee `req.headers['x-mock-conflict-ids']`, y la llamada de `:101` pasa `req` | `tests/server/proxy.test.mjs:485` `[FND-002 CA-17] mock-api: batch-delete lee x-mock-conflict-ids de la petición (sin socket) y una subruta extra responde 404` | `not ok 8 … expected: 200 actual: 500` | ✔ |
| Con H-4 (a): `POST /places/batch-delete/extra` llegaba a `batchDelete` | `tests/mock-api/server.mjs:101`: se exige `rest.length === 0`, así que la subruta extra sigue al 404 de «Sin fixture» | La misma prueba (`…/batch-delete/extra` y `…/batch-delete/a/b`) | Con solo la parte (b) corregida: `not ok 8 … expected: 404 actual: 200` | ✔ `ok 8`; 11/11 |

### Comandos (literal, salida resumida)
```
# Con H-1: tiempo y temporizadores (sonda temporal probe-timers.mjs, fuera del repo)
node --test --test-name-pattern="robustez del proxy" tests/server/proxy.test.mjs        (HEAD)  -> exit 0, 61,6 s
node --test --test-isolation=none --import file:///<tmp>/probe-timers.mjs --test-reporter=tap --test-name-pattern="robustez del proxy" tests/server/proxy.test.mjs
   antes:   tests 10, pass 10, duration_ms 60363; total 60,5 s; [sonda 1s] Timeout activos: 5; [sonda exit] Timeout activos: 0
   después: tests 11, pass 11, duration_ms 343;   total 0,5 s;  sin sonda de 1 s (el proceso ya salió); [sonda exit] Timeout activos: 0
node --test --test-name-pattern="robustez del proxy" tests/server/proxy.test.mjs        (después) -> exit 0, 0,7 s

# test:server (= node --test "tests/server/*.test.mjs") antes y después
#   con sockets nativos (en el sandbox: 15 fallan por 'fetch failed' / EACCES, igual antes y después)
antes  (copia de HEAD con git archive en <tmp>/head):  tests 30, pass 15, fail 15, 61,1 s (duration_ms 60854)
después (árbol de trabajo):                             tests 31, pass 16, fail 15, 1,1 s  (duration_ms 846)
#   con transporte en memoria (NODE_OPTIONS=--import=file:///<tmp>/inproc-net.mjs), sin puertos
antes  (HEAD):    tests 30, pass 30, fail 0, 62 s  (duration_ms 61806)
después (árbol):  tests 31, pass 31, fail 0, 2,1 s (duration_ms 1934)

# coverage:server en proceso (mismos --test-coverage-include que package.json, más el mock)
node --test --test-timeout=8000 --experimental-test-coverage --test-coverage-include="server/app.js" --test-coverage-include="server/proxy.js" --test-coverage-include="tests/mock-api/server.mjs" "tests/server/*.test.mjs"
   -> 31/31; app.js 100 % líneas / 95,45 % ramas; proxy.js 100 % / 91,43 %; mock server.mjs 92,31 % (líneas cambiadas 101, 114, 118 cubiertas)

# Karma en proceso (utilidad temporal karma-node.cjs, fuera del repo; ver «No verificado»)
node <tmp>/karma-node.cjs . unit "[FND-002 " api-core   (línea base, antes de las pruebas nuevas) -> 36 SUCCESS, 0 FAILED
node <tmp>/karma-node.cjs . unit "[FND-002 " api-core   (pruebas nuevas, código de HEAD)          -> 40: 36 SUCCESS, 4 FAILED  [rojo]
node <tmp>/karma-node.cjs . unit "[FND-002 " api-core   (con las correcciones)                    -> 40: 40 SUCCESS, 0 FAILED  [verde]
node <tmp>/karma-node.cjs . unit                         -> 67: 57 SUCCESS, 10 FAILED (las 10 son FND-005 rw-*, que necesitan un DOM real; no tocan FND-002; igual que en el ciclo 2)
node <tmp>/karma-node.cjs . integration                  -> 17 SUCCESS, 0 FAILED

# Cobertura de diff de api_client.js (lcov de la ejecución anterior con --experimental-test-coverage)
node <tmp>/diff-coverage-worktree.mjs --lcov <tmp>/unit.lcov --base angularjs-main --include "master/js/modules/services/api_client\.js$"
   -> 100 % (62/62 líneas) PASA            [api_client.js: 100 % líneas / 99,14 % ramas]
node <tmp>/diff-coverage-worktree.mjs --lcov <tmp>/unit.lcov --base HEAD --include "master/js/modules/services/api_client\.js$"
   -> 100 % (22/22 líneas) PASA            (solo lo de este encargo)
   (diff-coverage-worktree.mjs = main() de tools/diff-coverage.mjs con `git diff <base>` del árbol en lugar de `<base>...HEAD`, porque no hay commits)

npm test                                                 -> tests 62, pass 62, fail 0 (3,1 s)
node <npx-cache>/eslint/bin/eslint.js (v10.15.0) -f json -o .tmp/eslint.json master/js/modules/services/api_client.js tests/unit/api-core/api_client.spec.js tests/server/proxy.test.mjs tests/mock-api/server.mjs -> exit 0 (0 problemas)
node tools/lint-diff.mjs --report .tmp/eslint.json --base angularjs-main -> 0 problema(s) en líneas cambiadas
node tools/specs.mjs legacy-scan --id FND-002            -> Total 0; bloqueantes 0
node tools/specs.mjs lint FND-002                        -> PASS
node tools/validate-harness.mjs .                        -> ✔ Configuración de Antigravity válida
```
Salidas completas (fuera del repo): `%TEMP%\fnd002-cierre\{antes-robustez,rojo-mock,rojo-mock-subruta,verde-robustez,antes-test-server,despues-test-server,inproc-antes-test-server,inproc-test-server,rojo-unit,verde-unit,verde-unit-todo,verde-integration,cov-unit,cov-server,npm-test}.txt`.

### No verificado
- **Utilidades temporales** (en `%TEMP%\fnd002-cierre`, fuera del repo y sin proponerlas para commit). Las rehíce porque las del ciclo 2 estaban en otra conversación:
  - `karma-node.cjs`: angular 1.3.15, angular-mocks 1.3.15 y jasmine-core 4.6.1 de `node_modules`, con un DOM mínimo.
  - `inproc-net.mjs`: `listen` y `connect` en memoria con `duplexPair`.
  - `probe-timers.mjs`: la sonda de recursos activos.
  - `diff-coverage-worktree.mjs`: la cobertura de diff sobre el árbol de trabajo.
- Hay que ejecutar fuera del sandbox o en la CI:
  - `npm run test:unit -- --spec FND-002`, `npm run test:integration` y `npm run coverage:unit`. Necesitan ChromeHeadless, que no arranca en el sandbox.
  - `npm run test:server` y `npm run coverage:server` con sockets reales. Se espera que terminen en pocos segundos, no en unos 60.
  - Después de los commits: `npm run coverage:merge && node tools/diff-coverage.mjs --lcov coverage/lcov.info --base angularjs-main`.
- `npm run test:e2e -- --grep FND-002` no aplica, porque no toqué vistas ni el E2E.

### División en commits propuesta (cada commit deja sus pruebas en verde)
1. `test(FND-002): las pruebas de robustez del proxy no dejan timers reales colgados (#80)`
   - Archivo: `tests/server/proxy.test.mjs`, solo los hunks `@@ +453,2` y `@@ +508`.
   - Hace falta `git add -p`, porque en el mismo archivo está la prueba del commit 2.
   - Cuerpo: `Spec: FND-002` / `Refs: #80`.
2. `fix(FND-002): mock-api lee las cabeceras de req y responde 404 a subrutas de batch-delete (#80)`
   - Archivos: `tests/mock-api/server.mjs` y el resto de `tests/server/proxy.test.mjs` (la prueba `[FND-002 CA-17] mock-api: batch-delete …`).
   - Cuerpo: `Spec: FND-002` / `Refs: #80`.
   - Si no se quiere usar `add -p`, se pueden unir 1 y 2 en un solo commit `fix(FND-002): pruebas de servidor sin timers colgados y mock-api de batch-delete sin falsos positivos (#80)`.
3. `fix(FND-002): ApiClient rechaza con ApiError rutas e ids no válidos y valida max en listAll (#80)`
   - Archivos: `master/js/modules/services/api_client.js` y `tests/unit/api-core/api_client.spec.js`.
   - Cuerpo: `Spec: FND-002` / `Refs: #80`.
4. `docs(FND-002): informe del implementador, correcciones de cierre (#80)`
   - Archivo: `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-002/2026-11-28-implementador.md`.
   - Cuerpo: `Spec: FND-002` / `Refs: #80`.
