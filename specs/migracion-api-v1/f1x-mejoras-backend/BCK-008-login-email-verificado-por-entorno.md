# BCK-008: Exigir el correo verificado en el login según el entorno

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Estado del backend | Entregada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-001 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `POST /auth/login` |
| Autor / Fecha | Claude (Cowork), respuesta al plan F1x del backend / 2026-12-17 |

## 1. Problema observado
La guía y el OpenAPI documentan `400 EMAIL_NOT_VERIFIED` en `POST /auth/login`, pero el backend nunca lo responde: con la contraseña correcta y la cuenta activa devuelve 200 con tokens aunque `user.emailVerified` sea `false` (`RoutingUserServiceImpl` no mira `emailVerified`, confirmado por el backend en su plan F1x del 2026-12-17). El frontend implementa ese código desde ACC-001 (CA-12: «Reenviar verificación»), así que hoy esa rama nunca se activa y en producción entra cualquiera sin verificar su correo.

## 2. Contrato propuesto
Decisión de producto (Harold Avenia, 2026-12-17): **en desarrollo no se exige la verificación; en producción se exige siempre.**

- Una propiedad por entorno (p. ej. `app.auth.require-verified-email`): `false` en el perfil dev, `true` por defecto y en producción.
- Con la exigencia activa, un login con contraseña correcta, cuenta activa y `emailVerified: false` responde **400 `EMAIL_NOT_VERIFIED`** sin emitir tokens, como ya documentan la guía y §15. No suma intento fallido para el bloqueo (la contraseña era correcta); sí gasta cupo del límite de login, como todo login que no responde 200 (BCK-004).
- Con la exigencia desactivada, el login queda como hoy (200 con tokens y `user.emailVerified: false`).
- `POST /auth/resend-verification` sigue siendo público y con respuesta neutra.
- La guía (§4) documenta qué entornos exigen la verificación.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** `app.auth.require-verified-email`: `true` por defecto y en `prod`, `false` en `dev`. Orden del login: contraseña → cuenta activa → email verificado → canal → tokens. Con la opción activa, un usuario sin verificar recibe 400 `EMAIL_NOT_VERIFIED` sin tokens, sin sumar intentos y auditado con `reason: email_not_verified`. `POST /auth/resend-verification` responde siempre 200 neutro (antes 404 si el correo no existía). Con la opción activa, `POST /users` crea al usuario con `emailVerified: false` y le envía el correo de verificación (24 h).

## 3. Criterios de aceptación
- **CA-1** — Dado el entorno de pruebas con su perfil confirmado y una cuenta nueva sin verificar (creada con `POST /users` y borrada al final), Cuando inicia sesión con la contraseña correcta, Entonces, si el perfil exige la verificación, responde 400 `EMAIL_NOT_VERIFIED` sin `accessToken` ni `refreshToken`, y si no, 200 con `user.emailVerified: false` (sonda `[BCK-008 CA-1]`)
- **CA-2** — Dado la guía sincronizada y el OpenAPI, Cuando se leen los errores del login y la tabla de perfiles, Entonces `EMAIL_NOT_VERIFIED` aparece condicionado a `app.auth.require-verified-email=true` (`false` en `dev`) (sonda `[BCK-008 CA-2]`)
- **CA-3** — Dado una cuenta verificada, Cuando inicia sesión en cualquier entorno, Entonces responde 200 como hoy (sonda `[BCK-008 CA-3]`)

## 4. Ajuste del frontend
Sin ajuste del frontend: el login ya trata `400 EMAIL_NOT_VERIFIED` con el mensaje propio y «Reenviar verificación» (ACC-001 CA-12, `login_controller.js`). Al entregarse, la sonda confirma el contrato contra el entorno que exija la verificación. Para historias futuras: en producción, un usuario creado con `POST /users` no puede entrar hasta verificar su correo (lo deben avisar las pantallas de Usuarios).

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-17 | Spec creada a partir del extra del plan F1x del backend | El login nunca responde `EMAIL_NOT_VERIFIED` | — |
| 2026-12-17 | No exigir la verificación en desarrollo; exigirla siempre en producción | Decisión de producto | Harold Avenia (2026-12-17) |
| 2026-12-18 | Estado del backend → Aceptada (código); contrato final en §2 | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-18 | CA-1 y CA-2 rehechos: un solo entorno de pruebas no puede mostrar los dos perfiles; que no sume intentos al bloqueo lo cubren las pruebas del backend | Sondas contra la rama desplegada en pruebas | — |
| 2026-12-21 | Estado del backend → Entregada: sondas `[BCK-008 CA-n]` en verde contra la rama desplegada en pruebas (18/18, evidencia `evidencia/sondas-2026-12-21.md`) | Verificación del frontend | — |
| 2026-12-21 | Estado → Hecha | Entregada por el backend y verificada con sondas 18/18 (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
