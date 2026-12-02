# Informe validador — HAR-002 — 2026-12-02

- Agente / modelo efectivo: validador / Gemini Flash
- Commit evaluado: `15d2f982`
- Rama / worktree: `chore/102-arnes-evidencia-sin-omisiones`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
FAIL

Motivo: en la ejecución real de `npm test` en Windows dentro del sandbox, dos pruebas nuevas etiquetadas de esta historia (`[HAR-002 CA-14]` en `tools/test/specs.test.mjs:512` y `[HAR-002 CA-19]` en `tests/tools/arnes.test.mjs:120`) fallan por manejo de rutas Windows con ESM/URL (`ENOENT` con doble unidad `C:\C:\...` y `ERR_UNSUPPORTED_ESM_URL_SCHEME`).

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `npm test` -> `✔ [HAR-002 CA-1] con API_REQUIRED=1 y sin BACKEND_URL las sondas fallan nombrando el motivo` (`tests/tools/arnes.test.mjs:14-21`); diff `tests/api/_client.mjs:182-190`. |
| CA-2 | No verificado | Verificación estática: `npm test` -> `✔ [HAR-002 CA-2] el job programado de sondas exige ejecutarlas y publica su JUnit` (`tests/tools/arnes.test.mjs:23-32`, `.github/workflows/api-probes.yml:1-57`). Ejecución en vivo contra *secrets* del tenant `sdd-test` en GitHub Actions pendiente de que la persona cargue los *secrets* (decisión D5 de §11). |
| CA-3 | Cumple | `npm test` -> `✔ [HAR-002 CA-3] dod falla si un revisor no trabajó en contexto limpio y lo nombra` (`tools/test/specs.test.mjs:437-450`); diff `specs/_templates/informe-rol.md:6` y `tools/specs.mjs:328-329`. |
| CA-4 | Cumple | `npm test` -> `✔ [HAR-002 CA-4] el comando de cobertura de AGENTS.md es el mismo que el del CI` (`tests/tools/arnes.test.mjs:34-38`); diff `AGENTS.md:66`, `.agents/skills/implementar-spec/SKILL.md:15`. |
| CA-5 | Cumple | `npm test` -> `✔ [HAR-002 CA-5] E2E_FORCE_BUILD=1 compila aunque app/ esté al día` (`tests/tools/ensure-build.test.mjs:86-96`); diff `tests/e2e/ensure-build.mjs:36-38`. E2E completo verificado en CI de `15d2f982` (PR #103 verde). |
| CA-6 | Cumple | `npm test` -> `✔ [HAR-002 CA-6] existe la guía de qué ejecuta cada sitio (sandbox, Windows, sesión de Claude, CI)` (`tests/tools/arnes.test.mjs:40-43`); diff `docs/agent-workflow/sandbox.md:1-23`. |
| CA-7 | Cumple | `npm test` -> `✔ [HAR-002 CA-7] dod falla si el modelo efectivo no está rellenado o el contendiente repite el de la sesión sin aceptarlo` (`tools/test/specs.test.mjs:452-470`); diff `tools/specs.mjs:323-335`. |
| CA-8 | Cumple | `npm test` -> `✔ [HAR-002 CA-8] dod solo cuenta etiquetas en nombres de pruebas ejecutables` (`tools/test/specs.test.mjs:472-499`); diff `tools/specs.mjs:302-306,314-340`. |
| CA-9 | Cumple | `npm test` -> `✔ [HAR-002 CA-9] las skills de revisión citan la verificación externa o el CI y no piden salir del sandbox` (`tests/tools/arnes.test.mjs:45-52`); diff `.agents/skills/{validar-spec,revision-contendiente,revision-calidad-seguridad}/SKILL.md`. |
| CA-10 | Cumple | `npm test` -> `✔ [HAR-002 CA-10] verificación focalizada con presupuesto en entregar-historia y en las skills de revisión` (`tests/tools/arnes.test.mjs:54-64`); diff `.agents/skills/entregar-historia/SKILL.md:14` y skills de revisión. |
| CA-11 | Cumple | `npm test` -> `✔ [HAR-002 CA-11] verdict: veredicto vigente (último focalizado), negrita y sin veredicto` y `dod toma el informe más reciente de cada rol y su veredicto vigente` (`tools/test/specs.test.mjs:414-435`); diff `tools/specs.mjs:294-299,326-327`. |
| CA-12 | Cumple | `npm test` -> `✔ [HAR-002 CA-12] los revisores no repiten lo verificado, no ejecutan lo que el sandbox no completa y usan el temporal del sistema` (`tests/tools/arnes.test.mjs:66-74`); diff `AGENTS.md:38` y skills de revisión. |
| CA-13 | Cumple | `npm test` -> `✔ [HAR-002 CA-13] el validador usa flash y modelos.md lo documenta` (`tests/tools/arnes.test.mjs:76-80`); diff `.agents/agents/validador.md:6`, `docs/agent-workflow/modelos.md:11,24-25`, `AGENTS.md:28`. |
| CA-14 | No cumple | `tests/tools/arnes.test.mjs:82-94` pasa (`✔ [HAR-002 CA-14] ninguna regla, skill ni AGENTS.md pide Read-Host...`), pero `tools/test/specs.test.mjs:501-526` (`[HAR-002 CA-14] fill y pr...`) **falla en Windows** en la línea 512 con `ENOENT: no such file or directory, open 'C:\C:\...\pr-conventions.yml'` (ver hallazgo H-2). Implementación en `tools/specs.mjs:276-281,352-378,578-595` y `.agents/rules/github-flow.md:12-23`. |
| CA-15 | Cumple | `npm test` -> `✔ [HAR-002 CA-15] ESLint escribe el informe con -o, nunca redirigiendo con >` (`tests/tools/arnes.test.mjs:96-102`); diff `AGENTS.md:67`, `.github/workflows/ci.yml:150`, skills. |
| CA-16 | Cumple | `npm test` -> `✔ [HAR-002 CA-16] cov-files marca BAJO 90 y sale con 1...` y `main lee --lcov y --threshold` (`tools/test/cov-files.test.mjs:14-36`); diff `tools/cov-files.mjs:1-53`. |
| CA-17 | Cumple | `npm test` -> `✔ [HAR-002 CA-17] guía de Karma fuera del sandbox y registro de créditos por historia` (`tests/tools/arnes.test.mjs:104-112`); diff `docs/agent-workflow/karma-fuera-del-sandbox.md:1-17` y `docs/agent-workflow/lecciones.md:14-26`. |
| CA-18 | Cumple | `npm test` -> `✔ [HAR-002 CA-18] test:api ejecuta las sondas en serie` (`tests/tools/arnes.test.mjs:114-117`); diff `package.json:46`. |
| CA-19 | No cumple | En `eslint.config.mjs:9-12` existe `'Intl'` en `browserGlobals` y en `master/js/modules/services/units.js` se retiró `/* global Intl */`, pero la prueba `[HAR-002 CA-19]` (`tests/tools/arnes.test.mjs:119-124`) **falla en Windows** al ejecutar `npm test` con `ERR_UNSUPPORTED_ESM_URL_SCHEME` (ver hallazgo H-1). |
| CA-20 | Cumple | `npm test` -> `✔ [HAR-002 CA-20] el job e2e comprueba que el build no cambia el index.html versionado` (`tests/tools/arnes.test.mjs:126-130`); diff `.github/workflows/ci.yml:118-123`. |
| CA-21 | Cumple | `npm test` -> `✔ [HAR-002 CA-21] implementar-spec describe el modo regularización` (`tests/tools/arnes.test.mjs:132-136`); diff `.agents/skills/implementar-spec/SKILL.md:25-32`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Alta | CA-19 (`npm test` en Windows) | `tests/tools/arnes.test.mjs:120` | Ejecutar `npm test` en Windows. La línea `await import(path.join(root, 'eslint.config.mjs'))` pasa una ruta absoluta `C:\...` a `import()` sin `pathToFileURL(...)`, lanzando `ERR_UNSUPPORTED_ESM_URL_SCHEME`. | La suite `npm test` falla en la máquina Windows de la persona y la prueba `[HAR-002 CA-19]` no valida en Windows. |
| H-2 | Alta | CA-14 (`npm test` en Windows) | `tools/test/specs.test.mjs:512` | Ejecutar `npm test` en Windows. `new URL(import.meta.url).pathname` devuelve `/C:/...`, lo que provoca `ENOENT: open 'C:\C:\...\pr-conventions.yml'` en `readFileSync` (debe usar `fileURLToPath(import.meta.url)`). | La suite `npm test` falla en Windows y la prueba `[HAR-002 CA-14]` de `fill`/`pr` no termina de ejecutarse en Windows. |
| H-3 (Observación) | Baja | Robustez de `prInfo` | `tools/specs.mjs:371` | `const regular = /Regularización/.test(text);` coincide con textos como `Regularización: no.` (visible en `tools/test/specs.test.mjs:504,516`, donde añade `, regularización` al título aunque la spec diga `no`). | No bloquea; puede etiquetar como regularización un PR cuya spec contenga la palabra en negativo. |

### Alcance de archivos
- `git diff --name-only angularjs-main...HEAD` lista 34 archivos; todos pertenecen a los «Archivos autorizados» de la §3 de la spec (incluidos `units.js`, `orquestador.md` y `tests/api/_client.mjs` aprobados en D6, más la spec y la evidencia del implementador).

## Comandos ejecutados (literal)
```
npm test -> exit 1 (96 tests: 89 pass, 7 fail; 5 fallos en tests/tools/mock-api.test.mjs por EACCES 127.0.0.1:63650 del sandbox, 1 en tests/tools/arnes.test.mjs:119 [HAR-002 CA-19] por ERR_UNSUPPORTED_ESM_URL_SCHEME, 1 en tools/test/specs.test.mjs:501 [HAR-002 CA-14] por ENOENT 'C:\C:\...\pr-conventions.yml')
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
git diff --name-only angularjs-main...HEAD -> exit 0 (34 archivos, dentro de §3)
git status --short; node tools/specs.mjs trace -> exit 0 (working tree limpio; Trazabilidad: OK)
```

## Limitaciones y no verificado
- **Karma, Playwright/E2E, `test:server`, `npx eslint`, `npm audit`, gitleaks**: no ejecutados dentro del sandbox por restricción de navegador/puertos/red; citados como verificados en el **CI de `15d2f982` (PR #103 en verde: `ci.yml`, `security.yml`, `pr-conventions.yml`)** y en la **verificación externa fuera del sandbox** (`npm run coverage:tools` -> exit 0 con 99,24 % líneas y 100 % en `cov-files.mjs`/`specs.mjs`; `npx -y eslint@10.15.0 ...` -> exit 0; `python3 yaml.safe_load` -> ok).
- **CA-2 en vivo**: el workflow `.github/workflows/api-probes.yml` pasa la comprobación estática, pero su ejecución real contra el backend queda pendiente hasta que la persona cargue los *secrets* del tenant `sdd-test` en GitHub (decisión D5).
- **Subconjunto de `npm test` por sandbox**: los 5 fallos en `tests/tools/mock-api.test.mjs` (`EACCES 127.0.0.1:63650`) se deben a que el sandbox bloquea puertos locales (el CI de `15d2f982` y la verificación externa en Linux pasaron los 96 tests).

## Verificación focalizada 3870de69

- Contexto: subagente limpio (ciclo 2 de 3)
- Commit de corrección verificado: `3870de69` (HEAD `5d707465`, rama `chore/102-arnes-evidencia-sin-omisiones`)

| Hallazgo | Estado (Cerrado/Abierto) | Evidencia / prueba |
| --- | --- | --- |
| H-1 (Alta, `tests/tools/arnes.test.mjs:120`) | Cerrado | `tests/tools/arnes.test.mjs:7,122-127` sustituye la ruta cruda por `pathToFileURL(path.join(root, 'eslint.config.mjs')).href`. En sandbox Windows: `node --test tools/test/specs.test.mjs tests/tools/arnes.test.mjs` -> `✔ [HAR-002 CA-19] Intl es global en la configuración ES5 del navegador, sin comentarios por archivo`. Verificado también por la persona en Windows (`npm test` -> `103/103`) y en CI de `3870de69` (PR `#103` verde). |
| H-2 (Alta, `tools/test/specs.test.mjs:512`) | Cerrado | `tools/test/specs.test.mjs:6,513` sustituye `new URL(import.meta.url).pathname` por `fileURLToPath(import.meta.url)` al leer `.github/workflows/pr-conventions.yml`. En sandbox Windows: `node --test tools/test/specs.test.mjs tests/tools/arnes.test.mjs` -> `✔ [HAR-002 CA-14] fill y pr: Issue y rama en la spec; título con el formato de pr-conventions` y `✔ [HAR-002 CA-14] pr: solo «- Regularización:» en una lista marca el título; el comando impreso no expande $ ni comillas` (`tools/test/specs.test.mjs:592-603`). Verificado también por la persona en Windows (`npm test` -> `103/103`) y en CI de `3870de69` (PR `#103` verde). |

### Comandos ejecutados (literal)
```
node --test tools/test/specs.test.mjs tests/tools/arnes.test.mjs -> exit 0 (45 tests, 45 pass, 0 fail, 0 skipped)
node tools/specs.mjs lint HAR-002 -> exit 0 (== Resultado: PASS)
```

### Verificación externa y CI citados sobre `3870de69`
- Persona en Windows: `npm test` -> `103/103 (0 fallos)`; `node tools/specs.mjs lint HAR-002` -> `PASS`.
- Linux (VM): `node --test tools/test tests/tools` -> `103/103`; `npm run coverage:tools` -> `99,21 %` (`specs.mjs` `99,86 %`, `cov-files.mjs` `100 %`); ESLint `0`.
- CI del PR `#103`: verde.

Veredicto focalizado: APROBADO
