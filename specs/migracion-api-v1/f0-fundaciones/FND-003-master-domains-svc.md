# FND-003: Dominios maestros y unidades de medida de la plataforma

| Campo | Valor |
| --- | --- |
| Estado | Hecha |
| Iniciativa / Fase | `migracion-api-v1` / `f0-fundaciones` |
| Clave anterior | F0-03 · `MASTER-DOMAINS-SVC` |
| Depende de | FND-002 |
| Issue | #85 |
| Rama | `feat/85-master-domains-units` |
| Pull Request | #<n> (pendiente) |
| Repo / componente | `master/js`, `master/jade`, `server/` |
| Endpoints `/api/v1` | `GET /master-domains`, `GET /master-domains/{code}`, `GET /master-domains/{code}/values`, `GET /units` |
| Maqueta | — |
| ADR relacionados | ADR-0002, ADR-0004 |
| Responsable | Ingeniería de Software |
| Autor / Fecha | Arnés (Claude) / 2026-11-20 |

## 1. Objetivo y contexto

Sustituir constantes duras por los catálogos del backend (los 12 de enum son de solo lectura y siempre activos) y centralizar las unidades fijas de la plataforma (g, cm³, cm, m, s) con conversión para mostrar y capturar.

### Comportamiento actual (inventario legacy)

| # | Comportamiento actual | Fichero | Destino |
| --- | --- | --- | --- |
| L1 | `ROAD_RESTRICTION_TYPE` (TIME, RESOURCE_TIME, FIXED_ROUTES) y `TYPE_LENGTH_OF_STAY` (FIXED, DEFINE_ITINERARY) constantes | `modules/constants.js:30-40` | Cambia: dominios `RestrictionType`, `TypeLengthOfStay` |
| L2 | Estados de visita VISITED/VISIT_PENDING/VISIT_FINISHED | `custom/config/constant.js `visits.status`` | Cambia: dominio `PackageStatus` |
| L3 | Filtro de geocodificación MATCH/MEAN/MANUAL/UNMATCH con etiquetas en español | `custom/itinerary/itinerary_controller.js `statusFilter`` | Cambia: dominio `GeocodingStatus` (`match`, `mean`, `unmatch`, `manual`, `unprocessed`) |
| L4 | Tipos de usuario ANONIMUS/BASIC/PREMIER/ENTERPRISE | `custom/config/constant.js `user.type`` | Se retira: el plan vive en tenants/billing |
| L5 | Peso guardado en gramos y medidas en cm en el legacy | `pdf_exporter.js; vehicle_type_controller.js` | Se mantiene: la plataforma usa g, cm³ y cm (unidades fijas, no por tenant) |

### Contrato `/api/v1`

| Método | Ruta | Request | Response | Errores | Fixture |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/master-domains` | — | Arreglo de dominios `{code, values[{key,label,active}]}` | 401 | `get__master-domains.json` |
| GET | `/api/v1/master-domains/{code}` | — | Dominio | 404 | `get__master-domains__code.json` |
| GET | `/api/v1/master-domains/{code}/values` | — | Valores `{key,label,description,active,sortOrder}` | 404 | `get__master-domains__code__values.json` |
| GET | `/api/v1/units` | — | `{weight:{key:'g',…}, volume:{key:'cm3'…}, length:{key:'cm'}, distance:{key:'m'}, duration:{key:'s'}}` | 401 | — (capturar con sonda) |

Reglas transversales: `docs/contracts/api-v1-catalog.md` · fuente canónica: `docs/contracts/source/migration-guide.md`.

## 2. Historia de usuario

Como usuario del panel, quiero ver catálogos y unidades coherentes con lo que valida el backend, para no elegir valores que la API rechaza ni confundir gramos con kilos.

## 3. Alcance

**Incluye**

- `MasterDomains.values(code)`, `activeValues(code)`, `label(code,key)`, caché por sesión, fallback local si falla la carga, filtro `domainLabel`.

**Excluye (no tocar)**

- Pantalla de administración de dominios (MAE-007).
- App móvil del conductor (`/api/v1/driver/*`).

**Archivos autorizados** (lista inicial; el orquestador la confirma antes de `Lista` y registra cambios en la sección 11)

- `master/js/modules/services/master_domains.js`
- `master/js/modules/services/units.js`
- `master/js/modules/filters/domain_label.js`
- `tests/helpers/sources.json`
- `tests/unit/master-domains-svc/**`
- `tests/integration/master-domains-svc/**`
- `tests/api/master-domains-svc.api.test.mjs`
- `tests/fixtures/api-v1/get__master-domains.json` (D3: recaptura con el contrato v3)
- `specs/migracion-api-v1/f0-fundaciones/evidencia/FND-003/**`

## 4. Requisitos

**Funcionales**

- **RF-1** — Cargar un dominio por código una sola vez por sesión y servirlo desde caché
- **RF-2** — Devolver solo los valores activos para formularios y menús de cambio de estado
- **RF-3** — Resolver la etiqueta de una clave (incluidas las inactivas, para mostrar registros antiguos)
- **RF-4** — Usar un fallback local documentado si el backend no responde, y avisar en consola
- **RF-5** — Invalidar la caché al cerrar sesión o al cambiar de tenant
- **RF-6** — Cargar `GET /units` una vez por sesión y ofrecer conversión de visualización y captura: peso g↔kg, volumen cm³↔m³, longitud cm↔m

**No funcionales**

- **RNF-1** (i18n) — Todo texto nuevo pasa por `angular-translate` con claves en `es`, `en` y `es_AR`.
- **RNF-2** (seguridad) — Los datos del backend se pintan como texto (`ng-bind`); sin `ng-bind-html` con datos del servidor; sin secretos en el cliente.
- **RNF-3** (accesibilidad) — Controles con etiqueta, foco visible y estados comunicados con texto, no solo con color.

## 5. Criterios de aceptación

- **CA-1** (RF-1) — Dado dos llamadas a `values('PackageStatus')`, Cuando resuelven, Entonces solo hubo una petición HTTP
- **CA-2** (RF-2) — Dado `MeasurementUnit` o `audit_actions` con un valor `active:false`, Cuando `activeValues`, Entonces no lo incluye y el resto sale ordenado por `sortOrder`; los 12 catálogos de enum llegan siempre activos
- **CA-3** (RF-3) — Dado una clave inactiva, Cuando `label`, Entonces devuelve su etiqueta
- **CA-4** (RF-4) — Dado un 500, Cuando `values('RestrictionType')`, Entonces devuelve el fallback y registra `console.warn`
- **CA-5** (RF-5) — Dado el evento `session:ended`, Cuando vuelvo a pedir un dominio, Entonces se hace una nueva petición
- **CA-6** (RF-6) — Dado 2 500 000 g y 12 000 000 cm³, Cuando `Units.display`, Entonces '2500 kg' y '12 m³' (idioma es); dado '2,5' kg capturado, Cuando `Units.toApi`, Entonces 2500 g (enteros, sin pérdida)
- **CA-7** (RF-6) — Dado el dominio `Role`, Entonces sus claves llegan en minúsculas y se usan tal cual (`tenant_admin`)
- **CA-8** (RF-6) — Dado el idioma es, Cuando capturo '1,5' kg, Entonces toApi da 1500 g; y '1.5', '1.200' y '1.200,5' dan null. Dado el idioma en, '1.5' da 1500 g y '1,5' y '1,200.5' dan null. En ambos, '1200' da 1 200 000 g y display(1200500 g) muestra '1200,5 kg' (es) o '1200.5 kg' (en)

## 6. Diseño y restricciones técnicas

Implementado (ver §11):

- `master/js/modules/services/master_domains.js`: servicio `MasterDomains` (caché por sesión, valores activos, etiquetas incluidas las inactivas, invalidación al cerrar sesión o cambiar de tenant) y constante `MASTER_DOMAINS_FALLBACK` con el fallback local documentado. `modules/constants.js` no se modifica.
- `master/js/modules/services/units.js`: servicio `Units` (`GET /units` una vez por sesión y conversiones g↔kg, cm³↔m³, cm↔m), compartido con FND-004 (D2).
- `master/js/modules/filters/domain_label.js`: filtro de etiqueta de dominio.
- Pruebas: `tests/unit/master-domains-svc/master_domains.spec.js`, `tests/unit/master-domains-svc/units.spec.js`, `tests/integration/master-domains-svc/master_domains.contract.spec.js`, `tests/api/master-domains-svc.api.test.mjs`.

**Pantallas y flujos.** No aplica (servicio). Lo consumen F2–F6. Todo listado o acción implementa los estados cargando, vacío, error con «Reintentar» y éxito con aviso (`docs/ui/sistema-ui.md`).

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Prueba (`[FND-003 CA-n]`) |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | `tests/unit/master-domains-svc/master_domains.spec.js` |
| T-2 | CA-2 | contrato | `tests/integration/master-domains-svc/master_domains.contract.spec.js` |
| T-3 | CA-2 | unitaria | `tests/unit/master-domains-svc/master_domains.spec.js` |
| T-4 | CA-3 | unitaria | `tests/unit/master-domains-svc/master_domains.spec.js` |
| T-5 | CA-4 | contrato | `tests/integration/master-domains-svc/master_domains.contract.spec.js` |
| T-6 | CA-4 | unitaria | `tests/unit/master-domains-svc/master_domains.spec.js` |
| T-7 | CA-5 | unitaria | `tests/unit/master-domains-svc/master_domains.spec.js` |
| T-8 | CA-6 | sonda API | `tests/api/master-domains-svc.api.test.mjs` |
| T-9 | CA-6 | unitaria | `tests/unit/master-domains-svc/units.spec.js` |
| T-10 | CA-7 | sonda API | `tests/api/master-domains-svc.api.test.mjs` |
| T-11 | CA-7 | unitaria | `tests/unit/master-domains-svc/master_domains.spec.js` |
| T-12 | CA-8 | unitaria | `tests/unit/master-domains-svc/units.spec.js` |

## 8. Excepciones de cobertura

Ninguna. (Si hay, cada una con archivo:línea, motivo y aprobador humano.)

## 9. Dependencias, riesgos y preguntas abiertas

- Dependencias: FND-002 (Hecha).
- Regularización: el código se integró en `angularjs-main` antes de aprobar la spec (commit `e72f50a7`, sin PR). Hecho: recaptura de `get__master-domains.json` con el contrato v3 (D3, commit `9e8182e4`), `npm run test:api` contra el backend real (6 pass, 0 fail; `evidencia/FND-003/2026-11-30-verificacion-externa.md`) y dos ciclos de revisión independiente (ciclo 1 FAIL → `historico/*-ciclo1.md`; ciclo 2 PASS WITH GAPS → `evidencia/FND-003/2026-11-30-{validador,contendiente,calidad-seguridad}.md`). Correcciones de cierre (Cont·N-1…N-4, Val·N-1; commits `4f57a318`, `a29e6bed`) y verificación focalizada del contendiente hechas (PASS WITH GAPS → `evidencia/FND-003/2026-11-30-contendiente-verificacion.md`), con CI `2026-11-30-ci-4511dd41.md` y verificación externa `2026-11-30-verificacion-externa-cierre.md` en verde.
- Riesgos: D2 (valores inactivos en PackageStatus).
- Riesgo: ambigüedad de '1.200' en la captura (¿mil doscientos o uno coma dos?) → mitigado por D4 (separador decimal del idioma activo, sin separador de miles; cualquier otro separador → entrada inválida). Los formularios de PAQ y JOR siguen mostrando la conversión al escribir.
- FND-004 hereda D4: `formatNumber` sin separador de miles (p. ej. '1234567,89' en es_AR); su texto se alinea al prepararla para Lista.
- Pregunta no bloqueante: Códigos de dominio → Decisión propuesta: Resuelta: 12 de enum (solo lectura) + `audit_actions` (editable) + `MeasurementUnit` (solo lectura)
- Pregunta no bloqueante: ¿Unidad de presentación? → Decisión propuesta: kg, m³ y m en pantalla; g, cm³ y cm hacia la API

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | `tests/unit/master-domains-svc/master_domains.spec.js` | `e72f50a7`, `83fcc831`, `3830fd30` | `evidencia/FND-003/2026-11-30-verificacion-externa.md`, `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md` |
| CA-2 | `tests/integration/master-domains-svc/master_domains.contract.spec.js`, `tests/unit/master-domains-svc/master_domains.spec.js` | `e72f50a7`, `83fcc831`, `13f85889` | `evidencia/FND-003/2026-11-30-verificacion-externa.md`, `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md` |
| CA-3 | `tests/unit/master-domains-svc/master_domains.spec.js` | `e72f50a7`, `a098a2c4`, `3830fd30` | `evidencia/FND-003/2026-11-30-verificacion-externa.md`, `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md` |
| CA-4 | `tests/integration/master-domains-svc/master_domains.contract.spec.js`, `tests/unit/master-domains-svc/master_domains.spec.js` | `e72f50a7`, `83fcc831`, `13f85889`, `3830fd30`, `4f57a318` | `evidencia/FND-003/2026-11-30-verificacion-externa.md`, `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md`, `2026-11-30-verificacion-externa-cierre.md`, `2026-11-30-ci-4511dd41.md`, `2026-11-30-contendiente-verificacion.md` |
| CA-5 | `tests/unit/master-domains-svc/master_domains.spec.js` | `e72f50a7`, `83fcc831`, `3830fd30` | `evidencia/FND-003/2026-11-30-verificacion-externa.md`, `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md` |
| CA-6 | `tests/api/master-domains-svc.api.test.mjs`, `tests/unit/master-domains-svc/units.spec.js` | `e72f50a7`, `332df784`, `7051a2d4`, `a29e6bed` | `evidencia/FND-003/2026-11-30-verificacion-externa.md` (incluye `test:api`), `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md`, `2026-11-30-verificacion-externa-cierre.md`, `2026-11-30-ci-4511dd41.md`, `2026-11-30-contendiente-verificacion.md` |
| CA-7 | `tests/api/master-domains-svc.api.test.mjs`, `tests/unit/master-domains-svc/master_domains.spec.js`, `tests/integration/master-domains-svc/master_domains.contract.spec.js` | `e72f50a7`, `9e8182e4`, `83fcc831`, `13f85889` | `evidencia/FND-003/2026-11-30-verificacion-externa.md` (incluye `test:api`), `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md` |
| CA-8 | `tests/unit/master-domains-svc/units.spec.js` | `332df784`, `7051a2d4`, `a29e6bed` | `evidencia/FND-003/2026-11-30-verificacion-externa.md`, `2026-11-30-ci-0368bcef.md`, `2026-11-30-validador.md`, `2026-11-30-verificacion-externa-cierre.md`, `2026-11-30-ci-4511dd41.md`, `2026-11-30-contendiente-verificacion.md` |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
| 2026-11-17 | Spec creada desde el inventario legacy y el contrato `/api/v1` | Migración | — |
| 2026-11-17 | v2: contrato real (migration-guide §14); huecos y preguntas resueltas | Documentación del backend | — |
| 2026-11-19 | v3: respuesta del backend 2026-11-19 (E5, D4, D6, B6) | Documentación del backend | — |
| 2026-11-20 | v4: formato de la plantilla harness-engineering | Documentación del backend | — |
| 2026-11-20 | Formato y claves de la plantilla harness-engineering | Adopción del arnés (HAR-001) | — |
| 2026-11-20 | **[D1]** Implementación propuesta de F0 a petición del usuario (alcance «Arnés + F0 implementado»), antes de la aprobación formal de la spec: los gates G0 (Lista) y G5 (merge) siguen pendientes de una persona. | Pedido explícito del usuario 2026-11-20 | Harold Avenia (2026-11-30) |
| 2026-11-20 | **[D2]** `Units` (GET /units y conversiones) vive en `units.js`, compartido con FND-004. | Una sola fuente de conversión | Harold Avenia (2026-11-30) |
| 2026-11-20 | **[D3]** Fixture `get__master-domains.json` anterior al contrato v3 (Role en mayúsculas): CA-7 se prueba con datos del contrato v3 y la sonda API lo verifica en vivo; recaptura en esta historia (2026-11-30). | contract-gaps.md | Harold Avenia (2026-11-30) |
| 2026-11-30 | Estado → Lista | — | Harold Avenia |
| 2026-11-30 | Regularización: §6, §9 y §10 alineadas con lo implementado; la historia pasa por las puertas G1–G7 sobre el código ya integrado (`e72f50a7`). | El código entró en la base sin PR | — |
| 2026-11-30 | **[D4]** Captura y visualización numérica según el idioma activo (`$translate.use()`: `es`→`es-CO`, `es_AR`→`es-AR`, `en`→`en-US`; símbolos de `Intl.NumberFormat.formatToParts`). Captura: solo dígitos, signo opcional y el separador decimal del idioma; sin separador de miles; cualquier otro separador → `null` (entrada inválida). Visualización: decimal del idioma y sin separador de miles. La API recibe siempre unidades base. Añade CA-8 y T-12. | Hallazgos H5 y P1 de la verificación del implementador | Harold Avenia (2026-11-30) |
| 2026-11-30 | CA-6 alineado con D4: '2500 kg' y '12 m³' (idioma es), sin separador de miles. | Discrepancia D-1 de la verificación del implementador | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D5]** Nadie emite `session:ended` ni `tenant:changed`: se difiere a ACC-001 como OBLIGATORIO (emitir `session:ended` al cerrar sesión y `tenant:changed` al cambiar de tenant). Alcance: §9 de ACC-001 solo para esa nota. CA-5 se sigue probando con el evento. | Revisión ciclo 1 (validador H1) | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D6]** `Units` acepta negativos (servicio genérico); los formularios de PAQ y JOR validan el rango. | Revisión ciclo 1 (validador H4, contendiente H-6) | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D7]** Reintento del filtro con espera mínima de 30 s tras un fallo (`MASTER_DOMAINS_RETRY_MS = 30000`, marca por dominio; `session:ended` y `tenant:changed` la limpian). | Revisión ciclo 1 (contendiente H-1); evita reintentar en cada digest | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D8]** `Units` no se invalida con `tenant:changed`: las unidades son fijas de la plataforma (Val·N-3, ciclo 2). | Revisión ciclo 2 (validador N-3) | Harold Avenia (2026-11-30) |
| 2026-11-30 | **[D9]** El detalle y el bloqueo de `npm audit` en CI se difieren a PLT-002 (`.github/workflows/security.yml` fuera de la §3) (C-S·H-1). | Revisión ciclo 2 (calidad-seguridad H-1) | Harold Avenia (2026-11-30) |
| 2026-11-30 | Verificación focalizada de cierre: la sesión principal y el contendiente fueron de la misma familia de modelo (Gemini); se acepta para una verificación acotada a 4 puntos, sin búsqueda de hallazgos nuevos. | Independencia de modelo (`.agents/agents/contendiente.md`) | Harold Avenia (2026-11-30) |
| 2026-12-01 | Estado → Hecha | — | Harold Avenia |
