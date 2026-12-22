# Informe calidad-seguridad — AJU-001 — 2026-12-22

- Agente / modelo efectivo: calidad-seguridad / Gemini Pro (subagente `pro`, Antigravity)
- Commit evaluado: `c448186d` + cambios sin commitear del árbol de trabajo
- Rama / worktree: `feat/138-login-canal-web`
- Contexto: subagente limpio
- Modelo de la sesión principal: Claude Sonnet 5.5

## Veredicto
PASS WITH GAPS

Veredicto: PASS WITH GAPS

*(Sin defectos bloqueantes de calidad ni seguridad en el código ni en las pruebas; `PASS WITH GAPS` porque `npm audit`, `gitleaks`, `coverage:diff` sobre commits confirmados y el paso `styles_app` de E2E no pudieron ejecutarse en este sandbox y aún no existe CI de los cambios sin commitear.)*

## Resultado por criterio
| CA | Resultado | Evidencia (comando + salida resumida / archivo:línea) |
| --- | --- | --- |
| CA-1 | Cumple | `master/js/modules/services/auth_session.js:94` envía `{ headers: { 'X-Client-Channel': 'web' } }` únicamente en `POST /auth/login`; `refresh` (`auth_session.js:117`) y `logout`/`revoke` (`auth_session.js:112,177`) no la llevan. `ApiClient.post` (`master/js/modules/services/api_client.js:38,219`) pasa `options.headers` fresco en cada llamada (sin fuga entre peticiones). Prueba unitaria `[AJU-001 CA-1]` en `tests/unit/auth-session/auth_session.spec.js:54-76` (citada verificación externa en `2026-12-21-1-implementador.md`: Karma `TOTAL: 283 SUCCESS`). Reenvío por `server/proxy.js` verificado en proceso (`xClientChannel: "web"`). |
| CA-2 | Cumple | `master/js/custom/access/login_controller.js:57-60` intercepta `error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT'` y ejecuta `show('warning', 'access.session.DRIVER_APP')` con `params: {}` (texto UTF-8 verificado en `app/i18n/es.json:222`: «Tu cuenta es de conductor: usa la app móvil de Ruteando.»). `master/jade/views/pages/login.jade:10-11` pinta `{{ alert.key \| translate:alert.params }}` como texto plano. En 403 `$http` rechaza antes de `store()`, no se llama a `/auth/logout`, `loading` vuelve a `false` y el formulario queda usable. Pruebas `[AJU-001 CA-2]` en `tests/unit/auth-session/login_controller.spec.js:208-272` y `tests/e2e/rbac-nav.e2e.mjs:83-124` (citada verificación externa: Karma `283 SUCCESS`, E2E `37 passed` con `E2E_SKIP_BUILD=1`). |
| CA-3 | Cumple | `master/js/modules/services/role_guard.js` (sin cambios) y `AuthSession.driverBlocked` (`auth_session.js:198-205`, sin cambios) siguen bloqueando cualquier 200 con `user.role === 'driver'` (o rol sin panel web), cerrando la sesión local y revocando sin `X-Client-Channel`. Pruebas `[AJU-001 CA-3]` y `[ACC-005 CA-5]` en `tests/e2e/rbac-nav.e2e.mjs:73-81,126-142` (citada verificación externa: E2E `37 passed` con `E2E_SKIP_BUILD=1`). |

## Controles de calidad y seguridad
| Control | Estado | Resultado |
| --- | --- | --- |
| 1a. Cobertura del diff (`npm run coverage:diff -- --base main`) | Ejecutado (parcial pre-commit) | `exit 0` — `N/A: el diff no contiene líneas ejecutables de código fuente` porque los cambios de `master/js/` siguen sin commitear (`diff-coverage.mjs` compara `main...HEAD`). Repetir en CI/post-commit. |
| 1b. Cobertura por archivo (`node tools/cov-files.mjs`) | Ejecutado | `exit 0` — `master/js/modules/services/auth_session.js`: líneas `144/144` (`100.0 %`) `OK`; `master/js/custom/access/login_controller.js`: líneas `69/69` (`100.0 %`) `OK`. `coverage/lcov.info` (`2026-12-21 19:06:56`, `97693` B) es posterior a ambos archivos (`19:04:20`). |
| 1c. Cobertura global (`coverage/lcov.info`, informativa) | Ejecutado | 44 archivos: líneas `2909/2951` (`98.58 %`), ramas `2217/2397` (`92.49 %`), funciones `728/754` (`96.55 %`). Referencia del implementador en `coverage:unit`: `Statements 96.57%, Branches 91.41%, Functions 97.66%, Lines 97.75%`. |
| 2. ESLint `10.15.0` + `tools/lint-diff.mjs --base main` | Ejecutado | `exit 0` en ambos — `v10.15.0` desde caché de npx sobre los 5 archivos JS/MJS tocados: `0` errores y `0` advertencias en todos; `lint-diff`: `0 problema(s) en líneas cambiadas; 0 heredado(s)`. Temporal `$env:TEMP\eslint-aju001-rev.json` eliminado. |
| 3. `npm audit --audit-level=high` (raíz y `master/`) | No ejecutado | No ejecutado en sandbox (sin acceso a red y sin CI del commit/PR aún por cambios sin commitear). Se verificó con `git diff main --stat -- package.json package-lock.json master/package.json master/package-lock.json` que no se modificó ningún manifiesto ni lockfile. |
| 4a. Secretos (`gitleaks`) | No ejecutado | No ejecutado en sandbox (`gitleaks` no está instalado: `GITLEAKS=NOT_INSTALLED`). |
| 4b. Secretos (revisión manual del diff y evidencia) | Ejecutado | Sin tokens reales, JWT, claves `X-Api-Key`, credenciales ni valores de `.env` (`.env` no se leyó). Solo correos ficticios en dominios reservados RFC 2606 (`admin@example.invalid`, `driver@example.invalid`, `admin@hanoit.test`, `ana@hanoit.test`, `driver@hanoit.test`) y contraseñas ficticias (`secreta`, `secreta-admin`, `contraseña-ficticia`). |
| 5. Revisión manual web | Ejecutado | Sin `ng-bind-html`, `$sce`, atributos `data-*` de Bootstrap 3 (`data-title`, `data-content`, `data-loading-text`, `data-reset-text`), `sessionStorage`, redirecciones externas, exportación CSV/XLSX ni `console.*` en los archivos modificados. `login.jade:10-11` renderiza `alert.key \| translate:alert.params` como texto. En `localStorage` solo se persiste el refresh token (`hanoitToken`, ADR-0004) en logins 200. |
| 6. Complejidad, duplicación, manejo de errores e higiene de pruebas | Ejecutado | Cambio mínimo (+2/-1 en `auth_session.js`, +5 en `login_controller.js`), legible, sin duplicación. Sin `fit`, `xit`, `.only`, `.skip`, `coverage ignore`, `istanbul ignore` ni `c8 ignore`. Todas las pruebas añadidas tienen aserciones reales y etiquetas `[AJU-001 CA-n]`. |
| 7. Arnés, DoR y escaneo legacy | Ejecutado | `npm test` `exit 0` (`141/141 pass`); `node tools/validate-harness.mjs .` `exit 0` (válida); `node tools/specs.mjs lint AJU-001` `exit 0` (`PASS`); `node tools/specs.mjs legacy-scan --id AJU-001` `exit 0` (`Total 0; bloqueantes 0`). |

## Revisión específica de AJU-001
- **403 `ROLE_NOT_ALLOWED_ON_CLIENT` sin fugas ni `/auth/logout`**: AngularJS `$http` rechaza todo estado fuera de `2xx`, por lo que `ApiClient.request` (`api_client.js:46-48`) convierte el 403 en `ApiError` (descartando cualquier eventual `accessToken`/`refreshToken` del cuerpo) y `AuthSession.login` (`auth_session.js:94-96`) nunca ejecuta `store(response, true)`. `LoginController.showError` (`login_controller.js:57-60`) solo llama `show('warning', 'access.session.DRIVER_APP')` con `params: {}`, ignorando `message` y `details` del servidor; no guarda nada en memoria ni `localStorage`, no llama a `console.*` ni a `/auth/logout`, y `finally` restablece `account.loading = false`. *(Nota: `auth_session.js:91-92` incrementa `epoch` y limpia `inflight` al iniciar el intento, comportamiento preexistente de `login()` que tampoco almacena ni expone tokens.)*
- **La cabecera `X-Client-Channel` no permite eludir la guarda de rol**: el valor `'web'` es literal (no proviene de entrada del usuario ni del servidor) y no interviene en `RoleGuard` (`role_guard.js:88-142`) ni en `AuthSession.driverBlocked` (`auth_session.js:198-205`). Un 200 con `user.role === 'driver'` (o rol vacío/desconocido) sigue siendo cerrado y revocado en el cliente.
- **Reenvío en `server/proxy.js`**: `server/proxy.js:25-26,93-96` usa una **lista negra** (`HOP_BY_HOP`: `connection`, `keep-alive`, `proxy-authenticate`, `proxy-authorization`, `te`, `trailer`, `transfer-encoding`, `upgrade`, `host`, `origin`, `referer`, `cookie`), no lista blanca; `server/app.js:46-52` monta el proxy directamente sin `body-parser`. Verificado en proceso (mock de `http.request`, sin abrir sockets): `POST /api/v1/auth/login` reenvía `x-client-channel: "web"`, elimina `origin` y `cookie`, sustituye `x-forwarded-for` por la IP del socket (`10.0.0.5`) y fija `host: "backend.internal:8000"`. No es un hallazgo de bloqueo; solo falta una aserción de regresión en `tests/server/proxy.test.mjs` (ver `CAL-001`).
- **Alcance y verificación externa citada**: `git diff main --stat` muestra únicamente archivos autorizados por §3 (`master/js/modules/services/auth_session.js`, `master/js/custom/access/login_controller.js`, `tests/unit/auth-session/{auth_session,login_controller}.spec.js`, `tests/e2e/rbac-nav.e2e.mjs`) más la spec `AJU-001-login-canal-web.md` (DoR en `c448186d` y §10 pendiente de commit) y `evidencia/AJU-001/2026-12-21-1-implementador.md`. Se cita la verificación externa registrada por el implementador en `2026-12-21-1-implementador.md`: Karma unitarias `283 SUCCESS`, integración `32 SUCCESS`, E2E Playwright `37 passed` (`E2E_SKIP_BUILD=1` sobre `app/js/app.js` compilado por `scripts_app`) y `npm test` `141/141` (no se repiten Karma, integración ni E2E en este rol).

## Hallazgos
| # | Severidad (Crítica/Alta/Media/Baja) | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |
| CAL-001 | Baja | Regresión proxy / §6 | `tests/server/proxy.test.mjs:68-78` | Buscar `x-client-channel` en `tests/server/*.mjs` (0 coincidencias). | Hoy `server/proxy.js:25-26` reenvía la cabecera (lista negra), pero un cambio futuro a lista blanca no rompería ninguna prueba de `tests/server/`. |
| CAL-002 | Baja | Robustez defensiva / §6 | `master/js/custom/access/login_controller.js:57` | Revisar `if (error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT')` sin comprobar `error.status === 403`. | Ninguno funcional hoy (coherente con `OWN` y `contrato-api-v1.md`: decidir por `error`; no abre sesión ni expone datos). |
| CAL-003 | Baja | Profundidad de pruebas / convención | `tests/unit/auth-session/login_controller.spec.js:215-220` | En el 403 simulado no se incluyen `accessToken`/`refreshToken`/`details` ficticios; además, las unitarias usan `@hanoit.test` (RFC 2606) frente a `@example.invalid` en E2E. | Sin riesgo de seguridad (`$http` rechaza todo 4xx y `.test` está reservado para pruebas por RFC 2606); endurecimiento opcional de prueba ante refactors. |

## Oportunidades de backend
Ninguna.
Se verificó que la sección 12 de `specs/migracion-api-v1/f1x-mejoras-backend/AJU-001-login-canal-web.md` (líneas 118–120) registra explícitamente `Ninguna.`.

## Comandos ejecutados (literal)
```
git status --short; git log -n 3 --oneline; git diff main --stat -> exit 0 (HEAD c448186d; 6 archivos modificados, 209 inserciones, 11 borrados + evidencia/AJU-001/)
git diff main -> exit 0
git diff main --stat -- package.json package-lock.json master/package.json master/package-lock.json -> exit 0 (sin salida; sin cambios de dependencias)
npm test -> exit 0 (141/141 pass, 0 fail, 0 skipped)
node tools/validate-harness.mjs . -> exit 0 (Configuración de Antigravity válida)
node tools/specs.mjs lint AJU-001 -> exit 0 (Resultado: PASS)
node tools/specs.mjs legacy-scan --id AJU-001 -> exit 0 (Total 0; bloqueantes 0)
node <npm-cache>/eslint/bin/eslint.js -f json -o "$env:TEMP\eslint-aju001-rev.json" master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js tests/unit/auth-session/auth_session.spec.js tests/unit/auth-session/login_controller.spec.js tests/e2e/rbac-nav.e2e.mjs -> exit 0 (v10.15.0; 5 archivos, 0 errors, 0 warnings)
node tools/lint-diff.mjs --report "$env:TEMP\eslint-aju001-rev.json" --base main -> exit 0 (0 problema(s) en líneas cambiadas; 0 heredado(s))
node tools/cov-files.mjs master/js/modules/services/auth_session.js master/js/custom/access/login_controller.js -> exit 0 (auth_session.js 144/144 100.0 % OK; login_controller.js 69/69 100.0 % OK)
npm run coverage:diff -- --base main -> exit 0 (N/A: el diff no contiene líneas ejecutables de código fuente; cambios sin commitear)
node -e "<suma LF/LH, BRF/BRH, FNF/FNH de coverage/lcov.info>" -> exit 0 (44 archivos; líneas 2909/2951 98.58%, ramas 2217/2397 92.49%, funciones 728/754 96.55%)
node -e "<invocación en proceso de server/proxy.js con mock de http.request>" -> exit 0 ({"path":"/api/v1/auth/login","method":"POST","xClientChannel":"web","xForwardedFor":"10.0.0.5","host":"backend.internal:8000"})
node -e "<lectura UTF-8 de access.session.DRIVER_APP en app/i18n/es.json>" -> exit 0 ("Tu cuenta es de conductor: usa la app móvil de Ruteando.")
Select-String <patrones console., ng-bind-html, $sce, data-*, localStorage, sessionStorage, fit/xit/.only/.skip, coverage ignore, X-Client-Channel, ROLE_NOT_ALLOWED_ON_CLIENT> -> exit 0 (sin hallazgos prohibidos)
Get-Command gitleaks -ErrorAction SilentlyContinue -> exit 0 (GITLEAKS=NOT_INSTALLED)
```

## Limitaciones y no verificado
- **`npm audit --audit-level=high` (raíz y `master/`)**: No ejecutado: sandbox sin acceso a red y sin CI publicado aún (cambios sin commitear). Ningún `package.json`/`package-lock.json` cambió en `git diff main`; deberá confirmarse en el job `security / npm-audit` del CI del PR.
- **`gitleaks`**: No ejecutado: binario no instalado en el entorno. Compensado con escaneo manual por regex sobre `git diff main` y `evidencia/AJU-001/2026-12-21-1-implementador.md`.
- **`npm run coverage:diff -- --base main`**: Ejecutado, devuelve `N/A` porque los cambios de `master/js/` están sin commitear (`main...HEAD` no los incluye). Compensado con `node tools/cov-files.mjs` (`100.0 %` en ambos archivos sobre `coverage/lcov.info` más reciente que las fuentes); debe reejecutarse en CI o tras confirmar los commits.
- **Karma unitarias, integración y Playwright E2E**: No ejecutados en este rol (navegador/puertos); citada la verificación externa en `2026-12-21-1-implementador.md` (`283 SUCCESS`, `32 SUCCESS`, `37 passed` con `E2E_SKIP_BUILD=1`). El paso completo `npm run test:e2e` sin `E2E_SKIP_BUILD=1` (`styles_app` + ciclo `webServer`) permanece pendiente fuera del sandbox / en CI.
- **Reenvío `X-Client-Channel` extremo a extremo por red real**: No ejecutado contra sockets ni backend compartido (sin red ni `.env`); verificado en proceso invocando `server/proxy.js` con doble de `http.request`.

## Tabla de hallazgos
| ID | Severidad (Alta/Media/Baja) | Archivo:línea | Descripción | Propuesta |
| --- | --- | --- | --- | --- |
| CAL-001 | Baja | `tests/server/proxy.test.mjs:68-78` | No hay prueba de regresión que afirme explícitamente que `server/proxy.js` reenvía `x-client-channel: web` (hoy pasa porque `HOP_BY_HOP` es lista negra). | En una tarea futura sobre `server/`, añadir aserción de reenvío de `x-client-channel` en `tests/server/proxy.test.mjs`. |
| CAL-002 | Baja | `master/js/custom/access/login_controller.js:57` | `showError` evalúa `error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT'` sin exigir `error.status === 403` (alineado con `OWN` y `contrato-api-v1.md`). | Mantener por coherencia o, si se desea mayor rigor, comprobar `error.status === 403 && error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT'`. |
| CAL-003 | Baja | `tests/unit/auth-session/login_controller.spec.js:215-220` | T-2 no prueba un 403 malformado con `accessToken`/`refreshToken`/`details` ficticios en el cuerpo y las unitarias usan `@hanoit.test` (RFC 2606) frente a `@example.invalid` en E2E. | Opcional: añadir un caso con tokens/`details` ficticios en el 403 comprobando que se descartan; unificar dominio ficticio en futuras limpiezas. |
