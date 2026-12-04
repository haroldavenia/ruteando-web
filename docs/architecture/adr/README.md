# Decisiones de arquitectura (ADR)

Una decisión = un archivo `NNNN-titulo.md` (plantilla `0000-plantilla.md`). Nunca se borra: se reemplaza con otro ADR que lo indique. Estados: Propuesto → Aceptado | Rechazado | Reemplazado por ADR-NNNN.

| ADR | Título | Estado |
| --- | --- | --- |
| [0001](0001-github-flow-y-rama-base.md) | GitHub Flow y rama base de la línea AngularJS | Reemplazado por ADR-0008 (2026-12-04) |
| [0002](0002-proxy-mismo-origen.md) | Consumir `/api/v1` por un proxy del mismo origen | Aceptado (2026-11-30, FND-002) |
| [0003](0003-arnes-agentico-antigravity.md) | Arnés agéntico de Antigravity a partir de harness-engineering | Propuesto |
| [0004](0004-capa-api-y-sesion.md) | `ApiClient` único, servicios por entidad y sesión JWT | Aceptado (2026-11-30; la sesión la implementa ACC-001) |
| [0005](0005-controles-de-calidad.md) | Pruebas AngularJS, CI y cobertura de diff ≥ 90 % | Propuesto (FND-001) |
| [0006](0006-sistema-ui.md) | Sistema UI `rw-*` y maquetas navegables | Propuesto (FND-005) |
| [0007](0007-memoria-derivada-y-contexto.md) | Memoria derivada y ahorro de contexto para los agentes | Propuesto (HAR-003) |
| [0008](0008-main-linea-angularjs.md) | `main` es la línea AngularJS; Angular 21 archivada | Aceptado (2026-12-04, HAR-004) |

Las ADR del backend viven en `docs/contracts/source/backend-docs/adr/` y no se editan aquí.
