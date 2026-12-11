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
