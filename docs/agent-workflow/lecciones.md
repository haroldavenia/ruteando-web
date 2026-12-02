# Lecciones aprendidas

Cada entrada: fecha, historia, lección, acción. Se borra cuando la acción queda incorporada a una regla, plantilla o ADR.

| Fecha | Historia | Lección | Acción |
| --- | --- | --- | --- |
| 2026-11-20 | FND-001 | La app real (`app.init.js`) depende de ~20 módulos de bower que no están en npm ni en CI sin `bower install`. | Karma carga un módulo `angle` de prueba + `tests/helpers/sources.json`; la carga completa se prueba en E2E. Incorporado (ADR-0005). |
| 2026-11-20 | FND-001 | Lanzar `node --test` dentro de otra prueba hereda `NODE_TEST_CONTEXT` y el hijo no imprime nada. | Borrar `NODE_TEST_CONTEXT` del entorno del hijo (`tests/tools/harness.test.mjs`). |
| 2026-11-20 | FND-002 | Los archivos legacy usan CRLF; reescribirlos con LF convierte todo el archivo en "modificado" y hunde la cobertura de diff. | Editar conservando CRLF (`.gitattributes` propuesto en ADR-0005). |
| 2026-11-20 | FND-002 | Los servidores HTTP de prueba no cierran con conexiones keep-alive abiertas por `fetch`. | `shut()` con `closeAllConnections()` en `tests/server/helpers.mjs`. |
| 2026-11-20 | FND-003 | Los fixtures capturados antes del contrato v3 traen `Role` en mayúsculas y `JourneyStatus.planned`. | Recapturar con `tests/tools/capture-fixture.mjs` en ACC-005/JOR-002 (anotado en `contract-gaps.md`). |
| 2026-11-20 | FND-002 | `/zones` no es paginado (arreglo) aunque el resto de listados sí. | Prueba de contrato lo fija; MAE-004 lee `/zones` con `ApiClient.get` (sin `page()`). |

## Créditos de Antigravity por historia (HAR-002)

Se anotan los créditos que muestra Antigravity en «Actividad por hora», por fase. Sirven para medir el efecto de los cambios del arnés (HAR-003: paquete de contexto y git por la persona; HAR-002: verificación focalizada con presupuesto, revisores sin repetir y validador en `flash`).

| Historia | Tipo | Implementador | Revisiones | Verificación focalizada | Total | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| FND-003 | Nueva | — | — | — | 2500 | Antes de HAR-003; sin desglose |
| FND-004 | Regularización | 614 | 838 (revisiones + focalizada) | (incluida) | 1452 | Con HAR-003; correcciones de cierre en la sesión de Claude (sin créditos) |
| FND-005 | Regularización | pendiente | pendiente | pendiente (3 ciclos) | pendiente | La persona anota los créditos por hora; correcciones de los ciclos 1–3 en la sesión de Claude |

Lección (FND-004, FND-005): las revisiones cuestan más que la implementación cuando los revisores repiten verificaciones que su sandbox no completa y el contendiente no tiene criterio de parada. Acción: HAR-002 RF-9, RF-11, RF-12.
