---
name: validar-spec
description: Procedimiento del validador - contrastar cada criterio de aceptación con el diff, con pruebas etiquetadas ejecutadas, con el contrato y con la maqueta, incluida regresión.
---

# Validar spec

0. Empieza por el paquete de contexto (`.tmp/context/<ID>.md` o `node tools/specs.mjs context <ID>`) y orienta la exploración del código con `codebase-memory` (regla `memoria-de-codigo`). Abre archivos completos solo cuando el paquete o el índice no basten.
1. Lee la spec, su contrato y `git diff <base>...HEAD`.
2. Por CA: localiza `[<ID> CA-<n>]`, lee la prueba y confirma que sus aserciones demuestran el "Entonces". Ejecútala.
3. Regresión: `npm run test:unit:quiet`, `npm run test:integration:quiet`, `npm run test:server:quiet`, `npm run test:e2e`.
4. Archivos cambiados ⊂ "Archivos autorizados"; `node tools/specs.mjs legacy-scan --id <ID>` = 0.
5. Interfaz: `npm start` con `BACKEND_URL` de `tests/mock-api`, recorre los flujos en el navegador de Antigravity y compáralos con `docs/ui/maquetas/index.html#<id>`; capturas en `evidencia/<ID>/`.
6. Informe con veredicto PASS / PASS WITH GAPS / FAIL.

## Ejecución sin esperas y sin repetir (HAR-002)
- **No pidas salir del sandbox** (`BypassSandbox`): la persona no está pendiente y la petición caduca.
- **No repitas lo ya verificado**: si el informe del implementador tiene una adenda de verificación externa de la persona (Karma, cobertura, E2E) o el CI del commit está en verde, **cítalo** («Verificado por la persona en <sha>» / «CI de <sha>») y no lo marques «No verificado».
- **No ejecutes lo que tu sandbox no completa**: Karma (Chrome), `test:server`, E2E, `npm audit` y gitleaks necesitan navegador, puertos o red; cita la verificación externa o el CI. Solo si no existe ninguna de las dos, márcalo «No verificado (sin verificación externa ni CI de <sha>)» y pídelo en el resumen, sin esperar.
- Ejecuta dentro del sandbox lo que funcione: lectura del diff y de la spec, `node tools/specs.mjs lint|dod|trace|legacy-scan`, `node tools/validate-harness.mjs .`, `npm run coverage:tools`, ESLint con `-o` y `tools/lint-diff.mjs`, y pruebas sin puertos ni red.
- Reproduce hallazgos invocando los módulos en proceso (sin abrir sockets). **Scripts temporales solo en el directorio temporal del sistema** (`$env:TEMP`, `os.tmpdir()`), nunca en el repositorio; bórralos al terminar.
- Cabecera del informe: «Agente / modelo efectivo» y «Contexto: subagente limpio» (lo comprueba `dod`).

## Verificación focalizada (tras corregir, con presupuesto)
Si el orquestador te relanza tras una corrección:
1. Comprueba **solo tus hallazgos** de severidad Media o superior y si el commit indicado los cierra.
2. Prueba **como máximo 2 entradas nuevas**, solo sobre esas correcciones. Después **para**.
3. Lo nuevo de severidad Baja, o fuera de tus hallazgos, es «Observación (no bloquea)».
4. **Añade** al final de tu informe (sin tocar lo anterior) `## Verificación focalizada <sha>` con la tabla hallazgo → cerrado/abierto → prueba y una línea `Veredicto focalizado: APROBADO` o `Veredicto focalizado: RECHAZADO` (texto plano). `dod` toma el último veredicto focalizado como vigente.
