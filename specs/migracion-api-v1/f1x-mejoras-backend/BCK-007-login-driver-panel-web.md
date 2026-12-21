# BCK-007: Rechazar el login de driver en el panel web antes de emitir tokens

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-005 |
| Ajuste del frontend | AJU-001 |
| Endpoints `/api/v1` | `POST /auth/login` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
`POST /auth/login` es el mismo para la app móvil y el panel web: un `driver` que entra a la web recibe 200 con tokens y el frontend tiene que revocarlos de inmediato con `POST /auth/logout` (ACC-005 CA-5). Detectado en la verificación focalizada del contendiente de ACC-005 (2026-12-15).

## 2. Contrato propuesto
Distinguir el canal en el login (p. ej. una cabecera o un campo `client: web | mobile`) y responder **403** con un código propio (p. ej. `ROLE_NOT_ALLOWED_ON_CLIENT`) antes de emitir tokens cuando el rol no tiene acceso a ese canal. Documentar el código en §15.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** Cabecera `X-Client-Channel: web|mobile` en `POST /auth/login` (sin distinguir mayúsculas, en `cors.allowed-headers`). `web` + `driver` → 403 `ROLE_NOT_ALLOWED_ON_CLIENT` sin tokens; `mobile` admite todos los roles; sin cabecera, como hoy; otro valor → 400 `BAD_REQUEST`. El canal se evalúa después de la contraseña, la cuenta activa y el email verificado; el 403 no suma intentos al bloqueo y se audita como `auth.login.failed` con `reason: channel_not_allowed`.

## 3. Criterios de aceptación
- **CA-1** — Dado la cuenta `driver` de `sdd-test`, Cuando inicia sesión indicando el canal web, Entonces responde 403 con el código documentado y no emite tokens (sonda `[BCK-007 CA-1]`)
- **CA-2** — Dado la cuenta `driver`, Cuando inicia sesión desde el canal móvil, Entonces responde 200 como hoy; y con un canal desconocido responde 400 (sonda `[BCK-007 CA-2]`)

## 4. Ajuste del frontend
`AJU-001`: el login web envía el canal y muestra el aviso de la app móvil ante el 403, sin pedir tokens ni revocarlos.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Aceptada (código); contrato final en §2 y datos en AJU-001 §6 | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-007 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
