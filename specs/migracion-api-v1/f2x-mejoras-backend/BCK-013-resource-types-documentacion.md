# BCK-013: Documentar `gasMileage`, `PUT` completo, `active` y el 409 en uso de los tipos de recurso

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | MAE-001 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `PUT /resource-types/{id}`, `DELETE /resource-types/{id}`, `GET /resource-types` |
| Autor / Fecha | Claude (Cowork), revisión de DoR de MAE-001 / 2026-12-22 |

## 1. Problema observado
- **Unidad de `gasMileage`.** La guía §7 la muestra (`32.0`) sin unidad, y la tabla de unidades de `endpoints.md` (línea ~229) no la incluye. ¿km/l, l/100 km, mpg?
- **`PUT` completo.** Verificado el 2026-12-22 que reemplaza (sonda `[BCK-013 CA-2]` en verde), pero la guía no dice si `PUT` reemplaza el registro (los opcionales omitidos quedan `null`) o si solo cambia lo enviado. MAE-001 envía siempre todos los campos (D1) para no borrar datos por error.
- **Nombre del campo de estado.** `endpoints.md` (línea ~247) dice «Soft delete (isActive=false)», pero la guía §7 y el fixture capturado devuelven `active`.
- **409 en uso.** `details.ids` del 409 de `DELETE` (`referencedBy: "resources"`): no se dice si trae todos los ids o un máximo. MAE-001 muestra «En uso por N vehículos» con `ids.length`.

## 2. Contrato propuesto
Solo documentación (guía §7, §1 «Unidades» y `endpoints.md`):
- `gasMileage` en **km/l**, o la unidad que use el backend, añadida a la tabla de unidades.
- `PUT` reemplaza: los opcionales que no vienen quedan `null`.
- El campo es `active` en la respuesta y en el filtro; corregir `isActive` en `endpoints.md`.
- `details.ids` del 409 trae todos los ids que lo bloquean (o, si hay tope, `details.total` con el total).

## 3. Criterios de aceptación
- **CA-1** — Dado la guía y `endpoints.md` sincronizados, Entonces documentan la unidad de `gasMileage` (sonda `[BCK-013 CA-1]`)
- **CA-2** — Dado un tipo con `gasMileage`, Cuando `PUT` sin `gasMileage`, Entonces la respuesta trae `gasMileage: null`, como dice la guía (sonda `[BCK-013 CA-2]`)
- **CA-3** — Dado `endpoints.md` sincronizado, Entonces la fila de `DELETE /resource-types/{id}` no usa `isActive` (sonda `[BCK-013 CA-3]`)
- **CA-4** — Dado la guía sincronizada, Entonces §7 dice si `details.ids` del 409 es completo o trae `details.total` (sonda `[BCK-013 CA-4]`)

## 4. Ajuste del frontend
Sin ajuste del frontend: MAE-001 ya envía el registro completo, lee `active` y cuenta `details.ids`. Si el backend añade `details.total`, se usa en AJU-002.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada en la revisión de DoR de MAE-001 | Huecos de documentación del tipo de recurso; pedido de Harold de preparar las BCK de MAE-001 | — |
| 2026-12-22 | Diagnóstico con sondas contra pruebas: `PUT` ya reemplaza (CA-2 pass); el resto es documentación pendiente (`evidencia/sondas-2026-12-22-diagnostico.md`) | Verificar el problema antes de entregar | — |
