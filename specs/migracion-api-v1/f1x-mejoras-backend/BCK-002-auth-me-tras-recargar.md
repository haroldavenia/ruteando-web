# BCK-002: Documentar que el refresh devuelve el usuario (no hace falta GET /auth/me al recargar)

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-004 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/refresh`, `GET /auth/me` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
La guía pide `GET /auth/me` tras recargar la página (`migration-guide.md:233`), pero `POST /auth/refresh` ya devuelve `LoginResponse` con `user`: la sonda de ACC-004 (2026-12-11) informó «refresh trae user: true». Seguir la guía al pie de la letra añade una petición innecesaria en cada recarga.

## 2. Contrato propuesto
Actualizar `migration-guide.md` (§ sesión) y el OpenAPI de `POST /auth/refresh` para decir que la respuesta incluye `user` (mismo objeto que el login) y que `GET /auth/me` solo hace falta para datos que no trae el refresh (p. ej. el teléfono completo del perfil).

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** `POST /auth/refresh` responde `LoginResponse` cuyo `user` es el mismo `UserProfileResponse` del login y de `GET /auth/me` (`id`, `email`, `firstName`, `lastName`, `phone`, `role`, `tenantId`, `emailVerified`, `phoneVerified`, `createdAt`). Tras recargar, `GET /auth/me` no hace falta en ningún caso.

## 3. Criterios de aceptación
- **CA-1** — Dado una sesión de la cuenta de pruebas, Cuando se llama `POST /auth/refresh`, Entonces la respuesta trae `user` con los mismos campos que `GET /auth/me`, teléfono incluido (sonda `[BCK-002 CA-1]`)
- **CA-2** — Dado la guía, Cuando se lee la sección de sesión, Entonces dice que el `user` del refresh es el de `GET /auth/me` y que tras recargar no hace falta `/auth/me`

## 4. Ajuste del frontend
Ninguno: el frontend ya usa el `user` del refresh y pide `/auth/me` solo si falta (ACC-004, ACC-005).

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Aceptada (documentación); CA-1 y CA-2 afinados: el refresh trae el perfil completo | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-002 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
