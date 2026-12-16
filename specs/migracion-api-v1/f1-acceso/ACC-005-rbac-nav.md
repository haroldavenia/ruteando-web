# ACC-005: Roles, guardas de navegación, menú e inicio

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f1-acceso` |
| Clave anterior | F1-05 · `RBAC-NAV` |
| Depende de | ACC-004, FND-005 |
| Issue | #130 |
| Rama | `feat/130-rbac-nav` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js`, `master/jade` |
| Endpoints `/api/v1` | — |
| Maqueta | `docs/ui/maquetas/index.html#acc-005` |
| ADR relacionados | ADR-0002, ADR-0004, ADR-0006 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 (revisión DoR 2026-12-14) |

## 1. Objetivo y contexto

Aplicar los roles del JWT (`super_admin`, `tenant_admin`, `agent`, `driver`) a estados, menú e inicio, con pantalla «Sin permiso» y manejo uniforme de 403.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | Menú fijo de 9 entradas (Maps, Settings, Journeys, Routes, Places, Vehicle types, Vehicles, Drivers, Catalog) que `SidebarController` pide por `$http` a `server/sidebar-menu.json`; el servidor no publica `/server`, así que hoy el menú sale vacío y salta un `alert('Failure loading menu')` | `server/sidebar-menu.json`, `master/js/modules/controllers/sidebar-menu.js` | Cambia: catálogo del menú en el cliente (`NavItems`), filtrado por rol; se elimina el JSON, la petición y el `alert` |
| L2 | 57 estados `app.*` sin control de acceso | `master/js/modules/config.js` | Cambia: `data.roles` en los estados padre (los hijos lo heredan) |
| L3 | Home estática (texto comercial y selector de idioma) | `master/jade/views/home.jade` | Cambia: accesos por rol (los contadores de la maqueta llegan en fases posteriores) |
| L4 | Estados de demostración `app.submenu` y `app.test`, sin enlaces que lleven a ellos | `config.js` | Se retira su registro en esta historia (D1); las plantillas las borra CIE-001 |

### Contrato `/api/v1`

Sin endpoints propios (historia transversal). La sonda en vivo (CA-8) usa `POST /auth/login`, `POST /auth/logout` y `GET /users` con las cuentas de `sdd-test`; el límite de login es por IP + email, así que cada cuenta gasta su propio cupo.

Matriz de referencia: **manda la guía del backend** (migration-guide §2) cuando difiere de la maqueta (decisión de Harold, 2026-12-14).

| Área | `super_admin` | `tenant_admin` | `agent` | `driver` |
| --- | :---: | :---: | :---: | :---: |
| Operación: lugares, zonas, flota, configuraciones, paquetes, jornadas, rutas, geocodificación, seguimiento, motivos de estado | sí | sí | sí | |
| Gestión: usuarios, conductores, catálogos (dominios maestros) | sí | sí | | |
| Empresa: invitaciones, mi empresa, suscripción (billing), auditoría del tenant | | sí | | |
| Plataforma: empresas, auditoría global, configuración de geocodificación | sí | | | |
| Cuenta: inicio, perfil, sin permiso | sí | sí | sí | |
| Panel web | sí | sí | sí | no (app móvil) |

La maqueta da a `super_admin` Usuarios, Invitaciones, Mi empresa y Auditoría; la guía no. La sonda (CA-8) mostró `GET /users` → 200 para `super_admin`: Usuarios pasa a Gestión (`super_admin`, `tenant_admin`), decisión de Harold del 2026-12-14 registrada en D2.

## 2. Historia de usuario

Como administrador de la empresa, quiero que cada rol vea solo lo que puede usar, para evitar errores 403 y accesos indebidos.

## 3. Alcance

**Incluye**

- Constantes de roles por área (`Roles`) y `data.roles` en todos los estados `app.*` (en los padres; los hijos heredan).
- Guarda de rol en `$stateChangeStart` (después de la de sesión de ACC-001): sin permiso → `app.forbidden`; `driver` → aviso y cierre de sesión.
- **Navegación completa del diseño** (maquetas `docs/ui/maquetas`): menú lateral por áreas y home generados desde un único catálogo (`NavItems`); una entrada se ve si el rol está en el `data.roles` de su estado.
- **Pantallas aún no construidas** (estado «Próximamente»): ACC-005 registra sus estados con los nombres y URL que fijan sus specs y una vista común «Próximamente» con el nombre de la pantalla y la historia que la construye. Cada historia sustituye su estado por la pantalla real a partir de su maqueta.
- Página `app.forbidden` y aviso de `driver` en el login.

**Excluye (no tocar)**

- Contenido de cada módulo (lo construye su historia con su maqueta).
- Contadores y resúmenes de la home (fases posteriores).
- App móvil del conductor (`/api/v1/driver/*`).
- Borrar las plantillas `submenu.jade` y `test.jade` (CIE-001).

**Archivos autorizados** (corregida en D1 con las rutas reales)

- `master/i18n/es.json`, `master/i18n/en.json`, `master/i18n/pt_BR.json`, `master/i18n/es_AR.json` (copia de `es` hasta la historia de idiomas)
- `master/js/modules/services/role_guard.js` (nuevo: `Roles` y la guarda)
- `master/js/modules/services/nav_items.js` (nuevo: catálogo del menú y de la home)
- `master/js/modules/controllers/sidebar-menu.js` (menú desde `NavItems`; sin `$http` ni `alert`)
- `master/js/custom/home/home_controller.js` (nuevo)
- `master/js/custom/home/coming_soon_controller.js` (nuevo)
- `master/jade/views/home.jade`
- `master/jade/views/pages/forbidden.jade` (nueva)
- `master/jade/views/pages/coming_soon.jade` (nueva)
- `master/jade/views/partials/sidebar.jade` (encabezados de área y accesibilidad del menú)
- `master/js/modules/config.js` (`data.roles`, `app.forbidden`, estados «Próximamente», controlador de `app.home`, retiro de `app.submenu` y `app.test`)
- `master/js/modules/services/auth_session.js` (aviso de `driver`)
- `master/js/custom/access/login_controller.js` (tipo del aviso de `driver`)
- `server/sidebar-menu.json` (se elimina)
- `tests/helpers/sources.json`
- `tests/api/rbac-nav.api.test.mjs`
- `tests/e2e/rbac-nav.e2e.mjs`
- `tests/unit/rbac-nav/**`
- `specs/migracion-api-v1/README.md` (regla para historias futuras)
- `tests/unit/auth-session/auth_session.spec.js` (solo ACC-001 CA-6: sesión con usuario y estado con roles; D2)
- `tests/unit/auth-session/login_controller.spec.js` (solo ACC-001 CA-8: el aviso se consume al mostrarlo; D3)
- `.github/workflows/api-probes.yml` (variables de las cuentas por rol en el paso de las sondas; D2)
- `tests/tools/arnes.test.mjs` (solo HAR-005 CA-2: lista exacta de secrets; D2)
- `specs/migracion-api-v1/f1-acceso/evidencia/ACC-005/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Declarar roles permitidos en cada estado `app.*` con las constantes de área
- **RF-2** — Impedir la navegación a estados no permitidos llevando a `app.forbidden`
- **RF-3** — Generar el menú lateral por áreas desde el catálogo de la navegación completa, filtrado por rol
- **RF-4** — Mostrar a `driver` un aviso de que su uso es la app móvil y cerrar sesión
- **RF-5** — Un 403 `FORBIDDEN` se muestra como aviso en la pantalla que lo recibió, sin cerrar la sesión ni romper la pantalla
- **RF-6** — Mostrar en home los accesos del rol (mismo catálogo que el menú)
- **RF-7** — Las pantallas aún no construidas muestran «Próximamente» con su nombre y la historia que las construye

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `pt_BR`; `es_AR` recibe la misma clave que `es` hasta que la historia de idiomas lo retire (D7 de HAR-002).
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente. El menú oculto no es la autorización: el backend responde 403 de todos modos.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado `$state.get()`, Cuando recorro los estados `app.*`, Entonces todos tienen `data.roles` no vacío, ninguno incluye `driver` y `app.submenu` / `app.test` ya no existen
- **CA-2** (RF-2) — Dado un `agent`, Cuando navego a `#/app/users/list` o `#/app/drivers/list`, Entonces termino en `app.forbidden` con «No tienes permiso para ver esta pantalla» y «Volver al inicio»; Dado un `tenant_admin`, Entonces entra
- **CA-3** (RF-3) — Dado un `tenant_admin`, Entonces el menú muestra Operación + Gestión (Usuarios, Conductores, Catálogos) + Empresa (Invitaciones, Mi empresa, Suscripción, Auditoría) y no Plataforma; Dado `agent`, Entonces muestra Operación (incluidas Lugares, Zonas, Vehículos, Configuraciones, Paquetes, Jornadas) y no Gestión, Empresa ni Plataforma
- **CA-4** (RF-3) — Dado `super_admin`, Entonces el menú incluye Plataforma (Empresas, Auditoría global, Geocodificación), Operación y Gestión (con Usuarios), y no Empresa (Invitaciones, Mi empresa, Suscripción, Auditoría)
- **CA-5** (RF-4) — Dado un login de `driver`, Entonces se revoca la sesión (`POST /auth/logout`), vuelve a login y ve «Tu cuenta es de conductor: usa la app móvil de Ruteando.»
- **CA-6** (RF-5) — Dado un 403 `FORBIDDEN` en una acción, Entonces la pantalla muestra «No tienes permiso para esta acción.», la sesión sigue abierta (sin renovar ni cerrar) y la pantalla sigue operativa
- **CA-7** (RF-6) — Dado cada rol web, Cuando abro home, Entonces solo veo los accesos permitidos, iguales a los del menú
- **CA-8** (RF-2) — Dado las cuentas del tenant `sdd-test` (`SDD_TEST_AGENT_*`, `SDD_TEST_DRIVER_*`, `SDD_TEST_SUPERADMIN_*` en `.env`), Cuando la sonda inicia sesión con cada una, Entonces el `role` del JWT es el esperado y `GET /users` responde 403 para `agent` y 200 para `tenant_admin`; el código para `super_admin` se informa como diagnóstico
- **CA-9** (RF-7) — Dado un `tenant_admin`, Cuando abro «Zonas» (`#/app/zones/list`), Entonces veo «Zonas — Próximamente» con la historia `MAE-006`, la URL es la que fija esa spec y el menú la marca activa

## 6. Diseño y restricciones técnicas

Crear `role_guard.js` (constantes `Roles` por área y guarda en `$stateChangeStart`), `nav_items.js` (catálogo por áreas `{ area, sref, translate, icon, soon? }`; la visibilidad se deriva del `data.roles` del estado, sin duplicar roles), `home_controller.js`, `coming_soon_controller.js`, `pages/forbidden.jade` y `pages/coming_soon.jade`. `SidebarController` deja de pedir `server/sidebar-menu.json` (no se publica) y se actualiza con `session:user` / `session:ended`. El aviso de `driver` reutiliza el de sesión de `AuthSession` y revoca el refresh con `/auth/logout`. El 403 ya lo resuelve `ErrorMessages` (`errors.code.FORBIDDEN`) en cada pantalla y el interceptor solo trata 401: no se añade un aviso global (evita mensajes duplicados).

Los estados «Próximamente» se registran con el nombre y la URL que fija la spec de cada historia (`data.soon = { story, title }`); cuando la historia construya la pantalla, sustituye ese registro (y sus hijos) por el real y su entrada de `NavItems` pierde `soon`. La regla queda en el README de la iniciativa.

**Pantallas y flujos.** Login → `CurrentUser` → guarda de rol → menú y home. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

**Catálogo de navegación** (menú y home; ★ = «Próximamente» en esta historia):

| Área | Entrada | Estado | Roles | Historia / maqueta |
| --- | --- | --- | --- | --- |
| Operación | Mapa | `app.maps.index` | SA, TA, AG | JOR-007 |
| Operación | Lugares | `app.places.list` | SA, TA, AG | MAE-005 |
| Operación | Zonas ★ | `app.zones.list` | SA, TA, AG | MAE-006 |
| Operación | Tipos de vehículo | `app.vehicleTypes.list` | SA, TA, AG | MAE-001 |
| Operación | Vehículos | `app.vehicles.list` | SA, TA, AG | MAE-002 |
| Operación | Configuraciones | `app.settings.list` | SA, TA, AG | PAQ-001 |
| Operación | Paquetes ★ | `app.packages.list` | SA, TA, AG | PAQ-002 |
| Operación | Jornadas | `app.journeys.list` | SA, TA, AG | JOR-002 |
| Operación | Rutas | `app.routes.list` | SA, TA, AG | JOR-003 |
| Operación | Flota en vivo ★ | `app.tracking` | SA, TA, AG | SEG-001 |
| Operación | Motivos de estado ★ | `app.statusReasons` | SA, TA, AG | MAE-009 |
| Gestión | Usuarios ★ | `app.users.list` | SA, TA | EMP-001 |
| Gestión | Conductores | `app.drivers.list` | SA, TA | MAE-003 |
| Gestión | Catálogos | `app.catalogs.list` | SA, TA | MAE-007 |
| Empresa | Invitaciones ★ | `app.invitations` | TA | EMP-002 |
| Empresa | Mi empresa ★ | `app.company` | TA | EMP-003 |
| Empresa | Suscripción ★ | `app.billing` | TA | EMP-004 |
| Empresa | Auditoría ★ | `app.audit` | TA | EMP-006 |
| Plataforma | Empresas ★ | `app.platform.tenants` | SA | PLA-001 |
| Plataforma | Auditoría global ★ | `app.platform.audit` | SA | PLA-002 |
| Plataforma | Geocodificación ★ | `app.platform.geocoding` | SA | PLA-003 |

Fuera del menú (se llega desde otras pantallas o desde el menú de usuario): perfil (`app.profile`; notificaciones de EMP-005 serán una pestaña suya), detalle de jornada, métricas, visitas, itinerario, asignaciones y geocodificación de direcciones; heredan los roles de Operación.

| Estado ui-router | Vista | Roles | Cambio |
| --- | --- | --- | --- |
| `app.forbidden` (nuevo) | `pages/forbidden.jade` | SA, TA, AG | Nueva |
| `app.home`, `app.profile` | `home.jade`, `pages/profile.jade` | SA, TA, AG | Home con accesos por rol |
| 12 estados ★ (tabla anterior) | `pages/coming_soon.jade` | según el área | Nuevos («Próximamente») |
| Estados legacy de operación y sus hijos | — | SA, TA, AG | `data.roles` |
| `app.users`, `app.drivers`, `app.catalogs` (y sus hijos) | — | SA, TA | `data.roles` |
| `app.submenu`, `app.test` | — | — | Se retira el registro |

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `[ACC-005 CA-1]` en `tests/unit/rbac-nav/` |
| T-2 | CA-2 | unitaria | `[ACC-005 CA-2]` en `tests/unit/rbac-nav/` |
| T-3 | CA-2 | e2e | `[ACC-005 CA-2]` en `tests/e2e/rbac-nav.e2e.mjs` |
| T-4 | CA-3 | unitaria | `[ACC-005 CA-3]` en `tests/unit/rbac-nav/` |
| T-5 | CA-3 | e2e | `[ACC-005 CA-3]` en `tests/e2e/rbac-nav.e2e.mjs` |
| T-6 | CA-4 | unitaria | `[ACC-005 CA-4]` en `tests/unit/rbac-nav/` |
| T-7 | CA-4 | e2e | `[ACC-005 CA-4]` en `tests/e2e/rbac-nav.e2e.mjs` |
| T-8 | CA-5 | unitaria | `[ACC-005 CA-5]` en `tests/unit/rbac-nav/` |
| T-9 | CA-5 | e2e | `[ACC-005 CA-5]` en `tests/e2e/rbac-nav.e2e.mjs` |
| T-10 | CA-6 | unitaria | `[ACC-005 CA-6]` en `tests/unit/rbac-nav/` |
| T-11 | CA-7 | e2e | `[ACC-005 CA-7]` en `tests/e2e/rbac-nav.e2e.mjs` |
| T-12 | CA-8 | sonda API | `[ACC-005 CA-8]` en `tests/api/rbac-nav.api.test.mjs` (3 logins, uno por cuenta; cada una con su cupo) |
| T-13 | CA-9 | unitaria | `[ACC-005 CA-9]` en `tests/unit/rbac-nav/` |
| T-14 | CA-9 | e2e | `[ACC-005 CA-9]` en `tests/e2e/rbac-nav.e2e.mjs` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: ACC-004 (`CurrentUser`), FND-003 (catálogo `Role`), FND-005.
- Riesgos: el backend es la autoridad: cualquier 403 se maneja aunque el menú lo oculte. Las E2E de otras historias navegan con el `super_admin` del fixture de login, que tiene acceso a todo lo de Operación y Gestión.
- Riesgo: una historia futura que construya una pantalla ★ debe sustituir su registro «Próximamente» (y no duplicarlo); la regla queda en el README y el arnés lo detecta (ui-router falla al registrar dos veces el mismo estado).
- Pregunta resuelta: `agent` gestiona maestros, paquetes y jornadas (migration-guide §2); usuarios, invitaciones, billing y empresa no (403).
- Pregunta resuelta (Harold, 2026-12-14): si maqueta y guía del backend difieren en roles, manda la guía; salvo Usuarios, donde el backend real responde 200 a `super_admin` y pasa a Gestión (D2).

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-2 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-3 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-4 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-5 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-6 | `tests/unit/rbac-nav/rbac_nav.spec.js` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-7 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-8 | `tests/api/rbac-nav.api.test.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |
| CA-9 | `tests/unit/rbac-nav/rbac_nav.spec.js`, `tests/e2e/rbac-nav.e2e.mjs` | `af30c5dd`, `a3752b4b`, `11f64ab1` | `evidencia/ACC-005/2026-12-14-implementador.md` (adendas 1 y 2), `2026-12-14-1-validador.md` (PASS), `2026-12-14-2-contendiente.md` (FAIL; focalizada `-4-contendiente.md`, PASS), `2026-12-14-3-calidad-seguridad.md` (PASS WITH GAPS, 0 Media+); Windows: `npm test`, `test:e2e`; sonda CA-8 1/1 (2026-12-14) |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §2); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-23 | E2 resuelto: tenant `sdd-test` con `tenant_admin`, `agent`, `driver` y `super_admin`; sonda por rol | BACKEND_PENDIENTES E2 | pendiente |
| 2026-12-14 | **[D1]** Revisión de DoR: rutas reales (el menú vive en `master/js/modules/controllers/sidebar-menu.js`; `server/sidebar-menu.json` no se publica y se elimina); catálogo único `NavItems` por áreas cuya visibilidad sale del `data.roles` del estado; **navegación completa del diseño**: las 12 pantallas aún no construidas se registran con el nombre y la URL de su spec y una vista común «Próximamente» (RF-7, CA-9), que cada historia sustituye por la pantalla real con su maqueta (decisión de Harold); **manda la guía del backend** sobre la maqueta en roles (Empresa solo `tenant_admin`; decisión de Harold); CA-2/CA-3/CA-4 sobre el catálogo; 403 resuelto por pantalla con `ErrorMessages`, sin aviso global; `driver` → aviso y `/auth/logout`; se retiran los registros de `app.submenu` y `app.test`; idiomas `es`, `en`, `pt_BR` (+`es_AR`) | Revisión previa a `Lista` | Harold Avenia (aprobación explícita, 2026-12-14) |
| 2026-12-14 | Estado → Lista | DoR revisado; D1 aprobada | Harold Avenia |
| 2026-12-14 | **[D2]** Implementación: (a) `data.roles` no se escribe estado por estado en `config.js` sino con un decorador de `data` (`RoleRules.decorateData`) y el mapa `RoleRules.BY_STATE` de `role_guard.js`; los estados «Sin permiso» y «Próximamente» se definen en `RoleRules.states()`. Motivo: `config.js` no se carga en Karma y la puerta de cobertura del diff (≥ 90 %) contaría sus líneas como no cubiertas; así el mapa y el registro se prueban en unitarias y `config.js` solo añade 3 líneas. CA-1 se verifica además en E2E con el `$state.get()` real. (b) `tests/unit/auth-session/auth_session.spec.js` (ACC-001 CA-6) abre la sesión con usuario y da `data.roles` al estado, porque ahora la guarda de rol también decide (archivo fuera de la lista inicial). (c) Sonda en vivo: en la 1.ª corrida la cuenta `SDD_TEST_SUPERADMIN_*` aún no existía y entraba como `tenant_admin`; ya creada, CA-8 pasa: `agent` y `driver` → 403 en `GET /users`, `tenant_admin` → 200 y **`super_admin` → 200**; por eso Usuarios pasa de Empresa a Gestión (`super_admin`, `tenant_admin`), decisión de Harold del 2026-12-14 (coincide con la maqueta y con EMP-001). (d) El job programado `api-probes` corre con `API_REQUIRED=1`: recibe las seis variables de las cuentas por rol (secrets del environment `test`) en el paso de las sondas (`.github/workflows/api-probes.yml`), y la prueba del arnés HAR-005 CA-2 (`tests/tools/arnes.test.mjs`) admite exactamente esas seis además de las que ya permitía; ambos fuera de la lista inicial | Implementación | Harold Avenia (aprobación explícita, 2026-12-14) |
| 2026-12-15 | **[D3]** Ciclo 1 de revisión: (Alta, contendiente #1; calidad-seguridad #1) un rol vacío o desconocido (o `DRIVER` en mayúsculas) ya no entra en bucle hacia `app.forbidden`: solo los roles de `Roles.WEB` tienen panel web y el resto cierra la sesión con aviso (`driver` → app móvil; otro → «Tu cuenta no tiene acceso al panel web.»); (Alta, contendiente #2) si `/auth/me` falla al recargar, a login con el aviso de servidor no disponible, sin pantalla en blanco; (Media #3) la guarda no devuelve al usuario a la pantalla anterior si navegó a otro sitio mientras se pedía `/auth/me`; (Media #4) una renovación que trae otro usuario o rol emite `session:user` (menú, inicio y cabecera se actualizan) y el inicio se vacía con `session:ended`; (Baja #5) el login consume el aviso al mostrarlo en `session:ended` (se ajusta la prueba de ACC-001 CA-8 en `tests/unit/auth-session/login_controller.spec.js`); (Baja #6, validador #1, calidad-seguridad #2) se retira «Migración de datos» (PLA-004 está Descartada) y se añade `sidebar.nav.CATALOG` a `es_AR`. Verificación focalizada (contendiente, PASS; entradas nuevas Baja): si `/auth/me` falla con el login ya abierto, el aviso se muestra y se consume (`session:notice`) y se recuerda a dónde volvía; se actualiza el comentario obsoleto de `login_controller.js` | Revisión ciclo 1 | Harold Avenia (aprobación explícita, 2026-12-16) |

## 12. Mejoras del backend

Premisa del 2026-12-15 (HAR-006 en preparación): se aplica a mano. Los IDs `BCK` se asignan al cerrar F1 en la fase intermedia `f1x-mejoras-backend`.

| Mejora | Lado | Evidencia | Ajuste del frontend |
| --- | --- | --- | --- |
| La guía (migration-guide §2) dice que solo `tenant_admin` lista usuarios, pero `GET /users` responde 200 a `super_admin`: actualizar la matriz de la guía (y su OpenAPI) | Backend (documentación) | Sonda CA-8 del 2026-12-14 | Ninguno (Usuarios ya está en Gestión, D2) |
| La matriz §2 y la maqueta difieren en Invitaciones, Mi empresa y Auditoría para `super_admin`: el backend debe fijar la respuesta real y publicarla | Backend (documentación y decisión) | Spec §1, D1 | Si cambia, `AJU` sobre `RoleRules.BY_STATE` y `NavItems` |
| Aclarar el ámbito de `GET /users` para `super_admin` (¿solo su tenant o todos?) y alinear `migration-guide.md` («Usuarios — tenant_admin») y `endpoints.md` (`POST /users/{id}/reset-password` dice `TENANT_ADMIN`) con la respuesta real | Backend (documentación y decisión) | Verificación focalizada del contendiente, 2026-12-15 | EMP-001 lo usará al construir Usuarios |
| `POST /auth/login` emite tokens a un `driver` en el panel web y el frontend tiene que revocarlos con `/auth/logout`: distinguir el canal (web o móvil) y responder 403 antes de emitir tokens | Backend (contrato) | Verificación focalizada del contendiente, 2026-12-15 (CA-5) | Si se entrega, `AJU` para tratar el 403 en el login y retirar la revocación |

| 2026-12-16 | Estado → Hecha | Revisión ciclo 1 y focalizada; D1–D3 aprobadas | Harold Avenia |
