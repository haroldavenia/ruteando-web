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

## Adenda 2026-12-04 · correcciones del ciclo 1 de revisión (D3, D4)

Revisiones con Gemini 4 Carbon: validador PASS, calidad-seguridad PASS (3 Baja), contendiente PASS WITH GAPS (3 Media, 2 Baja). TDD: 5 pruebas en rojo con `c08afc5a`, verdes tras el cambio.

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| Contendiente 1, calidad H-3 (BOM; `#` al inicio del valor) | `parse` detecta BOM (error) y cualquier `#` en un valor sin comillas | CA-5 «BOM inicial, valor que empieza por #…» |
| Contendiente 2 (fragmentos de token impresos; multilínea con `=`) | Solo se nombran claves `MAYÚSCULAS_Y_GUIONES`; el resto se cuenta sin mostrar; multilínea válida si la cierra una línea que no es otra asignación con comillas | CA-5 «no imprime fragmentos…» |
| Contendiente 3 (HAR-* invisibles para `next`, `context`, `issue`, `lint --all`) | `allSpecs`; `lint --all` incluye las specs abiertas de otras iniciativas (D4) | CA-6 «next, context, issue y lint --all…» |
| Contendiente 4, calidad H-1 (`/etc/hosts` sin validar) | `net.isIP` y URL https con nombre antes de escribir; errores sin valores | CA-3 |
| Calidad H-2 (acción por etiqueta) | `tailscale/github-action@6cae46e2… # v3` | CA-3 |
| Contendiente 5 (guías con ADR-0001) | AGENTS.md, regla `github-flow`, `iniciar-historia`, plantilla de PR y `docs/plan` remiten a ADR-0008 | CA-1 «las guías y plantillas remiten a ADR-0008» |

Resultados (VM de la carpeta): 116/116; `coverage:tools` OK; ESLint 0; `validate-harness` OK. `lint --all` pasa cuando la persona marque HAR-001 y HAR-003 como Hecha (D4).

Verificación externa (Harold Avenia, Windows, sobre `b6069ec5`): `npm test` 116/116; `check:env` correcto; HAR-001 y HAR-003 firmadas como Hecha (D4); `lint --all` 42 specs.

Verificación focalizada (Gemini 4 Carbon): solo el contendiente (~2,5 min, sin peticiones de salir del sandbox): hallazgos 1–3 cerrados, veredicto focalizado APROBADO.
