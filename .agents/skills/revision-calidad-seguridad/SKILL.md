---
name: revision-calidad-seguridad
description: Procedimiento de calidad y seguridad - cobertura de diff >= 90 %, cobertura global informativa, lint de líneas cambiadas, dependencias, secretos y riesgos web del frontend.
---

# Revisión de calidad y seguridad

0. Empieza por el paquete de contexto (`.tmp/context/<ID>.md` o `node tools/specs.mjs context <ID>`) y orienta la exploración del código con `codebase-memory` (regla `memoria-de-codigo`). Abre archivos completos solo cuando el paquete o el índice no basten.
1. Cobertura: la del diff (`npm run coverage:diff -- --base <base>`) y por archivo (`node tools/cov-files.mjs`); si la persona ya la midió (adenda de verificación externa) o el CI del commit la publica, **cítala** en vez de volver a ejecutar Karma.
2. Pruebas: aserciones reales, etiquetas `[<ID> CA-n]`, sin `coverage ignore`, exclusiones, `fit/xit/.only/.skip`.
3. `npx -y eslint@10.15.0 -f json -o .tmp/eslint.json $(git diff --name-only --diff-filter=ACMR <base>...HEAD -- '*.js' '*.mjs' '*.cjs')` (`-o`, no `>`) y `node tools/lint-diff.mjs --report .tmp/eslint.json --base <base>`.
4. `npm audit`: cita el job `security / npm-audit` del CI del commit (raíz y `master/`, con dependencias de desarrollo); distingue heredadas de introducidas.
5. Secretos: `gitleaks git . --log-opts="<base>..HEAD" --redact` si está instalado; si no, revisión manual y dilo.
6. Web: `ng-bind-html`/`$sce`, tokens en almacenamiento, redirecciones, CSV/XLSX, logs con datos personales.
7. Informe con veredicto y cada control Ejecutado / No ejecutado (motivo).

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
