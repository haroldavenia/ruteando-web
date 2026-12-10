# Informe contendiente (verificación focalizada) — HAR-005 — 2026-12-10

- Agente / modelo efectivo: contendiente / Gemini Pro (subagente model: pro)
- Commit evaluado: `0ba42cfd`
- Rama / worktree: `chore/113-tailscale-identidad-federada`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

Veredicto focalizado: APROBADO

## Verificación focalizada 0ba42cfd

| Hallazgo | Severidad previa | Estado | Evidencia / prueba en `0ba42cfd` |
| --- | --- | --- | --- |
| #1 (`CA-3` invisible para `specs.mjs` al usar `(RNF-1)` y sin prueba `[HAR-005 CA-3]`) | Media | Cerrado | `specs/fabrica-agentica/f1-arnes/HAR-005-tailscale-identidad-federada.md:52,66` asigna `CA-3` a `(RF-1)` con caso `T-3` en §7 y `tests/tools/arnes.test.mjs:219-227` añade `[HAR-005 CA-3]`. `node tools/specs.mjs lint HAR-005` pasa con `3 criterios de aceptación`; `node tools/specs.mjs issue HAR-005` incluye `CA-1..CA-3`; `node tools/specs.mjs dod HAR-005` marca `[PASS]` en `[HAR-005 CA-3]` y `[FAIL] sección 10 con una fila por CA (faltan CA-1, CA-2, CA-3)`. Re-ejecución en `$env:TEMP`: con §10 rellenado solo con `CA-1` y `CA-2` (omitiendo `CA-3`), `dod()` falla (`faltan CA-3`); al añadir `CA-3`, `dod()` pasa (`true`). |
| #2 (Falsos verdes en `[HAR-005 CA-1]` y `[HAR-005 CA-2]`) | Media | Cerrado | `tests/tools/arnes.test.mjs:187-217`: `[HAR-005 CA-1]` divide `sinComentarios(wf)` por `^jobs:$`, rechaza `id-token` en cabecera, exige `^ {4}permissions:\n {6}contents: read\n {6}id-token: write$` bajo `jobs:` y cuenta una única aparición de `id-token`; `[HAR-005 CA-2]` filtra comentarios con `sinComentarios` y exige en toda línea con `/secrets/i` la forma `/^\s+[A-Za-z0-9_-]+: \$\{\{ secrets\.[A-Z0-9_]+ \}\}$/` más el conjunto exacto de 5 secretos. Re-ejecución de mutaciones previas en `$env:TEMP`: (2a) `id-token: write` en raíz y ausente del job → falla (`id-token no se concede a nivel de workflow`); (2b) `BACKEND_URL` literal + `# secrets.BACKEND_URL` + `secrets['ROGUE_SECRET']` + `secrets.rogue_lower` + interpolación en `run:` → falla (`uso de secrets no permitido en «EXTRA»`). |
| #3 (Credenciales `SDD_TEST_*` en `env:` de todo el job `probes`) | Baja | Cerrado | `.github/workflows/api-probes.yml:37-41,73-78`: se retira `SDD_TEST_TENANT_ID` (confirmado con `git grep -n "SDD_TEST_"` que ninguna sonda de `tests/api/` lo lee) y `SDD_TEST_EMAIL` / `SDD_TEST_PASSWORD` se mueven al `env:` exclusivo del paso `Sondas (falla si alguna no se ejecuta)` (`npm run test:api`). Verificado por `[HAR-005 CA-2]` (`tests/tools/arnes.test.mjs:211-215`). |

### Entradas nuevas sobre las correcciones de `#1..#3` (máximo 2)

1. **Observación (no bloquea) — Baja — `[HAR-005 CA-2]` (`sinComentarios` dentro de `run: |` en `tests/tools/arnes.test.mjs:187,206-210`)**:
   - **Cómo reproducir**: en `$env:TEMP`, insertar en el bloque multilínea `run: |` del paso `Resolver hanoit` una línea de comentario shell `# ${{ secrets.ROGUE_SECRET }} ${{ toJSON(secrets) }}` y ejecutar las aserciones de `[HAR-005 CA-2]`.
   - **Observado vs. esperado**: `sinComentarios` elimina toda línea que empiece por `^\s*#` aunque pertenezca a un escalar multilínea `run: |` (no es un comentario YAML; GitHub Actions evalúa `${{ ... }}` antes de pasar el script a `bash`), por lo que la mutación devuelve `PASS` (falso verde) pese a interpolar secretos en `run:`.
   - **Impacto**: el archivo real `.github/workflows/api-probes.yml` no contiene `${{ ... }}` ni `secrets` en líneas `#` dentro de `run: |`, por lo que no hay exposición en `0ba42cfd` (solo brecha menor de regresión en la prueba).
2. **Observación (no bloquea) — Baja — `[HAR-005 CA-2]` (pasos posteriores a `Sondas` en `tests/tools/arnes.test.mjs:212-215`)**:
   - **Cómo reproducir**: en `$env:TEMP`, añadir `env:\n          SDD_TEST_EMAIL: ${{ secrets.SDD_TEST_EMAIL }}` al paso posterior `actions/upload-artifact@v7` y ejecutar las aserciones de `[HAR-005 CA-2]`.
   - **Observado vs. esperado**: la aserción comprueba `SDD_TEST_` únicamente en `codigo.slice(0, paso)` (antes de `- name: Sondas`) y la existencia del bloque `env:` + `run:` en `Sondas`, sin impedir que `SDD_TEST_*` reaparezca en un paso posterior; la mutación devuelve `PASS` (falso verde).
   - **Impacto**: el archivo real `.github/workflows/api-probes.yml:79-83` no pasa `env:` ni `SDD_TEST_*` a `actions/upload-artifact@v7`, por lo que `#3` queda resuelto en el workflow (solo brecha menor de regresión en la prueba).

## Comandos ejecutados (literal)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git status --short; node -v -> exit 0 (chore/113-tailscale-identidad-federada @ 0ba42cfd01ebd8f7ac72d95f67787c4e9e8a4f1b; working tree limpio; v24.22.3)
git show --stat 0ba42cfd -> exit 0 (7 files changed, 252 insertions(+), 21 deletions(-))
node --test tests/tools/arnes.test.mjs -> exit 0 (tests 23, pass 23, fail 0, skipped 0; incluye [HAR-005 CA-1], [HAR-005 CA-2], [HAR-005 CA-3])
node tools/specs.mjs lint HAR-005 -> exit 0 (PASS: 2 requisitos funcionales, 3 criterios de aceptación, CA-1..CA-3 con formato Dado…Entonces y caso en §7)
node tools/specs.mjs issue HAR-005 -> exit 0 (cuerpo generado lista CA-1 (RF-1), CA-2 (RF-2) y CA-3 (RF-1))
node tools/specs.mjs dod HAR-005 -> exit 1 ([PASS] CA-1..CA-3 con prueba ejecutable etiquetada; [FAIL] sección 10 con una fila por CA (faltan CA-1, CA-2, CA-3))
git grep -n -i "TAILSCALE_AUTHKEY\|authkey\|id-token" .github/workflows/ -> exit 0 (solo api-probes.yml:33,36 con id-token: write; 0 usos de TAILSCALE_AUTHKEY/authkey)
git grep -n "SDD_TEST_" -> exit 0 (tests/api/ solo usa SDD_TEST_EMAIL y SDD_TEST_PASSWORD; ninguna sonda usa SDD_TEST_TENANT_ID)
node $script $repoRoot $tmpDir (script temporal en $env:TEMP, borrado tras ejecutar) -> exit 0 (REPRO_1A_DOD_PASSED: false [faltan CA-3], REPRO_1B_DOD_PASSED: true, BASELINE_WF_CHECKS: PASS, REPRO_2A_CA1: FAIL, REPRO_2B_CA2: FAIL, NEW_1_CA2_RUN_HASH_SECRET: PASS, NEW_2_CA2_POST_STEP_SDD_TEST: PASS; git status --short limpio tras borrar)
```

## Limitaciones y no verificado
- **Misma familia de modelo**: Limitación aceptada: misma familia Gemini por costo (D7). Sesión principal en `Gemini 4 Carbon` y contendiente en `Gemini Pro (subagente model: pro)`.
- **Verificación externa citada (adenda de `2026-12-10-implementador.md`, no repetida en sandbox)**: `node tools/specs.mjs lint --all -> 42 specs: todas cumplen` (VM de la carpeta sobre `0ba42cfd`; `node --test tests/tools/arnes.test.mjs` y `node tools/specs.mjs lint HAR-005` sí se re-ejecutaron en sandbox con idéntico resultado `23 pass` y `PASS`).
- **Pendientes fuera del sandbox y posmerge (`CA-3`)**: siguen sin poder verificarse offline la sintaxis YAML por parser completo (`ci / config`), la equivalencia remota en GitHub del SHA `064b10558093f38325e838ddea35486bdc6b1d5c` con `v4.4.0`, el canje OIDC real con Tailscale tras el merge (`gh workflow run api-probes.yml` con nodo `tag:ci` y 6/6 sondas en `main`), la ejecución de `actions/upload-artifact@v7`, la restricción del environment `test` a `main` en GitHub Settings y el borrado manual posterior de `TAILSCALE_AUTHKEY` y `SDD_TEST_TENANT_ID`.
