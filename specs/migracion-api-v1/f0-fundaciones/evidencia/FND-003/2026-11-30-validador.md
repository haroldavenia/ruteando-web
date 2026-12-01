# Informe validador — FND-003 — 2026-11-30 (ciclo 2)

- Agente / modelo efectivo: validador (subagente, contexto limpio) / `inherit`, el mismo modelo de la sesión. Antigravity no le muestra al subagente el nombre exacto del modelo, así que queda como no verificado.
- Commit evaluado: `4c6d634f138dd719d380db480b7e14eca2b1da41`. El código es idéntico al de `11784cb9` (verificación externa) y al de `0368bcef` (CI): `git diff 11784cb9 HEAD --stat` solo muestra `2026-11-30-ci-0368bcef.md` y `2026-11-30-verificacion-externa.md`.
- Rama / worktree: `feat/85-master-domains-units` (base `angularjs-main`), worktree principal, solo lectura.
- No leí ningún `*-implementador.md` ni `historico/*-antes-de-commits.md`.

## Veredicto
PASS WITH GAPS

Los 8 CA se cumplen en el código. Cada uno tiene pruebas `[FND-003 CA-n]` cuyas aserciones comprueban el resultado observable, y los reproduje en proceso con Node (`vm` y dobles de ApiClient, $rootScope y $translate). De los hallazgos del ciclo 1 dentro del alcance, todos están corregidos salvo dos parciales de baja severidad. Quedan tres huecos: (a) en el sandbox no arranca Karma, ChromeHeadless ni Playwright, ni se abren sockets, así que los resultados de Karma, E2E y cobertura son los de la verificación externa (11784cb9) y la CI (0368bcef), con el mismo código que HEAD, no de una ejecución mía; (b) la §9 de la spec está desactualizada (N-2); (c) quedan dos observaciones de severidad baja (N-1 y N-3).

## Hallazgos del ciclo 1 → estado
| Informe / # | Hallazgo | Estado | Evidencia (código · prueba · reproducción) |
| --- | --- | --- | --- |
| Validador H1 | Nadie emite `session:ended`/`tenant:changed` | **Diferido (D5)** | Nota OBLIGATORIA añadida en la §9 de `ACC-001-auth-session.md` (diff +1 línea). `git grep` en `master/js`: solo los `$on` de `master_domains.js:125-126` y `units.js:102` |
| Validador H2 | Claves de `Object.prototype` en `resolved` | **Sí** | `master_domains.js:32,34-36,100-101,116` (`Object.create(null)` + `own()`). Pruebas `master_domains.spec.js:420`, `:441`. Repro: `filter('toString'\|'__proto__')` devuelve la clave |
| Validador H3 | El filtro no vuelve a pedir el dominio tras un fallo | **Sí (D7)** | `master_domains.js:27,102-117` (`failedAt`, `RETRY_MS=30000`). Pruebas `:284`, `:288` (29 999 ms sin petición, 30 000 ms con petición). Repro OK |
| Validador H4 | > MAX_SAFE_INTEGER / negativos | MAX_SAFE: **Sí** · negativos: **Aceptado (D6)** | `units.js:143`. Prueba `units.spec.js:244-248`. Repro: `toApi('weight','99999999999999')` devuelve `null`. `-2,5` da `-2500` (D6) |
| Validador H5 | `npm run test:api` (T-8/T-10) | **Fuera de alcance (decisión humana)** | Para información: la verificación externa registra `test:api` con pass 6, fail 0, skipped 0. 6 = 3 (api-core) + 1 (arnes) + 2 (master-domains-svc), así que T-8 y T-10 se ejecutaron (es una deducción mía a partir del conteo) |
| Validador O1 | Alcance | **Sigue correcto** | Todos los archivos del diff están en la §3, la spec o `evidencia/FND-003/**`, más `ACC-001` (autorizado por D5). `legacy-scan --id FND-003` = 0 |
| Contendiente H-1 (A) | `domainLabel` se queda con la clave cruda tras un fallo transitorio | **Sí (D7)** | `master_domains.js:104-114`. Prueba `master_domains.spec.js:318-348` (500/429/401/0: espera de 30 s y luego la etiqueta real). Repro OK |
| Contendiente H-1 (B) | `session:ended` dentro de un digest + 401 deja la clave cruda | **Sí (D7)** | La espera está acotada a 30 s; `invalidate` limpia `failedAt` (`:119-123`). Prueba `:369-396` (sin bucle de peticiones; a los 30 s, 'Después'). El tratamiento propio del 401 queda **Fuera de alcance (decisión humana)** |
| Contendiente H-2 (A) | 200 con cuerpo que no es arreglo: rechazo cacheado | **Sí** | `master_domains.js:66` (`Array.isArray` → `failure`, sin caché `:62`). Prueba `:400-417` (null, '', {}, {values:[]}, 'texto'). Repro: fallback y reintento |
| Contendiente H-2 (B) | 401/429 con Retry-After | **Fuera de alcance (decisión humana)** | — |
| Contendiente H-3 | Carrera en `Units.load()` | **Sí** | `units.js:93-95` (`cache === request`). Prueba `units.spec.js:190-202`. Repro: `p3===p2`, 2 peticiones |
| Contendiente H-4 | Prototipo en values/label/filtro; etiqueta vacía | **Sí** | `master_domains.js:32-39,116`. Pruebas `:420-439`, `:441-458`. Repro: `values('toString')` es una promesa que resuelve `[]`; la etiqueta `''` se respeta |
| Contendiente H-5 (A) | `$translate.use()` es undefined durante la carga | **Sí** | `units.js:108-112` (`proposedLanguage() \|\| use()`). Prueba `units.spec.js:205-217`. Repro OK |
| Contendiente H-5 (B) | `$translate` obligatorio | **Sí** | `units.js:88,109` (`$injector.has`). Prueba `units.spec.js:277-287` |
| Contendiente H-6 (1) | `'1,005'` m da 100 | **Sí** | `units.js:59-70` (desplaza el decimal sobre el texto). Prueba `units.spec.js:221,251`. Repro: 101 |
| Contendiente H-6 (2)(3) | `-0` / `Infinity` hacia la API | **Sí** | `units.js:143-144`. Prueba `:236-254`. Repro: `+0` y `null` |
| Contendiente H-6 (4) | `display` con Infinity, `'   '`, false, 1e24 | Infinity: **Sí** (`units.js:120`, prueba `:258-265`) · `'   '`/false: **Fuera de alcance (decisión humana)** · 1e24: **Parcial**, ver N-1 | Repro: `display('weight',1e24)` devuelve `'1e+21 kg'` |
| Contendiente H-6 (5) | Duración negativa corrupta | **Sí** | `units.js:81-86`. Prueba `:266-272` (`-0:01`, `-1:01`, `0:00`) |
| Contendiente H-6 (6) | `fromApi` | **Fuera de alcance (decisión humana)** | — |
| Contendiente H-6 (negativos) | Acepta negativos | **Aceptado (D6)** | `units.js:132` |
| Contendiente H-7 | test:api y `get__units.json` | **Fuera de alcance (decisión humana)** | Ver validador H5 |
| Contendiente H-8 (1) | Filtro sin código pide `/undefined/values` | **Sí** | `domain_label.js:12`. Prueba `master_domains.spec.js:461-468`. Repro: sin petición |
| Contendiente H-8 (2)(3) | `formatNumber` sin decimales; `options.locale` BCP-47 | **Fuera de alcance (decisión humana)** | Siguen igual (`formatNumber(12.34)` devuelve '12'; `{locale:'en-US'}` devuelve '1,23 kg') |
| Calidad H-1 | Evidencia: cobertura global separada, SHA de la evidencia, npm-audit informativo | **Parcial** | Ahora hay cobertura global (Lines 97.41 %, 453/465), `coverage:diff` 100 % (72/72) y 100 % por archivo de la §3, sobre 11784cb9 (mismo código). La CI es de 0368bcef (mismo código). Sigue pendiente: `security.yml` ejecuta npm-audit con `exit 0` informativo y sin adjuntar la salida. Es infraestructura fuera de la §3 → observación |
| Calidad H-2 | `$translate` obligatorio | **Sí** | Ver contendiente H-5 (B) |
| Calidad H-3 | Prototipo y `$q` sin uso | **Sí** | `master_domains.js:29-30` ya no inyecta `$q`; prototipo corregido como arriba |
| Calidad H-4 | Infinity, duración negativa, carrera en Units | **Sí** | Ver contendiente H-6 (4), H-6 (5) y H-3 |

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master_domains.js:56-72` (una promesa por código en `cache`). Pruebas `master_domains.spec.js:19` (dos llamadas, una petición, `a===b`), `:29` y `:420` (códigos de prototipo). Repro: `OK CA-1 una peticion / misma lista`. Karma: verificación externa `test:unit` 108 SUCCESS; CI `test-and-coverage` pass en 0368bcef |
| CA-2 | Cumple | `master_domains.js:44-50` (ordena por sortOrder; null al final; desempate por key) y `:79-83` (filtro `active`). Pruebas `master_domains.spec.js:41` (MeasurementUnit), `:55` (audit_actions), `:69` (los enum del fixture completos). Contrato `master_domains.contract.spec.js:5,19`. Fixture: 14 dominios, los 13 enum + MU todos activos. Integración: verificación externa 19 SUCCESS |
| CA-3 | Cumple | `master_domains.js:86-93` (busca en todos los valores) y `:116`. Pruebas `:84` (inactiva 'Returned' fuera de `activeValues`), `:99`, `:262`, `:441`, `:461`. Repro OK |
| CA-4 | Cumple | `master_domains.js:59-69` (`$log.warn` con el dominio y el motivo; fallback ordenado; el fallo no se cachea) y D7 (`:102-117`). Pruebas `:114`, `:130`, `:148`, `:160`, `:284-348`, `:400-417`; contrato `:42` (el fallback coincide con las claves activas del fixture en los 13 dominios). Repro: `[MasterDomains] RestrictionType: usando fallback local (INTERNAL_ERROR)` |
| CA-5 | Cumple (la emisión del evento está diferida, D5) | `master_domains.js:119-126`; `units.js:102`. Pruebas `:180`, `:194`, `:206-220`, `:222`, `:236`, `:350-366`, `:369`. Repro: `OK CA-5 nueva peticion`, y un fallo tardío de la sesión anterior no contamina |
| CA-6 | Cumple | `units.js:118-145`. Pruebas `units.spec.js:21` ('2500 kg', '12 m³', `toApi('weight','2,5')` = 2500), `:45`, `:60`, `:85`, `:167`, `:190`, `:220`, `:258`. Repro: los 3 literales OK (comprobé los puntos de código U+00B3 y U+2014). Sonda T-8: según la verificación externa, test:api pass 6/6 |
| CA-7 | Cumple | Fixture: `Role` = `super_admin,tenant_admin,agent,driver`, coherente con `migration-guide.md:157` y `endpoints.md:150-176`. El servicio no transforma las claves (`master_domains.js:65-66`). Pruebas `master_domains.spec.js:250`, `contract.spec.js:28`. Sonda T-10: verificación externa 6/6 |
| CA-8 | Cumple | `units.js:13-45` (D4: locale por idioma, decimal tomado de `formatToParts`, regex sin separador de miles) y `:108-112`. Pruebas `units.spec.js:115` (es), `:125` (en), `:134` (es_AR, idioma desconocido o vacío, cambio de idioma en caliente), `:205`, `:280`. Repro: los 13 casos literales OK |

## Hallazgos nuevos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| N-1 | Baja (observación) | Robustez de `display`; resto de H-6 (4) | `units.js:28-33` | `Units.display('weight', 1e24)` devuelve `'1e+21 kg'`, porque `toFixed` usa notación exponencial cuando el valor es ≥ 1e21 | Solo con magnitudes absurdas (≥ 10^24 g); no afecta a ningún CA |
| N-2 | Baja (documental) | Spec §9 | `FND-003-master-domains-svc.md:134` | La §9 sigue diciendo «Falta: … recapturar `get__master-domains.json` … y ejecutar `npm run test:api`». La verificación externa registra la recaptura (`capture-fixture.mjs`, commit 9e8182e4) y test:api 6/6 | La spec no refleja el estado real. El orquestador debería actualizar la §9 (y la §10 al cerrar) |
| N-3 | Observación | RF-5 | `units.js:102` | `Units` invalida con `session:ended` pero no con `tenant:changed` | Las unidades son fijas de la plataforma y no dependen del tenant, así que no hay impacto funcional. Lo dejo anotado |
| N-4 | Observación (consecuencia aceptada de D7) | D7 | `master_domains.js:104-106` | Tras un fallo del filtro, si `values()` carga bien durante la espera, el filtro sigue mostrando la clave o el fallback hasta los 30 s. Después usa la caché buena sin una petición nueva (repro OK) | Comportamiento previsto por D7 |

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git branch --show-current -> exit 0 (4c6d634f…; feat/85-master-domains-units)
git log --oneline angularjs-main..HEAD -> exit 0
git diff 11784cb9 HEAD --stat -> exit 0 (solo ci-0368bcef.md y verificacion-externa.md)
git diff angularjs-main...HEAD --name-only -> exit 0 (21 archivos: §3, spec, evidencia/FND-003/**, ACC-001 por D5)
git diff angularjs-main...HEAD -- specs/migracion-api-v1/f1-acceso/ACC-001-auth-session.md -> exit 0 (+1 nota D5)
node tools/specs.mjs lint FND-003 -> exit 0 (Resultado: PASS)
node tools/specs.mjs dod FND-003 -> exit 1 (solo faltan los informes de validador, contendiente y calidad-seguridad del ciclo 2; CA-1..8 etiquetadas; sin pruebas enfocadas u omitidas; §10 completa; legacy-scan 0)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs legacy-scan --id FND-003 -> exit 0 (Total 0; bloqueantes 0)
node tools/validate-harness.mjs . -> exit 0
npm test -> exit 1 (62 tests: 57 pass, 5 fail; los 5 en tests/tools/mock-api.test.mjs por "connect EACCES 127.0.0.1", el sandbox bloquea los sockets)
npm run test:unit -- --spec FND-003 -> exit 1 ("ChromeHeadless failed 2 times (cannot start)", sandbox)
node "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\fnd003v2\eslint.json" <7 archivos JS/MJS de la §3> -> exit 0
node tools/lint-diff.mjs --report "$env:TEMP\fnd003v2\eslint.json" --base angularjs-main -> exit 0 (0 problemas en líneas cambiadas; 0 heredados)
node "$env:TEMP\fnd003v2\repro.cjs" <repo> -> exit 0 (carga units.js, master_domains.js y domain_label.js en vm con dobles; CA-1..CA-8 y los hallazgos del ciclo 1 OK. Los 2 "FAIL" iniciales (m³, —) se debían a la codificación ANSI del propio script; los comprobé con enc.cjs en UTF-8: U+00B3 y U+2014 correctos)
node "$env:TEMP\fnd003v2\big.cjs" -> exit 0 (N-1: display('weight',1e24) = '1e+21 kg')
node -e "<inspección de get__master-domains.json>" -> exit 0 (14 dominios; enum y MU todos activos; Role en minúsculas; sin emails ni tokens)
git grep -n -E "fit\(|xit\(|fdescribe|xdescribe|\.only\(|\.skip\(|istanbul|coverage ignore|eslint-disable|ng-bind-html|trustAs|innerHTML|localStorage" HEAD -- <archivos de la §3> -> exit 1 (sin coincidencias)
git grep -n -e "session:ended" -e "tenant:changed" HEAD -- master/js -> exit 0 (solo los $on; ningún emisor, D5)
Select-String de "master-domains|/units" en docs/contracts/source/{endpoints,migration-guide}.md y api-v1-catalog.md -> coherente con la §1 de la spec
Remove-Item -Recurse "$env:TEMP\fnd003v2"; git status --short -> árbol limpio
```

## Limitaciones y no verificado
- Karma (unit e integración), E2E, cobertura, npm audit y gitleaks: no los ejecuté (sin ChromeHeadless, sockets ni red en el sandbox). Cito la verificación externa sobre 11784cb9 (`npm test` 62/0; `test:unit` 108 SUCCESS; `test:integration` 19 SUCCESS; `test:e2e` 7 passed; `test:api` 6/0/0; cobertura global Lines 97.41 %; `coverage:diff` 100 % 72/72; los 3 archivos de la §3 al 100 %) y la CI de 0368bcef (config, e2e, gitleaks, lint, npm-audit, pr-size, test-and-coverage y validate en pass; codeql y dependency-review en skipping). Las dos fuentes tienen el mismo código que HEAD.
- La verificación externa da el total de `test:unit` (108), no el subconjunto de FND-003. No puedo confirmar por separado cuántas pruebas de FND-003 se ejecutaron. La CI `test-and-coverage` en pass las incluye.
- `npm run test:server`: no tiene evidencia propia aparte de lo que cubra el job `test-and-coverage` → no verificado por separado.
- La reproducción en proceso usa dobles mínimos (promesas nativas en vez de `$q`/`$httpBackend`), no AngularJS real. Lo confirma la suite Karma solo a través de la evidencia externa o de CI.
- Que las 2 sondas de FND-003 estén dentro del pass 6 lo deduzco del conteo de probes (3+1+2); la evidencia no lista los nombres de las pruebas.
- Interfaz: no aplica (es un servicio; Maqueta «—»). No hay recorrido en navegador ni capturas.
- No modifiqué el repositorio. Los temporales se crearon solo en `$env:TEMP\fnd003v2\` y los borré.