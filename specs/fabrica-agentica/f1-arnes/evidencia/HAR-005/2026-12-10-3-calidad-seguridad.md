# Informe calidad-seguridad — HAR-005 — 2026-12-10

- Agente / modelo efectivo: calidad-seguridad / subagente pro (Antigravity / Gemini)
- Commit evaluado: `db205fe0`
- Rama / worktree: `chore/113-tailscale-identidad-federada`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS WITH GAPS

Sin hallazgos de severidad Crítica, Alta ni Media. Todos los controles ejecutables en el sandbox pasan (`npm run coverage:tools` al **99.27 %** líneas, `tools/diff-coverage.mjs` `N/A`, `tests/tools/arnes.test.mjs` **22/22**, `validate-harness.mjs` y `specs.mjs lint HAR-005` / `lint --all` en verde, ESLint **10.15.0** desde caché local + `tools/lint-diff.mjs` con **0 problemas** y auditoría manual de seguridad limpia), y se cita la verificación externa (`npm test` **118/118** y `npm run test:api` **6/6** en Windows). El veredicto queda en `PASS WITH GAPS` porque en el contexto recibido no figura aún el estado del **CI del PR `#114` (`db205fe0`)** para los controles dependientes de red/binario/navegador/puertos (`security / gitleaks`, `security / npm-audit`, `ci / config` YAML, `ci / test-and-coverage`, `ci / e2e` y `pr-conventions / validate`), porque **CA-3** (ejecución real de `api-probes.yml` con identidad federada OIDC en `main`) queda diferido tras el merge, y por dos observaciones menores (`Baja`: H-1, H-2).

## Resultado por criterio

### Controles de calidad y seguridad
1. **Cobertura (`coverage:diff`, `cov-files`, global y por separado)**:
   - **Cobertura del diff (`main...HEAD`)**: **Ejecutado** `node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$"` → **exit 0**: `N/A: el diff no contiene líneas ejecutables de código fuente.` (`HAR-005` no modifica `master/js/`, `server/` ni `tools/`; solo cambia `.github/workflows/api-probes.yml`, `tests/tools/arnes.test.mjs` y archivos `.md` en `specs/`).
   - **Por archivo (`tools/cov-files.mjs`)**: No ejecutado por no tratarse de una regularización ni haber archivos de código fuente de producto/herramientas en la §3.
   - **Cobertura global de herramientas (`npm run coverage:tools`)**: **Ejecutado** → **exit 0** (**65/65** pruebas): **99.27 % líneas**, **93.91 % ramas**, **94.12 % funciones**.
   - **Cobertura Karma (`coverage:unit`, `test:integration`), servidor (`coverage:server`) y E2E (`test:e2e`)**: **No ejecutado en sandbox** (sin navegador Chrome/Chromium, puertos locales restringidos y prohibición de `BypassSandbox`); además el diff no toca `master/js/`, `master/jade/` ni `server/`. **No verificado (sin verificación externa ni CI de `db205fe0` en el contexto)**: comprobar los jobs `ci / test-and-coverage` y `ci / e2e` del PR `#114` antes del merge.
2. **ESLint 10.15.0 + `tools/lint-diff.mjs`**:
   - `node_modules/.bin/eslint` no está instalado en el repo (`Test-Path node_modules/.bin/eslint -> False`) y no se ejecutó `npx` (requiere red; prohibido en instrucciones).
   - **Ejecutado** usando el binario `eslint.js` **v10.15.0** ya presente en la caché local (`$env:LOCALAPPDATA\npm-cache\_npx\...\eslint\bin\eslint.js`) con salida JSON en `$env:TEMP` sobre `tests/tools/arnes.test.mjs` (único `.js`/`.mjs`/`.cjs` modificado en `main...HEAD`) + `node tools/lint-diff.mjs --report ... --base main` → **exit 0**: **0 problemas en líneas cambiadas; 0 heredados en ese archivo**.
3. **`npm audit --audit-level=high` (raíz y `master/`)**:
   - **No ejecutado en sandbox**: requiere conexión a `registry.npmjs.org` (prohibido usar `BypassSandbox` y `npm audit` en instrucciones).
   - `HAR-005` no modifica `package.json`, `package-lock.json`, `master/package.json` ni `master/package-lock.json`. Conforme a `docs/engineering/calidad-y-ci.md:17` y `HAR-002` D4, el job `security / npm-audit` es informativo hasta `PLT-002`. **No verificado (sin verificación externa ni CI de `db205fe0` en el contexto)**: comprobar `security / npm-audit` en el CI del PR `#114`.
4. **Secretos en el diff (`gitleaks` + revisión manual)**:
   - **`gitleaks`**: **No ejecutado en sandbox** (binario `gitleaks` no instalado localmente: `Get-Command gitleaks` sin resultado). **No verificado (sin verificación externa ni CI de `db205fe0` en el contexto)**: comprobar `security / gitleaks` en el CI del PR `#114` antes del merge.
   - **Revisión manual del diff (`git diff main...HEAD`, excluyendo `evidencia/HAR-005/2026-12-10-implementador.md` y sin leer `.env`)**: **Ejecutado** → **0 secretos reales**, tokens, `X-Api-Key`, `client_secret`, contraseñas ni valores de `.env` (las 3 coincidencias del escaneo automático sobre `oauth-secret` corresponden únicamente a requisitos negativos en `HAR-005` y a `assert.doesNotMatch` en `tests/tools/arnes.test.mjs:193`).
   - **Auditoría OIDC y mínimos privilegios en `.github/workflows/api-probes.yml`**:
     - `permissions` a nivel de workflow mantiene `contents: read` (líneas 20-21); `id-token: write` se declara **únicamente en el job `probes`** junto a `contents: read` (líneas 34-36).
     - El job usa `environment: test` (solo rama `main`) y disparadores exclusivamente `schedule` (`cron: "17 10 * * *"`) y `workflow_dispatch` (sin `pull_request` ni `pull_request_target`, líneas 15-18, 32).
     - `tailscale/github-action` está fijada por SHA de 40 caracteres (`064b10558093f38325e838ddea35486bdc6b1d5c # v4.4.0`, línea 54) usando `oauth-client-id: ${{ secrets.TS_OAUTH_CLIENT_ID }}`, `audience: ${{ secrets.TS_AUDIENCE }}` y `tags: tag:ci` (sin `authkey`, `oauth-secret` ni `TAILSCALE_AUTHKEY`). Ver H-2 sobre el uso de etiquetas mutables `@v6`/`@v7` en las acciones oficiales `actions/*`.
     - Principio de mínimo privilegio en `secrets.*`: se retiran `TAILSCALE_AUTHKEY`, `SDD_TEST_AGENT_BASIC_EMAIL` y `SDD_TEST_AGENT_BASIC_PASSWORD`; los únicos secretos recibidos son `BACKEND_URL`, `SDD_TEST_TENANT_ID`, `SDD_TEST_EMAIL`, `SDD_TEST_PASSWORD` (vía `env:` del job, líneas 41-44) y `TS_OAUTH_CLIENT_ID`, `TS_AUDIENCE` (vía `with:`, líneas 56-57).
     - Inspección de todas las sondas en `tests/api/` (`_client.mjs`, `api-core.api.test.mjs`, `arnes-de-pruebas.api.test.mjs`, `master-domains-svc.api.test.mjs`): **ninguna** referencia `SDD_TEST_AGENT_BASIC_*` ni `TAILSCALE_AUTHKEY` (solo usan `BACKEND_URL`, `BACKEND_CA_FILE`, `SDD_TEST_EMAIL` y `SDD_TEST_PASSWORD`; `SDD_TEST_TENANT_ID` se conserva conforme a `HAR-005` RF-2/CA-2).
     - **Sin interpolación `${{ secrets.* }}` en bloques `run:`**: `Resolver hanoit` (líneas 60-75) lee `process.env.BACKEND_URL` y `process.env.BACKEND_HOST_IP` desde `env:`, valida IP (`net.isIP(ip)`) y URL `https:` con hostname `/^[a-z0-9.-]+$/i`, captura errores sin imprimir valores del secreto y escribe `/etc/hosts` con `> /dev/null`.
5. **Revisión manual web**:
   - **Ejecutado** sobre el diff: sin archivos modificados en `master/js/`, `master/jade/`, `server/` ni `docs/ui/`. **0 usos** de `ng-bind-html`, `$sce`, `localStorage`/`sessionStorage`, redirecciones externas, exportaciones CSV/XLSX ni `console.log` con datos.
6. **Complejidad, duplicación, manejo de errores, pruebas y alcance**:
   - `tests/tools/arnes.test.mjs`: `22/22` pruebas pasan en sandbox (`[HAR-005 CA-1]` en líneas 186-194, `[HAR-005 CA-2]` en líneas 196-202 y ajuste `[HAR-004 CA-3]` en líneas 171-184). Aserciones reales, **0** `coverage ignore` / `istanbul ignore` / `c8 ignore` / `fit` / `xit` / `.only` / `.skip`, sin duplicación problemática (ver observación menor H-1).
   - Alcance cerrado: los 6 archivos del diff coinciden con la §3 de `HAR-005` (`HAR-002` solo §11; `HAR-004` solo cabecera `#105` y §11; `api-probes.yml`; `arnes.test.mjs`; `HAR-005` y su carpeta `evidencia/HAR-005/`). `validate-harness.mjs`, `specs.mjs lint HAR-005`, `lint --all`, `trace`, `lint-ui` y `legacy-scan` pasan con `exit 0`.

### Criterios de aceptación (`HAR-005`)
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `.github/workflows/api-probes.yml:20-21,32-36,52-58`: `tailscale/github-action@064b10558093f38325e838ddea35486bdc6b1d5c # v4.4.0` con `oauth-client-id: ${{ secrets.TS_OAUTH_CLIENT_ID }}`, `audience: ${{ secrets.TS_AUDIENCE }}`, `tags: tag:ci`; `permissions` del job `contents: read` + `id-token: write` (sin `id-token` a nivel de workflow); sin `authkey`, `oauth-secret` ni `TAILSCALE_AUTHKEY`. `node --test tests/tools/arnes.test.mjs` (`[HAR-005 CA-1]` en `tests/tools/arnes.test.mjs:186-194` y `[HAR-004 CA-3]` ajustado en `171-184`) → **22/22 pass**. Ver observación menor H-1. |
| CA-2 | Cumple | `.github/workflows/api-probes.yml:41-44,56-57,78-82`: únicos `secrets.*` son `BACKEND_URL`, `SDD_TEST_TENANT_ID`, `SDD_TEST_EMAIL`, `SDD_TEST_PASSWORD`, `TS_OAUTH_CLIENT_ID` y `TS_AUDIENCE`; retirados `SDD_TEST_AGENT_BASIC_*` (verificado en los 4 archivos de `tests/api/` que ninguna sonda los usa); `uses: actions/upload-artifact@v7`. `node --test tests/tools/arnes.test.mjs` (`[HAR-005 CA-2]` en `tests/tools/arnes.test.mjs:196-202`) → **22/22 pass**. |
| CA-3 | No verificado (diferido tras el merge) | El environment `test` solo admite `main`, por lo que `gh workflow run api-probes.yml` con OIDC y `tag:ci` solo puede probarse después del merge en `main`. Mitigado parcialmente por verificación externa `npm run test:api (persona, Windows, por Tailscale, 2026-12-10) -> 6/6`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Baja | Precisión de prueba (`CA-1` / `id-token: write` solo en el job) | `tests/tools/arnes.test.mjs:192` | Revisar `assert.match(wf, /permissions:\s*\n\s*contents: read\s*\n\s*id-token: write/, 'id-token: write solo en el job')`: el patrón no exige indentación de job (`4` espacios) ni comprueba que el bloque superior `permissions:` (líneas 20-21) no incluya `id-token: write`. | El workflow actual sí cumple el menor privilegio (`id-token: write` está solo en `jobs.probes`), pero la prueba automática no detectaría si alguien moviera el permiso al nivel global del workflow. |
| H-2 | Baja | Supply-chain / pinning de acciones oficiales en job con `id-token: write` | `.github/workflows/api-probes.yml:46,47,78` | Lectura directa: `actions/checkout@v6`, `actions/setup-node@v6` y `actions/upload-artifact@v7` usan etiquetas mayores mutables en vez de SHA de 40 caracteres, mientras `tailscale/github-action` sí está fijada por SHA (`064b1055…`). | Sigue la convención actual del repositorio (`ci.yml`, `security.yml`, `pr-conventions.yml`) y cumple literalmente `HAR-005` CA-2 (`actions/upload-artifact@v7`), aunque mantiene una exposición residual menor frente a compromiso de etiquetas en acciones con acceso al entorno `test`. |

## Comandos ejecutados (literal)
```
git status --short -> exit 0 (vacío al inicio y al cierre)
git diff main...HEAD --stat -> exit 0 (6 files changed, 163 insertions(+), 14 deletions(-))
npm run coverage:tools -> exit 0 (65 pass, 0 fail; all files: 99.27 % line, 93.91 % branch, 94.12 % funcs)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" -> exit 0 (N/A: el diff no contiene líneas ejecutables de código fuente.)
node --test tests/tools/arnes.test.mjs -> exit 0 (22 pass, 0 fail)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint HAR-005 -> exit 0 (PASS)
node tools/specs.mjs lint --all -> exit 0 (42 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs lint-ui -> exit 0 (Resultado: PASS)
node tools/specs.mjs legacy-scan -> exit 0 (Total 335; bloqueantes 0)
Test-Path node_modules/.bin/eslint -> exit 0 (False)
Get-Command gitleaks -ErrorAction SilentlyContinue -> exit 0 (sin salida; no instalado localmente)
$eslint = "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js"; node $eslint --version; $files = git diff --name-only --diff-filter=ACMR main...HEAD -- '*.js' '*.mjs' '*.cjs'; $rep = Join-Path $env:TEMP "har005-cs-eslint.json"; node $eslint -f json -o $rep $files; node tools/lint-diff.mjs --report $rep --base main; Remove-Item $rep -Force -ErrorAction SilentlyContinue -> exit 0 (v10.15.0; tests/tools/arnes.test.mjs; Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos)
node --input-type=module -e "<escaneo de 128 líneas añadidas en git diff main...HEAD (excluyendo evidencia/HAR-005/) y tests/tools/arnes.test.mjs>" -> exit 0 (0 secretos reales, 0 riesgos web, 0 coverage ignore/fit/xit/.only/.skip)
node -e "const net = require('node:net'); console.log('v4:', net.isIP('100.64.0.1'), 'v6:', net.isIP('fd7a:115c:a1e0::1'), 'zone:', net.isIP('fe80::1%eth0'), 'nl:', net.isIP('1.2.3.4\n'));" -> exit 0 (v4: 4 v6: 6 zone: 6 nl: 0)
```

### Verificación externa citada (no repetida fuera del sandbox)
- `node --test tests/tools/arnes.test.mjs -> exit 0 (22 pass, 0 fail; VM de la carpeta)`
- `node tools/specs.mjs lint HAR-005 -> PASS`
- `node tools/validate-harness.mjs . -> exit 0`
- `npm test (persona, Windows, 2026-12-10) -> 118 pass, 0 fail`
- `npm run test:api (persona, Windows, por Tailscale, 2026-12-10) -> 6/6`

## Limitaciones y no verificado
- **CI del PR `#114` (`db205fe0`) no verificado en este contexto**: falta comprobar y citar el estado en verde de los workflows `security` (`gitleaks` y `npm-audit` informativo), `ci` (`config` incl. validación YAML con PyYAML, `test-and-coverage` y `e2e`) y `pr-conventions` sobre `db205fe0` antes de aprobar/fusionar el PR.
- **Controles omitidos en sandbox por restricciones de red, navegador, puertos o binario**: `npm audit --audit-level=high` (raíz y `master/`), `gitleaks`, Karma (`coverage:unit`, `test:integration`), `test:server`/`coverage:server`, Playwright (`test:e2e`), `npx` y validación YAML vía Python/PyYAML no se ejecutaron en el sandbox (prohibido pedir `BypassSandbox`).
- **Correspondencia remota del SHA de `tailscale/github-action`**: sin acceso de red en sandbox no se pudo verificar con `git ls-remote` que `064b10558093f38325e838ddea35486bdc6b1d5c` corresponda al tag `v4.4.0` ni el comportamiento de `actions/upload-artifact@v7`.
- **CA-3 (ejecución en vivo de `.github/workflows/api-probes.yml` con identidad federada OIDC y `tag:ci`)**: solo verificable tras el merge en `main` (`environment: test`).
- **Lectura omitida**: no se leyeron `specs/fabrica-agentica/f1-arnes/evidencia/HAR-005/2026-12-10-implementador.md` ni `.env`, conforme a las instrucciones de independencia y seguridad operativa.
