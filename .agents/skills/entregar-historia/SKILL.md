---
name: entregar-historia
description: Recorre de punta a punta una historia de la migración ya especificada (DoR, rama, implementación en worktree, tres revisiones independientes, DoD, evidencia y PR en borrador). Usar cuando el usuario pide "entrega", "implementa la historia" o da un ID (MAE-001) o un Issue.
---

# Entregar una historia

Entrada: ID de spec (`MAE-001`) o número de Issue.

1. **Contexto**: `gh issue view <n>` si hay Issue; abre la spec. `/iniciar-historia` (DoR + rama). Si la DoR falla, detente y propone correcciones.
2. **Diseño**: si la spec tiene campo Maqueta y el ancla no existe, `/disenar-pantalla <ID>` y pide confirmación humana de la maqueta.
3. **Implementar**: `node tools/specs.mjs context <ID> --write`; `invoke_subagent` → `implementador`, espacio de trabajo `branch`, prompt = `.tmp/context/<ID>.md` + ruta de la spec + rama + ancla de maqueta. Guarda su informe en `evidencia/<ID>/AAAA-MM-DD-implementador.md`.
4. **Revisar en paralelo** (contexto limpio; entrada: `.tmp/context/<ID>.md` regenerado, ruta de spec, rama, `git diff <base>...HEAD --stat`, y la adenda de verificación externa del implementador para que no la repitan):
   - `validador` → `/validar-spec`
   - `contendiente` → `/revision-contendiente` (indícale el modelo de la sesión)
   - `calidad-seguridad` → `/revision-calidad-seguridad`
5. **Decidir**: FAIL o hallazgos Media o superiores → corrección (implementador, vuelve a 3). Tras corregir, **verificación focalizada con presupuesto**: relanza **solo a los revisores que dejaron hallazgos Media o superiores abiertos** (los que aprobaron sin ellos no se relanzan), indicando el commit de la corrección. Cada uno sigue la sección «Verificación focalizada» de su skill: solo sus hallazgos, máximo 2 entradas nuevas, Baja = observación, y añade `Veredicto focalizado:` al final de su informe. Máximo 3 ciclos; después `Blocked` + comentario.
6. **Mejoras del backend** (HAR-006): pasa las «Oportunidades de backend» de los informes a la sección 12 de la spec («Ninguna», o una tabla con una fila por mejora) y crea cada `BCK-nnn` en Borrador en `f<N>x-mejoras-backend/` con `specs/_templates/spec-backend.md` (Historia de origen = esta historia); su ID va en la primera columna de la fila. `node tools/specs.mjs lint <BCK>` en PASS. Esta skill no implementa specs `BCK` (las entrega el backend).
7. **DoD**: completa la sección 10 (CA → pruebas → commits → evidencia); `node tools/specs.mjs dod <ID>` en PASS; `node tools/specs.mjs estado <ID> "En revisión"`.
8. **PR**: `/abrir-pr` (título y cuerpo con `node tools/specs.mjs pr <ID>`). Resumen final: CA cumplidos, veredictos, riesgos y pasos humanos (revisión, merge, `estado <ID> Hecha --humano`).
