# BCK-016: Conversores de enums e índices de MongoDB que nunca se aplicaron

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | EMP-002 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /invitations`, `GET /invitations`, `POST /invitations/accept/{token}` |
| Autor / Fecha | Claude (Cowork), respuesta del backend a BCK-014 y BCK-015 / 2026-12-23 |

## 1. Problema observado

Al implementar BCK-015, el backend descubrió que los conversores registrados en el bean `mongoCustomConversions` nunca se han aplicado. Consecuencias conocidas:

- `invitations.status` se guarda en mayúsculas (`PENDING`), aunque la API responde en minúsculas.
- El índice único parcial de invitaciones filtra `status: "pending"` (minúsculas), así que no cubre ningún documento: **se pueden crear dos invitaciones pendientes al mismo email** en la misma empresa.
- El changelog de `DATABASE_ER_DIAGRAM.md` (2026-04-22) presenta los conversores `InvitationStatus{Read,Write}Converter` como la pieza que activa ese índice, así que el diseño contaba con ellos.

**Ampliación (2026-12-23 y 2026-12-24).** Al implementar, el backend encontró que tampoco se ha creado nunca ningún índice declarado con anotaciones: los TTL de `otp_codes`, `invitations` y `stripe_webhook_events`, y los únicos de `refresh_tokens` y `subscriptions`. Trece colecciones declaran índices en anotaciones que no se aplican; algunos nombres difieren de los de `IndexInitializer` y otros índices documentados (por ejemplo `resources.tenant_zones` o `journey_metrics.tenant_efficiency`) no existen en la base. `spring.data.mongodb.auto-index-creation: true` sigue en `application.yml` y en el de tests sin efecto. Tampoco existe un job que venza invitaciones. Es la misma causa raíz: la configuración propia de Mongo ignora lo que Spring aplicaría.

**Por qué no basta con arreglar las invitaciones.** Si el bean se ignora, cualquier enum que dependa de un conversor puede estar guardado distinto de como se consulta. Eso falla en silencio: una consulta, un índice parcial o un job que filtra por el valor en minúsculas no encuentra nada y no da error. Dos efectos posibles que hay que descartar:

- el job que vence las invitaciones busca `status: "pending"` y nunca ha vencido ninguna;
- alguna consulta de asientos, reconciliación (`SeatUsedReconciliationRunner`) o filtro de la API cuenta mal por la misma razón.

## 2. Contrato propuesto

La API no cambia (sigue en minúsculas). El trabajo es interno:

1. **Causa raíz.** Explicar por qué no se aplican los conversores (lo más probable: la configuración de Mongo que extiende `AbstractMongoClientConfiguration` define su propio `customConversions()` y el bean queda ignorado) y corregirlo en un solo sitio, sin registrar los conversores dos veces.
2. **Inventario.** Listar en la respuesta cada enum guardado que dependa de un conversor, cómo está guardado hoy en cada entorno (pruebas y producción) y qué consultas, índices parciales y jobs filtran por él.
3. **Migración**, con el mismo patrón de `LEGACY_DB_CLEANUP.md` (simulación con informe, respaldo, aplicar; idempotente): pasar a la forma canónica (minúsculas) todos los valores del inventario.
4. **Duplicados.** Si hay varias invitaciones pendientes al mismo email en una empresa, se conserva la más reciente y las demás pasan a `revoked`, sin borrarlas y con auditoría (`user.invite.revoke`, `reason: "duplicate_pending"`). No afecta a los asientos, porque una invitación pendiente no los reserva (BCK-015, D-9). El informe de la simulación lista cuántas hay por empresa, sin emails.
5. **Índice.** Tras migrar, recrear el índice único parcial y confirmar que cubre los documentos pendientes.
6. **Efectos ocultos.** Revisar el job de vencimiento y la reconciliación de asientos; si alguno no funcionaba, corregirlo y decir desde cuándo.
7. **Índices, gestionados de forma explícita (decidido).** `autoIndexCreation` queda apagado a propósito y `IndexInitializer` es la única fuente:
   - se quitan las anotaciones de índices que divergen y la propiedad `spring.data.mongodb.auto-index-creation` de `application.yml` y del de tests;
   - se añaden las colecciones que faltan (TTL de `otp_codes`, `invitations` y `stripe_webhook_events`; únicos de `refresh_tokens` y `subscriptions`), con limpieza previa de duplicados y su informe;
   - los índices nuevos salen de las consultas reales comprobadas con `explain()`, en especial los listados paginados: `tenantId` + `active` + el orden por defecto de la lista blanca de `sort`. La búsqueda `q` («contiene») no usa índice y se documenta;
   - nada de borrado automático: solo se borran los índices obsoletos de una lista explícita; un índice desconocido en producción se informa, no se borra;
   - si un índice no se puede crear (por ejemplo, por duplicados), alerta o health check degradado, no solo una línea de log;
   - en producción se crean de forma escalonada, midiendo el tiempo en las colecciones grandes (`packages`, `audit_logs`), y se avisa antes del despliegue;
   - una prueba contra MongoDB real (Testcontainers) compara índice por índice (claves, único, TTL, filtro parcial) lo declarado en `IndexInitializer` con lo creado, y falla si reaparece una anotación de índice.
8. **OTP.** Confirmar que la verificación valida `expiresAt` en el código y no depende solo del TTL.
9. **Vencimiento de invitaciones (decidido).** `InvitationExpirationJob` cada hora: las pendientes vencidas pasan a `expired` con auditoría y se conserva el historial. Es seguro con varias instancias (actualización condicionada `status: pending` y `expiresAt < now`, o bloqueo). El TTL va sobre un campo nuevo, `purgeAt`, que solo se llena al cerrar la invitación (aceptada, revocada o vencida) y purga tras 90 días; nunca sobre las pendientes. El rastro permanente queda en la auditoría.
10. **Documentación.** El diccionario de datos y el diagrama ER dicen cómo se guarda cada enum, y la prueba `DocumentedEnumsMatchCodeTest` de BCK-015 lo cubre si es viable.

## 3. Criterios de aceptación

- **CA-1** — Dado una invitación creada con la API, Cuando se lee el documento directamente en MongoDB, Entonces `status` está en minúsculas (prueba de integración del backend que lee el documento crudo, una por cada enum con conversor) (sonda `[BCK-016 CA-1]` sobre la respuesta del backend sincronizada)
- **CA-2** — Dado una invitación pendiente a un email, Cuando se crea otra pendiente al mismo email en la misma empresa, Entonces la API responde 409 y no hay dos pendientes (sonda `[BCK-016 CA-2]`)
- **CA-3** — Dado una invitación pendiente con `expiresAt` en el pasado, Cuando corre el job de vencimiento, Entonces `GET /invitations?status=expired` la incluye (sonda `[BCK-016 CA-3]` con la evidencia del backend, o prueba del backend citada en su respuesta)
- **CA-4** — Dado el script de migración en simulación, Entonces informa por colección cuántos valores cambiaría y cuántas invitaciones pendientes duplicadas hay; en modo aplicar, una segunda ejecución no cambia nada (evidencia en la respuesta; sonda `[BCK-016 CA-4]` sobre esa respuesta)
- **CA-6** — Dado la base de pruebas tras desplegar, Entonces existen los índices de `IndexInitializer`, incluidos los TTL de `otp_codes`, `invitations` y `stripe_webhook_events` y los únicos de `refresh_tokens` y `subscriptions`, y la prueba de índices pasa en la CI (sonda `[BCK-016 CA-6]` sobre la respuesta del backend con la salida de `getIndexes()` y el nombre de la prueba)
- **CA-7** — Dado una invitación cerrada, Entonces tiene `purgeAt` a 90 días y una pendiente no lo tiene (sonda `[BCK-016 CA-7]` sobre la respuesta del backend)
- **CA-5** — Dado la respuesta del backend sincronizada, Entonces incluye la causa raíz, el inventario de enums con conversor y los efectos encontrados en jobs y consultas (sonda `[BCK-016 CA-5]`)

## 4. Ajuste del frontend

Sin ajuste del frontend: la API sigue respondiendo en minúsculas. EMP-002 se beneficia de que no haya invitaciones pendientes duplicadas y de que venzan cuando deben.

Las sondas se escriben cuando el backend acepte la spec. CA-2 crea dos invitaciones `sdd-f2x-…` en `sdd-test` y las revoca al terminar; si el entorno no deja crear invitaciones por falta de asientos, corre en una empresa desechable registrada con `POST /auth/register`.

## 5. Registro de decisiones

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-23 | Spec creada en una rama aparte de BCK-014 y BCK-015, con alcance sobre todos los enums con conversor | El backend descubrió que los conversores de `mongoCustomConversions` nunca se aplicaron (`invitations.status` en mayúsculas, índice único parcial sin efecto) | Harold Avenia («si apruebo», 2026-12-23) |
| 2026-12-23 | Ampliada a índices: gestión explícita en `IndexInitializer` con limpieza de duplicados y prueba de índices; `InvitationExpirationJob` horario con `purgeAt` a 90 días para las cerradas | Preguntas del backend durante la implementación | Harold Avenia (2026-12-23) |
| 2026-12-24 | Índices divergentes de 13 colecciones: se quitan las anotaciones, `IndexInitializer` única fuente, índices desde `explain()`, sin borrado automático, alerta si falla; se quita `auto-index-creation` de main y tests | Segunda ronda de preguntas del backend | Harold Avenia («si apruebo», 2026-12-24) |
