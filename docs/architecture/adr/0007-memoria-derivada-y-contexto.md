# ADR-0007: Memoria derivada y ahorro de contexto para los agentes

- Estado: Propuesto
- Fecha: 2026-12-01
- Specs: HAR-003

## Contexto
- Los agentes releen documentos grandes: `docs/contracts/source/` ocupa 1,7 MB y la `migration-guide.md` es la fuente canónica de las specs.
- La exploración del código se hace archivo a archivo con `grep_search` y `view_file`.
- Las salidas de Karma (`progress`) y los logs de CI llenan el contexto con líneas que no aportan.
- `.agents/mcp_config.json` ya declara el MCP `codebase-memory`, pero no estaba instalado ni su uso era obligatorio.
- La experiencia con `.cursor/specs/` (specs de la API v3 que competían con el contrato) muestra el riesgo de tener una segunda fuente de verdad.

## Decisión
1. **Paquete de contexto por historia:** `node tools/specs.mjs context <ID>` es el punto de partida de todo subagente. El orquestador lo genera con `--write` (`.tmp/context/<ID>.md`) y lo pasa al lanzar al implementador y a los revisores.
2. **Código:** MCP `codebase-memory` (índice en `~/.cache/codebase-memory-mcp/`, fuera del repo) antes de leer archivos completos: `search_graph`, `trace_call_path`, `search_code`, `get_code_snippet`, `detect_changes`. No se usan `manage_adr` ni `ingest_traces`.
3. **Documentación:** graphify bajo demanda sobre `docs/contracts/` cuando cambia el contrato; salida en `graphify-out/` (ignorada). Los agentes leen `GRAPH_REPORT.md` y después solo las líneas citadas.
4. **Pruebas:** variantes `:quiet` para agentes (`QUIET=1` en Karma: reporter `dots` y log `WARN`; `node --test` con reporter `dot`).
5. **Modelo por tarea:** razonamiento fuerte para implementar y revisar; modelos rápidos para tareas mecánicas en conversaciones aparte.
6. **Principio:** índice, grafo y paquetes son **derivados y desechables**. No se versionan y nunca son fuente de requisitos; ante conflicto mandan spec, contrato y ADR.

## Alternativas descartadas
- Obsidian como memoria de los agentes: no reduce tokens (los agentes ya leen Markdown) y crearía una segunda fuente de verdad fuera del repo.
- Versionar el grafo o los paquetes: se desfasan y compiten con las fuentes.
- Resúmenes escritos a mano de la documentación del backend: se desfasan sin aviso.

## Consecuencias
- Cada máquina debe instalar `codebase-memory` y, si quiere el grafo, graphify (`docs/agent-workflow/memoria.md`).
- Los instaladores pueden escribir configuración en el repo: se revisa `git status` y todo cambio entra por un PR del arnés.
- El ahorro se mide en el piloto FND-004 frente a FND-003.
