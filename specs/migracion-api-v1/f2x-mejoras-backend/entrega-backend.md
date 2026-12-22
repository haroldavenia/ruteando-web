# Mejoras del backend detectadas en F2 (maestros) — tipos de recurso

Dic 22, 2026 · Frontend ruteando-web (línea AngularJS) · Fase intermedia `f2x-mejoras-backend` (HAR-006)

**Borrador anticipado.** Se prepara en la revisión de DoR de MAE-001, antes de implementarla, para que el backend pueda planificarlo desde ya. Al cerrar F2 se completa con las mejoras de las demás historias de maestros y se entrega como documento final.

Pide al equipo del backend de Hanoit cuatro cambios sobre `/api/v1/resource-types`. Cada uno tiene su spec en esta carpeta (`BCK-nnn`) con la evidencia y criterios verificables por sonda contra el entorno de pruebas (tenant `sdd-test`). Ninguno bloquea al frontend: MAE-001 se implementa con el contrato actual y AJU-002 ajusta lo hecho cuando el backend entregue.

## Resumen

| ID | Tipo | Cambio pedido | Prioridad sugerida | Ajuste del frontend |
| --- | --- | --- | --- | --- |
| [BCK-010](BCK-010-resource-types-busqueda-y-orden.md) | Contrato | `?q=` (nombre y categoría) y `sort` con lista blanca en `GET /resource-types` | Media: sin ella la búsqueda solo cubre la página cargada | [AJU-002](AJU-002-tipos-vehiculo-busqueda-catalogo-validacion.md) |
| [BCK-011](BCK-011-resource-types-catalogo-categoria.md) | Contrato y migración de datos | Catálogo `ResourceCategory` y validación de `category` | Media: evita categorías duplicadas y permite traducirlas | [AJU-002](AJU-002-tipos-vehiculo-busqueda-catalogo-validacion.md) |
| [BCK-012](BCK-012-resource-types-validaciones.md) | Contrato | Valores ≥ 0, `min ≤ max` en `restriction` y nombre único entre activos (409 `details.field`) | Media: un rango vacío deja tipos que no reciben paquetes | [AJU-002](AJU-002-tipos-vehiculo-busqueda-catalogo-validacion.md) |
| [BCK-013](BCK-013-resource-types-documentacion.md) | Documentación | Unidad de `gasMileage`, `PUT` reemplaza, `active` (no `isActive`) y `details.ids` del 409 completo | Baja | — |

## Qué necesitamos de vuelta

Para cada `BCK`: si se acepta o se rechaza (y por qué), la rama o versión donde queda, y el contrato final (códigos, campos, claves del catálogo). Con eso el frontend actualiza la spec a «Aceptada» o «Rechazada», ajusta la sonda `[BCK-nnn CA-n]` y, al entregarse, la marca «Entregada».

## Cómo se verifica

Sondas en `tests/api/f2x-mejoras-backend.api.test.mjs` (una por criterio). Se omiten en la CI mientras las BCK estén en «Propuesta»; se corren a mano con `F2X_SONDAS=1` contra el entorno de pruebas desplegado. Crean tipos `sdd-f2x-…` en `sdd-test` y los desactivan al terminar.

## Evidencia común

- Contrato consultado: `docs/contracts/source/migration-guide.md` (§1 «Orden» y «Unidades», §7 «Tipos de recurso», §14, §15) y `endpoints.md` («Ordenamiento», tabla de unidades, «Resource Types»), sincronizados el 2026-12-21.
- Fixtures capturados: `tests/fixtures/api-v1/*resource-types*.json`.
- Revisión de DoR de MAE-001 (D1, 2026-12-22).
