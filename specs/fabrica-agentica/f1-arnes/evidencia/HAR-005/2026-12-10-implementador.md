# Informe implementador — HAR-005 — 2026-12-10

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: `dd41974b` (sobre `cf00f5b1`)
- Rama / worktree: `chore/113-tailscale-identidad-federada`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: `[HAR-005 CA-1]` y `[HAR-005 CA-2]` se escribieron junto al cambio del workflow; `[HAR-004 CA-3]` se ajustó porque exigía la versión `v3` y `TAILSCALE_AUTHKEY`, que HAR-005 retira.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `api-probes.yml`: `tailscale/github-action@064b10558093f38325e838ddea35486bdc6b1d5c # v4.4.0` (SHA comprobado con `git ls-remote --tags https://github.com/tailscale/github-action`: `refs/tags/v4` y `v4.4.0` → `064b1055…`), `oauth-client-id: secrets.TS_OAUTH_CLIENT_ID`, `audience: secrets.TS_AUDIENCE`, `tags: tag:ci`; `permissions` del job `contents: read` + `id-token: write`; sin `authkey`, `oauth-secret` ni `TAILSCALE_AUTHKEY` (`tests/tools/arnes.test.mjs`) |
| CA-2 | Cumple | `secrets.*` del workflow: `BACKEND_URL`, `SDD_TEST_TENANT_ID`, `SDD_TEST_EMAIL`, `SDD_TEST_PASSWORD`, `TS_OAUTH_CLIENT_ID`, `TS_AUDIENCE`; se retiran `SDD_TEST_AGENT_BASIC_*` (ninguna sonda de `tests/api` los usa); `actions/upload-artifact@v7` (`refs/tags/v7` → `cf430e03…`, `runs.using: node24`, `archive` por defecto) |
| CA-3 | Pendiente (tras el merge) | El environment `test` solo admite `main`: la identidad federada solo se prueba con `gh workflow run api-probes.yml` después de fusionar |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
node --test tests/tools/arnes.test.mjs -> exit 0 (22 pass, 0 fail; VM de la carpeta)
node tools/specs.mjs lint HAR-005 -> PASS
node tools/validate-harness.mjs . -> exit 0
npm test (persona, Windows, 2026-12-10) -> 118 pass, 0 fail
npm run test:api (persona, Windows, por Tailscale, 2026-12-10, tras dejar una sola entrada hanoit en hosts) -> 6/6
```

## Limitaciones y no verificado
- CA-3: ejecución real con identidad federada tras el merge; `TAILSCALE_AUTHKEY` se conserva hasta entonces.
- La configuración de Tailscale (credencial federada, sujeto `repo:haroldavenia/ruteando-web:environment:test`, alcance Auth Keys, `tag:ci`) la hizo la persona en la consola; no es verificable desde el repositorio.

## Adenda — correcciones del ciclo 1 (D1), 2026-12-10

Sobre `db205fe0`, en respuesta a `2026-12-10-2-contendiente.md` (#1 y #2 Media, #3 Baja), `2026-12-10-1-validador.md` (#1 Baja) y `2026-12-10-3-calidad-seguridad.md` (H-1 Baja; H-2 queda fuera de alcance, §9).

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| Contendiente #1 (CA-3 invisible para el arnés) | CA-3 remite a RF-1; `lint HAR-005` ya cuenta 3 CA; prueba `[HAR-005 CA-3]` (ningún workflow con `TAILSCALE_AUTHKEY`/`authkey`; `environment: test`, sin `pull_request` ni `push`) | `tests/tools/arnes.test.mjs` |
| Contendiente #2, validador #1, calidad-seguridad H-1 (falsos verdes) | CA-1: `id-token` fuera de la cabecera del workflow, una sola vez y en `permissions` del job (con indentación); CA-2: toda línea con `secrets` (sin comentarios) debe ser `clave: ${{ secrets.NOMBRE }}` — rechaza corchetes, minúsculas, `toJSON(secrets)` e interpolación en `run:` | `tests/tools/arnes.test.mjs` |
| Contendiente #3 (credenciales en todo el job) | `SDD_TEST_EMAIL`/`SDD_TEST_PASSWORD` solo en el `env` del paso `npm run test:api`; `SDD_TEST_TENANT_ID` retirado (ninguna sonda lo lee) | `[HAR-005 CA-2]` |

```
node --test tests/tools/arnes.test.mjs -> exit 0 (23 pass, 0 fail; VM de la carpeta)
node tools/specs.mjs lint HAR-005 -> PASS (3 criterios de aceptación)
node tools/specs.mjs lint --all -> 42 specs: todas cumplen
```
