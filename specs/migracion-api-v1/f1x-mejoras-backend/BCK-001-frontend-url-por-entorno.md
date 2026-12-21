# BCK-001: URL del frontend por entorno en los correos de restablecimiento y verificación

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-002, ACC-003 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/forgot-password` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
El correo de restablecimiento del entorno de pruebas enlaza a `https://app.hanoit.com/reset-password?token=…`, el valor por defecto de `app.frontend-url`, y ese dominio no sirve el panel web: el enlace da error (reportado por Harold el 2026-12-14 con la cuenta de pruebas). Lo mismo aplica a `{app.frontend-url}/verify-email?token=`.

Evidencia: `docs/contracts/source/migration-guide.md:304,312`; `docs/contracts/source/BACKEND_PENDIENTES_RESPUESTA.md:90` (D1: «se cambia `frontend-url` … por entorno»). El frontend ya resuelve `/reset-password?token=` y `/verify-email?token=` (ACC-003 CA-5, ACC-002).

## 2. Contrato propuesto
`app.frontend-url` configurable por entorno y fijada en cada uno a la URL donde corre ruteando-web (desarrollo local, pruebas o staging y producción). Sin cambios de API: es configuración del backend y de las plantillas de Brevo.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** `app.frontend-url` = `${APP_FRONTEND_URL:http://localhost:3000}` en `dev` y `${APP_FRONTEND_URL:https://app.hanoit.com}` en base/`prod`; enlaces `{url}/verify-email?token=` y `{url}/reset-password?token=`. Ningún perfil define `app.email-verification-link-base`: la verificación siempre abre la SPA. CORS admite `http://localhost:3000`. Para el entorno de pruebas basta `APP_FRONTEND_URL=<URL de ruteando-web>`.

## 3. Criterios de aceptación
- **CA-1** — Dado el entorno de pruebas, Cuando el navegador hace el preflight CORS de `POST /auth/login` desde `http://localhost:3000` con la cabecera `X-Client-Channel`, Entonces lo permite para ese origen y esa cabecera (sonda `[BCK-001 CA-1]`)
- **CA-2** — Dado la guía sincronizada, Cuando se lee la sección de verificación y recuperación, Entonces indica el valor de `app.frontend-url` de `dev` y de `prod` (sonda `[BCK-001 CA-2]`)

El enlace real del correo (`{url}/reset-password?token=`) se comprueba a mano una vez: no hay sonda del contenido del correo.

## 4. Ajuste del frontend
Ninguno: el frontend ya acepta `/reset-password?token=` y `/verify-email?token=` y los lleva a sus pantallas.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Aceptada; contrato final añadido en §2 | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-18 | CA-1 pasa a sondear el CORS desde `localhost:3000`; la comprobación del correo queda como nota manual; CA-2 lee la guía sincronizada | Sondas contra la rama desplegada en pruebas | — |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-001 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
