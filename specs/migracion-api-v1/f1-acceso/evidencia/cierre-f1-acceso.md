# Cierre de la fase f1-acceso

Dic 21, 2026 · Iniciativa `migracion-api-v1` · Fase `f1-acceso` (acceso, sesión, perfil y roles) · Redactado por Claude (Cowork) para la firma de Harold Avenia

**Estado del acta: firmada el 2026-12-21. Fase f1-acceso cerrada.**

## 1. Historias de la fase

| Historia | Título | Estado | Issue | PR |
| --- | --- | --- | --- | --- |
| ACC-001 | Sesión con JWT y refresh (`/api/v1/auth`) | Hecha | #116 | #117 |
| ACC-002 | Alta de empresa y verificación de correo | Hecha | #124 | #125 |
| ACC-003 | Recuperar y restablecer la contraseña | Hecha | #126 | #127 (merge `88cbf4d8`) |
| ACC-004 | Perfil y cambio de contraseña | Hecha | #128 | #129 (merge `7b58a95b`) |
| ACC-005 | Roles, guardas, menú por áreas e inicio | Hecha | #130 | #131 |

Las cinco cumplen su DoD (`node tools/specs.mjs dod ACC-00n` → PASS). El campo «Pull Request» de las cinco cabeceras, que seguía sin anotar, se completa en este cierre.

## 2. Comprobaciones ya ejecutadas (2026-12-21, copia de trabajo del repo)

| Comprobación | Resultado literal |
| --- | --- |
| `node tools/specs.mjs trace --fase f1-acceso` | `Trazabilidad: OK` · `Fase intermedia abierta (no bloquea): AJU-001 (Borrador)` |
| `node tools/specs.mjs legacy-scan` | `Total 289; bloqueantes 0` |
| `node tools/specs.mjs lint --all` | `52 specs: todas cumplen` |
| `node tools/specs.mjs dod ACC-001` … `ACC-005`, `HAR-006` | `Resultado: PASS` en las seis |
| `npm test` (arnés) | `tests 141 · pass 141 · fail 0 · skipped 0` |
| `npm run test:server` | `tests 34 · pass 34 · fail 0 · skipped 0` |
| `tests/api/f1x-mejoras-backend.api.test.mjs` (Windows, contra `https://hanoit:8000`) | `tests 18 · pass 18 · fail 0` ([evidencia](../../f1x-mejoras-backend/evidencia/sondas-2026-12-21.md)) |

## 3. Regresión en Windows (Node 24, 2026-12-21)

| Comando | Resultado literal |
| --- | --- |
| `npm run test:unit` | `Executed 280 of 280 SUCCESS` · `TOTAL: 280 SUCCESS` |
| `npm run test:integration` | `Executed 32 of 32 SUCCESS` · `TOTAL: 32 SUCCESS` |
| `npm run test:e2e` | `35 passed (31.3s)` (build de Gulp incluido: vendor 33/33 y 449/449 PASS) |
| `npm run test:api` (1.ª corrida) | `tests 28 · pass 27 · fail 1`: `[BCK-002 CA-1]` → `refresh: HTTP 401 INVALID_TOKEN` |
| `npm run test:api` (2.ª corrida, tras la corrección) | `tests 28 · pass 28 · fail 0 · skipped 0` |

El fallo de la 1.ª corrida era de la sonda, no del backend: `[ACC-001 CA-15]` hace login y logout con la cuenta principal y deja sin valor el refresh de la sesión compartida (un refresh por usuario); `[BCK-002 CA-1]` usaba ese refresh. Corregido: la sonda hace su propio login. Ejecutada sola (`f1x-mejoras-backend.api.test.mjs`) ya daba 18/18.

## 4. Mejoras del backend (HAR-006)

Revisada otra vez la sección 12 de las cinco historias y el contrato. Resultado: fase intermedia `f1x-mejoras-backend` con nueve `BCK` y un `AJU`.

| Spec | Origen | Estado |
| --- | --- | --- |
| BCK-001 URL del frontend por entorno | ACC-002, ACC-003 | Hecha (Entregada) |
| BCK-002 El refresh trae el usuario | ACC-004 | Hecha (Entregada) |
| BCK-003 `INCORRECT_PASSWORD` en el catálogo | ACC-004 | Hecha (Entregada) |
| BCK-004 Los logins correctos no gastan cupo | ACC-004 | Hecha (Entregada) |
| BCK-005 `GET /users?tenantId=` para `super_admin` | ACC-005 | Hecha (Entregada) |
| BCK-006 `super_admin` en Mi empresa, Invitaciones y Auditoría | ACC-005 | Descartada (Rechazada: la guía es la correcta) |
| BCK-007 Canal del login (`X-Client-Channel`) | ACC-005 | Hecha (Entregada) |
| BCK-008 Correo verificado según el entorno | ACC-001 | Hecha (Entregada) |
| BCK-009 Plan del registro documentado | ACC-002 | Hecha (Entregada) |
| AJU-001 Login web con canal y aviso de app móvil | BCK-007 | Borrador, lista para DoR |

Entrega: `f1x-mejoras-backend/entrega-backend.md`; respuesta del backend en `docs/contracts/source/RESPUESTA_F1X_MEJORAS_BACKEND.md`. Según D3 de HAR-006 (aprobada el 2026-12-21), la fase intermedia no bloquea este cierre: AJU-001 se cierra aparte con `/cerrar-fase f1x-mejoras-backend`.

## 5. Decisiones tomadas en la fase

- ACC-001 a ACC-005: decisiones D-n de cada historia aprobadas por escrito por Harold Avenia (sección 11 de cada spec).
- HAR-006 D1–D3: mejoras del backend vinculadas, BCK en borrador al cerrar cada historia, y fase intermedia informada sin bloquear.
- Producto (2026-12-17): el correo verificado no se exige en desarrollo y se exige siempre en producción (BCK-008).

## 6. Dispensas abiertas

Ninguna. Las sondas de F1 se ejecutan contra el backend real con las cuentas de `sdd-test` (también en el job diario `api-probes`).

## 7. Riesgos y pendientes

- **Asientos de `sdd-test`:** dependen de una suscripción de prueba de Stripe (modo test, 10 asientos) que **vence el 2026-12-26**. Si no se renueva o el backend no fija el límite, `[BCK-008 CA-1]` falla por falta de asiento.
- **Usuarios previos en otros entornos:** con `app.auth.require-verified-email=true`, los usuarios creados antes de BCK-008 quedan bloqueados (`EMAIL_NOT_VERIFIED`). Pasó en el entorno de pruebas; el backend debe preverlo en staging o demos.
- **Cuentas de prueba:** sustituidas el 2026-12-21 por cuentas verificadas (`.env` y secrets del environment `test`).
- **Historias futuras:** Usuarios (EMP) debe avisar de que, en producción, un usuario creado con `POST /users` no entra hasta verificar el correo; PLA-001 y PLA-002 usan `/tenants/{id}` y `/audit-logs/admin?tenantId=`.
- Pendientes transversales P-1…P-3 del README de la iniciativa, sin cambios.

## 8. Firma

| Rol | Nombre | Fecha | Firma |
| --- | --- | --- | --- |
| Responsable humano | Harold Avenia | 2026-12-21 | «Firmo el acta de cierre de F1» (por escrito en la sesión de orquestación) |
