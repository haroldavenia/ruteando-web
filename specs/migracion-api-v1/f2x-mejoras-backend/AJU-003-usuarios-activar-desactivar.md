# AJU-003: Activar y desactivar conductores con `PATCH /users/{id}`

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Depende de | MAE-003, BCK-014 |
| Issue | #<n> (pendiente) |
| Rama | (pendiente) |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js` |
| Endpoints `/api/v1` | `PATCH /users/{id}` |
| Autor / Fecha | Claude (Cowork), revisión de la documentación del backend / 2026-12-23 |

## 1. Objetivo y contexto

MAE-003 (RF-4, CA-5) pide activar y desactivar conductores respetando los asientos. El contrato decía que se hacía con `PUT /users/{id}` y el campo `active`, pero el backend no lo implementa (BCK-014 §1). Cuando el backend entregue BCK-014, esta historia cambia el interruptor «Activo» de MAE-003 al endpoint nuevo.

Si BCK-014 se entrega antes de implementar MAE-003, MAE-003 usa el `PATCH` directamente y esta historia pasa a `Descartada` con una decisión en su sección 11. EMP-001 (f6) se escribe directamente con el contrato de BCK-014 y no necesita esta historia.

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| PATCH | `/api/v1/users/{id}` | `{ active, reason? }` | 200 `UserResponse` | 409 `SEAT_LIMIT_EXCEEDED`, 422 `CANNOT_DEACTIVATE_SELF`, 422 `LAST_TENANT_ADMIN`, 404 | `patch__users__id.json` (capturar al entregarse) |

## 2. Historia de usuario

Como administrador de la empresa, quiero desactivar un conductor sin borrarlo y volver a activarlo después, para liberar o recuperar su asiento sin perder su historial.

## 3. Alcance

**Incluye**

- `UsersApi.setActive(id, active)` con `PATCH /users/{id}`.
- Interruptor «Activo» de la lista de conductores: confirma al desactivar, revierte si el servidor responde error y avisa con el mensaje del código.
- Textos de los errores nuevos (`CANNOT_DEACTIVATE_SELF`, `LAST_TENANT_ADMIN`) en `errors.code.*`.
- El `PUT` de edición deja de enviar `active`.

**Excluye (no tocar)**

- Cambios del backend (BCK-014, BCK-015).
- La pantalla de usuarios de EMP-001.

**Archivos autorizados**

- `master/js/modules/services/users.api.js`
- `master/js/custom/drivers/driver_controller.js`
- `master/js/custom/drivers/drivers_controller.js`
- `master/jade/views/pages/drivers/**`
- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/es_AR.json`, `master/i18n/pt_BR.json`
- `tests/unit/fleet-drivers/**`
- `tests/e2e/fleet-drivers.e2e.mjs`
- `tests/fixtures/api-v1/**` (solo los fixtures nuevos del `PATCH`)
- `specs/migracion-api-v1/f2x-mejoras-backend/evidencia/AJU-003/**`

## 4. Requisitos

- **RF-1** — Activar y desactivar un conductor con `PATCH /users/{id}`
- **RF-2** — Informar los rechazos del servidor sin dejar el interruptor en un estado falso
- **RF-3** — La edición no cambia el estado activo

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado un conductor activo, Cuando apago el interruptor y confirmo, Entonces una sola petición `PATCH /users/{id}` con `{active:false}` y la fila muestra «Inactivo»
- **CA-2** (RF-1) — Dado un conductor inactivo, Cuando enciendo el interruptor, Entonces `PATCH /users/{id}` con `{active:true}` sin confirmación y la fila muestra «Activo»
- **CA-3** (RF-2) — Dado 409 `SEAT_LIMIT_EXCEEDED`, Entonces el interruptor vuelve a «Inactivo» y el aviso enlaza a Facturación
- **CA-4** (RF-2) — Dado 422 `CANNOT_DEACTIVATE_SELF` o `LAST_TENANT_ADMIN`, Entonces el interruptor vuelve a su estado y el aviso muestra el texto traducido del código
- **CA-5** (RF-3) — Dado la edición de un conductor, Cuando guardo, Entonces el `PUT /users/{id}` no incluye `active` ni `password`

## 6. Diseño y restricciones técnicas

- `setActive` devuelve la promesa de `ApiClient`; el controlador cambia el valor del interruptor solo con la respuesta 200 (no de forma optimista) y desactiva el control mientras la petición está en curso.
- Los avisos usan `ErrorMessages.resolve(error)`; los códigos nuevos se añaden a `errors.code.*` en los cuatro idiomas.
- La confirmación al desactivar usa `RwConfirm.ask` con el nombre del conductor.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[AJU-003 CA-1]` en `tests/unit/fleet-drivers/` |
| T-2 | CA-1 | e2e | `[AJU-003 CA-1]` en `tests/e2e/fleet-drivers.e2e.mjs` |
| T-3 | CA-2 | unitaria | `[AJU-003 CA-2]` en `tests/unit/fleet-drivers/` |
| T-4 | CA-3 | unitaria | `[AJU-003 CA-3]` en `tests/unit/fleet-drivers/` |
| T-5 | CA-4 | unitaria | `[AJU-003 CA-4]` en `tests/unit/fleet-drivers/` |
| T-6 | CA-5 | unitaria | `[AJU-003 CA-5]` en `tests/unit/fleet-drivers/` |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: MAE-003 Hecha; BCK-014 «Entregada» (antes no pasa a `Lista`).
- Si el backend usa otros códigos para la invariante de administradores (por ejemplo `UNPROCESSABLE_ENTITY` con `details.reason`), CA-4 se ajusta en una decisión D-n con el contrato final.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | | | `evidencia/AJU-003/...` |
| CA-2 | | | `evidencia/AJU-003/...` |
| CA-3 | | | `evidencia/AJU-003/...` |
| CA-4 | | | `evidencia/AJU-003/...` |
| CA-5 | | | `evidencia/AJU-003/...` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-23 | Spec creada junto con BCK-014 y BCK-015 | Harold pidió corregir en el backend la activación de usuarios y su documentación | — |

## 12. Mejoras del backend

Ninguna.
