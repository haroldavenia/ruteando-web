# Informe implementador — HAR-002 — 2026-12-02

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `8007601b` (rama `chore/102-arnes-evidencia-sin-omisiones`)
- Rama / worktree: `chore/102-arnes-evidencia-sin-omisiones`
- Contexto: conversación aparte (sesión de Claude, fuera de Antigravity; sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: las 21 pruebas `[HAR-002 CA-n]` se ejecutaron primero contra el código de `8007601b` y fallaron (18 de 18 archivos/pruebas nuevas en rojo); pasan tras el cambio.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `tests/tools/arnes.test.mjs` — con `API_REQUIRED=1` y sin `BACKEND_URL`, `node --test tests/api/arnes-de-pruebas.api.test.mjs` sale 1 con «API_REQUIRED=1: BACKEND_URL no está definido» y 0 omitidas (`tests/api/_client.mjs`) |
| CA-2 | Cumple (estructura); ejecución real pendiente de *secrets* (D5) | `.github/workflows/api-probes.yml` (diario 10:17 UTC y manual, `API_REQUIRED: "1"`, JUnit publicado, *secrets* sin imprimir) |
| CA-3 | Cumple | `tools/test/specs.test.mjs` — informe con «Contexto: misma sesión» o sin declarar → `dod` falla y lo nombra |
| CA-4 | Cumple | `AGENTS.md` y `implementar-spec` usan `npm run coverage:diff -- --base`, igual que `ci.yml` |
| CA-5 | Cumple | `tests/tools/ensure-build.test.mjs` — `needsBuild(root, { E2E_FORCE_BUILD: '1' })` true con `app/` al día |
| CA-6 | Cumple | `docs/agent-workflow/sandbox.md` (matriz sandbox / Windows / sesión de Claude / CI) |
| CA-7 | Cumple | `dod` falla si «Agente / modelo efectivo» falta o tiene `<…>`, o si el contendiente repite el modelo de la sesión sin «Limitación aceptada» |
| CA-8 | Cumple | `taggedTests`: solo nombres de `it()`/`test()` ejecutables (sin `skip`/`todo`, `xit`, `it.skip`, comentarios ni texto suelto); `dod` toma el informe más reciente de cada rol |
| CA-9 | Cumple | Las 3 skills de revisión: «No pidas salir del sandbox», citan la adenda de verificación externa o el CI del commit |
| CA-10 | Cumple | `entregar-historia` paso 5 (solo revisores con hallazgos Media+ abiertos) y sección «Verificación focalizada (tras corregir, con presupuesto)» en las 3 skills |
| CA-11 | Cumple | `verdict()`: último «Veredicto focalizado» vigente; negrita aceptada; probado con FND-005 (`dod` real: informe con FAIL inicial y focalizado APROBADO) |
| CA-12 | Cumple | Skills de revisión y `AGENTS.md`: no repetir lo verificado, no ejecutar lo que el sandbox no completa, temporales en el directorio del sistema |
| CA-13 | Cumple | `validador.md` `model: flash`; `modelos.md` (decisión D3) y tabla de `AGENTS.md` |
| CA-14 | Cumple | `specs.mjs fill <ID> <issue>` y `specs.mjs pr <ID>` (título validado contra la expresión de `pr-conventions.yml`); `github-flow.md` en dos partes; ninguna regla ni skill pide `Read-Host` |
| CA-15 | Cumple | ESLint con `-o` en `AGENTS.md`, `implementar-spec`, `revision-calidad-seguridad` y `ci.yml` |
| CA-16 | Cumple | `tools/cov-files.mjs` + `tools/test/cov-files.test.mjs` (85 % → «BAJO 90», salida 1; rutas de Windows) |
| CA-17 | Cumple | `docs/agent-workflow/karma-fuera-del-sandbox.md`; `lecciones.md` con FND-003 2500, FND-004 1452 y FND-005 (pendiente de que la persona anote los créditos) |
| CA-18 | Cumple | `test:api` con `--test-concurrency=1` |
| CA-19 | Cumple | `Intl` en los globales ES5 de `eslint.config.mjs`; `units.js` sin `/* global Intl */` (D6; si no, `no-redeclare`) |
| CA-20 | Cumple (estructura) | Job `e2e`: `git diff --ignore-cr-at-eol --exit-code -- index.html` tras `npm run test:e2e`; la primera ejecución en CI dirá si el `index.html` versionado está al día |
| CA-21 | Cumple | `implementar-spec` «Modo regularización» |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | CA-2 | `.github/workflows/api-probes.yml` | El backend (`hanoit:8000`) es de red privada: puede no ser alcanzable desde los runners de GitHub aunque se carguen los *secrets* (`BACKEND_HOST_IP` solo resuelve el nombre). | Si no es alcanzable, el job fallará cada día: se desactiva o se usa un runner propio (decisión de la persona). |

## Comandos ejecutados (literal)
```
node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs" -> exit 0 (96 pass, 0 fail; sesión de Claude y VM de la carpeta)
npm run coverage:tools -> exit 0 (all files 99,24 % líneas; cov-files.mjs 100 %, specs.mjs 100 %)
node tools/validate-harness.mjs . -> exit 0
npx -y eslint@10.15.0 tools tests/tools tests/api tests/e2e/ensure-build.mjs eslint.config.mjs master/js/modules/services/units.js -> exit 0 (0 problemas)
python3 yaml.safe_load(.github/workflows/*.yml) -> ok
node tools/specs.mjs dod FND-001..FND-005 -> las etiquetas de todas las historias cerradas se siguen reconociendo con taggedTests; fallan solo «contexto limpio (sin declarar)» porque sus informes son anteriores a la regla
```

## Limitaciones y no verificado
- Karma no cambia (solo se retira un comentario de `units.js`): lo confirma el CI del PR.
- CA-2 y CA-20 se confirman en GitHub Actions (job programado con *secrets*; job `e2e` con build real).
- Los informes de FND-001 a FND-005 no declaran «Contexto»: `dod` de esas historias ya cerradas fallaría ahora; no se reabren.

## Adenda 2026-12-02 · correcciones del ciclo 1 de revisión (D8)

Revisiones con Gemini 4 Carbon (D7): validador (`flash`) FAIL, contendiente FAIL, calidad-seguridad FAIL. TDD: 9 pruebas nuevas o ampliadas en rojo con `15d2f982`, verdes tras el cambio.

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| Rutas de Windows (los tres, Alta/Media) | `fileURLToPath` en `specs.test.mjs`; `pathToFileURL` en `arnes.test.mjs`; `sandbox.md`: `npm test` también en Windows | CA-14, CA-19 |
| `taggedTests` evadible (contendiente H-3) | Sin comentarios de bloque ni de línea, sin llamadas dentro de cadenas, sin suites omitidas (`xdescribe`, `describe.skip`, `{ skip: true }`); `skip: false` y nombres multilínea cuentan; el control de pruebas enfocadas ignora cadenas | CA-8 |
| `dod` acepta cabeceras inválidas (contendiente H-4) | Tildes normalizadas («misma sesion»), «no limpio», marcadores `<…>` en la cabecera, modelos comparados por contención | CA-3, CA-7 |
| `verdict` con cita en prosa; varios informes el mismo día (H-6, calidad H-3) | «Veredicto focalizado» solo a inicio de línea (con negrita); orden `AAAA-MM-DD-N-<rol>.md` | CA-11 |
| `pr`: regularización por mención y comillas (H-5, validador H-3, calidad H-4) | Solo la viñeta «- Regularización:»; título entre comillas simples para PowerShell | CA-14 |
| `variables en blanco` (H-7) | `BACKEND_URL` y credenciales con `trim()` | CA-2 |
| `lint`/`dod` no aceptan HAR-* (H-8) | `resolveSpec` en `lint`, `dod`, `estado`, `context`; `dod` cuenta `tools/test`; RF de HAR-002 en formato estándar: `lint HAR-002` PASS | CA-11 |
| `cov-files` (H-9, calidad H-5) | LCOV fusionado unido por líneas DA, `./`, porcentaje truncado, argumentos y archivo validados | CA-16 |
| `api-probes.yml` sin `concurrency` (H-10) | `concurrency: api-probes` | CA-2 |
| `calidad-seguridad.md` con comando antiguo (calidad H-6) | `npm run coverage:diff -- --base` (D8) | CA-4 |

Resultados (VM de la carpeta, Linux): `node --test tools/test tests/tools` 103/103; `coverage:tools` 99,21 % (`specs.mjs` 99,86 %, `cov-files.mjs` 100 %); ESLint 0; `lint --all` 41 specs; `lint HAR-002` PASS; `dod HAR-002` solo falla por los veredictos (pendiente de la verificación focalizada); `dod FND-001..005` reconoce todas sus etiquetas.

Verificación externa (Harold Avenia, Windows, sobre `3870de69`): `npm test` 103/103 (0 fallos); `node tools/specs.mjs lint HAR-002` PASS.

Verificación focalizada sobre `3870de69` (Gemini 4 Carbon, D7): validador APROBADO (~49 s), contendiente APROBADO (~2 min 35 s), calidad-seguridad APROBADO (~1 min 26 s); `dod HAR-002` PASS con los veredictos focalizados. Frente a FND-005 (más de 30 min por ciclo del contendiente), el presupuesto de RF-9 y RF-11 funcionó.

Cierre (D9): `dod` exige una fila de trazabilidad por CA (prueba `[HAR-002 CA-8] dod exige una fila…`, roja con la §10 vacía); §10 completada.
