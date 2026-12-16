# Informe calidad-seguridad — HAR-006 — 2026-12-16

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `7eddadb8`
- Rama / worktree: `chore/134-mejoras-backend-vinculadas`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

## Veredicto
FAIL

Veredicto: FAIL

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `npm test` (`[HAR-006 CA-1]`) -> exit 0; `specs/_templates/informe-rol.md:21-22`, `specs/_templates/spec-historia.md:89-93`, `.agents/agents/{orquestador,implementador,validador,contendiente,calidad-seguridad}.md`. |
| CA-2 | No cumple | `[HAR-006 CA-2]` pasa en pruebas aisladas (`npm test` -> exit 0) y `node tools/specs.mjs dod HAR-005` -> exit 0 (exención anterior a `2026-12-16`), pero `setEstado` (`tools/specs.mjs:460`) inserta `Estado → Lista|Hecha` en `## 12` en lugar de `## 11`, rompiendo `dod` (`checkMejoras`) sobre specs creadas con `spec-historia.md` (Hallazgo #1), y `checkMejoras` (`tools/specs.mjs:244-259`) acepta texto libre o tabla vacía sin `Ninguna` ni `BCK-nnn` (Hallazgo #3). |
| CA-3 | No cumple | `[HAR-006 CA-3]` (`lint` y `dodBackend`) pasa (`npm test` -> exit 0), pero `lintBackend` (`tools/specs.mjs:159-186`) no bloquea `Archivos autorizados` de frontend (`master/`, `server/`) dentro de una `BCK` (RNF-2), `next()` (`tools/specs.mjs:442-451`) lista una `BCK` en `Lista` como implementable, `lint` (`tools/specs.mjs:225-232`) no exige `Estado del backend: Entregada` para `AJU` fuera de `Borrador`, y las prohibiciones explícitas solo figuran en `.agents/rules/mejoras-backend.md` (Hallazgo #2). |
| CA-4 | Cumple | `.agents/skills/cerrar-fase/SKILL.md:11-12` describe el paso 4 (`<fase>x-mejoras-backend`, `BCK-nnn`/`AJU-nnn`, `entrega-backend.md` o «Sin mejoras del backend»); `specs/migracion-api-v1/README.md:81-83`; `trace --fase f1x-mejoras-backend` incluye la fase intermedia (verificado en proceso); `[HAR-006 CA-4]` -> exit 0. |
| CA-5 | Cumple | `node tools/validate-harness.mjs .` -> exit 0 (`✔ Configuración de Antigravity válida`); `npm test` -> exit 0 (135/135); `[HAR-006 CA-5]` -> exit 0. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Alta | CA-2 / RF-2 (`setEstado` rompe `## 11` y `## 12`) | `tools/specs.mjs:458-461`; `specs/_templates/spec-historia.md:85-93`; `specs/migracion-api-v1/f1-acceso/ACC-005-rbac-nav.md:241` | `setEstado` usa `/(## 11\. Registro de decisiones y cambios de alcance[\s\S]*?)(\n*)$/`. Al copiar `spec-historia.md` (`## 12` después de `## 11` con tabla `\| BCK \| ... \|`) y ejecutar `setEstado(parseSpec(f, d), 'Lista', { humano: 'Harold Avenia', fecha: '2026-12-16' })` en carpeta temporal, añade `\| 2026-12-16 \| Estado → Lista \| — \| Harold Avenia \|` al final de `## 12` como 3.ª fila de su tabla y `checkMejoras` falla (`[FAIL] sección 12: cada mejora con su BCK-nnn (1 filas sin BCK)`). En `ACC-005-rbac-nav.md:241` ya ocurrió (`Estado → Hecha` quedó bajo `## 12`). | Toda historia creada con la plantilla nueva que use `node tools/specs.mjs estado <ID> Lista\|Hecha\|Descartada` corrompe `## 12`, falla `dod` aunque no tenga mejoras del backend y pierde la fila de cierre en `## 11`. |
| 2 | Media | RNF-2 / Separación `BCK` vs. `AJU` y alcance de agentes | `tools/specs.mjs:159-186,225-232,442-451`; `specs/_templates/spec-backend.md:1-27`; `AGENTS.md:13`; `.agents/agents/*.md`; `.agents/skills/{entregar-historia,cerrar-fase,nueva-spec}/SKILL.md` | 1) Crear `BCK-001` válida con `Estado: Lista` y `## 4. Ajuste del frontend` con `**Archivos autorizados**\n- \`master/js/app.js\``: `lintBackend` devuelve `true` (`PASS`) y `next().listas` devuelve `['ACC-001', 'BCK-001']`. 2) Crear `AJU-001` en `Estado: Lista` dependiente de `BCK-001` (`Estado del backend: Propuesta`): `lint` devuelve `true` (`PASS`), pese a `.agents/rules/mejoras-backend.md:9`. 3) Revisión documental: solo `.agents/rules/mejoras-backend.md:11` (`always_on`) prohíbe explícitamente escribir en el repo del backend y que `BCK` autorice frontend o `AJU` describa backend; `spec-backend.md`, `AGENTS.md:13`, los cinco roles y los skills remiten a la regla sin repetir la prohibición ni excluir `BCK` en `entregar-historia`/`implementador`. | `RNF-2` y el bloqueo de `AJU` hasta `Entregada` no tienen barrera mecánica en `tools/specs.mjs`; una `BCK` con `Archivos autorizados` de frontend pasa `lintBackend` y aparece en `next()` como lista para implementar. |
| 3 | Media | CA-2 / RF-2 / RNF-1 y flujo `entregar-historia` | `tools/specs.mjs:244-259`; `.agents/skills/entregar-historia/SKILL.md:18-19` | 1) En `checkMejoras`, redactar en `## 12` prosa libre sin `Ninguna` ni tabla (`Falta corregir GET /users en backend.`) o dejar solo la cabecera vacía de la tabla (`\| BCK \| ... \|\n\| --- \| ... \|`) sin `Ninguna`: `filas` queda `[]` y `checkMejoras` devuelve `true` (`PASS`). 2) `entregar-historia/SKILL.md` paso 6 indica anotar filas en `§12` asignando `BCK` en la fase intermedia (`/cerrar-fase`), pero paso 7 exige `dod <ID>` en `PASS` antes del PR; `dod` falla si hay filas sin `BCK-nnn` existente (observado hoy en `node tools/specs.mjs dod ACC-005` -> exit 1: `4 filas sin BCK`). | Permite pasar el DoD con mejoras sin ID (`RNF-1`) en prosa o tabla vacía sin `Ninguna`, y bloquea el paso 7 de `entregar-historia` si se aplica literalmente el paso 6 cuando hay mejoras reales. |
| 4 | Baja | Mantenibilidad y cobertura de pruebas nuevas | `tools/specs.mjs:124-127,147-151,379-389`; `tools/test/specs.test.mjs:689-815` | 1) `specById` (`147-151`) duplica la lógica de `resolveSpec` (`124-127`) creando un arreglo nuevo `[...ctx.specs, ...(ctx.allSpecs || [])]` en cada invocación. 2) `dodBackend` (`379-389`) no valida `cas.length > 0` cuando `Estado del backend === 'Entregada'` (depende de que `lintBackend` haya corrido antes). 3) `specs.test.mjs` no tiene prueba específica para `trace --fase <fase>x-mejoras-backend` (verificado manualmente en proceso). | Observación de calidad sin impacto bloqueante en la entrega actual. |

## Controles de calidad y seguridad
- **Cobertura del diff (`tools/specs.mjs`)**: `100%` (`100/100` líneas ejecutables en LCOV, umbral 90 % -> PASA).
- **Cobertura global (`coverage:tools`, 74/74 pruebas)**: `tools/specs.mjs` `99.88%` líneas (1 línea sin cubrir: `297`), `92.43%` ramas, `98.31%` funciones; agregado `all files` `99.32%` líneas, `93.70%` ramas, `94.42%` funciones.
- **ESLint 10.15.0 + `lint-diff`**: `0` problemas en líneas cambiadas y `0` heredados en `tools/specs.mjs` y `tools/test/specs.test.mjs`.
- **Alcance cerrado (`§3` de `HAR-006`)**: `git diff main...HEAD --name-only` devuelve 19 archivos, todos autorizados en `§3` (más la propia spec `HAR-006` y `evidencia/HAR-006/2026-12-16-implementador.md`), sin cambios en `master/`, `server/` ni código de producto.
- **Pruebas y exclusiones**: `[HAR-006 CA-1]`..`[HAR-006 CA-5]` (6 pruebas en `tools/test/specs.test.mjs`) con aserciones `assert.*` reales; `0` coincidencias de `fit`/`xit`/`fdescribe`/`xdescribe`/`.only`/`.skip` o `coverage ignore` en el diff.
- **Secretos**: `gitleaks` no ejecutado en sandbox; revisión manual del diff mediante `Select-String` y lectura directa sin tokens, `X-Api-Key`, contraseñas ni valores de `.env` (no se leyó `.env`).
- **Seguridad web (`ng-bind-html`/`$sce`, `localStorage`, redirecciones, CSV/XLSX, `console.log` con datos)**: sin código web en el diff (`master/` y `server/` sin cambios); `tools/specs.mjs` no imprime secretos ni datos personales.
- **`npm audit`**: no ejecutado en sandbox (sin acceso a red y sin corrida de CI publicada para `7eddadb8`).

## Oportunidades de backend
Ninguna. (Esta historia modifica únicamente el arnés agéntico y `tools/specs.mjs`; `HAR-006 §12` registra «Ninguna.» y deja las mejoras detectadas en F1 para `f1x-mejoras-backend` al cerrar F1.)

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git branch --show-current; git diff main...HEAD --name-only; git status --short -> exit 0
npm test -> exit 0 (135/135 pass)
node tools/validate-harness.mjs . -> exit 0
node tools/specs.mjs lint HAR-006 -> exit 0
node tools/specs.mjs lint --all -> exit 0 (43 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs dod HAR-005 -> exit 0
node tools/specs.mjs dod ACC-005 -> exit 1 (FAIL sección 12: 4 filas sin BCK)
npm run coverage:tools -> exit 0 (74/74 pass; tools/specs.mjs 99.88% líneas)
node tools/diff-coverage.mjs --lcov coverage/tools/lcov.info --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" --base main -> exit 0 (100% — 100/100 líneas)
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\eslint-har006.json" tools/specs.mjs tools/test/specs.test.mjs -> exit 0 (ESLint v10.15.0)
node tools/lint-diff.mjs --report "$env:TEMP\eslint-har006.json" --base main -> exit 0 (0 problemas en diff, 0 heredados)
Reproducciones en proceso (`node --input-type=module` / `node -e` con `os.tmpdir()` limpio) de: `setEstado` sobre `spec-historia.md`, `lintBackend` con `Archivos autorizados` de frontend, `lint` de `AJU` en `Lista` con `BCK` `Propuesta`, `next()` incluyendo `BCK`, `checkMejoras` con prosa/tabla vacía y `trace` de `f1x-mejoras-backend` -> exit 0
git diff main...HEAD -- ':!specs/fabrica-agentica/f1-arnes/evidencia/HAR-006/2026-12-16-implementador.md' | Select-String -Pattern '\.(only|skip)\b|\b(fit|xit|fdescribe|xdescribe)\b|coverage ignore|X-Api-Key|Bearer |password\s*=|secret|token\s*=' -CaseSensitive:$false -> exit 0 (sin secretos ni exclusiones)
npm audit --audit-level=high (raíz y master/) -> No ejecutado en sandbox (sin acceso a red en sandbox ni CI de 7eddadb8)
gitleaks git . --log-opts="main..HEAD" --redact -> No ejecutado en sandbox (sustituido por revisión manual del diff)
```

## Limitaciones y no verificado
- `npm audit --audit-level=high` en raíz y `master/`: No ejecutado en sandbox (sin red ni reporte de CI publicado para el commit `7eddadb8`).
- `gitleaks`: No ejecutado en sandbox; suplido con inspección manual completa del diff (sin secretos ni exposición de `.env`).
- `npm run test:api` y E2E en vivo: no ejecutados (prohibidos explícitamente para esta revisión; tampoco aplican al alcance de `HAR-006`).
- No se leyó `specs/fabrica-agentica/f1-arnes/evidencia/HAR-006/2026-12-16-implementador.md` (restricción de revisión independiente).
