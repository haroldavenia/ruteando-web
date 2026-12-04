---
name: implementar-spec
description: Procedimiento del implementador para una spec de la migración - TDD por criterio con Karma/Playwright/node:test, cambios mínimos en archivos autorizados, retiro del legacy sustituido, cobertura de diff e informe.
---

# Implementar spec

0. Empieza por el paquete de contexto (`.tmp/context/<ID>.md` o `node tools/specs.mjs context <ID>`) y orienta la exploración del código con `codebase-memory` (regla `memoria-de-codigo`). Abre archivos completos solo cuando el paquete o el índice no basten.
1. Lista CA, archivos autorizados, contrato y maqueta. Archivo fuera de la lista → no lo toques; repórtalo.
2. Por CA: prueba roja `[<ID> CA-<n>]` → código mínimo → verde. Guarda ambas salidas.
3. Datos en `master/js/modules/services/<entidad>.api.js` sobre `ApiClient`; controladores sin transformación de contrato; vistas con componentes `rw-*` iguales a la maqueta.
4. Ejecuta:
   - `npm run test:unit:quiet -- --spec <ID>` y `npm run test:integration:quiet` (variantes silenciosas: solo fallos y resumen)
   - `npm run coverage:unit` (y `coverage:server` si tocaste `server/`)
   - `npm run coverage:diff -- --base <base>` (mismo filtro que el CI); si da N/A porque la rama no cambia código, `node tools/cov-files.mjs <archivos de la §3>`
   - `npx -y eslint@10.15.0 -f json -o .tmp/eslint.json <archivos cambiados>` y `node tools/lint-diff.mjs --report .tmp/eslint.json --base <base>` (`-o`, no `>`: en PowerShell 5 `>` escribe UTF-16)
   - `npm run test:e2e -- --grep <ID>` si hay vistas
   - `node tools/specs.mjs legacy-scan --id <ID>` = 0
5. No ejecutes git: propón los commits (Conventional con `Spec: <ID>`, rutas exactas por commit) para el bloque que ejecutará la persona (regla `github-flow`). La cobertura de diff se mide **después** de que la persona confirme.
6. Informe con `specs/_templates/informe-rol.md`. Nada de "Cumple" sin salida de prueba. Lo que tu sandbox no ejecuta (Karma con Chrome, Playwright, puertos, red) márcalo «No verificado (lo ejecuta la persona)»: la persona lo verifica fuera y lo añade como adenda; no pidas salir del sandbox. Scripts temporales solo en el directorio temporal del sistema.

## Modo regularización (código ya integrado sin PR)
Si la spec dice que el código ya está en la base (§9 «Regularización» o §11):
- **Verifica y completa; no reescribas.** Cambia código solo si una prueba falla o falta.
- Por cada CA, **mete el error a propósito** (invierte una condición, cambia una constante), confirma que su prueba `[<ID> CA-n]` falla y restaura. Anota el error y el resultado en la tabla del informe.
- Evidencia nueva con la fecha de hoy; la anterior no se sobrescribe: indica en los comandos de git el `git mv` a `evidencia/<ID>/historico/`.
- Cobertura: `coverage:diff` dará N/A; usa `node tools/cov-files.mjs` sobre los archivos de la §3 (≥ 90 % cada uno).

Con esto, el mensaje para el implementador es solo `/implementar-spec <ID>` más los datos de la historia (Issue, rama, PR).
