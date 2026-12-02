---
name: abrir-pr
description: Abre el Pull Request en borrador de una historia con la plantilla del repo, enlazando Issue, spec, maqueta, evidencia y pruebas. Pregunta antes de inventar cualquier dato obligatorio.
---

# Abrir PR

1. Verifica: rama correcta, `git status` limpio, los 4 informes en `evidencia/<ID>/`, `node tools/specs.mjs dod <ID>` en PASS.
2. Si falta Issue, spec o informe, **pregunta**; no inventes.
3. Entrega a la persona los comandos de `git push -u origin <rama>` y de `gh pr create` (regla `github-flow`); no los ejecutes tú.
4. `node tools/specs.mjs pr <ID>`: imprime el título con el formato que exige `pr-conventions / validate` (`<tipo>(<scope>): <descripción> (#<issue>)`), escribe el cuerpo en `.tmp/pr-<ID>.md` y el comando `gh pr create --draft …` para la persona. Completa el cuerpo con la plantilla del repo si hace falta; no escribas el título a mano.
5. Comandos de git para la persona en dos partes (preparar + `git diff --cached --stat`; luego commit/push), **sin `Read-Host`** (regla `github-flow`).
6. Comenta el PR en el Issue y mueve el Project a `Review`.
7. No marques "Ready for review" ni pidas merge: lo decide un humano.
