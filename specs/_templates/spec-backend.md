# BCK-nnn: <mejora del backend en una línea>

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | Propuesta |
| Iniciativa / Fase | `migracion-api-v1` / `f<N>x-mejoras-backend` |
| Historia de origen | <ID-nnn> |
| Ajuste del frontend | AJU-nnn · o «Sin ajuste del frontend» |
| Endpoints `/api/v1` | `<MÉTODO /ruta>` |
| Autor / Fecha | <rol o persona> / AAAA-MM-DD |

## 1. Problema observado
Qué pasa hoy y por qué es un problema para el panel web. Evidencia: sonda (`tests/api/…`), informe (`evidencia/<ID>/…`), archivo:línea del contrato (`docs/contracts/source/…`).

## 2. Contrato propuesto
Endpoint, campos, códigos de error y permisos por rol tal como deberían quedar (o el cambio de documentación o configuración).

## 3. Criterios de aceptación
- **CA-1** — Dado …, Cuando …, Entonces … (verificable por una sonda `[BCK-nnn CA-1]` en `tests/api/`)

## 4. Ajuste del frontend
Qué cambia en lo implementado cuando el backend la entregue (spec `AJU-nnn`), o por qué no hace falta.

## 5. Registro de decisiones
| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
