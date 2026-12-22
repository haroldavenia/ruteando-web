# AJU-001: Login web con canal y aviso de app móvil ante el 403 del driver

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Depende de | BCK-007 |
| Issue | #138 |
| Rama | `feat/138-login-canal-web` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js` |
| Endpoints `/api/v1` | `POST /auth/login` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Objetivo y contexto

Cuando el backend entregue BCK-007, el panel web indicará su canal al iniciar sesión y un `driver` recibirá 403 sin tokens. Hoy (ACC-005 CA-5) el frontend recibe tokens de un `driver` y tiene que revocarlos con `/auth/logout`.

| Método | Ruta | Cambio |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | Envía el canal web; 403 con el código de BCK-007 para `driver` |

## 2. Historia de usuario

Como conductor que entra por error al panel web, quiero ver de inmediato que debo usar la app móvil, sin que se abra ni se revoque una sesión.

## 3. Alcance

**Incluye**

- Enviar `X-Client-Channel: web` en `POST /auth/login` (solo ahí; refresh y logout no la llevan).
- Tratar el 403 `ROLE_NOT_ALLOWED_ON_CLIENT` en el login con el aviso de la app móvil, sin guardar tokens ni llamar a `/auth/logout`.
- Mantener la guarda de rol de ACC-005 (`AuthSession.driverBlocked`) como defensa para un 200 de `driver` sin cabecera.

**Excluye (no tocar)**

- Cambios del backend (BCK-007, entregada).
- Textos nuevos: se reutiliza `access.session.DRIVER_APP`.
- `ApiClient`: ya admite `options.headers` en `post`.

**Archivos autorizados**

- `master/js/modules/services/auth_session.js`
- `master/js/custom/access/login_controller.js`
- `tests/unit/auth-session/**`
- `tests/fixtures/api-v1/**` (solo un fixture nuevo del 403, si hace falta)
- `tests/e2e/rbac-nav.e2e.mjs`
- `specs/migracion-api-v1/f1x-mejoras-backend/evidencia/AJU-001/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — `AuthSession.login` envía la cabecera `X-Client-Channel: web` en `POST /api/v1/auth/login`; ninguna otra petición la lleva
- **RF-2** — Ante 403 `ROLE_NOT_ALLOWED_ON_CLIENT` el login muestra el aviso `access.session.DRIVER_APP` (advertencia), no guarda sesión ni llama a `/auth/logout`, y el formulario queda usable
- **RF-3** — Un 200 de `driver` sin restricción de canal sigue cerrado por la guarda de ACC-005 (aviso y revocación)

**No funcionales**

- **RNF-1** (i18n) — Reutiliza `access.session.DRIVER_APP`; sin textos nuevos.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado el formulario de login, Cuando se envía, Entonces `POST /api/v1/auth/login` lleva `X-Client-Channel: web`; y Dado una sesión, `POST /auth/refresh` y `POST /auth/logout` no la llevan
- **CA-2** (RF-2) — Dado un `driver`, Cuando inicia sesión en el panel web y el backend responde 403 `ROLE_NOT_ALLOWED_ON_CLIENT`, Entonces ve «Tu cuenta es de conductor: usa la app móvil de Ruteando.», sigue en `#/access/login`, no se guarda ningún token y no se llama a `/auth/logout`
- **CA-3** (RF-3) — Dado un login que responde 200 con `user.role = driver`, Cuando entra, Entonces vuelve a login con el mismo aviso y la sesión revocada (sigue verde `[ACC-005 CA-5]`)

## 6. Diseño y restricciones técnicas

Datos del backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17); la spec pasa a `Lista` cuando BCK-007 esté «Entregada».

| Dato | Valor |
| --- | --- |
| Mecanismo | Cabecera HTTP `X-Client-Channel: web` en `POST /api/v1/auth/login` (no va en el body); está en `cors.allowed-headers` |
| Rechazo | 403 `ROLE_NOT_ALLOWED_ON_CLIENT`, sin `accessToken` ni `refreshToken`; no hace falta `/auth/logout` |
| Contraseña incorrecta de un `driver` | 401 `INVALID_CREDENTIALS` (el canal se evalúa después de la contraseña) |
| `driver` sin verificar en producción | 400 `EMAIL_NOT_VERIFIED` (la verificación va antes que el canal) |
| Valor no válido de la cabecera | 400 `BAD_REQUEST` (error de programación) |

- La cabecera solo se añade al login (no a refresh ni a logout).
- `ROLE_NOT_ALLOWED_ON_CLIENT` se trata como código propio del login con el texto `access.session.DRIVER_APP`.
- La guarda de rol (`AuthSession.driverBlocked`, ACC-005) se mantiene como defensa para logins sin cabecera.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[AJU-001 CA-1]` en `tests/unit/auth-session/auth_session.spec.js` (cabecera en login; ausente en refresh y logout) |
| T-2 | CA-2 | unitaria | `[AJU-001 CA-2]` en `tests/unit/auth-session/login_controller.spec.js` (aviso, sin sesión, sin logout) |
| T-3 | CA-2 | e2e | `[AJU-001 CA-2]` en `tests/e2e/rbac-nav.e2e.mjs` (el login simulado exige la cabecera y responde 403) |
| T-4 | CA-3 | e2e | `[AJU-001 CA-3]` en `tests/e2e/rbac-nav.e2e.mjs` (200 de `driver` sin cabecera: aviso y logout) |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: BCK-007 «Entregada» (antes no pasa a `Lista`).
- Hallazgos Baja aceptados sin cambio en la revisión del 2026-12-22 (para próximas historias que toquen el login o el servidor):
  - H-4: una respuesta tardía de «Reenviar verificación» puede pisar un aviso posterior del login; descartar respuestas obsoletas con un contador de operación cuando se rehaga el login.
  - H-5 (parte): un 403 concurrente puede pisar un aviso `EXPIRED` recién emitido; sin impacto práctico.
  - CAL-001: ninguna prueba de `tests/server/` exige que `server/proxy.js` reenvíe `X-Client-Channel` (lo reenvía, verificado); añadirla en la próxima tarea sobre `server/`.
  - CAL-002 / H-2 (mutación de estado): el 403 se reconoce solo por `error.code`, como dice el contrato; no se exige `status === 403`.
  - N-6: si el usuario sale del login antes del 200 de un `driver`, la sesión queda guardada hasta que entra a un estado `app.*`, donde la guarda de rol de ACC-005 la cierra.
  - H-1 (riesgo residual): el refresh de la sesión anterior no se revoca al iniciar el login (revocarlo en paralelo podría cerrar la sesión nueva del mismo usuario); caduca o lo reemplaza el siguiente login.
  - N-7, N-10, N-11 (2.ª verificación focal): avisos pendientes que se pierden o caché de catálogos que se conserva tras un 403 en carreras de login con `restore()`/`expire()`; sin impacto en el flujo del 403.
  - H-2 (M6b, M13): no se prueba la ausencia de la cabecera en el reintento interno tras 401 ni en `AuthAccount.register` (ninguno pasa por `AuthSession.login`).
  - N-8, N-9 (Media, previas de ACC-001, fuera de los archivos de esta historia): carreras con varios logins o pestañas; pasan a ACC-006 «Endurecer la sesión ante varios logins y pestañas» (`f2-maestros/ACC-006-endurecer-sesion.md`, P-4 del README de la iniciativa).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/auth-session/auth_session.spec.js` (`[AJU-001 CA-1]`) | rama `feat/138-login-canal-web` (pendiente de commit) | `evidencia/AJU-001/2026-12-21-1-implementador.md` |
| CA-2 | `tests/unit/auth-session/login_controller.spec.js` (`[AJU-001 CA-2]`), `tests/e2e/rbac-nav.e2e.mjs` (`[AJU-001 CA-2]`) | rama `feat/138-login-canal-web` (pendiente de commit) | `evidencia/AJU-001/2026-12-21-1-implementador.md` |
| CA-3 | `tests/e2e/rbac-nav.e2e.mjs` (`[AJU-001 CA-3]`, `[ACC-005 CA-5]`), `tests/unit/rbac-nav/rbac_nav.spec.js` (`[ACC-005 CA-5]`) | rama `feat/138-login-canal-web` (pendiente de commit) | `evidencia/AJU-001/2026-12-21-1-implementador.md` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Ajuste del frontend de BCK-007 | — |
| 2026-12-18 | §6 completada con el contrato final de BCK-007 | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | **[D1]** Revisión de DoR: cabecera `X-Client-Channel: web` solo en el login (`ApiClient.post` con `options.headers`); 403 `ROLE_NOT_ALLOWED_ON_CLIENT` → aviso `access.session.DRIVER_APP` en el login, sin sesión ni `/auth/logout`; la guarda de rol de ACC-005 se mantiene como defensa (CA-3); sin textos nuevos; RF-1…3 y CA-1…3 | Revisión previa a `Lista` | Harold Avenia (aprobación explícita, 2026-12-21, «Apruebo D1 de AJU-001») |
| 2026-12-21 | Estado → Lista | DoR aprobada (D1, 2026-12-21); BCK-007 Entregada | Harold Avenia |
| 2026-12-22 | **[D2]** Correcciones de la revisión (validador PASS; contendiente y calidad-seguridad PASS WITH GAPS): H-1 (Media, previo de ACC-001) iniciar un login abandona la sesión local anterior sin aviso (antes, si el login fallaba con una renovación en vuelo, quedaba en `localStorage` un refresh ya rotado); la renovación en vuelo responde fuera de generación y su refresh se revoca; un refresh viejo que falla no expira la sesión nueva (ACC-001 D4). Se descartó aparcar la renovación (1.ª verificación focal: N-1…N-5); la 2.ª verificación focal da H-1 y N-1…N-5 corregidos. H-2: prueba de que las peticiones autenticadas no llevan la cabecera; H-2 la prueba unitaria del 403 exige la cabecera y cubre EMAIL_NOT_VERIFIED → 403 (`canResend` se oculta); H-3 la E2E comprueba la sesión en memoria y las llamadas a `/auth/logout` al final; H-5 el login no navega si su pantalla ya se cerró; CAL-003 el 403 simulado trae tokens ficticios que no se guardan. Bajas aceptadas sin cambio en §9 | Revisión de AJU-001 | Harold Avenia (aprobación explícita, 2026-12-22, «Apruebo D2 de AJU-001»; N-8 y N-9 a una historia propia: ACC-006) |
| 2026-12-22 | Estado → Hecha | Implementada y revisada (validador PASS; contendiente y calidad-seguridad con verificaciones focales; D1 y D2 aprobadas); unit 287 y e2e 37 en verde; «Apruebo cerrar AJU-001» | Harold Avenia |

## 12. Mejoras del backend

Ninguna.
