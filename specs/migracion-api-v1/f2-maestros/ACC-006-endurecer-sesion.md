# ACC-006: Endurecer la sesión ante varios logins y pestañas

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f2-maestros` |
| Clave anterior | — (pendiente P-4 del README; origen: AJU-001 D2, hallazgos N-8 y N-9) |
| Depende de | ACC-001, AJU-001 |
| Issue | #140 |
| Rama | `fix/140-endurecer-sesion` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js` |
| Endpoints `/api/v1` | `POST /auth/refresh` |
| Maqueta | — |
| ADR relacionados | ADR-F002 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Claude (Cowork), a petición de Harold Avenia / 2026-12-22 |

## 1. Objetivo y contexto

La revisión de AJU-001 (segunda verificación focal del contendiente, 2026-12-22, `f1x-mejoras-backend/evidencia/AJU-001/2026-12-22-5-contendiente.md`) encontró dos carreras de severidad Media que ya estaban en `main` desde ACC-001. Harold Avenia decidió no tratarlas en AJU-001 y crear esta historia para que no se olviden (AJU-001 D2).

- **N-8** (`master/js/modules/services/auth_interceptor.js`): una petición de la sesión A lanzada antes de un login, que recibe 401 después de un login correcto de la sesión B, se reintenta con el token de B; si ya traía `authRetried: true`, expira la sesión B.
- **N-9** (`master/js/modules/services/auth_session.js`): si otra pestaña escribe un refresh nuevo en `localStorage` durante un login y `ensureFresh()` lanza una renovación con él, esa renovación comparte generación con el login en curso y puede pisar o volver a rotar la sesión que deja un login 200.

Hoy no hay síntomas reportados: son carreras de baja frecuencia (cambio de usuario en la misma pestaña con peticiones en vuelo, o varias pestañas renovando a la vez durante un login).

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | El reintento tras 401 usa el token vigente en el momento del reintento, no el de la sesión con que salió la petición | `master/js/modules/services/auth_interceptor.js` | Cambia |
| L2 | La generación (`epoch`) cambia al iniciar el login, pero una renovación lanzada durante el login con un refresh de otra pestaña toma la generación nueva | `master/js/modules/services/auth_session.js` | Cambia |

### Contrato `/api/v1`

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/refresh` | `{ refreshToken }` | `LoginResponse` (par nuevo; rotación) | 401 `INVALID_TOKEN` / `TOKEN_EXPIRED` | `post__auth__refresh.json` |

## 2. Historia de usuario

Como usuario que cambia de cuenta o trabaja con varias pestañas, quiero que una petición o una renovación de la sesión anterior nunca use, cierre ni sustituya la sesión nueva, para no perder la sesión ni actuar con la cuenta equivocada.

## 3. Alcance

**Incluye**

- Marcar cada petición autenticada con la generación de sesión con que salió y, ante un 401 de otra generación, rechazarla con su 401 sin reintentar ni expirar (N-8).
- No lanzar renovaciones mientras hay un login en curso (N-9).

**Excluye (no tocar)**

- El contrato del backend (una sesión de refresh por usuario).
- La cabecera `X-Client-Channel` y el flujo del 403 (AJU-001).

**Archivos autorizados**

- `master/js/modules/services/auth_session.js` — generación por petición y renovación durante el login
- `master/js/modules/services/auth_interceptor.js` — reintento tras 401 solo en la misma generación
- `master/js/custom/access/login_controller.js` — no mostrar como error un login superado (`STALE_SESSION`; añadido en D2)
- `tests/unit/auth-session/**` — pruebas
- `specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/**` — evidencias

## 4. Requisitos

**Funcionales**

- **RF-1** — Un 401 de una petición que salió con otra generación de sesión no se reintenta con el token actual ni expira la sesión actual; la petición se rechaza con su propio 401.
- **RF-2** — Mientras hay un login en curso no se lanza ninguna renovación: `refresh()` se rechaza como `STALE_SESSION` sin llamar a `/auth/refresh`, aunque otra pestaña haya dejado un refresh en `localStorage`.

**No funcionales**

- **RNF-1** (compatibilidad) — Siguen en verde ACC-001 (CA-3, CA-18, CA-20, D4), ACC-004 y AJU-001.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado una petición de la sesión A en vuelo, Cuando un login de B responde 200 y después la petición recibe 401, Entonces no se reintenta con el token de B, no se llama a `/auth/refresh`, la sesión B sigue abierta y la petición se rechaza con su 401.
- **CA-2** (RF-1) — Dado una petición de la sesión A con `authRetried: true`, Cuando recibe 401 después de un login correcto de B, Entonces no expira la sesión B.
- **CA-3** (RF-2) — Dado un login en curso, Cuando otra pestaña deja un refresh nuevo en `localStorage` y una petición autenticada pide `ensureFresh()`, Entonces no se llama a `/auth/refresh` y, al responder el login 200, queda la sesión del login.
- **CA-4** (RF-2) — Dado el login rechazado o correcto, Cuando termina, Entonces las renovaciones vuelven a funcionar con normalidad (un 401 posterior de la sesión nueva renueva y reintenta una vez).

## 6. Diseño y restricciones técnicas

- **N-8** (`auth_interceptor.js`): en `request` se toma la generación antes de pedir el token y, si sigue igual al obtenerlo, se pone el Bearer y `config.authGeneration`; si cambió, la petición sale sin Bearer. Un reintento solo sale con Bearer en la generación de su intento original. En `responseError` solo se renueva, reintenta o expira por una petición que salió con Bearer de la generación actual; cualquier otra (otra generación o sin Bearer, p. ej. lanzada durante un login) se rechaza con su 401. `retry()` comprueba otra vez la generación antes de reenviar (D2).
- **Login superado** (`auth_session.js`, D2): si al responder el login la generación ya no es la suya (otro login, cierre o `adopt()`), su 200 no se guarda (el refresh se revoca) y su error no se informa: ambos se rechazan como `STALE_SESSION`, que `LoginController` no muestra.
- **Guarda de navegación** (D2): un `restore()` rechazado como `STALE_SESSION` no deja aviso de servicio no disponible ni navega.
- **N-9** (`auth_session.js`): `login()` marca `loginEpoch = epoch` al empezar y lo limpia al terminar (éxito o error) si sigue siendo el suyo. `refresh()` con `loginEpoch === epoch` se rechaza como `{ status: 0, code: 'STALE_SESSION', stale: true }` sin llamar al backend; `ensureFresh()` no llama a `refresh()` y resuelve sin token, así que la petición sale sin Bearer (está en la pantalla de login).
- El rechazo con su 401 (y no un `STALE_SESSION` nuevo) evita tocar `ApiClient`/`ApiError`: la pantalla de la sesión anterior ya no está o lo trata como cualquier 401.

Sin pantallas ni textos nuevos.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[ACC-006 CA-1]` en `tests/unit/auth-session/auth_session.spec.js` |
| T-2 | CA-2 | unitaria | `[ACC-006 CA-2]` en `tests/unit/auth-session/auth_session.spec.js` |
| T-3 | CA-3 | unitaria | `[ACC-006 CA-3]` en `tests/unit/auth-session/auth_session.spec.js` |
| T-4 | CA-4 | unitaria | `[ACC-006 CA-4]` en `tests/unit/auth-session/auth_session.spec.js` |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: AJU-001 (cambia `AuthSession.login`) cerrada antes de empezar.
- Riesgos: la sesión es la base de toda la app; cualquier cambio debe pasar la regresión completa (unitarias, integración, E2E y sondas).
- Preguntas abiertas: ninguna (D1 fija el diseño de §6).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `[ACC-006 CA-1]` (`tests/unit/auth-session/auth_session.spec.js:55, 103, 115, 126, 178, 196`) | pendiente (rama `fix/140-endurecer-sesion`) | `evidencia/ACC-006/2026-12-22-1-implementador.md` |
| CA-2 | `[ACC-006 CA-2]` (`tests/unit/auth-session/auth_session.spec.js:77`) | pendiente (rama `fix/140-endurecer-sesion`) | `evidencia/ACC-006/2026-12-22-1-implementador.md` |
| CA-3 | `[ACC-006 CA-3]` (`tests/unit/auth-session/auth_session.spec.js:89, 144, 206, 702` y `tests/unit/auth-session/login_controller.spec.js:54`) | pendiente (rama `fix/140-endurecer-sesion`) | `evidencia/ACC-006/2026-12-22-1-implementador.md` |
| CA-4 | `[ACC-006 CA-4]` (`tests/unit/auth-session/auth_session.spec.js:225`) | pendiente (rama `fix/140-endurecer-sesion`) | `evidencia/ACC-006/2026-12-22-1-implementador.md` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada en Borrador con N-8 y N-9 de la revisión de AJU-001 | Decisión de no tratarlos en AJU-001 (AJU-001 D2) | Harold Avenia (2026-12-22) |
| 2026-12-22 | **[D1]** Revisión de DoR: N-8 con la generación guardada en cada petición autenticada (`config.authGeneration`) y un 401 de otra generación rechazado con su propio 401, sin reintento ni `expire`; N-9 sin renovaciones durante un login en curso (`loginEpoch`); sin cambios en `ApiClient`/`ApiError`; RF-1…2 y CA-1…4 | Revisión previa a `Lista` | Harold Avenia (aprobación explícita, 2026-12-22, «Apruebo D1 de ACC-006») |
| 2026-12-22 | Estado → Lista | DoR aprobada (D1, 2026-12-22) | Harold Avenia |
| 2026-12-22 | **[D2]** Correcciones de la revisión (validador PASS WITH GAPS; contendiente y calidad-seguridad 2 y 3 Media): H-1/CS-3 el interceptor solo renueva, reintenta o expira por una petición que salió con Bearer de la generación actual (una sin Bearer, p. ej. lanzada durante el login, se rechaza con su 401); H-4/CS-2 la generación se toma antes de pedir el token y, si cambia, la petición sale sin el Bearer anterior; H-2/CS-4 un login superado por otro login, un cierre o `adopt()` no sustituye ni revive la sesión: se rechaza `STALE_SESSION` y su refresh se revoca; H-3/CS-5 la guarda de navegación ignora el rechazo `STALE_SESSION` de `restore()` (sin falso aviso de servicio no disponible); H-5/V-2 §6 corregida; V-3 CA-4 enlaza RF-2; H-6/CS-6 pruebas nuevas para logins solapados, login interrumpido, petición sin Bearer durante el login, cambio de sesión al pedir el token y 401 con renovación fuera de generación. CS-1 y V-1: cobertura y regresión completa en Windows antes del cierre. Verificación focal (contendiente 5, calidad-seguridad 6): CS-7 (Media) / N-3 el reintento comprueba la generación en `retry()` y en `request()` (nunca sale con el Bearer de otra sesión); N-2 el error de un login superado se rechaza `STALE_SESSION`; N-1/CS-8 `LoginController` no muestra `STALE_SESSION` (se añade `login_controller.js` a §3); N-4 §6 y §10 al día; N-5/CS-9 pruebas de la guarda con `STALE_SESSION`, 401 sin Authorization en la generación actual, error de login superado y reintento con cambio de sesión. 2.ª verificación focal (calidad-seguridad 7): CS-7 y N-1…N-5 corregidos; CS-10 (Baja) un reintento de una sesión que ya no está sale sin Bearer sin llamar a `ensureFresh()` (no renueva ni expira la sesión actual). Bajas aceptadas: `loading` se libera aunque haya otro login externo en curso; un error no `stale` puede escribir `alert` en un scope ya destruido; mutaciones supervivientes de defensa en profundidad (corte de `retry()` línea 66 cubierto también por `request()`) | Revisión de ACC-006 | Harold Avenia (aprobación explícita, 2026-12-22, «Apruebo D2 de ACC-006»; incluye añadir `login_controller.js` a §3) |
| 2026-12-22 | Estado → Hecha | Implementada y revisada (validador; contendiente y calidad-seguridad con verificaciones focales); D1 y D2 aprobadas; unit 300, cobertura 97,79 % líneas; «Apruebo cerrar ACC-006» | Harold Avenia |
| 2026-12-24 | Sección 12: BCK-017 | Clave JWT publicada en el historial del backend: rotación y revocación de sesión al cambiar el rol | — |

## 12. Mejoras del backend

Añadida el 2026-12-24 (anotación posterior al cierre; no cambia el alcance de la historia).

| BCK | Mejora | Evidencia | Ajuste del frontend (AJU) |
| --- | --- | --- | --- |
| BCK-017 | Rotación de la clave JWT y del keystore TLS publicados, `kid` en el JWT y revocación de sesión al cambiar el rol; el panel renueva ante el 401 y vuelve al login si el refresh falla | Preguntas del backend durante BCK-016 (2026-12-24) | — |
