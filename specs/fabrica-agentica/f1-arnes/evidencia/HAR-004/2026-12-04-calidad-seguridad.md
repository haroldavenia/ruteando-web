# Informe calidad-seguridad — HAR-004 — 2026-12-04

- Agente / modelo efectivo: calidad-seguridad / subagente pro (Antigravity / Gemini)
- Commit evaluado: `c08afc5a`
- Rama / worktree: `chore/104-main-y-sondas-tailscale`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS

Sin hallazgos de severidad Crítica, Alta ni Media. Todos los controles ejecutables en sandbox pasan (cobertura del diff **100 %**, 77/77 líneas; cobertura de herramientas **99.26 %** líneas; `tools/check-env.mjs` **100.00 %**; `tools/specs.mjs` **99.86 %**), los controles dependientes de navegador/puertos/red quedan cubiertos por el **CI en verde sobre `c08afc5a`** y la **verificación externa** citada, y la auditoría manual de seguridad sobre `.github/workflows/api-probes.yml`, `tools/check-env.mjs`, `.env.example` y `config/certs/backend-public.pem` deja únicamente 3 observaciones menores de endurecimiento (`Baja`).

## Resultado por criterio

### Controles de calidad y seguridad
1. **Cobertura (diff, por archivo y global por separado)**:
   - **Cobertura del diff (`main...HEAD`)**: Ejecutado `node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$"` → **exit 0**: **100 % (77/77 líneas)** — umbral 90 % → **PASA** (`tools/check-env.mjs` 73/73, `tools/specs.mjs` 4/4).
   - **Cobertura por archivo (`tools/cov-files.mjs`)**: Ejecutado `node tools/cov-files.mjs --lcov coverage/tools/lcov.info tools/check-env.mjs tools/specs.mjs` → **exit 0** (`tools/check-env.mjs` líneas 73/73 **100.0 % OK**; `tools/specs.mjs` líneas 707/708 **99.8 % OK**; la única línea sin cubrir es la `202` preexistente de `closing()`).
   - **Cobertura global de herramientas (`npm run coverage:tools`)**: Ejecutado → **exit 0** (62/62 pruebas): **99.26 % líneas**, **93.85 % ramas**, **93.90 % funciones** (`tools/check-env.mjs` 100.00 % líneas / 96.30 % ramas / 92.86 % funciones; `tools/specs.mjs` 99.86 % líneas / 92.55 % ramas / 98.06 % funciones). Coincide con la **verificación externa en VM Linux** (`all files 99,26 %; check-env.mjs 100 %; specs.mjs 99,86 %`).
   - **Cobertura Karma (`coverage:unit`, `test:integration`), servidor (`coverage:server`) y E2E (`test:e2e`)**: No ejecutado en sandbox: Karma/Playwright requieren navegador y `test:server` abre puertos bloqueados por el sandbox (`EACCES`). Cubierto por el **CI en verde sobre `c08afc5a`** (`ci.yml`); además el diff no modifica archivos en `master/js/`, `master/jade/` ni `server/`.
2. **ESLint 10.15.0 + `tools/lint-diff.mjs`**:
   - No ejecutado en sandbox: `node_modules/.bin/eslint` no está instalado localmente (`Test-Path node_modules/.bin/eslint -> False`) y `npx` requiere descarga por red (bloqueada en sandbox).
   - Cubierto citando el **CI en verde sobre `c08afc5a`** (`ci / lint`) y la **verificación externa en VM Linux** (`npx -y eslint@10.15.0 tools tests/tools -> exit 0`, 0 problemas en líneas cambiadas ni heredados).
3. **`npm audit --audit-level=high` (raíz y `master/`)**:
   - No ejecutado en sandbox: requiere red (prohibido pedir `BypassSandbox`).
   - Cubierto citando el **CI en verde sobre `c08afc5a`** (`security / npm-audit`, informativo conforme a `docs/engineering/calidad-y-ci.md:17` y `HAR-002` D4). El diff no añade ni modifica dependencias en `package.json` (solo añade el script `"check:env"` en `package.json:46`).
4. **Secretos en el diff (`gitleaks` + revisión manual)**:
   - `gitleaks`: No ejecutado en sandbox: binario `gitleaks` no instalado localmente (`Get-Command gitleaks` sin resultado). Cubierto citando el **CI en verde sobre `c08afc5a`** (`security / gitleaks`).
   - **Revisión manual del diff completo (`git diff main...HEAD`, excluyendo `2026-12-04-implementador.md`; 420 líneas añadidas)**:
     - Cero secretos, tokens, contraseñas, `X-Api-Key`, `TAILSCALE_AUTHKEY`, `client_secret` ni valores de `.env`.
     - **`.github/workflows/api-probes.yml`**: declara `permissions: contents: read` (líneas 17-18), `environment: test` (línea 29), disparadores exclusivamente `schedule` (`cron: "17 10 * * *"`) y `workflow_dispatch` sin `pull_request` ni `pull_request_target` (líneas 12-15), `npm ci --ignore-scripts` (línea 46), `uses: tailscale/github-action@v3` con `authkey: ${{ secrets.TAILSCALE_AUTHKEY }}` y `tags: tag:ci` (líneas 48-51). Los secretos se inyectan únicamente por `env:` o `with:` — **sin interpolación `${{ secrets.* }}` en bloques `run:`**. Usa `BACKEND_CA_FILE: config/certs/backend-public.pem` (línea 33) y mapea `host` con `vars.BACKEND_HOST_IP` y `> /dev/null` (líneas 53-62; ver observaciones menores H-1 y H-2).
     - **`tools/check-env.mjs` y `.env.example`**: `.env.example` (líneas 1-52) solo incluye valores por defecto no sensibles (`PORT=3000`, `BACKEND_URL=https://hanoit:8000`, timeouts y `BACKEND_CA_FILE=config/certs/backend-public.pem`) y deja vacías las cuentas de prueba. `tools/check-env.mjs` (líneas 1-73) no almacena en `entry` ni imprime valores en `stdout` ni `stderr` (probado en memoria con líneas sin `=`, sintaxis inválida, comillas simples/dobles/backticks sin cerrar, `#` sin comillas y archivos ausentes: solo emite nombres de clave `m[1]` y mensajes fijos; ver observación menor H-3).
     - **`config/certs/backend-public.pem`**: verificado criptográficamente con `node:crypto` (`X509Certificate`): único certificado público (`-----BEGIN CERTIFICATE-----` = 1, `PRIVATE KEY` = false), `subject: 'CN=hanoit'`, `issuer: 'CN=hanoit'` (autofirmado válido, `selfVerified: true`), `subjectAltName: 'DNS:hanoit, DNS:localhost, IP Address:127.0.0.1, IP Address:100.116.10.19'`, vigencia `Dec  4 18:52:44 2026 GMT` a `Dec  4 18:52:44 2027 GMT`, clave pública RSA de 3072 bits (`publicExponent: 65537n`), `keyUsage: ['1.3.6.1.5.5.7.3.1']`, `ca: false`, y huella SHA-256 `6D:66:AD:A0:07:EB:7D:95:FB:AC:CD:A6:5A:5C:11:CF:DA:9D:2D:68:33:6F:30:0F:0D:5B:E7:AC:20:B9:E4:1B` idéntica a `config/certs/README.md:7`.
5. **Revisión manual web**:
   - Sin archivos funcionales modificados en `master/js/`, `master/jade/` ni `server/`. Escaneo manual y automático de las 420 líneas añadidas del diff: cero usos de `ng-bind-html`, `$sce`, `localStorage`, redirecciones externas, exportaciones CSV/XLSX ni `console.log` con datos (el único `console.log` añadido está en `.github/workflows/api-probes.yml:61` para imprimir el `.hostname` hacia la variable local `host`).
6. **Complejidad, duplicación, manejo de errores, pruebas y alcance**:
   - `tools/check-env.mjs` (73 líneas) presenta funciones cortas y claras (`parse`, `check`, `main`), sin dependencias ni duplicación; `tools/specs.mjs` cambia 4 líneas ejecutables (132-136 y 662) sin deuda añadida.
   - Sin `istanbul ignore`, `node:coverage ignore`, `c8 ignore`, `fit`, `xit`, `fdescribe`, `xdescribe`, `.only` ni `.skip` en el diff ni en las pruebas. Todas las pruebas nuevas llevan etiqueta `[HAR-004 CA-1..6]` y aserciones reales (`tests/tools/arnes.test.mjs:153-195`, `tools/test/check-env.test.mjs:18-44`, `tools/test/specs.test.mjs:627-645`).
   - En sandbox, `node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs"` pasa **107/112** y falla únicamente en los 5 casos con socket local de `tests/tools/mock-api.test.mjs` (`connect EACCES 127.0.0.1:59331`); citado **verificado por la persona en Windows (`npm test -> 112/112, 0 fallos`)** y **verificación externa en VM Linux (`112/112, 0 fail`)**.
   - Alcance cerrado: los 20 archivos de `git diff --name-only main...HEAD` están autorizados en la sección 3 de la spec.

### Criterios de aceptación (`HAR-004`)
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `node --test tests/tools/arnes.test.mjs` (`[HAR-004 CA-1]` en `tests/tools/arnes.test.mjs:153-159`), `npm run coverage:tools` (`[HAR-004 CA-1]` en `tools/test/specs.test.mjs:627-633`, `tools/specs.mjs:662` con `--base main`) y `git grep -l "angularjs-main"` (solo en `ADR-0001`, `ADR-0008`, specs/evidencias cerradas, `HAR-004` y pruebas). Workflows `ci.yml`, `pr-conventions.yml`, `security.yml` con `branches: [main]`. |
| CA-2 | Cumple | `node --test tests/tools/arnes.test.mjs` (`[HAR-004 CA-2]` en `tests/tools/arnes.test.mjs:161-169`); `docs/architecture/adr/0008-main-linea-angularjs.md:3-5` (`Aceptado`, `Reemplaza a ADR-0001`), `0001-github-flow-y-rama-base.md:3` (`Reemplazado por ADR-0008`) y `docs/architecture/adr/README.md:7,14`. |
| CA-3 | Cumple | `node --test tests/tools/arnes.test.mjs` (`[HAR-004 CA-3]` en `tests/tools/arnes.test.mjs:171-182`); inspección de `.github/workflows/api-probes.yml:12-65` (`environment: test`, `schedule` + `workflow_dispatch` sin `pull_request`, `permissions: contents: read`, `tailscale/github-action@v3` con `secrets.TAILSCALE_AUTHKEY`, `vars.BACKEND_HOST_IP`, `BACKEND_CA_FILE: config/certs/backend-public.pem`, sin `${{ secrets.* }}` en `run:`). Sondas `npm run test:api` (`6/6`) verificadas por la persona en Windows por Tailscale (2026-12-04); ejecución del workflow en GitHub Actions diferida al merge en `main` (observaciones menores H-1, H-2). |
| CA-4 | Cumple | `node --test tests/tools/arnes.test.mjs` (`[HAR-004 CA-4]` en `tests/tools/arnes.test.mjs:184-195`); verificación criptográfica `node -e` con `X509Certificate` sobre `config/certs/backend-public.pem` (`CN=hanoit`, RSA 3072, autofirmado válido, sin clave privada, `fingerprint256` idéntica a `config/certs/README.md:7`) y `.env.example:8-18`. |
| CA-5 | Cumple | `npm run coverage:tools` (`[HAR-004 CA-5]` en `tools/test/check-env.test.mjs:18-44`, `tools/check-env.mjs:16-71` con **100.00 %** líneas), prueba directa de casos borde sin impresión de valores, y `npm run check:env -> exit 0` verificado por la persona en Windows (observación menor H-3). |
| CA-6 | Cumple | `npm run coverage:tools` (`[HAR-004 CA-6]` en `tools/test/specs.test.mjs:635-645`, `tools/specs.mjs:132-136` al **100 %** en diff), `node tools/specs.mjs lint HAR-004 -> PASS` y `node tools/specs.mjs lint --all -> 41 specs: todas cumplen`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H-1 | Baja | RNF-1 / Validación defensiva en `/etc/hosts` | `.github/workflows/api-probes.yml:57-62` | Revisión del bloque `run:`: solo comprueba `-z "${BACKEND_HOST_IP:-}"` sin validar formato IP (`net.isIP`) ni ausencia de saltos de línea/espacios antes de `echo "$BACKEND_HOST_IP $host" \| sudo tee -a /etc/hosts`. Además `new URL(process.env.BACKEND_URL)` (línea 61) carece de `try/catch` (si el secreto fuera inválido imprimiría `input` antes del enmascaramiento). | Mitigado porque `vars.BACKEND_HOST_IP` y `secrets.BACKEND_URL` residen en el `environment: test` (solo mantenedores en `main`) y el workflow no acepta `pull_request`; un error de carga escribiría texto inválido en `/etc/hosts` en vez de fallar en ese paso. |
| H-2 | Baja | RNF-1 / Supply-chain pinning de Actions | `.github/workflows/api-probes.yml:48` | Lectura directa: `uses: tailscale/github-action@v3` fija una etiqueta mayor mutable en vez de un SHA de commit de 40 caracteres (`# v3`). | Cumple literalmente `HAR-004` §6 y la convención del repo, pero deja exposición menor ante un compromiso del tag `@v3` en una Action de terceros con acceso a `TAILSCALE_AUTHKEY`. |
| H-3 | Baja | CA-5 (RF-5) / Caso borde de `#` inicial sin comillas | `tools/check-env.mjs:36` | Ejecutar `parse('HASH_START=#secret_start')` y `process.loadEnvFile` en Node 24: `parse()` marca `hash: false` por `!/^#/.test(raw)`, mientras `process.loadEnvFile` carga `HASH_START: ''` (trunca todo desde `#`). | Si una contraseña sin comillas empezara por `#`, `check:env` no avisaría del truncamiento (en sondas API lo detectaría `missing()` por valor en blanco; nunca expone valores). |

## Comandos ejecutados (literal)
```
git status --short -> exit 0 (solo 3 archivos previos de evidencia/HAR-002/ con M; árbol intacto)
git diff --name-only main...HEAD -> exit 0 (20 archivos, todos dentro de §3 de HAR-004)
git grep -l "angularjs-main" -> exit 0 (solo ADR-0001, ADR-0008, specs/evidencias cerradas, HAR-004 y pruebas)
npm run coverage:tools -> exit 0 (62/62 pass; all files 99.26 % líneas, 93.85 % ramas, 93.90 % funcs; check-env.mjs 100.00 %; specs.mjs 99.86 %)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --base main --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" -> exit 0 (100 % = 77/77 líneas: check-env.mjs 73/73, specs.mjs 4/4)
node tools/cov-files.mjs --lcov coverage/tools/lcov.info tools/check-env.mjs tools/specs.mjs -> exit 0 (check-env.mjs 73/73 100.0 % OK; specs.mjs 707/708 99.8 % OK)
node --test tests/tools/arnes.test.mjs -> exit 0 (19/19 pass, incl. [HAR-004 CA-1..4])
node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs" -> exit 1 en sandbox (107 pass, 5 fail por EACCES 127.0.0.1 en mock-api.test.mjs; 112/112 verificado en Windows y VM Linux)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint HAR-004 -> exit 0 (PASS)
node tools/specs.mjs lint --all -> exit 0 (41 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs lint-ui -> exit 0 (Resultado: PASS)
Test-Path node_modules/.bin/eslint -> exit 0 (False)
Get-Command gitleaks -ErrorAction SilentlyContinue -> exit 0 (sin salida; no instalado localmente)
node -e "<X509Certificate sobre config/certs/backend-public.pem>" -> exit 0 (CN=hanoit, RSA 3072, autofirmado válido, sin clave privada, fingerprint256 idéntico a README.md)
node --input-type=module - "<pruebas de borde sobre tools/check-env.mjs y process.loadEnvFile en memoria>" -> exit 0 (0 valores en stdout/stderr; reproducido HASH_START=#secret_start -> '' en Node 24)
node - "<escaneo de 420 líneas añadidas de git diff main...HEAD>" -> exit 0 (0 secretos, 0 coverage ignore, 0 fit/xit/.only/.skip, 0 riesgos web)
```

### CI y verificación externa citados (no repetidos fuera del sandbox)
- **CI en `c08afc5a`**: verde (`ci.yml`, `security.yml` incl. `npm-audit` y `gitleaks`, `pr-conventions.yml`).
- **Verificado por la persona en Windows**: `npm test` (`112/112`, 0 fallos), `npm run check:env` (`exit 0`, `✔ .env correcto` sin imprimir valores) y `npm run test:api` por Tailscale (`6/6`, 2026-12-04).
- **Verificación externa en VM Linux**: `node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs" -> exit 0 (112/112)`, `npm run coverage:tools -> exit 0 (99,26 %; check-env.mjs 100 %; specs.mjs 99,86 %)`, `npx -y eslint@10.15.0 tools tests/tools -> exit 0`, `node tools/validate-harness.mjs . -> exit 0`, `node tools/specs.mjs lint HAR-004 -> PASS` y `lint --all -> 41 specs`.

## Limitaciones y no verificado
- **Karma (`coverage:unit`, `test:integration`), `test:server`/`coverage:server`, Playwright E2E, ESLint vía `npx`, `npm audit` y `gitleaks` en sandbox**: No ejecutados dentro del sandbox por falta de navegador, bloqueo de puertos (`EACCES`), red o ausencia de binario `gitleaks`; cubiertos por el **CI en verde sobre `c08afc5a`** y la **verificación externa** citada.
- **Ejecución en vivo de `.github/workflows/api-probes.yml` en GitHub Actions**: No ejecutable en sandbox y solo disponible tras fusionar en `main` (`environment: test` y `schedule` en la rama por defecto); mitigado por `npm run test:api -> 6/6` verificado por la persona por Tailscale sobre Windows.
- **Lectura de `2026-12-04-implementador.md` y `.env`**: Omitidos deliberadamente para preservar independencia y seguridad operativa.
