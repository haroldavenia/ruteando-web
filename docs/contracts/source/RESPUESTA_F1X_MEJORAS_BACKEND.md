# Respuesta del backend a F1x (BCK-001 a BCK-009)

Dic 17, 2026 · Backend hanoit-api · Respuesta a [`specs/f1x-mejoras-backend/entrega-backend.md`](../../specs/f1x-mejoras-backend/entrega-backend.md)

Rama: `feature/f1x-mejoras-backend`. Aún no está desplegada en el entorno de pruebas (`https://hanoit:8000`);
avisaremos al publicarla. Contrato completo en la [guía de integración](./migration-guide.md) (§1, §2, §4,
§5 y §15) y en [`endpoints.md`](../api/endpoints.md). Swagger (`/v3/api-docs`) ya refleja todo lo de abajo.

## Resumen

| ID | Decisión | Qué cambia | Ajuste del frontend |
| --- | --- | --- | --- |
| BCK-001 | Aceptada | `app.frontend-url` por entorno; en dev `http://localhost:3000` y la verificación abre la SPA | Ninguno |
| BCK-002 | Aceptada (documentación) | El `user` del refresh es el mismo perfil que `GET /auth/me` | Ninguno |
| BCK-003 | Aceptada (documentación) | `INCORRECT_PASSWORD` (400) en el catálogo y en el OpenAPI de change-password | Ninguno |
| BCK-004 | Aceptada (código) | Un login correcto (200) ya no gasta cupo del rate limit | Opcional: volver a un proceso por archivo |
| BCK-005 | Aceptada (código) | `super_admin` lee usuarios de otro tenant con `?tenantId=` | Solo si EMP-001 lo usa |
| BCK-006 | Rechazada | `super_admin` sigue con 403 en Mi empresa, Invitaciones y Auditoría del tenant | Ninguno |
| BCK-007 | Aceptada (código) | Cabecera `X-Client-Channel`; 403 `ROLE_NOT_ALLOWED_ON_CLIENT` antes de emitir tokens | AJU-001 (datos en la sección final) |
| BCK-008 | Aceptada (código) | Email verificado obligatorio en producción, configurable por entorno | Mantener el estado de `EMAIL_NOT_VERIFIED` |
| BCK-009 | Aceptada (documentación) | El registro devuelve `plan: free` y el plan del trial en `tenant.trial` | Ninguno |

---

## BCK-001 — URL del frontend por entorno

**Aceptada.** `app.frontend-url` arma los enlaces de los correos de verificación
(`{url}/verify-email?token=`) y de restablecimiento (`{url}/reset-password?token=`). Se lee de la
variable `APP_FRONTEND_URL`, con un valor por defecto por perfil:

| Perfil | `app.frontend-url` | Exige email verificado |
| --- | --- | --- |
| `dev` | `${APP_FRONTEND_URL:http://localhost:3000}` | No |
| base / `prod` | `${APP_FRONTEND_URL:https://app.hanoit.com}` | Sí |

- El perfil `dev` ya no define `app.email-verification-link-base`: el correo de verificación abre la SPA
  en lugar del HTML del API.
- Para el entorno de pruebas basta arrancar con `APP_FRONTEND_URL=<URL donde corre ruteando-web>`.
- CORS admite `http://localhost:3000` además de `http://localhost:3010`.
- **CA-1** se comprueba a mano con el correo de `forgot-password`. **CA-2**: tabla de arriba, repetida en
  la guía §4 y en `endpoints.md`.

## BCK-002 — El refresh devuelve el usuario

**Aceptada (solo documentación).** `POST /auth/refresh` responde un `LoginResponse` cuyo `user` es el
mismo `UserProfileResponse` que devuelven el login y `GET /auth/me`:
`id`, `email`, `firstName`, `lastName`, `phone`, `role`, `tenantId`, `emailVerified`, `phoneVerified`,
`createdAt`. Al recargar la página basta con el refresh; `GET /auth/me` no es necesario. El ejemplo
del OpenAPI ya muestra el objeto completo.

## BCK-003 — `INCORRECT_PASSWORD`

**Aceptada (solo documentación).** `PUT /auth/change-password` con la contraseña actual incorrecta
responde **400** `INCORRECT_PASSWORD`.

- No suma intentos al bloqueo de cuenta (`loginAttempts`) ni cierra la sesión.
- Si la nueva no cumple la política o es igual a la actual: **400** `PASSWORD_POLICY_VIOLATION`.

Ambos códigos están en el catálogo de la guía §15, en `endpoints.md` y en el OpenAPI de change-password.

## BCK-004 — Límite de login

**Aceptada, con cambio de código.** El límite sigue en 5 intentos cada 15 minutos por IP + email, con
reposición continua de 1 intento cada 180 s. La diferencia es que **un login que responde 200 devuelve
el intento consumido**; solo agotan el cupo los que fallan (401, 400, 403, 423).

- El intento se descuenta al entrar la petición y se devuelve al responder 200. Más de 5 logins
  simultáneos con la misma IP + email pueden recibir 429 aunque todos sean correctos.
- No hay un cupo especial para `sdd-test`: con este cambio, la suite de sondas (logins correctos)
  ya no agota el límite.
- **CA-1**: la guía §4 y `endpoints.md` (Rate Limiting) explican el cupo, la reposición y que los
  logins correctos no cuentan. **CA-2**: con la rama desplegada, la suite completa no debería recibir 429.

## BCK-005 — `GET /users` para `super_admin`

**Aceptada, con cambio de código.** Las tres lecturas aceptan un parámetro opcional `tenantId`:

| Método | Ruta |
| --- | --- |
| GET | `/api/v1/users?tenantId=&role=&page=&size=&sort=` |
| GET | `/api/v1/users/{id}?tenantId=` |
| GET | `/api/v1/users/drivers?tenantId=` |

| Caso | Respuesta |
| --- | --- |
| Sin `tenantId` | Tenant del JWT (como hoy) |
| `super_admin` con un `tenantId` existente | Usuarios de ese tenant |
| `super_admin` sin tenant en el JWT y sin `tenantId` | **400** `BAD_REQUEST` (“tenantId query parameter is required…”) |
| `tenantId` que no es un ObjectId | **400** `BAD_REQUEST` |
| `tenantId` que no existe | **404** `NOT_FOUND` |
| `tenant_admin` con otro `tenantId` | **403** `FORBIDDEN` (el suyo propio se acepta) |

`POST`, `PUT` y `DELETE /users` no cambian: siempre actúan sobre el tenant del JWT.

## BCK-006 — `super_admin` en Mi empresa, Invitaciones y Auditoría

**Rechazada.** La matriz documentada es la correcta y no cambia. Para `super_admin`:

| Endpoint | Respuesta | Alternativa |
| --- | --- | --- |
| `GET /tenants/me` | **403** | `GET /tenants/{id}` |
| `GET /invitations` | **403** | Las invitaciones las gestiona el `tenant_admin` de cada empresa |
| `GET /audit-logs`, `GET /audit-logs/{id}` | **403** | `GET /audit-logs/admin?tenantId=` |

Las tres rutas son del tenant del usuario y `super_admin` administra la plataforma, no un tenant.
La maqueta (`emp-002`, `emp-003`, `emp-006`) debe seguir la guía. **CA-1**: la sonda debe esperar 403.

## BCK-007 — Login de `driver` en el panel web

**Aceptada, con cambio de código.** Contrato final:

- Cabecera: `X-Client-Channel` en `POST /api/v1/auth/login`. Valores: `web` o `mobile`. No distingue
  mayúsculas e ignora espacios. Está en la lista CORS permitida.
- `web` + usuario `driver` → **403** sin tokens:

  ```json
  {
    "error": "ROLE_NOT_ALLOWED_ON_CLIENT",
    "message": "Role driver cannot sign in from the web client",
    "timestamp": "2026-12-17T15:00:00Z",
    "path": "/api/v1/auth/login"
  }
  ```

- `mobile` admite todos los roles. Sin cabecera, el login se comporta como hoy, sin restricción de canal.
- Un valor distinto de `web` o `mobile` → **400** `BAD_REQUEST`.
- El 403 solo llega con la contraseña correcta: una contraseña incorrecta sigue dando 401
  `INVALID_CREDENTIALS`. No suma intentos al bloqueo y queda en auditoría como `auth.login.failed`
  con `reason: channel_not_allowed`.

## BCK-008 — Email verificado para iniciar sesión

**Aceptada, con cambio de código.** Lo controla `app.auth.require-verified-email`: `true` por defecto
y en producción, `false` en dev.

- **Login.** Orden de comprobaciones: contraseña → cuenta activa → email verificado → canal → tokens.
  Con la opción activa, un usuario sin verificar recibe:

  ```json
  {
    "error": "EMAIL_NOT_VERIFIED",
    "message": "Email not verified. Check your inbox or request a new verification email.",
    "timestamp": "2026-12-17T15:00:00Z",
    "path": "/api/v1/auth/login"
  }
  ```

  Es un **400**: no emite tokens ni suma intentos al bloqueo, y queda en auditoría con
  `reason: email_not_verified`. En dev nunca aparece. El frontend debe conservar ese estado
  (“Revisa tu correo” + reenviar).
- **`POST /users`.** Con la opción activa, el usuario creado por un admin queda con
  `emailVerified: false` y recibe el correo de verificación (24 h). Si el envío falla, el alta no
  falla. En dev no se envía.
- **`POST /auth/resend-verification`.** Sigue siendo público y ahora responde siempre **200**
  `{ "message": "Si el email existe, recibirás instrucciones de verificación." }`, aunque el email no
  exista o ya esté verificado (antes respondía 404). En esos casos no envía nada.
- Producción arranca limpia; no hay migración de usuarios existentes.

## BCK-009 — Plan del registro

**Aceptada (solo documentación).** `POST /auth/register` devuelve siempre `tenant.plan: "free"`.

- `trialPlan` acepta `basic`, `standard`, `premium` o `enterprise`.
- Con `trialPlan`, `tenant.trial` trae `{ plan, startsAt, endsAt, seatLimit: 2 }`: 14 días con los
  límites del plan elegido.
- Sin `trialPlan`, o con un valor fuera de la lista, `tenant.trial` es `null`.
- No existe el valor `trial_standard`; el ejemplo del OpenAPI estaba mal y ya está corregido.

---

## Datos para AJU-001 §6 (Diseño y restricciones técnicas)

| Dato | Valor |
| --- | --- |
| Endpoint | `POST /api/v1/auth/login` |
| Mecanismo del canal | Cabecera HTTP `X-Client-Channel` (no es un campo del body) |
| Valor que envía el panel web | `web` |
| Código del rechazo | HTTP **403**, `error: "ROLE_NOT_ALLOWED_ON_CLIENT"` |
| Tokens en el 403 | Ninguno: no hay `accessToken` ni `refreshToken` que guardar ni revocar |
| `/auth/logout` tras el 403 | No hace falta |
| Contraseña incorrecta de un `driver` en web | 401 `INVALID_CREDENTIALS` (el canal se evalúa después de la contraseña) |
| `driver` sin verificar en producción | 400 `EMAIL_NOT_VERIFIED` (la verificación se evalúa antes que el canal) |
| Valor de cabecera no válido | 400 `BAD_REQUEST` (error de programación, no del usuario) |
| CORS | `X-Client-Channel` está en `cors.allowed-headers` |

Con esto, CA-1 de AJU-001 se cumple mostrando `access.session.DRIVER_APP` ante el 403 con ese código.
La guarda de rol del frontend puede quedarse como defensa para logins sin cabecera.
