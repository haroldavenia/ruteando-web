# Reglas del proyecto para agentes (Antigravity)

Proyecto: **ruteando-web** — panel web de planificación de rutas en **AngularJS 1.3.15** (`master/js`, vistas Jade en `master/jade`, compilado con Gulp a `app/`) servido por Express (`server/server.js`). Objetivo vigente: migrar las 47 llamadas legacy al backend **`/api/v1`** de Hanoit y construir las pantallas nuevas que abre la API, **salvo la app móvil del conductor** (`/api/v1/driver/*`). Iniciativa: `specs/migracion-api-v1/README.md`.

## 1. Principios no negociables
1. **Si no está en el repositorio, no existe.** Requisitos, contrato, decisiones y estado se leen de specs, `docs/contracts/`, ADR, Issues y PR; nunca de memoria de chat ni de un índice de código.
2. **Sin spec no hay código.** Todo cambio corresponde a una historia con spec atómica (`specs/<iniciativa>/<fase>/<ID>-<slug>.md`), criterios de aceptación verificables y rama propia.
3. **Nunca trabajes en la rama base.** Rama corta → Pull Request → CI → aprobación humana → squash merge. Los agentes no aprueban, no fusionan y no cambian reglas de GitHub. La rama base es `main`, la línea AngularJS (ADR-0008).
4. **No inventes** endpoints, campos, códigos de error, comandos, resultados de pruebas ni cumplimiento de criterios. Lo no verificado se reporta como "No verificado". El contrato del backend está en `docs/contracts/source/` (canónico: `migration-guide.md`).
5. **Alcance cerrado.** Solo se editan los "Archivos autorizados" de la spec. Un cambio de alcance se registra primero en la sección 11 y lo aprueba un humano.
6. **Seguridad.** Nunca escribas, copies ni imprimas secretos, tokens, contraseñas (tampoco las de `.env`) ni datos personales en código, evidencia o logs. Nunca ejecutes acciones destructivas contra el backend compartido ni `push --force`/`reset --hard` en ramas compartidas.
7. **Git lo ejecuta la persona.** Los agentes no ejecutan `git add`, `commit`, `push`, `rebase`, `reset` ni `merge`, ni piden salir del sandbox para ellos: entregan a la persona los comandos en dos partes por commit: preparar (`git add` con rutas concretas + `git diff --cached --stat`) y, cuando la persona confirma el stat, `git commit` (y `git push`). Sin `Read-Host`: al pegarse en PowerShell se come la línea siguiente. Formato en `.agents/rules/github-flow.md`. Ahorra créditos y evita commits con contenido o mensaje equivocados.
8. **Mejoras del backend vinculadas.** Toda oportunidad de mejora del backend se registra con spec `BCK` (backend) y, si cambia lo implementado, `AJU` (frontend), vinculadas entre sí y con la historia de origen; cada historia crea en Borrador sus `BCK` al cerrarse, en la fase intermedia `f<N>x-mejoras-backend`, y al cerrar cada fase se revisa todo, se completan las `BCK`, se crean las `AJU` y se prepara la entrega. Regla: `.agents/rules/mejoras-backend.md` (HAR-006).

## 2. Jerarquía de fuentes de verdad
1. ADR aceptados (`docs/architecture/adr/`)
2. Contrato del backend (`docs/contracts/source/`, índice `docs/contracts/api-v1-catalog.md`)
3. Spec de la historia activa y su Issue
4. Sistema UI y maquetas (`docs/ui/`)
5. Guías (`docs/engineering/`, `docs/agent-workflow/`)
6. Código y pruebas existentes
Si el código o la spec contradicen una fuente superior, **reporta** el hallazgo antes de modificar nada.

## 3. Roles (definidos en `.agents/agents/`)
| Rol | Archivo | Modelo | Edita archivos |
| --- | --- | --- | --- |
| Orquestador | `orquestador.md` | sesión (`inherit`) | Specs, evidencia, Issues/PR vía `gh` |
| Implementador | `implementador.md` | `inherit` | Solo archivos autorizados por la spec |
| Validador | `validador.md` | `flash`, contexto limpio | No |
| Contendiente | `contendiente.md` | `pro` (distinto de la sesión) | No (solo temporales fuera del repo) |
| Calidad y seguridad | `calidad-seguridad.md` | `pro` | No |
Flujo: `docs/agent-workflow/README.md`. Modelos: `docs/agent-workflow/modelos.md`.

## 4. Pruebas y evidencia
- Unitarias y de contrato: Karma + Jasmine + `angular-mocks@1.3.15` (`tests/unit`, `tests/integration`). Karma carga solo el código migrado listado en `tests/helpers/sources.json` sobre un módulo `angle` de prueba: cada historia añade ahí sus archivos. E2E: Playwright contra `server/server.js` + `tests/mock-api` (`tests/e2e`). Sondas contra el backend real: `node:test` (`tests/api`, requieren `.env`). Servidor y herramientas: `node --test`.
- Cada prueba lleva en el nombre la historia y el criterio: `it('[MAE-001 CA-3] …')`. Sin `fit`, `xit`, `.only`, `.skip`.
- Cobertura ≥ 90 % en líneas nuevas o modificadas (`tools/diff-coverage.mjs`); sin `coverage ignore`, sin pruebas vacías, sin excluir archivos.
- Cada rol deja un informe en `specs/<iniciativa>/<fase>/evidencia/<ID>/AAAA-MM-DD-<rol>.md` con los comandos literales y su resultado, su modelo efectivo y, los revisores, «Contexto: subagente limpio». La evidencia nunca se sobrescribe: un informe anterior pasa a `evidencia/<ID>/historico/`; la verificación focalizada se añade al final del informe del revisor.
- Los revisores no repiten lo ya verificado por la persona (adenda de verificación externa del implementador) o por el CI del commit, ni ejecutan lo que su sandbox no completa (Chrome, puertos, red): lo citan.

## 5. Comandos verificados
```
npm start                                  # server/server.js (lee .env): SPA + proxy /api/v1
npm test                                   # arnés (tools/ y tests/tools) con node --test
npm run test:quiet | test:unit:quiet | test:integration:quiet | test:server:quiet   # agentes: solo puntos, fallos y resumen (ADR-0007)
npm run test:unit | test:integration       # Karma (ChromeHeadless); -- --spec <ID> filtra por historia
npm run coverage:unit | coverage:server | coverage:tools && npm run coverage:merge   # → coverage/lcov.info
npm run test:server                        # server/ (proxy, redirecciones) con node --test sobre mock-api
npm run mock-api                           # mock de /api/v1 con fixtures reales (:4010)
npm run test:e2e                           # Playwright (compila con Gulp y levanta mock-api)
npm run test:api                           # sondas contra BACKEND_URL (.env), en serie; sin backend: no ejecutadas (API_REQUIRED=1: fallan)
node tools/validate-harness.mjs .          # valida .agents/ y AGENTS.md
node tools/specs.mjs lint <ID>             # Definition of Ready mecánica
node tools/specs.mjs dod <ID>              # Definition of Done mecánica
node tools/specs.mjs trace | next | status | legacy-scan
node tools/specs.mjs issue <ID> --write    # cuerpo del Issue desde la spec → gh issue create …
node tools/specs.mjs fill <ID> <issue>     # Issue y rama en la spec (sin node -e)
node tools/specs.mjs pr <ID>               # título del PR (formato de pr-conventions) y cuerpo en .tmp/pr-<ID>.md
node tools/specs.mjs context <ID> [--write] # paquete de contexto compacto para subagentes (.tmp/context/<ID>.md)
node tools/specs.mjs contract-diff --postman <colección.json>   # cobertura vs colección Postman del backend
npm run coverage:diff -- --base <rama-base>   # mismo filtro que el CI (sobre coverage/lcov.info)
node tools/cov-files.mjs <archivo.js> …     # cobertura por archivo (regularizaciones: coverage:diff da N/A)
npx -y eslint@10.15.0 -f json -o .tmp/eslint.json <archivos> && node tools/lint-diff.mjs --report .tmp/eslint.json --base <rama-base>   # -o, no «>»: en PowerShell 5 «>» escribe UTF-16
gh issue view <n> · gh pr create --draft    # requiere gh autenticado
```

## 6. Skills del flujo (`.agents/skills/`, invocables con `/<nombre>`)
`/entregar-historia` (de punta a punta) · `/nueva-spec` · `/iniciar-historia` · `/implementar-spec` · `/validar-spec` · `/revision-contendiente` · `/revision-calidad-seguridad` · `/abrir-pr` · `/disenar-pantalla` · `/sincronizar-contrato` · `/cerrar-fase` (incluye la revisión de mejoras del backend y la fase intermedia) · `/estado-migracion`

## 7. Memoria
Ahorro de contexto (ADR-0007): empieza por `node tools/specs.mjs context <ID>`; en el código, el MCP `codebase-memory` (`search_graph`, `trace_call_path`, `get_code_snippet`, `detect_changes`) antes de leer archivos completos; en la documentación grande, `graphify-out/GRAPH_REPORT.md` si existe y solo las líneas citadas; si no hay índice, `grep_search`. Índice, grafo y paquetes son derivados: orientan, **no deciden**; ante conflicto mandan spec, contrato y ADR. Lecciones durables van a `docs/agent-workflow/lecciones.md` o a un ADR mediante PR.
