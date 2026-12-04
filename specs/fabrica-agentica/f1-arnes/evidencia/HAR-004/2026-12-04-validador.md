# Informe validador — HAR-004 — 2026-12-04

- Agente / modelo efectivo: validador / Gemini Flash (tier `flash` de Antigravity)
- Commit evaluado: `c08afc5a`
- Rama / worktree: `chore/104-main-y-sondas-tailscale`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `git grep -l "angularjs-main"` muestra que solo permanece en `docs/architecture/adr/0001-github-flow-y-rama-base.md`, `docs/architecture/adr/0008-main-linea-angularjs.md`, specs y evidencias cerradas (`FND-001`–`FND-005`, `HAR-002`), la propia spec/evidencia `HAR-004` y las pruebas de CA-1 (`tests/tools/arnes.test.mjs:153-159`, `tools/test/specs.test.mjs:627-633`). `.github/workflows/{ci,pr-conventions,security}.yml` declaran `branches: [main]`; `docs/engineering/calidad-y-ci.md:33` y `docs/engineering/github-flow.md:3-4,19` usan `main`; `tools/specs.mjs:662` usa `--base main`. `node tools/specs.mjs pr HAR-004` imprime `--base main`. Pruebas `[HAR-004 CA-1]` en `tests/tools/arnes.test.mjs:153-159` y `tools/test/specs.test.mjs:627-633` pasan (54/54 en la ejecución parcial). |
| CA-2 | Cumple | `docs/architecture/adr/0008-main-linea-angularjs.md:3,5,11-12` está `**Aceptado**`, reemplaza a `ADR-0001` y documenta `archive/angular21` y `angular21-final`; `docs/architecture/adr/0001-github-flow-y-rama-base.md:3` dice `**Reemplazado por ADR-0008**`; `docs/architecture/adr/README.md:7,14` refleja ambos estados. Prueba `[HAR-004 CA-2]` en `tests/tools/arnes.test.mjs:161-169` pasa con aserciones directas sobre los tres archivos. |
| CA-3 | Cumple | `.github/workflows/api-probes.yml:12-15,29,33,48-62` declara `environment: test`, `schedule` (`cron: "17 10 * * *"`) y `workflow_dispatch` sin `pull_request`, `tailscale/github-action@v3` con `authkey: ${{ secrets.TAILSCALE_AUTHKEY }}` y `tags: tag:ci`, mapea el hostname de `BACKEND_URL` a `vars.BACKEND_HOST_IP` en `/etc/hosts` y fija `BACKEND_CA_FILE: config/certs/backend-public.pem`. Prueba `[HAR-004 CA-3]` en `tests/tools/arnes.test.mjs:171-182` pasa. Sonda en vivo verificada externamente por la persona por Tailscale (`npm run test:api` → `6/6`, 2026-12-04). |
| CA-4 | Cumple | Verificación directa con `node:crypto` (`X509Certificate`) sobre `config/certs/backend-public.pem`: 1 bloque `BEGIN CERTIFICATE`, sin `PRIVATE KEY`, `subject: 'CN=hanoit'`, `subjectAltName: 'DNS:hanoit, DNS:localhost, IP Address:127.0.0.1, IP Address:100.116.10.19'`, `validTo: 'Dec  4 18:52:44 2027 GMT'`, `fingerprint256: '6D:66:AD:A0:07:EB:7D:95:FB:AC:CD:A6:5A:5C:11:CF:DA:9D:2D:68:33:6F:30:0F:0D:5B:E7:AC:20:B9:E4:1B'`, idéntica a `config/certs/README.md:7`. `.env.example:8-10,18` usa `BACKEND_CA_FILE=config/certs/backend-public.pem` y explica la resolución de `hanoit` por Tailscale. Prueba `[HAR-004 CA-4]` en `tests/tools/arnes.test.mjs:184-195` pasa. |
| CA-5 | Cumple | `tools/check-env.mjs:16-71` y `package.json:46` (`"check:env": "node tools/check-env.mjs"`). Pruebas `[HAR-004 CA-5]` en `tools/test/check-env.test.mjs:18-44` ejercitan `parse`, `check` y `main` con clave ausente (`SDD_TEST_EMAIL`), comilla sin cerrar (`SDD_TEST_AGENT_BASIC_EMAIL`) y `#` sin comillas (`SDD_TEST_AGENT_BASIC_PASSWORD`), verificando exit `1`, presencia de las 3 claves y ausencia de valores en la salida, además de exit `0` con `.env` válido y exit `2` si falta un archivo. Verificado externamente por la persona en Windows sobre el `.env` real (`npm run check:env` → `exit 0`). |
| CA-6 | Cumple | `tools/specs.mjs:132-136` resuelve dependencias de cualquier iniciativa vía `findSpecFile(ctx.root, d)`. Prueba `[HAR-004 CA-6]` en `tools/test/specs.test.mjs:635-644` verifica `[PASS] dependencia HAR-002 existe` y `[FAIL] dependencia ZZZ-001 existe`. `node tools/specs.mjs lint HAR-004` pasa (`[PASS] dependencia HAR-002 existe`, `== Resultado: PASS`). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| — | — | Sin hallazgos bloqueantes ni observaciones de defecto. | — | — | Alcance verificado: los 20 archivos de `git diff main...HEAD --name-only` corresponden a §3 («Archivos autorizados») más la spec de `HAR-004`. Nota informativa fuera de los CA explícitos: `.env.example:37-38` añade `SDD_TEST_AGENT_STANDARD_EMAIL` y `SDD_TEST_AGENT_STANDARD_PASSWORD` dentro del archivo autorizado. |

## Comandos ejecutados (literal)
```
node --test tools/test/specs.test.mjs tools/test/check-env.test.mjs tests/tools/arnes.test.mjs -> exit 0 (54 pass, 0 fail)
node tools/specs.mjs lint HAR-004 -> exit 0 (PASS)
node tools/specs.mjs lint --all -> exit 0 (41 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs pr HAR-004 -> exit 0 (imprime gh pr create --draft --base main ...; .tmp/pr-HAR-004.md eliminado después)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
git diff main...HEAD --name-only -> exit 0 (20 archivos en §3 + spec HAR-004)
git grep -l "angularjs-main" -> exit 0 (solo ADR-0001, ADR-0008, specs/evidencias cerradas, HAR-004 y pruebas de CA-1)
node -e "const crypto = require('node:crypto'), fs = require('node:fs'); const pem = fs.readFileSync('config/certs/backend-public.pem', 'utf8'); const c = new crypto.X509Certificate(pem); console.log({ subject: c.subject, issuer: c.issuer, subjectAltName: c.subjectAltName, validTo: c.validTo, fingerprint256: c.fingerprint256 });" -> exit 0 (CN=hanoit, SHA-256 coincidente con config/certs/README.md)
```

## Limitaciones y no verificado
- No ejecutado en el sandbox (sin navegador, puertos, red ni herramientas externas), **cubierto por el CI en verde de `c08afc5a`** (`ci.yml`, `security.yml`, `pr-conventions.yml`) y **verificación externa de la persona en `c08afc5a`**:
  - Suite completa de herramientas y cobertura: `npm test` (`112/112` en Windows y VM Linux), `npm run coverage:tools` (`99,26 %` global; `check-env.mjs` `100 %`; `specs.mjs` `99,86 %` en VM Linux).
  - Lint: `npx -y eslint@10.15.0 tools tests/tools` (`exit 0` en VM Linux) y `ci / lint`.
  - Regresión AngularJS, servidor, E2E y seguridad: cubierto en `ci / test-and-coverage` (Karma unit/integration + `server` + `coverage:diff`), `ci / e2e` y `security / gitleaks` + `npm-audit` del commit `c08afc5a`.
  - Sondas API reales por Tailscale: verificado por la persona en Windows (`npm run test:api` → `6/6`, 2026-12-04) y `npm run check:env` (`exit 0`). La ejecución automática de `.github/workflows/api-probes.yml` en GitHub Actions depende de los secrets/variables del environment `test` y del horario diario (`10:17 UTC`) o disparo manual una vez fusionado a `main`.
- Sin interfaz ni maqueta (historia de arnés/CI).
