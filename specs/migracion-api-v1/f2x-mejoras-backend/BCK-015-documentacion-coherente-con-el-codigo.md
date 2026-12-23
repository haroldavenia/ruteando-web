# BCK-015: Documentación del backend coherente con el código y comprobada en CI

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | MAE-003, EMP-001, EMP-004 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/reset-password`, `POST /notifications/otp/verify`, `GET /tenants/me`, `GET /billing/subscription`, `PATCH /tenants/{id}`, `GET /journeys/{id}` |
| Autor / Fecha | Claude (Cowork), revisión de la documentación del backend (BCK-013) / 2026-12-23 |

## 1. Problema observado

Al revisar los commits de documentación de BCK-013 (`b4f8aa5`, `1239475`) aparecieron valores que cambian según el documento. Ninguno rompe algo hoy, pero el frontend escribe sus specs desde esa documentación y cada contradicción es una pantalla que puede quedar mal. La causa de fondo es la misma que en BCK-014: la documentación se edita a mano y nada comprueba que siga al código.

| # | Tema | Dónde dice qué | Lo que necesitamos |
| --- | --- | --- | --- |
| D-1 | Vigencia del token de restablecer contraseña | `DATABASE_DATA_DICTIONARY.md` Parte C.2: `passwordResetToken` «24h TTL». `endpoints.md` (catálogo de errores), `migration-guide.md` §4, `API_TESTING_GUIDE.md` §4.2 y `TENANT_ONBOARDING_FLOW.md` caso D: 1 h | El valor real del código y el mismo en todos |
| D-2 | Intentos de verificación de OTP | `DATABASE_DATA_DICTIONARY.md` C.5: `attempts` «max 5 → `MAX_ATTEMPTS_EXCEEDED`». `endpoints.md` y `migration-guide.md` §12: 3 (`otp.max-attempts`). El 5 de `migration-guide.md` es otro tope (5 llamadas / 15 min del rate limit) | El valor real y la diferencia entre tope de intentos y rate limit, explicada igual en todos |
| D-3 | Valores de `subscriptionStatus` | `migration-guide.md` §5: `trialing \| active \| past_due \| canceled \| unpaid`. `DATABASE_DATA_DICTIONARY.md` C.1 y C.8: `none, trial, active, past_due, canceled, incomplete, incomplete_expired, unpaid` (default `none`). `BILLING_SUBSCRIPTIONS_FLOW.md`: `free \| trialing \| active …` y `subscriptionStatus=free` al cancelar. `DATABASE_ER_DIAGRAM.md`: `trialing active past_due canceled unpaid incomplete` | La lista exacta que devuelve `GET /tenants/me` y `GET /billing/subscription` (¿`trial` o `trialing`? ¿`none` o `free`? ¿llega `incomplete`?). EMP-004 decide el banner de pago con este valor |
| D-4 | Rutas retiradas que siguen documentadas | `TENANT_ONBOARDING_FLOW.md` caso F: `PATCH /api/v1/tenants/{id}/deactivate` y `PATCH /activate` (retiradas por ADR-004; la misma guía lo dice en la línea ~429). `BILLING_SUBSCRIPTIONS_FLOW.md` (línea ~271): «PATCH activate/deactivate». `fields-role.md` (líneas ~117-118): `/api/admin/audit-logs`, `/api/v1/tenants/{id}/deactivate`, `/activate` | Solo `PATCH /api/v1/tenants/{id}` `{active, reason}` y `/api/v1/audit-logs/admin` |
| D-5 | Tipos de parada | `Diccionario_Datos_Unificado_MongoDB.md` §2.11 (waypoints): `stopType` «Enum: depot\|service». El enum `StopType` y `endpoints.md`: `depot`, `delivery`, `pickup` (y `service` solo en jornadas antiguas) | La tabla de §2.11 con los valores del enum |
| D-6 | Tipos de lugar | `Diccionario_Datos_Unificado_MongoDB.md` §2.4: `type` «Enum: depot\|hub\|customer\|other». El enum `PlaceType` y la guía §7: `depot`, `warehouse`, `store`, `office`, `custom` | La tabla de §2.4 con los valores del enum |
| D-7 | Mayúsculas de los roles | `Diccionario_Datos_Unificado_MongoDB.md` §2.2: `role` «Enum: SUPER_ADMIN \| TENANT_ADMIN \| AGENT \| DRIVER». La API, el JWT y el catálogo `Role`: minúsculas | Minúsculas, o una nota que diga cómo se guarda y cómo se expone |
| D-8 | Activar y desactivar usuarios | Ver BCK-014 §1 (seis fuentes distintas) | Lo corrige BCK-014; aquí solo entra en la comprobación automática |

## 2. Contrato propuesto

**El código manda.** Para cada fila D-1 a D-7, el backend toma el valor del código (enum, constante o propiedad de `application*.yml`) y corrige todos los documentos que lo contradicen. Si algún valor del código está mal (por ejemplo, si el token de reset dura 24 h y el producto quiere 1 h), se corrige el código y se dice en la respuesta.

**Corrección de raíz: comprobación automática en CI.** Ya hay un precedente (`DropLegacyCollectionsScriptTest` compara el script con las clases `@Document` y los enums). Pedimos pruebas del mismo tipo que fallen si la documentación se separa del código:

1. **Rutas.** Cada ruta `/api/v1/...` que aparece en `endpoints.md`, `migration-guide.md` y `API_TESTING_GUIDE.md` existe en los mappings de los controllers (método y path), y cada mapping de un controller aparece en `endpoints.md`. Con esto, BCK-014 no habría pasado: `PUT … active` estaba documentado y el endpoint no existía.
2. **Enums.** Las tablas de enumeraciones de `DATABASE_DATA_DICTIONARY.md` (Parte B «Enumeraciones» y C.8), la de valores de `Diccionario_Datos_Unificado_MongoDB.md` §2.3 y la §14 de `migration-guide.md` tienen exactamente los valores de los enums Java.
3. **Constantes.** Los valores de D-1 y D-2 se leen de una sola fuente (constante o propiedad) y la prueba comprueba que los documentos dicen ese número.

Si alguna comprobación no es viable (por ejemplo, rutas en texto libre), basta con acotarla a las tablas y bloques de código y decirlo en la respuesta.

## 3. Criterios de aceptación

- **CA-1** — Dado los documentos sincronizados en `docs/contracts/source/`, Entonces la vigencia del token de reset es la misma en todos y coincide con la que da el backend en su respuesta (sonda `[BCK-015 CA-1]`)
- **CA-2** — Dado los documentos sincronizados, Entonces el número de intentos de OTP es el mismo en todos y el tope de 5 llamadas / 15 min aparece como rate limit, no como intentos (sonda `[BCK-015 CA-2]`)
- **CA-3** — Dado un tenant de prueba, Cuando `GET /tenants/me`, Entonces `subscriptionStatus` es uno de los valores de la lista única de `migration-guide.md` §5, y esa lista coincide con la de los diccionarios y los flujos (sonda `[BCK-015 CA-3]`)
- **CA-4** — Dado los documentos sincronizados, Entonces ninguno menciona `/tenants/{id}/activate`, `/tenants/{id}/deactivate`, `/toggle-active` ni `/api/admin/audit-logs` como rutas vigentes (sonda `[BCK-015 CA-4]`)
- **CA-5** — Dado el diccionario unificado sincronizado, Entonces `stopType`, `place.type` y `role` usan los valores de `StopType`, `PlaceType` y `Role` (sonda `[BCK-015 CA-5]`)
- **CA-6** — Dado el repositorio del backend, Cuando alguien documenta una ruta que no existe o un valor de enum distinto, Entonces la CI falla, y la respuesta del backend sincronizada en `docs/contracts/source/` nombra cada clase de prueba (sonda `[BCK-015 CA-6]` sobre esa respuesta)

## 4. Ajuste del frontend

Sin ajuste del frontend: no hay código del panel que use estos valores todavía. Al sincronizar la guía, EMP-004 toma la lista de `subscriptionStatus` (D-3) y ACC-003 confirma la vigencia del token de reset (D-1) en sus textos.

Las sondas `[BCK-015 CA-n]` se escriben cuando el backend acepte la spec. Las de documentación (CA-1, CA-2, CA-4, CA-5, CA-6) leen `docs/contracts/source/`; la CA-3 llama a la API de pruebas.

## 5. Registro de decisiones

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-23 | Spec creada con D-1 a D-8 y la comprobación automática en CI | Contradicciones encontradas al revisar los commits de BCK-013; Harold pidió corregirlo de raíz en el backend junto con su documentación | Harold Avenia («dejemos corregido todo en el backend junto con su documentación», 2026-12-23) |
