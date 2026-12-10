# Informe calidad-seguridad (verificación focalizada) — FND-006 — 2026-12-10

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `cecd0c3f`
- Rama / worktree: `fix/74-bootstrap3-js`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon

Veredicto focalizado: APROBADO

## Verificación focalizada cecd0c3f

| Hallazgo | Severidad previa | Estado en `cecd0c3f` | Evidencia / prueba |
| --- | --- | --- | --- |
| `#1` ESLint `no-undef` (`window`, `document`) en `tests/e2e/vendor-bootstrap.e2e.mjs` | Alta | **Cerrado** | `tests/e2e/vendor-bootstrap.e2e.mjs:4-5,13,19,31` sustituye `window` y `document` por `globalThis.jQuery` y `globalThis.document.body` dentro de `waitForFunction`/`evaluate`. ESLint `v10.15.0` desde caché local sobre los 3 `.js`/`.mjs` cambiados en `main...HEAD` (`master/js/modules/constants.js`, `tests/e2e/vendor-bootstrap.e2e.mjs`, `tests/tools/vendor-bootstrap.test.mjs`) + `node tools/lint-diff.mjs --report ... --base main` -> `exit 0` (`Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).`). |
| `#2` `Button.prototype.setState` en Bootstrap 3.4.1 inserta HTML sin sanitizar y dependencia EOL | Baja (riesgo aceptado en §9) | **Cerrado / aceptado en §9 (`D1`)** | Riesgo aceptado explícitamente en `specs/migracion-api-v1/f0-fundaciones/FND-006-bootstrap3-js.md:119,134` y regla operativa añadida en `.agents/rules/seguridad.md:9` prohibiendo interpolar datos del backend o del usuario en `data-loading-text`, `data-reset-text`, `data-title` y `data-content`. Validado con `node tools/validate-harness.mjs .` (`exit 0`, `✔ Configuración de Antigravity válida`) y `node tools/specs.mjs lint FND-006` (`exit 0`, `== Resultado: PASS`). |
| `#3` Espera fija de 50 ms sobre botón sintético en E2E | Baja | **Cerrado** | `tests/e2e/vendor-bootstrap.e2e.mjs:27-38` sustituye `setTimeout(r, 50)` por `esperar(cond)` (polling cada 20 ms, máx. 100 ciclos / 2 s) sobre `$b.prop('disabled') === true` tras `button('loading')` y sobre `$b.prop('disabled') === false && $b.text() === 'Enviar'` tras `button('reset')`. Verificado en Windows por la persona tras `cecd0c3f` con `npm run test:e2e` en verde (`9/9`, `reports/junit-e2e.xml:1,22-26` con timestamp `2026-12-10T16:52:43.528Z`). |

### Entradas nuevas revisadas (máx. 2, solo sobre correcciones)

1. **Seguridad y arranque de `master/jade/views/pages/itinerary/itinerary_list.jade:76` (`RF-4` / `CA-5`, `D1`)**:
   - Corrección revisada: `loading-status="true"` pasa a `loading-status="Itinerary.routingLoading"`, manteniendo `data-loading-text="{{ 'itinerary.ROUTER' | translate }}"`.
   - Comprobación: en `master/js/modules/directives/button-loading.js:6-17`, la directiva `buttonLoading` enlaza `loading: '=loadingStatus'` y ejecuta `(scope.loading) ? element.button('loading') : element.button('reset')` al hacer clic y en `$watch('loading', ...)`; al ser `Itinerary.routingLoading` indefinido inicialmente (`falsy`), el botón no arranca bloqueado. En `master/i18n/en.json:645,661`, `master/i18n/es.json:645,661` y `master/i18n/es_AR.json:286`, `"ROUTER"` es texto plano (`"Route"` / `"Rutear"`), sin HTML ni interpolación de datos del backend o usuario (cumple `.agents/rules/seguridad.md:9`).
   - Observación (no bloquea, Baja / cubierta en §9): como registra `FND-006-bootstrap3-js.md:118`, al implementar `JOR-001` el controlador de itinerario deberá conectar `Itinerary.routingLoading` y añadir guardia contra doble clic durante la ventana `setTimeout(0)` de Bootstrap 3.

2. **Calidad de aserciones y casos borde en las pruebas añadidas/corregidas (`tests/tools/vendor-bootstrap.test.mjs` y `tests/e2e/vendor-bootstrap.e2e.mjs`)**:
   - Comprobación: `node --test tests/tools/vendor-bootstrap.test.mjs` pasa (`exit 0`, `4/4`: dos casos `[FND-006 CA-1]`, uno `[FND-006 CA-4]` y uno `[FND-006 CA-5]`), sin `.only`, `.skip` ni `coverage ignore`.
   - Observación (no bloquea, Baja): en `tests/e2e/vendor-bootstrap.e2e.mjs:28-38`, si una transición no se completara en 2 s (`100 × 20 ms`), `esperar(cond)` retorna sin lanzar excepción propia y deja que `expect(estados).toEqual(...)` falle por discrepancia de estado (funcional, aunque sin mensaje explícito de timeout del polling); en `tests/tools/vendor-bootstrap.test.mjs:47`, el patrón `/loading-status=(["'])([^"']*)\1/` asume comillas en Jade, pero ante un eventual atributo sin comillas caería en `!m` y también fallaría la prueba (sin falso positivo).

## Comandos ejecutados (literal)
```
git rev-parse HEAD -> exit 0 (cecd0c3f37cfb1f1b1c55e0679ea0e68f9121087)
git diff --name-only main...HEAD -> exit 0
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" --version -> exit 0 (v10.15.0)
node "C:\Users\harol\AppData\Local\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$env:TEMP\fnd006-eslint-cecd0c3f.json" master/js/modules/constants.js tests/e2e/vendor-bootstrap.e2e.mjs tests/tools/vendor-bootstrap.test.mjs -> exit 0
node tools/lint-diff.mjs --report "$env:TEMP\fnd006-eslint-cecd0c3f.json" --base main -> exit 0 (Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos (informativo).)
Remove-Item -Force "$env:TEMP\fnd006-eslint-cecd0c3f.json" -ErrorAction SilentlyContinue -> exit 0
node --test tests/tools/vendor-bootstrap.test.mjs -> exit 0 (4 pass, 0 fail)
node tools/validate-harness.mjs . -> exit 0 (✔ Configuración de Antigravity válida)
node tools/specs.mjs lint FND-006 -> exit 0 (== Resultado: PASS)
git show cecd0c3f -- .agents/rules/seguridad.md master/jade/views/pages/itinerary/itinerary_list.jade tests/e2e/vendor-bootstrap.e2e.mjs tests/tools/vendor-bootstrap.test.mjs docs/plan/issues.md -> exit 0
Select-String -Path "master\i18n\*.json" -Pattern '"ROUTER"\s*:' -> exit 0
Test-Path "$env:TEMP\fnd006-eslint-cecd0c3f.json" -> exit 0 (False)
git status --short -> exit 0 (vacío)
```

## Limitaciones y no verificado
- **Verificación externa citada (no repetida en sandbox)**: tras el commit `cecd0c3f` de correcciones en Windows (`2026-12-10`), la persona ejecutó `npm run test:e2e` con resultado en verde (`9/9`, registrado en `reports/junit-e2e.xml` con timestamp `2026-12-10T16:52:43.528Z`, incluyendo `[FND-006 CA-2]` y `[FND-006 CA-3]`) y `npm test` completo en Windows en verde.
- `npx -y eslint@10.15.0`: No ejecutado vía `npx` por ausencia de red en el sandbox; ejecutado con el binario exacto `v10.15.0` desde la caché local `$env:LOCALAPPDATA\npm-cache\_npx`.
- `npm audit --audit-level=high` (raíz y `master/`) y `gitleaks`: No ejecutados en esta verificación focalizada ni en el sandbox (sin red/binario externo; además `cecd0c3f` no modifica `package*.json`); cubiertos en CI (`security / npm-audit` y `security / gitleaks`) al abrir el PR.
- `npm run coverage:diff` / `node tools/cov-files.mjs`: No re-ejecutados en esta verificación focalizada sobre correcciones (`cecd0c3f` no añade código fuente ejecutable de producto; ya quedó `N/A` en `2026-12-10-3-calidad-seguridad.md`).
