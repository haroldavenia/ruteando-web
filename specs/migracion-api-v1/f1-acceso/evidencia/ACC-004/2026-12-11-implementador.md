# Informe implementador — ACC-004 — 2026-12-11

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `88cbf4d8` (rama `feat/128-auth-profile`)
- Rama / worktree: `feat/128-auth-profile`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
Orden de trabajo: primero la sonda en vivo (`tests/api/auth-profile.api.test.mjs`), que fijó el contrato real: contraseña actual incorrecta → **400 `INCORRECT_PASSWORD`** y el refresh **trae `user`**. Las pruebas unitarias, de contrato y E2E se escribieron en el mismo ciclo que el código, no antes; la prueba de la excepción del 401 (D1) se comprobó en rojo quitando la excepción del interceptor (falla) y en verde con ella.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `CurrentUser` usa el `user` de `AuthSession` (login o refresh); un refresh sin `user` conserva el anterior; si falta, `GET /auth/me` una sola vez; vacío al cerrar la sesión; el perfil carga `GET /auth/me` con «Reintentar» si falla (unitaria, contrato, sonda en vivo) |
| CA-2 | Cumple | `PUT /auth/me` solo con lo cambiado (recortado); teléfono E.164 y nombre/apellido obligatorios validados en vivo; teléfono vacío no se envía; `VALIDATION_ERROR` marca el campo de `details`; «Datos guardados» y cabecera actualizada (`session:user`) (unitaria, contrato, E2E) |
| CA-3 | Cumple | 400 `INCORRECT_PASSWORD` (o 401 con código propio) → «La contraseña actual no es correcta.», se borra la actual y la sesión sigue; un 401 `UNAUTHORIZED` sigue el flujo normal de renovación; política, repetición y «nueva igual a la actual» en vivo sin llamar al backend (unitaria, E2E, sonda en vivo) |
| CA-4 | Cumple | Menú de usuario en la barra superior (`TopNavbarController`): nombre completo, rol con `domainLabel:'Role'`, «Mi perfil» y «Salir»; se vacía al cerrar la sesión (unitaria, E2E) |
| CA-5 | Cumple | `AuthSession.passwordChanged('changed')`: cierre local sin `/auth/logout`, `session:ended {reason:'password_changed'}`, formulario limpio y login con «Contraseña cambiada. Vuelve a iniciar sesión.» como éxito (unitaria, contrato, E2E) |
| CA-6 | Cumple | 429 bloquea solo su formulario durante `Retry-After`; temporizador cancelado al salir o si el 429 llega con la pantalla cerrada; red/5xx se muestran sin perder lo escrito (unitaria) |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
node --test --test-reporter=spec tests/api/auth-profile.api.test.mjs (Windows, backend real) -> 2/2; «refresh trae user: true»; «contraseña actual incorrecta → HTTP 400 INCORRECT_PASSWORD»
npx karma start (contenedor, Chromium headless) -> unit 257/257; SUITE=integration 32/32; cobertura de líneas 99,5 % (current_user, top_navbar_controller y profile_controller sin líneas sin cubrir)
npx playwright test (contenedor, SPA recompilada) -> 28/28 (4 de ACC-004; ACC-001 CA-7 abre el menú de usuario)
node tools/specs.mjs lint ACC-004 -> PASS (6 criterios)
node tools/specs.mjs legacy-scan ACC-004 -> 0 bloqueantes
npx eslint (archivos nuevos y cambiados) -> 0 errores en las líneas cambiadas (app.init.js:16 `App` ya existía)
```

## Limitaciones y no verificado
- `npm test`, `npm run test:e2e` y `npm run test:api` en Windows: los ejecuta la persona.
- La sonda en vivo no prueba un cambio de contraseña exitoso (no se toca la cuenta de pruebas); ese camino lo cubren fixture y E2E simulado.
- El rol se muestra con el catálogo `Role` del backend; si el catálogo no responde se ve la clave (`tenant_admin`), comportamiento de FND-003.

## Adenda — ciclo 1 de revisión (2026-12-14)

Cambios por hallazgo (D3 en §11, pendiente de aprobar):

| Hallazgo | Cambio |
| --- | --- |
| Alta — validador #1, contendiente #1, calidad-seguridad #1 | `test:api` con `--test-concurrency=1 --test-isolation=none`: `npm test` 129/129 (HAR-002 CA-18). Causa: tras cambiar `package.json` solo se volvió a correr `test:api`, no `npm test` |
| Alta — contendiente #2, calidad-seguridad #3 | `CurrentUser`: `inflight` por generación de sesión (`AuthSession.generation()`), se descarta en `session:ended`; una respuesta de otra sesión se rechaza como `stale` y no llega a `setUser` |
| Media — contendiente #3 | `ProfileController`: sin usuario, con la pantalla cerrada o con rechazo `stale` no pinta ni falla |
| Media — contendiente #4 | Editar «Contraseña actual» retira el error de «Nueva contraseña» |
| Baja — contendiente #6 | `rejectedPassword` exige un código no vacío |
| Baja — validador #2 | `aria-label` en `#user-menu`; `aria-hidden` en iconos decorativos del menú y del spinner |
| Baja aceptadas | Aviso al salir con cambios (validador #3, contendiente #5), 429 duplicado (calidad-seguridad #2) y `aria-describedby` con `ng-if` (calidad-seguridad #4): sin cambio, anotadas como P-1, P-2 y P-3 en `specs/migracion-api-v1/README.md` |

Pruebas nuevas (las cuatro fallan con el código anterior y pasan con el nuevo): `/auth/me` de una sesión anterior; sesión cerrada con carga o guardado en vuelo; 401 con `error` vacío; error «distinta de la actual» al editar la actual.

Verificación: Karma unitarias 260/260, integración 32/32; Playwright 28/28; ESLint 0 errores; `npm test` (herramientas del arnés) 129/129.

Veredicto: PASS

## Adenda 2 — entradas nuevas de la verificación focalizada (2026-12-14)

| Entrada | Cambio |
| --- | --- |
| Contendiente focalizado #1 (Baja) | `CurrentUser.settle`: un error de `/auth/me` de una sesión anterior también se rechaza como `stale` y el perfil no lo muestra |
| Contendiente focalizado #2 (Baja) | Editar «Contraseña actual» solo retira de «Nueva contraseña» el error `profile.password.errors.SAME`; un `PASSWORD_POLICY_VIOLATION` del servidor se mantiene |

Las dos pruebas nuevas fallan con el código anterior y pasan con el nuevo. Verificación: Karma unitarias 261/261, integración 32/32; Playwright de ACC-004 4/4; ESLint 0 errores.

Veredicto: PASS
