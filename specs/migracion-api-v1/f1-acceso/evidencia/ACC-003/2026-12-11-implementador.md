# Informe implementador — ACC-003 — 2026-12-11

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `00fdea75` (rama `feat/126-auth-recovery`)
- Rama / worktree: `feat/126-auth-recovery`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: las pruebas `[ACC-003 …]` se escribieron antes del código y fallaron (12/12 en rojo: `Unknown provider: oauthHttp` con los controladores legacy); pasan tras el cambio. La E2E de CA-3 descubrió el doble `LoginController` (D2).

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `POST /auth/forgot-password {email}` (normalizado) y aviso neutro «Si existe una cuenta, recibirás un correo…»; correo vacío o mal formado no se envía; un error de red no se muestra como enviado (unitaria, contrato, E2E) |
| CA-2 | Cumple | 429 → mensaje con la espera y botón deshabilitado durante `Retry-After` (unitaria) |
| CA-3 | Cumple | `#/access/reset?token=` → política y repetición en vivo; `POST /auth/reset-password {token,newPassword}`; login con aviso de éxito (unitaria, contrato, E2E) |
| CA-4 | Cumple | `TOKEN_EXPIRED` → «El enlace venció (vale 1 hora)» con «Pedir un enlace nuevo»; `INVALID_TOKEN` → «Enlace no válido o ya usado»; `PASSWORD_POLICY_VIOLATION`/`VALIDATION_ERROR` → error en la contraseña; 429 bloquea (unitaria, contrato) |
| CA-5 | Cumple | `/reset-password?token=t` (servidor de FND-002) y `#/access/reset/t` (`$urlRouterProvider.when`) → `#/access/reset?token=t` (E2E) |
| CA-6 | Cumple | `AuthSession.passwordChanged()`: cierre local sin `/auth/logout`, `session:ended {reason:'password_reset'}`, aviso de éxito en el login (unitaria, E2E) |
| CA-7 | Cumple | Sin token, `?token` vacío o en blanco → no válido sin llamada; tras 400 de token, `$state.go('access.reset', {token:null}, {location:'replace', notify:false})` (unitaria) |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
npx karma start (contenedor, Chromium headless) -> unit 233/233; SUITE=integration 29/29; cobertura de líneas 99,63 % (recovery_controller, reset_controller 100 %)
npx playwright test (contenedor, SPA recompilada; sin authHttp.js) -> 24/24 (3 de ACC-003)
node tools/specs.mjs lint ACC-003 -> PASS (7 criterios)
node tools/specs.mjs legacy-scan --id ACC-003 -> 4 coincidencias, todas en authHttp.js (se elimina con git rm)
npx --yes eslint@10.15.0 (archivos nuevos y cambiados) -> 0 errores
```

## Limitaciones y no verificado
- `npm test` y `npm run test:e2e` en Windows: los ejecuta la persona tras el `git rm`.
- Sin sonda en vivo (D1): la recuperación con un correo real es una prueba manual con la cuenta `sdd-test`.

## Adenda — ciclo 1 de revisión (2026-12-11)

Cambios por hallazgo (D3 en §11, pendiente de aprobar):

| Hallazgo | Cambio |
| --- | --- |
| Contendiente #1 (Media), validador #2, calidad H-1 | `RecoveryController`: el error del correo se retira al editarlo y el aviso anterior se limpia antes de validar |
| Contendiente #2 (Media) | `ResetController`: `VALIDATION_ERROR` usa `ErrorMessages.fieldErrors`; marca la contraseña solo con `newPassword`/`password`; si nombra `token` se trata como enlace no válido y se retira el token de la URL |
| Contendiente #3 | Cambiar cualquiera de las dos contraseñas retira los errores de envío de ambas |
| Contendiente #4 | El temporizador del 429 se cancela en `$destroy` y ante un segundo 429 (recuperación, restablecimiento, registro y verificación) |
| Contendiente #5 | `passwordChanged` fija aviso y `returnTo` antes de emitir `session:ended` |
| Calidad H-2 | `aria-describedby` en `#rc-email` y `#rs-password2`; prueba renombrada (solo 429) |
| Validador #1, calidad H-2 | La prueba de INVALID_TOKEN comprueba que se retira el token |
| Calidad H-3 | Filas CA-6 y CA-7 en §10 |
| Contendiente #6, i18n antiguas, fixture de contrato | Aceptados como Baja sin cambio (ver D3) |

Correos de prueba de ACC-002/ACC-003 pasan a `@example.invalid`.

Verificación: Karma unitarias 238/238, integración 29/29; ESLint 0 errores; Playwright 24/24 (entorno de nube con compilación propia).

Veredicto: PASS

## Adenda 2 — entradas nuevas de la verificación focalizada (2026-12-11)

| Entrada | Cambio |
| --- | --- |
| Contendiente focalizado #1 (Baja) | `ResetController`: editar solo `passwordRepeat` retira solo su error; editar `password` retira ambos |
| Contendiente focalizado #2 (Baja) | Recuperación, restablecimiento, registro y verificación: si el 429 llega con el scope destruido no se agenda `$timeout` |

Pruebas nuevas: `[ACC-003 CA-4] editar solo la repetición…`, `[ACC-003 CA-2] un 429 que llega con la pantalla ya cerrada…`, `[ACC-002 CA-3] un 429 que llega con la verificación ya cerrada…`.

Verificación: Karma unitarias 241/241, integración 29/29; ESLint 0 errores. D4 en §11, pendiente de aprobar.

Veredicto: PASS
