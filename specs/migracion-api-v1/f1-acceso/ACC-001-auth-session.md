# ACC-001: Inicio de sesión, sesión JWT, renovación y cierre

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f1-acceso` |
| Clave anterior | F1-01 · `AUTH-SESSION` |
| Depende de | FND-002, FND-005 |
| Issue | #116 |
| Rama | `feat/116-auth-session` |
| Pull Request | #117 |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` |
| Maqueta | `docs/ui/maquetas/index.html#acc-001` |
| ADR relacionados | ADR-0002, ADR-0004, ADR-0006 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Sustituir OAuth password/refresh con Basic `HANOIT-APP:123456` por login JSON con JWT, renovación transparente y cierre de sesión que revoca el refresh token.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | Login con `POST /oauth/token grant_type=password` y Basic auth | `authHttp.js; login_controller.js` | Cambia: `POST /auth/login {email,password}` |
| L2 | Guarda `access_token`/`refresh_token` en localStorage | `tokenStorage.js` | Cambia: access en memoria; refresh + expiresAt en localStorage (claves compatibles) |
| L3 | Cada listado envuelve sus cargas en `resincTknRefresh(ok, fail)` | `resincTknRefresh.js y 12 controladores` | Cambia: renovación en interceptor; controladores sin envoltorio |
| L4 | `app.home/:tknrefresh` dispara refresh desde main.js | `modules/controllers/main.js; config.js:81` | Se retira: estado `app.home` sin parámetro |
| L5 | Interceptor redirige a login si `error: invalid_token` | `authResponseInterceptor.js` | Cambia: 401 → refresh único → reintento → login con returnTo |
| L6 | Logout borra token local y va a `access.login` | `logout_controller.js` | Cambia: además `POST /auth/logout {refreshToken}` |
| L7 | Mensajes de error OAuth (`error_description`) | `login_controller.js` | Cambia: códigos INVALID_CREDENTIALS, ACCOUNT_DISABLED, EMAIL_NOT_VERIFIED, ACCOUNT_LOCKED, RATE_LIMIT_EXCEEDED |
| L8 | Dos vistas de login (login.html, login2.html con el mismo estado) | `modules/config.js:32-43` | Cambia: una sola vista `login` |

### Contrato `/api/v1`

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | `{email,password}` (email trim+minúsculas) | 200 `{accessToken,refreshToken,expiresIn,user{id,email,firstName,lastName,phone,role,tenantId,emailVerified,phoneVerified,createdAt}}` | 400 VALIDATION_ERROR/EMAIL_NOT_VERIFIED, 401 INVALID_CREDENTIALS/ACCOUNT_DISABLED, 423 ACCOUNT_LOCKED (`details.lockedUntil`), 429 (5/15 min IP+email) | `post__auth__login.json` |
| POST | `/api/v1/auth/refresh` | `{refreshToken}` | 200 `LoginResponse` con **refresh nuevo**; el usado queda revocado | 401 JSON `INVALID_TOKEN` (inexistente, revocado o ya rotado) / `TOKEN_EXPIRED` (caducado) | `post__auth__refresh.json` |
| POST | `/api/v1/auth/logout` | `{refreshToken}` | 200 `{message:'Logout exitoso'}` | 400 `VALIDATION_ERROR` (sin `refreshToken`) | `post__auth__logout.json` |

Reglas transversales: `docs/contracts/api-v1-catalog.md` · contrato verificado contra `/v3/api-docs` del backend de AWS el 2026-12-10 (D1): los tres endpoints coinciden; `LoginResponse` trae además `message`. (`source/migration-guide.md` ya no está en el repositorio.)

## 2. Historia de usuario

Como usuario del panel, quiero iniciar sesión y mantenerla viva de forma segura, para trabajar sin cortes y sin exponer credenciales del cliente.

## 3. Alcance

**Incluye**

- Pantalla de login, interceptor Bearer + renovación única ante 401 con reintento, renovación anticipada, restauración de sesión al recargar, logout, manejo de 401/400/423/429, retirada de `resincTknRefresh` y `app.home/:tknrefresh`, retirada de client_id/secret.

**Excluye (no tocar)**

- Registro, recuperación, perfil (ACC-002…ACC-004); roles y menú (ACC-005).
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (corregida en D1 con las rutas reales)

- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/pt_BR.json`, `master/i18n/es_AR.json` (copia de `es` hasta la historia de idiomas)
- `master/jade/views/pages/login.jade`
- `master/jade/views/pages/login2.jade` (se elimina)
- `master/js/custom/access/login_controller.js`
- `master/js/custom/access/logout_controller.js`
- `master/js/custom/config/constant.js`
- `master/js/modules/config.js`
- `master/js/modules/controllers/main.js`
- `master/js/modules/services/auth_session.js` (nuevo)
- `master/js/modules/services/auth_interceptor.js` (nuevo)
- `master/js/modules/services/authHttp.js`
- `master/js/modules/services/authRequestInterceptor.js`
- `master/js/modules/services/authResponseInterceptor.js`
- `master/js/modules/services/resincTknRefresh.js` (adaptador hasta CIE-001)
- `master/js/modules/services/tokenManager.js`
- `master/js/modules/services/tokenStorage.js`
- `server/sidebar-menu.json`
- `tests/helpers/sources.json`
- `tests/mock-api/server.mjs` (solo escenarios de `/auth/*`)
- `tests/api/auth-session.api.test.mjs`
- `tests/e2e/auth-session.e2e.mjs`
- `tests/integration/auth-session/**`
- `tests/unit/auth-session/**`
- `master/js/custom/journeys/journeys_form_controller.js` (solo el comentario con Basic auth; D2)
- `tests/unit/api-core/auth_response_interceptor.spec.js` (el interceptor legacy ya no trata el código OAuth; D2)
- `tests/tools/auth-session.test.mjs` (CA-14; D2)
- `tests/tools/vendor-bootstrap.test.mjs` (CA-5 de FND-006: el login ya no usa `button-loading`; D2)
- `tools/specs.mjs`, `tools/test/specs.test.mjs` (`LEGACY_FILES`: `server/legacy-satellizer.js` pertenece a CIE-001; D2)
- `master/gulpfile.js` y `tests/e2e/ensure-build.mjs` (copia de externModules a vendor; D3)
- `tests/tools/ensure-build.test.mjs` (artefactos requeridos tras retirar `login2.jade`; D4)
- `specs/migracion-api-v1/f1-acceso/evidencia/ACC-001/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Iniciar sesión con correo y contraseña y guardar la sesión
- **RF-2** — Adjuntar `Authorization: Bearer` a toda petición `/api/v1` salvo las públicas
- **RF-3** — Ante 401 de una petición autenticada, renovar el token una sola vez aunque haya varias peticiones concurrentes, y reintentarlas una vez
- **RF-4** — Renovar anticipadamente si quedan menos de 60 s de vida al hacer una petición
- **RF-5** — Restaurar la sesión al recargar la página usando el refresh token
- **RF-6** — Cerrar sesión revocando el refresh token en el backend y limpiando el estado local, aunque el backend falle
- **RF-7** — Expirar la sesión si la renovación falla, llevando a login y volviendo al estado previo tras autenticarse
- **RF-8** — Mostrar mensajes específicos por código de error de login, incluido bloqueo con hora y límite con cuenta atrás
- **RF-9** — Eliminar del front `client_id`, `client_secret`, Basic auth y el flujo OAuth; `resincTknRefresh` queda como adaptador que solo ejecuta el callback (lo retira CIE-001)
- **RF-10** — Explicar el cierre por sesión iniciada en otro dispositivo (una sola sesión de refresh por usuario)
- **RF-11** — Sin sesión no se envía cabecera `Authorization` (nunca `Bearer undefined`), y las rutas públicas de `/auth/*` no la llevan (nota diferida de FND-002, D13)
- **RF-12** — Emitir `$rootScope.$broadcast('session:ended')` al cerrar o expirar la sesión y `'tenant:changed'` cuando un login trae un `tenantId` distinto del anterior (nota diferida de FND-003, D5)

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `pt_BR`; `es_AR` recibe la misma clave que `es` hasta que la historia de idiomas lo retire (D7 de HAR-002).
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado credenciales válidas, Cuando envío el login, Entonces se llama `POST /api/v1/auth/login` con `{email,password}`, se guarda la sesión y navega a `app.home`
- **CA-2** (RF-2) — Dado una sesión, Cuando pido `GET /api/v1/places`, Entonces lleva `Authorization: Bearer <accessToken>`; `POST /auth/login` no lo lleva
- **CA-3** (RF-3) — Dado 3 peticiones que reciben 401 a la vez, Cuando el interceptor actúa, Entonces hay exactamente 1 `POST /auth/refresh` (single-flight), se guarda el refresh NUEVO y las 3 se reintentan con el token nuevo
- **CA-4** (RF-3) — Dado una petición reintentada que vuelve a dar 401, Cuando el interceptor actúa, Entonces no reintenta de nuevo y expira la sesión
- **CA-5** (RF-4) — Dado `expiresAt` en 30 s, Cuando hago una petición, Entonces primero se renueva (jasmine.clock)
- **CA-6** (RF-5) — Dado una sesión iniciada, Cuando recargo `#/app/places/list`, Entonces sigo en esa pantalla sin pasar por login
- **CA-7** (RF-6) — Dado una sesión, Cuando cierro sesión, Entonces se llama `POST /api/v1/auth/logout {refreshToken}`, se borran access y refresh locales, se emite `session:ended` y se llega a login; si el backend responde error o no responde, el estado local se limpia igual
- **CA-8** (RF-7) — Dado un refresh que responde 401 `INVALID_TOKEN` o `TOKEN_EXPIRED`, Cuando navego a vehículos, Entonces llego a login y tras autenticarme vuelvo a `app.vehicles.list`
- **CA-9** (RF-8) — Dado 401 `INVALID_CREDENTIALS`, Entonces el mensaje es «Correo o contraseña incorrectos» sin indicar cuál
- **CA-10** (RF-8) — Dado 423 con `details.lockedUntil`, Entonces el mensaje muestra la hora local de desbloqueo y deshabilita el botón
- **CA-11** (RF-8) — Dado 429 con `Retry-After: 875`, Entonces el botón queda deshabilitado con cuenta atrás de 875 s
- **CA-12** (RF-8) — Dado 400 `EMAIL_NOT_VERIFIED`, Entonces se ofrece «Reenviar verificación» (enlaza ACC-002)
- **CA-13** (RF-8) — Dado 401 `ACCOUNT_DISABLED`, Entonces mensaje de cuenta o empresa desactivada
- **CA-14** (RF-9) — Dado el código, Cuando `node tools/specs.mjs legacy-scan --id ACC-001`, Entonces no hay `oauth/token`, `client_secret`, `clientSecret`, `CLIENT_SECRECT`, `SEFOT0lU` ni `invalid_token`; y `resincTknRefresh` solo ejecuta el callback sin llamar al backend
- **CA-15** (RF-1) — Dado credenciales de prueba en `.env`, Cuando la sonda hace login, refresh y logout, Entonces las formas coinciden con los fixtures y el refresh posterior al logout da 401
- **CA-16** (RF-1) — Dado un login correcto, Entonces el shell usa el `user` de la respuesta (nombre, rol, tenant) sin hacer `GET /auth/me`; el access token no se escribe en `localStorage`
- **CA-17** (RF-10) — Dado un refresh que da 401 `INVALID_TOKEN` tras haber funcionado antes en esta pestaña, Entonces el aviso de login dice «Tu sesión se cerró porque se inició en otro dispositivo o expiró»
- **CA-18** (RF-5) — Dado dos pestañas abiertas, Cuando una renueva, Entonces la otra toma el refresh nuevo de `localStorage` (evento `storage`) antes de intentar su propia renovación
- **CA-19** (RF-11) — Dado que no hay sesión, Cuando se hace cualquier petición a `/api/v1`, Entonces no lleva cabecera `Authorization`; y Dado una sesión, `POST /auth/login`, `/auth/refresh` y `/auth/logout` tampoco la llevan
- **CA-20** (RF-12) — Dado una sesión, Cuando cierro sesión o la renovación falla, Entonces se emite `session:ended` una vez; y Dado un login con `tenantId` distinto al de la sesión anterior, Entonces se emite `tenant:changed`

## 6. Diseño y restricciones técnicas

Crear `master/js/modules/services/auth_session.js` (login/logout/restore/refresh), `auth_interceptor.js`. Modificar `tokenStorage.js`, `login_controller.js`, `logout_controller.js`, `main.js`, `modules/config.js` (estados), `login.jade`. Eliminar `authHttp.js` (parte OAuth), `resincTknRefresh.js`, `tokenManager.js` si queda sin uso, `login2.jade`, envoltorios `resincTknRefresh` en controladores (los toca cada spec de módulo, pero aquí se deja un adaptador compatible que solo ejecuta el callback, eliminado en CIE-001). Constantes de cliente en `constant.js`.

**Pantallas y flujos.** Login → (éxito) home o `returnTo` · (401/423/429/400) mensaje en el formulario. Sesión caducada en cualquier pantalla → login con aviso «Tu sesión ha caducado» → vuelve al estado previo. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

| Estado ui-router | Vista | Roles | Cambio |
| --- | --- | --- | --- |
| `access.login` | `pages/login.jade` | público | Una sola vista; campos email/contraseña con etiquetas accesibles; mensajes por código |
| `app.home` | `home.jade` | autenticado | Sin parámetro `:tknrefresh` |

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | Prueba `[ACC-001 CA-1]` en `tests/unit/auth-session/` |
| T-2 | CA-1 | contrato | Prueba `[ACC-001 CA-1]` en `tests/integration/auth-session/` |
| T-3 | CA-1 | e2e | Prueba `[ACC-001 CA-1]` en `tests/e2e/auth-session.e2e.mjs` |
| T-4 | CA-2 | unitaria | Prueba `[ACC-001 CA-2]` en `tests/unit/auth-session/` |
| T-5 | CA-3 | unitaria | Prueba `[ACC-001 CA-3]` en `tests/unit/auth-session/` |
| T-6 | CA-4 | unitaria | Prueba `[ACC-001 CA-4]` en `tests/unit/auth-session/` |
| T-7 | CA-5 | unitaria | Prueba `[ACC-001 CA-5]` en `tests/unit/auth-session/` |
| T-8 | CA-6 | e2e | Prueba `[ACC-001 CA-6]` en `tests/e2e/auth-session.e2e.mjs` |
| T-9 | CA-7 | unitaria | Prueba `[ACC-001 CA-7]` en `tests/unit/auth-session/` |
| T-10 | CA-7 | e2e | Prueba `[ACC-001 CA-7]` en `tests/e2e/auth-session.e2e.mjs` |
| T-11 | CA-8 | e2e | Prueba `[ACC-001 CA-8]` en `tests/e2e/auth-session.e2e.mjs` |
| T-12 | CA-9 | unitaria | Prueba `[ACC-001 CA-9]` en `tests/unit/auth-session/` |
| T-13 | CA-9 | e2e | Prueba `[ACC-001 CA-9]` en `tests/e2e/auth-session.e2e.mjs` |
| T-14 | CA-10 | unitaria | Prueba `[ACC-001 CA-10]` en `tests/unit/auth-session/` |
| T-15 | CA-11 | unitaria | Prueba `[ACC-001 CA-11]` en `tests/unit/auth-session/` |
| T-16 | CA-12 | unitaria | Prueba `[ACC-001 CA-12]` en `tests/unit/auth-session/` |
| T-17 | CA-13 | unitaria | Prueba `[ACC-001 CA-13]` en `tests/unit/auth-session/` |
| T-18 | CA-14 | herramienta + unitaria | Prueba `[ACC-001 CA-14]` en `tests/tools/auth-session.test.mjs` y `tests/unit/api-core/auth_response_interceptor.spec.js` |
| T-19 | CA-15 | sonda API | Prueba `[ACC-001 CA-15]` en `tests/api/auth-session.api.test.mjs` |
| T-20 | CA-16 | unitaria | Prueba `[ACC-001 CA-16]` en `tests/unit/auth-session/` |
| T-21 | CA-17 | unitaria | Prueba `[ACC-001 CA-17]` en `tests/unit/auth-session/` |
| T-22 | CA-18 | unitaria | Prueba `[ACC-001 CA-18]` en `tests/unit/auth-session/` |
| T-23 | CA-19 | unitaria | Prueba `[ACC-001 CA-19]` en `tests/unit/auth-session/` |
| T-24 | CA-20 | unitaria | Prueba `[ACC-001 CA-20]` en `tests/unit/auth-session/` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: FND-002, FND-005.
- Riesgos: Rotación estricta (C3): dos renovaciones concurrentes con el mismo token pierden una sesión; el single-flight y la sincronización entre pestañas son obligatorios.
- Pregunta no bloqueante: Vida del refresh token → Decisión propuesta: Resuelta: 7 días; access 1 h (migration-guide §1)
- Pregunta no bloqueante: ¿`email` o `username`? → Decisión propuesta: Resuelta: `email`
- Pregunta no bloqueante: ¿Las rutas legacy siguen activas? → Decisión propuesta: No: responden 403 (corte total)
- Nota: `BACKEND_PENDIENTES` (E1) sugiere que el proxy reescriba `/api/...` → `/api/v1/...`. No se adopta (ADR-0002): el cliente llama a `/api/v1` y el proxy no reescribe rutas. Las llamadas a `/api/auth/...` vistas en pruebas venían de un `app/js/app.js` compilado de otra versión del código.
- Notas diferidas de FND-002 (D13, `Bearer undefined`) y FND-003 (D5, eventos `session:ended`/`tenant:changed`): convertidas en RF-11/CA-19 y RF-12/CA-20 (D1).
- Riesgo (D1): el backend admite una sola sesión de refresh por usuario; la sonda de CA-15 hace login, refresh y logout con la cuenta de pruebas, así que cierra cualquier sesión abierta con esa cuenta (en el navegador o en otra sonda). Las sondas corren en serie (`--test-concurrency=1`, `concurrency: api-probes`).
- Contrato (D1): `/v3/api-docs` del 2026-12-10 ya no expone `GET /auth/verify-email` (solo `POST`); afecta a ACC-002 y al enlace del correo de FND-002 CA-14, no a ACC-001.
- FND-006: el botón de login usa `button-loading` con `account.loading`; la guardia del controlador contra doble envío se mantiene (§9 de FND-006).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/auth-session/auth_session.spec.js`, `tests/unit/auth-session/login_controller.spec.js`, `tests/integration/auth-session/auth.contract.spec.js`, `tests/e2e/auth-session.e2e.mjs` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-2 | `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-3 | `tests/unit/auth-session/auth_session.spec.js`, `tests/integration/auth-session/auth.contract.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-4 | `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-5 | `tests/unit/auth-session/auth_session.spec.js`, `tests/unit/api-core/auth_response_interceptor.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-6 | `tests/unit/auth-session/auth_session.spec.js`, `tests/e2e/auth-session.e2e.mjs` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-7 | `tests/unit/auth-session/auth_session.spec.js`, `tests/unit/auth-session/login_controller.spec.js`, `tests/integration/auth-session/auth.contract.spec.js`, `tests/e2e/auth-session.e2e.mjs` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-8 | `tests/unit/auth-session/auth_session.spec.js`, `tests/unit/auth-session/login_controller.spec.js`, `tests/e2e/auth-session.e2e.mjs` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-9 | `tests/unit/auth-session/login_controller.spec.js`, `tests/e2e/auth-session.e2e.mjs` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-10 | `tests/unit/auth-session/login_controller.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-11 | `tests/unit/auth-session/login_controller.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-12 | `tests/unit/auth-session/login_controller.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-13 | `tests/unit/auth-session/login_controller.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-14 | `tests/tools/auth-session.test.mjs`, `tests/unit/api-core/auth_response_interceptor.spec.js`, `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-15 | `tests/api/auth-session.api.test.mjs` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-16 | `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-17 | `tests/unit/auth-session/auth_session.spec.js`, `tests/unit/auth-session/login_controller.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-18 | `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-19 | `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |
| CA-20 | `tests/unit/auth-session/auth_session.spec.js` | `a422023c`, `9fbf0e4a` | `evidencia/ACC-001/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md` (focalizada `9fbf0e4a`: `-4-validador.md`, APROBADO), `2026-12-10-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, APROBADO); Windows: `npm test` 128/128, `test:e2e` 14/14, `test:api` 7/7 |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §1, 4, 16.1); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-19 | v3: respuesta del backend 2026-11-19 (C1, C3) | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-23 | Se documenta la discrepancia con E1 (sin reescritura de rutas en el proxy) | BACKEND_PENDIENTES E1 | pendiente |
| 2026-12-10 | **[D1]** Revisión de DoR: CA-7 pasa a cerrar sesión (duplicaba CA-8); CA-14 alineado con `legacy-scan` de ACC-001 (`resincTknRefresh` queda como adaptador hasta CIE-001); archivos autorizados con rutas reales; RF-11/CA-19 y RF-12/CA-20 desde las notas diferidas de FND-002 y FND-003; idiomas `es`, `en`, `pt_BR` (+`es_AR` copia de `es`); contrato verificado contra `/v3/api-docs` (2026-12-10) | Revisión previa a `Lista` | Harold Avenia (2026-12-10) |
| 2026-12-10 | Estado → Lista | — | Harold Avenia |
| 2026-12-10 | **[D2]** Implementación: (a) `server/legacy-satellizer.js` (login social del servidor con `client_secret` de proveedores leídos de configuración) se asigna entero a CIE-001 con `LEGACY_FILES` en `tools/specs.mjs`, porque CIE-001 retira el login social junto con `$authProvider`; (b) la pantalla de login deja los botones de redes sociales y «Recuérdame» (la maqueta `acc-001` no los tiene y el backend no ofrece login social); (c) `authResponseInterceptor` deja de tratar el código OAuth y su prueba de FND-002 CA-16 se sustituye; (d) se quita un comentario con Basic auth de `journeys_form_controller.js`; (e) `authRequestInterceptor.js`, `tokenManager.js` y `login2.jade` se eliminan; (f) el botón de login deja la directiva `button-loading` (Bootstrap 3 reemplaza su HTML y borraba los textos enlazados) y usa `ng-disabled` con `account.loading`, que además bloquea el doble envío de forma síncrona (riesgo aceptado en FND-006 §9); la prueba de FND-006 CA-5 cuenta solo «Rutear» | Necesario para CA-14 y la maqueta | Harold Avenia (2026-12-10) |
| 2026-12-10 | **[D3]** El build no copiaba `externModules/` (OpenLayers 3, selector de capas, jsPDF, json2html, alasql/xlsx, faker) a `vendor/`, de donde `constants.js` los carga: el estado `app` no resolvía (404 de `vendor/openLayer3/ol-debug.js`) y ninguna pantalla `app.*` abría en la SPA compilada. Nueva tarea `vendor_extern` en `gulpfile.js` y `ensure-build` exige `vendor/openLayer3/ol-debug.js`. Además: el login ya abierto muestra el aviso de expiración al recibir `session:ended` (sin consumirlo; se consume al iniciar sesión); `main.js` ya no repite `$state.go` al estado en curso (deshacía la URL nueva y la app volvía a `#/access/login`) ni redirige a `app.home` justo después del login (impedía volver a `returnTo`) | E2E de CA-1, CA-6, CA-7 y CA-8 | Harold Avenia (2026-12-10) |
| 2026-12-10 | **[D4]** Correcciones del ciclo 1 de revisión (contendiente FAIL 3 Alta; calidad-seguridad FAIL 1 Alta; validador 1 Alta): generación de sesión (un refresh que responde tras logout o tras otro login se descarta y su refresh nuevo se revoca); guarda: con red o servidor caído al recargar va a login con aviso `access.session.UNAVAILABLE` sin borrar el refresh, y no saca al usuario si navegó a otro sitio; reintento sin nueva rotación si el 401 viene del token anterior; el error de una renovación fallida por servidor llega como tal (no 401); el interceptor legacy deja pasar rechazos que no son respuestas `$http`; logout va a login al instante; `storage` con key null cierra sesión; rutas públicas con barra final; `expiresIn` no numérico; refresh antes que access en `tokenStorage`; reenvío de verificación sin doble envío y oculto si hay bloqueo; 423 con fecha no válida o pasada → mensaje genérico; `main.js` solo redirige por datos temporales y usa `===`; `ensure-build` exige `login.html`; `vendor_extern` copia solo `.js`/`.css`; `taggedTests` reconoce `probe()` y `context` admite carpetas en la §3; prueba de contrato en `tests/integration/auth-session/`; `resincTknRefresh.js` en `sources.json`. Aceptado: otra pestaña con el access a punto de caducar rota una vez más con el refresh que dejó la primera (sin access compartido, ADR-0004) | Revisiones del 2026-12-10 | Harold Avenia (2026-12-10) |
| 2026-12-10 | Estado → Hecha | — | Harold Avenia |
| 2026-12-11 | Aprobación explícita de D2, D3 y D4 («Apruebo D2, D3 y D4 de ACC-001»). Las filas de esas decisiones figuraban como aprobadas el 2026-12-10 porque el orquestador tomó el commit como aprobación; se deja constancia de la fecha real | Corrección del registro de aprobaciones | Harold Avenia (2026-12-11) |

## 12. Mejoras del backend

Añadida el 2026-12-17 a partir del plan F1x del backend.

| BCK | Mejora | Evidencia | Ajuste del frontend (AJU) |
| --- | --- | --- | --- |
| BCK-008 | Exigir el correo verificado en el login según el entorno (CA-12 nunca se activa) | Plan F1x del backend, 2026-12-17 | — |
