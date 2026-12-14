# Informe contendiente (verificación focalizada) — ACC-004 — 2026-12-14

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `558230e6`
- Rama / worktree: `feat/128-auth-profile`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

## Verificación focalizada `558230e6`

| # | Severidad | Hallazgo previo | Estado en `558230e6` | Evidencia / verificación |
| --- | --- | --- | --- | --- |
| 1 | Alta | `[HAR-002 CA-18]` / CI: `package.json:45` perdió `--test-concurrency=1` y rompía `npm test` | Resuelto | `package.json:45` restaura `--test-concurrency=1 --test-isolation=none`. Verificado ejecutando `npm test` (`exit 0`, `129/129` pasan, incluido `[HAR-002 CA-18] test:api ejecuta las sondas en serie` en `tests/tools/arnes.test.mjs:119-122`). |
| 2 | Alta | `CurrentUser` (`current_user.js`): `GET /auth/me` en vuelo sobrevivía a `logout()` + `adopt()` y envenenaba la sesión siguiente | Resuelto | `AuthSession.generation()` (`auth_session.js:215`) expone `epoch` (incrementado en `end`, `login` y `adopt`). `CurrentUser` (`current_user.js:14-41,62-64`) limpia `inflight` en `session:ended`, solo reutiliza `inflight` si `inflightGeneration === generation` y rechaza con `STALE` (`{ status: 0, code: 'STALE_SESSION', stale: true }`) al responder si cambió la generación o `!hasSession()`. Reproducido en Node `vm` (AngularJS 1.3.15 + `sources.json`) tanto tras `logout()` + `adopt(B)` como tras `adopt(B)` directo: la promesa de A rechaza con `stale: true`, B abre una nueva petición y `CurrentUser.get()` queda en `userB` (`role: 'agent'`). Cubierto en `tests/unit/auth-profile/auth_profile.spec.js:113-127` (ver observación menor en Entrada nueva 1 sobre la rama de error). |
| 3 | Media | `ProfileController` (`profile_controller.js`): `/auth/me` respondido tras `logout()` invocaba `fill(null)` y lanzaba `TypeError` | Resuelto | `ProfileController.load()` (`profile_controller.js:73-78`) omite `fill` si `!user || $scope.$$destroyed` e ignora rechazos con `error.stale`; `saveProfile()` (`profile_controller.js:114-118`) omite `fill` si `!user` o `error.stale`. Reproducido en Node `vm`: tras `AuthSession.logout()` con `GET /auth/me` o `PUT /auth/me` en vuelo, y tras `$scope.$destroy()` con `GET /auth/me` en vuelo, `$httpBackend.flush()` produce `0` excepciones en `$exceptionHandler`, `status` permanece `'loading'` (`user: null`) y `profile.alert === null` (`profile.loading: false`). Cubierto en `tests/unit/auth-profile/auth_profile.spec.js:129-149`. |
| 4 | Media | `ProfileController` (`profile_controller.js:185-197`): al editar `current`, el error `SAME` en `next` quedaba atascado | Resuelto | `$watch('password.values', ...)` (`profile_controller.js:203`) incorpora `{ current: ['next'], next: ['repeat'] }` en `dependents`. Reproducido en Node `vm`: tras `changePassword()` con `current === next` (`passwordError('next') === 'profile.password.errors.SAME'`), editar `password.values.current` + `$digest()` limpia el error (`passwordError('next') === null`). Cubierto en `tests/unit/auth-profile/auth_profile.spec.js:270-275` (ver observación menor en Entrada nueva 2). |
| 5 | Baja | `docs/ui/sistema-ui.md` §3: sin guarda `RwConfirm.ask({ message: 'ui.form.leave' })` al salir con cambios sin guardar | Aceptado sin cambio (D3 / `P-1`) | Aceptado sin cambio en `ACC-004-auth-profile.md:176` (`D3`, pendiente de firma humana) y registrado como pendiente transversal `P-1` en `specs/migracion-api-v1/README.md:77` para cerrarlo mediante guarda común reutilizable. |
| 6 | Baja | `auth_interceptor.js:18-22`: `401` en `/auth/change-password` con `{ error: '' }` omitía la renovación | Resuelto | `rejectedPassword` (`auth_interceptor.js:22`) exige `typeof code === 'string' && code.trim() !== '' && code !== 'UNAUTHORIZED'`. Reproducido en Node `vm`: `401` con `{ error: '' }` o `{ error: '   ' }` dispara `POST /auth/refresh` y reintenta `PUT /auth/change-password`, mientras `{ error: 'INVALID_CREDENTIALS' }` no renueva y marca `profile.password.errors.INCORRECT` sin cerrar sesión. Cubierto en `tests/unit/auth-profile/auth_profile.spec.js:246-256`. |

### Entradas nuevas sobre las correcciones (máx. 2)
1. **Rama de rechazo HTTP en `CurrentUser.apply` (`master/js/modules/services/current_user.js:21-26,34,63`; `master/js/custom/profile/profile_controller.js:77-81,117-120`)**: en `558230e6`, `.then(apply(generation))` solo intercepta respuestas exitosas (`200`), sin función de rechazo que convierta errores de una generación anterior en `STALE` (a diferencia de `AuthSession.post` en `auth_session.js:118-120`). En Node `vm`, si `GET /api/v1/auth/me` responde `500 INTERNAL_ERROR` después de `AuthSession.expire('expired')` + `AuthSession.adopt(B)`, `CurrentUser.ensure()` de la sesión A rechaza con `{ status: 500, code: 'INTERNAL_ERROR' }` (`stale: undefined`) y, si un `ProfileController` siguiera montado al responder `500` tras `expire()`, `load()` pasa a `status = 'error'` (`errors.code.INTERNAL_ERROR`) en lugar de ignorarlo como `stale`. En flujo real `logout()`/`expire()` navegan a `access.login` y destruyen el scope, y la sesión B no se ve afectada. **Observación (no bloquea), severidad Baja.**
2. **Limpieza incondicional de `fieldErrors.next` al editar `current` (`master/js/custom/profile/profile_controller.js:203`)**: `clearEdited` recibe `{ current: ['next'], next: ['repeat'] }`, por lo que cualquier cambio en `password.values.current` borra `fieldErrors.next` sin distinguir si el error era `SAME` o un error devuelto por el backend para la nueva contraseña. En Node `vm`, tras enviar `changePassword()` con una clave que cumple la regex cliente (`Abcdefghijklmno1!`) y recibir `400 { error: 'PASSWORD_POLICY_VIOLATION' }` (`passwordError('next') === 'access.signup.errors.PASSWORD_POLICY'`), editar únicamente `password.values.current` + `$digest()` deja `passwordError('next') === null` aunque «Nueva contraseña» no haya sido editada. **Observación (no bloquea), severidad Baja.**

## Hallazgos nuevos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | ACC-004 CA-1, CA-2 (Observación sobre corrección #2/#3, no bloquea) | `master/js/modules/services/current_user.js:21-26,34,63`; `master/js/custom/profile/profile_controller.js:77-81,117-120` | En Node `vm`, iniciar `CurrentUser.ensure()` o `ProfileController`, ejecutar `AuthSession.expire('expired')` (+ `AuthSession.adopt(B)`) y responder `500 INTERNAL_ERROR` al `GET /api/v1/auth/me` pendiente. Observado: `stale === undefined` y `ProfileController` (si no fue destruido) pasa a `status: 'error'` con `errors.code.INTERNAL_ERROR`. | Una respuesta fallida de una sesión previa no se etiqueta como `stale` ni es filtrada por `if (error && error.stale)`; sin impacto en sesión activa ni `TypeError`. |
| 2 | Baja | ACC-004 CA-3 (Observación sobre corrección #4, no bloquea) | `master/js/custom/profile/profile_controller.js:203` | En Node `vm`, enviar `changePassword()` con `NEW_PASSWORD = 'Abcdefghijklmno1!'` y responder `400 { error: 'PASSWORD_POLICY_VIOLATION' }`; luego modificar `scope.password.values.current` sin tocar `next` y ejecutar `$digest()`. Observado: `scope.passwordError('next')` pasa de `'access.signup.errors.PASSWORD_POLICY'` a `null`. | Oculta el error del servidor en «Nueva contraseña» al corregir «Contraseña actual» (la regex local sigue evaluándose si `next` fuera inválida en cliente). |

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git rev-parse --abbrev-ref HEAD; git diff --stat f1a1a720..558230e6 -> exit 0 (558230e6f5ccfbbebdf7dbbc3df3af67473f77f3, feat/128-auth-profile, 14 files changed, 306 insertions(+), 20 deletions(-))
npm test -> exit 0 (129 tests, 129 pass, 0 fail; incluye [HAR-002 CA-18])
node "$env:TEMP\acc004-focalizado-vm.mjs" (Node vm con angular@1.3.15, angular-mocks@1.3.15 y tests/helpers/sources.json; script temporal borrado en finally) -> exit 0 (H2a PASS, H2b PASS, H3 PASS, H4 PASS, H6 PASS; NEW-1a status=500 stale=undefined; NEW-1b status='error'; NEW-2 afterEditCurrent=null)
node tools/specs.mjs lint ACC-004 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs legacy-scan --id ACC-004 -> exit 0 (Total 0; bloqueantes 0)
node tools/specs.mjs lint-ui -> exit 0 (== Resultado: PASS)
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
Test-Path (Join-Path $env:TEMP 'acc004-focalizado-vm.mjs'); git status -sb -> exit 0 (False; solo archivo preexistente modificado en ACC-003)
```

## Limitaciones y no verificado
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7).
- No ejecutado en este sandbox (prohibido por regla de esta verificación / requiere navegador, puertos o red): `npm run test:api`, `npm run test:e2e`, `npm run test:unit`, `npm run test:integration`, `coverage:diff` y ESLint sobre `558230e6`. Se cita la verificación de la adenda del implementador (`specs/migracion-api-v1/f1-acceso/evidencia/ACC-004/2026-12-11-implementador.md:58`): `Karma unitarias 260/260, integración 32/32; Playwright 28/28; ESLint 0 errores; npm test 129/129` (confirmado `npm test 129/129` en este sandbox).
- Las reproducciones en Node `vm` sobre `558230e6` cargaron `angular@1.3.15`, `angular-mocks@1.3.15` y `tests/helpers/sources.json` con un shim mínimo de DOM/`localStorage` (sin sockets); no se revalidó renderizado HTML completo de `profile.jade` / `top-navbar.jade`, cubierto por `Playwright 28/28` citado en la adenda.
- No se leyó `.env`, no se modificaron archivos del repositorio y el script temporal en `$env:TEMP` fue eliminado al finalizar.
