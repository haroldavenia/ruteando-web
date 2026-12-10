# Informe contendiente (verificación focalizada) — ACC-001 — 2026-12-10

- Agente / modelo efectivo: contendiente / Gemini Pro (tier pro)
- Commit evaluado: `9fbf0e4a`
- Rama / worktree: `feat/116-auth-session`
- Contexto: subagente limpio
- Modelo de la sesión principal: Gemini 4 Carbon — Limitación aceptada: misma familia Gemini por costo (D7)

Veredicto focalizado: APROBADO

## Verificación focalizada 9fbf0e4a
| Hallazgo | Estado | Prueba / verificación en `9fbf0e4a` |
| --- | --- | --- |
| #1 (Alta — pantalla en blanco si `/auth/refresh` falla por red/5xx al recargar) | Cerrado | `auth_session.js:16,220-227` y `master/i18n/{es,en,es_AR,pt_BR}.json`. Reproducido en Node `vm` (`repro-focal-acc001.mjs`): recarga a `app.places.list` con `hanoitToken = 'R1'` y `503 SERVICE_UNAVAILABLE` → navega a `access.login`, `AuthSession.consumeNotice() === 'access.session.UNAVAILABLE'` y conserva `hanoitToken === 'R1'`. |
| #2 (Alta — carrera `refresh()` en vuelo vs `logout()` / `login()`) | Cerrado | `auth_session.js:27,55,85,93-109,120-135` y `auth_interceptor.js:46`. Reproducido en Node `vm` (`repro-focal-acc001.mjs`): (a) `refresh` con `200 {A2, R2}` tras `logout()` se descarta (`STALE_SESSION`), revoca `R2` con `POST /api/v1/auth/logout {refreshToken: 'R2'}` y mantiene `isAuthenticated() === false` / `hanoitToken === null`; (b) `401` tardío de un `refresh` viejo tras nuevo `login()` (`A_NEW`/`R_NEW`) se descarta sin expirar la sesión nueva. |
| #3 (Alta — `dod` con `probe()`, `context` `EISDIR`, `ensure-build` `login2.html`, `T-2` contrato, filas §10, `D2`/`D3`) | Cerrado | `tools/specs.mjs:232,530`, `tests/e2e/ensure-build.mjs:31`, `tests/integration/auth-session/auth.contract.spec.js:18-46`, `ACC-001-auth-session.md:200-221,234-235`. Ejecutado: `node tools/specs.mjs lint ACC-001` (`exit 0`), `node tools/specs.mjs context ACC-001` (`exit 0`), `node tools/specs.mjs dod ACC-001` (`[PASS] CA-15` y `[PASS] sección 10 con una fila por CA`), `node --test tools/test/specs.test.mjs tests/tools/ensure-build.test.mjs` (`43/43`), y `needsBuild` en Node con `login.html` (`false` sin `login2.html`). `T-2` verificado externamente en Karma (`SUITE=integration 22/22`); `D2` y `D3` aprobadas por Harold Avenia en §11. |
| #4 (Media — `ApiError` de `ensureFresh()` interceptado por `authResponseInterceptor`) | Cerrado | `authResponseInterceptor.js:14`. Reproducido en Node `vm`: con `expiresIn: 30` y `POST /api/v1/auth/refresh` respondiendo `0`, `message.show` recibe `0` llamadas y `ApiClient.get('/places')` rechaza con el `ApiError` intacto (`status: 0, code: 'NETWORK_ERROR'`). |
| #5 (Media — `503`/red de `refresh` devuelto como `401`; rotación extra con token anterior) | Cerrado | `auth_interceptor.js:42-47`. Reproducido en Node `vm`: (a) `401` en `/places` + `503` en `/auth/refresh` rechaza `ApiClient` con `status: 503, code: 'SERVICE_UNAVAILABLE'`; (b) `401` en petición enviada con `Bearer A1` cuando memoria ya tiene `A2` reintenta con `Bearer A2` sin llamar a `refresh()`. |
| #6 (Media — evento `storage` entre pestañas y retardo de 5 s en `logout()`) | Cerrado / Aceptado en D4 | `auth_session.js:154-174`. (#6a: rotación extra entre pestañas con access < 60 s **aceptada en D4** conforme a ADR-0004.) Reproducido en Node `vm`: (#6b) `StorageEvent` con `key: null` cierra sesión (`isAuthenticated() === false`, va a `access.login`); (#6c) `logout()` llama a `$state.go('access.login')` de forma síncrona antes de que responda `POST /auth/logout`. |
| #7 (Media — `cleanStateToGo` inválido en `main.js` y `restore()` tardío fuera de ruta) | Cerrado | `main.js:29-41`, `auth_session.js:201-228`. Reproducido en Node `vm`: `AppController` con `newState = '/app/maps/editAddress'` en `app.maps.address` no ejecuta `$state.go`; si el usuario pasa a `access.login` mientras `restore()` está pendiente, al resolver `restore()` la guarda no lo saca de `access.login`. |
| #8 (Media — doble envío / `429` en `resendVerification` y `423` con `lockedUntil` inválido o pasado) | Cerrado | `login_controller.js:24,59-75,92-104`, `login.jade:12-13`. Reproducido en Node `vm`: doble invocación a `resendVerification()` dispara 1 sola petición; ante `429` fija `canResend = false` e `isBlocked() = true` (oculto en `login.jade:12`); ante `423` con `'not-a-date'` o fecha pasada muestra `errors.fallback.ACCOUNT_LOCKED` con `isBlocked() === false`. |
| #9 (Baja — `QuotaExceededError` y `expiresIn: NaN` en `tokenStorage.js`) | Cerrado | `tokenStorage.js:27-34`. Reproducido en Node `vm`: `QuotaExceededError` en `localStorage.setItem` ocurre antes de fijar `accessToken`, dejando `AuthSession.isAuthenticated() === false` y `tokenStorage.get() === null`; `expiresIn: NaN` deja `getExpiresAt() === null` y no fuerza `refresh()`. |
| #10 (Baja — barra final en rutas públicas; `journeys_form_controller` legacy) | Cerrado / Diferido en D4 | `auth_session.js:15`. Reproducido en Node `vm`: `AuthSession.isPublic('/api/v1/auth/login/') === true` y `POST /api/v1/auth/login/` no envía cabecera `Authorization`. `journeys_form_controller.js:68` (`Bearer null`) queda diferido a `PAQ-003` según D4. |

## Entradas nuevas sobre las correcciones (máx. 2)
1. **Observación (no bloquea) — Baja** (`auth_session.js:166-174`, corrección de #2/#6):
   - **Cómo reproducir (Node `vm`)**: pestaña B recargando `app.places.list` con `hanoitToken = 'R1'` (`restore()` en vuelo, `tokenStorage.get() === null`, `user === null`); antes de que responda `POST /api/v1/auth/refresh`, la pestaña A borra `hanoitToken` y dispara `StorageEvent({ key: 'hanoitToken', oldValue: 'R1', newValue: null })`; luego resuelve `/auth/refresh` en B con `200 {A2, R2}`.
   - **Observado vs. esperado**: la guarda `if (tokenStorage.get() || user !== null)` de `auth_session.js:169` omite `end('logout', true)` y no incrementa `epoch`; si el `/auth/refresh` de B llegó al backend antes que el `/auth/logout` de A, B termina en `app.places.list` con `isAuthenticated === true` y reescribe `hanoitToken = 'R2'` pese al logout previo en A.
2. **Observación (no bloquea) — Baja** (`auth_interceptor.js:42-43`, corrección de #5b):
   - **Cómo reproducir (Node `vm`)**: petición `GET /api/v1/places` enviada en sesión 1 (`Bearer A1`, `tenantId: 't1'`); antes de recibir `401`, el usuario ejecuta `AuthSession.logout()` y `AuthSession.login()` con otra cuenta/sesión (`Bearer A2`, `tenantId: 't2'`); al llegar el `401` tardío de la petición vieja, `auth_interceptor.responseError` evalúa `current && config.headers.Authorization !== 'Bearer ' + current` sin comprobar cambio de `epoch`.
   - **Observado vs. esperado**: `auth_interceptor` reintenta automáticamente la petición de la sesión 1 enviándola con `Bearer A2` de la sesión 2 (`authRetried = true`), obteniendo datos del nuevo contexto en lugar de rechazar la petición obsoleta.

## Comandos ejecutados (literal)
```
git rev-parse HEAD; git status --short; git log -n 2 --oneline -> exit 0 (HEAD 9fbf0e4a191b613880a0b9bc5b6a1cff68903ad9; working tree limpio)
node tools/specs.mjs lint ACC-001 -> exit 0 (== Resultado: PASS, 20 criterios)
node tools/specs.mjs dod ACC-001 -> exit 1 (solo quedan pendientes veredictos focalizados de contendiente/calidad-seguridad y tabla §10 que se llena al cerrar; [PASS] CA-15 y filas CA-1..CA-20)
$null = node tools/specs.mjs context ACC-001 -> exit 0
node --test tools/test/specs.test.mjs tests/tools/ensure-build.test.mjs -> exit 0 (43 pass, 0 fail)
node "$env:TEMP\repro-focal-acc001.mjs" -> exit 0 tras corregir harness de prueba (H1..H10 PASS; NEW1 observado; script eliminado en $env:TEMP)
node "$env:TEMP\repro-new2-acc001.mjs" -> exit 0 (NEW2 observado; script eliminado en $env:TEMP)
git status --short -> exit 0 (vacío; 0 scripts temporales en $env:TEMP)
```

## Limitaciones y no verificado
- **Modelo de la sesión principal**: `Gemini 4 Carbon` — Limitación aceptada: misma familia Gemini por costo (D7).
- **Verificación externa citada (no repetida en sandbox)**: ejecutada por la persona en Windows sobre las correcciones de `9fbf0e4a` (2026-12-10): `npm test` (`128/128`, `128 pass, 0 fail`), `npm run test:e2e` (`14/14`, `14 pass, 0 fail`), `npm run test:api` (`7/7`, de antes del ciclo sin cambios en `[ACC-001 CA-15]`) y Karma en contenedor Chromium headless (`unit 195/195`, `SUITE=integration 22/22`, cobertura de líneas `99,53 %`).
- **No ejecutado en este subagente (restricción de sandbox/presupuesto)**: navegador real (Karma/Playwright), `test:server`, `test:api`, `eslint`, `npm audit` y `gitleaks`; la verificación focalizada en código AngularJS se realizó en proceso con Node `vm`, `$httpBackend` y `localStorage`/`StorageEvent` simulados.
