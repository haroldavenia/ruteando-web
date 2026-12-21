# ACC-002: Registro de empresa y verificación de correo

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f1-acceso` |
| Clave anterior | F1-02 · `AUTH-REGISTER` |
| Depende de | ACC-001 |
| Issue | #124 |
| Rama | `feat/124-auth-register` |
| Pull Request | #125 |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification` |
| Maqueta | `docs/ui/maquetas/index.html#acc-002` |
| ADR relacionados | ADR-0002, ADR-0004, ADR-0006 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Registrar una empresa nueva (tenant + administrador) y verificar el correo con el token del enlace, reemplazando `/singup` y `/singup/activate`.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | Registro `POST /singup` con username/password/password_repeat (alta de usuario suelto) | `register_controller.js` | Cambia: `POST /auth/register` abre un **tenant** + `tenant_admin`; el formulario pide empresa (`tenantName`), país y datos opcionales |
| L2 | Detecta `UserDuplicateException` | `register_controller.js` | Cambia: 409 `EMAIL_ALREADY_EXISTS` |
| L3 | Paso 2 de registro (`access.registerTwo`) | `config.js:52; register_two.jade` | Cambia: panel de confirmación «Revisa tu correo» |
| L4 | Activación `/activate/:token` → `POST /singup/activate` | `activate_controller.js; config.js:67` | Cambia: `#/access/verify?token=` → `POST /auth/verify-email`; `/activate/:token` redirige |
| L5 | Botón cancelar vuelve a login | `register_controller.js `cancel`` | Se mantiene |

### Contrato `/api/v1`

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | `{email,password,firstName,lastName,phone?,tenantName,country,timezone?,companySize?,industry?,trialPlan?}` | 201 `{message,tenant{id,name,slug,plan,trial{plan,startsAt,endsAt,seatLimit}},user{…,emailVerified:false}}` sin tokens | 400 política/VALIDATION_ERROR, 409 EMAIL_ALREADY_EXISTS, 429 (3/h/IP) | `post__auth__register.json` |
| POST | `/api/v1/auth/verify-email` | `{token}` | 200 `LoginResponse` (sesión iniciada) | 400 TOKEN_EXPIRED (24 h; observado también INVALID_TOKEN) | `post__auth__verify-email.json` |
| POST | `/api/v1/auth/resend-verification` | `{email}` | 200 `{message}` | 404 (correo desconocido), 429 | `post__auth__resend-verification.json` |

Reglas transversales: `docs/contracts/api-v1-catalog.md` · contrato verificado contra `/v3/api-docs` del backend de AWS el 2026-12-10 (D1): `RegisterRequest` coincide (obligatorios `email`, `password`, `firstName`, `lastName`, `tenantName`, `country`; `phone` E.164 `^$|^\+[1-9]\d{9,14}$`; `trialPlan` basic/standard/premium/enterprise); `resend-verification` documenta 404 para un correo desconocido; `GET /auth/verify-email` ya no existe (el enlace del correo lo resuelve el servidor de la SPA, FND-002).

## 2. Historia de usuario

Como dueño de una empresa nueva, quiero registrar mi empresa y verificar mi correo, para empezar a usar Ruteando por mi cuenta.

## 3. Alcance

**Incluye**

- Formulario de registro con política de contraseña real, panel «Revisa tu correo» con reenvío, pantalla de verificación que consume el token una vez e inicia sesión.

**Excluye (no tocar)**

- Invitaciones (EMP-002).
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (corregida en D1 con las rutas reales)

- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/pt_BR.json`, `master/i18n/es_AR.json` (copia de `es` hasta la historia de idiomas)
- `master/jade/views/pages/register.jade`
- `master/jade/views/pages/access/verify.jade` (nuevo)
- `master/jade/views/pages/access/activate.jade`, `master/jade/views/pages/access/register_two.jade` (se eliminan)
- `master/js/custom/access/register_controller.js`
- `master/js/custom/access/verify_controller.js` (nuevo)
- `master/js/custom/access/activate_controller.js` (se elimina)
- `master/js/custom/access/login_controller.js` (solo el reenvío de verificación neutro; D1)
- `master/js/modules/services/auth_account.js` (nuevo)
- `master/js/modules/services/auth_session.js` (solo `adopt()` para la sesión que abre la verificación; D1)
- `master/js/modules/services/authHttp.js` (se retiran `signup` y `activate`)
- `master/js/modules/services/error_messages.js` (código `PASSWORD_POLICY_VIOLATION`)
- `master/js/modules/config.js`
- `tests/helpers/sources.json`
- `tests/e2e/auth-register.e2e.mjs`
- `tests/integration/auth-register/**`
- `tests/unit/auth-register/**`
- `tests/unit/auth-session/login_controller.spec.js` (reenvío neutro)
- `specs/migracion-api-v1/trazabilidad/endpoint-coverage.json` (solo el motivo de `GET /auth/verify-email`)
- `master/js/custom/config/constant.js` (se retira `path.signup`, ruta legacy `/singup`; D2)
- `specs/migracion-api-v1/f1-acceso/evidencia/ACC-002/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Registrar empresa y administrador validando la política de contraseña (≥16, mayúscula, minúscula, dígito, símbolo `@$!%*?&`) y repetición
- **RF-2** — Mostrar «Revisa tu correo» tras el registro con opción de reenviar
- **RF-3** — Verificar el correo con el token del enlace una sola vez, iniciar sesión y retirar el token de la URL
- **RF-4** — Redirigir el enlace antiguo `#/access/activate/:token` al nuevo flujo
- **RF-5** — Mostrar errores por código: correo duplicado, política, token inválido/caducado (con reenvío), límite de intentos
- **RF-7** — No revelar si un correo existe: el reenvío de verificación responde con el mismo aviso neutro con 200 o 404, también desde el login (ACC-001)
- **RF-6** — Ofrecer prueba gratuita opcional (`trialPlan`: basic/standard/premium/enterprise; 14 días, 2 asientos) y campos opcionales de empresa (zona horaria, tamaño, industria) y teléfono E.164

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `pt_BR`; `es_AR` recibe la misma clave que `es` hasta que la historia de idiomas lo retire (D7 de HAR-002).
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado datos válidos, Cuando envío el registro, Entonces se llama `POST /auth/register` con el cuerpo del fixture y se muestra el panel «Revisa tu correo»
- **CA-2** (RF-1) — Dado una contraseña de 14 caracteres, Cuando escribo, Entonces el formulario la marca inválida antes de enviar y explica la regla
- **CA-3** (RF-2) — Dado el panel, Cuando pulso «Reenviar», Entonces `POST /auth/resend-verification {email}` y aviso neutro; con 429 muestra la espera
- **CA-4** (RF-3) — Dado `#/access/verify?token=abc`, Cuando carga, Entonces llama una sola vez `POST /auth/verify-email {token:'abc'}`, inicia sesión, quita el token de la URL y navega a home
- **CA-5** (RF-4) — Dado `#/access/activate/abc`, Cuando carga, Entonces termina en `#/access/verify` con el token y verifica
- **CA-6** (RF-5) — Dado 409 `EMAIL_ALREADY_EXISTS`, Entonces el campo correo muestra «Ya existe una cuenta con ese correo» y enlace a recuperar
- **CA-7** (RF-5) — Dado 400 `TOKEN_EXPIRED`, Entonces «El enlace venció» con formulario de reenvío; dado 400 `INVALID_TOKEN`, Entonces «Enlace no válido o ya usado» y botón al inicio
- **CA-8** (RF-6) — Dado `country` vacío, Entonces no se envía; dado teléfono `3001234567`, Entonces error «Formato +573001234567»; dado `trialPlan` elegido, Entonces se muestra «14 días · 2 asientos»
- **CA-9** (RF-2) — Dado el 201, Entonces el panel muestra el nombre de la empresa y, si hay `tenant.trial`, la fecha `endsAt` en hora local; la pantalla siguiente no es el home
- **CA-10** (RF-4) — Dado el enlace del correo `<app>/verify-email?token=abc`, Cuando lo abro, Entonces el servidor redirige a `#/access/verify?token=abc` y se verifica
- **CA-11** (RF-5) — Dado 400 `PASSWORD_POLICY_VIOLATION` (fixture `gateway-errors/post__auth__register__password-policy-violation.json`), Entonces el campo contraseña muestra la regla de la política y no el genérico de 400
- **CA-12** (RF-7) — Dado un reenvío de verificación que responde 404, Cuando lo pido desde el panel de registro, la pantalla de verificación o el login, Entonces se muestra el mismo aviso neutro que con 200

## 6. Diseño y restricciones técnicas

Crear `verify_controller.js`, `pages/access/verify.jade`, `auth_account.js` (register/verify/resend con `ApiClient`). La verificación abre sesión con `AuthSession.adopt(loginResponse)` (mismo almacenamiento y eventos que el login de ACC-001). Modificar `register_controller.js`, `register.jade`, `config.js`. Eliminar `activate_controller.js`, `register_two.jade`, `activate.jade` y los recursos `signup`/`activate` de `oauthHttp` (quedan `forgotPassword`/`resetPassword` para ACC-003).

**Pantallas y flujos.** Registro → 201 → panel de correo enviado (reenviar). Correo → verify → sesión → home. Token inválido → reenviar. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

| Estado ui-router | Vista | Roles | Cambio |
| --- | --- | --- | --- |
| `access.register` | `pages/register.jade` | público | Campos empresa + persona; política visible |
| `access.verify (nuevo)` | `pages/access/verify.jade` | público | Sustituye `access.activate` y `access.registerTwo` |

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | Prueba `[ACC-002 CA-1]` en `tests/unit/auth-register/` |
| T-2 | CA-1 | contrato | Prueba `[ACC-002 CA-1]` en `tests/integration/auth-register/` |
| T-3 | CA-1 | e2e | Prueba `[ACC-002 CA-1]` en `tests/e2e/auth-register.e2e.mjs` |
| T-4 | CA-2 | unitaria | Prueba `[ACC-002 CA-2]` en `tests/unit/auth-register/` |
| T-5 | CA-3 | unitaria | Prueba `[ACC-002 CA-3]` en `tests/unit/auth-register/` |
| T-6 | CA-3 | e2e | Prueba `[ACC-002 CA-3]` en `tests/e2e/auth-register.e2e.mjs` |
| T-7 | CA-4 | unitaria | Prueba `[ACC-002 CA-4]` en `tests/unit/auth-register/` |
| T-8 | CA-4 | e2e | Prueba `[ACC-002 CA-4]` en `tests/e2e/auth-register.e2e.mjs` |
| T-9 | CA-5 | e2e | Prueba `[ACC-002 CA-5]` en `tests/e2e/auth-register.e2e.mjs` |
| T-10 | CA-6 | unitaria | Prueba `[ACC-002 CA-6]` en `tests/unit/auth-register/` |
| T-11 | CA-7 | unitaria | Prueba `[ACC-002 CA-7]` en `tests/unit/auth-register/` |
| T-12 | CA-8 | unitaria | Prueba `[ACC-002 CA-8]` en `tests/unit/auth-register/` |
| T-13 | CA-9 | unitaria | Prueba `[ACC-002 CA-9]` en `tests/unit/auth-register/` |
| T-14 | CA-9 | contrato | Prueba `[ACC-002 CA-9]` en `tests/integration/auth-register/` |
| T-15 | CA-10 | e2e | Prueba `[ACC-002 CA-10]` en `tests/e2e/auth-register.e2e.mjs` |
| T-16 | CA-11 | unitaria + contrato | Prueba `[ACC-002 CA-11]` en `tests/unit/auth-register/` y `tests/integration/auth-register/` |
| T-17 | CA-12 | unitaria | Prueba `[ACC-002 CA-12]` en `tests/unit/auth-register/` y `tests/unit/auth-session/login_controller.spec.js` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: ACC-001.
- Riesgos: correos de verificación, restablecer e invitación comprobados en el entorno de desarrollo (B1, 2026-11-23; remitente `info@routengio.com`): la prueba en vivo usa la cuenta `sdd-test`.
- Pregunta no bloqueante: URL del enlace de verificación → Decisión propuesta: Resuelta (D1): `{app.frontend-url}/verify-email?token=`; FND-002 redirige a la ruta hash
- Nota diferida desde FND-002 (D13, `PASSWORD_POLICY_VIOLATION`): convertida en CA-11 (D1).
- Sin sonda en vivo del registro (D1): cada `POST /auth/register` crea un tenant real y el backend limita a 3 por hora e IP; el contrato se prueba con los fixtures y el mock-api. La verificación de un correo real queda como prueba manual con la cuenta `sdd-test` (B1).
- Enumeración de cuentas (D1): `resend-verification` responde 404 a un correo desconocido; el cliente muestra siempre el mismo aviso neutro (RF-7).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/auth-register/auth_register.spec.js`, `tests/integration/auth-register/register.contract.spec.js`, `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-2 | `tests/unit/auth-register/auth_register.spec.js`, `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-3 | `tests/unit/auth-register/auth_register.spec.js`, `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-4 | `tests/unit/auth-register/auth_register.spec.js`, `tests/integration/auth-register/register.contract.spec.js`, `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-5 | `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-6 | `tests/unit/auth-register/auth_register.spec.js`, `tests/integration/auth-register/register.contract.spec.js` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-7 | `tests/unit/auth-register/auth_register.spec.js`, `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-8 | `tests/unit/auth-register/auth_register.spec.js` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-9 | `tests/unit/auth-register/auth_register.spec.js`, `tests/integration/auth-register/register.contract.spec.js` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-10 | `tests/e2e/auth-register.e2e.mjs` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-11 | `tests/unit/auth-register/auth_register.spec.js`, `tests/integration/auth-register/register.contract.spec.js` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |
| CA-12 | `tests/unit/auth-register/auth_register.spec.js`, `tests/unit/auth-session/login_controller.spec.js` | `53e23aac`, `00d7c670` | `evidencia/ACC-002/2026-12-10-implementador.md` (adenda), `2026-12-11-1-validador.md` (focalizada `00d7c670`: `-4-validador.md`, APROBADO), `2026-12-11-2-contendiente.md` (focalizada: `-5-contendiente.md`, APROBADO), `2026-12-11-3-calidad-seguridad.md` (PASS); Windows: `npm test`, `test:e2e` 21/21 |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §4, 16.1); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-19 | v3: respuesta del backend 2026-11-19 (C2, D1) | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-23 | B1 comprobado: se retira la dispensa de prueba en vivo de los correos | BACKEND_PENDIENTES B1 | pendiente |
| 2026-12-10 | **[D1]** Revisión de DoR: archivos autorizados con rutas reales; idiomas `es`, `en`, `pt_BR` (+`es_AR` copia de `es`); contrato verificado contra `/v3/api-docs` (2026-12-10); RF-7/CA-12 reenvío neutro ante 404 (también en el login de ACC-001); CA-11 desde la nota de FND-002; verificación con `AuthSession.adopt()`; sin sonda en vivo del registro | Revisión previa a `Lista` | Harold Avenia (2026-12-11) |
| 2026-12-10 | Estado → Lista | — | Harold Avenia |
| 2026-12-10 | **[D2]** Implementación: se retira `path.signup` de `constant.js` (CA de legacy-scan de ACC-002); el mock-api no necesita cambios (los fixtures de `/auth/*` ya cubren los casos y los errores se simulan en las E2E con `page.route`), así que sale de la §3; el formulario de registro no lleva `ng-controller` (lo pone el estado `access.register`; antes se instanciaba dos veces) | Implementación | Harold Avenia (2026-12-11) |
| 2026-12-11 | **[D3]** Correcciones del ciclo 1 de revisión (contendiente FAIL, 2 Alta): validación mientras se escribe (contraseña, repetición, correo, teléfono) y retirada del error al corregir el campo; correo mal formado → «Escribe un correo válido» (no «obligatorio»); `400 VALIDATION_ERROR` marca los campos que nombra el servidor con un texto propio (sin pintar `details`, sistema-ui §5); `429` bloquea enviar, reenviar y verificar durante `Retry-After`; reenvío desde enlace vencido valida el correo y avisa; tras `TOKEN_EXPIRED`/`INVALID_TOKEN` el token sale de la URL sin recargar la vista; `?token` sin valor o en blanco no llama al backend; `adopt()` descarta aviso y `returnTo` de una sesión anterior; en el login, un fallo de red del reenvío conserva el botón; texto neutro de `access.login.RESEND_OK`. Aceptado: un enlace legacy `#/access/activate/` con `%2F` en el token cae en login (los tokens del backend no llevan `/`) | Revisiones del 2026-12-11 | Harold Avenia (2026-12-11) |
| 2026-12-11 | Estado → Hecha | — | Harold Avenia |

## 12. Mejoras del backend

Revisión retroactiva en el cierre de F1 (HAR-006).

| BCK | Mejora | Evidencia | Ajuste del frontend (AJU) |
| --- | --- | --- | --- |
| BCK-001 | URL del frontend por entorno en los correos (verificación) | `BACKEND_PENDIENTES_RESPUESTA.md:90` | — |
| BCK-009 | Documentar `tenant.plan = "free"` y `tenant.trial` en el registro | Plan F1x del backend, 2026-12-17 | — |
