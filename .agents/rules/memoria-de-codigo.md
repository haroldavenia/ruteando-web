---
trigger: model_decision
description: Aplicar al explorar el código para entender dependencias, llamadas o impacto de un cambio.
---

# Navegación del código y ahorro de contexto (ADR-0007, HAR-003)
Orden para orientarte antes de leer archivos completos:
1. **Paquete de contexto de la historia:** `node tools/specs.mjs context <ID>` (o el `.tmp/context/<ID>.md` que te pase el orquestador). Trae la spec sin su historial, las líneas exactas del contrato que cita, los fixtures, las pruebas etiquetadas y los archivos autorizados. Abre la spec completa solo si necesitas §1, §10 o §11.
2. **Código: MCP `codebase-memory`** si está disponible: `search_graph` (símbolos por nombre o etiqueta), `trace_call_path` (quién llama a quién), `search_code`, `get_code_snippet` (solo el fragmento), `detect_changes` (impacto del diff). Si el índice no existe o está desfasado, `index_repository` con la ruta del repo.
3. **Documentación grande:** si existe `graphify-out/GRAPH_REPORT.md` de `docs/contracts/`, léelo antes de abrir la guía; después lee **solo las líneas** que cite el paquete de contexto o el informe (`view_file` con rango).
4. **Sin índice:** `grep_search`. AngularJS registra todo con `App.controller|factory|service|directive('<Nombre>', [...])`: busca por el nombre registrado (`grep_search "App.factory('PlacesHttp'"`) y por su inyección (`'PlacesHttp'`). Rutas y estados en `master/js/modules/config.js`; menú en `server/sidebar-menu.json`; vistas en `master/jade/views/pages/<modulo>/`.
5. **Pruebas para agentes:** usa las variantes silenciosas (`npm run test:quiet`, `test:unit:quiet`, `test:integration:quiet`, `test:server:quiet`): solo puntos, fallos y resumen.

Reglas:
- El índice de `codebase-memory`, la salida de graphify y los paquetes de `.tmp/context/` son **derivados y desechables**: no se versionan y **nunca** son fuente de un requisito; ante conflicto mandan spec, contrato y ADR.
- No uses `manage_adr` ni `ingest_traces` de `codebase-memory`: las ADR viven en `docs/architecture/adr/` y cambian por PR.
