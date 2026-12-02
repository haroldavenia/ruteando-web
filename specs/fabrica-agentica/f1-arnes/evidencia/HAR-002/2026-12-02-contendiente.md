# Informe contendiente — HAR-002 — 2026-12-02

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro de Antigravity)
- Commit evaluado: `15d2f982`
- Rama / worktree: `chore/102-arnes-evidencia-sin-omisiones`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
FAIL

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `node --test tests/tools/arnes.test.mjs`: `✔ [HAR-002 CA-1]` pasa; `tests/api/_client.mjs:46-53`. Con `BACKEND_URL="   "` falla por `'Invalid URL'` antes del mensaje esperado (H-7). |
| CA-2 | No verificado | `[HAR-002 CA-2]` en `tests/tools/arnes.test.mjs:23-32` valida el YAML; ejecución real contra backend pendiente de *secrets* en GitHub (decisión D5 de la spec §11). Ver riesgo de concurrencia en H-10. |
| CA-3 | No cumple | `[HAR-002 CA-3]` en `tools/test/specs.test.mjs:437-450` pasa para `misma sesión` literal, pero `tools/specs.mjs:194` se evade sin tilde (`misma sesion (no limpio)`) y `dod HAR-002` falla (H-4, H-8). |
| CA-4 | Cumple | `[HAR-002 CA-4]` en `tests/tools/arnes.test.mjs:34-38` pasa; verificado en `AGENTS.md:72` y `.github/workflows/ci.yml:85`. |
| CA-5 | Cumple | `[HAR-002 CA-5]` en `tests/tools/ensure-build.test.mjs:86-96` pasa (`tests/e2e/ensure-build.mjs:38`); job `e2e` en CI verde de `15d2f982` (PR #103). |
| CA-6 | Cumple | `[HAR-002 CA-6]` en `tests/tools/arnes.test.mjs:40-43` pasa; `docs/agent-workflow/sandbox.md:1-23`. |
| CA-7 | No cumple | `[HAR-002 CA-7]` en `tools/test/specs.test.mjs:452-470` pasa el caso nominal, pero `tools/specs.mjs:188-200` acepta `<modelo del selector>` sin rellenar, `TBD` y sufijos en el modelo del contendiente sin limitación aceptada (H-4). |
| CA-8 | No cumple | `[HAR-002 CA-8]` en `tools/test/specs.test.mjs:472-499` pasa en comentarios `//`, pero `taggedTests` (`tools/specs.mjs:171-175`) acepta comentarios `/* ... */`, trailing `//`, cadenas de texto y `describe(..., { skip: true })`, y `dod` ordena mal varios informes del mismo día (H-3, H-6). |
| CA-9 | Cumple | `[HAR-002 CA-9]` en `tests/tools/arnes.test.mjs:45-52` pasa; `.agents/skills/{validar-spec,revision-contendiente,revision-calidad-seguridad}/SKILL.md`. |
| CA-10 | Cumple | `[HAR-002 CA-10]` en `tests/tools/arnes.test.mjs:54-64` pasa; `.agents/skills/entregar-historia/SKILL.md:17` y `.agents/skills/revision-contendiente/SKILL.md:22-27`. |
| CA-11 | Cumple | `[HAR-002 CA-11]` en `tools/test/specs.test.mjs:414-435` pasa; `verdict` (`tools/specs.mjs:163-168`) tiene bordes explotables en prosa y negrita sobre los dos puntos (H-6). |
| CA-12 | Cumple | `[HAR-002 CA-12]` en `tests/tools/arnes.test.mjs:66-74` pasa; `AGENTS.md:54` y las tres skills de revisión. |
| CA-13 | Cumple | `[HAR-002 CA-13]` en `tests/tools/arnes.test.mjs:76-80` pasa; `node tools/validate-harness.mjs .` → exit `0`. |
| CA-14 | No cumple | `node --test tools/test/specs.test.mjs` en Windows falla en `[HAR-002 CA-14]` (`ENOENT` por `new URL(import.meta.url).pathname`, H-1); además `prInfo` añade `, regularización` por cualquier mención del término y `main('pr')` no escapa comillas/`$` en `--title` (H-5). Sin `Read-Host` verificado en `arnes.test.mjs:82-94`. |
| CA-15 | Cumple | `[HAR-002 CA-15]` en `tests/tools/arnes.test.mjs:96-102` pasa; ESLint verificado en CI de `15d2f982` (PR #103) y verificación externa (`exit 0`). |
| CA-16 | Cumple | `[HAR-002 CA-16]` en `tools/test/cov-files.test.mjs:14-36` pasa (`cov-files.mjs` 100 % líneas); fragilidades menores en `./ruta`, borde `89,95 %` y LCOV fusionado (H-9). |
| CA-17 | Cumple | `[HAR-002 CA-17]` en `tests/tools/arnes.test.mjs:104-112` pasa; `docs/agent-workflow/karma-fuera-del-sandbox.md` y `docs/agent-workflow/lecciones.md:14-26`. |
| CA-18 | Cumple | `[HAR-002 CA-18]` en `tests/tools/arnes.test.mjs:114-117` pasa; `package.json:46`. |
| CA-19 | No cumple | `node --test tests/tools/arnes.test.mjs` en Windows falla en `[HAR-002 CA-19]` con `ERR_UNSUPPORTED_ESM_URL_SCHEME` al importar una ruta `C:\...` sin `pathToFileURL` (H-2). La regla en `eslint.config.mjs:12` y el retiro en `master/js/modules/services/units.js` están OK según CI de `15d2f982`. |
| CA-20 | Cumple | `[HAR-002 CA-20]` en `tests/tools/arnes.test.mjs:126-130` pasa; `.github/workflows/ci.yml:118-123` y CI de `15d2f982` en verde. |
| CA-21 | Cumple | `[HAR-002 CA-21]` en `tests/tools/arnes.test.mjs:132-136` pasa; `.agents/skills/implementar-spec/SKILL.md:22-29`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Alta | CA-14 / RF-13 | `tools/test/specs.test.mjs:512` | Ejecutar en Windows `node --test tools/test/specs.test.mjs` o `npm run coverage:tools` → exit `1` (`ENOENT: ... open 'C:\C:\...\pr-conventions.yml'` por usar `new URL(import.meta.url).pathname` en vez de `fileURLToPath`). | Rompe `npm test` y `npm run coverage:tools` en el entorno Windows de la persona; deja sin ejecutar localmente la prueba de `fill` y `pr` (`specs.mjs` baja a 95,62 %). |
| H-2 | Alta | CA-19 / RF-18 | `tests/tools/arnes.test.mjs:120` | Ejecutar en Windows `node --test tests/tools/arnes.test.mjs` → exit `1` (`Error [ERR_UNSUPPORTED_ESM_URL_SCHEME]: ... Received protocol 'c:'` al hacer `import(path.join(root, 'eslint.config.mjs'))`). | Rompe `npm test` en Windows para el propio arnés de pruebas de `HAR-002`. |
| H-3 | Alta | CA-8 / RF-7 | `tools/specs.mjs:171-175`, `tools/specs.mjs:206` | Evaluar `taggedTests("describe('s', { skip: true }, () => { /* it('[FND-001 CA-1] fake', () => {}); */ });", '[FND-001 CA-1]')` (y también con `//` tras código, cadenas `"it('[ID CA-1]...')"` o `{ meta: {}, skip: true }`) → devuelve `1` y `dod` da `PASS`. Además `{ skip: false }` o template multilínea ``it(`[ID CA-1]\n...`)`` devuelven `0`. | La puerta `dod` (G4) se evade trivialmente con código comentado en bloque, literales o suites `{ skip: true }` y rechaza pruebas válidas multilínea o con `{ skip: false }`. |
| H-4 | Alta | CA-3, CA-7 / RF-2, RF-6 | `tools/specs.mjs:188-200` | En repo temporal (`$env:TEMP`), pasar a `dod`: `implementador`: `TBD`; `validador`: `- Contexto: misma sesion (no limpio)`; `contendiente`: `- Agente / modelo efectivo: contendiente / Claude Opus 5.5 (subagente)` con `- Modelo de la sesión principal: Claude Opus 5.5` (o `<modelo del selector>` sin rellenar) → `dod` devuelve `== Resultado: PASS`. | `dod` aprueba informes con marcadores `<modelo del selector>` sin rellenar, modelos repetidos sin limitación aceptada y revisiones ejecutadas en la misma sesión. |
| H-5 | Media | CA-14 / RF-13 | `tools/specs.mjs:483`, `tools/specs.mjs:593`, `tools/test/specs.test.mjs:504,516` | Llamar a `prInfo` sobre una spec con título `# MAE-001: Alta de "vehículo" ($dev)` que mencione `Regularización` en cualquier sección (o `"Regularización: no."`, como la propia prueba `specs.test.mjs:504`) y ejecutar `main(['pr', ...])` → genera título `, regularización` erróneo y `--title "feat(har-009): alta de "vehículo" ($dev), regularización (#42)"` sin escapar. | Marca historias nuevas como regularización en el título del PR y produce comandos `gh pr create` rotos o sujetos a expansión de `$()`/`"` al pegarse en consola. |
| H-6 | Media | CA-11, CA-8 / RF-7, RF-10 | `tools/specs.mjs:164`, `tools/specs.mjs:185` | 1) `verdict('## Veredicto\nFAIL\n\nNota: no usar \`Veredicto focalizado: APROBADO\`.')` → `{ value: 'PASS', focal: 'APROBADO' }`; 2) `verdict('## Veredicto\nFAIL\n\n**Veredicto focalizado**: APROBADO')` → `{ value: 'FAIL' }`; 3) Crear `2026-12-02-validador.md` (`PASS`) y `2026-12-02-2-validador.md` (`FAIL`) → `sort().pop()` elige `2026-12-02-validador.md` (`'2' < 'v'`). | Una cita en prosa o un segundo informe en el mismo día con sufijo puede convertir un `FAIL` en `PASS` en `dod`, o ignorar un `APROBADO` válido en negrita. |
| H-7 | Media | CA-1 / RF-1 | `tests/api/_client.mjs:19,38-43` | Ejecutar `node --test tests/api/api-core.api.test.mjs` con `BACKEND_URL="   "` y `SDD_NO_ENV_FILE=1` (con `API_REQUIRED=0` o `1`) → `not ok 1 ... error: 'Invalid URL'`; con `BACKEND_URL="http://127.0.0.1:4010"` y `SDD_TEST_EMAIL="   "`, `missing(['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD'])` devuelve `null`. | Variables en blanco no activan el motivo planificado (`skip` o `API_REQUIRED=1: BACKEND_URL no está definido`) y provocan llamadas con credenciales vacías al backend. |
| H-8 | Media | Alcance / RF-2, RF-6, RF-7, RF-10 | `tools/specs.mjs:94-96,551,596` | Ejecutar `node tools/specs.mjs lint HAR-002` y `node tools/specs.mjs dod HAR-002` → exit `2`, `✖ No existe la spec HAR-002` (mientras `pr HAR-002` sí usa `findSpecFile`). | Las puertas mecánicas `lint` y `dod` no pueden comprobar las propias historias `HAR-*` ni la evidencia de `HAR-002`. |
| H-9 | Baja | CA-16 / RF-15 | `tools/cov-files.mjs:11-31,36,43-47` | Ejecutar `covMod.report` con `./master/...` o `Master/...` (`FALTA`), `8995/10000` (`90.0 %  BAJO 90`), LCOV sin `LF:`/`LH:` (`0/0  100.0 %  OK`), LCOV fusionado con dos `SF:` del mismo archivo (`5/10  50.0 %` en lugar de sumar) o `main(['--lcov'])` sin valor (`ERR_INVALID_ARG_TYPE`). | Falsos `FALTA`/`BAJO 90` al usar rutas `./`, LCOV fusionado (`coverage/lcov.info`) o valores en el borde `89,95 %`. |
| H-10 | Baja | CA-2 / RF-1, RF-17 | `.github/workflows/api-probes.yml:17-52` | Revisión de `.github/workflows/api-probes.yml`: carece de `concurrency:` (a diferencia de `ci.yml:15-17`). | Si coincide un `workflow_dispatch` con el `schedule` diario, dos runners ejecutan `POST /auth/login` en paralelo con la misma cuenta `SDD_TEST_EMAIL`, exponiendo a `429` o invalidación de refresh token. |

## Comandos ejecutados (literal)
```
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint --all -> exit 0 (41 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node --test tools/test/specs.test.mjs tests/tools/arnes.test.mjs -> exit 1 (39 tests: 37 pass, 2 fail: [HAR-002 CA-19] ERR_UNSUPPORTED_ESM_URL_SCHEME y [HAR-002 CA-14] ENOENT C:\C:\...)
npm run coverage:tools -> exit 1 (50 tests: 49 pass, 1 fail en tools/test/specs.test.mjs:501; all files 96.88 %, cov-files.mjs 100.00 %, specs.mjs 95.62 %)
npm test -> exit 1 (96 tests: 89 pass, 7 fail: 5 mock-api.test.mjs por EACCES 127.0.0.1 del sandbox + 2 fallos reales [HAR-002 CA-14] y [HAR-002 CA-19])
node tools/specs.mjs lint HAR-002 -> exit 2 (✖ No existe la spec HAR-002)
node tools/specs.mjs dod HAR-002 -> exit 2 (✖ No existe la spec HAR-002)
node tools/specs.mjs pr HAR-002 -> exit 0 (chore(har-002): hacer que el arnés no omita verificaciones fuera de lo planificado (#102))
<script temporal en $env:TEMP\har002-adversarial.mjs (borrado al finalizar)> -> exit 0 (reproducción de H-3, H-4, H-5, H-6, H-7, H-9)
<script temporal en $env:TEMP\har002-adv2.mjs (borrado al finalizar)> -> exit 0 (reproducción de H-7 en api-core.api.test.mjs con BACKEND_URL="   " y H-9 en cov-files.mjs)
git status --short -> exit 0 (árbol limpio)
```

## Limitaciones y no verificado
- **Modelo de la sesión principal:** Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7), por lo que esta revisión no aporta independencia de familia frente a la sesión principal.
- **Controles de navegador, puertos, red y seguridad (citados sin repetir ni pedir `BypassSandbox`):** Karma (`test:unit`, `test:integration`, `coverage:unit`), `test:server`/`coverage:server`, Playwright (`e2e`), ESLint (`lint`) y `security` (`gitleaks`, `npm-audit`) no se ejecutan en el sandbox de Antigravity; se cita el **CI en verde de `15d2f982` (PR #103: `ci.yml`, `security.yml`, `pr-conventions.yml`)** y la **verificación externa en sesión de Claude/VM** (96 pass en `node --test`, `coverage:tools` 99,24 %, ESLint `exit 0`), señalando que H-1 y H-2 solo rompen en Windows y no en Linux/CI.
- **CA-2 (`api-probes.yml` con *secrets* reales):** No verificado contra el backend real; pendiente de carga de *secrets* del tenant `sdd-test` en GitHub por una persona (decisión D5 de la spec §11).
- Se mantuvo contexto limpio sin leer `2026-12-02-implementador.md` ni `.env`.

## Verificación focalizada 3870de69

- Contexto: subagente limpio (ciclo 2 de 3, presupuesto RF-9). No se leyeron `2026-12-02-implementador.md` ni `.env`.
- Verificación externa y CI citados sobre `3870de69`: Windows `npm test` → `103/103 (0 fallos)` y `node tools/specs.mjs lint HAR-002` → `PASS`; Linux (VM) `node --test tools/test tests/tools` → `103/103`, `npm run coverage:tools` → `99,21 %` (`specs.mjs` `99,86 %`, `cov-files.mjs` `100 %`), ESLint `0`; CI del PR `#103` verde.

### Estado de los hallazgos Media o superior (`H-1` a `H-8`)
| Hallazgo | Estado (Cerrado/Abierto) | Evidencia / prueba |
| --- | --- | --- |
| H-1 | Cerrado | `tools/test/specs.test.mjs:513` usa `fileURLToPath(import.meta.url)`. En Windows `node --test tools/test/specs.test.mjs ...` pasa `[HAR-002 CA-14]` (`48/48 pass`); citado `npm test` (`103/103`). |
| H-2 | Cerrado | `tests/tools/arnes.test.mjs:123` usa `pathToFileURL(...).href`. En Windows `node --test ... tests/tools/arnes.test.mjs ...` pasa `[HAR-002 CA-19]` (`48/48 pass`); citado `npm test` (`103/103`). |
| H-3 | Cerrado | `tools/specs.mjs:178-229, 267` añade `stripComments`, `codeOnly`, `dropSkippedSuites`, `SKIPPED` y `STR` multilínea. Reproducción original en `$env:TEMP` → `h3_a: 0, h3_b: 0, h3_c: 0, h3_d: 1, h3_e: 1`; `[HAR-002 CA-8]` pasa; entrada nueva 2 → `0`. |
| H-4 | Cerrado | `tools/specs.mjs:231, 244-260` normaliza tildes en `norm()`, rechaza `<…>` en cabecera y compara modelos por contención (`split(/[—(]/)`). Reproducción original en `$env:TEMP` → `dod.passed: false` con los 4 `[FAIL]` esperados; `[HAR-002 CA-3]` y `[HAR-002 CA-7]` pasan. |
| H-5 | Cerrado | `tools/specs.mjs:545, 657` exige `^- Regularización:` al inicio de viñeta y cita `--title` con comillas simples duplicando `'` (`''`). Reproducción original en `$env:TEMP` → `feat(mae-001): alta de "vehículo" ($dev) (#42)` y `--title 'feat(mae-001): alta de "vehículo" ($dev) (#42)'`; `[HAR-002 CA-14]` pasa. |
| H-6 | Cerrado | `tools/specs.mjs:171, 237-238` ancla «Veredicto focalizado» al inicio de línea (`^[ \t>*-]*\**Veredicto focalizado\**...`) y ordena sufijos numéricos del mismo día (`AAAA-MM-DD-N-<rol>.md`). Reproducción original en `$env:TEMP` → `{ value: 'FAIL' }`, `{ value: 'PASS', focal: 'APROBADO' }` y `dod` selecciona `2026-12-02-2-validador.md` (`FAIL`); `[HAR-002 CA-11]` pasa. |
| H-7 | Cerrado | `tests/api/_client.mjs:19, 42` aplica `.trim()` a `BACKEND_URL` y a las variables en `missing()`. Reproducción original con `SDD_NO_ENV_FILE=1` → `BACKEND_URL="   "` omite con `API_REQUIRED=0` (`exit 0`, sin `'Invalid URL'`) y falla con motivo esperado con `API_REQUIRED=1` (`exit 1`); `SDD_TEST_EMAIL="   "` devuelve `"faltan variables SDD_TEST_EMAIL (.env): sonda no ejecutada"`. Entrada nueva 1 → mismo comportamiento. |
| H-8 | Cerrado | `tools/specs.mjs:307-310, 562, 614, 635, 660-661` añade `resolveSpec` e incluye `tools/test` en `context()`. `node tools/specs.mjs lint HAR-002` → `exit 0` (`== Resultado: PASS`); `node tools/specs.mjs dod HAR-002` → `exit 1` (resuelve `HAR-002`, los 21 `[HAR-002 CA-1..CA-21]` dan `[PASS]` y solo fallan los veredictos `FAIL` del ciclo 1). |

### Entradas nuevas probadas sobre las correcciones (máximo 2)
1. **Sobre H-7 (`tests/api/_client.mjs`)**: `tests/api/api-core.api.test.mjs` con `SDD_NO_ENV_FILE=1`, `BACKEND_URL=" \t\n "` y `API_REQUIRED=1` → `exit 1`, `hasInvalidUrl: false`, `hasMissingReason: true` (`API_REQUIRED=1: BACKEND_URL no está definido (.env): sonda no ejecutada`). Sin red ni sockets.
2. **Sobre H-3 (`tools/specs.mjs:taggedTests`)**: `taggedTests("describe('s', { skip: true }, () => it('[X-001 CA-1] a', () => {}));", '[X-001 CA-1]')` (cuerpo flecha sin llaves) → `0`.

### Comandos ejecutados (literal)
```
git show 3870de69 -- . ':(exclude)specs/fabrica-agentica/f1-arnes/evidencia/HAR-002/2026-12-02-implementador.md' -> exit 0
node --test tools/test/specs.test.mjs tests/tools/arnes.test.mjs tools/test/cov-files.test.mjs -> exit 0 (48 tests: 48 pass, 0 fail)
node tools/specs.mjs lint HAR-002 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs dod HAR-002 -> exit 1 (resuelve HAR-002; 21/21 CA en [PASS]; solo fallan los 3 veredictos FAIL del ciclo 1)
<script temporal en $env:TEMP\har02-focal-check.mjs (borrado al finalizar)> -> exit 0 (re-verificación H-3..H-7 + 2 entradas nuevas)
git status --short -> exit 0 (árbol limpio)
```

Veredicto focalizado: APROBADO
