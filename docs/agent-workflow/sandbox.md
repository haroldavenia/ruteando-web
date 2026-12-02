# Qué puede ejecutar cada sitio (HAR-002)

Los agentes de Antigravity trabajan dentro de un sandbox: terminal sin navegador, sin abrir puertos locales y, según la configuración, sin red. Pedir salir del sandbox (`BypassSandbox`) **no funciona en la práctica**: la persona no está mirando y la petición caduca. Por eso cada verificación tiene un sitio fijo.

## Matriz

| Comando | Sandbox de Antigravity | Windows de la persona | Sesión de Claude (Cowork) | CI (GitHub Actions) |
| --- | --- | --- | --- | --- |
| `node tools/specs.mjs …`, `node tools/validate-harness.mjs .` | Sí | Sí | Sí | Sí (`ci/config`) |
| `npm test`, `npm run coverage:tools` (node --test sin puertos) | Sí | Sí | Sí | Sí |
| ESLint (`npx -y eslint@10.15.0 -f json -o …`) | Sí si `npx` está en caché; sin red falla la descarga | Sí | Sí | Sí (`ci/lint`) |
| Karma (`test:unit`, `test:integration`, `coverage:unit`) | **No** (ChromeHeadless no arranca) | Sí | Sí (ver [Karma fuera del sandbox](karma-fuera-del-sandbox.md)) | Sí (`ci/test-and-coverage`) |
| `test:server`, `coverage:server` (abren puertos) | **No** (`EACCES 127.0.0.1`) | Sí | Sí | Sí |
| E2E (`test:e2e`: Gulp + Playwright + puertos) | **No** | Sí | Parcial (sin bower de `master/`) | Sí (`ci/e2e`) |
| `npm audit`, gitleaks (red / binario) | **No** | Sí | Sí (`npm audit`) | Sí (`security/*`) |
| `test:api` (backend real) | **No** | Sí, con `.env` y red al backend | No (sin red al backend) | Job `api-probes` con *secrets* (`API_REQUIRED=1`) |
| `git add/commit/push`, `gh pr …` | **No: lo ejecuta la persona** (regla `github-flow`) | Sí | No | — |

## Reglas
- El implementador marca «No verificado (lo ejecuta la persona)» lo que su sandbox no completa; la persona lo ejecuta en Windows y se añade como **adenda de verificación externa** al informe del implementador.
- Los revisores **citan** esa adenda o el CI del commit; no repiten ni piden salir del sandbox (skills de revisión, sección «Ejecución sin esperas y sin repetir»).
- `npm test` (arnés) también lo ejecuta la persona en **Windows** en la verificación externa: el CI y las sesiones de Claude corren en Linux y no detectan rutas como `new URL(import.meta.url).pathname` (`/C:/…`) o `import('C:\\…')`; usar siempre `fileURLToPath` y `pathToFileURL` (HAR-002, revisión del 2026-12-02).
- Scripts temporales de cualquier agente: solo en el directorio temporal del sistema (`$env:TEMP`, `os.tmpdir()`), nunca en el repositorio.
- Si se quiere que un agente ejecute algo de la columna «No», hay que darle permisos de terminal y red en Antigravity (Configuración → Agente → Terminal: permitir comandos; Red: permitir `registry.npmjs.org`) y aun así Karma y E2E necesitan un navegador que el sandbox no trae: la vía recomendada sigue siendo la persona o la sesión de Claude.
