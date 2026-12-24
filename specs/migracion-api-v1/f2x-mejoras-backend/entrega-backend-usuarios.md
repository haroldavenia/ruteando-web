# Mejoras del backend: activar y desactivar usuarios, y documentación comprobada contra el código

Dic 23, 2026 · Frontend ruteando-web (línea AngularJS) · Fase intermedia `f2x-mejoras-backend` (HAR-006)

Segunda entrega de la fase intermedia de F2. La primera (`entrega-backend.md`, BCK-010 a BCK-013) fue sobre tipos de recurso. Esta nace de la migración de `API_TESTING_GUIDE.md` que hizo el backend el 2026-12-23 (commit `b4f8aa5`): al verificar la guía, el backend vio que `endpoints.md` promete activar y desactivar usuarios con `PUT /users/{id}` y el campo `active`, pero `UserRequest` no tiene ese campo y no hay endpoint. Al revisarlo, el frontend encontró otras contradicciones entre documentos.

**Decisión de producto (Harold Avenia, 2026-12-23):** se corrige en el backend, código y documentación, no solo en el documento.

## Resumen

| ID | Tipo | Cambio pedido | Prioridad sugerida | Ajuste del frontend |
| --- | --- | --- | --- | --- |
| [BCK-014](BCK-014-usuarios-activar-desactivar.md) | Contrato, código y documentación | `PATCH /api/v1/users/{id}` `{active, reason?}`: asientos atómicos, revoca sesiones, al menos un `tenant_admin` activo, auditoría, `PUT` sin `active` | **Alta**: hoy los usuarios que desactiva el propio servidor (fin del trial, cancelación, tenant desactivado) no se pueden reactivar. **Urgente y aparte (hotfix):** solo `super_admin` asigna `super_admin` (CA-13) | [AJU-003](AJU-003-usuarios-activar-desactivar.md) |
| [BCK-016](BCK-016-conversores-de-enums-en-mongo.md) | Código y migración de datos | Conversores de `mongoCustomConversions` sin aplicar: inventario de enums, migración a minúsculas, duplicados de invitaciones pendientes, job de vencimiento | Media, en rama aparte | — |
| [BCK-017](BCK-017-rotacion-de-claves-y-revocacion-de-sesion.md) | Seguridad | Rotar la clave JWT y el keystore TLS publicados en 2024, `kid`, secretos fuera del repositorio con escaneo, revisión de exposición; revocar sesiones al cambiar el rol | **Crítica: va antes que todo** | — |
| [BCK-015](BCK-015-documentacion-coherente-con-el-codigo.md) | Documentación y CI | Siete contradicciones (D-1 a D-7: vigencia del reset, intentos de OTP, `subscriptionStatus`, rutas retiradas, enums del diccionario unificado) y pruebas que fallen si la documentación se separa del código | Media: la lista de `subscriptionStatus` la necesita la pantalla de facturación | — |

## Respuestas a las preguntas del backend (2026-12-23)

| # | Pregunta | Decisión |
| --- | --- | --- |
| 1 | Access token de un usuario desactivado | Filtro JWT que comprueba usuario y tenant activos con caché de 30 s; al desactivar se borra la entrada en la instancia que atiende el cambio; 401 `ACCOUNT_DISABLED`; ventana documentada (BCK-014, CA-14) |
| 2 | `subscriptionStatus` con el estado crudo de Stripe | Enum cerrado `free`, `trialing`, `active`, `past_due`, `unpaid`, `canceled`; `incomplete` → `past_due`, `incomplete_expired`/`paused` → `canceled`; estado crudo en un campo interno; conversión de los datos guardados (BCK-015, D-3) |
| 3 | ¿Las invitaciones pendientes reservan asiento? | No: se mantiene el comportamiento actual (comprobar al invitar, consumir al aceptar) y se corrigen la spec y los diccionarios (BCK-014 §2, BCK-015 D-9) |
| 4 | Un `tenant_admin` puede asignar `super_admin` | Se corrige dentro de BCK-014 como hotfix desplegado primero: 403 `FORBIDDEN`, prueba en `POST` y `PUT`, y revisión de `super_admin` ya creados por un `tenant_admin` (CA-13) |

Decidió Harold Avenia el 2026-12-23.

## Qué pedimos que revise el backend antes de implementar

1. **Causa raíz de BCK-014.** El changelog de `DATABASE_ER_DIAGRAM.md` (2026-04-22) dice que había hooks de asientos para activar y desactivar usuarios. ¿Se quitó `active` de `UserRequest`, o nunca se conectó a un endpoint? ¿Sigue esa lógica en `SeatEnforcementService`? Reutilizarla evita una segunda forma de contar asientos.
2. **Datos existentes.** Reportar si hay `super_admin` creados o promovidos por un `tenant_admin` y qué valores de `subscriptionStatus` hay guardados antes de convertirlos.
3. **Fuente de cada valor de BCK-015.** El código manda: si un valor del código está mal (por ejemplo, la vigencia del reset), se corrige el código y se dice.

## Qué necesitamos de vuelta

Para cada BCK: aceptada o rechazada (y por qué), rama o versión, y el contrato final (códigos de error de la invariante de administradores, lista de `subscriptionStatus`, vigencias, nombres de las clases de prueba de CI). Con eso el frontend pasa la spec a «Aceptada», escribe las sondas `[BCK-nnn CA-n]` y, tras el despliegue, la marca «Entregada».

## Cómo se verifica

Sondas en `tests/api/f2x-mejoras-backend.api.test.mjs`, solo con `F2X_SONDAS=1`, contra el entorno de pruebas. Las que tocan al administrador o llenan asientos (BCK-014 CA-6, CA-7, CA-11 y CA-13) registran una empresa desechable con `POST /auth/register`, para no dejar sin administrador al tenant compartido `sdd-test`. Las de documentación leen `docs/contracts/source/` después de sincronizarlo.

## Evidencia común

- Contrato: `docs/contracts/source/migration-guide.md` §5, §12, §15; `endpoints.md` (nota «User Management — F4 ampliado», catálogo de errores); `backend-docs/flows/TENANT_ONBOARDING_FLOW.md` (caso F, seats); `backend-docs/flows/BILLING_SUBSCRIPTIONS_FLOW.md`; `backend-docs/data/DATABASE_DATA_DICTIONARY.md` (C.1, C.2, C.5, C.8); `backend-docs/data/Diccionario_Datos_Unificado_MongoDB.md` (§2.2, §2.4, §2.11); `backend-docs/reference/fields-role.md`; `backend-docs/data/DATABASE_ER_DIAGRAM.md` (changelog 2026-04-22).
- Respuesta del backend del 2026-12-23 (commits `b4f8aa5` y `1239475`), que detectó la falta del endpoint.

## Sugerencias tras la implementación (2026-12-23)

Aprobadas por Harold Avenia el 2026-12-23.

1. **Hotfix de roles.** Desplegarlo sin esperar al informe de escalada, el mismo día. Correr `scripts/mongo/report-super-admin-escalation.js` con un usuario de MongoDB de solo lectura en producción y en pruebas, y guardar la salida como evidencia (sin datos personales en el repo). Si encuentra casos, tratarlo como incidente: devolver el rol anterior, revocar sesiones, revisar en la auditoría lo que hicieron como `super_admin` desde la promoción e informar del alcance.
2. **Orden de fusión.** PR #16 → `main`; luego `feature/f2x-user-activation`; luego `feature/f2x-docs-consistency`. Confirmar antes de fusionar que las dos ramas incluyen el hotfix.
3. **Secretos de `config/`.** Nunca se suben: confirmar que están en `.gitignore`; si alguno llegó a un commit o rama publicada, rotarlo.
4. **Copias de las specs del frontend.** No se suben al repo del backend: la fuente es el repo del frontend (y la carpeta usada, `f1x-mejoras-backend`, no es la de estas specs, que son de f2x). Basta con citar los IDs en las respuestas.
5. **Conversores de enums.** En una rama aparte, con el alcance de BCK-016 (todos los enums con conversor, no solo `InvitationStatus`).

## Segunda y tercera ronda de preguntas (2026-12-23 y 2026-12-24)

Aprobadas por Harold Avenia.

| # | Pregunta | Decisión |
| --- | --- | --- |
| 1 | Índices de anotaciones nunca creados | Gestión explícita en `IndexInitializer`, limpieza previa de duplicados, prueba con Testcontainers (BCK-016 §2.7) |
| 2 | No hay job de vencimiento de invitaciones | `InvitationExpirationJob` horario, seguro con varias instancias; `purgeAt` a 90 días solo en las cerradas (BCK-016 §2.9) |
| 3 | Clave JWT y keystore TLS en el historial | Rotar ya, sin reescribir el historial; `kid`; secretos a un gestor; escaneo de historial; revisión de exposición con Seguridad (BCK-017) |
| 4 | Copias de specs del frontend ya commiteadas | `git rm --cached` y la carpeta en `.gitignore` |
| 5 | 13 colecciones con índices divergentes | Quitar anotaciones; `IndexInitializer` única fuente; índices desde `explain()`; sin borrado automático; alerta si falla; creación escalonada en producción (BCK-016 §2.7) |
| 6 | `auto-index-creation: true` sin efecto | Se quita de main y tests |
| 7 | ¿`RESPUESTA_BCK017.md`? | Sí, con los cinco casos de 401 y la hora de la rotación en pruebas (BCK-017 §2) |
| 8 | Runner de «OSRM JNI tests» caído | Lo revisa ops sin tocar el workflow; si no vuelve en 2 días hábiles, no bloqueante temporal con issue y fecha de reversión; nunca solo manual. A futuro, filtro por rutas o runner alternativo. «Unstable» no bloquea el hotfix |
