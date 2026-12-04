# Informe contendiente — HAR-004 — 2026-12-04

- Agente / modelo efectivo: contendiente / Gemini Pro (subagente `model: pro`)
- Commit evaluado: `c08afc5a`
- Rama / worktree: `chore/104-main-y-sondas-tailscale`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple con observación | `git grep -n -i "angularjs-main"` confirma cero apariciones fuera de `ADR-0001`, `ADR-0008`, `HAR-004`, specs/evidencias cerradas (`FND-001`..`FND-005`, `HAR-002`) y sus propias aserciones (`tests/tools/arnes.test.mjs:153-159`, `tools/test/specs.test.mjs:632`); `tools/specs.mjs:662` imprime `--base main` (`[HAR-004 CA-1]` PASS). Quedan referencias indirectas a `ADR-0001` como fijador de rama base (Hallazgo #5). |
| CA-2 | Cumple | `docs/architecture/adr/0008-main-linea-angularjs.md:3,5,11-12` en estado `Aceptado`, reemplaza a `ADR-0001` y documenta `archive/angular21` y `angular21-final`; `docs/architecture/adr/0001-github-flow-y-rama-base.md:3` dice `Reemplazado por ADR-0008`; `docs/architecture/adr/README.md:7-8,14` coherente; `[HAR-004 CA-2]` PASS. |
| CA-3 | Cumple con observación | `.github/workflows/api-probes.yml:12-15,29,33,48-69` declara `environment: test`, `schedule` (`17 10 * * *`) y `workflow_dispatch` sin `pull_request`/`pull_request_target`/`workflow_run`, `tailscale/github-action@v3` con `secrets.TAILSCALE_AUTHKEY` y `tags: tag:ci`, `BACKEND_CA_FILE: config/certs/backend-public.pem`, variables/secretos pasados por `env:` sin interpolación en shell ni impresión en logs; `tests/api/_client.mjs` + `arnes-de-pruebas.api.test.mjs` con `API_REQUIRED=1` verificado sin fugas en `junit-api.xml`; verificado en vivo `6/6` por la persona el 2026-12-04. Falta validación defensiva de `BACKEND_HOST_IP` y esquema/hostname de `BACKEND_URL` (Hallazgo #4). |
| CA-4 | Cumple | `config/certs/backend-public.pem:1-24` contiene exactamente 1 bloque `BEGIN/END CERTIFICATE` sin `PRIVATE KEY` ni texto fuera del bloque; `X509Certificate` verifica `subject: CN=hanoit`, `issuer: CN=hanoit`, `SAN: DNS:hanoit, DNS:localhost, IP:127.0.0.1, IP:100.116.10.19`, vigencia `Dec 4 2026`–`Dec 4 2027`, huella SHA-256 `6D:66:AD:A0:07:EB:7D:95:FB:AC:CD:A6:5A:5C:11:CF:DA:9D:2D:68:33:6F:30:0F:0D:5B:E7:AC:20:B9:E4:1B` coincidente con `config/certs/README.md:7`; `[HAR-004 CA-4]` PASS. |
| CA-5 | Cumple con brechas | `tools/check-env.mjs` y `tools/test/check-env.test.mjs` (2/2 PASS, 100 % cobertura de líneas) cubren el caso nominal y evitan imprimir `m[2]`/`lines[i]` en los casos probados. Sin embargo, pruebas adversariales en `$env:TEMP` frente a `process.loadEnvFile` de Node 24 reproducen falsos verdes con BOM UTF-8 (`\uFEFF`) y `#` al inicio sin comillas (Hallazgo #1), así como fuga del prefijo previo a `=` en `extra` y falso positivo multilínea (Hallazgo #2). |
| CA-6 | Cumple con brechas | `tools/specs.mjs:131-136` resuelve `HAR-*` en `lint` (`[HAR-004 CA-6]` PASS) y `resolveSpec` lo soporta en `lint`/`context`/`dod`/`estado`, pero `next()`, `contextPack()`, `lint --all` e `issue` siguen ignorando `specs/fabrica-agentica/` (Hallazgo #3). |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Media | HAR-004 RF-5 / CA-5 (`tools/check-env.mjs`) | `tools/check-env.mjs:10,36` | En `$env:TEMP`, crear `.env` con: (a) `\uFEFFBACKEND_URL=https://hanoit:8000` (BOM UTF-8, habitual en PowerShell 5/Notepad) y (b) `SDD_TEST_PASSWORD=#Secreta123` (valor sin comillas empezando por `#`). Ejecutar `check-env.mjs` (`main`) y `process.loadEnvFile('.env')` en Node 24. Observado: `check:env` devuelve `exit 0` (`✔ .env correcto`), mientras `process.loadEnvFile` deja `process.env.BACKEND_URL === undefined` (crea `\uFEFFBACKEND_URL`) y `process.env.SDD_TEST_PASSWORD === ""` (trunca desde `#`). Esperado: ambos casos deben fallar (`exit 1`) advirtiendo del BOM/clave inválida y del `#` sin comillas. | Falsos verdes de `npm run check:env`: la persona recibe `✔ .env correcto` aunque `npm start` y `npm run test:api` fallen por `BACKEND_URL` ausente o contraseña vacía. |
| 2 | Media | HAR-004 RF-5, RNF-1 (`never print values`) | `tools/check-env.mjs:10,23-35,66` | En `$env:TEMP`, probar `.env` con: (a) un secreto/token alfanumérico con `=` suelto o tras comilla abierta (`YWJjZGVmZ2hpamts==` o `SDD_TEST_PASSWORD="unclosed\ndG9rZW5TZWNyZXRvMTIz=`) y (b) multilínea válido con `=` interno (`NOTE="line1\nFOO=bar\nline3"`). Observado: en (a) `KEY_LINE` captura la cadena previa al `=` y la imprime en stdout bajo `ℹ Claves que no están en .env.example (informativo): YWJjZGVmZ2hpamts` / `dG9rZW5TZWNyZXRvMTIz`; en (b) `parse` marca erróneamente `NOTE` como `unclosed` (cuando `process.loadEnvFile` sí lo acepta) y no avanza `i = j`, emitiendo `FOO` como clave extra. Esperado: líneas dentro de multilínea válida no deben tratarse como claves nuevas y tokens accidentales con `=`/`==` no deberían reflejarse sin advertencia segura. | Fuga parcial a stdout del prefijo anterior a `=` si un token base64 o par `clave=valor` queda suelto o dentro de un valor multilínea, además de falso positivo en multilíneas válidos con `=`. |
| 3 | Media | HAR-004 RF-6 / CA-6 (`tools/specs.mjs`) | `tools/specs.mjs:94-97,332-340,482-486,619,630` | Crear en `$env:TEMP` un repo con `HAR-002` en estado `Hecha` y `FND-010` en estado `Lista` con `Depende de: HAR-002`. Ejecutar `next(ctx.specs)`, `contextPack(...)`, `main(['lint','--all'])` y `main(['issue','HAR-002'])`. Observado: `next()` devuelve `{enCurso:[], listas:[], paraDoR:[]}` porque `st['HAR-002']` es `undefined`; `contextPack` muestra `Depende de: HAR-002 (?)`; `lint --all` (el que corre `ci / config`) omite todas las `HAR-*` (p. ej. `HAR-003` falla `lint` con `0 requisitos funcionales` sin que CI lo detecte); `issue HAR-002` falla con `✖ No existe la spec HAR-002`. Además `lint()` solo valida existencia y no alerta si una dependencia está `Descartada`. Esperado: soporte consistente de `HAR-*` en `next()`, `contextPack()`, `lint --all` e `issue`. | Cualquier historia de `migracion-api-v1` que dependa de una `HAR-*` queda bloqueada permanentemente en `next()` aunque la `HAR-*` esté `Hecha`, y las specs `HAR-*` quedan fuera del gate `lint --all` de CI. |
| 4 | Baja | HAR-004 RF-3 / RNF-1 (`.github/workflows/api-probes.yml`) | `.github/workflows/api-probes.yml:53-62` | Probar en Node 24 `new URL(u).hostname` con `u = 'hanoit:8000'` (sin esquema) y `u = 'https://user:MiSecreto@bad host'`. Observado: sin esquema, `new URL('hanoit:8000').hostname` devuelve `""` sin lanzar error y escribe `"$BACKEND_HOST_IP "` sin host en `/etc/hosts` con exit 0; si es URL inválida, Node imprime `input: '...'` en `TypeError [ERR_INVALID_URL]`; y `BACKEND_HOST_IP` no se valida con `net.isIP`, permitiendo líneas arbitrarias en `/etc/hosts` si `vars.BACKEND_HOST_IP` tuviera saltos de línea. (No hay inyección shell ni disparo desde PR/forks por usar `env:`, `schedule`/`workflow_dispatch` y `environment: test` en `main`). | Diagnóstico tardío u opaco si `secrets.BACKEND_URL` o `vars.BACKEND_HOST_IP` se configuran mal en el environment `test`; endurecimiento defensivo ausente en `/etc/hosts`. |
| 5 | Baja | HAR-004 RF-1 / ADR-0008 | `AGENTS.md:8`, `.agents/rules/github-flow.md:7`, `.agents/skills/iniciar-historia/SKILL.md:10`, `.github/pull_request_template.md:39`, `docs/plan/README.md:6` | `git grep -n "ADR-0001"` sobre archivos vivos fuera de `specs/*/evidencia/` e historia cerrada. Observado: `AGENTS.md:8` (autorizado en §3 de `HAR-004` y no modificado) y las guías/plantillas citadas siguen remitiendo a `ADR-0001` para conocer la rama base («La rama base de esta línea AngularJS se define en ADR-0001»), y `ADR-0001` define `angularjs-main`. Esperado: apuntar a `ADR-0008` / `main`. | Riesgo de confusión para agentes nuevos o colaboradores al leer `AGENTS.md` o la plantilla de PR, aunque `ADR-0001` lleva el aviso `Reemplazado por ADR-0008`. |

## Comandos ejecutados (literal)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git status --short -> exit 0 (chore/104-main-y-sondas-tailscale @ c08afc5a5559fb5abbec9f94d4582eb8c9c7fbe2; 3 M preexistentes en evidencia/HAR-002/ sin tocar)
node -v -> exit 0 (v24.22.3)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint HAR-004 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs lint --all -> exit 0 (41 specs: todas cumplen)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs next -> exit 0 (Borradores con dependencias cerradas: ACC-001, MAE-004)
node tools/specs.mjs legacy-scan -> exit 0 (Total 335; bloqueantes 0)
node tools/specs.mjs dod HAR-004 -> exit 1 (faltan informes de validador, contendiente, calidad-seguridad y filas de §10; 6/6 pruebas etiquetadas [HAR-004 CA-1..6] PASS)
npm test -> exit 1 en sandbox (107 pass, 5 fail en tests/tools/mock-api.test.mjs por EACCES 127.0.0.1:55624)
npm run coverage:tools -> exit 0 (62 pass, 0 fail; all files 99.26 %; check-env.mjs 100.00 % líneas / 96.30 % ramas; specs.mjs 99.86 % líneas)
git grep -n -i "angularjs-main" -- ':!specs/*/evidencia/*' ':!specs/migracion-api-v1/*' ':!specs/fabrica-agentica/f1-arnes/HAR-002*' -> exit 0
git grep -n "ADR-0001\|0001-github-flow" -- ':!specs/*/evidencia/*' -> exit 0
node $env:TEMP\adv-har004.mjs (inspección X509Certificate de backend-public.pem, 20 casos check-env vs util.parseEnv y casos URL; borrado al terminar) -> exit 0
node $env:TEMP\adv-har004-2.mjs (7 casos check-env vs process.loadEnvFile y pruebas specs.mjs con dependencias HAR-*; borrado al terminar) -> exit 0
node $env:TEMP\adv-har004-3.mjs (base64 ==, comillas impares y CRLF multilínea en check-env; borrado al terminar) -> exit 0
node --test --test-reporter=junit --test-reporter-destination="$env:TEMP\test-junit-api.xml" tests/api/arnes-de-pruebas.api.test.mjs (con API_REQUIRED=1 y BACKEND_URL=''; borrado al terminar) -> exit 1 (JUnit sin secretos)
```

## Limitaciones y no verificado
- **Independencia de modelo**: Limitación aceptada: misma familia Gemini por costo (D7). Sesión principal en `Gemini 4 Carbon` y contendiente en subagente `model: pro` (familia Gemini); no se simula independencia de familia.
- **Pruebas con sockets/red/navegador/binarios externos en sandbox**: en el sandbox de Antigravity fallan con `EACCES 127.0.0.1` las 5 pruebas de `tests/tools/mock-api.test.mjs` dentro de `npm test`, y no se ejecutaron Karma, `test:server`, E2E (`Playwright`), `test:api`, ESLint (`npx`), `npm audit` ni `gitleaks`. Se citan como verificados en `c08afc5a`:
  - **CI de `c08afc5a`**: verde en `ci.yml`, `security.yml` y `pr-conventions.yml`.
  - **Verificación externa de la persona en Windows**: `npm test` (`112/112`, 0 fallos), `npm run check:env` (`exit 0`, sin valores impresos), `npm run test:api` por Tailscale (`6/6`, 2026-12-04).
  - **Verificación externa en VM Linux**: `node --test "tools/test/*.test.mjs" "tests/tools/*.test.mjs"` (`112 pass, 0 fail`), `npm run coverage:tools` (`99,26 %`), `npx -y eslint@10.15.0 tools tests/tools` (`exit 0`).
- **Archivo excluido por instrucción**: no se leyó `specs/fabrica-agentica/f1-arnes/evidencia/HAR-004/2026-12-04-implementador.md` ni `.env`.

## Verificación focalizada b6069ec5

| Hallazgo | Estado (Cerrado/Abierto) | Evidencia / prueba |
| --- | --- | --- |
| `#1` (Media — falsos verdes en `check:env` con BOM UTF-8 y `#` sin comillas) | Cerrado | `tools/check-env.mjs:22-23,44-45,58,75,81` y pruebas `[HAR-004 CA-5]` en `tools/test/check-env.test.mjs` (`58/58` PASS). Re-ejecución en `$env:TEMP`: `\uFEFFBACKEND_URL=https://hanoit:8000` devuelve `exit 1` (aviso BOM) y `SDD_TEST_PASSWORD=#Secreta123` devuelve `exit 1` nombrando `SDD_TEST_PASSWORD`. |
| `#2` (Media — fuga de prefijo previo a `=` en tokens y falso positivo multilínea con `=`) | Cerrado | `tools/check-env.mjs:13,38-42,62-63,80` (`ENV_NAME`, `raras`, multilínea). Re-ejecución en `$env:TEMP`: `YWJjZGVmZ2hpamts==` y `SDD_TEST_PASSWORD="unclosed\ndG9rZW5TZWNyZXRvMTIz=` no imprimen ningún prefijo de token (solo `1 líneas que no parecen variables`); `NOTE="line1\nFOO=bar\nline3"\nB=2` devuelve `exit 0`. |
| `#3` (Media — `HAR-*` ignoradas en `next`, `contextPack`, `lint --all` e `issue`) | Cerrado | `tools/specs.mjs:95-98,113-116,338-340,489,621,628-629,640` y prueba `[HAR-004 CA-6]` en `tools/test/specs.test.mjs`. `node tools/specs.mjs lint --all` valida 42 specs (`42 specs: todas cumplen`); re-ejecución en `$env:TEMP` con `HAR-002` `Hecha`, `HAR-003` `Borrador` inválida y `FND-010` `Lista` (`Depende de: HAR-002`): `next` devuelve `listas: ['FND-010']`, `contextPack` muestra `Depende de: HAR-002 (Hecha)`, `lint --all` falla con `DoR HAR-003` (`exit 1`) e `issue HAR-002` devuelve `[HAR-002] Titulo` (`exit 0`). |

### Nuevas entradas probadas sobre las correcciones (2 / 2)
1. **Corrección `#1/#2` (`tools/check-env.mjs`)**: `.env` con `A="sin cerrar\nB=valor "con comilla"\nC=1` y `.env.example` con `A=\nC=\n# [opcional]\nB=`. Observado: `checkEnv.main` devuelve `exit 0` (`✔ .env correcto (no se muestra ningún valor)`) porque `tools/check-env.mjs:41` solo trata una línea `KEY_LINE` siguiente como otra asignación si su valor empieza por comilla (`QUOTES.includes(next[2].trim()[0])`), mientras `node:util.parseEnv` absorbe `B` dentro de `A` (`{ A: 'sin cerrar\nB=valor ', C: '1' }`). Clasificación: **Observación (no bloquea)** (severidad Baja: requiere simultáneamente comilla sin cerrar, otra clave opcional o ausente de la plantilla y una comilla interna sin abrir al inicio de su valor).
2. **Corrección `#3` (`tools/specs.mjs`)**: repo en `$env:TEMP` con `HAR-004` en `Lista`, `HAR-002` en `Descartada`, `FND-010` (`Depende de: HAR-004`) y `FND-011` (`Depende de: HAR-002`), más `main(['context', 'HAR-004'])` y `main(['dod', 'HAR-004'])`. Observado: `next` devuelve `listas: ['FND-011']` (mantiene bloqueada `FND-010` hasta cierre de `HAR-004`), `context HAR-004` devuelve `exit 0` con `# Contexto HAR-004` y `dod HAR-004` evalúa `== DoD HAR-004`. Sin brechas.

### Comandos ejecutados y verificación externa citada (`b6069ec5`)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD -> exit 0 (chore/104-main-y-sondas-tailscale @ b6069ec57ddccbeda3841b88ddef5cbe7ecec816)
git status --short -> exit 0 (limpio, sin cambios ni archivos temporales)
node --test tools/test/check-env.test.mjs tools/test/specs.test.mjs tests/tools/arnes.test.mjs -> exit 0 (58 pass, 0 fail)
node tools/specs.mjs lint --all -> exit 0 (42 specs: todas cumplen)
node $env:TEMP\repro-har004-b6069ec5.mjs (re-ejecución #1..#3; borrado al terminar) -> exit 0
node $env:TEMP\new2-har004-b6069ec5.mjs (2 entradas nuevas sobre #1..#3; borrado al terminar) -> exit 0
```
- **Verificación externa y CI en `b6069ec5` citados**: persona en Windows (`npm test` `116/116`, `npm run check:env` `exit 0`), VM Linux (`node --test tools/test tests/tools` `116/116`, `npm run coverage:tools` OK, ESLint `0`, `validate-harness` OK) y CI del PR en verde.

Veredicto focalizado: APROBADO
