# BCK-017: Rotación de la clave JWT y del keystore TLS publicados, y revocación de sesión al cambiar el rol

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Aceptada |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | ACC-006 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/refresh`, `GET /auth/me`, `PUT /users/{id}` |
| Autor / Fecha | Claude (Cowork), preguntas del backend durante BCK-016 / 2026-12-24 |

## 1. Problema observado

Durante BCK-016 el backend encontró que **la clave privada JWT y el keystore TLS que están en uso se publicaron en el historial de `origin/main` en 2024**. Con esa clave, cualquiera que haya tenido acceso al repositorio puede firmar un token con cualquier rol (incluido `super_admin`) y cualquier `tenantId`. Es un incidente de seguridad y va antes que el resto.

El backend lo implementa como BCK-017 (rotación) y BCK-017b (al cambiar el rol de un usuario se revocan sus sesiones). Los dos tienen efectos visibles para el panel: un 401 tras la rotación y un 401 `INVALID_TOKEN` cuando cambia el rol.

## 2. Contrato propuesto

**Rotación (decidido):**

- Nuevo par RSA y nuevo keystore TLS; si el certificado lo emitió una CA, se revoca el anterior. No se reescribe el historial: con las claves rotadas, las viejas no sirven. Solo se purgaría si el repositorio fue público o lo exige un cumplimiento normativo.
- El JWT lleva `kid` en el encabezado, para que la próxima rotación conviva con la clave anterior sin cortar sesiones.
- Los secretos salen del repositorio: gestor de secretos (en EC2, AWS Secrets Manager o SSM Parameter Store) inyectado por variables de entorno. Escaneo de secretos (gitleaks o trufflehog) en pre-commit y en la CI.
- Escaneo de todo el historial; lo que aparezca (Stripe, Brevo, Twilio, ArcGIS, MongoDB…) se rota.
- Estimación de la exposición (¿el repositorio fue público?, ¿quién tuvo acceso, hay forks?, ¿la auditoría muestra acciones raras de `super_admin` o entre tenants?), revisada por Seguridad de la Información.
- Procedimiento de rotación documentado.

**Efecto en el panel.** El refresh token es un UUID guardado en la base y no depende de la clave: un access token firmado con la clave vieja responde 401, el panel renueva una vez y sigue sin pedir login.

**Cambio de rol (BCK-017b).** Cambiar el rol de un usuario revoca sus refresh tokens; su siguiente refresh responde 401 `INVALID_TOKEN` y el panel vuelve al login con «Tu sesión terminó, vuelve a iniciar sesión». No hace falta un código nuevo.

**Respuesta pedida al backend** (`RESPUESTA_BCK017.md`), por cada caso: código HTTP, `error` y si el refresh siguiente funciona:

1. access token firmado con la clave vieja;
2. refresh tras la rotación;
3. access token de un usuario al que le cambian el rol, dentro y fuera de la ventana de caché de 30 s;
4. refresh de ese usuario;
5. si un `tenant_admin` cambia su propio rol, ¿pierde su sesión?

Y la fecha y hora de la rotación en el entorno de pruebas, para correr las sondas justo antes y después.

## 3. Criterios de aceptación

- **CA-1** — Dado un access token emitido antes de la rotación, Cuando lo uso después, Entonces 401 JSON y el refresh siguiente responde 200 con un par nuevo (sonda `[BCK-017 CA-1]`)
- **CA-2** — Dado un token nuevo, Entonces su encabezado trae `kid` (sonda `[BCK-017 CA-2]`)
- **CA-3** — Dado un usuario con sesión, Cuando un admin le cambia el rol, Entonces su refresh responde 401 `INVALID_TOKEN` y, a más tardar 30 s después, su access token responde 401 (sonda `[BCK-017 CA-3]`)
- **CA-4** — Dado la respuesta del backend sincronizada, Entonces incluye la tabla de los cinco casos de §2, la confirmación de que los secretos salieron del repositorio, el escaneo del historial con lo rotado y la estimación de exposición, sin ningún valor secreto (sonda `[BCK-017 CA-4]`)

## 4. Ajuste del frontend

Sin ajuste del frontend: ACC-001 y ACC-006 ya intentan un solo refresh ante un 401 y, si el refresh responde 401, limpian la sesión y vuelven al login. Las sondas lo confirman. CA-3 corre en una empresa desechable registrada con `POST /auth/register`.

## 5. Registro de decisiones

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-24 | Spec creada: rotar sin reescribir el historial, `kid`, secretos fuera del repositorio con escaneo, revisión de exposición; revocación al cambiar el rol; respuesta con los casos de 401 | Clave JWT y keystore TLS publicados en el historial (2024); preguntas del backend | Harold Avenia («si apruebo», 2026-12-23 y 2026-12-24) |
