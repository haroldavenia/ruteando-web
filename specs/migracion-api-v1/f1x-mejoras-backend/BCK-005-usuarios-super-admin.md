# BCK-005: Ámbito y permisos de GET /users para super_admin

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-005 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `GET /users` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
La guía (§2, `migration-guide.md:174` y `:389` «Usuarios — tenant_admin») y `endpoints.md:596` (`POST /users/{id}/reset-password`: TENANT_ADMIN) dicen que solo `tenant_admin` gestiona usuarios, pero `GET /users` responde **200** a `super_admin` (sonda ACC-005 CA-8, 2026-12-14). No está claro si `super_admin` ve solo su tenant o todos.

## 2. Contrato propuesto
Fijar y documentar el ámbito de `GET /users` (y del resto de `/users/*`) para `super_admin`: solo su tenant, todos, o filtrable por `tenantId`. Alinear la matriz §2, la sección «Usuarios» de la guía y `endpoints.md`.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** `GET /users`, `/users/{id}` y `/users/drivers` aceptan `?tenantId=` opcional. Sin él, tenant del JWT; `super_admin` con un tenant existente lee ese tenant; `super_admin` sin tenant en el JWT y sin parámetro → 400 `BAD_REQUEST`; no ObjectId → 400; tenant inexistente → 404; `tenant_admin` con otro tenant → 403 (el suyo se acepta). `POST`, `PUT` y `DELETE` usan siempre el tenant del JWT.

## 3. Criterios de aceptación
- **CA-1** — Dado la cuenta `super_admin` de `sdd-test`, Cuando llama `GET /users`, Entonces sin `tenantId` responde el tenant de su JWT y con `?tenantId=` de otro tenant existente responde 200 con los usuarios de ese tenant; un `tenant_admin` con ese `tenantId` recibe 403, un `tenantId` que no es ObjectId da 400 y uno inexistente 404 (sonda `[BCK-005 CA-1]`)
- **CA-2** — Dado la guía y `endpoints.md`, Cuando se leen los permisos de `/users/*`, Entonces `GET /users`, `/users/{id}` y `/users/drivers` declaran el parámetro `tenantId` y la matriz §2 da lectura con `?tenantId=` a `super_admin` (sonda `[BCK-005 CA-2]`)

## 4. Ajuste del frontend
Ninguno ahora: Usuarios ya está en Gestión para `super_admin` y `tenant_admin` (ACC-005 D2). EMP-001 usará `?tenantId=` si la pantalla deja a `super_admin` elegir empresa; las altas y ediciones siguen contra el tenant de su JWT.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Aceptada (código); CA-1 afinado con `?tenantId=` | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-005 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
