# BCK-011: Catálogo `ResourceCategory` para `resourceType.category`

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Aceptada |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | MAE-001 |
| Ajuste del frontend | AJU-002 |
| Endpoints `/api/v1` | `GET /master-domains/{code}/values`, `POST /resource-types`, `PUT /resource-types/{id}` |
| Autor / Fecha | Claude (Cowork), revisión de DoR de MAE-001 / 2026-12-22 |

## 1. Problema observado
`category` es obligatorio (≤ 50) pero es texto libre: la guía usa `"Van"` en §7 y el fixture capturado `post__resource-types.json` usa `"van"`. No hay catálogo en §14 (la tabla de `master-domains` tiene `OsrmProfile` y no categoría). Cada tenant acabará con «Van», «van», «Camioneta»… y no se podrá filtrar, agrupar ni traducir la categoría (el panel tiene cuatro idiomas).

## 2. Contrato propuesto
- Nuevo enum y catálogo de solo lectura `ResourceCategory` en `GET /api/v1/master-domains/ResourceCategory/values` (`key`, `label`, `description`, `active`, `sortOrder`), por ejemplo `car`, `van`, `truck`, `motorcycle`, `bicycle`, `other`. Las claves exactas las decide el backend.
- `POST` y `PUT /resource-types` validan `category` contra el catálogo: un valor fuera → **400** `VALIDATION_ERROR` con `details.category`.
- Migración: los tipos existentes con texto libre se pasan a la clave equivalente (o a `other`) antes de activar la validación, para que un `PUT` sobre ellos no falle.
- Documentarlo en la guía §7 y §14.

## 3. Criterios de aceptación
- **CA-1** — Dado `GET /master-domains/{code}/values` (`code = ResourceCategory`), Entonces **200** con al menos un valor activo con `key` y `label` (sonda `[BCK-011 CA-1]`)
- **CA-2** — Dado `POST /resource-types` con `category` fuera del catálogo, Entonces **400** `VALIDATION_ERROR` con `details.category` (sonda `[BCK-011 CA-2]`)
- **CA-3** — Dado `POST /resource-types` con una clave del catálogo, Entonces **201** y la respuesta devuelve esa clave (sonda `[BCK-011 CA-3]`)
- **CA-4** — Dado la guía sincronizada, Entonces §14 lista `ResourceCategory` para `resourceType.category` (sonda `[BCK-011 CA-4]`)

## 4. Ajuste del frontend
AJU-002: el campo categoría de MAE-001 pasa de texto libre a selector con `MasterDomains.values('ResourceCategory')`, y la tabla muestra la etiqueta del catálogo. Un valor antiguo fuera del catálogo se muestra tal cual.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada en la revisión de DoR de MAE-001 | Categoría de texto libre sin catálogo; pedido de Harold de preparar las BCK de MAE-001 | — |
| 2026-12-22 | Diagnóstico con sondas contra pruebas: `ResourceCategory` responde 404 y se acepta cualquier `category` (`evidencia/sondas-2026-12-22-diagnostico.md`) | Verificar el problema antes de entregar | — |
| 2026-12-22 | Estado del backend → Aceptada: implementada en `feature/f2x-resource-types` (hanoit-api, sin desplegar), con los dos cambios pedidos por el frontend (sin `active` = todos; unicidad en `PUT` solo si cambia el nombre) | `RESPUESTA_BCK010_013_RESOURCE_TYPES.md` del backend | Equipo backend |
