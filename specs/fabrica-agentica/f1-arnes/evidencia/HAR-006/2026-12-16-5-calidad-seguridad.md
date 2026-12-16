# Informe calidad-seguridad (verificación focalizada) — HAR-006 — 2026-12-16

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `b123336f`
- Rama / worktree: `chore/134-mejoras-backend-vinculadas`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

## Verificación focalizada `b123336f`

| # | Severidad | Hallazgo previo | Estado en `b123336f` | Evidencia / verificación |
| --- | --- | --- | --- | --- |
| 1 | Alta | `setEstado` rompe `## 11` y `## 12` al insertar `Estado → Lista\|Hecha`, y fila `Estado → Hecha` desplazada a `## 12` en `ACC-005-rbac-nav.md:241` | Cerrado | `tools/specs.mjs:496-514`: `setEstado` localiza `## 5. Registro de decisiones` (para `BCK`) o `## 11. Registro de decisiones y cambios de alcance` (para historias), acota hasta el siguiente `\n## `, respeta `eol` (`\r\n`/`\n`) e inserta la fila al final del registro antes de `## 12`. Verificado en proceso sobre copia de `specs/_templates/spec-historia.md` tras 2 transiciones (`Lista` → `Hecha`) con `checkMejoras` en `PASS` (`H1_OK`); `git diff main...HEAD -- specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md` confirma que `\| 2026-12-16 \| Estado → Hecha \|` pasó de `§12` a `§11` (`ACC-005-rbac-nav.md:229`). Cubierto también por `[HAR-006 CA-4]` (`tools/test/specs.test.mjs:884-904`). |
| 2 | Media | RNF-2: `lintBackend` no bloqueaba `Archivos autorizados`, `next()` ofrecía `BCK` en `Lista`, `lint` aceptaba `AJU` en `Lista` con `BCK` pendiente y exclusión explícita solo en la regla | Cerrado | `tools/specs.mjs:180-183` (`lintBackend` rechaza marcadores de plantilla y cualquier `Archivos autorizados`), `254-256` (`lint` de `AJU` fuera de `Borrador`/`Descartada` exige `Estado del backend === 'Entregada'`), `485-487` (`next()` excluye `BCK-*` y exige `Entregada` para `BCK-*` en `deps`). `.agents/agents/implementador.md:32`, `.agents/skills/entregar-historia/SKILL.md:18` y `.agents/rules/mejoras-backend.md:11` prohíben explícitamente implementar `BCK`. Verificado en proceso (`H2_OK`): `BCK-001` con `**Archivos autorizados**` falla `lint` (`sin «Archivos autorizados»`), `next()` la omite y `AJU-001` en `Lista` con `BCK-001` en `Propuesta` falla `lint` y `next()`. Cubierto por `[HAR-006 CA-3]` (`tools/test/specs.test.mjs:847-872`). |
| 3 | Media | `checkMejoras` aceptaba prosa libre o tabla vacía sin `Ninguna`, y contradicción entre paso 6 (`entregar-historia`) y paso 7 (`dod`) | Cerrado | `tools/specs.mjs:152-162,263-288` (`mejorasRows` y `checkMejoras`): exige «Ninguna» sin filas ni viñetas, o tabla con `^BCK-\d{3}$` en la primera columna, existente y con la historia como `Historia de origen`; rechaza prosa libre, tabla vacía, viñetas, `BCK` en otra columna o subcadenas (`BCK-0010`) y `BCK` ajena (`H3_OK`, 6 casos inválidos en `FAIL`; `dod ACC-005` mantiene `FAIL` esperado con `4 filas sin BCK` hasta el cierre de F1). La decisión **D2** resuelve la contradicción del flujo: `.agents/skills/entregar-historia/SKILL.md:18`, `.agents/rules/mejoras-backend.md:8,10`, `.agents/agents/orquestador.md:50`, `.agents/skills/cerrar-fase/SKILL.md:11`, `specs/_templates/spec-historia.md:90` y `specs/migracion-api-v1/README.md:83` establecen que cada historia crea sus `BCK` en `Borrador` al cerrarse en `f<N>x-mejoras-backend/`. |
| 4 | Baja | Duplicación en `specById`, `dodBackend` sin validar `cas.length > 0` en `Entregada` y falta de prueba `trace --fase <fase>x-mejoras-backend` | Cerrado | `tools/specs.mjs:147-149` (`specById` delega en `resolveSpec`), `407-426` (`dodBackend` exige spec fuera de `Borrador`, `cas.length > 0`, números únicos y sondas en `tests/api/` sin `.only`/`.skip`/`fit`/`xit`). `tools/test/specs.test.mjs:873-904` (`[HAR-006 CA-3]` y `[HAR-006 CA-4]`) prueba `dodBackend` y `trace(ctx, { fase: 'f0-fundaciones' })` detectando `BCK-001 sin cerrar` en `f0x-mejoras-backend` (verificado además en proceso: `H4_OK`). |

### Controles focalizados y entradas nuevas (máx. 2)
- **`npm test`**: `exit 0` (`141/141` pass, `0` fail, `0` skipped, `12` pruebas `[HAR-006 ...]`).
- **`node tools/validate-harness.mjs .`**: `exit 0` (`✔ Configuración de Antigravity válida`).
- **`node tools/specs.mjs lint HAR-006` / `lint --all` / `trace`**: `exit 0` (`HAR-006`: `PASS`; `--all`: `43 specs: todas cumplen`; `trace`: `Trazabilidad: OK`).
- **`npm run coverage:tools` + `diff-coverage.mjs --base main`**: `exit 0` (`80/80` pass; global `all files`: `99.35%` líneas, `94.03%` ramas, `94.70%` funciones; `tools/specs.mjs`: `99.89%` líneas — única línea descubierta `325`, preexistente —, `93.05%` ramas, `98.43%` funciones). Cobertura del diff en `tools/specs.mjs`: **`100%`** (`158/158` líneas ejecutables en LCOV, umbral `90%` → `PASA`).
- **ESLint `v10.15.0` (caché local) + `tools/lint-diff.mjs --base main`** sobre `tools/specs.mjs` y `tools/test/specs.test.mjs`: `exit 0` (`0` problemas en líneas cambiadas, `0` heredados; archivo temporal en `$env:TEMP` eliminado).
- **Alcance `git diff main...HEAD --name-only` frente a `§3` + `D2` (`23` archivos)**: todos corresponden a la `§3` (incluyendo `HAR-006`, `evidencia/HAR-006/*` y `ACC-005-rbac-nav.md` vía D2, donde únicamente se reubica `Estado → Hecha` de `§12` a `§11`), sin cambios en `master/` ni `server/`. **Brecha de gobierno (motivo principal de `PASS WITH GAPS` junto con `npm audit`/`gitleaks` pendientes de CI)**: en `specs/fabrica-agentica/f1-arnes/HAR-006-mejoras-backend-vinculadas.md:121`, la fila **[D2]** figura aún con `Aprobó: pendiente de aprobar`, por lo que requiere aprobación humana explícita en `§11` antes de `dod`/merge (`AGENTS.md` §1.5).
- **`.only`/`.skip` y secretos en `git diff 7eddadb8..b123336f` (y `main...HEAD`)**: `0` exclusiones reales ni secretos (`0` uso de `.env`); las únicas coincidencias de patrones en el diff corresponden a la propia validación en `tools/specs.mjs:422`, su caso de fallo negativo en `tools/test/specs.test.mjs:877` y texto normativo en `AGENTS.md` / D2.
- **Entradas nuevas probadas sobre `7eddadb8..b123336f` (`2/2`)**:
  1. Verificación en proceso de `ajustesDe(ctx, id)` (`tools/specs.mjs:165-167,205`) bajo `context(root)` real cuando existe una `AJU` huérfana → origina Observación Baja `#1` (no bloquea).
  2. Revisión de consistencia documental tras **D2** (`7eddadb8..b123336f`) entre `.agents/rules/mejoras-backend.md`, `entregar-historia/SKILL.md` y `docs/agent-workflow/README.md:69` / `AGENTS.md:13` → origina Observación Baja `#2` (no bloquea).

## Hallazgos nuevos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | Mantenibilidad / claridad de diagnóstico (`Observación (no bloquea)`) | `tools/specs.mjs:165-167,205` | En `context(root)`, `ctx.specs` (`specs/migracion-api-v1/**`) y `ctx.allSpecs` (`specs/**`) incluyen ambos a `AJU-005` en `f0x-mejoras-backend`. Al ejecutar `lint(BCK-001, ctx)` sin listar `AJU-005` en `Ajuste del frontend`, `ajustesDe` concatena `[...ctx.specs, ...(ctx.allSpecs || [])]` sin deduplicar y emite `[FAIL] toda AJU que depende de BCK-001 está en «Ajuste del frontend» (faltan AJU-005, AJU-005)` (reproducido en proceso). | Cosmético: duplica el ID en el mensaje de error sin alterar `PASS`/`FAIL`. |
| 2 | Baja | Consistencia documental post-D2 (`Observación (no bloquea)`) | `docs/agent-workflow/README.md:69`; `AGENTS.md:13` | Comparar `.agents/rules/mejoras-backend.md:8` y `.agents/skills/entregar-historia/SKILL.md:18` (tras D2: cada historia crea sus `BCK` en Borrador al cerrarse) con `docs/agent-workflow/README.md:69` («al cerrar la fase, `/cerrar-fase` las convierte en specs `BCK` (backend) y `AJU` (frontend) vinculadas») y `AGENTS.md:13` («se abre la fase intermedia»). | Desfase menor de redacción en `docs/agent-workflow/README.md:69`; mitigado porque `.agents/rules/mejoras-backend.md` es `always_on` y `entregar-historia`/`cerrar-fase` tienen el flujo vigente. |

## Oportunidades de backend
Ninguna. (`HAR-006` modifica exclusivamente el arnés y `tools/specs.mjs`, y su `§12` registra «Ninguna.».)

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git branch --show-current; git status --short; git diff main...HEAD --name-only; git diff 7eddadb8..b123336f --stat -> exit 0 (HEAD b123336fbbe0853396891ce507394a88458679d3, rama chore/134-mejoras-backend-vinculadas, árbol limpio, 23 archivos en main...HEAD)
git diff main...HEAD -- specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md -> exit 0 (solo mueve «| 2026-12-16 | Estado → Hecha | ... |» de §12 a §11)
npm test -> exit 0 (141/141 pass, 0 fail, 0 skipped; 12 pruebas [HAR-006 ...])
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint HAR-006 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs lint --all -> exit 0 (43 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs dod HAR-005 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs dod ACC-005 -> exit 1 (FAIL esperado: 4 filas sin BCK)
npm run coverage:tools -> exit 0 (80/80 pass; all files 99.35% líneas; tools/specs.mjs 99.89% líneas, 93.05% ramas, 98.43% funciones)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" --base main -> exit 0 (100% — 158/158 líneas en tools/specs.mjs)
$eslint = (Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx\*\node_modules\eslint\bin\eslint.js" | Select-Object -First 1).FullName; node $eslint --version; node $eslint -f json -o "$env:TEMP\eslint-har006-focal.json" tools/specs.mjs tools/test/specs.test.mjs; node tools/lint-diff.mjs --report "$env:TEMP\eslint-har006-focal.json" --base main; Remove-Item "$env:TEMP\eslint-har006-focal.json" -ErrorAction SilentlyContinue -> exit 0 (ESLint v10.15.0; 0 problemas en líneas cambiadas, 0 heredados)
Script temporal en $env:TEMP\verify-har006-focal.mjs (eliminado al finalizar, Test-Path False) verificando H1–H4 y ajustesDe sobre tools/specs.mjs -> exit 0 (H1_OK, H2_OK, H3_OK, H4_OK, EDGE_AJUSTES_DE)
git diff 7eddadb8..b123336f -- ':!specs/fabrica-agentica/f1-arnes/evidencia/HAR-006/*' | Select-String -Pattern '\.(only|skip)\b|\b(fit|xit|fdescribe|xdescribe)\b|coverage ignore|X-Api-Key|Bearer |password\s*=|secret|token\s*=' -CaseSensitive:$false -> exit 0 (0 secretos ni exclusiones reales)
git diff main...HEAD -- ':!specs/fabrica-agentica/f1-arnes/evidencia/HAR-006/*' | Select-String -Pattern '\.(only|skip)\b|\b(fit|xit|fdescribe|xdescribe)\b|coverage ignore|X-Api-Key|Bearer |password\s*=|secret|token\s*=' -CaseSensitive:$false -> exit 0 (0 secretos ni exclusiones reales)
npm audit --audit-level=high (raíz y master/) -> No ejecutado en sandbox (sin acceso a red ni reporte de CI para b123336f)
gitleaks git . --log-opts="main..HEAD" --redact -> No ejecutado en sandbox (sustituido por revisión manual del diff)
```

## Limitaciones y no verificado
- Aprobación humana de **D2** (`specs/fabrica-agentica/f1-arnes/HAR-006-mejoras-backend-vinculadas.md:121`): `Aprobó` figura como `pendiente de aprobar`; el cambio en `specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md` requiere dicha aprobación explícita en `§11` antes de `dod`/merge (`AGENTS.md` §1.5).
- `npm audit --audit-level=high` en raíz y `master/`: No ejecutado en sandbox (sin acceso a red ni reporte de CI publicado aún para `b123336f`; `HAR-006` no modifica `package.json`, `package-lock.json`, `master/` ni `server/`).
- `gitleaks`: No ejecutado en sandbox (sin binario local ni CI publicado aún para `b123336f`; suplido por inspección manual completa del diff sin secretos ni exposición de `.env`).
- `npm run test:api` y E2E en vivo: No ejecutados (prohibidos en esta verificación focalizada y fuera del alcance de `HAR-006`).
- Revisión independiente: no se leyeron `2026-12-16-1-validador.md` ni `2026-12-16-2-contendiente.md`.
