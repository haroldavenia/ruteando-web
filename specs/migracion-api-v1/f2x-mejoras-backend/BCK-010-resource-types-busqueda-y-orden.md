# BCK-010: Búsqueda `?q=` y orden `sort` en `GET /resource-types`

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f2x-mejoras-backend` |
| Historia de origen | MAE-001 |
| Ajuste del frontend | AJU-002 |
| Endpoints `/api/v1` | `GET /resource-types` |
| Autor / Fecha | Claude (Cowork), revisión de DoR de MAE-001 / 2026-12-22 |

## 1. Problema observado
El listado de tipos de recurso es paginado (`size=20`), pero no tiene búsqueda de texto ni orden documentado:

- `docs/contracts/source/migration-guide.md` §7 «Tipos de recurso» solo documenta `?active=true`. `?q=` existe solo en `packages` (§7, línea ~777).
- La tabla «Ordenamiento (`sort`)» de `docs/contracts/source/endpoints.md` (línea ~449) lista seis listados; `resource-types` no está. La guía (§1 «Orden») tampoco lo incluye.

Consecuencia: MAE-001 solo puede filtrar la página cargada (D1 de MAE-001). Un tenant con más de 20 tipos no encuentra el que busca sin pasar páginas, y el orden de la tabla depende de lo que devuelva la base.

## 2. Contrato propuesto
- `GET /api/v1/resource-types?q=&active=&page=&size=&sort=`.
- `q`: busca sin distinguir mayúsculas en `name` y `category`, texto literal (como `packages`). Más de 80 caracteres → **422**. Se combina con `active`, `page` y `sort`.
- `sort`: lista blanca `name`, `category`, `createdAt`, `updatedAt`; sin `sort`, `name,asc`. Fuera de la lista → **400** `BAD_REQUEST` con los campos permitidos (mismo comportamiento que los otros seis listados).
- Documentarlo en la guía §7 y en la tabla «Ordenamiento» de `endpoints.md`.

## 3. Criterios de aceptación
- **CA-1** — Dado dos tipos con un texto único en el nombre, Cuando `GET /resource-types?q=<texto en minúsculas>`, Entonces `content` trae esos dos y ningún otro (sonda `[BCK-010 CA-1]`)
- **CA-2** — Dado esos tipos, Cuando `?q=<texto>&sort=name,desc`, Entonces vienen en orden descendente por nombre (sonda `[BCK-010 CA-2]`)
- **CA-3** — Dado `sort=noExiste`, Entonces **400** `BAD_REQUEST` (sonda `[BCK-010 CA-3]`)
- **CA-4** — Dado `q` de 81 caracteres, Entonces **422** (sonda `[BCK-010 CA-4]`)
- **CA-5** — Dado `endpoints.md` sincronizado, Entonces la tabla «Ordenamiento» incluye `GET /resource-types` y la guía documenta `?q=` (sonda `[BCK-010 CA-5]`)

## 4. Ajuste del frontend
AJU-002: el listado de MAE-001 envía el texto de búsqueda como `q` (con espera de escritura) y el orden de columna como `sort`, en lugar de filtrar la página cargada.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada en la revisión de DoR de MAE-001 | Listado sin búsqueda ni orden documentado; pedido de Harold de preparar las BCK de MAE-001 | — |
| 2026-12-22 | Diagnóstico con sondas contra pruebas: `q` y `sort` se ignoran (200), sin 400 ni 422 (`evidencia/sondas-2026-12-22-diagnostico.md`) | Verificar el problema antes de entregar | — |
