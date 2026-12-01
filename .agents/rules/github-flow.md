---
trigger: model_decision
description: Aplicar al crear ramas, commits, Issues o Pull Requests, o al cambiar el estado de una historia en GitHub Projects.
---

# GitHub Flow (detalle en docs/engineering/github-flow.md)
- Rama base de la línea AngularJS: la que fija ADR-0001. Rama de trabajo: `<tipo>/<issue>-<slug>` (o `<tipo>/<ID>-<slug>` antes del Issue), desde la base actualizada. Una rama por historia.
- Commits: Conventional Commits con pie `Refs: #<issue>` o `Spec: <ID>`.
- PR en borrador hasta tener los informes de los 3 roles revisores; título `<tipo>(<scope>): <descripción> (#<issue>)`; cuerpo con la plantilla y `Closes #<issue>`.
- Estados del tablero: Backlog → Ready → In Progress → Review → Done; `Blocked` siempre con comentario del motivo.
- Nunca aprobar, fusionar, cerrar Issues ajenos ni editar rulesets. En Windows/OneDrive: `git config core.fileMode false`.

## Git lo ejecuta la persona (HAR-003, regla fija)
Los agentes **no ejecutan** `git add`, `git commit`, `git push`, `git rebase`, `git reset` ni `gh pr merge`, y **no piden salir del sandbox** para ellos. Leer el estado (`git status`, `git diff`, `git log`, `git show`) sí está permitido.
Al terminar un trabajo que deba confirmarse, el agente entrega a la persona **un único bloque de PowerShell** con todos los commits, en orden, con este formato por commit:
```powershell
# Commit N — <tipo>(<scope>): <descripción> (#<issue>)
git add <ruta> <ruta>            # rutas concretas; nunca "git add ." ni "-A"
git diff --cached --stat
Read-Host "¿Cuadra el stat? Enter para confirmar, Ctrl+C para parar"
git commit -m "<tipo>(<scope>): <descripción> (#<issue>)" -m "Spec: <ID>"
```
y al final `git status --short` (debe salir vacío) y `git log --oneline -<N>`. Indica antes del bloque qué archivos y cuántas líneas aproximadas debe mostrar cada `--stat`. Después espera a que la persona confirme con su `git log`; no repitas el bloque ni pidas confirmaciones intermedias. El push, el PR, el paso a «listo» y el merge también los ejecuta la persona con los comandos que le des.
