# AJU-002: Tipos de vehículo con búsqueda en servidor, catálogo de categoría y nombre único

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Depende de | MAE-001, BCK-010, BCK-011, BCK-012 |
| Issue | #<n> (pendiente) |
| Rama | (pendiente) |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js` |
| Endpoints `/api/v1` | `GET /resource-types`, `POST /resource-types`, `PUT /resource-types/{id}`, `GET /master-domains/{code}/values` |
| Autor / Fecha | Claude (Cowork), revisión de DoR de MAE-001 / 2026-12-22 |

## 1. Objetivo y contexto

MAE-001 (D1) se implementa con lo que el backend ofrece hoy: búsqueda solo sobre la página cargada, categoría de texto libre y validaciones solo en el formulario. Cuando el backend entregue BCK-010, BCK-011 y BCK-012, esta historia ajusta lo implementado.

| Método | Ruta | Cambio |
| --- | --- | --- |
| GET | `/api/v1/resource-types` | Envía `q` y `sort` (BCK-010) |
| GET | `/api/v1/master-domains/{code}/values` (`code = ResourceCategory`) | Nuevo catálogo para el selector de categoría (BCK-011) |
| POST | `/api/v1/resource-types` | 409 `CONFLICT` `details.field = "name"` junto al campo (BCK-012) |
| PUT | `/api/v1/resource-types/{id}` | Igual que POST (BCK-012) |

## 2. Historia de usuario

Como operador con muchos tipos de vehículo, quiero buscarlos en todo el listado, elegir la categoría de una lista y saber al guardar si el nombre ya existe.

## 3. Alcance

**Incluye**

- Búsqueda del listado con `q` en el servidor (con espera de escritura) y orden por columna con `sort`, volviendo a la página 0.
- Selector de categoría con `MasterDomains.values('ResourceCategory')`; etiqueta del catálogo en la tabla; valor antiguo fuera del catálogo mostrado tal cual.
- 409 de nombre duplicado pintado junto al campo nombre.

**Excluye (no tocar)**

- Cambios del backend (BCK-010 a BCK-013).
- Formularios de vehículo y de configuración (MAE-002, PAQ-001).

**Archivos autorizados**

- `master/js/modules/services/resource_types.api.js`
- `master/js/custom/vehicle_types/vehicle_type_controller.js`
- `master/js/custom/vehicle_types/vehicle_types_controller.js`
- `master/jade/views/pages/vehicle_types/**`
- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/es_AR.json`, `master/i18n/pt_BR.json`
- `tests/unit/fleet-types/**`
- `tests/e2e/fleet-types.e2e.mjs`
- `tests/fixtures/api-v1/**` (solo fixtures nuevos de búsqueda, catálogo y 409)
- `specs/migracion-api-v1/f2x-mejoras-backend/evidencia/AJU-002/**`

## 4. Requisitos

- **RF-1** — Buscar y ordenar tipos de vehículo en el servidor
- **RF-2** — Elegir la categoría del catálogo `ResourceCategory`
- **RF-3** — Avisar del nombre duplicado junto al campo

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado el listado, Cuando escribo «van» y pasa la espera, Entonces una sola petición `GET /resource-types?q=van&page=0&size=20&sort=name,asc` y la tabla muestra su resultado
- **CA-2** (RF-1) — Dado el listado, Cuando ordeno por categoría, Entonces `sort=category,asc` (o `desc` al repetir) y página 0
- **CA-3** (RF-2) — Dado el formulario, Cuando abro la categoría, Entonces veo las etiquetas activas de `ResourceCategory` por `sortOrder` y se envía la `key`
- **CA-4** (RF-2) — Dado un tipo antiguo con categoría fuera del catálogo, Cuando lo abro, Entonces la veo tal cual y debo elegir una del catálogo para guardar
- **CA-5** (RF-3) — Dado un nombre ya usado, Cuando guardo, Entonces el 409 `details.field = "name"` se muestra junto al campo nombre y el formulario conserva lo escrito

## 6. Diseño y restricciones técnicas

- `ResourceTypesApi.page(options)` acepta `q` y `sort`; el controlador del listado deja de filtrar en el cliente.
- El selector usa `MasterDomains` (caché por sesión y respaldo) como el perfil OSRM de MAE-001.
- El 409 se reconoce por `error.code === 'CONFLICT'` y `error.details.field`.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[AJU-002 CA-1]` en `tests/unit/fleet-types/` |
| T-2 | CA-1 | e2e | `[AJU-002 CA-1]` en `tests/e2e/fleet-types.e2e.mjs` |
| T-3 | CA-2 | unitaria | `[AJU-002 CA-2]` en `tests/unit/fleet-types/` |
| T-4 | CA-3 | unitaria | `[AJU-002 CA-3]` en `tests/unit/fleet-types/` |
| T-5 | CA-4 | unitaria | `[AJU-002 CA-4]` en `tests/unit/fleet-types/` |
| T-6 | CA-5 | unitaria | `[AJU-002 CA-5]` en `tests/unit/fleet-types/` |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: MAE-001 Hecha; BCK-010, BCK-011 y BCK-012 «Entregada» (antes no pasa a `Lista`). Si el backend entrega solo una parte, el alcance se recorta en una decisión D-n.
- BCK-013 no necesita ajuste; si el backend añade `details.total` al 409 en uso, el aviso de MAE-001 lo usa aquí.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | | | `evidencia/AJU-002/...` |
| CA-2 | | | `evidencia/AJU-002/...` |
| CA-3 | | | `evidencia/AJU-002/...` |
| CA-4 | | | `evidencia/AJU-002/...` |
| CA-5 | | | `evidencia/AJU-002/...` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada junto con BCK-010 a BCK-013 | Pedido de Harold al aprobar D1 de MAE-001 | — |

## 12. Mejoras del backend

Ninguna.
