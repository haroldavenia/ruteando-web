# Informe implementador — ACC-002 — 2026-12-10

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `3d0c1ce1` (rama `feat/124-auth-register`)
- Rama / worktree: `feat/124-auth-register`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: las pruebas `[ACC-002 …]` (unitarias, de contrato y E2E) se escribieron antes que `auth_account.js`, `register_controller.js` y `verify_controller.js`; no se guardó la salida de la ejecución en rojo (los servicios y controladores no existían, así que el inyector fallaba en todas).

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `AuthAccount.register` envía los obligatorios y solo los opcionales con valor; panel «Revisa tu correo» sin ir al home (unitaria, contrato con `post__auth__register.json`, E2E) |
| CA-2 | Cumple | Política (≥16, mayúscula, minúscula, dígito, `@$!%*?&`) y repetición validadas antes de enviar; regla visible bajo el campo (unitaria) |
| CA-3 | Cumple | «Reenviar correo» → `POST /auth/resend-verification {email}`, aviso neutro; 429 con la espera (unitaria, E2E) |
| CA-4 | Cumple | `#/access/verify?token=` → una sola llamada, `AuthSession.adopt`, `app.home` con `location: 'replace'` (unitaria, contrato, E2E) |
| CA-5 | Cumple | `$urlRouterProvider.when('/access/activate/:token', …)` → `/access/verify?token=` (E2E) |
| CA-6 | Cumple | 409 `EMAIL_ALREADY_EXISTS` → error en el correo con enlace a recuperar (unitaria, contrato con el fixture del gateway) |
| CA-7 | Cumple | `TOKEN_EXPIRED` → reenvío; `INVALID_TOKEN` o sin token → «Enlace no válido o ya usado» y volver al inicio; red → reintentar (unitaria, E2E) |
| CA-8 | Cumple | País obligatorio; teléfono E.164; plan de prueba → «14 días · 2 asientos» (unitaria, E2E) |
| CA-9 | Cumple | Panel con la empresa y la fecha de fin de la prueba (`mediumDate`, hora local); no abre sesión (unitaria, contrato) |
| CA-10 | Cumple | `/verify-email?token=` (servidor de FND-002) → `#/access/verify` → verificación (E2E) |
| CA-11 | Cumple | `PASSWORD_POLICY_VIOLATION` → error en la contraseña; código con texto propio en `ErrorMessages` e i18n (unitaria, contrato con el fixture del gateway) |
| CA-12 | Cumple | 404 del reenvío = mismo aviso neutro en registro, verificación y login (unitaria) |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
npx karma start (contenedor, Chromium headless) -> unit 212/212; SUITE=integration 26/26; cobertura de líneas 99,48 % (auth_account, register_controller, verify_controller 100 %)
npx playwright test (contenedor, SPA compilada con gulp scripts_app + templates_views + i18n) -> 20/20 (6 de ACC-002)
node --test tools/test/*.test.mjs tests/tools/*.test.mjs (VM de la carpeta) -> 129/129
node tools/specs.mjs lint ACC-002 -> PASS (12 criterios)
node tools/specs.mjs legacy-scan --id ACC-002 -> 16 coincidencias, todas en activate_controller.js y register_two.jade (se eliminan con git rm)
npx --yes eslint@10.15.0 (archivos nuevos y cambiados) -> 0 errores
```

## Limitaciones y no verificado
- `npm test`, `npm run test:e2e` en Windows: los ejecuta la persona (verificación externa) tras el `git rm`.
- Sin sonda en vivo del registro (D1): crearía un tenant real por ejecución. La verificación con un correo real queda como prueba manual con la cuenta `sdd-test`.
- Las claves i18n `access.registerTwo.*` y `access.register.*` antiguas quedan en `master/i18n` sin uso; las retira la historia de idiomas.

## Adenda — correcciones del ciclo 1 (D3), 2026-12-11

En respuesta a `2026-12-11-1-validador.md` (#1–#2 Media, #3–#5 Baja), `2026-12-11-2-contendiente.md` (#1–#2 Alta, #3–#6 Media, #7–#8 Baja) y `2026-12-11-3-calidad-seguridad.md` (H-1–H-3 Baja).

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| Cont. #1, Val. #1 (CA-2 solo al enviar) | `errorFor(campo)`: error en vivo de contraseña, repetición, correo y teléfono; el error de un envío anterior se retira al cambiar el campo | `[ACC-002 CA-2]` unitaria (ciclo 1) y E2E nueva |
| Cont. #2, Val. #4–#5, C-S H-1 (`VALIDATION_ERROR` sin campos; correo mal formado = «obligatorio») | Campos de `details` marcados con `access.signup.errors.INVALID` (sin pintar el texto del servidor); `ng-model-options allowInvalid` y `AuthAccount.EMAIL` → «Escribe un correo válido» | `[ACC-002 CA-1]`, `[ACC-002 CA-2]` |
| Cont. #3 (reenvío mudo en enlace vencido) | Validación del correo con mensaje en el campo; se limpia el aviso anterior | `[ACC-002 CA-7]` (ciclo 1) |
| Cont. #4 (429 sin bloqueo) | `isBlocked()` durante `Retry-After` en registro, reenvío y verificación; botones con `ng-disabled` | `[ACC-002 CA-3]`, `[ACC-002 CA-7]` |
| Cont. #5 (login: fallo de red oculta el reenvío) | Solo 404 lo oculta (aviso neutro); red/5xx lo conservan; 429 lo oculta mientras dure el bloqueo | `[ACC-002 CA-12]` (login, red) |
| Cont. #6, Val. #2, C-S H-3 (§10/§11) | Filas CA-11 y CA-12; D1–D3 se firman al cerrar | `dod` |
| Cont. #7 (`adopt` hereda aviso y `returnTo`) | `adopt()` los descarta | `[ACC-002 CA-4]` (ciclo 1) |
| Cont. #8 (token límite y token en el historial) | `?token` sin valor o en blanco → no válido sin llamada; tras 400 el token sale de la URL (`location: 'replace', notify: false`). `%2F` aceptado en D3 | `[ACC-002 CA-7]` |
| Val. #3 (texto del login no condicional) | `access.login.RESEND_OK` con la redacción neutra | — |
| C-S H-2 (ramas sin prueba) | Pruebas de `cancel()` y de la guarda de doble reenvío; claves `registerTwo` quedan para la historia de idiomas | `[ACC-002 CA-3]` (ciclo 1) |

```
npx karma start (contenedor) -> unit 221/221; SUITE=integration 26/26; cobertura de líneas 99,7 % (register_controller, verify_controller, auth_account 100 %)
npx playwright test (contenedor, SPA recompilada) -> 21/21 (7 de ACC-002)
npx --yes eslint@10.15.0 (archivos del ciclo) -> 0 errores en los archivos de ACC-002
```
Pendiente de la persona: `npm test` y `npm run test:e2e` en Windows.
