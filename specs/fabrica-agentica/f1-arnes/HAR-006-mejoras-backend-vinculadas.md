# HAR-006: Mejoras del backend vinculadas y fase intermedia

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `fabrica-agentica` / `f1-arnes` |
| Depende de | HAR-005 |
| Issue | #134 |
| Rama | `chore/134-mejoras-backend-vinculadas` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | ruteando-web (línea AngularJS) |
| ADR relacionados | 0003 |
| Autor / Fecha | Claude (Cowork) a petición de Harold Avenia / 2026-12-15 |

## 1. Objetivo y contexto

Durante F1 aparecieron oportunidades de mejora del backend que hoy solo quedan en informes o en el chat: el enlace de restablecimiento del correo apunta a un dominio que no sirve la app (`app.frontend-url`), la guía (§2) dice que solo `tenant_admin` lista usuarios pero el backend responde 200 a `super_admin`, la guía pide `GET /auth/me` tras recargar aunque el refresh ya trae `user`, el código `INCORRECT_PASSWORD` no está en el catálogo de errores, y el límite de login cuenta los logins correctos. Harold fijó la premisa (2026-12-15): **toda oportunidad de mejora del backend se hace saber, con specs separadas de backend y de frontend y vinculadas entre sí; al cerrar cada fase se revisa todo y, si hay mejoras, se abre una fase intermedia con las specs de backend y los ajustes del frontend ya implementado.**

## 2. Historia de usuario

Como responsable de la migración, quiero que el arnés detecte, registre y vincule las mejoras del backend con los ajustes del frontend que provocan, para que ninguna se pierda y el frontend se actualice cuando el backend las entregue.

## 3. Alcance

**Incluye**

- Regla siempre activa `.agents/rules/mejoras-backend.md` y principio nuevo en `AGENTS.md`.
- Instrucciones en los cinco roles: los revisores y el implementador reportan «Oportunidades de backend» en su informe; el orquestador las consolida en la spec al cerrar la historia y en la fase intermedia al cerrar la fase.
- Plantillas: sección «12. Mejoras del backend» en la spec de historia; plantilla nueva `spec-backend.md` (prefijo `BCK`) y uso de `AJU` para los ajustes del frontend; sección en `informe-rol.md`.
- Skills `entregar-historia` y `cerrar-fase`: paso de revisión de mejoras del backend y creación de la fase intermedia `f<N>x-mejoras-backend`.
- `tools/specs.mjs`: el DoD exige la sección 12 rellena («Ninguna» o filas con `BCK-nnn` existentes); `lint` de las `BCK`/`AJU` exige su vínculo recíproco; `trace --fase` incluye la fase intermedia.
- Documentación del flujo (`docs/agent-workflow/README.md`) y de la iniciativa (`specs/migracion-api-v1/README.md`: fases intermedias).

**Excluye (no tocar)**

- Crear ahora las `BCK`/`AJU` de F1: se crean al cerrar F1 con el procedimiento nuevo (`/cerrar-fase f1-acceso`).
- Cambiar código de producto (`master/`, `server/`).
- Escribir en el repositorio del backend: las `BCK` se entregan al equipo de Hanoit como documento, como hoy `BACKEND_PENDIENTES`.

**Archivos autorizados**

- `AGENTS.md`
- `.agents/rules/mejoras-backend.md` (nuevo)
- `.agents/agents/orquestador.md`, `implementador.md`, `validador.md`, `contendiente.md`, `calidad-seguridad.md`
- `.agents/skills/entregar-historia/SKILL.md`, `.agents/skills/cerrar-fase/SKILL.md`, `.agents/skills/nueva-spec/SKILL.md`
- `specs/_templates/spec-historia.md`, `specs/_templates/informe-rol.md`, `specs/_templates/spec-backend.md` (nuevo)
- `specs/migracion-api-v1/README.md`, `specs/fabrica-agentica/README.md`
- `docs/agent-workflow/README.md`
- `tools/specs.mjs`, `tools/test/specs.test.mjs`
- `tests/tools/**` (solo si `validate-harness` lo exige)
- `specs/fabrica-agentica/f1-arnes/evidencia/HAR-006/**`
- `specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md` (solo reubicar en §11 la fila «Estado → Hecha»; D2)

## 4. Requisitos

**Funcionales**

- **RF-1** — Toda oportunidad de mejora del backend detectada por cualquier rol queda en su informe (sección «Oportunidades de backend») y no solo en el chat
- **RF-2** — Cada historia cierra con la sección 12 «Mejoras del backend» rellena: «Ninguna» o una fila por mejora con su `BCK-nnn` (creada en Borrador al cerrar la historia, D2)
- **RF-3** — Una mejora del backend tiene su spec `BCK-nnn` (lado backend: problema, contrato propuesto, criterios verificables por sonda) y, si el frontend ya implementado debe cambiar, su spec `AJU-nnn` (lado frontend); ambas se enlazan entre sí y con la historia de origen
- **RF-4** — Al cerrar una fase se revisan de nuevo todas sus historias y el contrato; si hay mejoras, se crea la fase intermedia `f<N>x-mejoras-backend` con sus `BCK` y `AJU` antes de abrir la fase siguiente; si no, el cierre deja constancia de «Sin mejoras del backend»
- **RF-5** — Las herramientas del arnés verifican estos vínculos (DoD de la historia y lint de `BCK`/`AJU`)

**No funcionales**

- **RNF-1** (trazabilidad) — Ninguna mejora queda sin ID: una frase en el chat o en un informe sin `BCK` no cuenta como registrada.
- **RNF-2** (separación) — Una `BCK` nunca autoriza código de frontend y una `AJU` nunca describe cambios del backend.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado `specs/_templates/informe-rol.md` y los cinco roles, Cuando un rol escribe su informe, Entonces tiene la sección «Oportunidades de backend» (o «Ninguna»)
- **CA-2** (RF-2) — Dado una historia sin la sección 12 o con una `BCK` inexistente, Cuando ejecuto `node tools/specs.mjs dod <ID>`, Entonces falla con el motivo; con «Ninguna» o con `BCK` existentes, pasa
- **CA-3** (RF-3) — Dado una `BCK-nnn` sin historia de origen o una `AJU-nnn` sin su `BCK`, Cuando ejecuto `node tools/specs.mjs lint <ID>`, Entonces falla; con el vínculo recíproco, pasa
- **CA-4** (RF-4) — Dado `/cerrar-fase`, Entonces su procedimiento revisa las mejoras de todas las historias de la fase y crea `f<N>x-mejoras-backend` si las hay, o anota «Sin mejoras del backend» en `cierre-<fase>.md`
- **CA-5** (RF-5) — Dado `node tools/validate-harness.mjs .`, Entonces la regla nueva y los roles actualizados son válidos y `npm test` pasa

## 6. Diseño y restricciones técnicas

- IDs: `BCK-nnn` (backend) y `AJU-nnn` (ajuste del frontend), numeración única en la iniciativa; viven en `specs/migracion-api-v1/f<N>x-mejoras-backend/`.
- `BCK` (plantilla `spec-backend.md`): historia de origen, problema observado (con evidencia: sonda, informe o contrato), contrato propuesto (endpoint, campos, códigos), criterios verificables por sonda en `tests/api/`, `AJU` vinculada o «sin ajuste del frontend», estado del lado backend (propuesta · aceptada · entregada · rechazada).
- `AJU`: spec de historia normal (plantilla de historia) con «Depende de: BCK-nnn»; solo se pasa a `Lista` cuando su `BCK` está «entregada».
- La fase intermedia se cierra con `/cerrar-fase` como las demás; su entrega al backend es un documento generado desde las `BCK` (formato de `BACKEND_PENDIENTES`).

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | herramienta | `[HAR-006 CA-1]` en `tools/test/specs.test.mjs`: plantilla y roles con la sección |
| T-2 | CA-2 | herramienta | `[HAR-006 CA-2]` en `tools/test/specs.test.mjs`: `dod` con y sin sección 12 / `BCK` inexistente |
| T-3 | CA-3 | herramienta | `[HAR-006 CA-3]` en `tools/test/specs.test.mjs`: `lint` de `BCK`/`AJU` con y sin vínculo |
| T-4 | CA-4 | herramienta | `[HAR-006 CA-4]` en `tools/test/specs.test.mjs`: `cerrar-fase` describe la fase intermedia y la constancia |
| T-5 | CA-5 | herramienta | `[HAR-006 CA-5]` en `tools/test/specs.test.mjs`: `validate-harness` sobre el repositorio |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: HAR-005 (último cambio del arnés).
- Riesgo: las historias ya cerradas (FND-*, ACC-001…ACC-004) no tienen sección 12; el DoD solo se exige a historias que se cierren después de HAR-006, y el cierre de F1 hace la revisión retroactiva.
- Inventario inicial para `f1x-mejoras-backend` (se crea al cerrar F1, no en esta historia): `app.frontend-url` del entorno de pruebas; matriz de roles §2 frente a la respuesta real de `GET /users` y frente a la maqueta; `GET /auth/me` tras recargar frente a un refresh que ya trae `user`; `INCORRECT_PASSWORD` fuera del catálogo §15 y del OpenAPI; límite de login que cuenta los logins correctos.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tools/test/specs.test.mjs` | PR de HAR-006 (`chore(HAR-006)`, `fix(HAR-006)` D2) | `evidencia/HAR-006/2026-12-16-implementador.md` (adendas 1 y 2), `2026-12-16-1-validador.md` (PASS), `2026-12-16-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS WITH GAPS), `2026-12-16-3-calidad-seguridad.md` (FAIL; focalizada `-5-calidad-seguridad.md`, PASS WITH GAPS); `npm test` 141/141 |
| CA-2 | `tools/test/specs.test.mjs` | PR de HAR-006 (`chore(HAR-006)`, `fix(HAR-006)` D2) | `evidencia/HAR-006/2026-12-16-implementador.md` (adendas 1 y 2), `2026-12-16-1-validador.md` (PASS), `2026-12-16-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS WITH GAPS), `2026-12-16-3-calidad-seguridad.md` (FAIL; focalizada `-5-calidad-seguridad.md`, PASS WITH GAPS); `npm test` 141/141 |
| CA-3 | `tools/test/specs.test.mjs` | PR de HAR-006 (`chore(HAR-006)`, `fix(HAR-006)` D2) | `evidencia/HAR-006/2026-12-16-implementador.md` (adendas 1 y 2), `2026-12-16-1-validador.md` (PASS), `2026-12-16-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS WITH GAPS), `2026-12-16-3-calidad-seguridad.md` (FAIL; focalizada `-5-calidad-seguridad.md`, PASS WITH GAPS); `npm test` 141/141 |
| CA-4 | `tools/test/specs.test.mjs` | PR de HAR-006 (`chore(HAR-006)`, `fix(HAR-006)` D2) | `evidencia/HAR-006/2026-12-16-implementador.md` (adendas 1 y 2), `2026-12-16-1-validador.md` (PASS), `2026-12-16-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS WITH GAPS), `2026-12-16-3-calidad-seguridad.md` (FAIL; focalizada `-5-calidad-seguridad.md`, PASS WITH GAPS); `npm test` 141/141 |
| CA-5 | `tools/test/specs.test.mjs` | PR de HAR-006 (`chore(HAR-006)`, `fix(HAR-006)` D2) | `evidencia/HAR-006/2026-12-16-implementador.md` (adendas 1 y 2), `2026-12-16-1-validador.md` (PASS), `2026-12-16-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS WITH GAPS), `2026-12-16-3-calidad-seguridad.md` (FAIL; focalizada `-5-calidad-seguridad.md`, PASS WITH GAPS); `npm test` 141/141 |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-15 | Spec creada a partir de la premisa de Harold: mejoras del backend con specs separadas de backend (`BCK`) y frontend (`AJU`), vinculadas; specs `BCK` en este repositorio, en una fase intermedia `f<N>x-mejoras-backend`; revisión completa al cerrar cada fase | Premisa del proyecto (chat 2026-12-15) | Harold Avenia (premisa y respuestas del 2026-12-15) |
| 2026-12-15 | **[D1]** Diseño: prefijos `BCK`/`AJU`, sección 12 obligatoria en el DoD de las historias que se cierren desde ahora, plantilla `spec-backend.md`, chequeos en `specs.mjs`, pasos nuevos en `entregar-historia` y `cerrar-fase`; ACC-005 (en curso) ya aplica la premisa a mano | Revisión previa a `Lista` | Harold Avenia (aprobación explícita, 2026-12-15) |
| 2026-12-16 | Estado → Lista | Premisa del 2026-12-15; D1 aprobada | Harold Avenia |
| 2026-12-16 | **[D2]** Ciclo 1 de revisión: (Harold, 2026-12-16) **cada historia crea en Borrador las `BCK` de sus mejoras al cerrarse**, en `f<N>x-mejoras-backend/`; el cierre de fase revisa todo, completa las `BCK`, crea las `AJU` y prepara la entrega (resuelve la contradicción entre el paso 6 de `entregar-historia` y el DoD). Correcciones: `setEstado` escribe la fila de estado en el registro (11 en historias, 5 en `BCK`) aunque haya sección 12 detrás, y se reubica la fila «Estado → Hecha» que había caído en la sección 12 de ACC-005; `trace --fase` incluye la fase intermedia; la sección 12 exige «Ninguna» sin filas ni viñetas o una tabla con la `BCK` en la primera columna y con esta historia como origen; una `AJU` solo sale de Borrador con su `BCK` «Entregada» y `next()` no ofrece `BCK`; `lint` de `BCK` sin marcadores de plantilla, sin «Archivos autorizados» y con todas sus `AJU`; vínculos por ID exacto (sin subcadenas); `dod` de `BCK` con criterios únicos, fuera de Borrador y sin `.only`; la exención usa el último cambio de estado e incluye las descartadas; `context` de una `BCK` usa sus secciones. Archivo añadido al alcance: `specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md` (solo reubicar la fila). Verificación focalizada (contendiente y calidad-seguridad, PASS WITH GAPS; entradas nuevas Baja): filas «|» sin separador también cuentan como mejoras; `setEstado` solo reconoce el encabezado real del registro; mensaje de AJU sin duplicados; `AGENTS.md` y `docs/agent-workflow/README.md` alineados con D2 | Revisión ciclo 1 | Harold Avenia (aprobación explícita, 2026-12-16) |
| 2026-12-16 | Estado → Hecha | Revisión ciclo 1 y focalizada; D1–D2 aprobadas | Harold Avenia |
| 2026-12-16 | **[D3]** Tras el cierre (decisión de Harold al cerrar F1): `trace --fase f<N>-…` informa las `BCK`/`AJU` abiertas de su fase intermedia sin bloquear; la fase cierra con la intermedia creada y entregada, y la intermedia se cierra aparte cuando el backend entrega. Cambia `tools/specs.mjs` (`trace`), su prueba, la regla, `cerrar-fase` y el README de la iniciativa; viaja en el PR del cierre de F1 | Cierre de F1 | Harold Avenia (2026-12-21, «Apruebo D3 de HAR-006») |

## 12. Mejoras del backend

Ninguna. (Esta historia cambia el arnés; las mejoras de F1 se registran al cerrar F1.)
