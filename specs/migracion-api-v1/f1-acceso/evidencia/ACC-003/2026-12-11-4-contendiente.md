# Informe contendiente (verificación focalizada) — ACC-003 — 2026-12-11

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `15f413df`
- Rama / worktree: `feat/126-auth-recovery`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
PASS WITH GAPS

Veredicto focalizado: PASS WITH GAPS

## Verificación focalizada `15f413df`

| # | Severidad | Hallazgo previo | Estado en `15f413df` | Evidencia / verificación |
| --- | --- | --- | --- | --- |
| 1 | Media | `RecoveryController` / `recover.jade` (`CA-1`): `emailError` quedaba pegado al editar correo y `alert` previo (`503`) persistía tras fallo de validación local. | Resuelto | `master/js/custom/access/recovery_controller.js:31-34,39-41`, `master/jade/views/pages/recover.jade:14-15`, `tests/unit/auth-recovery/auth_recovery.spec.js:174-188`. Reproducido en Node `vm` con `app/views/pages/recover.html`: tras `submit()` vacío (`REQUIRED`), editar a `'ana@example.invalid'` limpia `emailError`, quita `has-error` y oculta `#rc-email-error`; editar a `'ana@'` cambia el texto a `access.signup.errors.EMAIL`; tras `503`, vaciar correo y pulsar `submit()` limpia `$scope.alert` (`null`) antes del `return` temprano. |
| 2 | Media | `ResetController` (`CA-4`): `VALIDATION_ERROR` ignoraba `error.details` y culpaba siempre al campo `password`. | Resuelto | `master/js/custom/access/reset_controller.js:84-93`, `tests/unit/auth-recovery/auth_recovery.spec.js:145-160`. Reproducido en Node `vm` con `app/views/pages/reset.html`: con `details: { token: 'must not be blank' }` pasa a `status='invalid'`, muestra `access.reset.INVALID`, retira el token (`$state.go('access.reset', { token: null }, { location: 'replace', notify: false })`) y deja `fieldErrors.password === undefined`; con `details: { newPassword: 'policy' }` marca `fieldErrors.password`; con `details: { otro: 'x' }` deja `fieldErrors` vacío (`{}`) y muestra `errors.code.VALIDATION_ERROR`. |
| 3 | Baja | `ResetController` (`CA-3`): al corregir `password` para igualarlo a `passwordRepeat`, `fieldErrors.passwordRepeat` seguía pegado. | Resuelto | `master/js/custom/access/reset_controller.js:47-51`, `master/jade/views/pages/reset.jade:17-18`, `tests/unit/auth-recovery/auth_recovery.spec.js:162-172`. Reproducido en Node `vm` con `app/views/pages/reset.html`: tras `submit()` con discrepancia, igualar `form.password` a `form.passwordRepeat` y ejecutar `$digest()` limpia `fieldErrors.passwordRepeat`, `errorFor('passwordRepeat') === null` y oculta `#rs-password2-error`. (Ver observación menor en Entrada nueva 1.) |
| 4 | Baja | Ciclo de vida de timers `429` (`CA-2` / `CA-4`): `$timeout` sin cancelar en `$destroy` ni ante segundo `429`. | Resuelto (para `429` ya recibido) | `master/js/custom/access/recovery_controller.js:15,35,51-52`, `master/js/custom/access/reset_controller.js:23,52,98-99`, `master/js/custom/access/register_controller.js:19,38-39,130`, `master/js/custom/access/verify_controller.js:22,36-37,85`; pruebas en `auth_recovery.spec.js:190-207` y `auth_register.spec.js:173-189`. Reproducido en Node `vm`: tras recibir `429` con `Retry-After`, `$destroy()` cancela el temporizador pendiente (`0` tareas pendientes tras `$timeout.flush(0)`) y un segundo `429` en `ResetController` invoca `$timeout.cancel` sobre el anterior. (Ver observación de carrera en vuelo en Entrada nueva 2.) |
| 5 | Baja | `AuthSession.passwordChanged()` (`CA-6`): emitía `session:ended` antes de fijar `notice = NOTICES.passwordReset` y limpiar `returnTo`. | Resuelto | `master/js/modules/services/auth_session.js:179-184`, `tests/unit/auth-recovery/auth_recovery.spec.js:230-245`. Reproducido en Node `vm`: con sesión previa y `AuthSession.setNotice('expired')`, dentro del listener de `session:ended`, `AuthSession.peekNotice()` devuelve `'access.session.PASSWORD_RESET'` y `consumeReturnTo()` devuelve `null`. |
| 6 | Baja | Ruta legado `#/access/reset/:token` (`CA-5`) con `%2F` codificado cae a `access.login`. | Aceptado sin cambio (D3) | Aprobado explícitamente como Baja sin cambio en **D3** (`specs/migracion-api-v1/f1-acceso/ACC-003-auth-recovery.md:163`, Harold Avenia, 2026-12-11). Reconfirmado en Node `vm` con `angular-ui-router@0.2.13`: `/access/reset/abc%2Fdef%2Bghi` resuelve `state=access.login` (`/access/login`), mientras `/reset-password?token=...` y `#/access/reset?token=...` conservan el token. |

### Entradas nuevas sobre las correcciones (máx. 2)
1. **Edición exclusiva de `passwordRepeat` tras rechazo en `password` (`master/js/custom/access/reset_controller.js:47-51`)**: en Node `vm` con `app/views/pages/reset.html` y `ResetController`, enviar `'Abcdefghijklmno1!'` / `'Abcdefghijklmno1!'` y responder `400 { error: 'PASSWORD_POLICY_VIOLATION' }` (fija `fieldErrors.password = 'access.signup.errors.PASSWORD_POLICY'`, `.form-group` con `has-error` y `#rs-password-rule` con el error). Luego editar **solo** `form.passwordRepeat = 'Abcdefghijklmno1!x'` sin tocar `form.password` y ejecutar `$rootScope.$digest()`. Observado: como `FIELDS.some(...)` borra ambos `fieldErrors` cuando cambia cualquiera de los dos campos y `liveError('password')` devuelve `null` (la clave cumple la regex local aunque el backend la rechazó, o si `password` estuviera vacío), `fieldErrors.password` pasa a `undefined`, `errorFor('password')` a `null`, la clase vuelve a `"form-group"` y `#rs-password-rule` vuelve al texto genérico `access.signup.PASSWORD_RULE`. **Observación (no bloquea), severidad Baja.**
2. **`$destroy()` mientras la petición `429` sigue en vuelo (`recovery_controller.js:35,49-53`, `reset_controller.js:52,96-100`, `register_controller.js:35-40,130`, `verify_controller.js:34-38,85`)**: en Node `vm`, instanciar `VerifyController` con token `'abc'` (llama a `verify()` al iniciar) o llamar `submit()` en `RecoveryController` con `'ana@example.invalid'`; ejecutar `$destroy()` antes de `$httpBackend.flush()` (cuando `unblock` aún es `null`, por lo que el listener `$destroy` no cancela nada) y luego entregar `429 RATE_LIMIT_EXCEEDED` con `Retry-After: 120`. Observado: el callback de rechazo se ejecuta sobre el scope destruido y agenda `unblock = $timeout(..., 120000)` sin que vuelva a dispararse `$destroy`; tras `$timeout.flush(0)`, `$timeout.verifyNoPendingTasks()` falla en ambos casos con `Deferred tasks to flush (1): {id: 2, time: 120000}`. **Observación (no bloquea), severidad Baja.**

## Hallazgos nuevos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Baja | CA-3 / CA-4 (Observación, no bloquea): limpieza cruzada en `$watch('form')` | `master/js/custom/access/reset_controller.js:47-51` | Tras `400 PASSWORD_POLICY_VIOLATION` (o `VALIDATION_ERROR` en `newPassword`) sobre una clave que pasa la regex local (`Abcdefghijklmno1!`), editar únicamente `form.passwordRepeat` y ejecutar `$digest()`. | Oculta el error del servidor en `#rs-password` (`has-error` y `#rs-password-rule`) sin que la persona haya editado la contraseña; solo `passwordRepeat` depende de `password`, no a la inversa. |
| 2 | Baja | CA-2 / CA-4 (Observación, no bloquea): carrera de `$timeout` 429 en vuelo al destruir el scope | `master/js/custom/access/verify_controller.js:34-38,85`; `master/js/custom/access/recovery_controller.js:35,49-53`; `master/js/custom/access/reset_controller.js:52,96-100`; `master/js/custom/access/register_controller.js:35-40,130` | Salir de la pantalla (`$destroy()`) mientras `POST /auth/verify-email` o `POST /auth/forgot-password` está pendiente y responder después `429` con `Retry-After: 120`. | Si la respuesta `429` llega tras abandonar la vista, el temporizador `unblock` de hasta `120 s` queda activo en `$timeout` hasta expirar (`blockedUntil = 0`). |

## Comandos ejecutados (literal)
```
git rev-parse --short HEAD; git branch --show-current; git log -n 4 --oneline; git diff a508c802..15f413df -- master/ tests/ -> exit 0 (15f413df, feat/126-auth-recovery)
npx --offline eslint@10.15.0 --version 2>&1; $LASTEXITCODE -> exit 1 (ENOTCACHED: eslint no está en caché offline)
node "$env:TEMP\acc003_focal_verify.js" -> exit 0 (CHECK #1..#5 PASSED; CHECK #6 state=access.login; NEW ENTRY 1 fieldErrors.password=undefined; NEW ENTRY 2 Deferred tasks to flush (1): {id: 2, time: 120000}; script temporal borrado en finally)
node tools/specs.mjs lint ACC-003 -> exit 0 (PASS)
node tools/specs.mjs trace ACC-003 -> exit 0 (Trazabilidad: OK)
Select-String -Path tests\unit\auth-recovery\auth_recovery.spec.js,tests\unit\auth-register\auth_register.spec.js,tests\integration\auth-register\register.contract.spec.js -Pattern "\b(fit|xit)\b|\.(only|skip)\(" -> exit 0 (sin coincidencias)
Test-Path (Join-Path $env:TEMP 'acc003_focal_verify.js') -> exit 0 (False)
git status --short -> exit 0 (limpio)
```

## Limitaciones y no verificado
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7).
- Verificación externa citada de la adenda del implementador (`specs/migracion-api-v1/f1-acceso/evidencia/ACC-003/2026-12-11-implementador.md:59`, ciclo 1 / D3): `Karma unitarias 238/238, integración 29/29; ESLint 0 errores; Playwright 24/24` (entorno de nube con compilación propia); y verificación previa en Windows sobre `a508c802`: `npm test` y `npm run test:e2e` (`24/24`).
- No ejecutado en este sandbox sobre `15f413df` (sin navegador Chrome, puertos TCP, red ni caché offline de `eslint@10.15.0`): `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, `npm run coverage:unit`, `npm run coverage:diff` ni `npx -y eslint@10.15.0` + `tools/lint-diff.mjs`. La verificación de los hallazgos #1–#6 y las 2 entradas nuevas se ejecutó en proceso mediante Node `vm` con `angular@1.3.15`, `angular-mocks@1.3.15`, `angular-ui-router@0.2.13` y las vistas compiladas `app/views/pages/recover.html` y `app/views/pages/reset.html` (DOM shim en `$env:TEMP`, sin sockets).
- No se leyó `.env` ni se creó o modificó ningún archivo del repositorio.
