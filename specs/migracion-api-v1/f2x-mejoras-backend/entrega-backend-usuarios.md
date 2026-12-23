# Mejoras del backend: activar y desactivar usuarios, y documentación comprobada contra el código

Dic 23, 2026 · Frontend ruteando-web (línea AngularJS) · Fase intermedia `f2x-mejoras-backend` (HAR-006)

Segunda entrega de la fase intermedia de F2. La primera (`entrega-backend.md`, BCK-010 a BCK-013) fue sobre tipos de recurso. Esta nace de la migración de `API_TESTING_GUIDE.md` que hizo el backend el 2026-12-23 (commit `b4f8aa5`): al verificar la guía, el backend vio que `endpoints.md` promete activar y desactivar usuarios con `PUT /users/{id}` y el campo `active`, pero `UserRequest` no tiene ese campo y no hay endpoint. Al revisarlo, el frontend encontró otras contradicciones entre documentos.

**Decisión de producto (Harold Avenia, 2026-12-23):** se corrige en el backend, código y documentación, no solo en el documento.

## Resumen

| ID | Tipo | Cambio pedido | Prioridad sugerida | Ajuste del frontend |
| --- | --- | --- | --- | --- |
| [BCK-014](BCK-014-usuarios-activar-desactivar.md) | Contrato, código y documentación | `PATCH /api/v1/users/{id}` `{active, reason?}`: asientos atómicos, revoca sesiones, al menos un `tenant_admin` activo, auditoría, `PUT` sin `active` | **Alta**: hoy los usuarios que desactiva el propio servidor (fin del trial, cancelación, tenant desactivado) no se pueden reactivar | [AJU-003](AJU-003-usuarios-activar-desactivar.md) |
| [BCK-015](BCK-015-documentacion-coherente-con-el-codigo.md) | Documentación y CI | Siete contradicciones (D-1 a D-7: vigencia del reset, intentos de OTP, `subscriptionStatus`, rutas retiradas, enums del diccionario unificado) y pruebas que fallen si la documentación se separa del código | Media: la lista de `subscriptionStatus` la necesita la pantalla de facturación | — |

## Qué pedimos que revise el backend antes de implementar

1. **Causa raíz de BCK-014.** El changelog de `DATABASE_ER_DIAGRAM.md` (2026-04-22) dice que había hooks de asientos para activar y desactivar usuarios. ¿Se quitó `active` de `UserRequest`, o nunca se conectó a un endpoint? ¿Sigue esa lógica en `SeatEnforcementService`? Reutilizarla evita una segunda forma de contar asientos.
2. **Access token de un usuario desactivado.** Hoy un usuario desactivado (también al desactivar su tenant) conserva su access token hasta 1 h. Preferimos que el filtro JWT lo rechace con 401 `ACCOUNT_DISABLED`; si no, documentar la ventana.
3. **Fuente de cada valor de BCK-015.** El código manda: si un valor del código está mal (por ejemplo, la vigencia del reset), se corrige el código y se dice.

## Qué necesitamos de vuelta

Para cada BCK: aceptada o rechazada (y por qué), rama o versión, y el contrato final (códigos de error de la invariante de administradores, lista de `subscriptionStatus`, vigencias, nombres de las clases de prueba de CI). Con eso el frontend pasa la spec a «Aceptada», escribe las sondas `[BCK-nnn CA-n]` y, tras el despliegue, la marca «Entregada».

## Cómo se verifica

Sondas en `tests/api/f2x-mejoras-backend.api.test.mjs`, solo con `F2X_SONDAS=1`, contra el entorno de pruebas. Las que tocan al administrador o llenan asientos (BCK-014 CA-6, CA-7 y CA-11) registran una empresa desechable con `POST /auth/register`, para no dejar sin administrador al tenant compartido `sdd-test`. Las de documentación leen `docs/contracts/source/` después de sincronizarlo.

## Evidencia común

- Contrato: `docs/contracts/source/migration-guide.md` §5, §12, §15; `endpoints.md` (nota «User Management — F4 ampliado», catálogo de errores); `backend-docs/flows/TENANT_ONBOARDING_FLOW.md` (caso F, seats); `backend-docs/flows/BILLING_SUBSCRIPTIONS_FLOW.md`; `backend-docs/data/DATABASE_DATA_DICTIONARY.md` (C.1, C.2, C.5, C.8); `backend-docs/data/Diccionario_Datos_Unificado_MongoDB.md` (§2.2, §2.4, §2.11); `backend-docs/reference/fields-role.md`; `backend-docs/data/DATABASE_ER_DIAGRAM.md` (changelog 2026-04-22).
- Respuesta del backend del 2026-12-23 (commits `b4f8aa5` y `1239475`), que detectó la falta del endpoint.
