---
name: revision-contendiente
description: Procedimiento de revisión adversarial de una historia de la migración - errores del contrato, sesión y concurrencia, datos límite, unidades y coordenadas, seguridad de la UI; con reproducción ejecutable y sin tocar datos reales.
---

# Revisión contendiente

1. Declara en la cabecera tu modelo («Agente / modelo efectivo») y el de la sesión principal («Modelo de la sesión principal»); si coinciden, añade «Limitación aceptada: <motivo>» (lo comprueba `dod`).
2. Lee el paquete de contexto (`.tmp/context/<ID>.md` o `node tools/specs.mjs context <ID>`), el contrato que cita y el diff; usa `codebase-memory` (`trace_call_path`, `detect_changes`) para el radio de impacto. Hipótesis por categoría: errores HTTP del contrato, sesión/refresh, concurrencia y doble envío, paginación y vacíos, unidades y coordenadas, XSS/CSV, navegación.
3. Reproduce cada hipótesis con una prueba temporal (Karma con `$httpBackend`, Playwright con `page.route`, o `x-mock-scenario` en `tests/mock-api`) en el directorio temporal. Límite 60 s por prueba.
4. Solo `tests/mock-api` o el tenant de pruebas; nunca datos reales ni carga contra el backend compartido.
5. Informe con severidad, reproducción, impacto y veredicto. Hipótesis no reproducidas no bloquean.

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
