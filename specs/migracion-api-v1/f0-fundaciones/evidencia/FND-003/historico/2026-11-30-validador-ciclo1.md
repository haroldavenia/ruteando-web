# Informe validador — FND-003 — 2026-11-30

- Agente / modelo efectivo: validador (subagente, contexto limpio) / modelo heredado de la sesión (`inherit`); Antigravity no expone al subagente el nombre exacto del modelo → no verificado
- Commit evaluado: `cc9163e3f56024a063fa13a4aa39c0a65227ba84` (código idéntico a `16cc8c0d`; `16cc8c0d..cc9163e3` solo añade `evidencia/FND-003/2026-11-30-ci-16cc8c0d.md`)
- Rama / worktree: `feat/85-master-domains-units` (base `angularjs-main`), worktree principal, solo lectura

## Veredicto
PASS WITH GAPS

Los 8 CA cumplen en el código y en pruebas etiquetadas con aserciones sobre el resultado observable, y los reproduje en proceso con Node. Los huecos: (a) en el sandbox no arranca Karma/ChromeHeadless, así que los resultados Karma, E2E y lint vienen de la CI de `16cc8c0d` y de la verificación externa de `6045056a`, no de una ejecución mía; (b) las sondas T-8 y T-10 (`npm run test:api`) contra el backend real no se han ejecutado, y la §9 lo sigue dejando pendiente.

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | Código: `master_domains.js:45-55`. La promesa queda en caché por código, así que las llamadas concurrentes comparten la misma petición. Pruebas: `master_domains.spec.js:19` (`expectGET` único y `a` igual a `b`) y `:29` (`verifyNoOutstandingRequest` tras la carga). Reproducción en proceso: `OK CA-1 una petición para dos llamadas`. Karma: verificación externa `test:unit --spec FND-003` → 28 SUCCESS (cuadra con las 19 + 9 pruebas FND-003 que conté) y CI `test-and-coverage` pass en 16cc8c0d |
| CA-2 | Cumple | Código: `master_domains.js:36-42` (ordena por `sortOrder`; `null` al final, desempate por `key`) y `:57-61` (filtra `active`). Pruebas: `master_domains.spec.js:41` (MeasurementUnit inactivo excluido → `['g','cm3','a','m']`), `:55` (`audit_actions`), `:69` (los 12 enum + MU del fixture salen completos). Contrato: `master_domains.contract.spec.js:5` (forma `{key,label,active,sortOrder}`) y `:19` (enum siempre activos). Coincide con `endpoints.md:161-176` y `migration-guide.md:936`. Reproducción: `OK CA-2 12 enums + MU completos`. Integración: verificación externa 19 SUCCESS, CI pass |
| CA-3 | Cumple | Código: `master_domains.js:64-71` (busca en `values`, que incluye inactivos; si no encuentra la clave, devuelve la clave). Pruebas: `master_domains.spec.js:84` (inactivo `returned` → `'Returned'` y ausente de `activeValues`), `:99` (claves del fixture) y `:262` (filtro `domainLabel`). Karma vía externa/CI |
| CA-4 | Cumple | Código: `master_domains.js:47-52` (`$log.warn` con dominio y `error.code`; fallback ordenado; el fallo no se cachea). Pruebas: `master_domains.spec.js:114` (500 → claves del fallback, `fallback:true`, 1 warn), `:130` (mensaje con `RestrictionType` e `INTERNAL_ERROR`; reintento con datos reales), `:148` (estado 0 → `NETWORK_ERROR`), `:160`; `contract.spec.js:42` (el fallback coincide con las claves activas del fixture para los 13 dominios). Reproducción: `OK CA-4` y el warn `[MasterDomains] RestrictionType: usando fallback local (INTERNAL_ERROR)` |
| CA-5 | Cumple (ver H1) | Código: `master_domains.js:86-92` (`session:ended` y `tenant:changed` vacían `cache` y `resolved`). `units.js:73` también invalida en `session:ended`. Pruebas: `master_domains.spec.js:180`, `:194` (después del evento se usa el dato nuevo), `:206-220` (caché síncrona del filtro), `:222` y `:236` (respuestas en vuelo del tenant anterior). Reproducción: `OK CA-5 session:ended → nueva petición` |
| CA-6 | Cumple (la parte de sonda T-8 no está verificada) | Código: `units.js:76-94`. Pruebas: `units.spec.js:16` (`'2500 kg'`, `'12 m³'`, `toApi('weight','2,5')` = 2500), `:40`, `:55` (resultados enteros; ida y vuelta), `:80`, `:101`, `:162` (`/units` una vez por sesión, reintento tras error). Reproducción: los 3 valores del CA dan OK. La sonda `tests/api/master-domains-svc.api.test.mjs:7` no se ha ejecutado |
| CA-7 | Cumple (la parte de sonda T-10 no está verificada) | El fixture recapturado trae `Role` = `super_admin, tenant_admin, agent, driver`, que coincide con `endpoints.md:165-166` y `migration-guide.md:156`. El servicio no transforma claves (`master_domains.js:47`). Pruebas: `master_domains.spec.js:250` y `contract.spec.js:28` (`/^[a-z_]+$/`, servidas tal cual, fallback igual al fixture). Reproducción: `label('Role','tenant_admin')` → `Tenant Admin`. La sonda `api.test.mjs:14` no se ha ejecutado |
| CA-8 | Cumple | Código: `units.js:13-46` (D4: idioma → locale, decimal tomado de `Intl...formatToParts`, regex sin separador de miles) y `:80/:90` (`$translate.use()` en cada llamada). Pruebas: `units.spec.js:110` (es), `:120` (en), `:129` (es_AR, idioma desconocido o vacío → es-CO, cambio de idioma en caliente). Reproducción en Node 24 con ICU: los 13 casos literales del CA dan OK |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| H1 | Media (observación, fuera del alcance de la spec) | RF-5 | `master_domains.js:91-92`, `units.js:73` | `git grep -n -e 'session:ended' -e 'tenant:changed' HEAD -- master/js specs docs` solo devuelve los `$on` de estos servicios y la propia spec. Ningún código emite esos eventos y ninguna spec (ACC-001 / FND-002) se compromete a emitirlos | Hoy la invalidación al cerrar sesión o cambiar de tenant no ocurre en la app real. CA-5 se cumple tal como está redactado («Dado el evento»), pero el contrato del evento no está escrito en ningún sitio. Conviene registrarlo como dependencia (p. ej. en ACC-001) para que el logout lo emita |
| H2 | Baja | RNF-2 / robustez | `master_domains.js:78,83` | Script en proceso: `domainLabel('constructor','PackageStatus')` devuelve una `function` y `'__proto__'` devuelve un `object` (el mapa `resolved` es `{}` y no `Object.create(null)` / `hasOwnProperty`) | En una plantilla se pintaría el código de la función en lugar de la clave. Las claves vienen del backend o de los datos; el riesgo es bajo |
| H3 | Baja | RF-4 | `master_domains.js:75-84` | `labelNow` con el backend en 500 → el mapa síncrono se rellena con el fallback (etiqueta = clave). Si después el backend responde, el filtro no vuelve a pedir el dominio (0 peticiones nuevas) hasta que se invalide | `values()` sí reintenta, pero `domainLabel` muestra claves crudas el resto de la sesión. RF-4 no exige recuperación |
| H4 | Baja | CA-6 «sin pérdida» | `units.js:93` | `toApi('weight','99999999999999')` → `99999999999999000`, por encima de `Number.MAX_SAFE_INTEGER`. Además acepta negativos (`'-2,5'` → -2500) | No es exacto con magnitudes absurdas. La validación de rango corresponde a los formularios (PAQ/JOR); conviene que esas specs la exijan |
| H5 | Gap | §9 / T-8, T-10 | `tests/api/master-domains-svc.api.test.mjs` | No hay evidencia de `npm run test:api` contra BACKEND_URL; tampoco hay `.env` ni red en el sandbox | CA-6 (unidades reales) y CA-7 (Role en vivo) solo se apoyan en el fixture recapturado. No pude verificar su procedencia en vivo (el commit 9e8182e4 no documenta cómo se capturó) |
| O1 | Observación | Alcance | `git diff --name-only` | Todos los archivos cambiados están en la §3, más la spec misma (la edita el orquestador) | Correcto. `legacy-scan` = 0 |

## Comandos ejecutados (literal)
```
git rev-parse HEAD -> exit 0 (cc9163e3f56024a063fa13a4aa39c0a65227ba84)
git diff angularjs-main...HEAD --name-only -> exit 0 (13 archivos, todos en la §3 o la spec)
git diff 6045056a 16cc8c0d --stat -> exit 0 (units.js +1 línea /* global Intl */ + evidencia)
git diff 16cc8c0d cc9163e3 --stat -> exit 0 (solo ci-16cc8c0d.md)
node tools/specs.mjs lint FND-003 -> exit 0 (Resultado: PASS)
node tools/specs.mjs dod FND-003 -> exit 1 (solo faltan los informes de validador, contendiente y calidad-seguridad; CA-1..8 etiquetadas, sin pruebas enfocadas u omitidas, legacy-scan 0)
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0
npm test -> exit 1 (62 tests: 57 pass, 5 fail; los 5 son tests/tools/mock-api.test.mjs con "connect EACCES 127.0.0.1": el sandbox bloquea los sockets. La verificación externa da 62/62 pass)
npm run test:unit -- --spec FND-003 -> exit 1 ("Cannot start ChromeHeadless", sandbox)
npx -y eslint@10.15.0 -f json <6 archivos> > $env:TEMP\fnd003val\eslint.json -> exit 1 (ENOTFOUND registry.npmjs.org, sin red); node tools/lint-diff.mjs ... -> exit 2 (reporte vacío)
node $env:TEMP\fnd003val\repro.cjs <repo> -> exit 0 (carga units.js, master_domains.js y domain_label.js en vm con dobles; todos los casos CA-1..CA-8 OK; INFO de H2-H4)
node -e "<inspección de tests/fixtures/api-v1/get__master-domains.json>" -> exit 0 (14 dominios; 12 enum con id null, system true y todos active; MeasurementUnit y audit_actions con ObjectId; Role en minúsculas)
git grep -n -e 'session:ended' -e 'tenant:changed' HEAD -- master/js specs docs -> exit 0 (sin emisores)
Select-String de fit/xit/fdescribe/.only/.skip en las pruebas de la §3 -> sin coincidencias
Select-String de ng-bind-html/trustAs/innerHTML/eval/localStorage/"coverage ignore" en los 3 fuentes -> sin coincidencias
```

## Limitaciones y no verificado
- Karma (unit e integración), E2E, ESLint/lint-diff, cobertura de diff, npm-audit y gitleaks no los ejecuté (sin ChromeHeadless, sockets ni red en el sandbox). Como evidencia cito la CI de `16cc8c0d` (`2026-11-30-ci-16cc8c0d.md`: config, e2e, gitleaks, lint, npm-audit, pr-size, test-and-coverage y validate en pass; dependency-review y codeql en skipping) y la verificación externa de `6045056a` (`npm test` 62/0; unit FND-003 28 SUCCESS; integración 19 SUCCESS; e2e 7 passed; cobertura de diff 100 % 23/23; los 3 archivos de la §3 al 100 %). El código evaluado es el de `16cc8c0d` = `6045056a` + un comentario.
- `npm run test:server` no tiene evidencia independiente en esos informes salvo lo que cubra el job de CI `test-and-coverage` → no verificado por separado.
- `npm run test:api` (T-8, T-10): no verificado; sin backend, sin `.env` y sin red.
- La procedencia en vivo del fixture recapturado (D3) no está verificada; sí comprobé que es coherente con `endpoints.md:150-176` y `migration-guide.md §14`.
- Interfaz: no aplica (la spec es un servicio; Maqueta «—»). No hay recorrido en navegador ni capturas.
- Al buscar los emisores del evento, un `git grep` mostró de forma incidental 3 líneas de `2026-11-30-verificacion-implementador.md`. No leí ese informe y no condicionó el juicio: H1 sale del código.
- Scripts temporales solo en `$env:TEMP\fnd003val\` (`repro.cjs`, `eslint.json` vacío); el repositorio no se modificó.