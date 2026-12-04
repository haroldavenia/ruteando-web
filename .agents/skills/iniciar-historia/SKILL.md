---
name: iniciar-historia
description: Verifica la Definition of Ready de una spec de la migración y crea su rama corta desde la rama base vinculada al Issue. Usar antes de implementar cualquier historia.
---

# Iniciar historia

1. `node tools/specs.mjs lint <ID>` en PASS, `Estado: Lista` y dependencias cerradas (`node tools/specs.mjs next`). Cualquier fallo → detente y lista qué falta.
2. `git status --porcelain` vacío para los archivos autorizados; si no, detente.
3. Entrega a la persona (regla `github-flow`: git lo ejecuta ella) los comandos para actualizar la base `main` (ADR-0008) `git switch main; git pull --ff-only`, crear el Issue (`node tools/specs.mjs issue <ID> --write` → `gh issue create …`) y la rama `git switch -c <tipo>/<issue>-<slug>`.
4. Con el número del Issue: `node tools/specs.mjs fill <ID> <issue>` anota Issue y rama en la spec (sin `node -e`).
5. `node tools/specs.mjs estado <ID> "En progreso"`; mueve el Issue a `In Progress` y comenta la rama.
