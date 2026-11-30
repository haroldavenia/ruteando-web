# FND-002: Capa de API: configuración, proxy same-origin, ApiClient y errores

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f0-fundaciones` |
| Clave anterior | F0-02 · `API-CORE` |
| Depende de | FND-001 |
| Issue | #80 |
| Rama | `feat/80-api-core` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | — |
| Maqueta | — |
| ADR relacionados | ADR-0002, ADR-0004 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Una sola puerta al backend `/api/v1`: base relativa, proxy Express hacia `BACKEND_URL`, `ApiClient` con páginas, errores tipados, `listAll` y `runBulk`, y mensajes de error i18n por código.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | URLs absolutas `http://hanoit:9000/hanoit/api/v1` y host v2 hardcoded en osrmHttp | `custom/config/constant.js; modules/services/osrmHttp.js` | Cambia: base relativa `/api/v1` |
| L2 | Errores mostrados como `{error, error_description}` o `{message}` con `message.show` | `modules/services/message.js y controladores` | Cambia: `ApiError` + `ErrorMessages.for()` |
| L3 | `authResponseInterceptor` redirige a login si `error: invalid_token` | `modules/services/authResponseInterceptor.js` | Cambia: lo sustituye ACC-001 (401 + refresh) |
| L4 | server.js: ejemplo Satellizer con MongoDB y `/auth/*` social, sirve estáticos | `server/server.js` | Cambia: añade proxy `/api/v1`; lo social se retira en CIE-001 |
| L5 | Listas paginadas en cliente (`paginations.itemsPerPage=10`) | `custom/*/*_controller.js` | Cambia: utilidades de página de servidor `ApiClient.page` |
| L6 | Borrado múltiple `DELETE ?ids=` | `*_http.js `deleteIds`` | Cambia: `ApiClient.runBulk` (N peticiones, concurrencia 4, informe) |
| L7 | Las bases legacy (`/oauth`, `/hanoit/**`, `/singup`…) responden 403, sin periodo de convivencia | `migration-guide §16` | Cambia: corte total; un 403 de esas rutas indica código sin migrar |

### Contrato `/api/v1`

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| * | `/api/v1/**` | — | Page `{content,totalElements,totalPages,page,size}` o arreglo | Formato `{error,message,timestamp,path,details}`; 429 `Retry-After` | `get__places.json, get__audit-logs.json` |

Reglas transversales: `docs/contracts/api-v1-catalog.md` · fuente canónica: `docs/contracts/source/migration-guide.md`.

## 2. Historia de usuario

Como desarrollador del frontend, quiero una sola puerta al backend `/api/v1` con errores tipados, paginación y proxy del mismo origen, para migrar cada módulo sin repetir URL, manejo de errores ni CORS.

## 3. Alcance

**Incluye**

- ADR-F001 y ADR-F002; `apiConfig`; `ApiClient`; `ApiError`; `ErrorMessages`; proxy `/api/v1/**` en server.js con timeout, sin `Origin`, `X-Api-Key` opcional; manejo 502/503/504.

**Excluye (no tocar)**

- Autenticación (ACC-001) más allá de dejar el hueco del interceptor; servicios por entidad.
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (lista inicial; el orquestador la confirma antes de `Lista` y registra cambios en la sección 11)

- `.env.example`
- `master/i18n/{es,en,es_AR}.json`
- `master/gulpfile.js` (tarea i18n)
- `master/js/modules/services/api_config.js`
- `master/js/modules/services/api_client.js`
- `master/js/modules/services/api_error.js`
- `master/js/modules/services/error_messages.js`
- `master/js/modules/services/authResponseInterceptor.js`
- `server/app.js`
- `server/proxy.js`
- `server/server.js`
- `server/legacy-satellizer.js` (movido sin cambios)
- `tests/helpers/sources.json`
- `tests/unit/api-core/**`
- `tests/integration/api-core/**`
- `tests/server/**`
- `tests/e2e/api-core.e2e.mjs`
- `tests/api/api-core.api.test.mjs`
- `tests/tools/i18n.test.mjs`
- `docs/architecture/adr/0002-proxy-mismo-origen.md`
- `docs/architecture/adr/0004-capa-api-y-sesion.md`
- `tests/mock-api/server.mjs`
- `tests/mock-api/store.mjs`
- `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-002/**`
- `docs/contracts/known-backend-defects.md` (D9: solo 180 s → 240 s en la línea 20)
- `specs/migracion-api-v1/f4-jornadas/JOR-001-journey-plan.md` (D9: solo 180 s → 240 s en la línea 164 y su fila de la §11)
- `docs/architecture/adr/0001-github-flow-y-rama-base.md` (D8)
- `tests/fixtures/api-v1/post__places__batch-delete.json` (D10)
- `specs/migracion-api-v1/f1-acceso/ACC-001-auth-session.md`, `specs/migracion-api-v1/f1-acceso/ACC-002-auth-register.md`, `specs/fabrica-agentica/f1-arnes/HAR-002-arnes-evidencia-sin-omisiones.md` (D13: solo la nota diferida de la §9)

## 4. Requisitos

**Funcionales**

- **RF-1** — Exponer `apiConfig.baseUrl = '/api/v1'` y eliminar URLs absolutas del front
- **RF-2** — Reenviar `/api/v1/**` desde server.js a `BACKEND_URL` en streaming, quitando `Origin`, añadiendo `X-Api-Key` si existe y con `BACKEND_TIMEOUT_MS`
- **RF-3** — Responder 503 si `BACKEND_URL` no está definido, 502 si el backend cae y 504 si excede el tiempo
- **RF-4** — Ofrecer `ApiClient.get/post/put/patch/del` que resuelvan con el cuerpo y rechacen con `ApiError`
- **RF-5** — Normalizar páginas (`page` o `number`) a `{items,total,page,size,totalPages}`
- **RF-6** — Recorrer páginas con `listAll(path,{pageSize,max})` avisando si se alcanza el tope
- **RF-7** — Ejecutar operaciones por lote con `runBulk(ids, fn, {concurrency})` devolviendo éxitos y fallos con su error
- **RF-8** — Traducir errores a mensajes por código del backend, luego por estado, con overrides por pantalla, en es/en/es_AR
- **RF-9** — Tratar 201/202/204 sin cuerpo como éxito
- **RF-10** — Enviar `sort=campo,asc|desc` en los seis listados paginados (lista blanca por recurso) y tratar 400 `BAD_REQUEST` de un campo no permitido
- **RF-11** — Redirigir en `server.js` las rutas sin `#` de los correos (`/verify-email?token=`, `/reset-password?token=`) a las rutas de la SPA, conservando el token
- **RF-12** — Aplicar a `POST /api/v1/journeys/plan` un timeout propio del proxy (`BACKEND_PLAN_TIMEOUT_MS`, 240 000 por defecto) distinto del general
- **RF-13** — Ofrecer `ApiClient.batchDelete(recurso, ids)` sobre `POST /{recurso}/batch-delete` en lotes de 100, con resultado unificado `{deleted, notFound, conflicts, results}`

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `es_AR`.
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado el build, Cuando busco `hanoit:9000|app.ruteando.co` en master/js, Entonces no hay coincidencias fuera de módulos aún no migrados registrados en legacy-scan
- **CA-2** (RF-2) — Dado `BACKEND_URL` apuntando a mock-api, Cuando el navegador hace `GET /api/v1/places`, Entonces el mock recibe la petición sin cabecera `Origin` y con `X-Api-Key` si `BACKEND_API_KEY` está definida
- **CA-3** (RF-2) — Dado un multipart de 1 MB a `/api/v1/packages/upload`, Cuando pasa por el proxy, Entonces llega íntegro al mock (streaming)
- **CA-4** (RF-3) — Dado `BACKEND_URL` vacío, Cuando pido `/api/v1/places`, Entonces el proxy responde 503 JSON `{error:'SERVICE_UNAVAILABLE'}`
- **CA-5** (RF-3) — Dado un backend que tarda más que `BACKEND_TIMEOUT_MS`, Cuando pido, Entonces el proxy responde 504
- **CA-6** (RF-4) — Dado un 404 `{error:'NOT_FOUND',message:'x'}`, Cuando `ApiClient.get` falla, Entonces rechaza con `ApiError{status:404, code:'NOT_FOUND'}`
- **CA-7** (RF-5) — Dado `get__audit-logs.json` (usa `number`), Cuando paso por `ApiClient.page`, Entonces obtengo `page` igual a `number` y `items` con la longitud de `content`
- **CA-8** (RF-6) — Dado 3 páginas de 100 y `max=250`, Cuando `listAll`, Entonces devuelve 250 elementos y `truncated:true`
- **CA-9** (RF-7) — Dado 5 ids y fallo 409 en el 3.º, Cuando `runBulk` con concurrencia 4, Entonces `ok` tiene 4, `failed` 1 con su `ApiError` y nunca hay más de 4 en vuelo
- **CA-10** (RF-8) — Dado `ApiError{status:429, code:'RATE_LIMIT_EXCEEDED', retryAfter:30}`, Cuando `ErrorMessages.for`, Entonces devuelve el texto i18n con 30 segundos
- **CA-11** (RF-8) — Dado `ApiError{status:409, code:'CONFLICT'}` y override `{CONFLICT:'places.errors.duplicate'}`, Cuando `ErrorMessages.for`, Entonces usa el override
- **CA-12** (RF-9) — Dado `DELETE` con 204 sin cuerpo, Cuando `ApiClient.del`, Entonces resuelve sin error
- **CA-13** (RF-10) — Dado `ApiClient.page('/packages', {sort:'createdAt,desc'})`, Entonces la URL lleva `sort=createdAt,desc`; dado un campo fuera de la lista blanca de `endpoints.md`, Entonces el servicio lo rechaza antes de enviar
- **CA-14** (RF-11) — Dado `GET /verify-email?token=abc`, Entonces 302 a `/#/access/verify?token=abc`; dado `GET /reset-password?token=xyz`, Entonces 302 a `/#/access/reset?token=xyz`
- **CA-15** (RF-12) — Dado un plan simulado de 90 s, Entonces el proxy no corta; dado otra ruta de 90 s, Entonces responde 504 con el timeout general
- **CA-16** (RF-4) — Dado 401 o 403 de seguridad, Entonces el cuerpo JSON `{error:'UNAUTHORIZED'|'FORBIDDEN',…}` se lee como `ApiError` con su código (ya no texto)
- **CA-17** (RF-13) — Dado 150 ids y respuestas con `deleted`, `not_found` y `conflict`, Cuando `batchDelete("places", ids)`, Entonces 2 peticiones (100 y 50) en orden, `deleted`/`notFound` con sus ids y `conflicts[].error` como `ApiError{status:409, code:"CONFLICT", details}`; un 422 de un lote rechaza con `ApiError`
- **CA-18** (RF-8) — Dado `ApiError{status:502, code:"OTP_DELIVERY_FAILED"}`, Entonces `ErrorMessages.for` devuelve el texto propio (no el genérico de 502) en es, en y es_AR

## 6. Diseño y restricciones técnicas

Implementado (ver §11, decisiones D3 a D5):

- Cliente: `master/js/modules/services/api_config.js`, `api_client.js` (`get/post/put/patch/del`, `page`, `listAll`, `runBulk`, `batchDelete`), `api_error.js`, `error_messages.js`; `authResponseInterceptor.js` deja el hueco para ACC-001.
- Servidor: `server/app.js` (redirecciones de correo y montaje del proxy), `server/proxy.js` (proxy con `http`/`https` nativos, streaming, sin `Origin`, `X-Api-Key` opcional, `BACKEND_TIMEOUT_MS` general y `BACKEND_PLAN_TIMEOUT_MS` = 240 000 ms para `POST /journeys/plan` (D7), 502/503/504), `server/server.js` (arranque; Satellizer/MongoDB solo con `LEGACY_SATELLIZER=1` en `server/legacy-satellizer.js`).
- i18n: diccionarios versionados en `master/i18n/{es,en,es_AR}.json`, copiados a `app/i18n` por la tarea Gulp `i18n`.
- Estados de listado: directiva `rw-list-state` (FND-005), no `list-state.jade`.
- Pruebas: `tests/unit/api-core/*.spec.js`, `tests/integration/api-core/page.contract.spec.js`, `tests/server/proxy.test.mjs` (node:test sobre mock-api), `tests/e2e/api-core.e2e.mjs`, `tests/api/api-core.api.test.mjs` (sondas contra el backend real), `tests/tools/i18n.test.mjs`.

**Pantallas y flujos.** Transversal: todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`) mediante `rw-list-state`.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[FND-002 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-2 | CA-2 | e2e | `tests/e2e/api-core.e2e.mjs` |
| T-3 | CA-2 | servidor | `tests/server/proxy.test.mjs` |
| T-4 | CA-2 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-5 | CA-3 | servidor | `tests/server/proxy.test.mjs` |
| T-6 | CA-4 | servidor | `tests/server/proxy.test.mjs` |
| T-7 | CA-5 | servidor | `tests/server/proxy.test.mjs` |
| T-8 | CA-6 | contrato | `tests/integration/api-core/page.contract.spec.js` |
| T-9 | CA-6 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-10 | CA-7 | sonda API | `tests/api/api-core.api.test.mjs` |
| T-11 | CA-7 | contrato | `tests/integration/api-core/page.contract.spec.js` |
| T-12 | CA-7 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-13 | CA-8 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-14 | CA-9 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-15 | CA-10 | arnés | `tests/tools/i18n.test.mjs` |
| T-16 | CA-10 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-17 | CA-10 | unitaria | `tests/unit/api-core/error_messages.spec.js` |
| T-18 | CA-11 | unitaria | `tests/unit/api-core/error_messages.spec.js` |
| T-19 | CA-12 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-20 | CA-13 | sonda API | `tests/api/api-core.api.test.mjs` |
| T-21 | CA-13 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-22 | CA-14 | e2e | `tests/e2e/api-core.e2e.mjs` |
| T-23 | CA-14 | servidor | `tests/server/proxy.test.mjs` |
| T-24 | CA-15 | servidor | `tests/server/proxy.test.mjs` |
| T-25 | CA-16 | sonda API | `tests/api/api-core.api.test.mjs` |
| T-26 | CA-16 | unitaria | `tests/unit/api-core/api_client.spec.js` |
| T-27 | CA-16 | unitaria | `tests/unit/api-core/auth_response_interceptor.spec.js` |
| T-28 | CA-17 | unitaria | Prueba `[FND-002 CA-17]` en `tests/unit/api-core/` |
| T-29 | CA-17 | contrato | Prueba `[FND-002 CA-17]` en `tests/integration/api-core/` |
| T-30 | CA-18 | unitaria | Prueba `[FND-002 CA-18]` en `tests/unit/api-core/` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Pruebas (hallazgo de calidad-seguridad de FND-001, 2026-11-25): en `tests/server/proxy.test.mjs` los servidores locales se cierran después de `await fetch(...)` sin `try/finally`; si `fetch` falla, el proceso queda colgado. Corregir al tocar esas pruebas.

- Dependencias: FND-001.
- Regularización: el código se integró en `angularjs-main` antes de aprobar la spec (commits `e72f50a7` y `c78fed16`, sin PR). Falta: revisión independiente (validador, contendiente, calidad-seguridad), fixture real de `post__places__batch-delete` (hoy es el ejemplo documentado) ejecución de `npm run test:api` contra el backend real, y ajuste de D7 en el código: valor por defecto de `server/proxy.js`, `.env.example` y ADR-0002 de 180 000 a 240 000 ms, con prueba del valor por defecto.
- Riesgos: El servidor actual depende de MongoDB para Satellizer: arrancar sin Mongo debe seguir funcionando (proxy y estáticos no dependen de Mongo).
- Pregunta resuelta (antes bloqueante; ver §11, decisión D2): `app/` está en `.gitignore` y los diccionarios de runtime viven en `app/i18n/*.json` (no versionados). ¿Se mueven a `master/i18n/` y Gulp los copia? → Decisión propuesta: Sí: mover a `master/i18n/`, tarea de Gulp `i18n`, y versionarlos antes de que las specs añadan claves
- Pregunta no bloqueante: Timeout de planificación → Resuelta (§11, D7): 240 000 ms (`BACKEND_PLAN_TIMEOUT_MS`), configurable
- Pregunta no bloqueante: ¿CORS o proxy? → Decisión propuesta: Resuelta (E4): proxy del mismo origen; el backend no amplía CORS

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/api-core/api_client.spec.js`, `tests/server/legacy-urls.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `c3fadcc0`, `9087b12d` (ciclo 2), `0a016714` (cierre) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-27-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-2 | `tests/e2e/api-core.e2e.mjs`, `tests/server/proxy.test.mjs`, `tests/unit/api-core/api_client.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `0a525242`, `9087b12d` (ciclo 2), `82ba859c` (cierre) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-3 | `tests/server/proxy.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `0a525242` (ciclo 2), `82ba859c` (cierre) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-4 | `tests/server/proxy.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `0a525242` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-5 | `tests/server/proxy.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `67cdb196`, `0a525242` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-27-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-6 | `tests/integration/api-core/page.contract.spec.js`, `tests/unit/api-core/api_client.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `91b6c8e7`, `9087b12d` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-7 | `tests/api/api-core.api.test.mjs`, `tests/integration/api-core/page.contract.spec.js`, `tests/unit/api-core/api_client.spec.js`, `tests/server/proxy.test.mjs` (mock) | `e72f50a7`, `c78fed16` (antes del flujo), `0a525242`, `9087b12d` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-8 | `tests/unit/api-core/api_client.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `9087b12d` (ciclo 2), `0a016714` (cierre) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-9 | `tests/unit/api-core/api_client.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `91b6c8e7`, `9087b12d` (ciclo 2), `0a016714` (cierre) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-10 | `tests/tools/i18n.test.mjs`, `tests/unit/api-core/api_client.spec.js`, `tests/unit/api-core/error_messages.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `91b6c8e7`, `9087b12d` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-11 | `tests/unit/api-core/error_messages.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `91b6c8e7` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-12 | `tests/unit/api-core/api_client.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `9087b12d` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-13 | `tests/api/api-core.api.test.mjs`, `tests/unit/api-core/api_client.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo), `9087b12d` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-14 | `tests/e2e/api-core.e2e.mjs`, `tests/server/proxy.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `0a525242`, `4144667f` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-15 | `tests/server/proxy.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `41413e07` (D7), `f04bfeb2` (D9), `0a525242` (ciclo 2) | `evidencia/FND-002/2026-11-20-implementador.md`, `evidencia/FND-002/2026-11-27-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-16 | `tests/api/api-core.api.test.mjs`, `tests/unit/api-core/api_client.spec.js`, `tests/unit/api-core/auth_response_interceptor.spec.js` | `e72f50a7`, `c78fed16` (antes del flujo; se completa al cerrar) | `evidencia/FND-002/2026-11-20-implementador.md` |
| CA-17 | `tests/unit/api-core/api_client.spec.js`, `tests/integration/api-core/page.contract.spec.js`, `tests/server/proxy.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `823a8929` (fixture real), `860abdee`, `9087b12d` (ciclo 2), `82ba859c` (cierre) | `evidencia/FND-002/2026-11-23-implementador.md`, `evidencia/FND-002/2026-11-27-implementador.md`, `evidencia/FND-002/2026-11-28-implementador.md` |
| CA-18 | `tests/unit/api-core/error_messages.spec.js`, `tests/tools/i18n.test.mjs` | `e72f50a7`, `c78fed16` (antes del flujo), `c3fadcc0` | `evidencia/FND-002/2026-11-23-implementador.md`, `evidencia/FND-002/2026-11-27-implementador.md` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §1, 16); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-19 | v3: respuesta del backend 2026-11-19 (E3, E4, B8, C1, D1, D11) | Documentación del backend | — |
| 2026-11-20 | v4: formato de la plantilla harness-engineering | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-20 | **[D1]** Implementación propuesta de F0 a petición del usuario (alcance «Arnés + F0 implementado»), antes de la aprobación formal de la spec: los gates G0 (Lista) y G5 (merge) siguen pendientes de una persona. | Pedido explícito del usuario 2026-11-20 | Harold Avenia (2026-11-27) |
| 2026-11-20 | **[D2]** Resuelta la pregunta bloqueante de i18n: diccionarios versionados en `master/i18n/*.json` y tarea Gulp `i18n` que los copia a `app/i18n`; se autoriza `master/gulpfile.js`. | Decisión propuesta de la propia spec | Harold Avenia (2026-11-27) |
| 2026-11-20 | **[D3]** Proxy con `http`/`https` nativos (`server/proxy.js`) en lugar de `http-proxy-middleware`: sin dependencia nueva y con control de timeouts por ruta. El ejemplo Satellizer/MongoDB se mueve sin cambios a `server/legacy-satellizer.js` (solo con `LEGACY_SATELLIZER=1`). | server.js dependía de MongoDB y servía la build de Angular 21 | Harold Avenia (2026-11-27) |
| 2026-11-20 | **[D4]** Las pruebas de CA-2…CA-5 y CA-14/15 se hacen como pruebas de servidor (`tests/server/proxy.test.mjs`, node:test sobre mock-api) más E2E de navegador para CA-2 y CA-14. | Más rápidas y deterministas que E2E | Harold Avenia (2026-11-27) |
| 2026-11-20 | **[D5]** `list-state.jade` se sustituye por la directiva `rw-list-state` de FND-005. | Un único componente de estados | Harold Avenia (2026-11-27) |
| 2026-11-23 | **[D6]** `batchDelete` (M1) y código `OTP_DELIVERY_FAILED` en `ErrorMessages` | migration-guide §7, §15 | Harold Avenia (2026-11-27) |
| 2026-11-27 | **[D7]** Timeout de planificación del proxy: 240 000 ms (`BACKEND_PLAN_TIMEOUT_MS`). RF-12 pasa de 180 000 a 240 000; el código (`server/proxy.js`, `.env.example`) y ADR-0002 se ajustan en la implementación. | Margen para planes grandes; la §9 proponía 60 s y el código usaba 180 s | Harold Avenia (2026-11-27) |
| 2026-11-27 | Regularización: §6 y §10 alineadas con lo implementado; la historia pasa por las puertas G0–G7 sobre el código ya integrado. | El código entró en la base sin PR (`e72f50a7`, `c78fed16`) | — |
| 2026-11-27 | Estado → Lista | — | Harold Avenia |
| 2026-11-27 | **[D9]** Alcance: se autorizan `docs/contracts/known-backend-defects.md` y `specs/migracion-api-v1/f4-jornadas/JOR-001-journey-plan.md` solo para cambiar el timeout síncrono de planificación de 180 s a 240 s (`known-backend-defects.md:20`, `JOR-001:164`), coherente con D7. | Esos documentos seguían citando 180 s tras D7 (informe del implementador 2026-11-27) | Harold Avenia (2026-11-27) |
| 2026-11-27 | **[D8]** ADR-0001 aceptado: `angularjs-main` es la rama base. Se autoriza `docs/architecture/adr/0001-github-flow-y-rama-base.md` (§3). | Regularización de FND-002 (commit `fad0b347`); hallazgo 1 del validador, ciclo 1 | Harold Avenia (2026-11-27) |
| 2026-11-28 | **[D10]** Alcance: se autorizan `tests/fixtures/api-v1/post__places__batch-delete.json` (fixture real, commit `823a8929`) y las variables `SDD_TEST_AGENT_*` de `.env.example`. | Hallazgos 2 y 9 del validador, ciclo 1 | Harold Avenia (2026-11-28) |
| 2026-11-28 | **[D11]** El backend real usa `page` (lo comprueba la sonda de CA-7); el fixture `get__audit-logs.json` con `number` se mantiene para probar la otra forma de RF-5. | Hallazgo 7 del validador, ciclo 1 | Harold Avenia (2026-11-28) |
| 2026-11-28 | **[D12]** La deuda heredada (`server/legacy-satellizer.js` no idéntico al original, errores de ESLint fuera del diff, `console.dir` con datos) se retira en CIE-001. | Hallazgo 8 del validador y H-8 de calidad-seguridad, ciclo 1 | Harold Avenia (2026-11-28) |
| 2026-11-28 | **[D13]** Alcance: se autoriza la §9 de ACC-001, ACC-002 y HAR-002 solo para registrar notas diferidas: ACC-001 (obligatoria) sin sesión no se envía `Authorization: Bearer undefined` (contendiente H-2); ACC-002 texto propio para `PASSWORD_POLICY_VIOLATION` (contendiente H-1); HAR-002 `npm audit` en CI sin `--omit=dev` y bloqueante (calidad-seguridad H-2). | Hallazgos del ciclo 1 fuera de la §3 | Harold Avenia (2026-11-28) |
| 2026-11-30 | **[D14]** `INVALID_PATH` e `INVALID_ARGUMENT` (errores locales del cliente) no tienen texto propio: FND-002 da el mecanismo (caen al texto por estado) y el texto específico lo añade la historia cuya pantalla lo muestre. | Hallazgo N-2 del validador, ciclo 2 | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D15]** Cobertura de código legacy: `authResponseInterceptor.js` lo sustituye ACC-001 (L3); `server/legacy-satellizer.js` se retira en CIE-001; `server/server.js` es solo arranque (la lógica está en `server/app.js` y `server/proxy.js`, al 100 %); `master/gulpfile.js` queda excluido de `coverage:diff` por configuración. | H-7 (4)-(5) de calidad-seguridad (ciclo 1) y N-3 del validador / H-5 de calidad-seguridad (ciclo 2) | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D16]** En `evidencia/FND-002/2026-11-30-validador.md`, bajo «## Veredicto», `**PASS WITH GAPS**` pasa a `PASS WITH GAPS`: solo cambia el formato, no el veredicto, para que `node tools/specs.mjs dod` lo lea. Que `dod` acepte la negrita queda como nota en HAR-002 §9. | `dod FND-002` daba «veredicto de validador: sin veredicto» | Harold Avenia (2026-11-30) |
| 2026-11-30 | Estado → Hecha | — | Harold Avenia |
