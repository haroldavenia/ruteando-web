# Contrato de integración frontend

Fuente para redactar los SDD de cada módulo. Catálogo de rutas:
[`../api/endpoints.md`](../api/endpoints.md). Ruteo:
[`../api/API_ROUTING_V3.md`](../api/API_ROUTING_V3.md). Geocoding:
[`../api/GEOCODING_API.md`](../api/GEOCODING_API.md).

El cruce de las 47 llamadas vivas del AngularJS (`master/`) está en la [sección 16](#16-cruce-ruteando-web--apiv1).
Las secciones 1–15 son el contrato nuevo; la 16 dice qué pantalla deja de llamar qué.

Base URL de desarrollo: `http://localhost:8000`. Prefijo único: **`/api/v1`**.
No hay alias `/api/*` ni `/hanoit/**`. Una llamada a esas rutas responde **403**.

Cada SDD de pantalla debe copiar de aquí: rol que entra, request, response, estados vacíos y la fila de error que esa pantalla pinta.

Respuesta del backend a los 31 pendientes del frontend (estado, contrato final y criterio de cierre de cada uno): [`BACKEND_PENDIENTES_RESPUESTA.md`](./BACKEND_PENDIENTES_RESPUESTA.md).

> **Cambios de contrato del 2026-11-17.** Refresh con rotación y 401 JSON (`INVALID_TOKEN` / `TOKEN_EXPIRED`); 401 y 403 de seguridad en JSON; `page` en `audit-logs`; `config` en `GET /tenants/me`; `stopType` `delivery` / `pickup`; `sort` con lista blanca; `boundary` de zonas en GeoJSON; tope de filas del CSV (`GET /packages/upload/limits` y 422); 409 al borrar un registro en uso; catálogos de solo lectura y escritura solo para admins.

> **Cambio de contrato del 2026-11-18.** Unidades de medida fijas de la plataforma: `GET /api/v1/units` (§1, Unidades). `config.defaultWeightUnit` y `config.defaultVolumeUnit` ya no existen en tenants: enviarlos responde 400 y ya no vienen en `GET /tenants/me`.

> **Cambios F1x del 2026-12-17 (BCK-001 a BCK-009).** Respuesta completa en [`RESPUESTA_F1X_MEJORAS_BACKEND.md`](./RESPUESTA_F1X_MEJORAS_BACKEND.md).
> - Login: cabecera opcional `X-Client-Channel: web|mobile`; con `web`, un `driver` recibe **403** `ROLE_NOT_ALLOWED_ON_CLIENT` (§4).
> - Login: **400** `EMAIL_NOT_VERIFIED` solo donde `app.auth.require-verified-email=true` (producción). En dev se entra sin verificar (§4).
> - Un login correcto (200) ya no gasta cupo del rate limit; solo cuentan los intentos fallidos.
> - `POST /auth/resend-verification` responde siempre 200 neutro (ya no 404).
> - `POST /users` envía el correo de verificación donde se exige email verificado (§5).
> - `super_admin` lee usuarios de otro tenant con `?tenantId=` en `GET /users`, `/users/{id}` y `/users/drivers` (§5).
> - Dev: `app.frontend-url` = `http://localhost:3000` (variable `APP_FRONTEND_URL`) y el correo de verificación abre la SPA (§4).

> **Contrato cerrado el 2026-11-24 (G19–G23).**
> - **G19.** El estado de una jornada recién planificada es `planning`. El filtro `GET /api/v1/journeys?status=` acepta solo `planning`, `in_progress`, `completed`, `failed` y `cancelled`. `planned` y `dispatched` responden **400**. Las jornadas ya guardadas como `completed` no se reescriben.
> - **G20.** `POST /api/v1/invitations/accept/{token}` responde **201** con `LoginResponse`: `message`, `accessToken`, `refreshToken`, `expiresIn` y `user`. Con esos tokens la sesión queda iniciada.
> - **G21.** Lugares cercanos: `GET /api/v1/places/nearby?lon=&lat=&maxDistance=`. `longitude` y `latitude` son de `GET /zones/containing` y de las posiciones del conductor.
> - **G22.** `POST /api/v1/billing/checkout` responde **201** `{ checkoutUrl, sessionId }`. `PUT /api/v1/billing/seats` responde **200** y `quantity` es un delta: aumentar 3 sobre 10 deja `previousQuantity` 10, `newQuantity` 13 y `tenant.seatLimit` 13.
> - **G23.** La colección incluye el borrado por lote de places, resource-types, resources, settings y users, y `GET /api/v1/packages/upload/limits`. No existe `GET /packages/status/{status}`: el filtro es `GET /packages?status=` y el cambio de uno es `PATCH /packages/{id}/status/{status}`.
> - **Búsqueda.** `GET /packages?q=G.01` es literal: el punto no es comodín y no coincide con `GX01`.

---

## 1. Convenciones que aplican a todas las pantallas

### Sesión

```
Authorization: Bearer <accessToken>
Content-Type: application/json
```

En el login, cada cliente se identifica con `X-Client-Channel`: el panel web envía `web` y la app del
conductor `mobile` (§4). La cabecera está en la lista CORS permitida.

| Token | Dónde vive | Duración |
|-------|------------|----------|
| `accessToken` | Memoria. No en `localStorage` | `expiresIn` segundos (1 h) |
| `refreshToken` | Persistencia del cliente | 7 días |

Claims que el cliente puede leer del JWT (RS256): `sub` (user id), `tenantId`, `role`.
El aislamiento es del servidor: **no enviar `tenantId` en el body**.

Renovación: `POST /api/v1/auth/refresh` `{ "refreshToken" }` → `LoginResponse` con un **par nuevo**.
Su `user` es el mismo `UserProfileResponse` que devuelven el login y `GET /auth/me`.
El refresh **rota**: el usado deja de valer y hay que guardar el nuevo. Hay un refresh por usuario,
así que un login en otro dispositivo invalida el anterior.

- **Single-flight obligatorio.** Una sola petición de refresh en curso; las demás llamadas que
  reciban 401 esperan su resultado. Dos refresh en paralelo con el mismo token hacen que uno falle.
- Si el refresh responde **401** (`INVALID_TOKEN` o `TOKEN_EXPIRED`), limpiar sesión y ir a login.
- Cualquier ruta protegida sin token o con uno vencido responde 401 JSON `UNAUTHORIZED`: es la
  señal para intentar el refresh una vez.
Logout: `POST /api/v1/auth/logout` `{ "refreshToken" }` → `{ "message": "Logout exitoso" }`.

### Paginación

Query `page` (base 0) y `size` (default 20).

```json
{ "content": [], "totalElements": 150, "totalPages": 8, "page": 0, "size": 20 }
```

Todos los listados paginados usan esta forma, incluido `audit-logs` (antes traía `number`).

**Orden.** `packages`, `journeys`, `places`, `resources`, `settings` y `users` aceptan
`sort=campo` o `sort=campo,asc|desc`. Un campo fuera de la lista blanca responde 400
`BAD_REQUEST` con los campos permitidos. Listas blancas y orden por defecto en
[`endpoints.md`](../api/endpoints.md#ordenamiento-sort).

### Fechas y coordenadas

- Instants en UTC ISO-8601: `2026-11-17T13:00:00Z`. No enviar fecha local sin zona.
- Excepción: `executionDate` de asignaciones es `YYYY-MM-DD`.
- Excepción: `timeInit` del messenger suelto es `HH:mm:ss`.
- GeoJSON Point: `{ "type": "Point", "coordinates": [longitud, latitud] }`.
- Waypoints de jornada: `coordinates` es el array `[lon, lat]` sin el wrapper.
- Teléfono, cuando se envía: E.164 `+[10 a 15 dígitos]`, ejemplo `+573001234567`.

### Unidades

El backend guarda y devuelve todas las magnitudes en **unidades fijas de la plataforma**. No se
configuran por tenant ni por usuario y el backend nunca convierte. `GET /api/v1/units` (cualquier
rol autenticado) las expone solo como información:

```json
{
  "weight":   { "key": "g",   "label": "Gramos" },
  "volume":   { "key": "cm3", "label": "Centímetros cúbicos" },
  "length":   { "key": "cm",  "label": "Centímetros" },
  "distance": { "key": "m",   "label": "Metros" },
  "duration": { "key": "s",   "label": "Segundos" },
  "dateTime": "ISO-8601 UTC"
}
```

(Cada unidad trae también `description`.) Leerlo una vez por sesión y cachearlo; no cambia en
tiempo de ejecución.

| Magnitud | Backend | Conversión típica en la UI |
|---|---|---|
| Peso | `g` | Mostrar kg = g / 1000. Al enviar: g = kg × 1000 |
| Volumen | `cm3` | Mostrar m³ = cm³ / 1 000 000; litros = cm³ / 1000 |
| Dimensiones | `cm` | Mostrar m = cm / 100 |
| Distancia | `m` | Mostrar km = m / 1000 |
| Duración | `s` | Mostrar min = s / 60, h = s / 3600 |

Reglas para el SDD:

- **Convertir siempre en el cliente.** Los formularios pueden capturar en kg, m³ o minutos, pero el
  body se envía en g, cm³, cm o segundos. Las respuestas llegan en las mismas unidades.
- **El CSV va en g y cm³.** Las columnas `weight` y `volume` de `POST /packages/upload` no se
  convierten; si el archivo del usuario viene en kg, convertirlo antes de subirlo (§8).
- **Comparaciones de capacidad.** El planificador compara números crudos: el peso del paquete y la
  capacidad del tipo de recurso deben estar en la misma unidad (g), o la flota parece 1000 veces
  más grande o más pequeña.
- **No hay unidades en el tenant.** `config.defaultWeightUnit` y `config.defaultVolumeUnit` no
  existen: `POST`/`PUT /tenants` con ellos responde **400** `VALIDATION_ERROR`.
- Los datos migrados del legacy ya están en g y cm³; no requieren conversión.

### IDs

ObjectId hex de 24 caracteres. En la UI son opacos.

### Error único

```json
{
  "error": "NOT_FOUND",
  "message": "Resource not found: 6650…",
  "timestamp": "2026-11-17T13:00:00Z",
  "path": "/api/v1/resources/6650…",
  "details": null
}
```

`VALIDATION_ERROR` trae `details` con un mapa campo → mensaje. Pintar el mensaje junto al input.
Los 401 y 403 que genera la capa de seguridad usan la misma forma (`UNAUTHORIZED`, `FORBIDDEN`), sin `details`.

**`PUT` sustituye el registro.** Un campo omitido queda en `null` o en su valor por defecto; el
frontend debe reenviar el registro completo sin los campos de solo lectura. Excepciones en
[`endpoints.md`](../api/endpoints.md#semántica-de-put). `PUT /auth/me` y `PUT /tenants/me`
actualizan solo lo enviado.

**Borrar un registro en uso** responde 409 `CONFLICT` con `details { referencedBy, ids }`
(tipo con recursos, lugar que es depósito o inicio/fin de un settings, settings con jornadas,
zona con lugares o paquetes, paquete en una jornada). La UI debe mostrar qué lo usa y no reintentar.
`429` incluye el header `Retry-After` (segundos). Deshabilitar el botón ese tiempo.

### Roles en JSON

El campo `role` de la API va en **minúsculas**: `super_admin` | `tenant_admin` | `agent` | `driver`.
El catálogo `GET /api/v1/master-domains/Role` usa esas mismas claves en minúsculas (sale del enum del backend), así que su `key` se puede enviar tal cual en `POST /users`.

### Contraseña

Mínimo 16 caracteres, una mayúscula, una minúscula, un dígito y un carácter de `@$!%*?&`.
Aplica a registro, reset, change-password y aceptación de invitación.

---

## 2. Quién ve qué

| Módulo | `super_admin` | `tenant_admin` | `agent` | `driver` |
|--------|:---:|:---:|:---:|:---:|
| Login, refresh, logout, me | sí | sí | sí | sí |
| Alta self-service, forgot/reset, OTP | público | público | público | público |
| Tenants (CRUD y activar) | sí | | | |
| Mi tenant, billing, invitaciones, audit del tenant | | sí | | |
| Usuarios del tenant | lectura (`?tenantId=`) | sí | | |
| Places, zones, resources, settings, packages, journeys, geocoding | sí | sí | sí | |
| Posiciones de flota | sí | sí | sí | |
| Rutas del día, reportar entrega, enviar GPS | | | | sí |
| Audit `/me`, preferencias, push | sí | sí | sí | sí |
| Unidades de medida (`GET /units`), catálogos (lectura) | sí | sí | sí | sí |
| Audit global, geocoding-config | sí | | | |

Una pantalla de `agent` no debe ofrecer checkout, invitaciones ni alta de usuarios: el API responde **403**.

`super_admin` no entra en `GET /tenants/me`, invitaciones ni `GET /audit-logs` del tenant (**403**): usa
`/tenants/**`, `GET /audit-logs/admin?tenantId=` y la lectura de usuarios con `?tenantId=`. El alta,
la edición y el borrado de usuarios siempre van contra el tenant de su JWT.

---

## 3. Mapa de SDD sugerido

| SDD | Pantallas | Sección |
|-----|-----------|---------|
| Identidad | Login, registro, verificar email, recuperar y cambiar clave, perfil | §4 |
| Organización | Mi empresa, usuarios, invitaciones, asientos | §5 |
| Suscripción | Plan, checkout, portal, facturas, uso | §6 |
| Maestros | Lugares, zonas, tipos de recurso, recursos, settings | §7 |
| Servicios | Paquetes, CSV, geocoding | §8 y [`GEOCODING_API.md`](../api/GEOCODING_API.md) |
| Planificación | Armar jornada, listado, detalle, mapa, métricas | §9 y [`API_ROUTING_V3.md`](../api/API_ROUTING_V3.md) |
| Operación | Mapa en vivo | §10 |
| App conductor | Mis rutas, navegación, entrega, GPS | §11 |
| Cuenta | OTP, push, preferencias, mi actividad | §12 |
| Plataforma | Tenants, config de geocoding | §13 |

---

## 4. Identidad

### Login — `POST /api/v1/auth/login` (público)

```
X-Client-Channel: web        # panel web; la app del conductor envía "mobile"
```

```json
{ "email": "owner@acme.com", "password": "MySecurePassw0rd!X" }
```

`email` se normaliza (trim + minúsculas). `X-Client-Channel` es opcional: sin ella no se restringe el
rol; un valor distinto de `web` o `mobile` responde **400** `BAD_REQUEST`. **200:**

```json
{
  "accessToken": "eyJ…",
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000",
  "expiresIn": 3600,
  "user": {
    "id": "6650…",
    "email": "owner@acme.com",
    "firstName": "Jane",
    "lastName": "Doe",
    "phone": "+573001234567",
    "role": "tenant_admin",
    "tenantId": "6651…",
    "emailVerified": true,
    "phoneVerified": false,
    "createdAt": "2026-11-01T10:00:00Z"
  }
}
```

Guardar `user` para el shell (nombre, rol, tenant). No hace falta un `GET /me` en el primer paint si el login acaba de responder; sí hace falta tras un refresh de página (`GET /api/v1/auth/me` devuelve el mismo `user` sin tokens).

| HTTP | `error` | UI |
|------|---------|----|
| 400 | `EMAIL_NOT_VERIFIED` | “Revisa tu correo” + acción de reenviar. Solo con `app.auth.require-verified-email=true` (producción); en dev no aparece |
| 400 | `BAD_REQUEST` | `X-Client-Channel` con un valor no válido (error del cliente, no del usuario) |
| 401 | `INVALID_CREDENTIALS` | Mensaje genérico. No decir si el email existe |
| 401 | `ACCOUNT_DISABLED` | Cuenta o tenant inactivo |
| 403 | `ROLE_NOT_ALLOWED_ON_CLIENT` | Un `driver` en el panel web: “Usa la app móvil” |
| 423 | `ACCOUNT_LOCKED` | Leer `details.lockedUntil` y mostrar la hora. No reintentar antes |
| 429 | `RATE_LIMIT_EXCEEDED` | 5 intentos / 15 min por IP + email |

Orden de comprobación: contraseña → cuenta activa → email verificado → canal. `EMAIL_NOT_VERIFIED` y
`ROLE_NOT_ALLOWED_ON_CLIENT` llegan solo con la contraseña correcta, no emiten tokens y no suman
intentos al bloqueo. Un login correcto (200) devuelve su cupo al rate limit: solo los fallos agotan
los 5 intentos.

Lockout: 5 fallos → 15 min; 10 → 1 h; 20+ → 24 h y correo al admin del tenant.

### Registro — `POST /api/v1/auth/register` (público, 201)

No devuelve tokens. El usuario queda sin sesión hasta verificar el correo.

```json
{
  "email": "owner@acme.com",
  "password": "MySecurePassw0rd!X",
  "firstName": "Jane",
  "lastName": "Doe",
  "phone": "+573001234567",
  "tenantName": "Acme Logistics",
  "country": "CO",
  "timezone": "America/Bogota",
  "companySize": "11-50",
  "industry": "logistics",
  "trialPlan": "standard"
}
```

Obligatorios: `email`, `password`, `firstName`, `lastName`, `tenantName`, `country`.
`phone`, `timezone`, `companySize`, `industry`, `trialPlan` son opcionales.
`trialPlan`: `basic` | `standard` | `premium` | `enterprise`. Si se envía, el trial dura **14 días** y el cupo es **2 asientos** (el admin + un invitado). Un tenant solo tiene un trial.

**201:**

```json
{
  "message": "Cuenta creada exitosamente. Revisa tu email para verificar tu cuenta.",
  "tenant": {
    "id": "6651…",
    "name": "Acme Logistics",
    "slug": "acme-logistics",
    "plan": "free",
    "trial": {
      "plan": "standard",
      "startsAt": "2026-11-17T15:00:00Z",
      "endsAt": "2026-12-01T15:00:00Z",
      "seatLimit": 2
    }
  },
  "user": {
    "id": "6650…",
    "email": "owner@acme.com",
    "firstName": "Jane",
    "lastName": "Doe",
    "role": "tenant_admin",
    "emailVerified": false
  }
}
```

`tenant.plan` es siempre `free` al registrarse. Con `trialPlan`, el plan que se prueba va en
`tenant.trial.plan` y el tenant tiene sus límites durante 14 días; sin `trialPlan` (o con un valor
fuera de la lista), `tenant.trial` es `null`. No existen valores como `trial_standard`.

Pantalla siguiente: “revisa el correo”, no el dashboard.
**409** `EMAIL_ALREADY_EXISTS`. **400** si la clave no cumple la política. **429**: 3 registros / hora / IP.

Reenviar correo: `POST /api/v1/auth/resend-verification` `{ "email" }` → siempre **200** `{ "message" }`,
también si el email no existe o ya está verificado (en esos casos no se envía nada).

### Verificar email

- Enlace del correo: apunta a la SPA, `{app.frontend-url}/verify-email?token=`, en todos los perfiles.
  Solo si un entorno define `app.email-verification-link-base` abre `GET /api/v1/auth/verify-email?token=`
  y recibe **HTML**; ningún perfil versionado lo define.

  | Perfil | `app.frontend-url` |
  |--------|--------------------|
  | `dev` | `${APP_FRONTEND_URL:http://localhost:3000}` |
  | base / `prod` | `${APP_FRONTEND_URL:https://app.hanoit.com}` |

  La misma URL arma los enlaces de reset de clave. CORS permite `http://localhost:3000` y `http://localhost:3010`.
- La SPA, cuando recibe el token en esa ruta, llama `POST /api/v1/auth/verify-email` `{ "token" }` y obtiene un `LoginResponse`: dejar la sesión iniciada y entrar al home.
- **400** `INVALID_TOKEN` si el token no existe o ya se usó (volver al inicio). **400** `TOKEN_EXPIRED` si venció a las 24 h (ofrecer reenviar).
- Las rutas `/verify-email` y `/reset-password` del correo no llevan `#`: un SPA con rutas hash debe redirigirlas. La invitación solo envía `invitation_token` a la plantilla de Brevo, que arma la URL.

### Recuperar clave (público)

1. `POST /api/v1/auth/forgot-password` `{ "email" }` → siempre `{ "message" }`. No revelar si el email existe. 3 por hora por email.
2. `POST /api/v1/auth/reset-password` `{ "token", "newPassword" }` → `{ "message" }`. Invalida todos los refresh tokens. El token del correo dura 1 h y llega como `{app.frontend-url}/reset-password?token=`.
   **400** `INVALID_TOKEN` si no existe o ya se usó; **400** `TOKEN_EXPIRED` si venció.

### Sesión ya iniciada

`PUT /api/v1/auth/change-password` `{ "currentPassword", "newPassword" }` → `{ "message" }`.
Tras el cambio, el refresh actual deja de valer: volver a login o pedir un par nuevo según el flujo que elija el SDD (el servidor invalida los refresh).

| HTTP | `error` | UI |
|------|---------|----|
| 400 | `INCORRECT_PASSWORD` | Error en el campo “contraseña actual”. No suma intentos al bloqueo de cuenta ni cierra la sesión |
| 400 | `PASSWORD_POLICY_VIOLATION` | La nueva no cumple la política o es igual a la actual |

`PUT /api/v1/auth/me` actualiza solo lo enviado:

```json
{ "firstName": "Jane", "lastName": "Doe", "phone": "+573001234567" }
```

Respuesta: `UserProfileResponse` (el mismo objeto `user` del login).

---

## 5. Organización

### Mi empresa — `tenant_admin`

`GET /api/v1/tenants/me`

```json
{
  "id": "6651…",
  "name": "Acme Logistics",
  "slug": "acme-logistics",
  "country": "CO",
  "timezone": "America/Bogota",
  "plan": "standard",
  "companySize": "11-50",
  "industry": "logistics",
  "billing": {
    "email": "billing@acme.com",
    "taxId": "900123456-1",
    "address": {
      "line1": "Cra 7 #71-21",
      "line2": null,
      "city": "Bogotá",
      "state": "DC",
      "postalCode": "110231",
      "country": "CO"
    }
  },
  "seats": { "limit": 10, "used": 4, "available": 6 },
  "trial": {
    "plan": "standard",
    "startsAt": "2026-11-01T00:00:00Z",
    "endsAt": "2026-11-15T00:00:00Z",
    "seatLimit": 2,
    "expired": true
  },
  "subscriptionStatus": "active",
  "config": {
    "maxDeposits": 50,
    "maxDrivers": 300,
    "maxRoutesMonthly": 100000,
    "maxAdmins": 10,
    "maxAddressesPerFile": 10000,
    "maxGeocodedAddresses": 10000,
    "maxDefaultResources": 50
  },
  "createdAt": "2026-11-01T00:00:00Z"
}
```

`config` trae solo los límites del plan. Las unidades no son del tenant: son de la plataforma y
se leen en `GET /api/v1/units` (§1, Unidades).

`seats.limit = -1` es ilimitado (enterprise). `trial` solo viene si el tenant tuvo trial.
`subscriptionStatus`: `trialing` | `active` | `past_due` | `canceled` | `unpaid`.

`PUT /api/v1/tenants/me`: `name` (obligatorio, ≤ 200), `country`, `timezone`, `companySize`, `industry`.
`PUT /api/v1/tenants/me/billing`: `billingEmail`, `taxId` (≤ 50), `billingAddress` con los campos de arriba.

### Usuarios — `tenant_admin`

| Método | Ruta | Notas |
|--------|------|-------|
| GET | `/api/v1/users?tenantId=&role=&page=&size=&sort=` | `role` en minúsculas. `tenantId` solo para `super_admin` |
| GET | `/api/v1/users/drivers?tenantId=` | Conductores activos, para los selectores |
| GET | `/api/v1/users/{id}?tenantId=` | |
| POST | `/api/v1/users` | Alta directa. Consume un asiento. Envía el correo de verificación donde se exige email verificado |
| PUT | `/api/v1/users/{id}` | Incluye activar (`active`) y cambiar `role` |
| DELETE | `/api/v1/users/{id}` | Soft delete. Libera el asiento |
| POST | `/api/v1/users/{id}/reset-password` | Envía el correo. No devuelve la clave |

Alta y edición:

```json
{
  "email": "ana@acme.com",
  "password": "MySecurePassw0rd!X",
  "firstName": "Ana",
  "lastName": "López",
  "phone": "+573001112233",
  "role": "agent",
  "identifierType": "citizen_id",
  "identifierValue": "1234567890",
  "avatar": "https://cdn.example/a.png"
}
```

**`tenantId` en las lecturas.** Sin él se usa el tenant del JWT. `super_admin` puede pasar cualquier
tenant; si su JWT no tiene tenant, el parámetro es obligatorio. Errores: **400** `BAD_REQUEST` si no es
un ObjectId o si un `super_admin` sin tenant lo omite; **404** `NOT_FOUND` si el tenant no existe;
**403** `FORBIDDEN` si un `tenant_admin` pide otro tenant (el suyo propio se acepta). `POST`, `PUT` y
`DELETE` ignoran el parámetro y usan el tenant del JWT.

**Alta y verificación.** Con `app.auth.require-verified-email=true` (producción), `POST /users` crea al
usuario con `emailVerified: false` y le envía el correo de verificación (24 h). No podrá iniciar sesión
hasta verificar; si el correo se pierde, reenviar con `POST /auth/resend-verification`. En dev no se
envía y el usuario entra directamente.

En `PUT`, omitir `password` si no se cambia. `role` es obligatorio en el alta.
`identifierType`: `citizen_id` | `itin` | `plate` | `code` | `license` (catálogo `IdentifierType`). Es opcional; un valor fuera del catálogo responde 400 `BAD_REQUEST`.
**Licencia del conductor:** los conductores migrados del legacy traen `identifierType = "license"` e `identifierValue` = número de licencia (`licenceNumber`). `license` forma parte del catálogo `IdentifierType` (label “Driver License”). No existe un campo `licenseNumber`.

`UserResponse`: `id`, `tenantId`, `email`, `firstName`, `lastName`, `phone`, `role`, `identifierType`, `identifierValue`, `avatar`, `active`, `lastLoginAt`, `createdAt`, `updatedAt`.

Activar a alguien cuando `seats.available` es 0 → **409** `SEAT_LIMIT_EXCEEDED`.
Desactivar (`active: false`) libera el cupo. El SDD de usuarios debe mostrar `used/limit` tomado de `/tenants/me` antes de habilitar “activar” o “invitar”.

### Invitaciones — `tenant_admin`, aceptar es público

`POST /api/v1/invitations`

```json
{
  "email": "driver@acme.com",
  "role": "driver",
  "metadata": { "firstName": "Luis", "lastName": "Gómez", "phone": "+573009998877" }
}
```

`role` solo `agent` o `driver`. No se invita a un `tenant_admin` por esta vía.
**201** `InviteResponse`: `id`, `tenantId`, `email`, `role`, `status` (`pending`), `expiresAt` (7 días), `invitedBy` `{ id, firstName, lastName }`, `createdAt`.

| Método | Ruta | Auth |
|--------|------|------|
| GET | `/api/v1/invitations?status=pending` | `tenant_admin`. `status`: `pending` \| `accepted` \| `expired` \| `revoked` |
| DELETE | `/api/v1/invitations/{id}` | Revoca una pendiente |
| POST | `/api/v1/invitations/{token}/resend` | Reenvía el correo |
| GET | `/api/v1/invitations/accept/{token}` | Público. Preview |
| POST | `/api/v1/invitations/accept/{token}` | Público. Crea la cuenta y deja sesión iniciada |

Preview:

```json
{
  "email": "driver@acme.com",
  "role": "driver",
  "tenantName": "Acme Logistics",
  "inviterName": "Jane Doe",
  "expiresAt": "2026-11-24T15:00:00Z"
}
```

Aceptar:

```json
{
  "firstName": "Luis",
  "lastName": "Gómez",
  "phone": "+573009998877",
  "password": "MySecurePassw0rd!X",
  "identifierType": "citizen_id",
  "identifierValue": "1234567890"
}
```

Obligatorios: `firstName`, `lastName`, `password`. La respuesta es **201** y un `LoginResponse` (`message`, `accessToken`, `refreshToken`, `expiresIn`, `user`). Guardar los dos tokens: la sesión queda iniciada.
**410** `INVITATION_TOKEN_GONE` si el token venció, se revocó o ya se usó.
**409** `SEAT_LIMIT_EXCEEDED` si el cupo se llenó entre el envío y la aceptación.
**429**: 20 invitaciones / hora / tenant.

---

## 6. Suscripción — `tenant_admin`

`enterprise` no se compra aquí. Checkout, upgrade y cambio de asientos con `plan = enterprise` → **422** `ENTERPRISE_PLAN_SELF_SERVICE`.

| Método | Ruta | Body | Respuesta |
|--------|------|------|-----------|
| GET | `/api/v1/billing/subscription` | | Suscripción, o **404** si aún no hay (trial o free) |
| POST | `/api/v1/billing/checkout` | ver abajo | **201** `{ checkoutUrl, sessionId }` |
| POST | `/api/v1/billing/portal` | `{ "returnUrl" }` | `{ portalUrl }` |
| POST | `/api/v1/billing/upgrade` | `{ plan, billingInterval }` | Plan nuevo, mismos asientos |
| PUT | `/api/v1/billing/seats` | `{ "op": "increase"\|"decrease", "quantity": N }` | Cupo nuevo |
| POST | `/api/v1/billing/cancel` | | Cancela al fin del periodo |
| GET | `/api/v1/billing/invoices` | | Lista de facturas |
| GET | `/api/v1/billing/usage` | | Cupos del plan |

Checkout (el front debe mandar URLs absolutas de retorno):

```json
{
  "plan": "standard",
  "billingInterval": "monthly",
  "initialQuantity": 5,
  "successUrl": "https://app.example/billing/success",
  "cancelUrl": "https://app.example/billing/cancel"
}
```

`plan`: `basic` | `standard` | `premium`. `billingInterval`: `monthly` | `annual` (el anual ya trae el 20 % en el price de Stripe). `initialQuantity` ≥ 1.
Redirigir el navegador a `checkoutUrl`. Al volver por `successUrl`, refrescar `GET /billing/subscription` y `GET /tenants/me`: el webhook puede tardar unos segundos, así que un 404 inmediato no es un fallo de pago.

`SubscriptionResponse`: `id`, `plan`, `billingInterval`, `status`, `quantity` (asientos comprados), `unitAmount`, `amount` (céntimos), `currency`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `canceledAt`, `latestInvoiceId`, `latestInvoiceStatus`, `latestInvoicePdfUrl`.

`quantity` es un delta, no el cupo final. Subir 3 cuando hay 10 responde **200** con `subscription.previousQuantity` 10, `subscription.newQuantity` 13 y `tenant.seatLimit` 13. Bajar asientos por debajo de `seats.used` → **422** `SEAT_DECREASE_BLOCKED`. El SDD debe calcular `quantityActual - N >= seats.used` y deshabilitar el control, y además pintar el 422 si llega.

`CancelSubscriptionResponse`: `cancelAtPeriodEnd`, `currentPeriodEnd`, `message`. El plan sigue activo hasta `currentPeriodEnd`. Después el tenant pasa a free (2 asientos) y el servidor desactiva usuarios de más. La UI solo informa; no desactiva usuarios en ese momento.

Factura: `id`, `number`, `status`, `amountPaid` (céntimos), `currency`, `created`, `pdfUrl`.

Uso (`BillingUsageResponse`), para la barra de cupos:

```json
{
  "plan": "standard",
  "seats": { "limit": 10, "used": 4, "available": 6, "usagePercent": 40.0 },
  "limits": {
    "deposits": { "limit": 20, "used": 3, "usagePercent": 15.0 },
    "drivers": { "limit": 50, "used": 8, "usagePercent": 16.0 },
    "routesMonthly": { "limit": 100000, "used": 1200, "usagePercent": 1.2, "resetsAt": "2026-12-01T00:00:00Z" },
    "admins": { "limit": 5, "used": 1, "usagePercent": 20.0 },
    "addressesPerFile": { "limit": 5000 }
  },
  "subscription": {
    "status": "active",
    "billingInterval": "monthly",
    "currentPeriodEnd": "2026-12-17T00:00:00Z",
    "cancelAtPeriodEnd": false
  },
  "trial": null
}
```

`addressesPerFile` no tiene consumo: es el tope del CSV. `limit = -1` es ilimitado.

`past_due`: banner de pago fallido y botón al portal. No bloquear la operación en el cliente; el servidor decide.

---

## 7. Maestros operativos

Todos exigen sesión. El listado es paginado salvo donde se indica. Soft delete en places, resources, resource-types y settings (`active: false`). Las zonas se borran de verdad.

`POST /api/v1/{recurso}/batch-delete` con `{ "ids": ["…"] }` en places, resource-types, resources, settings, users y journeys. Tope **100** ids; más que eso es **422** y no se borra ninguno. La respuesta es **200** `{ "results": [ { "id", "status", "error" } ] }` para poder mostrar «X de N». `status` es `deleted`, `not_found` o `conflict`. En `conflict`, `error` repite el 409 de hoy: `{ "code": "CONFLICT", "message", "details": { "referencedBy", "ids" } }`. Un conflicto no corta el resto del lote.

### Lugares — `/api/v1/places`

```json
{
  "name": "Bodega Norte",
  "type": "depot",
  "address": "Cra 65A #67F-15, Medellín",
  "location": { "type": "Point", "coordinates": [-75.5636, 6.2518] },
  "phoneNumber": "+573001234567",
  "contactName": "María García",
  "zoneId": "6650…"
}
```

Obligatorios: `name` (≤ 100), `location`. `type`: `depot` | `warehouse` | `store` | `office` | `custom`.

`PlaceResponse` añade `id`, `tenantId`, `active`, `createdAt`, `updatedAt`.
`GET /api/v1/places?type=&page=&size=&sort=` (default `name,asc`).
`DELETE` responde **409** `CONFLICT` si el lugar es depósito de un recurso (`referencedBy: "resources"`) o inicio/fin de un settings activo (`"settings"`).
`GET /api/v1/places/nearby?lon=&lat=&maxDistance=` — `maxDistance` en metros, default 5000. `lon` va primero. Este endpoint no acepta `longitude` ni `latitude`; esos nombres son de zonas y de la posición del conductor.

### Zonas — `/api/v1/zones`

```json
{
  "name": "Zona Centro",
  "code": "ZC",
  "color": "#33FF57",
  "boundary": {
    "type": "Polygon",
    "coordinates": [[[-74.08, 4.60], [-74.06, 4.60], [-74.06, 4.62], [-74.08, 4.62], [-74.08, 4.60]]]
  }
}
```

`name` obligatorio ≤ 100. `code` alfanumérico ≤ 10, único en el tenant. `color` `#RRGGBB`.
`ZoneResponse`: `id`, `tenantId`, `name`, `code`, `boundary`, `color`, `isActive`, `createdAt`, `updatedAt`.
`GET /api/v1/zones/containing?longitude=&latitude=` devuelve las zonas del tenant cuyo polígono cubre el punto.

`boundary` es opcional y va en GeoJSON estándar tanto en request como en response: `type = "Polygon"`, al menos un anillo, cada anillo con 4 o más posiciones `[lon, lat]` y cerrado (primer punto = último). Si no cumple, **400** `BAD_REQUEST`. El editor de polígonos ya puede usar este API.
`DELETE` borra físicamente; responde **409** si la zona la usan lugares (`"places"`) o paquetes (`"packages"`).

### Tipos de recurso — `/api/v1/resource-types`

```json
{
  "category": "Van",
  "name": "NHR REWARD EURO IV",
  "osrmProfile": "driving",
  "capacity": { "weight": 2500000, "volume": 12000000 },
  "measure": { "height": 180, "width": 160, "depth": 320 },
  "restriction": { "minWeight": 0, "maxWeight": 50000, "minVolume": 0, "maxVolume": 500000 },
  "gasMileage": 32.0
}
```

Obligatorios: `category` (≤ 50), `name` (≤ 100). `osrmProfile`: `driving` | `cycling` | `walking`.
Filtro de activos: `GET /api/v1/resource-types?active=true`.
`capacity.weight` y `restriction.*Weight` en gramos (2 500 000 g = 2,5 t), `capacity.volume` y `restriction.*Volume` en cm³ (12 000 000 cm³ = 12 m³), `measure` en cm. `restriction` es el rango aceptado **por paquete**. El backend no convierte (§1, Unidades).
`DELETE` desactiva; responde **409** si hay recursos no eliminados de ese tipo (`referencedBy: "resources"`).

### Recursos (vehículo + turno) — `/api/v1/resources`

```json
{
  "resourceTypeId": "6650…",
  "driverId": "6650…",
  "name": "Van Norte #1",
  "licensePlate": "ABC-123",
  "depotId": "6650…",
  "shiftStartUtc": "2026-11-17T12:00:00Z",
  "shiftDurationSec": 28800,
  "breakDurationSec": 3600,
  "quantity": 1,
  "isDefault": false,
  "allowedPackageTypes": ["delivery"],
  "allowedZoneIds": ["6650…"]
}
```

Obligatorios: `resourceTypeId`, `depotId`, `shiftStartUtc`, `shiftDurationSec` (≥ 1), `breakDurationSec` (≥ 0).
`GET /api/v1/resources?resourceTypeId=&isActive=&active=&page=&size=&sort=` (default `name,asc`).
`PUT /api/v1/resources/{id}/driver/{driverId}` asigna conductor. `DELETE /api/v1/resources/{id}/driver` lo quita.

La respuesta enriquece `resourceType` `{ id, name, capacity, osrmProfile }` y `assignedUser` `{ id, firstName, lastName, email }`. El formulario puede mostrar el nombre sin una segunda petición.

### Settings de planificación — `/api/v1/settings`

```json
{
  "description": "CVRPTW Zona Norte",
  "routeTopology": "round_trip",
  "restrictionType": "resource_vs_time",
  "placeStartId": "6650…",
  "placeEndId": "6650…",
  "evaluateWeight": true,
  "evaluateVolume": false,
  "evaluateItineraryZone": false,
  "fixedRoutes": 5,
  "lengthOfStay": 600,
  "typeLengthOfStay": "fixed",
  "shiftStartUtc": "2026-11-17T12:00:00Z",
  "shiftDurationSec": 28800,
  "breakDurationSec": 3600,
  "resourceIds": ["6650…"]
}
```

Catálogos:

| Campo | Claves |
|-------|--------|
| `routeTopology` | `depot_to_depot`, `round_trip`, `open_delivery`, `open_pickup`, `flexible` |
| `restrictionType` | `fixed_routes`, `resource_vs_time`, `time_windows` |
| `typeLengthOfStay` | `fixed`, `define_itinerary` |

`lengthOfStay`, `shiftDurationSec` y `breakDurationSec` van en **segundos**.
`fixedRoutes` solo aplica si `restrictionType = fixed_routes`.
Activos: `GET /api/v1/settings?active=true`. `DELETE` desactiva, no borra; responde **409** si una jornada no eliminada usa el settings (`referencedBy: "journeys"`).
Listado: `GET /api/v1/settings?page=&size=&sort=` (default `createdAt,desc`).

La respuesta añade `placeStart`, `placeEnd` (`{ id, name, location }`), `resources` (`[{ id, name, licensePlate, resourceTypeName }]`), `globalShiftActive` (`shiftDurationSec >= 0`) y `globalBreakActive`.

---

## 8. Paquetes

`POST /api/v1/packages` y `PUT /api/v1/packages/{id}`:

```json
{
  "guideNumber": "G010",
  "name": "Paquete #42",
  "serviceType": "delivery",
  "address": "Calle 100 #15-20, Bogotá",
  "standardizedAddress": "CL 100 15 20, BOGOTA, COLOMBIA",
  "location": { "type": "Point", "coordinates": [-74.0721, 4.6097] },
  "geocodingScore": 95,
  "geocodingStatus": "match",
  "city": "Bogotá",
  "country": "CO",
  "postalCode": "110111",
  "zoneId": "6650…",
  "weight": 2500,
  "volume": 15000,
  "pieceNumber": 1,
  "measure": { "height": 20, "width": 30, "depth": 25 },
  "durationStay": 600,
  "timeWindow": { "startUtc": "2026-11-17T13:00:00Z", "endUtc": "2026-11-17T16:00:00Z" },
  "category": "electronics",
  "goodsTags": ["fragile"],
  "customerId": "C-19",
  "receiver": { "name": "Ana", "phone": "+573001112233", "email": "ana@cliente.com" },
  "sender": { "name": "Bodega", "phone": "+573009990000", "email": "bodega@acme.com" },
  "observation": "Entregar en portería",
  "status": "pending"
}
```

Obligatorio: `serviceType` (`pickup` | `delivery` | `mixed`).
`status`: `pending` | `attended` | `unattended` | `cancelled`.
`country` en este DTO es de 2 letras. `durationStay` en segundos. `weight` (gramos) y `volume` (cm³) ≥ 0; `measure` en cm. El ejemplo es un paquete de 2,5 kg y 15 litros.

Listados: `GET /api/v1/packages?page=&size=&sort=`, `?status=`, `?serviceType=`. Se pueden combinar. Orden por defecto `createdAt,desc`.
`?q=` busca sin distinguir mayúsculas en `guideNumber`, `name` y `address`, y se combina con `page`, `status` y `serviceType`. El texto es literal: `q=G.01` coincide con `guide g.01 north` y no con `GX01`, porque el punto no es comodín. Más de 80 caracteres responde **422**. Una guía parcial como `G01` sí coincide.
Cambio de estado de uno: `PATCH /api/v1/packages/{id}/status/{status}`. `PUT` conserva `status` y `pieceNumber` aunque no se envíen.
Cambio de estado de varios: `PATCH /api/v1/packages/status` con `{ "ids": ["…"], "status": "unattended", "reason": "customer_absent" }`. `reason` es opcional y vale para todos, con las mismas reglas que el PATCH de uno. Un status desconocido o un `reason` que no aplica responde **422** y no escribe ninguno. Si la petición es válida, **200** `{ "results": [ { "id", "status": "updated"|"not_found" } ] }`. Un audit `package.status.change` por paquete actualizado. Tope 100 ids.
`DELETE` responde **409** si el paquete está en una jornada no eliminada (`referencedBy: "journeys"`). Los paquetes no tienen borrado por lote.

**Carga masiva (CSV).** Antes de subir, `GET /api/v1/packages/upload/limits` → `{ maxRows, maxAddressesPerFile, effectiveLimit }`; lo puede leer un `agent`. Mostrar `effectiveLimit` en la pantalla y avisar si el archivo lo supera.
`POST /api/v1/packages/upload` responde:

| HTTP | Cuándo | UI |
|------|--------|----|
| 200 | Siempre que el archivo se pudo leer, aunque haya filas inválidas o guías duplicadas | Resumen + tabla de `errors[]` con `row` (línea del archivo) y `message` |
| 400 `BAD_REQUEST` | Vacío, no es CSV, sin cabecera o sin columna `address` | Mensaje del backend |
| 422 `UNPROCESSABLE_ENTITY` | Más filas que `effectiveLimit`; `details {limit, rows}`; no guarda nada | “El archivo tiene N filas; el máximo es M” |

Una guía repetida en el archivo o ya cargada en el tenant es un error de fila, no un 409; re-subir el mismo archivo es seguro. Acepta BOM, `;` como delimitador y comillas. Las columnas `weight` y `volume` van en **gramos** y **cm³**; si la plantilla del usuario está en kg o m³, el front convierte antes de subir o rechaza el archivo. Columnas y mensajes por fila en [`GEOCODING_API.md`](../api/GEOCODING_API.md) §4.

Un paquete sin `location` no debería entrar a `journeys/plan`. El SDD de “listos para rutear” filtra `geocodingStatus` en `match` o `manual`.

---

## 9. Planificación

Flujo de la pantalla “armar jornada”:

1. Cargar settings activos, recursos activos y paquetes con coordenada.
2. El usuario elige un settings y un conjunto de paquetes.
3. `POST /api/v1/journeys/plan?mode=packages|messenger` con `{ settingsId, packageIds, name, date }`.
4. Pintar el **201**, que ya trae `routes[]`, `waypoints` y `resourceSummary`. El `status` de esa jornada es `planning`. No hace falta un GET inmediato.
5. Si el plan puede pasar de 60 s (del orden de 2000 paquetes), usar el mismo POST con `async=true`. La respuesta es **202** `{ jobId, status: "queued" }`. Consultar `GET /api/v1/journeys/plan/jobs/{jobId}` hasta `succeeded` (entonces `GET /journeys/{journeyId}`) o `failed` (`error.code` y `error.message`). Un **429** significa que la cola del proceso está llena: reintentar el POST, no el cálculo. Esa cola no es Rabbit (Rabbit solo difunde posiciones del conductor): un hilo, 20 en espera. Un `failed` con `BAD_REQUEST` o `NOT_FOUND` no se reintenta solo. Un fallo del motor de rutas (`ROUTING_ENGINE_UNAVAILABLE`) se reintenta una vez dentro del mismo job; si vuelve a fallar, el GET queda `failed`.
6. Si `invalidPackageIds` o algún `badPackageIds` viene con ids, mostrarlos como no asignados.

`mode=packages` es el VRP (peso, volumen, jornada, zonas). `mode=messenger` son rutas fijas; el settings debe tener `restrictionType = fixed_routes`.

Listado (`GET /api/v1/journeys`) **no trae `routes`**. El detalle y el mapa usan `GET /api/v1/journeys/{id}`.
Para refrescar solo el estado de las paradas, `GET /api/v1/journeys/{id}/package-statuses`. No devuelve la jornada. Cada parada con `packageId` sale como `{ routeIndex, sequence, stopType, packageId, status, statusReason }`, leídos del paquete actual. Una parada de depósito no se incluye. Si el paquete ya no existe, la parada viene con `status` y `statusReason` nulos. Jornada de otro tenant: **404**.
Filtro: `?status=` con `planning` | `in_progress` | `completed` | `failed` | `cancelled`. Una jornada recién planificada queda en `planning`. `planned` y `dispatched` responden **400**. Las jornadas guardadas antes de este cambio pueden seguir en `completed` y no se reescriben.
`DELETE /api/v1/journeys/{id}` es soft delete. El lote es `POST /api/v1/journeys/batch-delete` (mismo contrato que el de los maestros).

Paradas: `stopType` es `depot`, `delivery` o `pickup` (según `serviceType` del paquete; `mixed` da `delivery`). Las de servicio traen `packageId` y `packageInfo { id, trackingCode, address, status }`; `trackingCode` es la guía. Jornadas anteriores al 2026-11-17 o migradas pueden traer `stopType = service`.
La última parada vuelve al depósito solo si `routeTopology` es `round_trip` o `depot_to_depot`.
Unidades de la respuesta: `distance*` en metros, `duration*` y `avgStayTime` en segundos, `weight*` en gramos, `volume*` en cm³, `*Percent` 0–100 (§1, Unidades). La UI convierte (m → km, s → min, g → kg).
Listado paginado con `sort` (default `createdAt,desc`).
Medido el 2026-11-19 (`mode=packages`, Bogotá): 100 paquetes ~5,5 s, 500 ~31 s y 2000 ~137 s. 100 y 500 caben en los 60 s del proxy. Para 2000, `async=true` evita el corte: el 201 síncrono no cambia. Un corte del proxy en el modo síncrono sigue siendo un error recuperable y no se reintenta en automático, porque la jornada puede haberse guardado.

**Navegación** (`GET /journeys/{id}/navigations` y `/{routeIndex}`): `RouteNavigation { routeIndex, osrmVersion, instructionsLegacy, viaPointsLegacy, legs[], snappedWaypoints[] }`. Con `osrmVersion = "v5"`, leer `legs[].steps[]` (`maneuver {type, modifier, location, bearingBefore, bearingAfter}`, `name`, `distance`, `duration`, `geometry`, `mode`). Con `"v4"`, solo `instructionsLegacy`.

Contrato completo de `routes[]`, navegación y métricas: [`API_ROUTING_V3.md`](../api/API_ROUTING_V3.md) §6.

La previsualización de una polilínea suelta (sin guardar) usa `/api/v1/routing/route`, no `/plan`.

---

## 10. Operación de flota

El conductor de cada vehículo se asigna en el recurso (`PUT /api/v1/resources/{id}/driver/{driverId}`,
§7) y sus rutas salen de las jornadas planificadas (§9 y §11). No hay un recurso aparte de
"asignaciones".

### Posiciones — panel

| Método | Ruta | Uso |
|--------|------|-----|
| GET | `/api/v1/positions` | Último punto de cada conductor del tenant, del más nuevo al más viejo |
| GET | `/api/v1/positions/{driverId}` | Último punto de un conductor. **404** si no ha reportado |

`VehiclePositionResponse`: `id`, `driverId`, `resourceId` (vehículo asignado, puede ser `null`),
`longitude`, `latitude`, `address`, `recordedAt` (UTC).
`longitude`/`latitude` van en campos planos (no GeoJSON) en este recurso.

Sin tiempo real para el panel (no hay WebSocket ni SSE): **polling**. Cada 30 s es aceptable para
la API. La frecuencia con que llega el GPS la fija la app móvil, no el backend; no tiene sentido
pedir más rápido que eso.

---

## 11. App del conductor — rol `driver`

| Método | Ruta | Uso |
|--------|------|-----|
| GET | `/api/v1/driver/routes` | Rutas asignadas al conductor del token |
| GET | `/api/v1/driver/routes/{journeyId}/{routeIndex}` | Paradas + navegación |
| POST | `/api/v1/driver/positions` | Enviar GPS. **201** con el punto guardado |
| PUT | `/api/v1/driver/packages/report` | Resultado de una entrega |

Ítem del listado: `journeyId`, `journeyName`, `routeIndex`, `name`, `date`, `geoJson`, `startRouteUtc`, `finishRouteUtc`, `distanceTraveled` (m), `duration` (s), `waypointCount`, `status`.

Detalle: lo anterior más `resourceId`, `weightUsed` (g), `volumeUsed` (cm³), `waypoints[]` y `navigation`.
Cada parada: `sequence`, `stopType`, `packageId`, `placeId`, `coordinates` `[lon, lat]`, `arrivalUtc`, `departureUtc`, `distance`, `distanceAccum`, `duration`, `durationAccum`.
`navigation.instructionsLegacy` es la lista turn-by-turn que ya consumía la app anterior.

GPS:

```json
{ "longitude": -74.08, "latitude": 4.65, "address": "Calle 100", "recordedAt": "2026-11-19T14:35:12Z" }
```

El conductor sale del token: el body no lleva `driverId`. `recordedAt` es la hora de la lectura en
el dispositivo (UTC, opcional; si falta se usa la del servidor). El servidor también publica el punto para consumidores externos. La app no abre un websocket: el canal en vivo del panel es `GET /api/v1/positions` (polling o el mecanismo que defina el SDD).

Reporte de entrega:

```json
{ "packageId": "6650…", "status": "unattended", "reason": "customer_absent", "observation": "Nadie en casa" }
```

`status`: `attended` | `unattended` | `cancelled` (y `pending` si se revierte). `packageId` y `status`
son obligatorios. `reason` es opcional: una clave de `GET /api/v1/package-status-reasons?status=`
que aplique a ese status. Respuesta: `id`, `name`, `guideNumber`, `status`, `statusReason`,
`observation`. **400** status inválido, **404** paquete de otro tenant, **422** motivo que no aplica.

---

## 12. Cuenta: OTP, push, preferencias, actividad

### OTP (público)

`POST /api/v1/notifications/otp/send`

```json
{ "recipient": "+573001112233", "channel": "sms", "purpose": "phone_verification" }
```

`channel`: `sms` | `email`. `purpose`: `phone_verification` | `login_2fa` | `email_2fa`.
SMS exige E.164. Email exige correo. **200** solo si Twilio o Brevo aceptan el envío: `{ otpId, expiresInSeconds: 300, channel, message }`.
Si el proveedor rechaza el envío, send y resend responden **502** `OTP_DELIVERY_FAILED` y no hay `otpId`. El mensaje es fijo; el cuerpo del proveedor no se devuelve. Tratar el 502 como fallo y ofrecer reintento.
El `message` del 200 ya viene enmascarado (“terminado en **1222”). Mostrarlo tal cual.

`POST /api/v1/notifications/otp/resend` `{ otpId, channel, recipient }` regenera el código y **no alarga** el vencimiento. `expiresInSeconds` es lo que queda.

`POST /api/v1/notifications/otp/verify` `{ "otpId", "code" }` con `code` de 6 dígitos.
**200** `{ "verified": true }`. **400** `INVALID_OTP` y `details.attemptsRemaining`. **410** `OTP_EXPIRED`. **422** `MAX_ATTEMPTS_EXCEEDED` (3 intentos de verificación) o `MAX_RESENDS`.

Topes: 3 envíos / hora / destinatario, 2 reenvíos por `otpId`, 5 verificaciones / 15 min / `otpId`.

### Push (sesión)

`POST /api/v1/notifications/push/register` `{ "deviceToken", "platform": "android"|"ios"|"web" }` → `{ "registered": true, "deviceCount": N }` con N ≤ 5. Si ya hay 5, se descarta el más viejo.
`DELETE /api/v1/notifications/push/unregister` `{ "deviceToken" }` → **204**.

### Preferencias

`GET /api/v1/notifications/preferences` devuelve el objeto aunque nunca se haya guardado:

```json
{
  "email": { "billing": true, "security": true, "product": true, "invitations": true },
  "sms": { "otp": true, "alerts": false },
  "push": { "routeUpdates": true, "journeyCompleted": true, "billing": false }
}
```

`PUT` es un merge: enviar solo los booleanos que cambian. `sms.otp` no se puede apagar; si el cliente manda `false`, el servidor lo deja en `true` y responde el objeto completo.

### Mi actividad

`GET /api/v1/audit-logs/me?page=&size=&action=&entityType=&dateFrom=&dateTo=` para cualquier rol.
El ítem de `/me` no trae IP. El del admin sí: `id`, `action`, `entityType`, `entityId`, `description`, `actorEmail`, `actorRole`, `changes`, `ipAddress`, `createdAt`.
`GET /api/v1/audit-logs` y `/{id}` son de `tenant_admin`. `GET /api/v1/audit-logs/admin?tenantId=` es de `super_admin`.
`dateFrom` y `dateTo` son Instant UTC e inclusivos, en las tres rutas de listado. Si `dateFrom` es posterior a `dateTo`, **400**.
Las tres rutas de listado devuelven `PageResponse` con `page` (base 0), como el resto de la API.

---

## 13. Plataforma — `super_admin`

### Tenants

`POST /api/v1/tenants`

```json
{
  "name": "Acme Logistics",
  "slug": "acme-logistics",
  "taxId": "900123456-1",
  "country": "CO",
  "timezone": "America/Bogota",
  "plan": "enterprise",
  "config": {
    "maxDeposits": 100,
    "maxDrivers": 500,
    "maxRoutesMonthly": -1,
    "maxAdmins": 20,
    "maxAddressesPerFile": 10000,
    "maxGeocodedAddresses": -1,
    "maxDefaultResources": 50
  }
}
```

`slug`: minúsculas, números y guiones. `country`: dos letras mayúsculas. `timezone` obligatorio.
`config` lleva solo límites del plan. Las unidades no se configuran: `config.defaultWeightUnit` o
`config.defaultVolumeUnit` en el body responden **400** `VALIDATION_ERROR` (ver §1, Unidades).
`TenantResponse` repite esos campos más `id`, `isActive`, `createdAt`, `updatedAt`.
Lookup: `GET /api/v1/tenants/slug/{slug}`.

Activar o desactivar (no hay DELETE):

```json
{ "active": false, "reason": "Impago" }
```

`PATCH /api/v1/tenants/{id}`. `reason` acompaña la desactivación.

### Otros

| Método | Ruta | Respuesta |
|--------|------|-----------|
| GET / PUT | `/api/v1/admin/geocoding-config` | Singleton. Ver geocoding §5 |

No hay migración de datos desde el backend anterior: la plataforma arranca en limpio y cada tenant
carga sus datos con la API (alta, CSV de paquetes, maestros).

---

## 14. Catálogos para armar selects

`GET /api/v1/master-domains` lista todos. `GET /api/v1/master-domains/{code}` uno.
`GET /api/v1/master-domains/{code}/values` solo los valores.
Cada valor: `key`, `label`, `description`, `active`, `sortOrder`. Ordenar por `sortOrder` y ocultar `active = false`.
Los doce catálogos de la tabla siguiente (todos menos `MeasurementUnit`) salen de los enums del backend: no están en la base, `id` es `null` y siempre coinciden con lo que el backend valida.

| `code` | Para qué campo |
|--------|----------------|
| `OsrmProfile` | `resourceType.osrmProfile` |
| `RouteTopology` | `settings.routeTopology` |
| `RestrictionType` | `settings.restrictionType` |
| `TypeLengthOfStay` | `settings.typeLengthOfStay` |
| `IdentifierType` | `user.identifierType` |
| `ServiceType` | `package.serviceType` |
| `PackageStatus` | `package.status` |
| `GeocodingStatus` | `package.geocodingStatus` |
| `Role` | `user.role` (claves en minúsculas, §1) |
| `JourneyStatus` | `journey.status` |
| `PlaceType` | `place.type` |
| `StopType` | `waypoint.stopType` |
| `MeasurementUnit` | etiquetas de unidades (`key` = unidad, `category` = magnitud). Más cómodo: `GET /api/v1/units` |
| `audit_actions` | filtro `action` de los audit logs (editable) |

Para el motivo de un estado de paquete (`package.statusReason`) no hay catálogo global: cada tenant tiene los suyos en `GET /api/v1/package-status-reasons?status={status}&active=true` (ver [endpoints](../api/endpoints.md#package-status-reasons-apiv1package-status-reasons)). Al cambiar el status, enviar el motivo con `PATCH /api/v1/packages/{id}/status/{status}?reason={key}`; un motivo que no existe, está inactivo o no aplica al status responde **422**.

Alta de un valor (`tenant_admin` o `super_admin`): `POST /api/v1/master-domains/{code}/values` `{ key, label, description, sortOrder }`.
`PATCH /api/v1/master-domains/{code}/values/{key}/toggle` invierte `active`. Otros roles reciben **403**.
Los catálogos son **globales**: un valor nuevo aparece para todos los tenants.
Solo `audit_actions` es editable. Los doce catálogos de enum y `MeasurementUnit` son de solo lectura: escribir en ellos responde **422** con `details { code, readOnlyCodes }`. La pantalla de catálogos no debe ofrecer “añadir” ni “desactivar” en esos trece.

---

## 15. Errores que un SDD debe asignar a un estado de pantalla

| HTTP | `error` | Pantalla |
|------|---------|----------|
| 400 | `VALIDATION_ERROR` | Formulario. `details` por campo. Incluye unidades enviadas en `config` de tenants |
| 400 | `BAD_REQUEST` | Argumento mal formado (id, `tenantId`, coordenadas, CSV, `X-Client-Channel`) |
| 400 | `INVALID_OTP` | Input del código. Mostrar `details.attemptsRemaining` |
| 400 | `INVALID_TOKEN` | Enlace de verificación o reset inexistente o ya usado → volver al inicio |
| 400 | `TOKEN_EXPIRED` | Enlace de verificación o reset vencido → ofrecer reenviar |
| 400 | `EMAIL_NOT_VERIFIED` | Login, solo donde se exige email verificado (producción). Ofrecer reenviar |
| 400 | `INCORRECT_PASSWORD` | Cambiar clave: la actual no coincide |
| 400 | `PASSWORD_POLICY_VIOLATION` | Registro, reset, cambio de clave o invitación |
| 401 | `UNAUTHORIZED` | Sesión ausente o JWT inválido → intentar refresh una vez; si falla, login |
| 401 | `INVALID_TOKEN` | Refresh inexistente, revocado o ya rotado → login |
| 401 | `TOKEN_EXPIRED` | Refresh caducado → login |
| 401 | `INVALID_CREDENTIALS` | Login |
| 401 | `ACCOUNT_DISABLED` | Login |
| 403 | `FORBIDDEN` | Rol insuficiente o dato de otro tenant |
| 403 | `ROLE_NOT_ALLOWED_ON_CLIENT` | Login de un `driver` con `X-Client-Channel: web` → indicar la app móvil |
| 404 | `NOT_FOUND` | El id no existe en el tenant. Incluye suscripción ausente |
| 409 | `CONFLICT` | Único violado (slug, código de zona, `guideNumber`; para la guía `details { field, value }`), o borrado de un registro en uso: `details { referencedBy, ids }` |
| 409 | `EMAIL_ALREADY_EXISTS` | Registro o invitación |
| 409 | `SEAT_LIMIT_EXCEEDED` | Alta, activación o aceptación de invitación |
| 410 | `OTP_EXPIRED` | Pedir un código nuevo |
| 410 | `INVITATION_TOKEN_GONE` | Invitación |
| 422 | `UNPROCESSABLE_ENTITY` | Regla de negocio: CSV sobre el tope (`details {limit, rows}`), catálogo de solo lectura (`details {code, readOnlyCodes}`) |
| 422 | `MAX_ATTEMPTS_EXCEEDED` | OTP |
| 422 | `MAX_RESENDS` | OTP |
| 422 | `ENTERPRISE_PLAN_SELF_SERVICE` | Billing |
| 422 | `SEAT_DECREASE_BLOCKED` | Bajar asientos |
| 423 | `ACCOUNT_LOCKED` | Login. `details.lockedUntil` |
| 429 | `RATE_LIMIT_EXCEEDED` | Header `Retry-After` |
| 500 | `INTERNAL_ERROR` | Fallo inesperado o del proveedor de geocoding |
| 502 | `ROUTING_ENGINE_UNAVAILABLE` | `routing/nearest` o `routing/messenger` sin OSRM. Ofrecer reintento |
| 502 | `OTP_DELIVERY_FAILED` | Twilio o Brevo rechazaron el OTP. No hay `otpId`. Ofrecer reintento |
| 502 | `STRIPE_INTEGRATION_ERROR` | Billing. Ofrecer reintento |

---

## 16. Cruce ruteando-web → `/api/v1`

Inventario de lo que `master/js` llama hoy. No es el mapa de controllers retirados
([`../api/ENDPOINT_MIGRATION_MAP.md`](../api/ENDPOINT_MIGRATION_MAP.md)): allí están los paths
del backend viejo, que no coinciden siempre con los del front.

Bases que arma `master/js/custom/config/constant.js`:

| Base | URL que usa el front | Ahora |
|------|----------------------|-------|
| OAuth / cuenta | `http://hanoit:9000` | `POST /api/v1/auth/*` en el mismo host de la API |
| API v1 | `http://hanoit:9000/hanoit/api/v1` | `/api/v1/*` |
| Delivery v2 | `http://app.ruteando.co:9000/hanoit/v2/delivery` (hardcoded en `osrmHttp.js`) | `/api/v1/routing/*` y `/api/v1/journeys/plan` |

Esas tres bases responden **403**. No hay periodo en el que convivan.

Auth vieja: header `Authorization: Basic SEFOT0lULUFQUDoxMjM0NTY=` (`HANOIT-APP:123456`) y
`client_id` / `client_secret` en el query. Desaparece. El resto de llamadas ya mandaba
`Bearer`; se conserva el header, cambia el token (sección 1). `authResponseInterceptor.js`
deja de buscar `error: invalid_token` y redirige a login ante un **401**.

Los listados del front usan `$resource` con `isArray: true`. La respuesta nueva es la página
de la sección 1 (`content`, no un arreglo suelto).

### 16.1 Las 47 llamadas vivas

#### Cuenta — 6 (`authHttp.js`, base OAuth)

| # | Front | Ahora | Adaptación |
|---|-------|-------|------------|
| 1 | `POST /oauth/token` `grant_type=password`, `username`, `password`, `client_id`, `client_secret`, `scope` | `POST /api/v1/auth/login` `{ email, password }` | JSON. Sin Basic ni client secret. Guarda `accessToken` en memoria, no `access_token` en `localStorage` |
| 2 | `POST /oauth/token` `grant_type=refresh_token` | `POST /api/v1/auth/refresh` `{ refreshToken }` | Sin `client_id` ni `client_secret`. Lo disparan `main.js` y `resincTknRefresh.js` |
| 3 | `POST /singup` `{ username, password, password_repeat }` | `POST /api/v1/auth/register` | Crea tenant + `tenant_admin`. No devuelve tokens. El formulario pide `tenantName`, `country` y el resto de la sección 4. Duplicado: `EMAIL_ALREADY_EXISTS`, no `UserDuplicateException` |
| 4 | `POST /singup/activate` `{ token }` (ruta `/activate/:token`) | `POST /api/v1/auth/verify-email` `{ token }` | Devuelve `LoginResponse`: dejar la sesión iniciada. El `GET` homónimo es el HTML del correo, no lo llama la SPA |
| 5 | `POST /forgotPassword` `{ email }` | `POST /api/v1/auth/forgot-password` `{ email }` | Siempre el mismo `{ message }`, exista o no el correo |
| 6 | `POST /forgotPassword/reset` `{ token, password, password-repeat }` | `POST /api/v1/auth/reset-password` `{ token, newPassword }` | `password-repeat` se queda en el formulario. Invalida los refresh |

#### Tipos de vehículo — 5 (`vehicletypes_http.js`, `/typevehicle`)

El path del front es singular. El controller viejo del backend era `/typevehicles`.

| # | Front | Ahora |
|---|-------|-------|
| 7 | `GET /typevehicle` | `GET /api/v1/resource-types?page=&size=` |
| 8 | `POST /typevehicle` | `POST /api/v1/resource-types` |
| 9 | `PUT /typevehicle/:id` | `PUT /api/v1/resource-types/{id}` |
| 10 | `DELETE /typevehicle/:id` | `DELETE /api/v1/resource-types/{id}` (soft: `active=false`) |
| 11 | `DELETE /typevehicle?ids=` | Sin equivalente. Borrar en bucle la fila 10, o quitar el borrado múltiple |

`weight` / `volume` pasan a `capacity`, en gramos y cm³ como en el legacy (sin conversión). `restriction.minWeight|maxWeight|minVolume|maxVolume` conserva el objeto `restriction`. Hay que enviar `category` y `name`. Perfil OSRM: `osrmProfile` (`driving`, `cycling`, `walking`).

#### Vehículos — 5 (`vehicles_http.js`, `/vehicles`)

| # | Front | Ahora |
|---|-------|-------|
| 12 | `GET /vehicles` | `GET /api/v1/resources?page=&size=` |
| 13 | `POST /vehicles` | `POST /api/v1/resources` |
| 14 | `PUT /vehicles/:id` | `PUT /api/v1/resources/{id}` |
| 15 | `DELETE /vehicles/:id` | `DELETE /api/v1/resources/{id}` (soft) |
| 16 | `DELETE /vehicles?ids=` | Sin equivalente. Mismo criterio que la fila 11 |

No es un rename. El alta exige `resourceTypeId`, `depotId` (un lugar), `shiftStartUtc`, `shiftDurationSec` (≥ 1) y `breakDurationSec` (≥ 0). El conductor, si se asigna en el mismo formulario, va en `driverId` o después con `PUT /api/v1/resources/{id}/driver/{driverId}`.

#### Conductores — 5 (`drivers_http.js`, `/driver`)

| # | Front | Ahora |
|---|-------|-------|
| 17 | `GET /driver` | `GET /api/v1/users/drivers` para el combo. El listado paginado es `GET /api/v1/users?role=driver` |
| 18 | `POST /driver` | `POST /api/v1/users` con `role: "driver"` |
| 19 | `PUT /driver/:id` | `PUT /api/v1/users/{id}` |
| 20 | `DELETE /driver/:id` | `DELETE /api/v1/users/{id}` (soft, libera el asiento) |
| 21 | `DELETE /driver?ids=` | Sin equivalente. Mismo criterio que la fila 11 |

Deja de ser un recurso propio. Hace falta email, contraseña de 16 caracteres (sección 1) y un asiento libre. Lo crea un `tenant_admin`. Sin cupo: **409** `SEAT_LIMIT_EXCEEDED`. Desactivar es `PUT` con `active: false`, no un delete distinto.

#### Servicios asignados — 1 (`assignedservices_http.js`, `/assignedservice`)

| # | Front | Ahora |
|---|-------|-------|
| 22 | `POST /assignedservice` (conductor + vehículo, sin fecha) | `PUT /api/v1/resources/{id}/driver/{driverId}` |

No hay recurso de asignaciones. El vehículo de un conductor es el recurso con `driverId` y sus rutas salen de las jornadas (`GET /api/v1/driver/routes`). La pantalla de servicios asignados pasa a ser la asignación de conductor del formulario de recursos (§7).

#### Lugares — 5 (`places_http.js`, `/places`)

| # | Front | Ahora |
|---|-------|-------|
| 23 | `GET /places` | `GET /api/v1/places?page=&size=` |
| 24 | `POST /places` | `POST /api/v1/places` |
| 25 | `PUT /places/:id` | `PUT /api/v1/places/{id}` |
| 26 | `DELETE /places/:id` | `DELETE /api/v1/places/{id}` (soft) |
| 27 | `DELETE /places?ids=` | Sin equivalente. Mismo criterio que la fila 11 |

`location` deja de ser lat/lon sueltos y pasa a GeoJSON `[lon, lat]`. Ese lugar es el `depotId` del recurso y el `placeStartId` / `placeEndId` del settings. Ya no se reenvía como `depot` dentro del optimizador.

#### Catálogos — 4 (`catalogs_http.js`, `/catalogs`)

| # | Front | Ahora |
|---|-------|-------|
| 28 | `GET /catalogs` | `GET /api/v1/master-domains` |
| 29 | `POST /catalogs` | Sin equivalente. No se crea un dominio nuevo |
| 30 | `PUT /catalogs/:id` | Sin equivalente. Un valor nuevo es `POST /api/v1/master-domains/{code}/values` |
| 31 | `DELETE /catalogs/:id` | Sin equivalente. Apagar un valor: `PATCH /api/v1/master-domains/{code}/values/{key}/toggle` |

La pantalla de catálogos no se migra 1:1. Los selects de la app salen de los códigos de la sección 14. Las claves de `Role` en el catálogo van en minúsculas, igual que en el body (sección 1).

#### Configuraciones — 5 (`settings_http.js`, `/settings`)

| # | Front | Ahora |
|---|-------|-------|
| 32 | `GET /settings` | `GET /api/v1/settings?page=&size=` (activos: `?active=true`) |
| 33 | `POST /settings` | `POST /api/v1/settings` |
| 34 | `PUT /settings/:id` | `PUT /api/v1/settings/{id}` |
| 35 | `DELETE /settings/:id` | `DELETE /api/v1/settings/{id}` desactiva (`active=false`), no borra |
| 36 | `DELETE /settings?ids=` | Sin equivalente. Mismo criterio que la fila 11 |

Diccionario del formulario en §16.2. Contrato del body en la sección 7.

#### Jornadas — 4 (`journeyHttp.js`, `/journeys`)

| # | Front | Ahora |
|---|-------|-------|
| 37 | `GET /journeys/summary` | `GET /api/v1/journeys?page=&size=`. No trae `routes` |
| 38 | `GET /journeys/:id` | `GET /api/v1/journeys/{id}`. Trae rutas, paradas y geometría para mapa, timeline y export |
| 39 | `DELETE /journeys/:id` | `DELETE /api/v1/journeys/{id}` (soft) |
| 40 | `DELETE /journeys?ids=` | Sin equivalente. Mismo criterio que la fila 11 |

`getJourneys()`, `getChartData()` y `getPlaces()` no existían en el servicio viejo y siguen sin existir. `read` y `update` de jornadas tampoco se usan: no hay `PUT /journeys/{id}`.

#### Carga, visitas, geocoding y optimización — 7

| # | Front | Ahora |
|---|-------|-------|
| 41 | `POST /journey/upload?name=` (multipart, Bearer) | `POST /api/v1/packages/upload` campo `file` |
| 42 | `GET /routes` (`visits_controller.js`) | Sin colección. Las paradas están en `routes[].waypoints` del detalle de jornada. `json/visits.json` sigue siendo mock local |
| 43 | `POST /geocoding` con el modelo del formulario (`id`, `country`, `city`, `address`) | `POST /api/v1/geocoding` `{ address }` |
| 44 | `POST /reverse_geocoding` `{ location: { x: lon, y: lat } }` | `POST /api/v1/reverse-geocoding` con GeoJSON Point |
| 45 | `POST /hanoit/v2/delivery/optimalRouteOfPointCloud` | `POST /api/v1/routing/optimizations` |
| 46 | `POST /hanoit/v2/delivery/optimisationForMessenger` | `POST /api/v1/journeys/plan?mode=messenger` |
| 47 | `POST /hanoit/v2/delivery/optimisationForPackages` | `POST /api/v1/journeys/plan?mode=packages` |

El detalle de 41 y de 45–47 está en §16.3. El de 43–44, en [`../api/GEOCODING_API.md`](../api/GEOCODING_API.md).

`path.api.optimalRouteOfPointCloud` y `path.api.optimisationForMessenger` bajo `/v1` en `constant.js` no se usan: el front llama la v2 hardcoded. `/hanoit/v3/routing/single` tampoco lo llama este cliente; su sucesor (`POST /api/v1/routing/route`) es para una polilínea suelta, no para estas 47 llamadas. `geocode_address_list` tampoco.

### 16.2 Settings: del formulario viejo al body nuevo

| Campo en `settings_form_controller.js` | Campo nuevo | Regla |
|----------------------------------------|-------------|-------|
| `roadRestrictionType = TIME` | `restrictionType: "time_windows"` | Dispara `plan?mode=packages` |
| `roadRestrictionType = RESOURCE_TIME` | `restrictionType: "resource_vs_time"` | Igual, con peso y volumen |
| `roadRestrictionType = FIXED_ROUTES` | `restrictionType: "fixed_routes"` | `fixedRoutes == 1` puede seguir en el optimizador efímero; si es mayor, `plan?mode=messenger` |
| `fixedRoutes` | `fixedRoutes` | Solo se lee cuando `restrictionType` es `fixed_routes` |
| `backToStartPoint = true` | `routeTopology: "round_trip"` | El depósito ya no viaja dentro del optimizador |
| `backToStartPoint = false` | `routeTopology: "open_delivery"` | Última milla sin regreso |
| depósito elegido en el itinerario | `placeStartId` y, si vuelve, `placeEndId` | ObjectId de `/api/v1/places` |
| `initTime`, `finishTime` | `shiftStartUtc` + `shiftDurationSec` | Inicio en UTC. La duración es el tramo en segundos, no una hora de fin |
| `typeLengthOfStay = FIXED` | `typeLengthOfStay: "fixed"` | |
| `typeLengthOfStay = DEFINE_ITINERARY` | `typeLengthOfStay: "define_itinerary"` | La estadía por parada va en `package.durationStay` |
| `lengthOfStay` | `lengthOfStay` | Sigue en segundos |
| `evaluateWeight`, `evaluateVolume`, `evaluateItineraryZone` | mismos nombres | |
| `evaluateRestrictionPackage` | no existe | Los límites quedan en `resourceType.restriction` |
| `settingResource[]` (`typeVehicle`, `quantity`) | `resourceIds` | Antes se crean el tipo y el recurso (`quantity`, `depotId`). El settings apunta a recursos, no a tipos |

`breakDurationSec` no estaba en el formulario viejo y es parte del recurso, no del settings, salvo que se quiera un descanso global (`settings.breakDurationSec`).

### 16.3 Optimizadores y el CSV

Hoy `itinerary_controller.js` no guarda nada: arma `cargoInput` + `configuration` y navega a `app.routes.list` con `response.data`. Dos de esos tres métodos ya no existen. `journeys/plan` no acepta ese cuerpo: exige `settingsId` y `packageIds` persistidos.

```mermaid
flowchart LR
  csv[CSV upload] --> packages[Paquetes persistidos]
  depot[Lugar deposito] --> settings[Settings]
  fleet[Resources] --> settings
  packages --> plan["POST /journeys/plan"]
  settings --> plan
  plan --> detail[JourneyResponse 201]
```

| Condición en el itinerario | Llamada vieja | Qué hacer |
|----------------------------|---------------|-----------|
| `FIXED_ROUTES` y `fixedRoutes == 1` | `optimalRouteOfPointCloud` | Sigue vivo en `POST /api/v1/routing/optimizations`. Acepta el mismo `CargoConfig`, ahora con JWT. La respuesta no es un `JourneyResponse`: no queda jornada para el listado ni para el PDF. Para guardarla, crear paquetes y settings y llamar `plan?mode=messenger` con `fixedRoutes = 1` |
| `FIXED_ROUTES` y `fixedRoutes > 1` | `optimisationForMessenger` | El método no existe. `POST /api/v1/journeys/plan?mode=messenger`. El efímero `POST /api/v1/routing/messenger` usa `RequestMessenger`, no `CargoConfig` |
| `TIME` o `RESOURCE_TIME` | `optimisationForPackages` | El método no existe. `POST /api/v1/journeys/plan?mode=packages` |

`/api/v1/routing/optimizations/point-route` y `/collection` no sustituyen a ninguna de estas tres llamadas.

El bug `itinerary[i].weigth` deja de importar: el peso se guarda en el paquete (`weight`, en gramos) antes de planificar. `city: 'BOGOTA'` fijo, `maxiumTime`, `maxiumWeight` y `maxiumVolume` no se envían. La capacidad está en el tipo de recurso; el turno, en el recurso y en el settings.

Upload (fila 41):

- Se quita `?name=`. El título de la jornada va en `plan.name`.
- La respuesta deja de traer `routes[0].packages`. Es `{ totalRows, successCount, errorCount, errors: [{ row, message }] }` con HTTP 200 aunque haya filas malas. `row` es la línea del archivo (la cabecera es la 1). Un archivo sobre el tope responde 422 (§8).
- El itinerario en memoria desaparece. Después del upload la pantalla lista `GET /api/v1/packages`, el usuario elige settings y llama a `plan`. El **201** ocupa el lugar de `response.data`.

`date` del optimizador era `yyyy-MM-dd`. En `plan` es un `Instant` UTC opcional; el algoritmo usa el settings.

### 16.4 Lo que no migra 1:1

- Basic `HANOIT-APP:123456`, `client_id`, `client_secret` y el body `application/x-www-form-urlencoded` del token.
- `error: invalid_token`. La sesión caída es **401** `UNAUTHORIZED`.
- `POST /singup` como alta de un usuario suelto. Ahora abre un tenant.
- `DELETE ?ids=` en tipos, vehículos, conductores, lugares, settings y jornadas. No queda ningún query `ids` en los controllers; el borrado es de uno en uno y cada uno puede dar 409 si el registro está en uso.
- `licenceNumber` del conductor como campo propio: ahora es `identifierValue` con `identifierType = "license"` (§5).
- POST, PUT y DELETE de un catálogo entero.
- `GET /routes` y `GET /journeys/summary` como recursos propios.
- Servicios asignados como recurso propio: el conductor se asigna en el recurso.
- `CargoConfig` (`cargoInput`, `configuration`, `resource[]`, `restriction[]`) en messenger y en packages.
- `routes[0].packages` como resultado del CSV.
- Conductor sin email, sin contraseña y sin asiento.
- Vehículo sin tipo, depósito ni turno.
- Coordenadas `location.x` / `location.y` en geocoding y lugares. Siguen en campos planos solo en posiciones de flota, que este front no llama.

Billing, invitaciones, OTP, zonas, posiciones y la app del conductor no están entre estas 47 llamadas. Siguen documentados en las secciones 6 y 10–13 como capacidad nueva.

### 16.5 Tabla corta

| Antes (path real del front) | Ahora |
|-----------------------------|-------|
| `POST /oauth/token` password | `POST /api/v1/auth/login` |
| `POST /oauth/token` refresh | `POST /api/v1/auth/refresh` |
| `POST /singup` | `POST /api/v1/auth/register` |
| `POST /singup/activate` | `POST /api/v1/auth/verify-email` |
| `POST /forgotPassword` | `POST /api/v1/auth/forgot-password` |
| `POST /forgotPassword/reset` | `POST /api/v1/auth/reset-password` |
| `/hanoit/api/v1/typevehicle` | `/api/v1/resource-types` |
| `/hanoit/api/v1/vehicles` | `/api/v1/resources` |
| `/hanoit/api/v1/driver` | `/api/v1/users` con `role=driver` |
| `/hanoit/api/v1/assignedservice` | `PUT /api/v1/resources/{id}/driver/{driverId}` |
| `/hanoit/api/v1/places` | `/api/v1/places` |
| `/hanoit/api/v1/catalogs` | `/api/v1/master-domains` (solo lectura y valores) |
| `/hanoit/api/v1/settings` | `/api/v1/settings` |
| `GET /hanoit/api/v1/journeys/summary` | `GET /api/v1/journeys` |
| `GET /hanoit/api/v1/journeys/:id` | `GET /api/v1/journeys/{id}` |
| `GET /hanoit/api/v1/routes` | waypoints del detalle de jornada |
| `POST /hanoit/api/v1/journey/upload` | `POST /api/v1/packages/upload` |
| `POST /hanoit/api/v1/geocoding` | `POST /api/v1/geocoding` `{ address }` |
| `POST /hanoit/api/v1/reverse_geocoding` | `POST /api/v1/reverse-geocoding` |
| `POST /hanoit/v2/delivery/optimalRouteOfPointCloud` | `POST /api/v1/routing/optimizations` |
| `POST /hanoit/v2/delivery/optimisationForMessenger` | `POST /api/v1/journeys/plan?mode=messenger` |
| `POST /hanoit/v2/delivery/optimisationForPackages` | `POST /api/v1/journeys/plan?mode=packages` |
| Listado arreglo / `{ list, total }` | `{ content, totalElements, totalPages, page, size }` |
| `location.x` / `location.y` | GeoJSON `[lon, lat]` |

Renombres: Vehicle → Resource, TypeVehicle → ResourceType, Driver → User `role=driver`, Catalog → MasterDomain, `roadRestrictionType` → `restrictionType` con los valores de §16.2.
