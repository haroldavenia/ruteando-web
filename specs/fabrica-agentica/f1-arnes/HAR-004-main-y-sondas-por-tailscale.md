# HAR-004: Rama base main y sondas API por Tailscale

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `fabrica-agentica` / `f1-arnes` |
| Depende de | HAR-002 |
| Issue | #104 |
| Rama | `chore/104-main-y-sondas-tailscale` |
| Pull Request | #105 |
| Repo / componente | ruteando-web (línea AngularJS) |
| ADR relacionados | 0001 (reemplazado), 0008 (nuevo) |
| Autor / Fecha | Claude (Cowork) a petición de Harold Avenia / 2026-12-04 |

## 1. Objetivo y contexto

La línea Angular 21 (`ng-ruteando`) se descartó (Harold Avenia, 2026-12-04). La rama `angularjs-main` pasó a llamarse `main` y es la rama por defecto; Angular 21 queda en `archive/angular21` y en la etiqueta `angular21-final`. El repositorio sigue nombrando `angularjs-main` en workflows, herramientas y guías, y ADR-0001 describe la situación anterior.

El backend de desarrollo se movió a AWS y solo es accesible por la red privada Tailscale (`hanoit` → IP Tailscale, certificado nuevo con `CN=hanoit` y SAN de esa IP). Las sondas ya pasan en la máquina de la persona (`npm run test:api`, 6/6, 2026-12-04). El job `api-probes` de GitHub no puede llegar al backend sin entrar a Tailscale y, como `main` no era la rama por defecto, su horario nunca se disparaba.

Al revisar el `.env` apareció una comilla sin cerrar que corrompía la cuenta de pruebas *basic*: no hay ninguna comprobación del `.env` frente a `.env.example`.

## 2. Historia de usuario

Como responsable de ingeniería, quiero que el repositorio refleje que `main` es la línea AngularJS y que las sondas contra el backend de AWS se ejecuten solas en GitHub por Tailscale, para detectar a diario los cambios del backend sin exponerlo a internet.

## 3. Alcance

**Incluye**: rama base `main` en workflows, herramientas y guías; ADR-0008 que reemplaza a ADR-0001; `api-probes.yml` por Tailscale con el environment `test`; certificado público del backend de AWS versionado; comprobación del `.env`.

**Excluye**: specs y evidencias de historias cerradas (FND-001 a FND-005, HAR-002) que nombran `angularjs-main` como hecho histórico; configuración de GitHub, AWS y Tailscale (la hace la persona).

**Archivos autorizados**

- `.github/workflows/ci.yml`
- `.github/workflows/pr-conventions.yml`
- `.github/workflows/security.yml`
- `.github/workflows/api-probes.yml`
- `docs/architecture/adr/0001-github-flow-y-rama-base.md`
- `docs/architecture/adr/0008-main-linea-angularjs.md`
- `docs/architecture/adr/README.md`
- `docs/engineering/github-flow.md`
- `docs/engineering/calidad-y-ci.md`
- `docs/agent-workflow/sandbox.md`
- `config/certs/README.md`
- `config/certs/backend-public.pem`
- `.env.example`
- `package.json`
- `tools/specs.mjs`
- `tools/check-env.mjs`
- `tools/test/specs.test.mjs`
- `tools/test/check-env.test.mjs`
- `tests/tools/arnes.test.mjs`
- `AGENTS.md`
- `.agents/rules/github-flow.md` (ADR-0008; D3)
- `.agents/skills/iniciar-historia/SKILL.md` (ADR-0008; D3)
- `.github/pull_request_template.md` (ADR-0008; D3)
- `docs/plan/README.md` (ADR-0008; D3)
- `specs/fabrica-agentica/f1-arnes/HAR-001-arnes-ruteando-web.md` (solo estado; D4)
- `specs/fabrica-agentica/f1-arnes/HAR-003-memoria-y-contexto.md` (solo estado; D4)
- `specs/fabrica-agentica/f1-arnes/evidencia/HAR-004/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Workflows, herramientas y guías usan `main` como rama base; `angularjs-main` solo aparece en ADR-0001, ADR-0008 y en specs y evidencias cerradas.
- **RF-2** — ADR-0008 registra la decisión (Angular 21 descartada, `main` = línea AngularJS, archivo `archive/angular21` y etiqueta `angular21-final`) y ADR-0001 pasa a «Reemplazado por ADR-0008».
- **RF-3** — `api-probes.yml` usa el environment `test`, entra a Tailscale con `tailscale/github-action` y el secret `TAILSCALE_AUTHKEY`, resuelve `hanoit` con `vars.BACKEND_HOST_IP`, valida TLS con el certificado versionado y se ejecuta a diario y a mano; nunca en pull requests.
- **RF-4** — El certificado público del backend de AWS se versiona en `config/certs/backend-public.pem` (sin clave privada), con su huella en `config/certs/README.md`; `.env.example` lo usa por defecto y explica la resolución de `hanoit` por Tailscale.
- **RF-5** — `npm run check:env` compara `.env` con `.env.example`: lista claves que faltan, detecta comillas sin cerrar y valores con `#` sin comillas, y nunca imprime valores.
- **RF-6** — `specs.mjs lint` reconoce dependencias de cualquier iniciativa (`HAR-*`), no solo de la migración.

**No funcionales**

- **RNF-1** (seguridad) — Ningún secreto en el repositorio ni en logs; la clave de Tailscale solo en el environment `test`; el backend no se expone a internet.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado el repositorio, Cuando busco `angularjs-main` fuera de ADR-0001, ADR-0008 y specs/evidencias cerradas, Entonces no aparece; y `node tools/specs.mjs pr <ID>` imprime `--base main`.
- **CA-2** (RF-2) — Dado `docs/architecture/adr/`, Entonces ADR-0008 está «Aceptado» y ADR-0001 dice «Reemplazado por ADR-0008».
- **CA-3** (RF-3) — Dado `api-probes.yml`, Entonces declara `environment: test`, `schedule` y `workflow_dispatch` sin `pull_request`, usa `tailscale/github-action` con `secrets.TAILSCALE_AUTHKEY`, mapea `hanoit` a `vars.BACKEND_HOST_IP` y `BACKEND_CA_FILE` apunta al certificado versionado.
- **CA-4** (RF-4) — Dado `config/certs/backend-public.pem`, Entonces es un único certificado público con `CN=hanoit`, sin clave privada, y su huella SHA-256 coincide con la de `config/certs/README.md`.
- **CA-5** (RF-5) — Dado un `.env` con una comilla sin cerrar, una clave ausente y un valor con `#` sin comillas, Cuando ejecuto `check:env`, Entonces sale 1, nombra las tres claves y no imprime ningún valor.
- **CA-6** (RF-6) — Dado una spec que depende de `HAR-002`, Cuando ejecuto `node tools/specs.mjs lint <ID>`, Entonces la dependencia cuenta como existente.

## 6. Diseño y restricciones técnicas

- `tools/specs.mjs`: el comando impreso por `pr` usa `--base main`.
- `tools/check-env.mjs` sin dependencias, con `parse`/`check` exportados para pruebas; lee `.env` y `.env.example` de la raíz.
- `api-probes.yml`: `tailscale/github-action` fijada por SHA del tag `v3` (`6cae46e2…`), con `authkey` y `tags: tag:ci`; el paso de `hosts` valida `vars.BACKEND_HOST_IP` con `net.isIP` y la URL https antes de escribir, sin mostrar valores.
- `specs.mjs`: `context()` carga todas las iniciativas (`allSpecs`); `next`, `context`, `issue`, `lint`, `dod` y `estado` conocen las HAR-*; `lint --all` valida la migración y las specs abiertas de otras iniciativas.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[HAR-004 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | herramienta | `tests/tools/arnes.test.mjs`, `tools/test/specs.test.mjs` |
| T-2 | CA-2 | herramienta | `tests/tools/arnes.test.mjs` |
| T-3 | CA-3 | herramienta | `tests/tools/arnes.test.mjs` |
| T-4 | CA-4 | herramienta | `tests/tools/arnes.test.mjs` |
| T-5 | CA-5 | herramienta | `tools/test/check-env.test.mjs` |
| T-6 | CA-6 | herramienta | `tools/test/specs.test.mjs` |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: HAR-002 (Hecha). Configuración hecha por la persona: rama `main` por defecto, environment `test` con `TAILSCALE_AUTHKEY` y `BACKEND_HOST_IP`.
- Riesgos: la clave de Tailscale caduca (máximo 90 días si es una auth key); conviene un OAuth client de Tailscale. Si el environment `test` no tiene los *secrets* de la cuenta de pruebas, el job falla con `API_REQUIRED=1` (comportamiento buscado).
- Observación Baja del contendiente (verificación focalizada, no bloquea): una comilla sin cerrar seguida de una clave opcional cuyo valor tiene comillas internas puede no detectarse; `npm run test:api` lo revelaría (valor vacío o corrupto).
- Pendiente de la persona: cerrar el puerto 8000 a internet en el Security Group, rotar las contraseñas de prueba y limitar `tag:ci` en las ACL de Tailscale al puerto 8000 de la máquina de AWS.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/tools/arnes.test.mjs`, `tools/test/specs.test.mjs` | `e1d30f70`, `c08afc5a`, `b6069ec5` | `evidencia/HAR-004/2026-12-04-implementador.md` (adenda), `2026-12-04-validador.md`, `2026-12-04-contendiente.md` (focalizada `b6069ec5`: APROBADO), `2026-12-04-calidad-seguridad.md`; `npm test` 116/116 en Windows; CI del PR |
| CA-2 | `tests/tools/arnes.test.mjs` | `c08afc5a` | `evidencia/HAR-004/2026-12-04-implementador.md` (adenda), `2026-12-04-validador.md`, `2026-12-04-contendiente.md` (focalizada `b6069ec5`: APROBADO), `2026-12-04-calidad-seguridad.md`; `npm test` 116/116 en Windows; CI del PR |
| CA-3 | `tests/tools/arnes.test.mjs` | `e1d30f70`, `b6069ec5` | `evidencia/HAR-004/2026-12-04-implementador.md` (adenda), `2026-12-04-validador.md`, `2026-12-04-contendiente.md` (focalizada `b6069ec5`: APROBADO), `2026-12-04-calidad-seguridad.md`; `npm test` 116/116 en Windows; CI del PR — `npm run test:api` 6/6 por Tailscale en la máquina de la persona; primera ejecución en GitHub tras el merge |
| CA-4 | `tests/tools/arnes.test.mjs` | `e1d30f70`, `c08afc5a` | `evidencia/HAR-004/2026-12-04-implementador.md` (adenda), `2026-12-04-validador.md`, `2026-12-04-contendiente.md` (focalizada `b6069ec5`: APROBADO), `2026-12-04-calidad-seguridad.md`; `npm test` 116/116 en Windows; CI del PR |
| CA-5 | `tools/test/check-env.test.mjs` | `e1d30f70`, `b6069ec5` | `evidencia/HAR-004/2026-12-04-implementador.md` (adenda), `2026-12-04-validador.md`, `2026-12-04-contendiente.md` (focalizada `b6069ec5`: APROBADO), `2026-12-04-calidad-seguridad.md`; `npm test` 116/116 en Windows; CI del PR |
| CA-6 | `tools/test/specs.test.mjs` | `e1d30f70`, `b6069ec5` | `evidencia/HAR-004/2026-12-04-implementador.md` (adenda), `2026-12-04-validador.md`, `2026-12-04-contendiente.md` (focalizada `b6069ec5`: APROBADO), `2026-12-04-calidad-seguridad.md`; `npm test` 116/116 en Windows; CI del PR |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Decisión | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-04 | Se crea tras el cambio de rama base (`angularjs-main` → `main`) y el backend en AWS por Tailscale | Decisión de Harold Avenia: línea Angular 21 descartada | Harold Avenia |
| 2026-12-04 | **[D1]** El certificado del backend de AWS se versiona con el nombre que ya usa el `.env`: `config/certs/backend-public.pem`; `hanoit-dev.pem` se conserva para un backend local y el README de `config/certs` explica cuál es cuál | Decisión de Harold Avenia | Harold Avenia (2026-12-04) |
| 2026-12-04 | **[D2]** Las sondas en GitHub corren todos los días a las 10:17 UTC (5:17 en Colombia) y a mano (`gh workflow run api-probes.yml`) | Detectar cambios del backend antes de la jornada (opción B) | Harold Avenia (2026-12-04) |
| 2026-12-04 | Estado → Lista | — | Harold Avenia |
| 2026-12-04 | **[D3]** Correcciones del ciclo 1 de revisión (contendiente PASS WITH GAPS, calidad-seguridad con observaciones): `check:env` detecta BOM y valores que empiezan por `#`, acepta multilínea con `=` y nunca nombra fragmentos que no parecen variables; `specs.mjs` conoce las HAR-* en `next`, `context`, `issue` y `lint --all`; `api-probes` valida IP y URL antes de escribir en `/etc/hosts` y fija la acción de Tailscale por SHA; las guías remiten a ADR-0008. Alcance: `github-flow.md`, `iniciar-historia`, plantilla de PR y `docs/plan/README.md` | Revisiones del 2026-12-04 | Harold Avenia (2026-12-04) |
| 2026-12-04 | **[D4]** `lint --all` valida también las specs abiertas de otras iniciativas; HAR-001 y HAR-003 (ya fusionadas, en «En revisión» y «Borrador») pasan a Hecha por la persona; las HAR cerradas en formato anterior no se revalidan | Si no, el CI fallaría por su formato antiguo | Harold Avenia (2026-12-04) |
| 2026-12-04 | Estado → Hecha | — | Harold Avenia |
| 2026-12-09 | CA-3: primera ejecución de `api-probes` en GitHub en verde (ejecución 48407082919, 6/6 sondas por Tailscale); PR #105 en la cabecera (registrado en HAR-005) | Cierre de la verificación pendiente | Harold Avenia |
