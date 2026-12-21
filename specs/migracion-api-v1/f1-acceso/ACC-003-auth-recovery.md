# ACC-003: Recuperación y restablecimiento de contraseña

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f1-acceso` |
| Clave anterior | F1-03 · `AUTH-RECOVERY` |
| Depende de | ACC-001 |
| Issue | #126 |
| Rama | `feat/126-auth-recovery` |
| Pull Request | #127 |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Maqueta | `docs/ui/maquetas/index.html#acc-003` |
| ADR relacionados | ADR-0002, ADR-0004, ADR-0006 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Reemplazar `/forgotPassword` y `/forgotPassword/reset` por los endpoints de auth nuevos.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | `POST /forgotPassword {email}` y vuelve a login | `recovery_controller.js` | Cambia: `POST /auth/forgot-password`, mensaje neutro |
| L2 | `POST /forgotPassword/reset {token,password,password-repeat}` | `reset_controller.js; config.js:62` | Cambia: `POST /auth/reset-password {token,newPassword}`; ruta `#/access/reset?token=` |

### Contrato `/api/v1`

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/forgot-password` | `{email}` | 200 mensaje neutro | 429 (3/h por email) | `post__auth__forgot-password.json` |
| POST | `/api/v1/auth/reset-password` | `{token,newPassword}` (la repetición solo en el formulario) | 200 `{message}`; invalida todos los refresh | 400 TOKEN_EXPIRED (token 1 h)/INVALID_TOKEN/PASSWORD_POLICY_VIOLATION/VALIDATION_ERROR | `post__auth__reset-password.json` |

Reglas transversales: `docs/contracts/api-v1-catalog.md` · contrato verificado contra `/v3/api-docs` del backend de AWS (descarga del 2026-12-10) (D1): `ForgotPasswordRequest {email}` → 200 genérico (anti-enumeración) o 429; `ResetPasswordRequest {token,newPassword}` (obligatorios) → 200 con los refresh tokens del usuario revocados, o 400 (token no válido/vencido o política). El enlace del correo `/reset-password?token=` ya lo redirige `server/app.js` a `#/access/reset` (FND-002).

## 2. Historia de usuario

Como usuario que olvidó su contraseña, quiero recuperarla con un enlace seguro, para volver a entrar sin pedir ayuda.

## 3. Alcance

**Incluye**

- Solicitud con mensaje neutro, restablecimiento con token y política de contraseña, redirección de la ruta antigua `/reset/:token`.

**Excluye (no tocar)**

- Restablecimiento forzado por administrador (EMP-001).
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (corregida en D1 con las rutas reales)

- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/pt_BR.json`, `master/i18n/es_AR.json` (copia de `es` hasta la historia de idiomas)
- `master/jade/views/pages/recover.jade`
- `master/jade/views/pages/reset.jade`
- `master/js/custom/access/recovery_controller.js`
- `master/js/custom/access/reset_controller.js`
- `master/js/custom/access/login_controller.js` (solo el aviso de éxito al volver del restablecimiento)
- `master/js/modules/config.js`
- `master/jade/views/pages/login.jade` (sin `ng-controller`; D2)
- `master/js/modules/services/auth_account.js` (`forgot`, `reset`)
- `master/js/modules/services/auth_session.js` (aviso de éxito y cierre de la sesión local tras restablecer)
- `master/js/modules/services/authHttp.js` (se elimina: `oauthHttp` queda sin uso)
- `master/js/custom/config/constant.js` (se retira `path.forgotPassword`)
- `tests/helpers/sources.json`
- `tests/e2e/auth-recovery.e2e.mjs`
- `tests/integration/auth-recovery/**`
- `tests/unit/auth-recovery/**`
- `tests/unit/auth-session/**` (aviso de éxito en el login y cierre local)
- `specs/migracion-api-v1/f1-acceso/ACC-001-auth-session.md` (solo la fila de §11 con la aprobación explícita de D2–D4 de ACC-001, 2026-12-11)
- `specs/migracion-api-v1/f1-acceso/evidencia/ACC-003/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Solicitar recuperación mostrando siempre el mismo mensaje exista o no el correo
- **RF-2** — Restablecer la contraseña con token, política y repetición, retirando el token de la URL
- **RF-3** — Distinguir token inválido de contraseña inválida por código
- **RF-4** — Redirigir `#/access/reset/:token` antiguo al nuevo
- **RF-5** — Tras restablecer, cerrar la sesión local de este navegador si la había (el backend revocó sus refresh tokens) y llevar al login con aviso de éxito

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `pt_BR`; `es_AR` recibe la misma clave que `es` hasta que la historia de idiomas lo retire (D7 de HAR-002).
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado cualquier correo, Cuando envío, Entonces se llama `POST /auth/forgot-password` y se muestra «Si existe una cuenta, recibirás un correo»
- **CA-2** (RF-1) — Dado 429, Entonces muestra la espera y deshabilita el botón
- **CA-3** (RF-2) — Dado `#/access/reset?token=t` y contraseña válida repetida, Cuando envío, Entonces `POST /auth/reset-password` con el cuerpo del fixture y vuelve a login con aviso de éxito
- **CA-4** (RF-3) — Dado 400 `TOKEN_EXPIRED`, Entonces «El enlace venció (vale 1 hora)» con enlace a pedir otro; dado `INVALID_TOKEN`, Entonces «Enlace no válido o ya usado» y volver al inicio; dado `PASSWORD_POLICY_VIOLATION`, Entonces error en el campo contraseña
- **CA-5** (RF-4) — Dado el enlace del correo `<app>/reset-password?token=t`, Cuando lo abro, Entonces termino en `#/access/reset?token=t`; el antiguo `#/access/reset/t` también
- **CA-6** (RF-5) — Dado una sesión abierta en el navegador, Cuando restablezco la contraseña, Entonces se cierra la sesión local (sin llamar a `/auth/logout`), se emite `session:ended` y el login muestra «Contraseña actualizada. Inicia sesión con la nueva»
- **CA-7** (RF-2) — Dado `#/access/reset` sin token, o un 400 de token, Entonces no se llama al backend sin token y, tras el error, el token sale de la URL sin recargar la vista

## 6. Diseño y restricciones técnicas

Modificar `recovery_controller.js`, `reset_controller.js`, `recover.jade`, `reset.jade`, `config.js` (estado `access.reset` con `url: '/reset?token'` y `$urlRouterProvider.when('/access/reset/:token', …)`), `auth_account.js` (`forgot`, `reset`). Reutiliza de ACC-002 la política de contraseña (`AuthAccount.PASSWORD`), la validación en vivo, el bloqueo durante `Retry-After` y la retirada del token de la URL. Se elimina `authHttp.js` (`oauthHttp` sin uso) y `path.forgotPassword`.

**Pantallas y flujos.** Recuperar → correo → reset → login. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

| Estado ui-router | Vista | Roles | Cambio |
| --- | --- | --- | --- |
| `access.recovery` | `pages/recover.jade` | público | Mensaje neutro |
| `access.reset` | `pages/reset.jade` | público | Token por query |

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | Prueba `[ACC-003 CA-1]` en `tests/unit/auth-recovery/` |
| T-2 | CA-1 | e2e | Prueba `[ACC-003 CA-1]` en `tests/e2e/auth-recovery.e2e.mjs` |
| T-3 | CA-2 | unitaria | Prueba `[ACC-003 CA-2]` en `tests/unit/auth-recovery/` |
| T-4 | CA-3 | unitaria | Prueba `[ACC-003 CA-3]` en `tests/unit/auth-recovery/` |
| T-5 | CA-3 | contrato | Prueba `[ACC-003 CA-3]` en `tests/integration/auth-recovery/` |
| T-6 | CA-3 | e2e | Prueba `[ACC-003 CA-3]` en `tests/e2e/auth-recovery.e2e.mjs` |
| T-7 | CA-4 | unitaria | Prueba `[ACC-003 CA-4]` en `tests/unit/auth-recovery/` |
| T-8 | CA-5 | e2e | Prueba `[ACC-003 CA-5]` en `tests/e2e/auth-recovery.e2e.mjs` |
| T-9 | CA-6 | unitaria | Prueba `[ACC-003 CA-6]` en `tests/unit/auth-recovery/` |
| T-10 | CA-7 | unitaria | Prueba `[ACC-003 CA-7]` en `tests/unit/auth-recovery/` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: ACC-001.
- Riesgos: correos de verificación, restablecer e invitación comprobados en el entorno de desarrollo (B1, 2026-11-23; remitente `info@routengio.com`): la prueba en vivo usa la cuenta `sdd-test`.
- Sin sonda en vivo (D1): `forgot-password` envía un correo real y está limitado a 3 por hora y correo, y `reset-password` necesita el token del correo; el contrato se prueba con los fixtures. La prueba en vivo es manual con la cuenta `sdd-test`.
- Pregunta no bloqueante: URL del enlace → Decisión propuesta: Resuelta (D1): `{app.frontend-url}/reset-password?token=`

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/auth-recovery/auth_recovery.spec.js`, `tests/integration/auth-recovery/recovery.contract.spec.js`, `tests/e2e/auth-recovery.e2e.mjs` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |
| CA-2 | `tests/unit/auth-recovery/auth_recovery.spec.js` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |
| CA-3 | `tests/unit/auth-recovery/auth_recovery.spec.js`, `tests/integration/auth-recovery/recovery.contract.spec.js`, `tests/e2e/auth-recovery.e2e.mjs` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |
| CA-4 | `tests/unit/auth-recovery/auth_recovery.spec.js`, `tests/integration/auth-recovery/recovery.contract.spec.js` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |
| CA-5 | `tests/e2e/auth-recovery.e2e.mjs` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |
| CA-6 | `tests/unit/auth-recovery/auth_recovery.spec.js` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |
| CA-7 | `tests/unit/auth-recovery/auth_recovery.spec.js` | `a508c802`, `410a31e1`, `3ef72095` | `evidencia/ACC-003/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-11-1-validador.md` (PASS WITH GAPS, 0 Media+), `2026-12-11-2-contendiente.md` (focalizada `15f413df`: `-4-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D4), `2026-12-11-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e` 24/24 |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §4); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-19 | v3: respuesta del backend 2026-11-19 (C2, D1) | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-23 | B1 comprobado: se retira la dispensa de prueba en vivo de los correos | BACKEND_PENDIENTES B1 | pendiente |
| 2026-12-11 | **[D1]** Revisión de DoR: archivos autorizados con rutas reales; idiomas `es`, `en`, `pt_BR` (+`es_AR` copia de `es`); contrato verificado contra `/v3/api-docs`; RF-5/CA-6 (cierre de la sesión local tras restablecer, porque el backend revoca los refresh) y CA-7 (token ausente o tras error); se elimina `authHttp.js`; sin sonda en vivo; esta rama lleva además la fila de aprobación explícita de ACC-001 | Revisión previa a `Lista` | Harold Avenia (aprobación explícita, 2026-12-11) |
| 2026-12-11 | Estado → Lista | — | Harold Avenia |
| 2026-12-11 | **[D2]** Implementación: `login.jade` deja de declarar `ng-controller="LoginController"` porque el estado `access.login` ya lo pone; con las dos instancias, la que pinta la vista no recibía el aviso de la sesión (lo consumía la otra) y el «Contraseña actualizada» de CA-6 no se veía. Mismo defecto que se corrigió en el registro (ACC-002 D2) | E2E de CA-3 | Harold Avenia (aprobación explícita, 2026-12-11) |
| 2026-12-11 | **[D3]** Ciclo 1 de revisión: el error del correo en recuperación se retira al editarlo y el aviso anterior se limpia antes de validar; un `VALIDATION_ERROR` del restablecimiento marca la contraseña solo si el servidor nombra `newPassword`/`password` y, si nombra `token`, se trata como enlace no válido; corregir la contraseña retira el error de repetición; el temporizador del bloqueo por 429 se cancela al salir de la pantalla o ante un segundo 429 (también en registro y verificación, ACC-002); `passwordChanged` fija el aviso antes de emitir `session:ended`; `aria-describedby` en `#rc-email` y `#rs-password2`; pruebas nuevas y correos de prueba a `@example.invalid`. Aceptados como Baja sin cambio: `%2F` en el token del enlace antiguo, claves i18n antiguas (historia de idiomas) y la contraseña del fixture de contrato | Revisión ciclo 1 (contendiente #1–#6, validador, calidad-seguridad) | Harold Avenia (aprobación explícita, 2026-12-11) |
| 2026-12-11 | **[D4]** Verificación focalizada (contendiente, entradas nuevas 1 y 2, Baja): en el restablecimiento, editar solo la repetición retira únicamente su error (editar la contraseña sigue retirando ambos); un 429 que llega con la pantalla ya cerrada no agenda el temporizador del bloqueo (recuperación, restablecimiento, registro y verificación). Dos pruebas nuevas | `2026-12-11-4-contendiente.md` | Harold Avenia (aprobación explícita, 2026-12-11) |
| 2026-12-12 | Estado → Hecha | Revisión ciclo 1, focalizada y D1–D4 aprobadas | Harold Avenia |

## 12. Mejoras del backend

Revisión retroactiva en el cierre de F1 (HAR-006).

| BCK | Mejora | Evidencia | Ajuste del frontend (AJU) |
| --- | --- | --- | --- |
| BCK-001 | URL del frontend por entorno en el correo de restablecimiento | Correo de prueba del 2026-12-14 | — |
