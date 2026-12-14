# Informe contendiente — ACC-004 — 2026-12-14

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `f1a1a720`
- Rama / worktree: `feat/128-auth-profile`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

## Veredicto
FAIL

Veredicto: FAIL

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | No cumple | En reproducción Node `vm` con AngularJS 1.3.15 (`current_user.js:17-24`, `profile_controller.js:59-74`), un `GET /auth/me` en vuelo sobrevive a `logout()` + `adopt()` y envenena la sesión del nuevo usuario; además, si `/auth/me` resuelve tras `logout()`, `ProfileController` recibe `null` y lanza `TypeError` en `fill(null)`. El flujo nominal (login sin `/auth/me`, refresh sin `user`, cierre) sí cumple (`auth_profile.spec.js:51-111`, sonda API `2/2` en Windows, Karma `257/257` en `a92bbe54`). |
| CA-2 | Cumple con observaciones | En Node `vm`, `CurrentUser.changes` recorta espacios y omite teléfono vacío, `ProfileController.saveProfile` bloquea doble envío, marca campos de `VALIDATION_ERROR` sin CSTI/XSS y actualiza `TopNavbarController`. Observaciones: `PUT /auth/me` en vuelo tras `logout()` también provoca `fill(null)` `TypeError`, y `ProfileController` no protege cambios sin guardar al cambiar de estado (`sistema-ui.md` §3). Verificado E2E sobre `a92bbe54`. |
| CA-3 | No cumple | `400 INCORRECT_PASSWORD` y `401 INVALID_CREDENTIALS` llegan al controlador sin renovar ni cerrar sesión y limpian `current`; `401 UNAUTHORIZED` renueva y reintenta `PUT /auth/change-password`. Sin embargo, si se envía con `current === next` (error `profile.password.errors.SAME` en `next`) y luego se corrige `current`, el error en `next` queda atascado (`profile_controller.js:185-197`). Además, un `401` con `{ error: "" }` omite renovación (`auth_interceptor.js:21`). |
| CA-4 | Cumple | `top-navbar.jade:36-54` y `top_navbar_controller.js:6-23` usan `ng-bind="fullName"` y `domainLabel:'Role'` sin `ng-bind-html`, `data-*` inseguros ni `ng-controller` duplicado; en Node `vm` payloads `<img ...>` y `{{7*7}}` se mantienen literales. Verificado E2E `28/28` en `a92bbe54`. |
| CA-5 | Cumple | En Node `vm`, `AuthSession.passwordChanged('changed')` fija `notice = 'access.session.PASSWORD_CHANGED'` y `returnTo = null` antes de `session:ended`, no llama a `/auth/logout`, descarta y revoca un `/auth/refresh` en vuelo (`epoch`), sincroniza otras pestañas vía evento `storage`, y `LoginController` muestra el aviso `success`. Verificado E2E en `a92bbe54`. |
| CA-6 | Cumple | En Node `vm`, `429 Retry-After` bloquea cada formulario de forma independiente, un `429` sin `Retry-After` usa `errors.fallback.RATE_LIMIT_EXCEEDED` sin bloqueo perpetuo, `$destroy` cancela el `$timeout` (y no lo crea si llega destruido), y los errores `5xx`/red conservan lo escrito. Verificado en Karma `257/257` sobre `a92bbe54`. |
| Arnés / CI (`HAR-002 CA-18`) | No cumple | `npm run test:quiet` y `node --test "tests/tools/*.test.mjs"` fallan (`61/62`) en `[HAR-002 CA-18] test:api ejecuta las sondas en serie` (`tests/tools/arnes.test.mjs:119-122`) porque `package.json:45` reemplazó `--test-concurrency=1` por `--test-isolation=none`. |

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| 1 | Alta | `[HAR-002 CA-18]` / CI `test-and-coverage` | `package.json:45` (`tests/tools/arnes.test.mjs:119-122`) | Ejecutar `npm run test:quiet` o `node --test "tests/tools/*.test.mjs"` sobre `f1a1a720`. Observado: falla `[HAR-002 CA-18]` porque `scripts['test:api']` contiene `--test-isolation=none` sin `--test-concurrency=1`. Esperado: mantener `--test-concurrency=1` junto a `--test-isolation=none` (Node 24 acepta ambos flags juntos, verificado con `node --test --test-isolation=none --test-concurrency=1 "tests/tools/i18n.test.mjs"` → exit 0). | Rompe `npm test` y el job `test-and-coverage` del CI. Además, bajo `--test-isolation=none`, `tests/api/auth-session.api.test.mjs` revoca el refresh del usuario en el backend sin limpiar la sesión cacheada en `tests/api/_client.mjs` si un archivo posterior intentara refrescar. |
| 2 | Alta | ACC-004 CA-1 / Seguridad de sesión | `master/js/modules/services/current_user.js:12,17-24` | En Node `vm` (AngularJS 1.3.15 + `sources.json`), iniciar sesión A (`user: null`), llamar `CurrentUser.ensure()` (queda `GET /api/v1/auth/me` en vuelo), ejecutar `AuthSession.logout()` seguido de `AuthSession.adopt({ accessToken: 'B_TOKEN', refreshToken: 'B_REF', expiresIn: 3600, user: null })` y llamar `CurrentUser.ensure()` para el usuario B antes de responder el primer `/auth/me`. Observado: `meCount = 1`; B reutiliza la promesa en vuelo de A y al resolverse con `{ id: 'userA', role: 'super_admin' }`, `AuthSession.hasSession()` es `true` y `AuthSession.setUser` sobreescribe `CurrentUser.get()` de B con el perfil y rol de A. Esperado: invalidar `inflight` en `session:ended` y validar generación de sesión antes de aplicar `setUser`. | Envenenamiento cruzado de usuario, nombre y rol en `CurrentUser`, `TopNavbarController` y `ProfileController` tras cambiar de usuario con `/auth/me` en vuelo. |
| 3 | Media | ACC-004 CA-1, CA-2 | `master/js/custom/profile/profile_controller.js:59-67,72-74,110-112` (`master/js/modules/services/current_user.js:19-21,45-48`) | En Node `vm`, instanciar `ProfileController` (o invocar `saveProfile()`), ejecutar `AuthSession.logout()` mientras `GET /api/v1/auth/me` o `PUT /api/v1/auth/me` está en vuelo y luego flushear `200` con perfil válido. Observado: `AuthSession.setUser` ve `!hasSession()` y devuelve `null`; `ProfileController` llama `fill(null)` y lanza excepción no capturada `TypeError: Cannot read properties of null (reading 'firstName')` (y en carga inicial queda `status = 'loading'`). Esperado: no invocar `fill` si `user` es `null` o `$scope.$$destroyed` / sin sesión. | Error JS no controlado en `$exceptionHandler` si la sesión termina (p. ej. cierre en otra pestaña) mientras `/auth/me` está en vuelo. |
| 4 | Media | ACC-004 CA-3 / RF-3 | `master/js/custom/profile/profile_controller.js:150,185-197` | En Node `vm`, asignar `scope.password.values = { current: 'Abcdefghijklmno1!', next: 'Abcdefghijklmno1!', repeat: 'Abcdefghijklmno1!' }`, `$digest()`, llamar `scope.changePassword()` (`fieldErrors.next` pasa a `'profile.password.errors.SAME'`) y luego corregir `scope.password.values.current = 'Zyxwvutsrqponml9@'` + `$digest()`. Observado: `scope.passwordError('next')` sigue devolviendo `'profile.password.errors.SAME'` porque `$watch` solo limpia `{ next: ['repeat'] }` y no retira el error `SAME` de `next` al editar `current`. Esperado: limpiar `fieldErrors.next` (cuando sea `SAME`) al cambiar `current`. | El campo «Nueva contraseña» mantiene un falso mensaje de error aunque el usuario ya haya corregido «Contraseña actual». |
| 5 | Baja | `docs/ui/sistema-ui.md` §3 (Formulario) | `master/js/custom/profile/profile_controller.js:1-205` | En Node `vm`, cargar perfil, editar `scope.profile.values.firstName = 'UnsavedChange'` (`hasChanges() === true`) y emitir `$rootScope.$broadcast('$stateChangeStart', { name: 'app.home' }, {}, { name: 'app.profile' }, {})`. Observado: `defaultPrevented = false`; no hay guarda `$stateChangeStart` ni `beforeunload` con `RwConfirm.ask({ message: 'ui.form.leave' })`. Esperado: confirmar antes de abandonar con cambios sin guardar según `sistema-ui.md` §3 (aunque la spec ACC-004 §5 y la maqueta `#acc-004` no lo especificaron). | El usuario pierde ediciones no guardadas en el perfil al navegar a otra pantalla sin aviso. |
| 6 | Baja | ACC-004 CA-3 / D1 | `master/js/modules/services/auth_interceptor.js:18-22` | En Node `vm`, enviar `changePassword()` y responder `401` con cuerpo `{ error: '' }` (cadena vacía). Observado: `rejectedPassword` evalúa `typeof '' === 'string' && '' !== 'UNAUTHORIZED'` → `true`, no renueva el access token y `ProfileController` muestra `errors.code.UNAUTHORIZED` en el formulario dejando la sesión abierta e inválida (a diferencia de `ApiError.js:65`, que valida `body.error.trim() !== ''`). Esperado: considerar `typeof code === 'string' && code.trim() !== '' && code !== 'UNAUTHORIZED'` (y soportar JSON en string si algún proxy omite `application/json`). | Un `401` con `error` vacío en `/auth/change-password` evita la renovación automática del token. |

## Comandos ejecutados (literal)
```
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
node tools/specs.mjs lint ACC-004 -> exit 0 (DoR ACC-004: PASS)
node tools/specs.mjs trace -> exit 0 (Trazabilidad: OK)
node tools/specs.mjs lint-ui -> exit 0 (Sistema UI: PASS)
node tools/specs.mjs legacy-scan -> exit 0 (Total 291; bloqueantes 0)
npm run test:quiet -> exit 1 (falla [HAR-002 CA-18] test:api ejecuta las sondas en serie)
node --test "tests/tools/*.test.mjs" -> exit 1 (61 pass, 1 fail: [HAR-002 CA-18])
node --test --test-isolation=none --test-concurrency=1 "tests/tools/i18n.test.mjs" -> exit 0 (5 pass)
npx -y eslint@10.15.0 -f json -o "$env:TEMP\eslint-acc004.json" ... -> exit 1 (403 Forbidden al descargar eslint del registro npm en el sandbox)
node "$env:TEMP\acc004-vm-test.mjs" (AngularJS 1.3.15 + angular-mocks + sources.json en Node vm) -> exit 0 (reproduce Hallazgos 2, 3, 4 y 6; confirma 2 401 simultáneos, storage entre pestañas y anti-CSTI en VALIDATION_ERROR.details)
node "$env:TEMP\acc004-xss-test.mjs" (inspección de app/views/pages/profile.html, app/views/partials/top-navbar.html y TopNavbarController + domainLabel en Node vm) -> exit 0 (sin ng-bind-html ni data-* con datos; payloads HTML/CSTI literales)
node "$env:TEMP\acc004-vm-extra.mjs" (Node vm) -> exit 0 (confirma GET /auth/me 401->refresh->retry, revocación de refresh en vuelo tras passwordChanged('changed'), 429 sin Retry-After y reproducción de Hallazgo 5)
```

## Limitaciones y no verificado
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7).
- ESLint (`npx -y eslint@10.15.0` + `tools/lint-diff.mjs`) no pudo ejecutarse dentro del sandbox porque el acceso de red al registro npm está bloqueado (`403 Forbidden`); el lint de las líneas cambiadas queda no verificado aquí.
- No se repitieron en el sandbox Karma (`ChromeHeadless`), Playwright E2E ni sondas API en vivo por requerir navegador, puertos o red; se citan las verificaciones externas ejecutadas fuera del sandbox:
  - Sonda API en vivo contra backend real en Windows: `node --test --test-reporter=spec tests/api/auth-profile.api.test.mjs` → `2/2` («refresh trae user: true»; «contraseña actual incorrecta → HTTP 400 INCORRECT_PASSWORD»).
  - Karma en contenedor Chromium headless sobre `a92bbe54` (código de producto sin cambios en `f1a1a720`): `unit 257/257`; `SUITE=integration 32/32`; cobertura de líneas `99,5 %`.
  - Playwright en contenedor con SPA recompilada sobre `a92bbe54`: `28/28` (`4` de ACC-004 + `ACC-001 CA-7`).
- Las reproducciones en Node `vm` cargan `angular.js` 1.3.15, `angular-mocks.js` y `tests/helpers/sources.json` con un shim mínimo de DOM/`localStorage`, por lo que la renderización HTML completa de las plantillas compiladas descansa en la verificación E2E citada más la inspección estática y pruebas unitarias de enlaces.
- El archivo preexistente modificado en el árbol de trabajo (`specs/migracion-api-v1/f1-acceso/evidencia/ACC-003/2026-12-11-4-contendiente.md`) no fue modificado ni incluido en la evaluación; los scripts temporales usados en `$env:TEMP` fueron eliminados al finalizar.
