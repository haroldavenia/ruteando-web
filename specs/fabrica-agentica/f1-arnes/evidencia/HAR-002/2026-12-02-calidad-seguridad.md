# Informe calidad-seguridad — HAR-002 — 2026-12-02

- Agente / modelo efectivo: calidad-seguridad / subagente pro (Antigravity / Gemini)
- Commit evaluado: `15d2f982`
- Rama / worktree: `chore/102-arnes-evidencia-sin-omisiones`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
FAIL

Tres hallazgos de severidad Media en código nuevo de `HAR-002`: dos fallos reproducidos en Windows que rompen `npm run coverage:tools` (`exit 1`), `npm test` (`exit 1`) y dejan la cobertura de diff medida localmente en Windows en **81.21 % (< 90 %)** (`tools/test/specs.test.mjs:512` y `tests/tools/arnes.test.mjs:120`), y una debilidad en la expresión regular de `verdict()` (`tools/specs.mjs:164`) que permite que una mención en prosa dentro de un informe con `FAIL` sea interpretada como veredicto focalizado vigente `PASS`.

## Resultado por criterio

### Controles de calidad y seguridad
1. **Cobertura (`coverage:tools`, `coverage:unit`, `coverage:server`, `coverage:diff`, `cov-files`)**:
   - **Ejecutado en sandbox (`tools/`)**:
     - `npm run coverage:tools` → **exit 1** (`50 tests: 49 pass, 1 fail` en `tools/test/specs.test.mjs:512`). Cobertura global de herramientas: **96.88 % líneas**, **93.85 % ramas**, **93.43 % funciones** (`tools/cov-files.mjs`: **100.00 %** [53/53]; `tools/specs.mjs`: **95.62 %** [611/639], líneas sin cubrir `476-490`, `582-586`, `588-595`).
     - `node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base angularjs-main ...` → **exit 1**: **81.21 % (121/149 líneas)** — umbral 90 % → **FALLA** en Windows porque el fallo de `tools/test/specs.test.mjs:512` aborta `[HAR-002 CA-14]` antes de cubrir `tools/specs.mjs:476-490` (`prInfo`) y `582-595` (`fill`/`pr` en `main`).
     - `node tools/cov-files.mjs --lcov coverage/tools/lcov.info tools/specs.mjs tools/cov-files.mjs` → **exit 0** (`tools/specs.mjs 611/639 95.6 % OK`, `tools/cov-files.mjs 53/53 100.0 % OK`).
   - **CI y verificación externa (no repetidos fuera del sandbox)**:
     - **CI de `15d2f982`** (PR #103, `ubuntu-latest`, `ci / test-and-coverage`): **verde** (incluye `coverage:tools`, `tests/tools/*.test.mjs`, `coverage:unit`, `test:integration`, `coverage:server`, `coverage:merge`, `coverage:diff` y `e2e`).
     - **Verificación externa en Linux** (sesión de Claude / VM de la carpeta): `npm run coverage:tools` → `exit 0` (`all files 99,24 % líneas`; `cov-files.mjs 100 %`, `specs.mjs 100 %`) y `node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs"` → `exit 0` (`96 pass, 0 fail`).
   - **`coverage:unit` y `coverage:server` locales**: No ejecutados en el sandbox (Karma requiere Chrome; `test:server` abre puertos bloqueados con `EACCES`). Cubiertos por el **CI de `15d2f982`**. Además, `server/` no tiene cambios en el diff y `master/js/modules/services/units.js` solo elimina 1 línea de comentario (`/* global Intl */`).
2. **ESLint 10.15.0 + `tools/lint-diff.mjs`**:
   - No ejecutado localmente (`node_modules/.bin/eslint` no está instalado y `npx` requiere descarga por red, bloqueada en sandbox). Citado el **CI de `15d2f982`** (`ci / lint` en verde) y la **verificación externa** (`npx -y eslint@10.15.0 tools tests/tools tests/api tests/e2e/ensure-build.mjs eslint.config.mjs master/js/modules/services/units.js -> exit 0 (0 problemas)`).
3. **`npm audit --audit-level=high` (raíz y `master/`)**:
   - No ejecutado localmente (requiere red; prohibido salir del sandbox por `HAR-002`). Citado el **CI de `15d2f982`** (`security / npm-audit`, verde informativo conforme a la decisión D4 aprobada en `HAR-002` §11; ahora audita también `devDependencies` al retirar `--omit=dev`).
4. **Secretos en el diff (`gitleaks` + revisión manual)**:
   - `gitleaks` no está instalado en el entorno (`Get-Command gitleaks` → exit 1); citado el **CI de `15d2f982`** (`security / gitleaks` en verde).
   - **Revisión manual del diff completo** (`git diff angularjs-main...HEAD` excluyendo el informe del implementador): sin secretos, tokens, contraseñas, `X-Api-Key`, `client_secret` ni valores de `.env`. En `.github/workflows/api-probes.yml`, `permissions: contents: read`, `npm ci --ignore-scripts`, los *secrets* se inyectan vía `env:` (sin interpolación `${{ secrets.* }}` dentro de scripts `run:`), `BACKEND_CA_PEM` se escribe en `$RUNNER_TEMP/backend-ca.pem` sin imprimirlo y `BACKEND_HOST_IP` + `new URL(process.env.BACKEND_URL).hostname` escriben a `/etc/hosts` con `> /dev/null`. En `tests/api/_client.mjs`, los errores solo exponen nombres de variables faltantes o código HTTP. En `docs/agent-workflow/karma-fuera-del-sandbox.md`, `tar czf .tmp/kit.tgz ...` excluye `.env`.
5. **Revisión manual web**:
   - Sin código funcional modificado en `master/js/`, `master/jade/` ni `server/` (únicamente se elimina `/* global Intl */` en `master/js/modules/services/units.js:6` al declarar `Intl` en `eslint.config.mjs:12`). Sin `ng-bind-html`/`$sce`, `localStorage`, redirecciones externas, CSV/XLSX ni `console.log` con datos en el diff.
6. **Complejidad, duplicación, manejo de errores y calidad de pruebas**:
   - Sin `coverage ignore`, `istanbul ignore`, `c8 ignore` ni pruebas omitidas/enfocadas reales (`fit`, `fdescribe`, `xit`, `xdescribe`, `.only`, `.skip` solo aparecen como cadenas de datos de prueba en `tools/test/specs.test.mjs:150,477,480` y `openLayerMap.getView().fit` en `master/js/custom/maps/mapsServices.js`).
   - Todas las pruebas nuevas incluyen etiquetas `[HAR-002 CA-n]` y aserciones reales, aunque dos fallan en Windows (`H-1`, `H-2`) y se detectaron debilidades de anclaje/validación (`H-3`, `H-4`, `H-5`).

### Criterios de aceptación (`HAR-002`)
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:14-21` `[HAR-002 CA-1]` pasa; `tests/api/_client.mjs:46-53` falla con `API_REQUIRED=1` y sin `BACKEND_URL` sin omitir pruebas). |
| CA-2 | No verificado (parcial estático) | Definición del job verificada (`tests/tools/arnes.test.mjs:23-32` pasa; `.github/workflows/api-probes.yml:1-57` con `API_REQUIRED: "1"`, `secrets.*` por `env:` y `reports/junit-api.xml`). Ejecución real contra el backend diferida hasta carga humana de *secrets* `sdd-test` (HAR-002 §11 D5). |
| CA-3 | Cumple | `npm run coverage:tools` (`tools/test/specs.test.mjs:436-449` `[HAR-002 CA-3]` pasa; `tools/specs.mjs:193-194`; `specs/_templates/informe-rol.md:6`). |
| CA-4 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:34-38` `[HAR-002 CA-4]` pasa; `AGENTS.md:59`, `.agents/skills/implementar-spec/SKILL.md:15`, `.github/workflows/ci.yml:85`). |
| CA-5 | Cumple | `npm test` (`tests/tools/ensure-build.test.mjs:86-96` `[HAR-002 CA-5]` pasa; `tests/e2e/ensure-build.mjs:37-38`). |
| CA-6 | Cumple con observaciones | `npm test` (`tests/tools/arnes.test.mjs:40-43` `[HAR-002 CA-6]` pasa; `docs/agent-workflow/sandbox.md:1-23`), aunque la tabla afirma en la línea 10 que `npm test` y `coverage:tools` corren en Windows/sandbox y hoy fallan por H-1 y H-2. |
| CA-7 | Cumple | `npm run coverage:tools` (`tools/test/specs.test.mjs:451-470` `[HAR-002 CA-7]` pasa; `tools/specs.mjs:188-200`; `specs/_templates/informe-rol.md:3-7`). |
| CA-8 | Cumple | `npm run coverage:tools` (`tools/test/specs.test.mjs:472-499` `[HAR-002 CA-8]` pasa; `tools/specs.mjs:171-185,202-205`). |
| CA-9 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:45-52` `[HAR-002 CA-9]` pasa; `.agents/skills/{validar-spec,revision-contendiente,revision-calidad-seguridad}/SKILL.md`). |
| CA-10 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:54-64` `[HAR-002 CA-10]` pasa; `.agents/skills/entregar-historia/SKILL.md:16` y skills de revisión). |
| CA-11 | No cumple (H-3) | `npm run coverage:tools` (`tools/test/specs.test.mjs:411-434` `[HAR-002 CA-11]` pasa), pero `tools/specs.mjs:164` no ancla `Veredicto focalizado:` al inicio de línea (`^`), permitiendo que una cita en prosa convierta un `FAIL` en `PASS` (H-3). |
| CA-12 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:66-74` `[HAR-002 CA-12]` pasa; `AGENTS.md:38`, skills de revisión). |
| CA-13 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:76-80` `[HAR-002 CA-13]` pasa; `.agents/agents/validador.md:6`, `docs/agent-workflow/modelos.md:11,24-25`, `AGENTS.md:28`). |
| CA-14 | No cumple (H-1, H-4) | `tests/tools/arnes.test.mjs:82-94` pasa; `tools/specs.mjs:464-490,581-595` y `.agents/rules/github-flow.md:15-25` implementados, pero `tools/test/specs.test.mjs:512` (`[HAR-002 CA-14]`) falla en Windows con `ENOENT` (`C:\C:\Users\...`), rompiendo `npm run coverage:tools` y `npm test` (H-1; también H-4 en `tools/specs.mjs:483`). |
| CA-15 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:96-102` `[HAR-002 CA-15]` pasa; `AGENTS.md:61`, `.github/workflows/ci.yml:150`, skills). |
| CA-16 | Cumple con observaciones | `npm run coverage:tools` (`tools/test/cov-files.test.mjs:11-36` `[HAR-002 CA-16]` pasa; `tools/cov-files.mjs:1-53` con 100 % líneas); observación menor de validación de `--threshold` y manejo de `ENOENT` en `tools/cov-files.mjs:43-48` (H-5). |
| CA-17 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:104-112` `[HAR-002 CA-17]` pasa; `docs/agent-workflow/karma-fuera-del-sandbox.md:1-17`, `docs/agent-workflow/lecciones.md:14-26`). |
| CA-18 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:114-117` `[HAR-002 CA-18]` pasa; `package.json:46` incluye `--test-concurrency=1`). |
| CA-19 | No cumple (H-2) | `eslint.config.mjs:12` declara `Intl` y `master/js/modules/services/units.js` retira `/* global Intl */`, pero `tests/tools/arnes.test.mjs:120` (`[HAR-002 CA-19]`) falla en Windows con `ERR_UNSUPPORTED_ESM_URL_SCHEME` al hacer `import(path.join(...))` sin `pathToFileURL` (H-2). |
| CA-20 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:126-130` `[HAR-002 CA-20]` pasa; `.github/workflows/ci.yml:118-123`). |
| CA-21 | Cumple | `npm test` (`tests/tools/arnes.test.mjs:132-136` `[HAR-002 CA-21]` pasa; `.agents/skills/implementar-spec/SKILL.md:26-33`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Media | CA-14 / Cobertura ≥ 90 % (`sandbox.md:10`) | `tools/test/specs.test.mjs:512` | En Windows: `npm run coverage:tools` → falla `[HAR-002 CA-14]` con `ENOENT: ... 'C:\C:\Users\...\pr-conventions.yml'` porque `new URL(import.meta.url).pathname` empieza por `/C:/` en Windows en lugar de usar `fileURLToPath(import.meta.url)`. | Rompe `npm run coverage:tools` (`exit 1`), `npm test` (`exit 1`) y reduce la cobertura de diff en Windows a **81.21 % (121/149)** (sin cubrir `tools/specs.mjs:476-490,582-595`). |
| H-2 | Media | CA-19 / `npm test` en Windows (`sandbox.md:10`) | `tests/tools/arnes.test.mjs:120` | En Windows: `npm test` (o `node --test tests/tools/arnes.test.mjs`) → falla `[HAR-002 CA-19]` con `ERR_UNSUPPORTED_ESM_URL_SCHEME` al pasar una ruta `C:\...` cruda a `import(...)` en vez de `pathToFileURL(...).href`. | La suite `npm test` falla en la máquina Windows de la persona y en el sandbox Windows de Antigravity. |
| H-3 | Media | CA-11 (RF-10) / Integridad de `dod` | `tools/specs.mjs:164` | `node --input-type=module -e "import { verdict } from './tools/specs.mjs'; console.log(verdict('## Veredicto\nFAIL\n\nNota: Veredicto focalizado: APROBADO en texto\n'));"` → devuelve `{"value":"PASS","focal":"APROBADO"}`. | Al no anclar `^Veredicto focalizado:` con `/gm`, cualquier mención en prosa, tabla o cita dentro de un informe `FAIL` hace que `dod` lo considere `PASS`. |
| H-4 | Baja | CA-14 (RF-13) / Exactitud de `prInfo` | `tools/specs.mjs:483,593` | En `tools/test/specs.test.mjs:504,516`, una spec con `Regularización: no.` produce `chore(har-009): ajustar el arnés, regularización (#97)` porque `/Regularización/.test(text)` no distingue afirmación de negación ni alcance. Además la línea 593 interpola `p.title` entre comillas dobles sin escape. | Falsos positivos en el título/cuerpo del PR si una spec menciona «Regularización» en una nota negativa; riesgo menor de comillas sin escapar en el comando impreso para copiar. |
| H-5 | Baja | CA-16 (RF-15) / Manejo de errores | `tools/cov-files.mjs:11-25,43-48` | Ejecutar `node tools/cov-files.mjs --lcov no-existe.info a.js` (lanza `ENOENT` sin capturar) o `--threshold abc` (`NaN` marca todo `BAJO NaN` sin error de argumento). Si un LCOV fusionado repite un `SF:`, `report()` usa `records.find()` y solo lee el primero. | Diagnóstico menos claro frente a entradas inválidas o LCOV combinado respecto a `tools/diff-coverage.mjs`. |
| H-6 | Baja (Observación fuera de alcance) | Consistencia documental | `.agents/agents/calidad-seguridad.md:19` | Lectura directa: la línea 19 aún indica `node tools/diff-coverage.mjs --lcov coverage/lcov.info --base <base>` en lugar de `npm run coverage:diff -- --base <base>` (el archivo no está en la §3 de HAR-002). | No bloquea; conviene alinearlo en una limpieza posterior del arnés. |

## Comandos ejecutados (literal)
```
git status --short -> exit 0 (vacío antes y al finalizar)
Test-Path node_modules/.bin/eslint -> False
Get-Command gitleaks -ErrorAction SilentlyContinue -> exit 1 (no instalado)
npm run coverage:tools -> exit 1 (50 tests: 49 pass, 1 fail en tools/test/specs.test.mjs:512; global 96.88 % líneas, 93.85 % ramas, 93.43 % funcs)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base angularjs-main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" -> exit 1 (81.21 % = 121/149 líneas; sin cubrir tools/specs.mjs:476-490, 582-595)
node tools/cov-files.mjs --lcov coverage/tools/lcov.info tools/specs.mjs tools/cov-files.mjs -> exit 0 (tools/specs.mjs 611/639 95.6 % OK; tools/cov-files.mjs 53/53 100.0 % OK)
node tools/validate-harness.mjs . -> exit 0
node tools/specs.mjs lint HAR-002 -> exit 2 (No existe la spec HAR-002; esperada por índice restringido a specs/migracion-api-v1)
npm test -> exit 1 (96 tests: 89 pass, 7 fail: 5 EACCES en tests/tools/mock-api.test.mjs, 1 ENOENT en tools/test/specs.test.mjs:512, 1 ERR_UNSUPPORTED_ESM_URL_SCHEME en tests/tools/arnes.test.mjs:120)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs lint-ui -> exit 0 (Resultado: PASS)
node tools/specs.mjs legacy-scan -> exit 0 (Total 335; bloqueantes 0)
node --input-type=module -e "import { verdict } from './tools/specs.mjs'; console.log('CRLF:', JSON.stringify(verdict('## Veredicto\r\n\r\n**PASS WITH GAPS**\r\n'))); console.log('prose:', JSON.stringify(verdict('## Veredicto\nFAIL\n\nNota: Veredicto focalizado: APROBADO en texto\n')));" -> exit 0 (CRLF: PASS WITH GAPS; prose: PASS focal APROBADO)
node --input-type=module -e "import { readFileSync } from 'node:fs'; import { prInfo } from './tools/specs.mjs'; const t = readFileSync('specs/fabrica-agentica/f1-arnes/HAR-002-arnes-evidencia-sin-omisiones.md', 'utf8'); console.log('hasCRLF:', t.includes('\r\n')); console.log('title JSON:', JSON.stringify(prInfo(t, 'x').title));" -> exit 0 (hasCRLF: true; title correcto sin \r)
node --input-type=module -e "import { findSpecFile } from './tools/specs.mjs'; console.log('findSpecFile:', findSpecFile(process.cwd(), 'HAR-002'));" -> exit 0
```

## Limitaciones y no verificado
- **Karma (`coverage:unit`, `test:integration`), `test:server`/`coverage:server`, Playwright E2E, ESLint vía `npx`, `npm audit` y `gitleaks` en sandbox**: No ejecutados dentro del sandbox por falta de navegador, puertos (`EACCES`), red o binario `gitleaks`; cubiertos citando el **CI en verde del commit `15d2f982` (PR #103)** y la **verificación externa en Linux** (`npm run coverage:tools` al 99.24 %, `node --test` 96/96, `eslint` 0 problemas).
- **CA-2 (sondas API reales en GitHub Actions)**: No ejecutado en vivo porque requiere que la persona cargue los *secrets* del tenant `sdd-test` en GitHub (aceptado en HAR-002 §11 D5).
- **Lectura del informe del implementador y `.env`**: Omitidos deliberadamente para mantener contexto limpio y seguridad operativa.

## Verificación focalizada 3870de69

| Hallazgo | Estado (Cerrado/Abierto) | Evidencia / prueba |
| --- | --- | --- |
| H-1 | Cerrado | `tools/test/specs.test.mjs:513` reemplaza `new URL(import.meta.url).pathname` por `fileURLToPath(import.meta.url)`. En sandbox Windows: `npm run coverage:tools` → `exit 0` (`57/57`, `0` fallos; `specs.mjs` `99.86 %`, `cov-files.mjs` `100.00 %`, global `99.21 %`); `node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base angularjs-main ...` → `exit 0` (**99.58 % = 238/239 líneas**, umbral `90 %` → `PASA`, sin cubrir `tools/specs.mjs:200`); `node tools/cov-files.mjs --lcov coverage/tools/lcov.info tools/specs.mjs tools/cov-files.mjs` → `exit 0` (`702/703` y `73/73`). |
| H-2 | Cerrado | `tests/tools/arnes.test.mjs:123` usa `pathToFileURL(path.join(root, 'eslint.config.mjs')).href`. En sandbox Windows: `node --test tests/tools/arnes.test.mjs` → `exit 0` (`15/15`, incluido `[HAR-002 CA-19]`), consistente con `npm test` (`103/103`, `0` fallos) verificado por la persona en Windows. |
| H-3 | Cerrado | `tools/specs.mjs:171` ancla el patrón a inicio de línea (`/^[ \t>*-]*\**Veredicto focalizado\**\s*:\s*\**\s*(APROBADO|RECHAZADO)\b/gm`) y `tools/test/specs.test.mjs:548-552` añade pruebas `[HAR-002 CA-11]`. Reproducción de `H-3` (prosa `Nota: ...` tras `FAIL`) → `{"value":"FAIL"}`; entrada nueva 1 (fila de tabla con CRLF) → `{"value":"FAIL"}`; entrada nueva 2 (negrita con CRLF) → `{"value":"PASS","focal":"APROBADO"}`. |

- **Verificación externa y CI sobre `3870de69` (citados, no repetidos)**:
  - Persona en Windows: `npm test` → `103/103 (0 fallos)`; `node tools/specs.mjs lint HAR-002` → `PASS`.
  - Linux (VM): `node --test tools/test tests/tools` → `103/103`; `npm run coverage:tools` → `99,21 %` (`specs.mjs` `99,86 %`, `cov-files.mjs` `100 %`); ESLint `0`.
  - CI del PR `#103`: verde (`ci.yml`, `security.yml`, `pr-conventions.yml`).

### Comandos ejecutados (literal)
```
npm run coverage:tools -> exit 0 (57/57, 0 fallos; global 99.21 % líneas, 93.63 % ramas, 93.86 % funcs; tools/specs.mjs 99.86 %, tools/cov-files.mjs 100.00 %)
node --test tests/tools/arnes.test.mjs -> exit 0 (15/15, 0 fallos)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base angularjs-main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" -> exit 0 (99.58% = 238/239 líneas; sin cubrir tools/specs.mjs:200)
node tools/cov-files.mjs --lcov coverage/tools/lcov.info tools/specs.mjs tools/cov-files.mjs -> exit 0 (tools/specs.mjs 702/703 99.8 % OK; tools/cov-files.mjs 73/73 100.0 % OK)
node --input-type=module -e "import { verdict } from './tools/specs.mjs'; console.log('reproH3:', JSON.stringify(verdict('## Veredicto\nFAIL\n\nNota: Veredicto focalizado: APROBADO en texto\n'))); console.log('nuevo1_tabla_crlf:', JSON.stringify(verdict('## Veredicto\r\nFAIL\r\n\r\n| Campo | Veredicto focalizado: APROBADO |\r\n'))); console.log('nuevo2_bold_crlf:', JSON.stringify(verdict('## Veredicto\r\nFAIL\r\n\r\n**Veredicto focalizado: APROBADO**\r\n')));" -> exit 0 (reproH3: {"value":"FAIL"}; nuevo1_tabla_crlf: {"value":"FAIL"}; nuevo2_bold_crlf: {"value":"PASS","focal":"APROBADO"})
git status --short -> exit 0 (vacío)
```

Veredicto focalizado: APROBADO
