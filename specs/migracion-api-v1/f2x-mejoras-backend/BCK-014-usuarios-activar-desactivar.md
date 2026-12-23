# BCK-014: Activar y desactivar usuarios con control de asientos

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | MAE-003, EMP-001 |
| Ajuste del frontend | AJU-003 |
| Endpoints `/api/v1` | `PATCH /users/{id}` (nuevo), `PUT /users/{id}`, `DELETE /users/{id}`, `POST /users/batch-delete`, `POST /auth/refresh`, `GET /tenants/me` |
| Autor / Fecha | Claude (Cowork), revisión de la documentación del backend (BCK-013) / 2026-12-23 |

## 1. Problema observado

El contrato promete activar y desactivar usuarios, pero la API no lo permite. El backend lo detectó el 2026-12-23 al migrar `API_TESTING_GUIDE.md`: `UserRequest` no tiene el campo `active` y no hay ningún endpoint para activar o desactivar usuarios; solo existe el soft delete (`DELETE /users/{id}`).

**Seis fuentes describen la capacidad de cinco formas distintas, y ninguna coincide con el código:**

| Fuente | Qué dice |
| --- | --- |
| `docs/frontend/migration-guide.md` §5 (contrato del frontend) | `PUT /users/{id}` «incluye activar (`active`)»; «activar a alguien cuando `seats.available` es 0 → 409 `SEAT_LIMIT_EXCEEDED`. Desactivar (`active: false`) libera el cupo»; §15 lista `SEAT_LIMIT_EXCEEDED` para «alta, activación o aceptación de invitación». `UserResponse` trae `active` |
| `docs/api/endpoints.md`, nota de «User Management — F4 ampliado» (línea ~632) | «Activación / desactivación / cambio de rol se realizan vía `PUT /api/v1/users/{id}` (campo `active`, campo `role`). El `SeatEnforcementService` libera el asiento al pasar `active=false` y bloquea con 409 al pasar `active=true`» |
| Reglas del proyecto del backend | `PATCH /api/users/{id}/activate` (sin versión) |
| `docs/reference/fields-role.md` (línea ~118) | `/api/v1/users/{id}/deactivate` |
| `docs/flows/TENANT_ONBOARDING_FLOW.md` caso F, paso 4 | Tras reactivar un tenant, «agents/drivers requieren reactivación manual», que no existe |
| `docs/data/DATABASE_ER_DIAGRAM.md`, changelog 2026-04-22 | «hooks `+1`/`-1` de `tenant.seatUsed` cubriendo … deactivate/activate de user»: la lógica de asientos existió o existe en `SeatEnforcementService`, pero no está expuesta |

**Por qué importa (no es solo documentación).** El servidor ya desactiva usuarios por su cuenta y nadie puede reactivarlos:

- `enforceDowngrade(tenantId, 2)` desactiva a los no admin (LIFO) cuando expira el trial (`TrialExpirationJob`) o se cancela la suscripción (`customer.subscription.deleted`).
- Desactivar un tenant (`PATCH /tenants/{id}` `{active:false}`) desactiva a todos sus usuarios; al reactivarlo solo vuelven los `tenant_admin`.

Hoy, después de pagar un plan o de reactivar la empresa, los agentes y conductores siguen inactivos para siempre. La única salida es borrarlos e invitarlos de nuevo, con lo que pierden su historial (auditoría, asignación al recurso, `createdBy` de jornadas). Además, el panel no puede ofrecer «desactivar sin borrar», que es lo que piden MAE-003 (RF-4, CA-5) y EMP-001 (RF-3, CA-3 y CA-7).

**Causa raíz que pedimos confirmar.** Según el changelog del diagrama ER, los hooks de asientos para activar y desactivar existían el 2026-04-22. Pedimos al backend que indique en su respuesta si `active` se quitó de `UserRequest` (y cuándo y por qué) o si nunca se conectó a un endpoint, y si la lógica de `SeatEnforcementService` para activar y desactivar sigue en el código. Así se corrige donde se rompió y no se duplica la lógica.

## 2. Contrato propuesto

**Endpoint nuevo** `PATCH /api/v1/users/{id}`, solo `tenant_admin` (y `super_admin` sobre el tenant de su JWT, igual que el resto de escrituras de usuarios). Sigue la convención de ADR-004 para tenants (`PATCH /tenants/{id}` `{active, reason}`):

```json
{ "active": false, "reason": "Fin de contrato" }
```

- `reason` es opcional y se guarda en la auditoría. **200** con `UserResponse` (con `active` actualizado).
- **Idempotente.** Pedir el estado que ya tiene responde 200 sin tocar asientos ni auditar.
- **Activar** (`false → true`) consume un asiento con un incremento atómico condicionado (`seatUsed < seatLimit`, o `seatLimit = -1`). Sin cupo: **409** `SEAT_LIMIT_EXCEEDED` con `details { seatLimit, seatUsed }`, igual que el alta. Dos activaciones simultáneas por el último asiento: una 200 y otra 409; `seatUsed` nunca supera `seatLimit`. Las invitaciones pendientes cuentan como asiento usado, igual que hoy.
- **Desactivar** (`true → false`) libera el asiento (`seatUsed - 1`) y revoca todos los refresh tokens del usuario: su siguiente `POST /auth/refresh` responde **401** `INVALID_TOKEN` y su login **401** `ACCOUNT_DISABLED`.
- **Access token vigente.** Documentar qué pasa con el access token ya emitido (hasta `expiresIn` = 1 h). Preferimos que el filtro JWT rechace a un usuario desactivado con **401** `ACCOUNT_DISABLED` (con caché corta si hace falta), porque el mismo hueco existe hoy al desactivar un tenant. Si se decide aceptar la ventana, documentar su duración máxima.
- **Invariante de administradores.** El tenant siempre conserva al menos un `tenant_admin` activo:
  - un `tenant_admin` no puede desactivarse a sí mismo: **422** `CANNOT_DEACTIVATE_SELF`;
  - desactivar, quitar el rol (`PUT` con `role` distinto), borrar (`DELETE` o `batch-delete`) al último `tenant_admin` activo responde **422** `LAST_TENANT_ADMIN` (en el lote, como resultado `conflict` de ese id con ese `error`, sin cortar el resto).
  - Los códigos son una propuesta; si el backend prefiere `UNPROCESSABLE_ENTITY` con `details.reason`, vale, siempre que esté en el catálogo §15.
- **Auditoría.** `user.activate` y `user.deactivate` (ya existen en `AuditActions`) con `changes { before: {active}, after: {active} }`, `reason` y el actor.
- **`PUT /users/{id}` no cambia `active`.** Se añade a las excepciones de «Semántica de `PUT`» (como `password`): enviar o omitir `active` en `PUT` no activa ni desactiva. Así un `PUT` que omita el campo no desactiva a nadie por error.
- **Borrar un usuario desactivado** no vuelve a liberar asiento (ya lo dice `TENANT_ONBOARDING_FLOW.md`: `softDelete` solo decrementa si estaba activo).
- **Email de un usuario desactivado.** `POST /users` o `POST /invitations` con el email de un usuario desactivado del mismo tenant responde **409** `EMAIL_ALREADY_EXISTS`: se reactiva, no se duplica.
- **Conductor desactivado asignado a un recurso.** Documentar qué pasa con `resource.driverId`. Propuesta: se conserva; `GET /users/drivers` no lo lista y `GET /resources` sigue mostrando `assignedUser`, con un campo `active` para que el panel lo marque.
- **Listados.** `GET /users` acepta `?active=true|false` (sin filtro, todos), como `resource-types`.

**Documentación** (incluida en esta BCK porque es parte del mismo cambio): `endpoints.md` (fila nueva en la tabla «Users», nota de F4 corregida, «Semántica de `PUT`», catálogo de errores), `migration-guide.md` §5, §7 si aplica a `assignedUser`, y §15, `API_TESTING_GUIDE.md` (sección 5 con el `PATCH`), `TENANT_ONBOARDING_FLOW.md` (caso F y sección de seats), `fields-role.md` y las reglas del proyecto. La alineación del resto de documentos va en BCK-015.

## 3. Criterios de aceptación

- **CA-1** — Dado un agente activo, Cuando `PATCH /users/{id}` `{active:false}`, Entonces 200 con `active:false` y `GET /tenants/me` muestra `seats.used` una unidad menor (sonda `[BCK-014 CA-1]`)
- **CA-2** — Dado un agente desactivado y un asiento libre, Cuando `PATCH /users/{id}` `{active:true}`, Entonces 200 con `active:true` y `seats.used` una unidad mayor (sonda `[BCK-014 CA-2]`)
- **CA-3** — Dado un agente desactivado y `seats.available = 0`, Cuando `PATCH` `{active:true}`, Entonces 409 `SEAT_LIMIT_EXCEEDED` y el usuario sigue inactivo (sonda `[BCK-014 CA-3]`)
- **CA-4** — Dado un usuario ya inactivo, Cuando `PATCH` `{active:false}`, Entonces 200 y `seats.used` no cambia (sonda `[BCK-014 CA-4]`)
- **CA-5** — Dado un usuario con sesión, Cuando lo desactivan, Entonces su `POST /auth/refresh` responde 401 `INVALID_TOKEN` y su login 401 `ACCOUNT_DISABLED` (sonda `[BCK-014 CA-5]`)
- **CA-6** — Dado el `tenant_admin` autenticado, Cuando `PATCH` sobre sí mismo `{active:false}`, Entonces 422 `CANNOT_DEACTIVATE_SELF` (sonda `[BCK-014 CA-6]`)
- **CA-7** — Dado un único `tenant_admin` activo, Cuando se intenta desactivarlo, quitarle el rol o borrarlo, Entonces 422 `LAST_TENANT_ADMIN` (sonda `[BCK-014 CA-7]` sobre el `PUT` de rol; el resto, pruebas del backend)
- **CA-8** — Dado un agente activo, Cuando `PUT /users/{id}` con `active:false` u omitiéndolo, Entonces sigue activo (sonda `[BCK-014 CA-8]`)
- **CA-9** — Dado un usuario desactivado, Cuando se borra, Entonces `seats.used` no cambia (sonda `[BCK-014 CA-9]`)
- **CA-10** — Dado un cambio de estado, Entonces `GET /audit-logs?action=user.deactivate` (o `user.activate`) lo muestra con `before`/`after` y `reason` (sonda `[BCK-014 CA-10]`)
- **CA-11** — Dado dos usuarios desactivados y un solo asiento libre, Cuando llegan a la vez dos `PATCH {active:true}`, Entonces uno responde 200, el otro 409 y `seats.used ≤ seats.limit` (sonda `[BCK-014 CA-11]` y prueba de concurrencia del backend)
- **CA-12** — Dado `endpoints.md`, `migration-guide.md` y `API_TESTING_GUIDE.md` sincronizados, Entonces describen el mismo contrato (`PATCH`, errores, `PUT` sin `active`, access token) y ninguna fuente menciona `PUT … active`, `/activate` ni `/deactivate` de usuarios (sonda `[BCK-014 CA-12]` sobre `docs/contracts/source/`)

## 4. Ajuste del frontend

AJU-003: el interruptor «Activo» de conductores (MAE-003) llama a `PATCH /users/{id}` y pinta 409 `SEAT_LIMIT_EXCEEDED`, `CANNOT_DEACTIVATE_SELF` y `LAST_TENANT_ADMIN`. Si el backend entrega antes de implementar MAE-003, MAE-003 lo absorbe y AJU-003 se descarta con una decisión. EMP-001 (f6) se escribe directamente con este contrato.

Las sondas `[BCK-014 CA-n]` se escriben en `tests/api/f2x-mejoras-backend.api.test.mjs` cuando el backend acepte la spec y confirme el contrato final. CA-6, CA-7 y CA-11 tocan al administrador o llenan los asientos, así que no corren en `sdd-test`: cada una registra una empresa desechable con `POST /auth/register` (plan free, 2 asientos; en el entorno de pruebas no se exige email verificado) y trabaja allí, para que un fallo nunca deje sin administrador al tenant compartido. El resto crea usuarios `sdd-f2x-…` en `sdd-test` y los borra al terminar.

## 5. Registro de decisiones

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-23 | Spec creada: implementar activar y desactivar en el backend y alinear la documentación | El backend detectó que el contrato lo promete y la API no lo tiene; Harold pidió corregirlo de raíz en el backend junto con su documentación | Harold Avenia («dejemos corregido todo en el backend junto con su documentación», 2026-12-23) |
