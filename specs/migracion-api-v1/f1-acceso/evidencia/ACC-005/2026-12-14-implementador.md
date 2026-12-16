# Informe implementador — ACC-005 — 2026-12-14

- Agente / modelo efectivo: Claude (Cowork) / Claude Opus 5.5
- Commit evaluado: sobre `7b58a95b` (rama `feat/130-rbac-nav`)
- Rama / worktree: `feat/130-rbac-nav`
- Contexto: conversación aparte (sesión de Claude, sin créditos de Antigravity)

## Veredicto
PASS

## Resultado por criterio
Orden de trabajo: primero la sonda en vivo (CA-8); después el código y las pruebas en el mismo ciclo (no en rojo previo). La guarda, el catálogo y el registro de estados se probaron también en la SPA compilada.

| CA | Resultado | Evidencia |
| --- | --- | --- |
| CA-1 | Cumple | `RoleRules.decorateData` + `BY_STATE`: todos los `app.*` con `data.roles` heredado, sin `driver`; `app.submenu`/`app.test` retirados (unitaria y E2E con el `$state.get()` real: 74 estados) |
| CA-2 | Cumple | Guarda de rol tras la de sesión: `agent` → `#/app/users/list` o `#/app/drivers/list` → `app.forbidden` con «Volver al inicio»; `tenant_admin` entra; sin usuario pide `/auth/me` y repite (unitaria, E2E) |
| CA-3 | Cumple | `NavItems` por áreas desde `data.roles`: `tenant_admin` Operación + Gestión (Usuarios, Conductores, Catálogos) + Empresa; `agent` solo Operación (11 entradas); estado inexistente no se muestra (unitaria, E2E) |
| CA-4 | Cumple | `Roles`: Empresa = `tenant_admin`, Plataforma = `super_admin`, Usuarios en Gestión (sonda: `GET /users` 200 para `super_admin`); `super_admin` ve Operación, Gestión y Plataforma, no Empresa; el menú cambia con `session:user`/`session:ended` (unitaria, E2E) |
| CA-5 | Cumple | `driver` → `AuthSession.driverBlocked()`: `/auth/logout` con el refresh, `session:ended {reason:'driver'}`, login con «Tu cuenta es de conductor: usa la app móvil de Ruteando.» (unitaria, E2E) |
| CA-6 | Cumple | 403 en `PUT /auth/me` → `errors.code.FORBIDDEN` en la pantalla, sin renovar ni cerrar la sesión; el siguiente guardado funciona (unitaria) |
| CA-7 | Cumple | `HomeController` usa `NavItems.forRole`: mismos accesos que el menú para `agent` y `tenant_admin` (unitaria, E2E) |
| CA-8 | Cumple | Sonda en vivo (2.ª corrida, con la cuenta `super_admin` ya creada): las tres cuentas con su rol en el JWT; `GET /users` → 403 `agent`, 403 `driver`, 200 `tenant_admin`, **200 `super_admin`** (diagnóstico). 1.ª corrida: la cuenta `super_admin` aún no existía y entraba como `tenant_admin` |
| CA-9 | Cumple | 13 estados «Próximamente» con nombre y URL de su spec; `#/app/zones/list` muestra «Zonas — Próximamente» con `MAE-006` y queda activo en el menú (unitaria, E2E) |

## Hallazgos
| # | Severidad | Criterio o regla | Archivo:línea | Cómo reproducir | Impacto |
| --- | --- | --- | --- | --- | --- |

## Comandos ejecutados (literal)
```
node --test --test-reporter=spec tests/api/rbac-nav.api.test.mjs (Windows, backend real) -> 1.ª 0/1 (super_admin entraba como tenant_admin); 2.ª 1/1: agent 403, driver 403, super_admin 200
npx karma start (contenedor, Chromium headless) -> unit 274/274; SUITE=integration 32/32
npx playwright test (contenedor, SPA recompilada) -> 35/35 (7 de ACC-005)
node tools/specs.mjs lint ACC-005 -> PASS (9 criterios)
npx eslint (archivos nuevos y cambiados) -> 0 errores en las líneas cambiadas (sidebar-menu.js:23,25 ya existían)
```

## Limitaciones y no verificado
- `npm test`, `npm run test:e2e` y `npm run test:api` en Windows: los ejecuta la persona.
- `server/sidebar-menu.json` se elimina con `git rm` (lo ejecuta la persona).
- Los contadores de la home de la maqueta quedan para fases posteriores (fuera de alcance).

## Adenda — ciclo 1 de revisión (2026-12-15)

Cambios por hallazgo (D3 en §11, pendiente de aprobar):

| Hallazgo | Cambio |
| --- | --- |
| Alta — contendiente #1, calidad-seguridad #1 | `RoleGuard.isWebRole` = rol en `Roles.WEB`; rol vacío, desconocido o `DRIVER` → `AuthSession.driverBlocked('noWebAccess')` (aviso `access.session.NO_WEB_ACCESS`); sin bucle hacia `app.forbidden` |
| Alta — contendiente #2 | Sesión sin usuario: si `/auth/me` falla, aviso `unavailable` y `access.login`; si no hay sesión, `expire('unavailable')` |
| Media — contendiente #3 | Contador de navegación en la guarda de rol: una respuesta de `/auth/me` tardía no saca al usuario de donde fue |
| Media — contendiente #4 | `store()` emite `session:user` cuando la renovación trae usuario; `HomeController` escucha `session:ended` |
| Baja — contendiente #5 | `LoginController` consume el aviso en `session:ended` (ajuste de la prueba ACC-001 CA-8) |
| Baja — contendiente #6, validador #1, calidad-seguridad #2 | Sin «Migración de datos» (PLA-004 Descartada); `sidebar.nav.CATALOG` en `es_AR` |

Pruebas nuevas (las cuatro de guarda y menú fallan con el código anterior y pasan con el nuevo): `/auth/me` falla al recargar; navegación durante `/auth/me`; rol vacío o desconocido; renovación con otro rol; aviso del driver con el login abierto.

Verificación: Karma unitarias 279/279, integración 32/32; Playwright 35/35; ESLint 0 errores.

Veredicto: PASS

## Adenda 2 — entradas nuevas de la verificación focalizada (2026-12-15)

| Entrada | Cambio |
| --- | --- |
| Contendiente focalizado #1 (Baja) | Si `/auth/me` falla: `setReturnTo` del destino, aviso `unavailable` y `session:notice`; `LoginController` muestra y consume el aviso también con el login ya abierto |
| Contendiente focalizado #2 (Baja) | Comentario obsoleto de `login_controller.js` sustituido |
| Oportunidades de backend | Dos filas nuevas en la sección 12 (ámbito de `GET /users` para `super_admin`; login de `driver` por canal) |

Prueba nueva: aviso de servidor no disponible con el login abierto. Verificación: Karma unitarias 280/280; Playwright 35/35; ESLint 0 errores.

Veredicto: PASS
