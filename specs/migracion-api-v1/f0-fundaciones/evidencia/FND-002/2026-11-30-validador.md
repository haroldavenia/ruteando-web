# Informe validador — FND-002 — 2026-11-30

- Agente / modelo efectivo: subagente validador, **contexto limpio** (no vio cómo se construyó el cambio ni leyó los informes `*-implementador.md`). Modelo heredado de la sesión (`inherit`); el subagente no ve la etiqueta exacta del modelo en Antigravity, así que no puede confirmarla.
- Commit evaluado: `c653188090ef581f7e8cd61d91192dc093bea342`. Ciclo 2 de revisión de una historia de regularización. Se revisó el estado en HEAD de todos los archivos de la §3, no solo el diff.
- Rama / worktree: `feat/80-api-core` (base `angularjs-main`). El árbol queda limpio (`git status --short` sin salida).
- CI citada: `evidencia/FND-002/2026-11-30-ci-fd16ef28.md`. `git diff fd16ef28..HEAD --stat` devuelve solo ese archivo (1 archivo, +15), así que la CI corresponde al código de HEAD. **En ese registro, `test-and-coverage` y `e2e` figuran como `pending`, no como `pass`** (ver hallazgo N-1).

## Veredicto
**PASS WITH GAPS**

Estado de los hallazgos del ciclo 1:
- Los de código y pruebas están **corregidos**. La única excepción es H-7 (4)-(5) de calidad-seguridad, que queda parcial.
- D11, D12 y D13 están diferidos o aceptados en la §11.
- Los 18 CA tienen pruebas etiquetadas, y sus aserciones comprueban el resultado observable.

Qué se ejecutó aquí y qué no:
- **Ejecutado en el sandbox, en verde:** las pruebas del servidor que corren en proceso (abortos del cliente, 502 sin filtrar datos internos, `X-Forwarded-For`, hop-by-hop, timeouts inválidos, URL o PEM inválidos, 240 000 ms por defecto, normalización de páginas del mock), CA-1, CA-10 y CA-18 (i18n), ESLint con lint-diff, `lint` y `legacy-scan`.
- **No ejecutable en el sandbox:** Karma (ChromeHeadless no arranca), las pruebas con sockets (`EACCES 127.0.0.1`) y el E2E. Para eso solo queda la verificación externa declarada por Harold Avenia, porque la CI registrada de `fd16ef28` tiene esos dos jobs en `pending`.

Ese es el gap principal: en el repositorio no hay evidencia de CI en `pass` para las suites Karma, de servidor con sockets ni E2E del commit evaluado.

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `tests/server/legacy-urls.test.mjs:12-34`. **Ejecutada aquí** con `node --test`: ✔. `legacy-scan --id FND-002` da `Total 0`. En el cliente, `api_client.js:11-32`: una URL absoluta o con `/api/v1` repetido rechaza la promesa con `INVALID_PATH` sin lanzar (`api_client.spec.js:25-36`, Karma: solo verificación externa). |
| CA-2 | Cumple (verificación externa para sockets/E2E) | `proxy.test.mjs:68-78`: sin `origin` ni `cookie`, con `x-api-key` y el Bearer intactos (socket). `:451-464`: `X-Forwarded-For` se sustituye por la IP del socket. **Ejecutada aquí** ✔ (`proxy.js:99-102`). Mock: `Bearer undefined/null/vacío` da 401 (`server.mjs:86-91`); el test con socket es `:80-88` y lo **reproduje en proceso**: `undefined`, `null`, vacío y `bearer undefined` dan 401; `Bearer tok123` da 200. `apiV1:true` en `api_client.spec.js:309-320`. TLS: `tls.test.mjs` resolveCaFile/backendAgent ✔ aquí. E2E `api-core.e2e.mjs`: CI `pending`. |
| CA-3 | Cumple (verificación externa) | `proxy.test.mjs:90-121`: 1 MB aleatorio con `content-length` y en streaming *chunked*; el test exige 200, el mismo `size` y el mismo **SHA-256** (socket; Harold declara la prueba de 1 MB en verde). `:483-491`: no se reenvía `transfer-encoding` (`proxy.js:103`) ✔ aquí. `:466-481`: el mock responde `/packages/upload` con 200 ✔ aquí. |
| CA-4 | Cumple | `proxy.test.mjs:125-138` (socket): sin `BACKEND_URL` responde 503. `:523-553`: con URL inválida, `ftp:`, credenciales o PEM ausente o no válido, `createProxy` no lanza y responde 503 `SERVICE_UNAVAILABLE` sin exponer la configuración. **Ejecutada aquí** ✔ (`proxy.js:53-92`). |
| CA-5 | Cumple | `proxy.test.mjs:140-158` (504/502 con socket, verificación externa). En proceso, **ejecutadas aquí** ✔: `:373-396` (abortos `req aborted`, `req error` y `res close`: limpia el timer, destruye upstream y no escribe 504), `:398-429` (error tardío tras 504/502) y `:431-449` (el 502 solo lleva el código, sin host ni IP). Código: `proxy.js:134-165`. |
| CA-6 | Cumple (verificación externa) | `api_client.spec.js:38-48`: 404 da ApiError `NOT_FOUND` con message y path. `:73-80`: BOM, espacios y `error:''` caen a `BAD_REQUEST`. Contrato: `page.contract.spec.js:23-29` (fixture real del gateway). Código: `api_error.js:32-40,56-73`. |
| CA-7 | Cumple (verificación externa) | `api_client.spec.js:125-137`: con `get__audit-logs`, `page === number` e `items.length === content.length`. `:139-145`: un arreglo plano se normaliza. `page.contract.spec.js:7-17`: 8 fixtures paginados. `proxy.test.mjs:320-335` (mock con page o size inválidos) ✔ aquí. El fixture con `number` queda aceptado por D11. |
| CA-8 | Cumple (verificación externa) | `api_client.spec.js:172-192`: 250 elementos con `truncated:true`, y 300 con `false`. `:202-216`: 100+100+60 con `totalElements` 240 da `truncated:true`. Código: `api_client.js:108-111`. |
| CA-9 | Cumple (verificación externa) | `api_client.spec.js:218-251`: 4 en vuelo como máximo, `ok` 4, `failed` 1 con ApiError y `details`. `:253-279`: una concurrencia de −1, 0, `'x'`, NaN o null usa 4 y siempre termina; 2.7 pasa a 2. `:281-297`: un `Error` de JS da `UNEXPECTED_ERROR` y no `NETWORK_ERROR`. Código: `api_client.js:125-156` y `api_error.js:58-61`. |
| CA-10 | Cumple | `i18n.test.mjs:12-21` y `:23-33` (textos de respaldo sin `{{}}` en es, en y es_AR). **Ejecutadas aquí** ✔. `error_messages.spec.js:18-22` (`seconds:30`) y `:42-46` (sin `Retry-After` se usa el respaldo). `api_client.spec.js:82-101` (Retry-After en segundos o en fecha HTTP). Karma: verificación externa. |
| CA-11 | Cumple (verificación externa) | `error_messages.spec.js:24-31`: override > código > estado > `unknown`. `:48-53`: los respaldos y el override sigue ganando. `:60-66`: las propiedades del prototipo se ignoran (`error_messages.js:24-26,56`). |
| CA-12 | Cumple (verificación externa) | `api_client.spec.js:103-123`: 204, 202, 201 sin cuerpo y 201 con `''` resuelven `null`; PUT y PATCH resuelven el cuerpo. Código: `api_client.js:43-45`. |
| CA-13 | Cumple (verificación externa) | `api_client.spec.js:147-161`: se envía `sort=createdAt,desc` y `INVALID_SORT` rechaza sin hacer la petición. `:163-170`: `/constructor` y similares rechazan con `INVALID_SORT`, no con TypeError (`api_client.js:71`). Lista blanca en `api_config.js:21-28`. La sonda contra el backend real no se reprodujo. |
| CA-14 | Cumple (verificación externa) | `proxy.test.mjs:255-273`: 302 exacto a `/#/access/verify?token=abc` y a `/#/access/reset?token=x%2Fy`. `:275-292`: token repetido, barra final, `token[a]` y vacío. Código: `app.js:19-28`. E2E estricto en `api-core.e2e.mjs:4-18`: 302, `location` exacto con el token y 200 de la SPA (CI `pending`; Harold lo declara en verde). |
| CA-15 | Cumple | `proxy.test.mjs:172-205`: valor por defecto con reloj simulado, 60 000 / 240 000 ms. **Ejecutada aquí** ✔. `:493-521`: valores negativos, 0 o NaN usan el valor por defecto, y `/journeys/plan/` (con barra o `?async`) usa el de plan. **Ejecutada aquí** ✔ (`proxy.js:39-47`). `:160-170`: valores configurados con socket (escalado según D4), verificación externa. |
| CA-16 | Cumple (verificación externa) | `api_client.spec.js:50-71`: 401/403 dan `UNAUTHORIZED`/`FORBIDDEN` incluso con cuerpo en texto; sin JSON el código sale del estado. `auth_response_interceptor.spec.js` deja pasar `apiV1` (sin cambios en este ciclo). |
| CA-17 | Cumple (verificación externa) | `api_client.spec.js:334-363`: lotes `[100,50]`, **ids enviados en orden**, `deleted` y `notFound` con sus ids, `conflicts` como ApiError 409 con `details`. `:365-380`: un 422 rechaza. `:382-400`: el fallo del 2.º lote conserva `partial` y `pending`. `:402-418`: barras normalizadas y entradas inválidas dan `INVALID_ARGUMENT` sin lanzar. Contrato: `page.contract.spec.js:35-47` (fixture real) y `:49-69` (ejemplo documentado de conflict). Código: `api_client.js:164-198`. |
| CA-18 | Cumple | `i18n.test.mjs:35-43`, **ejecutada aquí** ✔ (texto propio distinto del 502 en es, en y es_AR). `error_messages.spec.js:83-86` (clave propia; Karma, verificación externa). |

## Hallazgos del ciclo 1
| # del ciclo 1 | Rol | Estado | Evidencia |
| --- | --- | --- | --- |
| 1 (ADR-0001 sin D8) | Validador | Corregido | D8 en la §11 (`FND-002:237`) y ADR-0001 autorizado en la §3 (`:86`); el texto del ADR cita D8. |
| 2 (fixture batch-delete fuera de §3) | Validador | Corregido | D10 (`FND-002:238`) y §3 (`:87`). |
| 3 (E2E CA-14 laxo) | Validador | Corregido | `tests/e2e/api-core.e2e.mjs:4-18`: 302 y `location` exacto con el token, sin la alternativa `#/access/login`. Ejecución: Harold la declara en verde; CI `e2e` en `pending`. |
| 4 (CA-3 solo por tamaño, acepta 404) | Validador | Corregido | `proxy.test.mjs:90-121`: estado 200, `size` y SHA-256 iguales, también en *chunked*. El mock registra el sha256 (`server.mjs:60`). |
| 5 (título apiV1 sin aserción) | Validador | Corregido | `api_client.spec.js:309-320`: comprueba `c.apiV1 === true` en las peticiones de ApiClient y `false` en las legacy. |
| 6 (CA-17 sin ids ni orden) | Validador | Corregido | `api_client.spec.js:352-357`: `sentIds`, `results` en orden, y `deleted` y `conflicts` con sus ids. |
| 7 (fixture audit-logs con `number`) | Validador | Diferido/aceptado (D11) | §11 `FND-002:239`. |
| 8 (legacy-satellizer no idéntico) | Validador | Diferido/aceptado (D12) | §11 `FND-002:240`. |
| 9 (`SDD_TEST_AGENT_*` en .env.example) | Validador | Corregido (regularizado) | D10 autoriza las variables (`FND-002:238`); siguen vacías. |
| H-1 (`PASSWORD_POLICY_VIOLATION`) | Contendiente | Diferido/aceptado (D13) | Nota en la §9 de ACC-002. |
| H-2 (`Bearer undefined`) | Contendiente | Diferido/aceptado (D13); la parte del mock está corregida | El interceptor pasa a ACC-001 (nota obligatoria en su §9). El mock da 401 (`server.mjs:86-91`, prueba `proxy.test.mjs:80-88`), reproducido en proceso. |
| H-3 (timer y 504 tras aborto) | Contendiente | Corregido | `proxy.js:155-165` y `:34`. Pruebas `proxy.test.mjs:373-396`, ✔ aquí. |
| H-4 (XFF falseable; URL o PEM tumban el servidor) | Contendiente | Corregido | `proxy.js:99-102` y `:53-81`. Pruebas `:451-464` y `:523-553`, ✔ aquí. |
| H-5 (batchDelete: parcial, barras, null) | Contendiente | Corregido | `api_client.js:164-198`. Pruebas `api_client.spec.js:382-418` (Karma, verificación externa). |
| H-6 (listAll `truncated:false` al recortar) | Contendiente | Corregido | `api_client.js:110`. Prueba `api_client.spec.js:202-216`. |
| H-7 (runBulk: concurrencia ≤0; Error como NETWORK_ERROR) | Contendiente | Corregido | `api_client.js:126-127` y `api_error.js:58-61`. Pruebas `api_client.spec.js:253-297`. |
| H-8 (mensajes con huecos; Retry-After en fecha; params) | Contendiente | Corregido | `error_messages.js:21-22,28-49,59`, `errors.fallback.*` en los 3 diccionarios y `api_error.js:43-53`. Pruebas: `error_messages.spec.js:42-58`, `api_client.spec.js:82-93` e `i18n.test.mjs:23-33` (✔ aquí). |
| H-9 (timeout negativo, `plan/`, fuga en 502, TE) | Contendiente | Corregido | `proxy.js:44-47,40,151,103`. Pruebas `proxy.test.mjs:431-449,483-521`, ✔ aquí. |
| H-10 (BOM, código vacío, `/api/v1` repetido, lanzamiento síncrono, arreglo plano, fieldErrors) | Contendiente | Corregido | `api_error.js:32-40,65`, `api_client.js:11-32,51-55` y `error_messages.js:78`. Pruebas: `api_client.spec.js:25-36,73-80,139-145` y `error_messages.spec.js:68-71`. |
| H-11 (token repetido o barra final; page del mock) | Contendiente | Corregido | `app.js:19-28` y `store.mjs:55-57`. Pruebas `proxy.test.mjs:275-292` (socket, verificación externa) y `:320-335` (✔ aquí). |
| H-1 (timer tras aborto) | Calidad-seguridad | Corregido | Igual que H-3 del contendiente. |
| H-2 (`npm audit --omit=dev`) | Calidad-seguridad | Diferido/aceptado (D13) | Nota en la §9 de HAR-002. |
| H-3 (`transfer-encoding` reenviado) | Calidad-seguridad | Corregido | `proxy.js:103`. Prueba `proxy.test.mjs:483-491`, ✔ aquí. |
| H-4 (detalle interno en 502) | Calidad-seguridad | Corregido | `proxy.js:150-152`. Prueba `:431-449`, ✔ aquí. |
| H-5 (timeouts negativos) | Calidad-seguridad | Corregido | `proxy.js:44-47`. Prueba `:493-521`, ✔ aquí. |
| H-6 (prototipo en sort/overrides; concurrencia −1) | Calidad-seguridad | Corregido | `api_client.js:71` y `error_messages.js:24-26,56`. Pruebas `api_client.spec.js:163-170,253-279` y `error_messages.spec.js:60-66`. |
| H-7 (brechas de pruebas) | Calidad-seguridad | Parcial: (1)-(3) corregidos; (4)-(5) **no corregidos** | (1) apiV1 en `:309-320`; (2) 201 en `:103-123`; (3) E2E estricto. (4) Las líneas legacy de `authResponseInterceptor.js` siguen sin cubrir y (5) `server.js`, `gulpfile.js` y `legacy-satellizer.js` siguen sin instrumentar. Ambas son heredadas y ninguna decisión de la §11 las nombra (ver N-3). |
| H-8 (deuda heredada: lint, console.dir, config) | Calidad-seguridad | Diferido/aceptado (D12) | §11 `FND-002:240`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| N-1 | Media | Evidencia (AGENTS.md §1.1 y §4; validar-spec: «cita la CI del commit evaluado») | `evidencia/FND-002/2026-11-30-ci-fd16ef28.md:10,13` | Abrir el archivo: `test-and-coverage pending` y `e2e pending`. | La CI registrada no demuestra que pasen Karma (CA-6 a CA-9, CA-11 a CA-13, CA-16, CA-17), las pruebas de servidor con sockets (CA-2 a CA-5 y CA-14 por red) ni el E2E (CA-2, CA-14) en `fd16ef28`. Hoy solo los respalda la declaración externa de Harold Avenia («CI en verde»). Hay que volver a capturar la evidencia de CI con los jobs terminados en `pass` antes del merge. |
| N-2 | Baja | RF-8 (observación) | `error_messages.js:11-19` y `api_client.js:13,19,167,171` | `ErrorMessages.resolve(ApiError.client('INVALID_PATH'))` da `errors.status.400`, y `UNEXPECTED_ERROR` da `errors.unknown`. | Los errores locales del cliente (`INVALID_PATH`, `INVALID_ARGUMENT`) se muestran como «Solicitud no válida.», sin texto propio. Son errores de programación, no del usuario, así que el impacto es bajo. |
| N-3 | Baja | Seguimiento del ciclo 1 (calidad-seguridad H-7 (4)-(5)) | `authResponseInterceptor.js` (líneas legacy) y `server/server.js` | Revisar la §11: D12 y D13 no nombran estas brechas de cobertura. | Brecha heredada sin decisión registrada. Conviene anotarla en la §11 (diferida a ACC-001/CIE-001) o cubrirla. |
| N-4 | Observación | Robustez fuera de los CA | `api_client.js:128` | `ApiClient.runBulk(null, fn)` lanza un TypeError síncrono (`ids.slice`). | Es incoherente con el patrón «rechaza, no lanza» que se aplicó a `request`, `page` y `batchDelete`. Ningún CA lo exige. |
| N-5 | Observación | Seguridad operativa | `proxy.js:70` | El log del servidor incluye la ruta del PEM cuando falla. | Solo va al log del servidor; la respuesta 503 no la expone (`proxy.test.mjs:546`). Es aceptable. |

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git branch --show-current; git status --short; git diff fd16ef28..HEAD --stat; git log --oneline angularjs-main..HEAD -> exit 0 (HEAD c6531880…; fd16ef28..HEAD = solo 2026-11-30-ci-fd16ef28.md; árbol limpio)
git diff angularjs-main...HEAD -- tests/server/* | master/i18n tests/tools/i18n.test.mjs tests/mock-api tests/e2e tests/integration .env.example docs server/app.js | specs/... tests/fixtures -> exit 0 (36 archivos, todos en la §3 o autorizados por D8/D9/D10/D13; las notas de ACC-001, ACC-002 y HAR-002 solo tocan la §9)
npm run test:server -> exit 1 (pasan CA-1, CA-15 por defecto, CA-7 del mock, las 10 de «robustez del proxy (en proceso, sin sockets)» y 2 de TLS; 15 fallan con connect EACCES 127.0.0.1 (sandbox); el bloque HTTPS se omite por falta de openssl)
node --test --test-name-pattern="sin BACKEND_URL responde 503" tests/server/proxy.test.mjs -> exit 1 (causa: connect EACCES 127.0.0.1)
node --test --test-name-pattern="sin sockets|cliente se va|…|Bearer undefined" tests/server/proxy.test.mjs -> exit 1 (12 pass; 1 fail EACCES: la prueba de Bearer undefined con socket)
node .\.val-bearer.mjs (script temporal en proceso contra createMockApi, sin sockets; borrado justo después) -> exit 0 (Bearer undefined/null/vacío/bearer undefined/sin cabecera → 401; Bearer tok123 → 200)
node --test --test-reporter=spec tests/tools/i18n.test.mjs tests/server/legacy-urls.test.mjs -> exit 0 (5/5: FND-002 CA-1, CA-10 ×2, CA-18 y FND-005 CA-1)
node tools/specs.mjs lint FND-002 -> exit 0 (DoR PASS)
node tools/specs.mjs dod FND-002 -> exit 1 (18/18 CA etiquetados, sin pruebas enfocadas ni omitidas, §10 completa, legacy-scan 0; solo faltan los informes de validador, contendiente y calidad-seguridad del ciclo 2)
node tools/specs.mjs legacy-scan --id FND-002 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node <npx-cache>/eslint/bin/eslint.js --version -> v10.15.0
node <npx-cache>/eslint/bin/eslint.js -f json -o %TEMP%\val-fnd002\eslint.json <16 JS/MJS del diff> -> exit 0
node tools/lint-diff.mjs --report %TEMP%\val-fnd002\eslint.json --base angularjs-main -> exit 0 (0 problemas en líneas cambiadas; 0 heredados)
npm test -> exit 1 (62 tests: 57 pass; las 5 que fallan son FND-001 de tests/tools/mock-api.test.mjs con sockets, EACCES del sandbox)
git status --short -> exit 0 (sin cambios)
```

## Limitaciones y no verificado
- **No ejecutado en el sandbox** (no se pidió `BypassSandbox`): Karma unit e integration (ChromeHeadless), las pruebas de servidor con sockets (`EACCES`), `test:e2e`, `test:api`, `coverage:*`/`coverage:diff`, `npm audit` y gitleaks.
- **La CI registrada de `fd16ef28` no cubre esas suites:** `test-and-coverage` y `e2e` están en `pending` (N-1). Lo que sí figura en `pass` es `config`, `gitleaks`, `validate`, `npm-audit`, `pr-size` y `lint`; `codeql` y `dependency-review` aparecen como `skipping`.
- **Verificación externa declarada por Harold Avenia** (fuera del sandbox, commits del ciclo 2): `npm test`, `test:unit --spec FND-002`, `test:integration`, `test:server` (incluida la prueba de 1 MB), `test:e2e` (incluido CA-14 estricto), `coverage:diff` al 100 % (130/130) y «CI en verde». El validador no la reprodujo. Es la única base de los CA marcados «verificación externa».
- No se reprodujeron las sondas contra el backend real (CA-7, CA-13, CA-16). El caso `conflict` de CA-17 sigue validándose con el ejemplo documentado (migration-guide §7), sin fixture real.
- Historia sin interfaz (Maqueta «—»): no aplica recorrer la pantalla ni tomar capturas.
- Se creó y borró en el acto un script temporal (`.val-bearer.mjs`) en la raíz del worktree para reproducir en proceso el 401 de `Bearer undefined`. `git status` queda limpio. No se modificó ningún archivo versionado y no se leyó ni imprimió `.env`.
