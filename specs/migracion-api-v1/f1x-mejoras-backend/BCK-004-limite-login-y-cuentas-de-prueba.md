# BCK-004: Límite de login: documentar que los correctos cuentan y dar margen a las cuentas de prueba

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-004 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/login` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
`POST /auth/login` admite 5 peticiones cada 15 minutos por IP + email (`RateLimitRule.LOGIN`, Bucket4j, se repone 1 cada 180 s) y descuenta antes de validar, así que un login correcto también gasta cupo. La guía solo dice «5 intentos / 15 min por IP + email» (`migration-guide.md:241`). Con un login por archivo, la suite de sondas recibió 429 y tuvo que pasar a un solo proceso (ACC-004 D2).

## 2. Contrato propuesto
Documentar en la guía que los logins correctos también cuentan y cómo se repone el cupo. Valorar que los logins correctos no descuenten, o un cupo mayor para las cuentas del tenant `sdd-test` en el entorno de pruebas.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** Sigue en 5 intentos / 15 min por IP + email con reposición de 1 cada 180 s, pero un login que responde 200 devuelve el intento: solo gastan cupo los que fallan (401, 400, 403, 423). Más de 5 logins simultáneos con la misma IP + email pueden recibir 429 aunque sean correctos. Sin cupo especial para `sdd-test`.

## 3. Criterios de aceptación
- **CA-1** — Dado la guía, Cuando se lee la sección de login, Entonces explica que solo los logins que fallan gastan cupo y que se repone 1 cada 180 s
- **CA-2** — Dado el entorno de pruebas, Cuando la suite de sondas hace sus logins (hoy 2 de la cuenta principal y 1 por cada cuenta de rol), Entonces ninguno recibe 429 (sonda `[BCK-004 CA-2]` en la suite completa)

## 4. Ajuste del frontend
Ninguno: la suite ya funciona con una sesión compartida. Si el backend da margen, se puede valorar volver a un proceso por archivo, pero no es necesario.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Aceptada (código); CA-1 afinado: solo los fallos gastan cupo | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-004 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
