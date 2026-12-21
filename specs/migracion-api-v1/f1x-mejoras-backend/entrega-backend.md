# Mejoras del backend detectadas en F1 (acceso, sesión, perfil y roles)

Dic 16, 2026 · Frontend ruteando-web (línea AngularJS) · Fase intermedia `f1x-mejoras-backend` (HAR-006)

Pide al equipo del backend de Hanoit nueve cambios (BCK-008 y BCK-009 añadidas el 2026-12-17 tras su plan F1x) detectados al migrar F1 a `/api/v1`. Cada uno tiene su spec en esta carpeta (`BCK-nnn`) con la evidencia y criterios verificables por sonda contra el entorno de pruebas (tenant `sdd-test`). Ninguno bloquea al frontend: hoy compensa cada caso; con el cambio, el contrato y la documentación coinciden y, en BCK-007, se evita emitir tokens que luego hay que revocar.

## Resumen

| ID | Tipo | Cambio pedido | Prioridad sugerida | Ajuste del frontend |
| --- | --- | --- | --- | --- |
| [BCK-001](BCK-001-frontend-url-por-entorno.md) | Configuración | `app.frontend-url` por entorno en los correos de restablecimiento y verificación | Alta: el enlace del correo de pruebas no abre la app | — |
| [BCK-002](BCK-002-auth-me-tras-recargar.md) | Documentación | El refresh ya devuelve `user`: no hace falta `GET /auth/me` al recargar | Baja | — |
| [BCK-003](BCK-003-incorrect-password-en-catalogo.md) | Documentación | `INCORRECT_PASSWORD` (400) en el catálogo §15 y en el OpenAPI de `change-password` | Media | — |
| [BCK-004](BCK-004-limite-login-y-cuentas-de-prueba.md) | Documentación y configuración | Límite de login: los correctos cuentan; margen para las cuentas de prueba | Media | — |
| [BCK-005](BCK-005-usuarios-super-admin.md) | Decisión y documentación | Ámbito de `GET /users` para `super_admin`; alinear la guía y `endpoints.md` | Media: lo necesita EMP-001 | — |
| [BCK-006](BCK-006-empresa-super-admin.md) | Decisión y documentación | Permisos de `super_admin` en Invitaciones, Mi empresa y Auditoría (guía frente a maqueta) | Media: lo necesitan EMP-002, EMP-003 y EMP-006 | Solo si cambia |
| [BCK-007](BCK-007-login-driver-panel-web.md) | Contrato | Distinguir el canal en el login y responder 403 a `driver` en el panel web antes de emitir tokens | Media | [AJU-001](AJU-001-login-canal-web.md) |
| [BCK-008](BCK-008-login-email-verificado-por-entorno.md) | Contrato y configuración | Exigir el correo verificado en el login: no en dev, siempre en producción (400 `EMAIL_NOT_VERIFIED` sin tokens) | Alta: hoy en producción entra cualquiera sin verificar | — |
| [BCK-009](BCK-009-registro-plan-free-documentado.md) | Documentación | `tenant.plan = "free"` y `tenant.trial` en el registro | Baja | — |

## Respuesta del backend

Recibida el 2026-12-17 (`docs/frontend/RESPUESTA_F1X_MEJORAS_BACKEND.md` del repo del backend, rama `feature/f1x-mejoras-backend`, aún no desplegada en pruebas): BCK-006 rechazada; el resto aceptadas. Cada BCK recoge su contrato final en §2. Entregadas y verificadas el 2026-12-21: 18/18 sondas en verde contra el entorno de pruebas ([evidencia](evidencia/sondas-2026-12-21.md)). BCK-001…005 y 007…009 cerradas como «Hecha»; BCK-006 «Descartada» (aprobado por Harold Avenia, 2026-12-21). Queda abierta AJU-001.

## Qué necesitamos de vuelta

Para cada `BCK`: si se acepta o se rechaza (y por qué), la rama o versión donde queda, y el contrato final (códigos, campos, permisos). Con eso el frontend actualiza la spec a «Aceptada» o «Rechazada», añade o ajusta la sonda `[BCK-nnn CA-n]` y, al entregarse, la marca «Entregada».

## Evidencia común

- Sondas en vivo: `tests/api/auth-profile.api.test.mjs` (ACC-004) y `tests/api/rbac-nav.api.test.mjs` (ACC-005), contra `https://hanoit:8000` con las cuentas de `sdd-test`.
- Contrato consultado: `docs/contracts/source/migration-guide.md`, `endpoints.md`, `BACKEND_PENDIENTES_RESPUESTA.md` y el OpenAPI de `/v3/api-docs` del 2026-12-10.
