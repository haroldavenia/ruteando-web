# BCK-012: Validaciones del tipo de recurso (rangos y nombre único)

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | MAE-001 |
| Ajuste del frontend | AJU-002 |
| Endpoints `/api/v1` | `POST /resource-types`, `PUT /resource-types/{id}` |
| Autor / Fecha | Claude (Cowork), revisión de DoR de MAE-001 / 2026-12-22 |

## 1. Problema observado
La guía §7 solo documenta como obligatorios `category` y `name` y sus longitudes. No dice qué pasa con:

- `capacity.*`, `measure.*`, `restriction.*` o `gasMileage` negativos;
- `restriction.minWeight > maxWeight` o `minVolume > maxVolume` (el rango por paquete quedaría vacío y la optimización no asignaría nada);
- dos tipos activos con el mismo nombre en el tenant (el selector del vehículo mostraría dos entradas iguales).

MAE-001 valida esto en el formulario, pero la regla debe estar en el servidor (otros clientes, importaciones) y el panel debe poder mostrar el error del servidor junto al campo.

## 2. Contrato propuesto
- Valores numéricos `>= 0`; si no → **400** `VALIDATION_ERROR` con `details` por campo (por ejemplo `capacity.weight`).
- `restriction.minWeight <= restriction.maxWeight` y `minVolume <= maxVolume` cuando vienen ambos → **400** `VALIDATION_ERROR` con `details["restriction.minWeight"]` (o el campo `min*` que falle).
- `name` único entre los tipos **activos** del tenant, sin distinguir mayúsculas → **409** `CONFLICT` con `details { field: "name", value }` (el mismo formato que la guía de paquetes, §15).
- Documentarlo en la guía §7.

## 3. Criterios de aceptación
- **CA-1** — Dado `restriction.minWeight` mayor que `maxWeight`, Cuando `POST /resource-types`, Entonces **400** `VALIDATION_ERROR` y `details` nombra el campo (sonda `[BCK-012 CA-1]`)
- **CA-2** — Dado `capacity.weight` negativo, Entonces **400** `VALIDATION_ERROR` con `details` del campo (sonda `[BCK-012 CA-2]`)
- **CA-3** — Dado un tipo activo «X», Cuando creo otro con nombre «x», Entonces **409** `CONFLICT` con `details.field = "name"` (sonda `[BCK-012 CA-3]`)
- **CA-4** — Dado un tipo «X» desactivado, Cuando creo otro «X», Entonces **201** (sonda `[BCK-012 CA-4]`)

## 4. Ajuste del frontend
AJU-002: el formulario de MAE-001 pinta el 409 de nombre duplicado junto al campo nombre (hoy sería un aviso genérico). Los `VALIDATION_ERROR` por campo ya los pinta MAE-001 desde `details`.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada en la revisión de DoR de MAE-001 | Reglas del tipo de recurso sin definir en el servidor; pedido de Harold de preparar las BCK de MAE-001 | — |
| 2026-12-22 | Diagnóstico con sondas contra pruebas: se aceptan `min > max`, negativos y nombres activos duplicados (201) (`evidencia/sondas-2026-12-22-diagnostico.md`) | Verificar el problema antes de entregar | — |
