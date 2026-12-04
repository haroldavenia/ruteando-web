# HAR-003: Memoria derivada y ahorro de contexto para los agentes

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `fabrica-agentica` / `f1-arnes` |
| Depende de | — |
| Issue | #95 |
| Rama | `chore/95-memoria-y-contexto` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | ruteando-web (línea AngularJS) |
| ADR relacionados | 0003, 0007 |
| Autor / Fecha | Claude (Cowork) por encargo de Harold Avenia / 2026-12-01 |

## 1. Objetivo y contexto
En FND-002 y FND-003 la mayor parte del contexto de los agentes se gastó en: releer la documentación del backend (`docs/contracts/source/`, 1,7 MB), explorar el código archivo a archivo, salidas ruidosas de las pruebas (barras de progreso de Karma, logs completos) y ciclos de revisión repetidos. Harold Avenia pidió incorporar herramientas para reducir tokens (2026-12-01); Obsidian se descartó por no aportar a los agentes.

## 2. Historia de usuario
Como responsable de la fábrica, quiero que los agentes lean solo lo necesario de cada historia, del código y del contrato, para reducir el uso de tokens sin perder trazabilidad ni rigor.

## 3. Alcance
**Incluye**: paquete de contexto por historia en `tools/specs.mjs`; variantes silenciosas de las pruebas; integración documentada de `codebase-memory` (MCP de código) y de graphify (grafo de la documentación); reglas, skills y guías que fijan el orden de consulta; ADR-0007.
**Excluye**: código de la app (`master/js`, `master/jade`, `server/`); Obsidian (descartado); automatizar la generación del grafo en CI.

**Archivos autorizados**
- `tools/specs.mjs`, `tools/test/specs.test.mjs`
- `karma.conf.cjs`, `package.json`, `tests/tools/harness.test.mjs`
- `.agents/rules/memoria-de-codigo.md`, `.agents/rules/github-flow.md`, `.agents/agents/orquestador.md`, `.agents/agents/implementador.md`, `.agents/skills/abrir-pr/SKILL.md`
- `.agents/skills/implementar-spec/SKILL.md`, `.agents/skills/validar-spec/SKILL.md`, `.agents/skills/revision-contendiente/SKILL.md`, `.agents/skills/revision-calidad-seguridad/SKILL.md`, `.agents/skills/entregar-historia/SKILL.md`
- `AGENTS.md`, `.gitignore`
- `docs/agent-workflow/memoria.md`, `docs/agent-workflow/modelos.md`, `docs/agent-workflow/Manual-fabrica-agentica-Antigravity.docx` (manual actualizado con el flujo y las reglas de HAR-003)
- `docs/architecture/adr/0007-memoria-derivada-y-contexto.md`, `docs/architecture/adr/README.md` (índice; también corrige los estados de 0001, 0002 y 0004, ya aceptadas)
- `specs/fabrica-agentica/README.md`, `specs/fabrica-agentica/f1-arnes/HAR-003-memoria-y-contexto.md`

## 4. Requisitos
**Funcionales**
- RF-1: `node tools/specs.mjs context <ID> [--full] [--write]` genera un paquete compacto: cabecera, secciones 2–9 de la spec (todas con `--full`), líneas exactas del contrato que citan los endpoints de la cabecera, fixtures reales, pruebas etiquetadas, archivos autorizados con su tamaño y nombres de la evidencia; con `--write` lo deja en `.tmp/context/<ID>.md`.
- RF-2: `QUIET=1` hace que Karma use el reporter `dots` y log `WARN`; `package.json` ofrece `test:quiet`, `test:unit:quiet`, `test:integration:quiet` y `test:server:quiet` con la misma selección de pruebas que sus variantes normales.
- RF-3: La regla `memoria-de-codigo`, `AGENTS.md`, el orquestador y las skills fijan el orden de consulta: paquete de contexto → `codebase-memory` → `GRAPH_REPORT.md` de graphify → `grep_search` → lectura por rangos; y el uso de las variantes `:quiet`.
- RF-5: Git lo ejecuta la persona: los agentes no ejecutan `git add`, `commit`, `push`, `rebase`, `reset` ni `merge` ni piden salir del sandbox para ellos; entregan un único bloque de PowerShell con los commits (rutas concretas, `git diff --cached --stat`, `Read-Host`, `git commit`).
- RF-4: `docs/agent-workflow/memoria.md` documenta la instalación en Windows de `codebase-memory` y graphify, sus límites y cómo medir el ahorro; `.gitignore` excluye `graphify-out/`.

**No funcionales**
- RNF-1: Índice, grafo y paquetes son derivados: no se versionan ni sustituyen a specs, contrato o ADR (ADR-0007).
- RNF-2: Sin dependencias nuevas en el repositorio; las herramientas externas se instalan por máquina.

## 5. Criterios de aceptación
- **CA-1** (RF-1) — Dado una spec con endpoints en la cabecera, Cuando ejecuto `node tools/specs.mjs context <ID>`, Entonces el paquete incluye las secciones 2–9, las líneas `archivo:línea` del contrato que citan cada endpoint (o un aviso si no hay), los fixtures cuyo nombre corresponde al endpoint, las pruebas `[<ID> CA-n]` con su número, los archivos autorizados con su tamaño o «no existe», y `--write` lo deja en `.tmp/context/<ID>.md`.
- **CA-2** (RF-2) — Dado `QUIET=1`, Cuando se carga `karma.conf.cjs`, Entonces el reporter es `dots` y el log `WARN`; y `package.json` tiene las cuatro variantes `:quiet` con la misma selección de pruebas.
- **CA-3** (RF-3) — Dado el arnés, Entonces la regla `memoria-de-codigo`, `AGENTS.md`, el orquestador y las skills de implementación y revisión citan `specs.mjs context` y las variantes `:quiet`, y `node tools/validate-harness.mjs .` pasa.
- **CA-4** (RF-4) — Dado `docs/agent-workflow/memoria.md`, Entonces documenta la instalación de `codebase-memory` y graphify en Windows y la medición del ahorro; y `.gitignore` contiene `graphify-out/`.

- **CA-5** (RF-5) — Dado el arnés, Entonces `AGENTS.md` (principio 7), la regla `github-flow`, el orquestador, el implementador y las skills `implementar-spec` y `abrir-pr` prohíben a los agentes ejecutar git de escritura y fijan el formato del bloque para la persona.

## 6. Diseño y restricciones técnicas
Ver ADR-0007. `contextPack` reutiliza `parseSpec`, `ticks` y la lista de pruebas de `context(root)`; las referencias al contrato normalizan los parámetros de ruta (`{id}`, `{code}`) para casar plantillas distintas. Las variantes `:quiet` reutilizan las mismas rutas de prueba.

## 7. Casos de prueba esperados
| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | herramienta | Pruebas `[HAR-003 CA-1]` en `tools/test/specs.test.mjs` |
| T-2 | CA-2 | herramienta | Pruebas `[HAR-003 CA-2]` en `tests/tools/harness.test.mjs` |
| T-3 | CA-3 | herramienta | `node tools/validate-harness.mjs .` y revisión de los textos |
| T-4 | CA-4 | herramienta | Revisión de `docs/agent-workflow/memoria.md` y `.gitignore` |
| T-5 | CA-5 | herramienta | Revisión de los textos y `node tools/validate-harness.mjs .` |

## 8. Excepciones de cobertura
Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas
- Dependencias: instalación de `codebase-memory` y graphify en la máquina de cada persona (fuera del repo).
- Riesgo: que un instalador escriba configuración o instrucciones en `AGENTS.md` o `.agents/`; mitigación: revisar `git status` tras instalar y que todo cambio entre por un PR del arnés.
- Riesgo: que el índice o el grafo queden desfasados; mitigación: son orientativos, el watcher de `codebase-memory` reindexa y el grafo se regenera cuando cambia el contrato.
- Piloto: medir con FND-004 frente a FND-003 (tokens aproximados por historia y relecturas de documentos) y anotarlo en `docs/agent-workflow/lecciones.md`.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Decisión | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-01 | Se crea la historia: codebase-memory, graphify, paquete de contexto y salidas silenciosas | Reducir el uso de tokens de la fábrica | Harold Avenia |
| 2026-12-01 | Obsidian queda fuera del alcance | No aporta a los agentes | Harold Avenia |
| 2026-12-01 | Regla fija: git de escritura (add, commit, push, rebase, reset, merge) lo ejecuta la persona con un bloque de PowerShell que prepara el agente | Ahorro de créditos (FND-003 costó ~2 500 créditos, muchas vueltas de aprobación) y evitar commits con mensaje o contenido equivocados | Harold Avenia |
| 2026-12-04 | Estado → Hecha | — | Harold Avenia |
