# Informe validador — FND-002 — 2026-11-28

- Agente / modelo efectivo: subagente validador, **contexto limpio** (no vio cómo se hizo el cambio; del informe del implementador solo leyó `## Adenda 2 (2026-11-28)`) / modelo heredado de la sesión (`inherit`). El subagente no ve el nombre exacto del modelo, así que no puede confirmarlo.
- Commit evaluado: `49c5cbb5360880f0359ed38a0d242aad40ef6b73`. Se revisó el estado completo en HEAD de todos los archivos de la §3, no solo el diff.
- Rama / worktree: `feat/80-api-core` (base `angularjs-main`). Árbol limpio (`git status --short` sin salida).
- CI citada: `evidencia/FND-002/2026-11-28-ci-4c83cd57.md`. `git diff 4c83cd57..HEAD --stat` devuelve solo ese archivo de evidencia (1 archivo, +15), así que la CI vale para el código de HEAD.

## Veredicto
**PASS WITH GAPS**

Los 18 CA tienen pruebas etiquetadas, y sus aserciones demuestran el «Entonces» (en algunos casos con debilidades, ver hallazgos 3 a 6). Dentro del sandbox no se pudieron ejecutar Karma (ChromeHeadless), las pruebas de servidor con sockets, el E2E ni `test:api`. Para eso se cita la CI de `4c83cd57`, que estaba en verde (config, e2e, gitleaks, lint, npm-audit, pr-size, test-and-coverage y validate en pass; codeql y dependency-review se saltaron), y la verificación externa de Harold Avenia de la Adenda 2. Hay un hallazgo **Media** de alcance: ADR-0001 cambió sin autorización y cita una decisión «D8» que no existe en la §11.

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `tests/server/legacy-urls.test.mjs:12-34`. Recorre `master/js` buscando `hanoit:9000\|app.ruteando.co`. Exige que cada coincidencia esté en legacy-scan, que no sea de FND-002 ni de una historia cerrada, que los 4 servicios no tengan `https?://` y que `baseUrl:'/api/v1'` exista. **Ejecutada aquí**: `npm run test:server`, ✔ `[FND-002 CA-1]`. `legacy-scan --id FND-002` da 0. Complemento: `api_client.spec.js:17` rechaza URLs absolutas (Karma; CI y Adenda 2). |
| CA-2 | Cumple (CI) | `proxy.test.mjs:60-70`: la petición sale con `origin` y `cookie` y el mock recibe `origin`/`cookie` como `undefined`, `x-api-key:'clave-ficticia'` y el Bearer intacto. `proxy.js:25-26,63` (HOP_BY_HOP incluye origin, referer y cookie; x-api-key si existe). Aquí falla con EACCES (sandbox). CI `test-and-coverage` pass; Adenda 2: test:server 17/17. E2E `api-core.e2e.mjs:9-14` (mismo origen, 200): CI `e2e` pass. |
| CA-3 | Cumple (CI), con debilidad | `proxy.test.mjs:72-81`: multipart de 1 MB, el mock registra `size > 1 048 576` y `content-type multipart/form-data; boundary=`. El streaming lo hace `req.pipe(upstream)` en `proxy.js:107`. Debilidad: la integridad se comprueba por tamaño, no por contenido, y se acepta estado 404 (H-4). |
| CA-4 | Cumple (CI) | `proxy.test.mjs:85-98`: `createApp({})` responde 503 con `error:'SERVICE_UNAVAILABLE'` y `path`. `proxy.js:54-56`. Formato `{error,message,timestamp,path,details}` comprobado en `proxy.test.mjs:194-196`. |
| CA-5 | Cumple (CI) | `proxy.test.mjs:100-118`: con `BACKEND_TIMEOUT_MS=150` y un retardo de 600 ms responde 504 `GATEWAY_TIMEOUT`; con el backend en `127.0.0.1:1` responde 502 `BAD_GATEWAY`. Corte a mitad de respuesta: `:167-192`. `proxy.js:90-105`. |
| CA-6 | Cumple (CI) | `api_client.spec.js:27-37`: 404 da `instanceof ApiError`, status 404, code `NOT_FOUND`, message `'x'` y path. Contrato: `page.contract.spec.js:23-29` con el fixture real `gateway-errors/post__auth__login__invalid-credentials`. `api_error.js:46-58`. |
| CA-7 | Cumple (CI) | `api_client.spec.js:84-96`: `normalizePage(get__audit-logs)` da `page === number` e `items.length === content.length`. Contrato: `page.contract.spec.js:7-17` sobre 8 fixtures paginados. Fixture verificado aquí: las claves de `get__audit-logs` son `size,number,content,totalElements,totalPages`. Sonda `api-core.api.test.mjs:22` (`page` numérico) en verde solo según la Adenda 2. Observación H-7. |
| CA-8 | Cumple (CI) | `api_client.spec.js:114-134`: 3 páginas de 100 con `max=250` dan 250 elementos y `truncated:true`; con `max=1000` dan 300 y `false`. `api_client.js:82-101`. |
| CA-9 | Cumple (CI) | `api_client.spec.js:144-177`: 5 ids con 409 en el 3.º; `inFlight` 4 tras el primer digest, `maxInFlight` 4, `ok` 4, `failed` 1 con id 3, `instanceof ApiError` y `details.referencedBy`. `api_client.js:104-134`. |
| CA-10 | Cumple (CI + ejecutada aquí) | Texto i18n real: `tests/tools/i18n.test.mjs:12-21`. Cada código de `KNOWN` tiene texto en es, en y es_AR, y `RATE_LIMIT_EXCEEDED` contiene `{{seconds}}`. **Ejecutada aquí** con `npm test`: ✔. Comprobado a mano: es «Demasiadas solicitudes. Espera {{seconds}} segundos.», y lo mismo en en y es_AR. Paso de `seconds:30` a `$translate`: `error_messages.spec.js:18-22` (con `$translate` simulado). Lectura de `Retry-After`: `api_client.spec.js:62-68`. |
| CA-11 | Cumple (CI) | `error_messages.spec.js:24-31`: el override `{CONFLICT:'places.errors.duplicate'}` gana; sin override se usa `errors.code.CONFLICT`, luego el estado y luego `unknown`. `error_messages.js:35-48`. |
| CA-12 | Cumple (CI) | `api_client.spec.js:70-82`: DELETE 204 `''` y POST 202 sin cuerpo resuelven `null`; PUT y PATCH resuelven el cuerpo. `api_client.js:30-32`. |
| CA-13 | Cumple (CI) | `api_client.spec.js:98-112`: `expectGET(...sort=createdAt,desc...)`. `tenantId,asc`, `name,up` y el recurso sin lista blanca se rechazan con `INVALID_SORT` sin petición (`verifyNoOutstandingRequest` en el afterEach). Lista blanca en `api_config.js:21-28`. Sonda 400 `BAD_REQUEST`: solo Adenda 2. |
| CA-14 | Cumple (CI) | `proxy.test.mjs:215-233`: 302 a `/#/access/verify?token=abc` y `/#/access/reset?token=x%2Fy`; POST da 404. `app.js:13-24`. E2E `api-core.e2e.mjs:4-7` (débil, H-3). |
| CA-15 | Cumple (CI + parcialmente aquí) | Valor por defecto: `proxy.test.mjs:132-165` con reloj simulado: el resto corta a 60 000 ms, el plan no corta a 239 999 ms y sí a 240 000 ms. **Ejecutada aquí**: `node --test --test-name-pattern="240 000"`, 1 pass. Valores configurados: `:120-130` (escalados 150 ms y 2000 ms en lugar de 90 s, coherente con D4). Esa parte solo se verificó por CI. `proxy.js:37-39,47,66`. |
| CA-16 | Cumple (CI) | `api_client.spec.js:39-60`: 401 da `UNAUTHORIZED`; un 403 con cuerpo en texto JSON da `FORBIDDEN` con message; sin JSON deduce el código del estado. `auth_response_interceptor.spec.js:15-29`: con `apiV1` deja pasar la respuesta intacta, sin `resetToken`; sin él mantiene el comportamiento legacy. `authResponseInterceptor.js:11-14`. Sonda real: solo Adenda 2. |
| CA-17 | Cumple (CI), con salvedad | `api_client.spec.js:199-240`: `sent` = `[100,50]`, 147 deleted, `notFound` = `['id120']`, `conflicts[0]` ApiError 409 `CONFLICT` con details; un 422 rechaza con ApiError. Fixture real: `page.contract.spec.js:35-47` (200 `not_found`). La parte de `conflict` usa un ejemplo documentado y no un fixture real (`:49-69`), contrastado con migration-guide l.552. `api_client.js:140-163`. Ejecución verde de integración: Adenda 2 + CI. |
| CA-18 | Cumple (CI + ejecutada aquí) | `i18n.test.mjs:23-31`: `OTP_DELIVERY_FAILED` existe y difiere de `errors.status.502` en es, en y es_AR. **Ejecutada aquí**: ✔. Clave propia y no genérica: `error_messages.spec.js:52-55`. Contrato: migration-guide l.842 y l.996. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Media | AGENTS.md §1.5 (alcance cerrado) y §3 de la spec | `docs/architecture/adr/0001-github-flow-y-rama-base.md:3` | `git diff angularjs-main...HEAD --name-only` incluye ADR-0001, que no está en la §3. El texto dice «decisión D8 de la regularización de FND-002», pero `Select-String -Pattern 'D8' FND-002-api-core.md` no devuelve nada: la §11 tiene D1–D7 y D9. | Pasa ADR-0001 a Aceptado sin una decisión que se pueda rastrear en la spec ni autorización de archivo. Hay que registrar D8 en la §11 con su aprobador y autorizar el archivo, o sacarlo del PR. |
| 2 | Baja | AGENTS.md §1.5 | `tests/fixtures/api-v1/post__places__batch-delete.json` (nuevo) | Mismo comando: el fixture no está en la §3, aunque la §9 lo pide y `contrato-api-v1.md:16` lo prevé. | Falta registrarlo en la §11 y en la §3. |
| 3 | Baja | CA-14 (prueba E2E) | `tests/e2e/api-core.e2e.mjs:6` | La regex acepta `#/access/verify?token=abc` **o** `#/access/login`. | El E2E no demuestra por sí solo que se conserva el token. Lo cubre de forma exacta `proxy.test.mjs:215-222`. |
| 4 | Baja | CA-3 («llega íntegro») | `tests/server/proxy.test.mjs:77-79` | Se aceptan estados `[200,201,404]` y solo se comprueba `seen.size > payload.length`. | No verifica el contenido byte a byte (por ejemplo, con un hash). Una corrupción del mismo tamaño pasaría. |
| 5 | Baja | CA-2 (prueba unitaria) | `tests/unit/api-core/api_client.spec.js:179-185` | El título habla de marcar `apiV1`, pero solo afirma que se reenvía `X-Test`. | Nombre engañoso. El efecto observable de `apiV1` sí está cubierto en `auth_response_interceptor.spec.js:15`. |
| 6 | Baja | CA-17 («deleted/notFound con sus ids», «en orden») | `tests/unit/api-core/api_client.spec.js:214-216` | Solo se afirman los tamaños de lote `[100,50]` y `deleted.length`, no los ids ni su orden. | Cobertura parcial del «en orden». `notFound` con ids sí se comprueba (`:217`; contrato `page.contract.spec.js:43`). |
| 7 | Observación (fuera de la spec) | Contrato | `tests/fixtures/api-v1/get__audit-logs.json`; migration-guide l.18 y l.68 | El fixture trae `number`; el contrato dice que desde el 2026-11-17 `audit-logs` usa `page`. | El texto de CA-7 se apoya en un fixture desactualizado. El código acepta ambos y la sonda comprueba `page`. Conviene recapturar el fixture en otra historia. |
| 8 | Observación | §3 «movido sin cambios» | `server/legacy-satellizer.js:1-4` y el final | Comparado con `bc72dbbe:server/server.js` ignorando espacios (+8/−35): queda envuelto en `module.exports = function(app)` y quita `cors()`, `morgan`, la redirección HTTPS de Heroku, los estáticos de `ruteando-ng` y `app.listen`. | Coherente con D3 («sin cambios de comportamiento» del montaje legacy), pero no es literalmente «sin cambios». Solo se carga con `LEGACY_SATELLIZER=1`. |
| 9 | Observación | Alcance funcional | `.env.example` (+8 líneas `SDD_TEST_AGENT_{FREE,BASIC,PREMIUM,ENTERPRISE}_*`) | `git diff angularjs-main...HEAD -- .env.example` | El archivo está autorizado, pero el cambio no corresponde a ningún RF de FND-002. Sin valores secretos (vacíos). |

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git branch --show-current; git status --short; git diff 4c83cd57..HEAD --stat; git diff angularjs-main...HEAD --name-only -> exit 0 (HEAD 49c5cbb5…; 4c83cd57..HEAD = solo 2026-11-28-ci-4c83cd57.md; 16 archivos en el diff)
git diff angularjs-main...HEAD -- <ADR-0001, ADR-0002, known-backend-defects.md, server/proxy.js, .env.example, JOR-001, fixture batch-delete>; git log --oneline angularjs-main..HEAD -> exit 0 (D7: 180000→240000 en proxy.js:47, .env.example, ADR-0002; D9 en known-backend-defects y JOR-001:164 + fila §11)
node tools/specs.mjs lint FND-002 -> exit 0 (DoR PASS)
node tools/specs.mjs dod FND-002 -> exit 1 (solo faltan los informes de validador, contendiente y calidad-seguridad; 18/18 CA con prueba etiquetada; sin pruebas enfocadas u omitidas; legacy-scan 0)
node tools/specs.mjs legacy-scan --id FND-002 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
npm test -> exit 1 (61 tests: 56 pass, 5 fail; las 5 son FND-001 CA-3/CA-4 de mock-api con "connect EACCES 127.0.0.1" del sandbox. ✔ [FND-002 CA-10] y ✔ [FND-002 CA-18])
npm run test:server -> exit 1 (17 tests: 4 pass, 13 fail por EACCES del sandbox, 1 omitida (openssl). ✔ [FND-002 CA-1], ✔ [FND-002 CA-2] resolveCaFile y backendAgent)
node --test --test-name-pattern="240 000" tests/server/proxy.test.mjs -> exit 0 (1 pass: [FND-002 CA-15] valor por defecto 240 000 / 60 000 ms)
npm run test:unit -- --spec FND-002 -> exit 1 (ERROR [launcher]: ChromeHeadless failed 2 times (cannot start). Giving up.)
Select-String errors.code.RATE_LIMIT_EXCEEDED / OTP_DELIVERY_FAILED / errors.status.502 en master/i18n/{es,en,es_AR}.json -> textos presentes, {{seconds}} en los 3; OTP distinto del 502 en los 3
Select-String master/gulpfile.js 'i18n' -> tarea i18n (l.325-328) master/i18n → app/i18n, con watch (l.257)
Select-String migration-guide.md 'batch-delete|audit-logs|Retry-After|OTP_DELIVERY_FAILED' -> l.68, 152, 552, 842, 993, 996 (coinciden con ApiClient y ErrorMessages)
git diff --no-index --ignore-all-space <bc72dbbe:server/server.js> server/legacy-satellizer.js -> +8/−35 (H-8)
npx -y eslint@10.15.0 -f json <15 archivos> > .tmp/eslint-val.json; node tools/lint-diff.mjs … -> cancelado: npx se quedó colgado sin red en el sandbox (no ejecutado); .tmp/eslint-val.json eliminado
node --check server/proxy.js; node --check server/app.js -> exit 0
```

## Limitaciones y no verificado
- **No verificado en el sandbox** (los sockets locales y ChromeHeadless están bloqueados; no se pidió `BypassSandbox`): Karma unit e integration, `test:server` con red, `test:e2e`, `test:api`, `coverage:*`, `coverage:diff`, ESLint/lint-diff, `npm audit` y gitleaks. Para eso se citan:
  - CI de `4c83cd57`, que vale para el código de HEAD: config, e2e, gitleaks, lint, npm-audit, pr-size, test-and-coverage y validate en **pass**; codeql y dependency-review **skipping**.
  - Adenda 2 (Harold Avenia, fuera del sandbox): `npm test` 61/61; `test:unit --spec FND-002` 21 SUCCESS; `coverage:unit` 48/48 (96,96 % de líneas); `test:integration` 16/16; `test:server` 17/17 con 1 omitida (openssl en Windows, se ejecuta en CI); `test:e2e` 7/7; `coverage:diff` 100 %; `test:api` con FND-002 CA-7, CA-13 y CA-16 en verde (otros 429 ajenos a FND-002).
- Las sondas contra el backend real (CA-7, CA-13, CA-16) y el fixture real de batch-delete solo están respaldados por la Adenda 2. El validador no los reprodujo.
- El caso `conflict` de CA-17 no tiene fixture real; se valida con el ejemplo documentado de migration-guide §7.
- Historia sin interfaz (Maqueta «—»): no aplica recorrer la pantalla con el navegador ni hacer capturas.
- Regularización: los archivos de la §3 se revisaron en HEAD, incluidos los que no aparecen en el diff (`api_config.js`, `api_client.js`, `api_error.js`, `error_messages.js`, `authResponseInterceptor.js`, `app.js`, `server.js`, `legacy-satellizer.js`, `sources.json`, la tarea Gulp i18n, los diccionarios y las pruebas unitarias, E2E y de sonda). No se hizo una revisión adversarial a fondo de `proxy.js` (por ejemplo, `res.destroy()` tras el 504 cuando `upstream` emite error después del timeout). Eso le toca al contendiente.
- No se modificó ningún archivo del repositorio. No se leyó ni se imprimió `.env`.
