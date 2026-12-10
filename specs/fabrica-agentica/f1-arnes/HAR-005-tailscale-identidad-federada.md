# HAR-005: Sondas por Tailscale con identidad federada

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `fabrica-agentica` / `f1-arnes` |
| Depende de | HAR-004 |
| Issue | #113 |
| Rama | `chore/113-tailscale-identidad-federada` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | ruteando-web (línea AngularJS) |
| ADR relacionados | 0008 |
| Autor / Fecha | Claude (Cowork) a petición de Harold Avenia / 2026-12-09 |

## 1. Objetivo y contexto

El job `api-probes` (HAR-004) ya pasó en GitHub (ejecución 48407082919, 6/6 sondas por Tailscale), pero entra a la red con una *auth key* (`TAILSCALE_AUTHKEY`): es un secreto de larga duración que caduca y, en la primera ejecución, el runner se unió sin etiqueta y con los permisos de la persona. La persona ya creó en Tailscale las etiquetas (`tag:ci`, `tag:backend`, `tag:backend-local`), la política que solo deja a `tag:ci` llegar a `tag:backend` por `tcp:8000`, y una credencial federada (OpenID Connect, emisor GitHub Actions, sujeto `repo:haroldavenia/ruteando-web:environment:test`, alcance Auth Keys de escritura, `tag:ci`), guardada como `TS_OAUTH_CLIENT_ID` y `TS_AUDIENCE` en el environment `test`.

## 2. Historia de usuario

Como responsable de ingeniería, quiero que el runner de sondas entre a Tailscale con una identidad federada de corta duración y etiquetada `tag:ci`, para no guardar claves de larga duración y limitar lo que el runner puede alcanzar.

## 3. Alcance

**Incluye**: `api-probes.yml` con `tailscale/github-action` v4.4.0 fijada por SHA, `oauth-client-id` + `audience` + `tags: tag:ci` y `id-token: write` solo en el job; quitar los *secrets* de la cuenta *basic* que ninguna sonda usa; `upload-artifact` v7; registrar la primera ejecución verde en HAR-002 y HAR-004 y el PR #105 en la cabecera de HAR-004.

**Excluye**: configuración de Tailscale, GitHub y AWS (la hace la persona): revocar la *auth key* antigua y borrar `TAILSCALE_AUTHKEY`, cerrar el puerto 8000 en el Security Group, rotar contraseñas de prueba.

**Archivos autorizados**

- `.github/workflows/api-probes.yml`
- `tests/tools/arnes.test.mjs`
- `specs/fabrica-agentica/f1-arnes/HAR-002-arnes-evidencia-sin-omisiones.md` (solo §11)
- `specs/fabrica-agentica/f1-arnes/HAR-004-main-y-sondas-por-tailscale.md` (cabecera y §11)
- `specs/fabrica-agentica/f1-arnes/evidencia/HAR-005/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — `api-probes.yml` entra a Tailscale con `tailscale/github-action` fijada por SHA del tag `v4.4.0`, `oauth-client-id: secrets.TS_OAUTH_CLIENT_ID`, `audience: secrets.TS_AUDIENCE` y `tags: tag:ci`; el job declara `permissions` con `contents: read` e `id-token: write`; no queda `authkey`, `oauth-secret` ni `TAILSCALE_AUTHKEY`.
- **RF-2** — El job solo recibe los *secrets* que usa (`BACKEND_URL`, `SDD_TEST_EMAIL`, `SDD_TEST_PASSWORD` y los de Tailscale), siempre como `clave: ${{ secrets.NOMBRE }}` y nunca interpolados en `run:`; la cuenta de pruebas (`SDD_TEST_EMAIL`, `SDD_TEST_PASSWORD`) solo llega al paso `npm run test:api`; publica el JUnit con `actions/upload-artifact@v7`.

**No funcionales**

- **RNF-1** (seguridad) — Ningún secreto de larga duración para Tailscale; el token OIDC solo lo obtiene un job del environment `test` de este repositorio; ningún valor se imprime.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado `api-probes.yml`, Entonces usa `tailscale/github-action@064b10558093f38325e838ddea35486bdc6b1d5c # v4.4.0` con `oauth-client-id`, `audience` y `tags: tag:ci`, `id-token: write` aparece una sola vez y en el bloque `permissions` del job (nunca a nivel de workflow) y no aparece `authkey`, `oauth-secret` ni `TAILSCALE_AUTHKEY`.
- **CA-2** (RF-2) — Dado `api-probes.yml` sin sus comentarios, Entonces toda línea que nombra `secrets` tiene la forma `clave: ${{ secrets.NOMBRE }}`, los nombres son exactamente `BACKEND_URL`, `SDD_TEST_EMAIL`, `SDD_TEST_PASSWORD`, `TS_OAUTH_CLIENT_ID` y `TS_AUDIENCE`, `SDD_TEST_*` solo aparece en el `env` del paso de sondas y el JUnit se publica con `actions/upload-artifact@v7`.
- **CA-3** (RF-1) — Dado el repositorio, Entonces ningún workflow usa `TAILSCALE_AUTHKEY` ni `authkey` y `api-probes` solo corre en el environment `test`, a diario y a mano; y Dado el merge en `main`, Cuando la persona lanza `gh workflow run api-probes.yml`, Entonces el job pasa (6/6 sondas) y el nodo efímero aparece en Tailscale con `tag:ci`.

## 6. Diseño y restricciones técnicas

- `tailscale/github-action` v4.4.0 (`064b1055…`) instala Tailscale 1.104.4 por defecto; no se fija `version`.
- `permissions` a nivel de job (sustituye a la de nivel de workflow para ese job): `contents: read`, `id-token: write`.
- La prueba `[HAR-004 CA-3]` deja de exigir la versión `v3` y `TAILSCALE_AUTHKEY`: comprueba fijación por SHA y `tags: tag:ci`.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[HAR-005 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | herramienta | `tests/tools/arnes.test.mjs` |
| T-2 | CA-2 | herramienta | `tests/tools/arnes.test.mjs` |
| T-3 | CA-3 | herramienta + manual | `tests/tools/arnes.test.mjs`; ejecución de `api-probes` tras el merge (identificador en la evidencia) |

## 8. Excepciones de cobertura

Ninguna (sin código de producto).

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: HAR-004 (Hecha). Configuración de la persona: credencial federada y *secrets* `TS_OAUTH_CLIENT_ID` y `TS_AUDIENCE` en `test`.
- Riesgos: si el sujeto de la credencial no coincide exactamente (`repo:haroldavenia/ruteando-web:environment:test`), Tailscale rechaza el token y el job falla al entrar a la red; `TAILSCALE_AUTHKEY` se conserva hasta que CA-3 pase.
- Después de CA-3 (la persona): revocar la *auth key* antigua y borrar `TAILSCALE_AUTHKEY` y `SDD_TEST_TENANT_ID` (ninguna sonda lo lee) del environment `test`.
- Pendiente (fuera de alcance, D1): fijar por SHA `actions/checkout`, `actions/setup-node` y `actions/upload-artifact` en todos los workflows del repositorio en una historia propia; hoy siguen la convención `@vN` del repositorio (H-2 de calidad-seguridad).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/tools/arnes.test.mjs` | `dd41974b`, `0ba42cfd` | `evidencia/HAR-005/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `0ba42cfd`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md`; `npm test` 118/118 en Windows; CI del PR #114 |
| CA-2 | `tests/tools/arnes.test.mjs` | `dd41974b`, `0ba42cfd` | `evidencia/HAR-005/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `0ba42cfd`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md`; `npm test` 118/118 en Windows; CI del PR #114 |
| CA-3 | `tests/tools/arnes.test.mjs` | `0ba42cfd` | `evidencia/HAR-005/2026-12-10-implementador.md` (adenda), `2026-12-10-1-validador.md`, `2026-12-10-2-contendiente.md` (focalizada `0ba42cfd`: `2026-12-10-4-contendiente.md`, APROBADO), `2026-12-10-3-calidad-seguridad.md`; `npm test` 118/118 en Windows; CI del PR #114 — ejecución real de `api-probes` con identidad federada tras el merge (`gh workflow run api-probes.yml`; su identificador se registra en la siguiente historia, como en HAR-004) |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Decisión | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-09 | Se crea tras configurar etiquetas, política y credencial federada en Tailscale | Endurecer el acceso del runner (pendiente de HAR-004 §9) | Harold Avenia |
| 2026-12-09 | Estado → Lista | — | Harold Avenia |
| 2026-12-10 | **[D1]** Correcciones del ciclo 1 de revisión (contendiente PASS WITH GAPS, 2 Media): CA-3 remite a RF-1 para que `lint`, `issue` y `dod` lo vean, con prueba `[HAR-005 CA-3]` además de la ejecución manual; pruebas de CA-1 y CA-2 sin falsos verdes (`id-token` solo en el job; cada `secrets` como `clave: ${{ secrets.NOMBRE }}`); la cuenta de pruebas solo en el paso de sondas y se retira `SDD_TEST_TENANT_ID` (Baja). El fijado por SHA de las acciones `actions/*` (Baja, H-2) queda fuera, en §9 | Revisiones del 2026-12-10 | Harold Avenia (2026-12-10) |
| 2026-12-10 | Estado → Hecha | — | Harold Avenia |
