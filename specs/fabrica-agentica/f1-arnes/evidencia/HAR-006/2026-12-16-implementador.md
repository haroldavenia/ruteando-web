# Informe implementador — HAR-006 — 2026-12-16

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `main` tras ACC-005 (rama `chore/134-mejoras-backend-vinculadas`)
- Rama / worktree: `chore/134-mejoras-backend-vinculadas`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
Las pruebas `[HAR-006 …]` se escribieron junto con el código; las de `dod`/`lint` se comprobaron en rojo con los casos de fallo de cada prueba (sección 12 ausente, fila sin BCK, BCK inexistente, vínculos rotos).

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `specs/_templates/informe-rol.md` (sección «Oportunidades de backend»), `spec-historia.md` (sección 12), `spec-backend.md` (nueva); los cinco roles con su sección HAR-006; regla `.agents/rules/mejoras-backend.md` (`always_on`); principio 8 en `AGENTS.md` |
| CA-2 | Cumple | `dod` → `checkMejoras`: exige la sección 12 («Ninguna» o filas con `BCK-nnn` existente); exime las historias con «Estado → Hecha» anterior a `2026-12-16` |
| CA-3 | Cumple | `lint` de `BCK` (`lintBackend`): estado del backend, historia de origen que la registra, secciones, criterios, `AJU` que depende de ella o «Sin ajuste del frontend»; `lint` de `AJU`: depende de una `BCK` que la enlaza; `dod` de `BCK` (`dodBackend`): estado del backend cerrado y sondas `[BCK-nnn CA-n]` en `tests/api` |
| CA-4 | Cumple | `/cerrar-fase` paso 4 (revisión, `<fase>x-mejoras-backend`, `BCK`/`AJU`, `entrega-backend.md` o «Sin mejoras del backend»); `/entregar-historia` paso 6; README de la iniciativa |
| CA-5 | Cumple | `node tools/validate-harness.mjs .` → válido; `npm test` 135/135 |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Oportunidades de backend
Ninguna nueva en esta historia (las de F1 están en la sección 12 de ACC-005 y en el inventario de §9 de HAR-006).

## Comandos ejecutados (literal)
```
node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs" -> 135/135 (6 de HAR-006)
npm run coverage:tools -> specs.mjs 99.88 % líneas (la única línea sin cubrir, 297, ya existía)
node tools/validate-harness.mjs . -> Configuración de Antigravity válida
node tools/specs.mjs lint --all -> 43 specs: todas cumplen
node tools/specs.mjs dod ACC-005 -> FAIL esperado: 4 filas de la sección 12 sin BCK (se asignan al cerrar F1, en f1x-mejoras-backend)
npx eslint tools/specs.mjs tools/test/specs.test.mjs -> 0 errores
```

## Limitaciones y no verificado
- `npm test` en Windows: lo ejecuta la persona.
- `specs/fabrica-agentica/README.md` (autorizado) no necesitó cambios.
- ACC-005 queda con el DoD en rojo hasta el cierre de F1, que crea sus `BCK` y completa su sección 12: es el comportamiento buscado (RF-4).

## Adenda — ciclo 1 de revisión (2026-12-16)

Cambios por hallazgo (D2 en §11, pendiente de aprobar):

| Hallazgo | Cambio |
| --- | --- |
| Alta — contendiente #2, calidad-seguridad #1 | `setEstado` inserta la fila al final de la tabla del registro (sección 11; sección 5 en `BCK`), respetando CRLF; fila de ACC-005 reubicada |
| Alta — contendiente #1; Baja — validador #3 | `trace --fase f<N>-…` incluye `f<N>x-mejoras-backend`; `cerrar-fase` usa `f<N>x` de forma coherente |
| Alta — contendiente #3; Media — calidad-seguridad #3; Baja — validador #1 | `checkMejoras` estricto: «Ninguna» sin filas ni viñetas, o tabla (con o sin sangría) con `BCK-nnn` en la primera columna, existente y con la historia como origen |
| Alta — contendiente #4; Media — calidad-seguridad #2; Baja — validador #2 | `lint` de `AJU`: fuera de Borrador exige su `BCK` «Entregada»; `next()` no ofrece `BCK` y espera la entrega para las `AJU`; `lintBackend` rechaza «Archivos autorizados» y marcadores de plantilla |
| Media — calidad-seguridad #3, contendiente #9 | Decisión de Harold: la `BCK` se crea en Borrador al cerrar la historia (regla, `entregar-historia`, `cerrar-fase`, orquestador, plantilla, README) |
| Media — contendiente #5 | Vínculos por ID exacto (`mejorasRows`), no por subcadena |
| Media — contendiente #6; Baja — calidad-seguridad #4 | `dodBackend`: spec fuera de Borrador, ≥ 1 criterio, números únicos, sondas sin `.only`/`.skip`; `specById` reutiliza `resolveSpec` |
| Media — contendiente #7/#8 | Exención por el último cambio de estado (reaperturas) e incluye descartadas; `lintBackend` exige todas las `AJU` que dependen de la `BCK`; `context` de `BCK` con sus secciones |

Pruebas nuevas: 6 `[HAR-006 …]` más (sección 12 estricta, exención, `lint` de `BCK`, `AJU`/`next`, `dod` de `BCK`, `setEstado`/`trace`/`context`). Verificación: `npm test` 141/141; `coverage:tools` `specs.mjs` 99,89 % líneas; `lint --all` 43/43; `validate-harness` válido; ESLint 0 errores.

Veredicto: PASS

## Adenda 2 — entradas nuevas de la verificación focalizada (2026-12-16)

| Entrada | Cambio |
| --- | --- |
| Contendiente focalizado #1 (Baja) | `mejorasRows` por bloques: la cabecera solo se descarta si la sigue el separador; filas sueltas bajo «Ninguna» o tras la tabla cuentan como mejoras |
| Contendiente focalizado #2 (Baja) | `setEstado` localiza el encabezado del registro al inicio de línea (una mención del título en otra sección no cuenta) |
| Calidad-seguridad focalizado #1 (Baja) | `ajustesDe` sin duplicados |
| Calidad-seguridad focalizado #2 (Baja) | `AGENTS.md` y `docs/agent-workflow/README.md` describen el flujo de D2 |

Verificación: `npm test` 141/141 (casos añadidos dentro de las pruebas existentes); `lint --all` 43/43; `validate-harness` válido.

Veredicto: PASS
