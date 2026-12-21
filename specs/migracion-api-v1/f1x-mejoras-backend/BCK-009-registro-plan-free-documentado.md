# BCK-009: Documentar el plan del registro con prueba (`tenant.plan = "free"`)

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-002 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/register` |
| Autor / Fecha | Claude (Cowork), respuesta al plan F1x del backend / 2026-12-17 |

## 1. Problema observado
La guía y el OpenAPI muestran `plan: trial_standard` en la respuesta del registro, pero el backend guarda `tenant.plan = "free"` y la prueba en `tenant.trial` (confirmado por el backend en su plan F1x del 2026-12-17). El frontend (ACC-002) solo lee `tenant.trial.endsAt`, así que no le afecta; la documentación sí está mal.

## 2. Contrato propuesto
Corregir la guía y el OpenAPI al comportamiento real: con `trialPlan` en `basic`, `standard`, `premium` o `enterprise`, la respuesta trae `tenant.plan = "free"` y `tenant.trial = { plan, startsAt, endsAt, seatLimit: 2 }`, con `endsAt` 14 días después de `startsAt`; sin `trialPlan` o con un valor fuera de la lista, `tenant.plan = "free"` y `tenant.trial = null`, sin error.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** `POST /auth/register` devuelve siempre `tenant.plan: "free"`. Con `trialPlan` (`basic`, `standard`, `premium`, `enterprise`) `tenant.trial` = `{ plan, startsAt, endsAt, seatLimit: 2 }` a 14 días; sin él o con otro valor, `tenant.trial` = `null`. `trial_standard` no existe; el OpenAPI ya está corregido.

## 3. Criterios de aceptación
- **CA-1** — Dado el OpenAPI vivo, Cuando se lee `POST /auth/register`, Entonces su ejemplo trae `plan: "free"` y ningún sitio usa `trial_standard` (sonda `[BCK-009 CA-1]`)
- **CA-2** — Dado la guía sincronizada, Cuando se lee el registro, Entonces dice que `tenant.plan` es siempre `free` y que sin `trialPlan` `tenant.trial` es `null` (sonda `[BCK-009 CA-2]`)

Las sondas no registran empresas: cada registro crea un tenant en el entorno de pruebas (y el límite es 3 por hora).

## 4. Ajuste del frontend
Sin ajuste del frontend: la pantalla de registro muestra «14 días, 2 asientos» y `tenant.trial.endsAt`, que coinciden con el contrato real.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-17 | Spec creada a partir del extra del plan F1x del backend | Documentación del registro distinta del comportamiento real | — |
| 2026-12-18 | Estado del backend → Aceptada (documentación) | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-18 | CA-1 y CA-2 pasan a comprobar la documentación (BCK solo de documentación) sin crear tenants | Sondas contra la rama desplegada en pruebas | — |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-009 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
