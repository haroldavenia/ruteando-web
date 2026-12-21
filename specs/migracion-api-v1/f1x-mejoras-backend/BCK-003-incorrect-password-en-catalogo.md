# BCK-003: Incluir INCORRECT_PASSWORD en el catálogo de errores y en el OpenAPI de change-password

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-004 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `PUT /auth/change-password` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
Con una contraseña actual incorrecta, `PUT /auth/change-password` responde **400 `INCORRECT_PASSWORD`** (sonda de ACC-004, 2026-12-14), pero ese código no aparece en el catálogo de errores (`migration-guide.md` §15, línea 965 en adelante) y el OpenAPI solo documenta un 400 genérico. La maqueta de ACC-004 esperaba `INVALID_CREDENTIALS 401`. El backend confirmó que el intento no cuenta para el bloqueo de la cuenta.

## 2. Contrato propuesto
Añadir `INCORRECT_PASSWORD` (400) al catálogo §15 con su pantalla («Contraseña actual»), al OpenAPI de `PUT /auth/change-password` como respuesta 400 con ese código, y dejar escrito que no suma intentos fallidos.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** `PUT /auth/change-password` con la actual incorrecta → 400 `INCORRECT_PASSWORD`; no suma intentos al bloqueo ni cierra la sesión. Nueva que no cumple la política o igual a la actual → 400 `PASSWORD_POLICY_VIOLATION`. Ambos en §15, `endpoints.md` y el OpenAPI.

## 3. Criterios de aceptación
- **CA-1** — Dado una sesión de la cuenta de pruebas, Cuando se llama `PUT /auth/change-password` con una contraseña actual falsa, Entonces responde 400 `INCORRECT_PASSWORD` y la sesión sigue válida (sonda `[BCK-003 CA-1]`, equivalente a la de ACC-004 CA-3)
- **CA-2** — Dado el catálogo §15 y el OpenAPI, Cuando se buscan los errores de `change-password`, Entonces aparece `INCORRECT_PASSWORD` con estado 400

## 4. Ajuste del frontend
Ninguno: el frontend ya muestra el error en «Contraseña actual» con 400 `INCORRECT_PASSWORD` (ACC-004 D2).

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Aceptada (documentación); contrato final en §2 | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-003 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
