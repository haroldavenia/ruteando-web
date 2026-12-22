# ACC-006: Endurecer la sesión ante varios logins y pestañas

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Iniciativa / Fase | `migracion-api-v1` / `f2-maestros` |
| Clave anterior | — (pendiente P-4 del README; origen: AJU-001 D2, hallazgos N-8 y N-9) |
| Depende de | ACC-001, AJU-001 |
| Issue | #<n> (pendiente) |
| Rama | `fix/<n>-endurecer-sesion` |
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

- Marcar cada petición autenticada con la generación de sesión con que salió y descartar (sin reintentar ni expirar) un 401 que llega con otra generación (N-8).
- Impedir que una renovación iniciada durante un login en curso pise o vuelva a rotar la sesión que deja ese login (N-9).

**Excluye (no tocar)**

- El contrato del backend (una sesión de refresh por usuario).
- La cabecera `X-Client-Channel` y el flujo del 403 (AJU-001).

**Archivos autorizados**

- `master/js/modules/services/auth_session.js` — generación por petición y renovación durante el login
- `master/js/modules/services/auth_interceptor.js` — reintento tras 401 solo en la misma generación
- `tests/unit/auth-session/**` — pruebas
- `specs/migracion-api-v1/f2-maestros/evidencia/ACC-006/**` — evidencias

## 4. Requisitos

**Funcionales**

- **RF-1** — Un 401 de una petición que salió con otra generación de sesión no se reintenta con el token actual ni expira la sesión actual; la petición se rechaza como `STALE_SESSION`.
- **RF-2** — Una renovación que empieza mientras hay un login en curso no guarda ni rota la sesión que deja ese login; si responde 200, su refresh se revoca.

**No funcionales**

- **RNF-1** (compatibilidad) — Siguen en verde ACC-001 (CA-3, CA-18, CA-20, D4), ACC-004 y AJU-001.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado una petición de la sesión A en vuelo, Cuando un login de B responde 200 y después la petición recibe 401, Entonces no se reintenta con el token de B, la sesión B sigue abierta y la petición se rechaza como `STALE_SESSION`.
- **CA-2** (RF-1) — Dado una petición de la sesión A con `authRetried: true`, Cuando recibe 401 después de un login correcto de B, Entonces no expira la sesión B.
- **CA-3** (RF-2) — Dado un login en curso, Cuando otra pestaña deja un refresh nuevo y `ensureFresh()` lanza una renovación que responde 200 antes o después del login, Entonces queda la sesión del login y el refresh de esa renovación se revoca.

## 6. Diseño y restricciones técnicas

Propuesta de la revisión: guardar la generación (`AuthSession.generation()`) en el `config` de cada petición autenticada en `authInterceptor.request` y compararla en `responseError` antes de reintentar o expirar; para la renovación durante el login, no lanzar renovaciones mientras haya un login en curso (o marcarlas con una generación propia que el login invalida). Se decide en la revisión de DoR (D1).

Sin pantallas ni textos nuevos.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[ACC-006 CA-1]` en `tests/unit/auth-session/auth_session.spec.js` |
| T-2 | CA-2 | unitaria | `[ACC-006 CA-2]` en `tests/unit/auth-session/auth_session.spec.js` |
| T-3 | CA-3 | unitaria | `[ACC-006 CA-3]` en `tests/unit/auth-session/auth_session.spec.js` |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: AJU-001 (cambia `AuthSession.login`) cerrada antes de empezar.
- Riesgos: la sesión es la base de toda la app; cualquier cambio debe pasar la regresión completa (unitarias, integración, E2E y sondas).
- Preguntas abiertas: si la renovación durante un login se bloquea o se marca con generación propia (D1).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | | | `evidencia/ACC-006/...` |
| CA-2 | | | `evidencia/ACC-006/...` |
| CA-3 | | | `evidencia/ACC-006/...` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-22 | Spec creada en Borrador con N-8 y N-9 de la revisión de AJU-001 | Decisión de no tratarlos en AJU-001 (AJU-001 D2) | Harold Avenia (2026-12-22) |

## 12. Mejoras del backend

Ninguna.
