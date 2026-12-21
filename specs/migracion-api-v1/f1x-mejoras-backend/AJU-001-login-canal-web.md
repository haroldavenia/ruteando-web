# AJU-001: Login web con canal y aviso de app móvil ante el 403 del driver

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Depende de | BCK-007 |
| Issue | #<n> (pendiente) |
| Rama | `feat/<n>-login-canal-web` |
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

- Enviar el canal web en `POST /auth/login`; tratar el 403 de BCK-007 con el aviso de la app móvil; retirar la revocación de `AuthSession.driverBlocked` para ese caso (se mantiene la guarda de rol como defensa).

**Excluye (no tocar)**

- Cambios del backend (BCK-007).

**Archivos autorizados**

- `master/js/modules/services/auth_session.js`
- `master/js/custom/access/login_controller.js`
- `tests/unit/auth-session/**`
- `tests/e2e/rbac-nav.e2e.mjs`
- `specs/migracion-api-v1/f1x-mejoras-backend/evidencia/AJU-001/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Enviar el canal web en el login y mostrar el aviso de la app móvil ante el 403 del `driver`, sin abrir sesión

**No funcionales**

- **RNF-1** (i18n) — Reutiliza `access.session.DRIVER_APP`; sin textos nuevos.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado un `driver`, Cuando inicia sesión en el panel web y el backend responde 403 con el código de BCK-007, Entonces ve «Tu cuenta es de conductor: usa la app móvil de Ruteando.», no se guarda ningún token y no se llama a `/auth/logout`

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
| T-1 | CA-1 | unitaria | `[AJU-001 CA-1]` en `tests/unit/auth-session/` |
| T-2 | CA-1 | e2e | `[AJU-001 CA-1]` en `tests/e2e/rbac-nav.e2e.mjs` |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: BCK-007 «Entregada» (antes no pasa a `Lista`).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | | | `evidencia/AJU-001/...` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Ajuste del frontend de BCK-007 | — |
| 2026-12-18 | §6 completada con el contrato final de BCK-007 | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |

## 12. Mejoras del backend

Ninguna.
