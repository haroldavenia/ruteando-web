# ACC-004: Mi perfil y cambio de contraseña (nuevo)

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f1-acceso` |
| Clave anterior | F1-04 · `AUTH-PROFILE` |
| Depende de | ACC-001 |
| Issue | #128 |
| Rama | `feat/128-auth-profile` |
| Pull Request | #129 |
| Repo / componente | `master/js`, `master/jade` |
| Endpoints `/api/v1` | `GET /auth/me`, `PUT /auth/me`, `PUT /auth/change-password` |
| Maqueta | `docs/ui/maquetas/index.html#acc-004` |
| ADR relacionados | ADR-0002, ADR-0004, ADR-0006 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 (revisión DoR 2026-12-11) |

## 1. Objetivo y contexto

Nueva pantalla para ver y editar el perfil propio y cambiar la contraseña.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | No existe pantalla de perfil ni de cambio de contraseña | — | Cambia: estado `app.profile` nuevo |
| L2 | `$rootScope.user` es un marcador fijo (`John`, `ng-developer`, foto de ejemplo) que ninguna vista usa | `master/js/app.init.js` | Se retira; el usuario sale de `CurrentUser` |
| L3 | La barra superior solo tiene el botón de salir; no muestra quién está conectado | `master/jade/views/partials/top-navbar.jade` | Cambia: menú de usuario con nombre, rol, «Mi perfil» y «Salir» |

### Contrato `/api/v1` (verificado contra `/v3/api-docs` del 2026-12-10)

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/auth/me` | — | `UserProfileResponse` (mismo `user` del login, sin tokens) | 401 | `get__auth__me.json` |
| PUT | `/api/v1/auth/me` | `{firstName?,lastName?,phone?}`; solo lo enviado cambia; `phone` E.164 `^\+[1-9]\d{9,14}$` | `UserProfileResponse` | 400 VALIDATION_ERROR | `put__auth__me.json` |
| PUT | `/api/v1/auth/change-password` | `{currentPassword,newPassword}` | 200 `{message}`; invalida los refresh tokens | 400 (contraseña actual incorrecta, `PASSWORD_POLICY_VIOLATION`, `VALIDATION_ERROR`), 401 | `put__auth__change-password.json` |

Notas del contrato:

- `POST /auth/refresh` devuelve `LoginResponse`, que incluye `user`. La guía pide `GET /auth/me` tras recargar la página; el cliente lo pide solo si el refresh no trajo `user` (la sonda lo comprueba).
- Contraseña actual incorrecta: la OpenAPI la documenta como **400**; la maqueta muestra `INVALID_CREDENTIALS 401`. La sonda en vivo (con una contraseña actual falsa; no cambia nada) fija el código. El cliente trata ambos casos como error del campo «Contraseña actual» y **un 401 de `change-password` con código distinto de `UNAUTHORIZED` no dispara renovación ni cierre de sesión** (D1).
- `PUT /auth/me` no permite borrar el teléfono (omitirlo = no cambiar); con el campo vacío no se envía `phone`.

Reglas transversales: `docs/contracts/api-v1-catalog.md` · fuente canónica: `docs/contracts/source/migration-guide.md`.

## 2. Historia de usuario

Como usuario del panel, quiero ver y editar mi perfil y cambiar mi contraseña, para mantener mis datos al día.

## 3. Alcance

**Incluye**

- Estado `app.profile`, servicio `CurrentUser`, menú de usuario en la barra superior (nombre completo, rol y enlaces «Mi perfil» / «Salir»).
- El rol se muestra con el catálogo `Role` de master-domains (`domainLabel:'Role'`, FND-003), no con claves i18n propias.

**Excluye (no tocar)**

- Verificación del teléfono y preferencias de notificación (EMP-005).
- Menú lateral y visibilidad por rol (ACC-005); `server/sidebar-menu.json` no se toca.
- Foto de perfil (no existe en el contrato).
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (corregida en D1 con las rutas reales)

- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/pt_BR.json`, `master/i18n/es_AR.json` (copia de `es` hasta la historia de idiomas)
- `master/jade/views/pages/profile.jade` (nueva)
- `master/jade/views/partials/top-navbar.jade` (menú de usuario)
- `master/js/custom/profile/profile_controller.js` (nuevo)
- `master/js/modules/controllers/top_navbar_controller.js` (nuevo, si el menú necesita controlador)
- `master/js/modules/services/current_user.js` (nuevo)
- `master/js/modules/services/auth_account.js` (`changePassword`, `updateProfile`)
- `master/js/modules/services/auth_session.js` (exponer/actualizar el usuario; aviso tras cambiar la contraseña)
- `master/js/modules/services/auth_interceptor.js` (excepción del 401 de `change-password`)
- `master/js/custom/access/login_controller.js` (solo el aviso de éxito al volver tras cambiar la contraseña)
- `master/js/app.init.js` (se retira el marcador `$rootScope.user`)
- `master/js/modules/config.js` (estado `app.profile`)
- `tests/helpers/sources.json`
- `tests/api/auth-profile.api.test.mjs`
- `tests/e2e/auth-profile.e2e.mjs`
- `tests/integration/auth-profile/**`
- `tests/unit/auth-profile/**`
- `tests/unit/auth-session/**` (si cambia el contrato de `AuthSession`)
- `tests/e2e/auth-session.e2e.mjs` (solo abrir el menú de usuario antes de «Salir»; D2)
- `tests/api/_client.mjs` (comentario de la sesión compartida; D2)
- `package.json` (`test:api` con `--test-concurrency=1 --test-isolation=none`; D2, D3)
- `specs/migracion-api-v1/README.md` (solo la sección «Pendientes transversales»; D3)
- `specs/migracion-api-v1/f1-acceso/ACC-003-auth-recovery.md` (solo §10: hash real del commit de D4)
- `specs/migracion-api-v1/f1-acceso/evidencia/ACC-004/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — `CurrentUser` expone el usuario de la sesión: sale del `user` del login o del refresh; si falta (recarga sin `user`), `GET /auth/me`. Se limpia al cerrar la sesión.
- **RF-2** — Editar nombre, apellido y teléfono propios; el correo se muestra sin poder editarse. Solo se envían los campos cambiados.
- **RF-3** — Cambiar la contraseña con la actual, la nueva y su repetición; misma política y validación en vivo que el registro (16+, mayúscula, minúscula, dígito, `@$!%*?&`); la nueva debe ser distinta de la actual.
- **RF-4** — La barra superior muestra nombre completo y rol del usuario, con «Mi perfil» y «Salir»; se actualiza al guardar el perfil.
- **RF-5** — Tras cambiar la contraseña, la sesión local se cierra (el servidor invalidó los refresh) y el login muestra «Contraseña cambiada, vuelve a iniciar sesión» como aviso de éxito.

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `pt_BR`; `es_AR` recibe la misma clave que `es` hasta que la historia de idiomas lo retire (D7 de HAR-002).
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente; las contraseñas no se guardan en el scope tras enviar.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible, errores enlazados con `aria-describedby` y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado login correcto, Entonces `CurrentUser` sale del `user` del login sin pedir `GET /auth/me`; Dado recarga de página sin `user` en el refresh, Cuando arranca el shell, Entonces `GET /auth/me` y `CurrentUser.role` coincide con el fixture; Dado cierre de sesión, Entonces `CurrentUser` queda vacío
- **CA-2** (RF-2) — Dado el perfil cargado, Cuando cambio el teléfono y guardo, Entonces `PUT /auth/me` solo con `phone`, aviso «Datos guardados» y la cabecera se actualiza; teléfono mal formado → error en el campo sin llamar al backend; `VALIDATION_ERROR` → error en el campo que nombre `details`
- **CA-3** (RF-3) — Dado contraseña actual incorrecta (400 o 401), Cuando envío el cambio, Entonces error en «Contraseña actual» y la sesión sigue abierta; Dado política, repetición inválidas o nueva igual a la actual, Entonces error en vivo sin llamar al backend
- **CA-4** (RF-4) — Dado sesión, Cuando abro el menú de usuario, Entonces veo nombre completo y rol del catálogo `Role`, y los enlaces «Mi perfil» y «Salir»
- **CA-5** (RF-5) — Dado un cambio de contraseña aceptado, Entonces la sesión local se cierra sin llamar a `/auth/logout` y el login muestra «Contraseña cambiada, vuelve a iniciar sesión» como aviso de éxito
- **CA-6** (RF-3) — Dado un 429 en cualquiera de los dos formularios, Entonces se muestra la espera y su botón queda deshabilitado durante `Retry-After`; un error de red o 5xx se muestra sin perder lo escrito

## 6. Diseño y restricciones técnicas

Crear `master/js/custom/profile/profile_controller.js`, `master/jade/views/pages/profile.jade`, `master/js/modules/services/current_user.js`. Modificar `top-navbar.jade`, `config.js`, `auth_account.js`, `auth_session.js`, `auth_interceptor.js`, `app.init.js`. Sin `ng-controller` en la vista: el estado pone el controlador (ACC-002 D2, ACC-003 D2).

**Pantallas y flujos.** Menú usuario → Mi perfil → editar datos / cambiar contraseña. Dos formularios independientes en la misma pantalla, cada uno con sus estados cargando, error con «Reintentar» (carga inicial) y éxito con aviso (`docs/ui/sistema-ui.md`).

| Estado ui-router | Vista | Roles | Cambio |
| --- | --- | --- | --- |
| `app.profile (nuevo)` | `pages/profile.jade` | todos los roles web (`super_admin`, `tenant_admin`, `agent`) | Pantalla nueva |

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[ACC-004 CA-1]` en `tests/unit/auth-profile/`: login, refresh con y sin `user`, cierre |
| T-2 | CA-1 | contrato | `[ACC-004 CA-1]` en `tests/integration/auth-profile/` con `get__auth__me.json` |
| T-3 | CA-1 | API en vivo | `[ACC-004 CA-1]` en `tests/api/auth-profile.api.test.mjs`: `GET /auth/me` con la cuenta de pruebas y forma del refresh (¿trae `user`?) |
| T-4 | CA-2 | unitaria | `[ACC-004 CA-2]` en `tests/unit/auth-profile/` |
| T-5 | CA-2 | contrato | `[ACC-004 CA-2]` en `tests/integration/auth-profile/` con `put__auth__me.json` |
| T-6 | CA-2 | e2e | `[ACC-004 CA-2]` en `tests/e2e/auth-profile.e2e.mjs` |
| T-7 | CA-3 | unitaria | `[ACC-004 CA-3]` en `tests/unit/auth-profile/` (incluye 401 sin renovación) |
| T-8 | CA-3 | API en vivo | `[ACC-004 CA-3]` en `tests/api/auth-profile.api.test.mjs`: `change-password` con contraseña actual falsa → código real; no cambia la contraseña |
| T-9 | CA-3 | e2e | `[ACC-004 CA-3]` en `tests/e2e/auth-profile.e2e.mjs` |
| T-12 | CA-5 | unitaria | `[ACC-004 CA-5]` en `tests/unit/auth-profile/` |
| T-13 | CA-5 | e2e | `[ACC-004 CA-5]` en `tests/e2e/auth-profile.e2e.mjs` |
| T-10 | CA-4 | e2e | `[ACC-004 CA-4]` en `tests/e2e/auth-profile.e2e.mjs` |
| T-11 | CA-6 | unitaria | `[ACC-004 CA-6]` en `tests/unit/auth-profile/` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: ACC-001 (sesión), FND-003 (catálogo `Role`).
- Riesgos: la sonda en vivo no prueba un cambio de contraseña exitoso, para no tocar la cuenta de pruebas; ese camino se cubre con fixture y E2E simulado.
- Pregunta resuelta: tras cambiar la contraseña, re-login (el refresh actual deja de valer) — D1.

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/auth-profile/auth_profile.spec.js`, `tests/integration/auth-profile/profile.contract.spec.js`, `tests/api/auth-profile.api.test.mjs` | PR #129 (`feat(ACC-004)`, `fix(ACC-004)` D3) | `evidencia/ACC-004/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (focalizada: `-4-validador.md`, PASS), `2026-12-14-2-contendiente.md` (focalizada: `-5-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D3), `2026-12-14-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`, `test:api` 9/9 |
| CA-2 | `tests/unit/auth-profile/auth_profile.spec.js`, `tests/integration/auth-profile/profile.contract.spec.js`, `tests/e2e/auth-profile.e2e.mjs` | PR #129 (`feat(ACC-004)`, `fix(ACC-004)` D3) | `evidencia/ACC-004/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (focalizada: `-4-validador.md`, PASS), `2026-12-14-2-contendiente.md` (focalizada: `-5-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D3), `2026-12-14-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`, `test:api` 9/9 |
| CA-3 | `tests/unit/auth-profile/auth_profile.spec.js`, `tests/e2e/auth-profile.e2e.mjs`, `tests/api/auth-profile.api.test.mjs` | PR #129 (`feat(ACC-004)`, `fix(ACC-004)` D3) | `evidencia/ACC-004/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (focalizada: `-4-validador.md`, PASS), `2026-12-14-2-contendiente.md` (focalizada: `-5-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D3), `2026-12-14-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`, `test:api` 9/9 |
| CA-4 | `tests/unit/auth-profile/auth_profile.spec.js`, `tests/e2e/auth-profile.e2e.mjs` | PR #129 (`feat(ACC-004)`, `fix(ACC-004)` D3) | `evidencia/ACC-004/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (focalizada: `-4-validador.md`, PASS), `2026-12-14-2-contendiente.md` (focalizada: `-5-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D3), `2026-12-14-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`, `test:api` 9/9 |
| CA-5 | `tests/unit/auth-profile/auth_profile.spec.js`, `tests/integration/auth-profile/profile.contract.spec.js`, `tests/e2e/auth-profile.e2e.mjs` | PR #129 (`feat(ACC-004)`, `fix(ACC-004)` D3) | `evidencia/ACC-004/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (focalizada: `-4-validador.md`, PASS), `2026-12-14-2-contendiente.md` (focalizada: `-5-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D3), `2026-12-14-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`, `test:api` 9/9 |
| CA-6 | `tests/unit/auth-profile/auth_profile.spec.js` | PR #129 (`feat(ACC-004)`, `fix(ACC-004)` D3) | `evidencia/ACC-004/2026-12-11-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (focalizada: `-4-validador.md`, PASS), `2026-12-14-2-contendiente.md` (focalizada: `-5-contendiente.md`, PASS WITH GAPS, 0 Media+; entradas nuevas corregidas en D3), `2026-12-14-3-calidad-seguridad.md` (focalizada: `-6-calidad-seguridad.md`, PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`, `test:api` 9/9 |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §4); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-12-11 | **[D1]** Revisión de DoR: rutas reales de archivos (vista `pages/profile.jade`, menú en `top-navbar.jade`, sin `server/sidebar-menu.json` que pasa a ACC-005); idiomas `es`, `en`, `pt_BR` (+`es_AR` copia de `es`); contrato verificado contra `/v3/api-docs`; rol con el catálogo `Role` (FND-003); un 401 de `change-password` con código distinto de `UNAUTHORIZED` no renueva ni cierra la sesión; re-login tras cambiar la contraseña con aviso de éxito; el teléfono no se puede borrar (contrato); CA-5 (cierre tras el cambio) y CA-6 (429 y errores de red); sondas en vivo de solo lectura más el cambio con contraseña actual falsa; se retira el marcador `$rootScope.user`; esta rama corrige el hash de D4 en §10 de ACC-003 | Revisión previa a `Lista` | Harold Avenia (aprobación explícita, 2026-12-11) |
| 2026-12-12 | Estado → Lista | DoR revisado; D1 aprobada | Harold Avenia |
| 2026-12-11 | **[D2]** Implementación: (a) sonda en vivo — contraseña actual incorrecta → **400 `INCORRECT_PASSWORD`** y el refresh trae `user`; la excepción del 401 de D1 queda como defensa; (b) «Salir» pasa al menú de usuario, así que `tests/e2e/auth-session.e2e.mjs` (ACC-001 CA-7) abre el menú antes de pulsarlo (archivo fuera de la lista inicial); (c) el controlador del menú se llama `TopNavbarController` (`master/js/modules/controllers/top_navbar_controller.js`); (d) el backend limita `POST /auth/login` a 5 por 15 min por IP + email (`RateLimitRule.LOGIN`, se repone 1 cada 180 s; un login correcto también cuenta) y la suite `test:api` (un login por archivo) recibía 429; esperar `Retry-After` no bastó: `test:api` pasa a `--test-isolation=none` (un solo proceso, un login compartido de `_client.mjs` más el de ACC-001 CA-15) y las sondas de ACC-004 usan esa sesión; `package.json` y `tests/api/_client.mjs` (solo comentario) quedan fuera de la lista inicial | Implementación | Harold Avenia (aprobación explícita, 2026-12-14) |
| 2026-12-14 | **[D3]** Ciclo 1 de revisión: (Alta, los tres) `test:api` vuelve a llevar `--test-concurrency=1` junto a `--test-isolation=none` (HAR-002 CA-18); (Alta, contendiente #2) `CurrentUser` descarta el `/auth/me` en vuelo al cerrar la sesión y no aplica respuestas de otra sesión (`AuthSession.generation()`); (Media #3) el perfil ignora cargas y guardados que responden tras cerrar la sesión; (Media #4) editar la contraseña actual retira el error de la nueva; (Baja #6) un 401 de `change-password` con `error` vacío se trata como sesión; (Baja, validador #2) `aria-label` en el menú de usuario y `aria-hidden` en iconos. Verificación focalizada (contendiente, entradas nuevas Baja): un error de `/auth/me` de una sesión anterior también se descarta como `stale`; editar la contraseña actual solo retira el error «distinta de la actual» de la nueva, no un rechazo del servidor. Aceptados sin cambio y anotados en `specs/migracion-api-v1/README.md` (Pendientes transversales): aviso al salir con cambios sin guardar, 429 duplicado entre controladores, `aria-describedby` hacia párrafos con `ng-if`. `specs/migracion-api-v1/README.md` queda fuera de la lista inicial | Revisión ciclo 1 | Harold Avenia (aprobación explícita, 2026-12-14) |
| 2026-12-14 | Estado → Hecha | Revisión ciclo 1 y focalizada; D1–D3 aprobadas | Harold Avenia |

## 12. Mejoras del backend

Revisión retroactiva en el cierre de F1 (HAR-006).

| BCK | Mejora | Evidencia | Ajuste del frontend (AJU) |
| --- | --- | --- | --- |
| BCK-002 | El refresh ya trae `user`: no hace falta `GET /auth/me` al recargar | Sonda ACC-004 CA-1 | — |
| BCK-003 | `INCORRECT_PASSWORD` en el catálogo §15 y en el OpenAPI | Sonda ACC-004 CA-3 | — |
| BCK-004 | Límite de login: los correctos cuentan; margen para cuentas de prueba | ACC-004 D2 | — |
