# Memoria del proyecto y del código

| Información | Dónde | Quién la actualiza | Cómo se corrige |
| --- | --- | --- | --- |
| Requisitos e historias | `specs/` + Issues | Orquestador propone, humano aprueba | PR que edita la spec y registra el cambio (sección 11) |
| Contrato del backend | `docs/contracts/` | `/sincronizar-contrato` | PR; lo anterior pasa a `source/historico/` |
| Diseño de pantallas | `docs/ui/` | `/disenar-pantalla` | PR con captura y confirmación humana |
| Decisiones de arquitectura | `docs/architecture/adr/` | Cualquiera propone; humano acepta | ADR nuevo que reemplaza al anterior |
| Convenciones y flujo | `AGENTS.md`, `.agents/`, `docs/engineering/` | Dueño del arnés | PR |
| Estado de la migración | `node tools/specs.mjs status` + GitHub Projects | Automático + orquestador | En la spec (estado) y en GitHub |
| Lecciones | `docs/agent-workflow/lecciones.md` | Orquestador al cerrar una historia | PR; se eliminan al volverse regla o ADR |
| Índice de código | `codebase-memory-mcp` (fuera del repo, `~/.cache/codebase-memory-mcp/`) | Watcher del MCP | `index_repository` |
| Grafo de la documentación | `graphify-out/` (ignorado) | Persona, bajo demanda, cuando cambia `docs/contracts/` | Volver a generarlo |
| Paquete de contexto de una historia | `.tmp/context/<ID>.md` (ignorado) | `node tools/specs.mjs context <ID> --write` | Regenerarlo |

Regla: el índice, el grafo y los paquetes son derivados y desechables; nunca se versiona ni sustituye specs, contrato o ADR. Credenciales de la cuenta de pruebas: solo en `.env` (ignorado), nunca en memoria, specs ni evidencia.

## Ahorro de contexto (ADR-0007, HAR-003)

### Orden de consulta para los agentes
1. `node tools/specs.mjs context <ID>`: spec sin su historial, líneas exactas del contrato citado, fixtures, pruebas etiquetadas, archivos autorizados y evidencia. El orquestador lo genera con `--write` y lo pasa a cada subagente.
2. Código: MCP `codebase-memory` (`search_graph`, `trace_call_path`, `search_code`, `get_code_snippet`, `detect_changes`).
3. Documentación: `graphify-out/GRAPH_REPORT.md` si existe; después, solo las líneas citadas.
4. Pruebas: variantes `:quiet` (`npm run test:quiet`, `test:unit:quiet`, `test:integration:quiet`, `test:server:quiet`).

### Instalación en Windows (una vez por máquina)
**codebase-memory** (binario único; índice SQLite fuera del repo):
```powershell
npm install -g codebase-memory-mcp
codebase-memory-mcp --version
codebase-memory-mcp cli index_repository '{\"repo_path\": \"C:/ruta/al/repo\"}'
codebase-memory-mcp cli search_graph '{\"name_pattern\": \".*ApiClient.*\"}'
```
`.agents/mcp_config.json` ya declara el servidor (`command: codebase-memory-mcp`). Tras instalarlo, abre una conversación nueva en Antigravity y comprueba que aparecen sus herramientas. No ejecutes `codebase-memory-mcp install` dentro del repo sin revisar después `git status`: puede escribir configuración o instrucciones para otros agentes.

**graphify** (grafo de la documentación; Python 3.10+):
```powershell
uv tool install graphifyy      # o: pipx install graphifyy
graphify --help
```
Úsalo bajo demanda sobre `docs/contracts/` cuando cambie el contrato. La salida va a `graphify-out/` (ignorado). Si registras su integración con Antigravity (`graphify antigravity install`), revisa `git status` después: cualquier cambio en `AGENTS.md` o `.agents/` entra solo por un PR del arnés.

### Medición
Al cerrar cada historia, anota en `docs/agent-workflow/lecciones.md` el uso aproximado de tokens que muestre Antigravity y cuántas veces hubo que releer documentos. Comparar FND-004 (piloto) con FND-003.
