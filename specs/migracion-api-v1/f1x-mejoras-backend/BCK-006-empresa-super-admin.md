# BCK-006: Permisos de super_admin en Invitaciones, Mi empresa y Auditoría

| Campo | Valor |
| --- | --- |
| Estado | Descartada |
| Estado del backend | Rechazada |
| Iniciativa / Fase | `migracion-api-v1` / `f1x-mejoras-backend` |
| Historia de origen | ACC-005 |
| Ajuste del frontend | Sin ajuste del frontend |
| Endpoints `/api/v1` | `GET /invitations`, `GET /tenants/me`, `GET /audit-logs` |
| Autor / Fecha | Claude (Cowork), cierre de F1 / 2026-12-16 |

## 1. Problema observado
La guía (§2, §5) y `endpoints.md:574-588,627,629` asignan `/tenants/me`, `/invitations`, `/audit-logs` y `/audit-logs/{id}` solo a `tenant_admin`, mientras que la maqueta (`emp-002`, `emp-003`, `emp-006`) los da también a `super_admin`. La sonda de ACC-005 solo comprobó `GET /users`. Hoy el menú sigue la guía (Empresa solo para `tenant_admin`).

## 2. Contrato propuesto
Confirmar la respuesta real de esos endpoints para `super_admin` y publicarla en la guía; si `super_admin` debe tener acceso, implementarlo y documentarlo.

**Contrato final (respuesta del backend, 2026-12-17, rama `feature/f1x-mejoras-backend`, desplegada en pruebas el 2026-12-18):** La matriz documentada es la correcta: `super_admin` recibe 403 en `GET /tenants/me`, `GET /invitations` y `GET /audit-logs` (y `/{id}`). Sus equivalentes de plataforma son `GET /tenants/{id}` y `GET /audit-logs/admin?tenantId=`; las invitaciones las gestiona el `tenant_admin` de cada empresa. La maqueta (EMP-002, EMP-003, EMP-006) sigue la guía.

## 3. Criterios de aceptación
- **CA-1** — Dado la cuenta `super_admin` de `sdd-test`, Cuando llama `GET /tenants/me`, `GET /invitations` y `GET /audit-logs`, Entonces responde 403 en los tres (sonda `[BCK-006 CA-1]`)

## 4. Ajuste del frontend
Ninguno mientras la respuesta sea 403. Si el backend da acceso a `super_admin`, se creará una `AJU` para mover esas entradas en `RoleRules.BY_STATE` y `NavItems`.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-12-16 | Spec creada en el cierre de F1 (HAR-006) | Mejora del backend detectada en F1 | — |
| 2026-12-18 | Estado del backend → Rechazada: la matriz de la guía es la correcta. PLA-001 y PLA-002 usarán `/tenants/{id}` y `/audit-logs/admin?tenantId=` | Respuesta del backend al plan F1x | Equipo backend (`RESPUESTA_F1X_MEJORAS_BACKEND.md`, 2026-12-17) |
| 2026-12-21 | Sonda `[BCK-006 CA-1]` en verde contra el entorno de pruebas: `super_admin` recibe 403 en las tres rutas (comportamiento documentado) | Verificación del frontend | — |
| 2026-12-21 | Estado → Descartada | Rechazada por el backend: la matriz de la guía es la correcta; sonda 403 en verde (2026-12-21); «Apruebo cerrar BCK-001 a BCK-009 (BCK-006 Descartada)» | Harold Avenia |
