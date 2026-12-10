# Informe implementador — ACC-001 — 2026-12-10

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `ce888769` (rama `feat/116-auth-session`)
- Rama / worktree: `feat/116-auth-session`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
TDD: las pruebas unitarias `[ACC-001 …]` se escribieron antes del código y fallaron (parte 1: 19/19 en rojo sin `auth_session.js`; parte 2: 12 en rojo con el `LoginController` OAuth); CA-14 (herramienta) en rojo hasta retirar `authRequestInterceptor.js`.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `AuthSession.login` → `POST /auth/login {email (trim, minúsculas), password}`; `LoginController` navega a `app.home` (`tests/unit/auth-session/*.spec.js`); E2E sobre la SPA compilada (`tests/e2e/auth-session.e2e.mjs`) |
| CA-2 | Cumple | `authInterceptor`: Bearer en `/api/v1`, nunca en `/auth/login|refresh|logout` (unitaria) |
| CA-3 | Cumple | 3 × 401 → 1 `POST /auth/refresh`, refresh nuevo guardado, 3 reintentos con el token nuevo (unitaria) |
| CA-4 | Cumple | reintento con 401 → sin nuevo reintento, sesión expirada, `returnTo` guardado (unitaria) |
| CA-5 | Cumple | `expiresAt` a 30 s → renueva antes (jasmine.clock); a 61 s no (unitaria) |
| CA-6 | Cumple | guarda de navegación: recarga con refresh → `restore()` y mismo estado (unitaria + E2E `#/app/places/list`) |
| CA-7 | Cumple | `logout`: `POST /auth/logout {refreshToken}`, limpia aunque el backend falle, `session:ended`, login (unitaria + E2E) |
| CA-8 | Cumple | refresh 401 → login con aviso → tras autenticarse vuelve a `app.vehicles.list` (unitaria + E2E) |
| CA-9 | Cumple | `INVALID_CREDENTIALS` → «Correo o contraseña incorrectos» (unitaria + E2E) |
| CA-10 | Cumple | 423 → hora local `HH:mm` de `details.lockedUntil` y botón bloqueado hasta entonces (unitaria) |
| CA-11 | Cumple | 429 `Retry-After: 875` → botón bloqueado con cuenta atrás 875 → 870 → 0 (unitaria, jasmine.clock + `$interval`) |
| CA-12 | Cumple | `EMAIL_NOT_VERIFIED` → «Reenviar verificación» (`POST /auth/resend-verification {email}`) (unitaria) |
| CA-13 | Cumple | `ACCOUNT_DISABLED` → cuenta o empresa desactivada (unitaria) |
| CA-14 | Cumple | `legacy-scan --id ACC-001` sin coincidencias tras eliminar `authRequestInterceptor.js` (D2); `resincTknRefresh` solo ejecuta el callback (`tests/tools/auth-session.test.mjs`) |
| CA-15 | Cumple | `tests/api/auth-session.api.test.mjs` contra el backend de AWS por Tailscale (persona, Windows): forma de los fixtures, refresh nuevo, logout 200 y refresh posterior 401 |
| CA-16 | Cumple | `user` de la respuesta en `AuthSession.getUser()`; el access token no aparece en `localStorage` (unitaria) |
| CA-17 | Cumple | `INVALID_TOKEN` tras funcionar en la pestaña → `access.session.REPLACED`; sesión restaurada que nunca funcionó → `EXPIRED` (unitaria) |
| CA-18 | Cumple | toma el refresh de otra pestaña; reintento único si otra pestaña lo rota durante la renovación; evento `storage` de logout (unitaria) |
| CA-19 | Cumple | sin sesión no hay `Authorization`; rutas públicas y plantillas sin cabecera (unitaria) |
| CA-20 | Cumple | `session:ended` una sola vez con 3 fallos; `tenant:changed` solo con otro tenant (unitaria) |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
npx karma start karma.conf.cjs --single-run (contenedor, Chromium headless) -> 179/179 SUCCESS
COVERAGE=1 karma -> líneas 99,51 %; auth_session.js, auth_interceptor.js, tokenStorage.js, login_controller.js, logout_controller.js 100 % líneas
node --test tools/test/*.test.mjs tests/tools/*.test.mjs (VM de la carpeta) -> 125 pass, 1 fail ([ACC-001 CA-14] hasta el git rm de authRequestInterceptor.js)
node tools/specs.mjs lint ACC-001 -> PASS (20 criterios)
npx playwright test (contenedor, SPA compilada en Windows con los cambios de D3 y app.js recompilado con gulp scripts_app; vendor/jsPDF enlazado a vendor/jspdf por mayúsculas en Linux) -> 14/14
npx --yes eslint@10.15.0 (archivos nuevos y cambiados de ACC-001) -> 0 errores en archivos nuevos; los cambiados conservan errores heredados fuera de las líneas tocadas (lo filtra lint-diff en CI)
```

## Limitaciones y no verificado
- Verificación externa (persona, Windows, 2026-12-10, tras el `git rm`): `npm test` 126/126 (herramientas, servidor y Karma), `npm run test:e2e` 14/14, `npm run test:api` 7/7 con `BACKEND_URL` por IP Tailscale (el certificado incluye la IP en su SAN; el archivo hosts dejó de resolver `hanoit` tras una reescritura de Tailscale).
- Hallazgos de la integración E2E (D3, corregidos): el build no copiaba `externModules/` a `vendor/` (ninguna pantalla `app.*` abría); `main.js` deshacía la URL tras el login; el aviso de expiración no se veía con el login ya abierto.
- Observaciones fuera de alcance: `server/sidebar-menu.json` no existe y el menú lateral muestra `alert('Failure loading menu')` (ACC-005, menú); en Windows `vendor/jsPDF` y `vendor/jspdf` (bower) se mezclan por mayúsculas.
- CA-15 cierra cualquier sesión abierta con la cuenta de pruebas (§9).
- Pantallas legacy siguen llamando a rutas antiguas (no `/api/v1`) sin token: se migran en sus historias.
