# HAR-002: Hacer que el arnés no omita verificaciones fuera de lo planificado

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `fabrica-agentica` / `f1-arnes` |
| Depende de | — |
| Issue | #102 |
| Rama | `chore/102-arnes-evidencia-sin-omisiones` |
| Pull Request | #103 |
| Repo / componente | ruteando-web (línea AngularJS) |
| ADR relacionados | 0003, 0005 |
| Autor / Fecha | Claude (Cowork) a partir del informe del validador de FND-001 / 2026-11-25 |

## 1. Objetivo y contexto
**Parte A — evidencia sin omisiones.** La validación de FND-001 (`specs/migracion-api-v1/f0-fundaciones/evidencia/FND-001/2026-11-25-validador.md`) mostró omisiones que el arnés no detecta: las sondas API nunca se ejecutan en CI; la revisión se hizo en la misma sesión que implementó; el comando de cobertura de `AGENTS.md` no coincidía con el de CI; `ensure-build` no permite forzar el build para evidencia; los agentes de Antigravity no pueden ejecutar Karma, E2E ni `npx` dentro de su sandbox.

**Parte B — eficiencia del flujo (FND-003 a FND-005, 2026-12-01).** Créditos de Antigravity por historia: FND-003 2500; FND-004 1452 (implementador 614, revisiones y verificación focalizada 838). Las revisiones cuestan más que la implementación porque los revisores repiten comandos ya verificados o que su sandbox no puede ejecutar, y el contendiente no tiene criterio de parada en la verificación focalizada (FND-005: más de 30 minutos por ciclo). Además: `dod` lee el primer veredicto del informe y no el vigente; los bloques de git con `Read-Host` fallan al pegarlos en PowerShell; el título del PR se escribe a mano y no cumple `validate`; la salida de ESLint con `>` sale en UTF-16 en PowerShell 5; en una regularización `coverage:diff` da N/A y falta la cobertura por archivo; rellenar Issue y rama en la spec con `node -e` se rompe con las comillas invertidas de PowerShell.

## 2. Historia de usuario
Como responsable de ingeniería, quiero que toda omisión de una verificación sea explícita y planificada, y que cada revisión gaste solo lo necesario, para que un «PASS» signifique siempre que la prueba se ejecutó sin pagar dos veces por la misma verificación.

## 3. Alcance
**Incluye**: `.github/workflows/**`, `eslint.config.mjs`, `AGENTS.md`, `.agents/agents/validador.md`, `.agents/agents/orquestador.md`, `tests/api/_client.mjs`, `master/js/modules/services/units.js` (solo retirar `/* global Intl */`; D6), `.agents/rules/github-flow.md`, `.agents/skills/{validar-spec,revision-contendiente,revision-calidad-seguridad,entregar-historia,implementar-spec,abrir-pr,iniciar-historia}/**`, `specs/_templates/informe-rol.md`, `tools/specs.mjs`, `tools/cov-files.mjs`, `tools/test/**`, `tests/e2e/ensure-build.mjs`, `tests/tools/**`, `docs/agent-workflow/**`, `package.json` (solo `scripts`).
**Excluye**: código de la app (`master/js`, `master/jade`, `server/`), salvo la línea de `units.js` de D6.

**Archivos autorizados**

- `.github/workflows/**`
- `eslint.config.mjs`
- `AGENTS.md`
- `.agents/agents/validador.md`
- `.agents/agents/orquestador.md`
- `tests/api/_client.mjs`
- `master/js/modules/services/units.js`
- `/* global Intl */`
- `.agents/rules/github-flow.md`
- `.agents/skills/{validar-spec,revision-contendiente,revision-calidad-seguridad,entregar-historia,implementar-spec,abrir-pr,iniciar-historia}/**`
- `specs/_templates/informe-rol.md`
- `tools/specs.mjs`
- `tools/cov-files.mjs`
- `tools/test/**`
- `tests/e2e/ensure-build.mjs`
- `tests/tools/**`
- `docs/agent-workflow/**`
- `package.json`
- `scripts`
- `.agents/agents/calidad-seguridad.md` (comando de cobertura; D8)
- `specs/fabrica-agentica/f1-arnes/evidencia/HAR-002/**`

## 4. Requisitos
**Funcionales**
- **RF-1** — Job de CI programado y manual que ejecuta `npm run test:api` contra el entorno de pruebas con credenciales del tenant `sdd-test` en *secrets*; con `API_REQUIRED=1` una sonda omitida cuenta como fallo.
- **RF-2** — La plantilla de informe de rol declara «Contexto: subagente limpio | misma sesión»; `specs.mjs dod` falla si un informe de validador, contendiente o calidad-seguridad no es de contexto limpio.
- **RF-3** — `AGENTS.md` y las skills usan `npm run coverage:diff -- --base <rama-base>`, el mismo filtro que CI.
- **RF-4** — `E2E_FORCE_BUILD=1` obliga a `ensure-build` a compilar aunque `app/` esté al día, para evidencia de CA de build.
- **RF-6** — `specs.mjs dod` falla si un informe de rol deja sin rellenar «Agente / modelo efectivo» o si el contendiente declara el mismo modelo que la sesión principal sin marcarlo como limitación aceptada.
- **RF-7** — `specs.mjs dod` solo acepta etiquetas `[<ID> CA-n]` en nombres de prueba ejecutables (no en comentarios ni en pruebas con `skip`/`todo`) y, si hay varios informes de un rol, evalúa el más reciente.
- **RF-8** — Las skills de revisión (validador, contendiente, calidad-seguridad) no piden salir del sandbox para Karma, Playwright, `npm audit` ni gitleaks: citan la verificación externa de la persona (adenda del informe del implementador) o el run de CI del commit; solo si no existe ninguna de las dos marcan «No verificado» y lo piden en el resumen.
- **RF-5** — `docs/agent-workflow/` documenta los permisos de terminal y red que necesita Antigravity para Karma, Playwright y `npx`.
- **RF-9** — Verificación focalizada con presupuesto: tras corregir, el orquestador relanza solo a los revisores con hallazgos Media o superiores abiertos; cada uno comprueba solo sus hallazgos, prueba como máximo 2 entradas nuevas sobre esas correcciones y para; lo nuevo de severidad Baja o fuera de esos hallazgos es «observación» y no bloquea. Añade al final de su informe «## Verificación focalizada <sha>» con «Veredicto focalizado: APROBADO | RECHAZADO».
- **RF-10** — `specs.mjs dod` toma el veredicto vigente de cada rol: el último «Veredicto focalizado» del informe más reciente si existe y, si no, su «## Veredicto»; acepta el veredicto en negrita o en texto plano.
- **RF-11** — Los revisores no repiten verificaciones ya hechas por la persona (adenda de verificación externa) o por el CI del commit, ni ejecutan comandos que su sandbox no puede completar (Chrome, puertos, red); citan esa evidencia y no la marcan «No verificado». Los scripts temporales van al directorio temporal del sistema, nunca al repositorio.
- **RF-12** — El validador usa el nivel `flash` (su trabajo es contrastar CA, pruebas y evidencia); `modelos.md` lo documenta.
- **RF-13** — Los bloques de git que el agente entrega a la persona no usan `Read-Host` y van en dos partes (preparar + `git diff --cached --stat`; commit/push). `node tools/specs.mjs pr <ID>` imprime el título del PR con el formato que exige `validate` (`<tipo>(<scope>): <descripción> (#<issue>)`) y escribe el cuerpo en `.tmp/pr-<ID>.md`; `node tools/specs.mjs fill <ID> <issue>` pone el Issue y la rama en la spec.
- **RF-14** — `AGENTS.md` y las skills generan el informe de ESLint con `-o <archivo>` (no con `>`, que en PowerShell 5 sale en UTF-16).
- **RF-15** — `node tools/cov-files.mjs <archivo…>` muestra la cobertura de líneas por archivo desde `coverage/unit/lcov.info` y falla si alguno baja de 90 %; las skills lo usan cuando `coverage:diff` da N/A (regularizaciones).
- **RF-16** — `docs/agent-workflow/` documenta cómo ejecutar Karma fuera del sandbox de Antigravity en una sesión de Claude (Chromium de la sesión) y registra en `lecciones.md` los créditos por historia y fase.
- **RF-17** — `npm run test:api` ejecuta las sondas en serie (`--test-concurrency=1`) para no provocar `429` por inicios de sesión en paralelo.
- **RF-18** — `eslint.config.mjs` declara `Intl` como global del navegador (código ES5), sin comentarios `/* global */` por archivo.
- **RF-19** — El job E2E del CI falla si el build deja cambios en el `index.html` versionado (`git diff --exit-code -- index.html`), para que la plantilla y el archivo no se desalineen.
- **RF-20** — La skill `implementar-spec` describe el modo **regularización** (código ya integrado: verificar y completar sin reescribir; por cada CA, meter el error a propósito y confirmar que la prueba falla; evidencia nueva sin sobrescribir la anterior, que va a `historico/`; cobertura por archivo con `cov-files`), para que el mensaje al implementador sea solo `/implementar-spec <ID>` y los datos de la historia.

**No funcionales**
- RNF-1: Las credenciales del tenant de pruebas solo en *secrets*; nunca en logs, evidencia ni código.

## 5. Criterios de aceptación
- **CA-1** (RF-1) — Dado el job de sondas con `API_REQUIRED=1` y sin `BACKEND_URL`, Cuando se ejecuta, Entonces falla indicando las sondas omitidas.
- **CA-2** (RF-1) — Dado el job de sondas con *secrets* válidos, Cuando se ejecuta, Entonces las sondas corren y su JUnit no tiene omitidas.
- **CA-3** (RF-2) — Dado un informe de validador con «Contexto: misma sesión», Cuando ejecuto `node tools/specs.mjs dod <ID>`, Entonces falla y lo nombra.
- **CA-4** (RF-3) — Dado `AGENTS.md`, Entonces el comando de cobertura documentado es `npm run coverage:diff` y coincide con el de `ci.yml`.
- **CA-5** (RF-4) — Dado `app/` al día y `E2E_FORCE_BUILD=1`, Cuando ejecuto `npm run test:e2e`, Entonces compila con Gulp.
- **CA-7** (RF-6) — Dado un informe con `<modelo que muestra Antigravity>` sin rellenar, Cuando ejecuto `node tools/specs.mjs dod <ID>`, Entonces falla y nombra el informe.
- **CA-8** (RF-7) — Dado una prueba con `{ skip: true }` o un comentario `// [ID CA-1]` como única evidencia de un CA, o un informe de validador más reciente con FAIL, Cuando ejecuto `dod`, Entonces falla.
- **CA-9** (RF-8) — Dado las skills de revisión, Entonces indican citar la verificación externa o el run de CI y no piden salir del sandbox.
- **CA-6** (RF-5) — Dado `docs/agent-workflow/`, Entonces existe la guía de permisos del sandbox de Antigravity con los comandos que la requieren.
- **CA-10** (RF-9) — Dado las skills `entregar-historia` y `revision-contendiente`, Entonces describen la verificación focalizada con presupuesto (solo sus hallazgos, máximo 2 entradas nuevas, Baja = observación) y la sección «Verificación focalizada <sha>».
- **CA-11** (RF-10) — Dado un informe con «## Veredicto» FAIL y al final «Veredicto focalizado: APROBADO», o un veredicto en negrita, Cuando ejecuto `node tools/specs.mjs dod <ID>`, Entonces toma el vigente (APROBADO, PASS WITH GAPS) y lo nombra.
- **CA-12** (RF-11) — Dado las tres skills de revisión, Entonces indican no repetir lo verificado por la persona o el CI, no ejecutar comandos que el sandbox no completa y usar el directorio temporal del sistema.
- **CA-13** (RF-12) — Dado `.agents/agents/validador.md`, Entonces declara `model: flash` y `modelos.md` lo documenta.
- **CA-14** (RF-13) — Dado una spec con Issue #97, Cuando ejecuto `node tools/specs.mjs pr <ID>`, Entonces el título cumple la expresión de `validate` en `pr-conventions.yml` y el cuerpo contiene «Closes #97»; y `fill <ID> <n>` reemplaza Issue y rama; y ninguna skill ni regla pide `Read-Host`.
- **CA-15** (RF-14) — Dado `AGENTS.md` y las skills, Entonces el comando de ESLint usa `-o` y no redirige con `>`.
- **CA-16** (RF-15) — Dado un `lcov.info` con un archivo al 85 %, Cuando ejecuto `node tools/cov-files.mjs <archivo>`, Entonces lo marca «BAJO 90» y sale con código 1.
- **CA-17** (RF-16) — Dado `docs/agent-workflow/`, Entonces existe la guía de Karma fuera del sandbox y `lecciones.md` registra los créditos de FND-003, FND-004 y FND-005.
- **CA-18** (RF-17) — Dado `package.json`, Entonces el script `test:api` incluye `--test-concurrency=1`.
- **CA-19** (RF-18) — Dado `eslint.config.mjs`, Entonces `Intl` es global en la configuración ES5 del navegador.
- **CA-20** (RF-19) — Dado `.github/workflows/ci.yml`, Entonces el job `e2e` comprueba `git diff --exit-code -- index.html` después del build.
- **CA-21** (RF-20) — Dado la skill `implementar-spec`, Entonces describe el modo regularización (verificar sin reescribir, error metido por CA, evidencia a `historico/`, `cov-files`).

## 6. Diseño y restricciones técnicas
Cambios en herramientas y documentación del arnés; sin interfaz. Partes A (RF-1 a RF-8) y B (RF-9 a RF-20; RF-17 a RF-19 recogen pendientes anotados: concurrencia de `test:api`, `Intl` en ESLint, `index.html` versionado) en un mismo PR (decisión de Harold Avenia, 2026-12-02). RF-8 se reescribe en la línea de RF-11: los revisores no piden salir del sandbox; citan la verificación externa de la persona o el CI del commit.

## 7. Casos de prueba esperados
| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | herramienta | Prueba `[HAR-002 CA-1]` en `tests/tools/` |
| T-2 | CA-2 | sonda API | Prueba `[HAR-002 CA-2]` en el job programado |
| T-3 | CA-3 | herramienta | Prueba `[HAR-002 CA-3]` en `tools/test/specs.test.mjs` |
| T-4 | CA-4 | herramienta | Prueba `[HAR-002 CA-4]` en `tests/tools/` |
| T-5 | CA-5 | herramienta | Prueba `[HAR-002 CA-5]` en `tests/tools/ensure-build.test.mjs` |
| T-6 | CA-6 | herramienta | Prueba `[HAR-002 CA-6]` en `tests/tools/` |
| T-7 | CA-7 | herramienta | Prueba `[HAR-002 CA-7]` en `tools/test/specs.test.mjs` |
| T-8 | CA-8 | herramienta | Prueba `[HAR-002 CA-8]` en `tools/test/specs.test.mjs` |
| T-9 | CA-9 | herramienta | Prueba `[HAR-002 CA-9]` en `tests/tools/` |
| T-10 | CA-10 | herramienta | Prueba `[HAR-002 CA-10]` en `tests/tools/` |
| T-11 | CA-11 | herramienta | Prueba `[HAR-002 CA-11]` en `tools/test/specs.test.mjs` |
| T-12 | CA-12 | herramienta | Prueba `[HAR-002 CA-12]` en `tests/tools/` |
| T-13 | CA-13 | herramienta | Prueba `[HAR-002 CA-13]` en `tests/tools/` |
| T-14 | CA-14 | herramienta | Prueba `[HAR-002 CA-14]` en `tools/test/specs.test.mjs` y `tests/tools/` |
| T-15 | CA-15 | herramienta | Prueba `[HAR-002 CA-15]` en `tests/tools/` |
| T-16 | CA-16 | herramienta | Prueba `[HAR-002 CA-16]` en `tools/test/` |
| T-17 | CA-17 | herramienta | Prueba `[HAR-002 CA-17]` en `tests/tools/` |
| T-18 | CA-18 | herramienta | Prueba `[HAR-002 CA-18]` en `tests/tools/` |
| T-19 | CA-19 | herramienta | Prueba `[HAR-002 CA-19]` en `tests/tools/` |
| T-20 | CA-20 | herramienta | Prueba `[HAR-002 CA-20]` en `tests/tools/` |
| T-21 | CA-21 | herramienta | Prueba `[HAR-002 CA-21]` en `tests/tools/` |

## 8. Excepciones de cobertura
Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas
- Dependencias: credenciales del tenant `sdd-test` (el `.env` local responde `401 INVALID_CREDENTIALS`).
- Riesgos: el job de sondas depende de la disponibilidad del entorno de pruebas del backend.
- Pregunta no bloqueante: ¿frecuencia del job de sondas? → Decisión propuesta: diario y manual.
- **Nota diferida desde FND-002 (D13):** `npm audit` en CI sin `--omit=dev` y bloqueante. Hoy `.github/workflows/security.yml:60` usa `--omit=dev` y no bloquea, así que no audita `express` ni las dependencias legacy de `devDependencies` (revisión calidad-seguridad de FND-002, 2026-11-28, H-2).
- **Nota diferida desde FND-002 (D13):** las skills de revisión (`validar-spec`, `revision-contendiente`, `revision-calidad-seguridad`) deben crear los scripts temporales en el directorio temporal del sistema, nunca en el repositorio (incidencia `.val-bearer.mjs` del validador en el ciclo 2 de FND-002, 2026-11-30).
- **Nota diferida desde FND-002 (D13, D16):** `node tools/specs.mjs dod` debe aceptar el veredicto en negrita (`**PASS WITH GAPS**`) y validar los informes contra la plantilla `specs/_templates/informe-rol.md`. Hoy la expresión de `tools/specs.mjs` solo reconoce el texto plano, y el informe del validador de FND-002 (ciclo 2) dio «sin veredicto» (2026-11-30).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-2 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 — ejecución real pendiente de *secrets* (D5) |
| CA-3 | `tools/test/specs.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-4 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-5 | `tests/tools/ensure-build.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-6 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-7 | `tools/test/specs.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-8 | `tools/test/specs.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-9 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-10 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-11 | `tools/test/specs.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-12 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-13 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-14 | `tests/tools/arnes.test.mjs`, `tools/test/specs.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-15 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-16 | `tools/test/cov-files.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-17 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-18 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-19 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-20 | `tests/tools/arnes.test.mjs` | `025c13a9`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |
| CA-21 | `tests/tools/arnes.test.mjs` | `fbdf5914`, `3870de69` | `evidencia/HAR-002/2026-12-02-implementador.md` (adenda), `2026-12-02-validador.md`, `2026-12-02-contendiente.md`, `2026-12-02-calidad-seguridad.md` (focalizada `3870de69`: APROBADO); `npm test` 103/103 en Windows; CI PR #103 |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Decisión | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-25 | Se crea a partir de la decisión (e) sobre el informe del validador de FND-001 | Mejoras del arnés fuera del alcance de FND-001 | Harold Avenia |
| 2026-11-25 | RF-6/CA-7: el modelo efectivo de cada rol debe quedar declarado y comprobado en `dod` | Pregunta de Harold Avenia sobre cómo asegurar el modelo de cada agente | Harold Avenia |
| 2026-11-25 | RF-7/RF-8 (CA-8, CA-9) a partir de las revisiones de FND-001 (contendiente H-9; revisores bloqueados por el sandbox) | Decisión C de Harold Avenia | Harold Avenia |
| 2026-11-26 | RF-8 adelantado: las skills de revisión dejan de pedir `BypassSandbox` y citan la evidencia de CI del commit (`evidencia/<ID>/AAAA-MM-DD-ci-<sha>.md`); falta automatizar la generación de ese archivo (script en `tools/`) | Las revisiones tardan y las peticiones de permiso caducan sin que la persona las vea | sustituida por D2 (2026-12-02) |
| 2026-12-02 | **[D1]** HAR-002 absorbe la parte B (eficiencia del flujo, RF-9 a RF-16) en el mismo PR | Decisión de Harold Avenia (2026-12-02) | Harold Avenia |
| 2026-12-02 | **[D2]** RF-8 reescrito: los revisores citan la verificación externa o el CI y no piden salir del sandbox (sustituye la propuesta pendiente del 2026-11-26) | Las peticiones de permiso caducaban y las revisiones repetían lo verificado | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D3]** Validador en el nivel `flash` (RF-12) | Su trabajo es mecánico; contendiente y calidad-seguridad siguen en `pro` | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D4]** `npm audit` (nota de FND-002) sin `--omit=dev`, pero sigue informativo hasta PLT-002 (FND-003 D9): el bloqueo lo decide PLT-002 | Hacerlo bloqueante hoy rompería el CI por dependencias legacy de desarrollo | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D5]** RF-1 (job de sondas) queda creado y probado con `API_REQUIRED=1`; CA-2 se verifica cuando la persona cargue los *secrets* del tenant `sdd-test` en GitHub | Las credenciales solo las puede cargar la persona | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D7]** Revisiones con Gemini 4 Carbon en el selector (sin créditos de IA); el contendiente declara «Limitación aceptada: misma familia Gemini por costo (D7)». Registrado en `modelos.md` y `lecciones.md` (FND-005: 0 créditos) | Actividad por hora: FND-005 (Gemini) sin consumo; FND-004 (Claude) 1452 | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D6]** Alcance: `units.js` pierde el comentario `/* global Intl */` (con `Intl` global en ESLint, el comentario da `no-redeclare`); `orquestador.md` y `tests/api/_client.mjs` entran en la §3 (regla de git en dos partes y `API_REQUIRED`) | Consecuencia directa de RF-1, RF-13 y RF-18 | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D8]** Correcciones del ciclo 1 de revisión (validador, contendiente y calidad-seguridad FAIL): rutas de Windows en pruebas (`fileURLToPath`, `pathToFileURL`); `taggedTests` ignora comentarios de bloque, cadenas y suites omitidas y acepta `skip: false` y nombres multilínea; `verdict` ancla «Veredicto focalizado» a inicio de línea (con negrita); `dod` ordena informes del mismo día (`AAAA-MM-DD-N-<rol>.md`), normaliza tildes en «Contexto», rechaza marcadores `<…>` en la cabecera y compara modelos por contención; `pr` solo marca regularización con la viñeta «- Regularización:» y cita el título con comillas simples; `lint`, `dod`, `estado` y `context` resuelven specs de cualquier iniciativa y `dod` cuenta `tools/test`; RF en formato estándar para que `lint HAR-002` pase; `_client.mjs` trata variables en blanco como ausentes; `api-probes.yml` con `concurrency`; `cov-files` une LCOV fusionado, acepta `./`, trunca el porcentaje y valida argumentos; `calidad-seguridad.md` usa `coverage:diff`; `sandbox.md`: la persona ejecuta `npm test` en Windows | Revisiones del 2026-12-02 | Harold Avenia (2026-12-02) |
| 2026-12-02 | **[D9]** `dod` exige una fila de trazabilidad por CA (una tabla vacía pasaba); detectado por el orquestador al cerrar. Solo restringe: sin nuevo ciclo de revisión | Nota del orquestador en la verificación focalizada | Harold Avenia (2026-12-02) |
| 2026-12-02 | Estado → Hecha | — | Harold Avenia |
| 2026-12-09 | CA-2 (D5) verificado: `api-probes` en GitHub en verde con los *secrets* del tenant `sdd-test` (ejecución 48407082919, 6/6, sin omitidas; registrado en HAR-005) | Cierre de la verificación pendiente | Harold Avenia |
