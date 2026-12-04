# Informe implementador — HAR-004 — 2026-12-04

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `682df055` (rama `chore/104-main-y-sondas-tailscale`)
- Rama / worktree: `chore/104-main-y-sondas-tailscale`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: las pruebas `[HAR-004 CA-1..6]` se ejecutaron primero contra `682df055` y fallaron (7 en rojo); pasan tras el cambio.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `ci.yml`, `pr-conventions.yml`, `security.yml` con `branches: [main]`; `specs.mjs pr` imprime `--base main`; `github-flow.md` y `calidad-y-ci.md` sin `angularjs-main` (`tests/tools/arnes.test.mjs`, `tools/test/specs.test.mjs`) |
| CA-2 | Cumple | `docs/architecture/adr/0008-main-linea-angularjs.md` (Aceptado); ADR-0001 «Reemplazado por ADR-0008»; índice actualizado |
| CA-3 | Cumple (estructura); ejecución real en GitHub tras el merge | `api-probes.yml`: `environment: test`, diario 10:17 UTC y manual, sin `pull_request`, `tailscale/github-action@v3` con `secrets.TAILSCALE_AUTHKEY` y `tag:ci`, `hanoit` → `vars.BACKEND_HOST_IP`, `BACKEND_CA_FILE: config/certs/backend-public.pem`, `concurrency` |
| CA-4 | Cumple | `config/certs/backend-public.pem`: un certificado, sin clave privada, `CN=hanoit`, SAN `hanoit`/`localhost`/`127.0.0.1`/`100.116.10.19`, vence 2027-12-04; huella SHA-256 `6D:66:AD:…:E4:1B` en `config/certs/README.md`; `.env.example` lo usa por defecto y explica Tailscale |
| CA-5 | Cumple | `tools/check-env.mjs` (`npm run check:env`): comillas sin cerrar, `#` sin comillas, claves que faltan (salvo las marcadas `[opcional]` en la plantilla); nunca imprime valores (`tools/test/check-env.test.mjs`). Sobre el `.env` real de la persona: «✔ .env correcto» |
| CA-6 | Cumple | `lint` resuelve dependencias `HAR-*` con `findSpecFile`: `lint HAR-004` PASS |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs" -> exit 0 (112 pass, 0 fail; VM de la carpeta)
npm run coverage:tools -> exit 0 (all files 99,26 %; check-env.mjs 100 %; specs.mjs 99,86 %)
npx -y eslint@10.15.0 tools tests/tools -> exit 0
node tools/validate-harness.mjs . -> exit 0
node tools/specs.mjs lint HAR-004 -> PASS; lint --all -> 41 specs
node tools/check-env.mjs (sobre el .env de la persona) -> exit 0, sin valores impresos
npm run test:api (persona, Windows, por Tailscale, 2026-12-04) -> 6/6
```

## Limitaciones y no verificado
- CA-3 en GitHub: la primera ejecución real del job (`gh workflow run api-probes.yml`) se hace tras el merge, con los *secrets* del environment `test` completos.
- `npm test` en Windows: lo ejecuta la persona (verificación externa).
