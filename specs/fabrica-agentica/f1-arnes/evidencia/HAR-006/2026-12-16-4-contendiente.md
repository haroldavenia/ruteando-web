# Informe contendiente (verificación focalizada) — HAR-006 — 2026-12-16

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `b123336f`
- Rama / worktree: `chore/134-mejoras-backend-vinculadas`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

## Verificación focalizada `b123336f`

| # | Severidad | Hallazgo previo | Estado en `b123336f` | Evidencia / verificación |
| --- | --- | --- | --- | --- |
| 1 | Alta | `trace --fase` omite `f<N>x-mejoras-backend` (`tools/specs.mjs:415-417`) | Cerrado | `tools/specs.mjs:452-456` incluye `f<N>x-mejoras-backend`. Reproducido con `ACC-001` (`Hecha`, `f1-acceso`), `BCK-001` (`Borrador`) y `AJU-001` (`Borrador`): `trace(ctx, { fase: 'f1-acceso' })` y CLI `trace --fase f1-acceso` devuelven `exit 1` (`AJU-001 sin cerrar (Borrador)`, `BCK-001 sin cerrar (Borrador)`). Cubierto en `tools/test/specs.test.mjs:884-903`. |
| 2 | Alta | `setEstado` escribe en `## 12.` en vez de `## 11.`, omite `## 5.` en `BCK` y corrompe `ACC-005` (`tools/specs.mjs:460`) | Cerrado | `tools/specs.mjs:500-511` inserta al final de `## 11. Registro de decisiones y cambios de alcance` (o `## 5. Registro de decisiones` en `BCK-`), preservando CRLF; `specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md:229` reubicó `Estado → Hecha` en §11 (`sec['11...']` = `true`, `sec['12...']` = `false`). Reproducido sobre copia de `spec-historia.md` (`Lista` + `Hecha`) y `BCK-001`: `dod` pasa (`passed: true`) y `BCK-001` registra `Estado → Lista` en `## 5.`. |
| 3 | Alta | `checkMejoras` acepta prosa, viñetas, tablas vacías/indentadas, `Ninguna` contradictoria y `BCK` de otra historia | Cerrado | `tools/specs.mjs:152-162` (`mejorasRows`) y `271-287` (`checkMejoras`). Reproducidos los 9 casos (a)–(i) de `2026-12-16-2-contendiente.md`: todos devuelven `passed: false` (`«Ninguna» o una tabla`, `sin viñetas`, `«Ninguna» sin filas ni viñetas`, `1 filas sin BCK`, `BCK-002 tiene a ACC-001 como historia de origen`). Cubierto en `tools/test/specs.test.mjs:818-838`. |
| 4 | Alta | `AJU` pasa a `Lista` sin `BCK` `Entregada` y `next()` ofrece `BCK` / bloquea `AJU` | Cerrado | `tools/specs.mjs:253-256` (`lint`) y `485-492` (`next`). Reproducido con `BCK-001` en `Propuesta`, `Aceptada` y `Rechazada`: `lint(AJU-001)` falla (`passed: false`) y `next().listas` es `[]`; con `BCK-001` en `Estado: Borrador` + `Estado del backend: Entregada`, `next()` omite `BCK-001` y devuelve `paraDoR: ['AJU-001']`. Cubierto en `tools/test/specs.test.mjs:857-871`. |
| 5 | Media | `lintBackend` vulnerable a subcadena `BCK-0010` y prosa bajo `Ninguna` (`tools/specs.mjs:169`) | Cerrado | `tools/specs.mjs:189` compara `mejorasRows(o.sec[MEJORAS]).some((c) => c[0] === s.id)`. Reproducido con `\| BCK-0010 \| otra \| e \| — \|` y `Ninguna. (No confundir con BCK-001...)`: `lint(BCK-001)` falla en ambos (`passed: false`). Cubierto en `tools/test/specs.test.mjs:847-855`. |
| 6 | Media | `dodBackend` acepta `Estado: Borrador`, 0 CAs, CAs duplicados y `.only` en `tests/api/` | Cerrado | `tools/specs.mjs:407-425` exige `s.estado !== 'Borrador'`, `cas.length > 0`, números únicos y ausencia de `\.(only\|skip)\(` / `\b(fit\|xit)\(` en `tests/api/`. Reproducido en los 3 casos (`BCK-001`, `BCK-002`, `BCK-003`): todos fallan (`passed: false`). Cubierto en `tools/test/specs.test.mjs:873-882`. |
| 7 | Media | `checkMejoras` exime reaperturas post-`2026-12-16` y no exime `Descartada` pre-`2026-12-16` | Cerrado con hueco menor (Baja) | `tools/specs.mjs:265-270` evalúa el último `Estado → …` (`.pop()`) e incluye `Descartada` en `CERRADOS`. Reproducido: reapertura post-`2026-12-16` falla (`passed: false`) y `2026-11-20 \| Estado → Descartada` exime (`passed: true`). Hueco residual no bloqueante: las reales `MAE-008` (`MAE-008-assigned-services.md:154-161`) y `PLA-004` (`PLA-004-data-migration.md:132-139`) siguen dando `FAIL` en `checkMejoras` directo porque su §11 histórica (`2026-11`) no contiene la fila `Estado → Descartada` (ya están `Descartada` y no pasan `dod`). |
| 8 | Media | `lintBackend` omite `AJU` huérfana y `contextPack(BCK)` omite `BCK_SECCIONES` | Cerrado | `tools/specs.mjs:165-167, 205-206` (`ajustesDe` + `huerfanas`) y `649-650` (`BCK_SECCIONES`). Reproducido: `lint(BCK-001)` falla (`toda AJU que depende de BCK-001 está en «Ajuste del frontend»`, nota menor: lista `AJU-001` duplicada al concatenar `ctx.specs` y `ctx.allSpecs`) y `contextPack(BCK-001, ctx)` devuelve 40 líneas incluyendo `## 2. Contrato propuesto`. |
| 9 | Baja | Contradicción entre pasos 6 y 7 de `entregar-historia` respecto a `dod` | Cerrado | Resuelto por D2 (`HAR-006-mejoras-backend-vinculadas.md:59,121`, `.agents/rules/mejoras-backend.md:8`, `.agents/skills/entregar-historia/SKILL.md:18`, `.agents/agents/orquestador.md:50`, `specs/_templates/spec-historia.md:90`): al cerrar la historia se crea la `BCK-nnn` en `Borrador` en `f<N>x-mejoras-backend/` y su ID va en la col 1 de §12 antes de `dod <ID>` (`ACC-005` queda pendiente de `/cerrar-fase f1-acceso` según `HAR-006` §3). |

### Entradas nuevas sobre las correcciones (máx. 2)
1. **Baja (observación, no bloquea) — `mejorasRows` + `checkMejoras` (`tools/specs.mjs:152-162, 275-278`)**: al sustituir `!/^\|/m` por `rows.length === 0` y descartar en `mejorasRows` las 2 primeras líneas `|` de cada bloque sin comprobar separador `| --- |`, un bloque de 1–2 filas `|` sin cabecera ni separador tras `Ninguna.` (o separado por una línea en blanco tras una tabla válida) pasa `checkMejoras` sin registrar `BCK-nnn`.
2. **Baja (observación, no bloquea) — `setEstado` (`tools/specs.mjs:505`)**: `text.indexOf(titulo)` busca la cadena literal sin anclar a inicio de línea (`/^## ...$/m`), por lo que si una sección anterior cita textualmente `## 11. Registro de decisiones y cambios de alcance` en prosa, la fila `Estado → …` se inserta al final de esa sección previa.

## Hallazgos nuevos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | HAR-006 CA-2, RF-2, RNF-1 (`checkMejoras` sobre bloque `\|` sin cabecera) | `tools/specs.mjs:152-162, 275-278` | Ejecutar `dod(ACC-001, ctx)` en árbol temporal con `## 12. Mejoras del backend` conteniendo `Ninguna.\n\n\| — \| mejora sin ID \| e \| — \|` (o una tabla válida seguida de línea en blanco y `\| — \| mejora sin ID \| e \| — \|`). Observado: `dod` devuelve `passed = true`. Esperado: fallar si hay filas de datos `\|` fuera de la cabecera vacía de la plantilla (`\| BCK \| ... \|` + `\| --- \| ... \|`). | Observación (no bloquea): una tabla malformada de 1–2 líneas sin separador `\| --- \|` bajo `Ninguna.` o separada de la tabla principal elude la validación de IDs en `§12`. |
| 2 | Baja | HAR-006 CA-2 (`setEstado` en presencia de referencia previa a `## 11.`) | `tools/specs.mjs:505` | Ejecutar `setEstado` en árbol temporal sobre una spec cuya `## 1.` contiene ``Ver `## 11. Registro de decisiones y cambios de alcance` para historial.`` antes de la sección `## 11.` real. Observado: `sec['11. Registro de decisiones y cambios de alcance'].includes('Estado → Lista')` es `false` y `sec['1. Objetivo y contexto'].includes('Estado → Lista')` es `true`. Esperado: localizar únicamente el encabezado real de sección al inicio de línea. | Observación (no bloquea): solo afecta si una sección previa incluye literalmente el título completo `## 11. Registro de decisiones y cambios de alcance` en prosa. |

## Oportunidades de backend
Ninguna. (La historia modifica únicamente el arnés agéntico, plantillas, documentación del flujo y `ACC-005-rbac-nav.md` en `7eddadb8..b123336f`; la sección 12 «Ninguna.» de `HAR-006` es fiel.)

## Comandos ejecutados (literal)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git diff 7eddadb8..b123336f -> exit 0 (chore/134-mejoras-backend-vinculadas, b123336fbbe0853396891ce507394a88458679d3)
git diff 7eddadb8..b123336f --stat -> exit 0 (15 archivos modificados)
npm test -> exit 0 (141 tests, 141 pass, 0 fail, 0 skipped)
node tools/specs.mjs lint --all -> exit 0 (43 specs: todas cumplen)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint HAR-006 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs trace -> exit 0 (Legacy: 112 elementos (16 cerrados). Endpoints: 129 en alcance (12 cerrados), 6 fuera de alcance, 8 retirados por el backend. Trazabilidad: OK)
node tools/specs.mjs trace --fase f0-fundaciones -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs trace --fase f1-acceso -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs next -> exit 0 (En curso: —; Listas: —; Borradores para DoR: 11)
node tools/specs.mjs dod ACC-004 -> exit 0 (== Resultado: PASS; sección 12 no exigida)
node tools/specs.mjs dod ACC-005 -> exit 1 (FAIL esperado hasta cierre de F1: 4 filas sin BCK)
node $env:TEMP\har006_verif_<rand>.mjs (reproducción de hallazgos #1–#9, reales MAE-008/PLA-004/ACC-005 y 2 entradas nuevas en árboles temporales eliminados en finally) -> exit 0
git status --short; Get-ChildItem $env:TEMP -Filter "har006*" -> exit 0 (árbol limpio, sin temporales residuales)
```

## Limitaciones y no verificado
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7).
- No se ejecutaron `npm run coverage:tools` ni ESLint con salida a archivo en el repositorio por la restricción de solo lectura (`coverage/` y `.tmp/` sin escribir).
- No se ejecutaron `npm run test:api` ni E2E en vivo por prohibición explícita de la tarea (`HAR-006` no modifica `master/` ni `server/`).
- No se leyó `.env` ni código de producto fuera del alcance de `HAR-006`.
