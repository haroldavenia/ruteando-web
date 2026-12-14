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
