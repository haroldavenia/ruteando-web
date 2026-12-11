# Informe contendiente (verificación focalizada) — ACC-002 — 2026-12-11

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `00d7c670`
- Rama / worktree: `feat/124-auth-register`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

Veredicto focalizado: APROBADO

## Verificación focalizada 00d7c670

| # | Severidad | Hallazgo previo | Estado en `00d7c670` | Prueba y verificación |
| --- | --- | --- | --- | --- |
| 1 | Alta | `CA-2`: contraseña de 14 caracteres no se marcaba inválida al escribir antes de enviar | **Cerrado** | Compilado `app/views/pages/register.html` en Node `vm` con AngularJS 1.3.15 (`RegisterController`, `register_controller.js:52-68`, `register.jade:88-95`): sin llamar a `submit()`, fijar `#su-password` a `'Abcdefgh12345!'` activa `.has-error` y actualiza `#su-password-rule` con la regla de 16 caracteres; corregir a `'Abcdefghijklmno1!'` limpia `.has-error`; `passwordRepeat` distinto también marca en vivo y editar tras `submit()` limpia el error previo. Cubierto además por `[ACC-002 CA-2]` unitaria (`auth_register.spec.js:177-193`) y E2E (`auth-register.e2e.mjs:40-49`), verificadas externamente en Windows (`21/21` E2E, `221/221` unit). |
| 2 | Alta | `400 VALIDATION_ERROR` no marcaba campos de `details`; correo mal formado (`ana@`) mostraba `REQUIRED` | **Cerrado** | En Node `vm` sobre `register.html`: 1) `400 VALIDATION_ERROR` con `details: { tenantName: '{{7*7}}<img src=x>', phone: 'must match pattern', extraUnknown: 'x' }` (`register_controller.js:106-112`) marca `.has-error` en `#su-tenant` y `#su-phone` con `"Revisa este campo."` (`access.signup.errors.INVALID`, sin interpolar `details` crudos ni evaluar `{{7*7}}`), ignora claves ajenas a `FIELDS` y muestra alerta `"Revisa los campos marcados."`; editar `#su-tenant` retira el error. 2) `#su-email` con `ng-model-options="{ allowInvalid: true }"` (`register.jade:80`) conserva `'ana@'` en `$scope.form.email` y muestra `"Escribe un correo válido (nombre@empresa.com)."` tanto al escribir como tras `submit()`. Cubierto en `auth_register.spec.js:195-212`. |
| 3 | Media | Reenvío mudo en enlace vencido (`verify.jade`) con correo vacío o inválido | **Cerrado** | En Node `vm` sobre `app/views/pages/access/verify.html` tras `400 TOKEN_EXPIRED` (`verify_controller.js:69-81`, `verify.jade:12-16`): enviar con `#verify-email` vacío o `'ana@'` marca `.has-error`, muestra `"Campo obligatorio."` / `"Escribe un correo válido (nombre@empresa.com)."`, no dispara petición HTTP y limpia (`$scope.alert = null`) un aviso verde `RESEND_OK` previo. Cubierto en `auth_register.spec.js:256-278`. |
| 4 | Media | `429 RATE_LIMIT_EXCEEDED` con `Retry-After` sin desactivar botones | **Cerrado** | En Node `vm` sobre `register.html` y `verify.html` (`register_controller.js:35-47,85,120`, `verify_controller.js:30-37,42,45,70`): tras `429` con `Retry-After`, los botones de crear cuenta, reenviar en registro, reintentar verificación y reenviar en enlace vencido reciben `disabled="disabled"`, bloquean llamadas repetidas y se rehabilitan tras `$timeout.flush()`. Cubierto en `auth_register.spec.js:214-226,268-278`. |
| 5 | Media | En login, fallo de red del reenvío ocultaba el botón permanentemente | **Cerrado** | En Node `vm` sobre `app/views/pages/login.html` (`login_controller.js:92-107`, `login.jade:12-13`, `master/i18n/*.json`): tras `400 EMAIL_NOT_VERIFIED`, `POST /auth/resend-verification` con `0` (`NETWORK_ERROR`) o `500` mantiene `canResend === true` y el botón visible; `404` oculta el botón y muestra el mismo `access.login.RESEND_OK` neutro que `200`; `429` con `Retry-After` oculta el botón mientras dura `isBlocked()`. Cubierto en `login_controller.spec.js:111-140`. |
| 6 | Media | `dod`: §10 sin `CA-11`/`CA-12` y aprobaciones pendientes en §11 | **Cerrado** | `ACC-002-auth-register.md:161-190` ya incluye `CA-11` y `CA-12` en §10 y registra `D3` en §11; `node tools/specs.mjs dod ACC-002` reporta `[PASS] sección 10 con una fila por CA`. El relleno de pruebas/commits en §10 y firmas de §11 se completan al cerrar y no cuentan como abiertos por regla del ciclo. |
| 7 | Baja | `AuthSession.adopt()` heredaba `notice` y `returnTo` previos | **Cerrado** | En `auth_session.js:93-100` y verificado en Node `vm`: tras fijar `setNotice('expired')` y `setReturnTo('app.places.list', { page: '2' })`, `AuthSession.adopt(...)` devuelve `consumeNotice() === null` y `consumeReturnTo() === null`. Cubierto en `auth_register.spec.js:239-245`. |
| 8 | Baja | `?token` sin valor / en blanco, retención de `?token=` tras `400` y `%2F` en `#/access/activate/` | **Cerrado** | En Node `vm` con `angular-ui-router` real y `config.js`: `#/access/verify?token` y `#/access/verify?token=%20%20` muestran `status === 'invalid'` con 0 peticiones HTTP (`verify_controller.js:18-20`); tras `400 TOKEN_EXPIRED` y `400 INVALID_TOKEN`, `dropToken()` (`verify_controller.js:38-40,54-61`) deja `$location.url() === '/access/verify'` sin recargar la vista. El caso `%2F` en `#/access/activate/` fue aceptado explícitamente en D3 (no cuenta como abierto). |

### Entradas nuevas sobre las correcciones (máx. 2)
1. **Validación en vivo y `allowInvalid` combinados en `RegisterController`** (`register_controller.js:52-68,106-112`): probado en Node `vm` sobre `register.html` con correo con espacio intermedio (`'ana @acme.co'` → `EMAIL`), cambio posterior de `#su-password` teniendo `#su-password2` ya rellenado (marca `PASSWORD_REPEAT` al instante en `errorFor('passwordRepeat')`) y edición de correo tras `400 VALIDATION_ERROR` con `details: { email: 'bad' }` (marca `INVALID` y limpia al editar a `'ana@acme.org'`). Sin hallazgos.
2. **Retirada de token con `ui-router` real (`dropToken()`) tras `400`** (`verify_controller.js:38-40`, `config.js:49-53`): probado en Node `vm` cargando `angular-ui-router.js` y `master/js/modules/config.js` en `/access/verify?token=viejo` (`TOKEN_EXPIRED`) y `/access/verify?token=usado` (`INVALID_TOKEN`). `$state.go('access.verify', { token: null }, { location: 'replace', notify: false })` actualiza `$location.url()` a `'/access/verify'` conservando el estado visible de la vista (`#verify-email` y la alerta) sin disparar una segunda verificación. Sin hallazgos.

## Comandos ejecutados (literal)
```
git rev-parse HEAD -> exit 0 (00d7c6706e5fbcb85d43ebc02f2fbbe087422b58)
git status --short -> exit 0 (vacío al inicio y al final)
node tools/specs.mjs lint ACC-002 -> exit 0 (== Resultado: PASS)
node tools/specs.mjs dod ACC-002 -> exit 0 (== Resultado: FAIL por veredicto previo de contendiente y relleno de §10 al cierre; [PASS] sección 10 con una fila por CA)
node tools/specs.mjs legacy-scan --id ACC-002 -> exit 0 (Total 0; bloqueantes 0)
node "$env:LOCALAPPDATA\npm-cache\_npx\c92e9954e85c1641\node_modules\eslint\bin\eslint.js" -f json -o "$tmp\eslint.json" master/js/custom/access/login_controller.js master/js/custom/access/register_controller.js master/js/custom/access/verify_controller.js master/js/modules/services/auth_account.js master/js/modules/services/auth_session.js tests/e2e/auth-register.e2e.mjs tests/unit/auth-register/auth_register.spec.js tests/unit/auth-session/login_controller.spec.js -> eslint_exit=0
node tools/lint-diff.mjs --report "$tmp\eslint.json" --base main -> lint_diff_exit=0 (Lint del diff: 0 problema(s) en líneas cambiadas; 0 heredado(s) en esos archivos)
node "$env:TEMP\acc002-focal-run\run_tests.mjs" (tanda 1: #1, #2, #3, #4) -> exit 0 (TEST_1_PASS, TEST_2_PASS)
node "$env:TEMP\acc002-focal-run\run_tests.mjs" (tanda 2: #5, #7) -> exit 0 (TEST_3_PASS)
node "$env:TEMP\acc002-focal-run\run_tests.mjs" (tanda 3: #8, Probe 1, Probe 2 con config.js + angular-ui-router) -> exit 0 (PROBE_2_EXPIRED_URL=/access/verify state=access.verify; PROBE_2_INVALID_URL=/access/verify state=access.verify; TEST_4_PASS; PROBE_1_PASS)
Remove-Item -Recurse -Force "$dir" -> exit 0 (temp_clean=True; acc002-focal* count=0)
```

## Limitaciones y no verificado
- Modelo de la sesión principal: `Gemini 4 Carbon` — **Limitación aceptada: misma familia Gemini por costo (D7)**.
- En el sandbox no se ejecutaron navegador, puertos ni suites completas; se cita la **verificación externa ejecutada por la persona en Windows sobre `00d7c670` (2026-12-11)**: `npm test` en verde, `npm run test:e2e` → `21/21` (`21 pass, 0 fail`), y Karma en contenedor Chromium headless (`unit 221/221`, `SUITE=integration 26/26`, cobertura de líneas `99,7 %`).
- Las comprobaciones focalizadas en Node `vm` usaron un DOM mínimo en memoria sobre AngularJS 1.3.15, `angular-mocks@1.3.15`, `angular-ui-router`, `angular-translate` y las vistas compiladas en `app/views/pages/`.
- Cobertura de diff (`coverage:diff`) y sonda en vivo de registro (excluida por `D1`, cuota 3/h/IP; correo real con `sdd-test` en prueba manual según §9) no re-ejecutadas en esta verificación focalizada.
