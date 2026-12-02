# Informe contendiente — FND-005 — 2026-12-01 (veredicto final)

- Agente / modelo efectivo: contendiente / Gemini Pro (tier `pro`)
- Commit evaluado: `a4ff0ed0` (ciclo 3 de 3, verificación focalizada)
- Rama / worktree: `feat/99-sistema-ui` (base `angularjs-main`)
- Historial completo (ciclo 1 FAIL sobre `d7f361be`, ciclo 2 RECHAZADO sobre `c59067cc`, ciclo 3 APROBADO sobre `a4ff0ed0`): `historico/2026-12-01-contendiente-ciclos1-3.md`, sin modificar.
- Este archivo lo compone Claude (Cowork) para que `node tools/specs.mjs dod` lea el veredicto vigente (lee el primer `## Veredicto` del informe del rol); el contenido de abajo es la sección final del contendiente, copiada sin cambios.

## Veredicto
PASS

Veredicto focalizado del ciclo 3: APROBADO. Hallazgos abiertos: ninguno. Observación Baja sobre `RwConfirm.ask()` concurrente: resuelta en D9.

## Verificación focalizada a4ff0ed0 (copia literal del informe del ciclo 3)

| Hallazgo | Estado | Prueba / evidencia |
| --- | --- | --- |
| a) Foco en «Cancelar» con `ui-bootstrap@0.12.1` real y captura de `Mayús+Tab` (`Shift+Tab`) | Cerrado | `master/js/modules/directives/rw-confirm.js:42,70-128`, `master/bower_components/angular-bootstrap/ui-bootstrap-tpls.js:1898-1900`; `[FND-005 CA-4]` (`tests/unit/sistema-ui/rw_components.spec.js:491-526`). En proceso (`angular@1.3.15` + `ui-bootstrap@0.12.1` real): `RwConfirm.ask({ message: 'places.confirmDelete', danger: true })` abre `1` `.modal` con `role="dialog"`, `aria-modal="true"`, `aria-labelledby="rw-confirm-1-title"`, `aria-describedby="rw-confirm-1-message"`; la secuencia de foco es únicamente `["BUTTON.btn.btn-default.ng-binding:Cancelar"]` (`document.activeElement` queda en «Cancelar», `[autofocus]` evita que `modalWindow` robe el foco). Con eventos `keydown` reales burbujeando (`keyCode: 9`): `Shift+Tab` desde «Cancelar» y desde `.modal` previenen el default (`defaultPrevented: true`) y llevan el foco a «Confirmar» (`buttons[1]`); `Tab` desde «Confirmar» y desde `.modal` previenen el default y devuelven el foco a «Cancelar» (`buttons[0]`). |
| b) Llamadas apiladas a `RwConfirm.ask()` | Cerrado | `master/js/modules/directives/rw-confirm.js:20-23,47-51`, `FND-005-sistema-ui.md:166` (`[D8]`); `[FND-005 CA-4]` (`rw_components.spec.js:480-489`). En proceso con `$modal` real: llamar `RwConfirm.ask({ message: 'ui.confirm.message' })` mientras hay un diálogo abierto devuelve exactamente la misma promesa (`p2 === p1`) y mantiene `1` único `.modal` en el DOM; tras cerrar el diálogo, `current` vuelve a `null` y la siguiente llamada abre un nuevo modal (`p3 !== p1`). |
| c) Colisión de ids `1` y `'1'` en `rw-data-table` | Cerrado | `master/js/modules/directives/rw-data-table.js:69-76`; `[FND-005 CA-3]` (`rw_components.spec.js:118-121`). En proceso (`angular@1.3.15` real): con `items=[{ id: 1, name: 'Num1' }, { id: '1', name: 'Str1' }]` y `[{ id: 0, name: 'Zero' }, { id: '0', name: 'StrZero' }]`, `$digest()` completa sin lanzar `[ngRepeat:dupes]`, `vm.byId === false` y `tbody` renderiza `2` `<tr>` en ambos casos. |
| d) Cambio dinámico de idioma (`$translateChangeSuccess`) en `rw-status-badge` | Cerrado | `master/js/modules/directives/rw-status-badge.js:39,70`; `[FND-005 CA-5]` (`rw_components.spec.js:528-540`). En proceso con `angular-translate@2.6.0` + `master/i18n/{es,pt_BR}.json`: `<rw-status-badge domain="PackageStatus" key="k">` (`k='unattended'`) renderiza `"No atendido"` en `es` y se actualiza a `"Não atendido"` tras `$translate.use('pt_BR')` + `$rootScope.$digest()`. |

### Entradas nuevas contra las correcciones de `a4ff0ed0`
1. **Entrada 1 (sobre puntos a y b — cierre por `Esc`, reapertura y clic concurrente en `[rw-confirm]` con `ui-bootstrap@0.12.1` real):**
   - Estando abierto el diálogo de `RwConfirm.ask()`, se disparó además un clic en `<button rw-confirm="ui.confirm.message" rw-confirm-action="runBtnAction()">` (sigue `1` `.modal` en el DOM) y luego se cerró pulsando `Escape` (`keyCode: 27` en `$document`).
   - Resultado en proceso (**resiste**): `p1` rechaza con `'escape key press'`, `.modal` cae a `0`, `btnActionRunsAfterEsc` queda en `0`, `document.activeElement` retorna al botón disparador (`#opener-btn`) y una nueva llamada `RwConfirm.ask()` (`p3 !== p1`) abre un diálogo nuevo con el foco inicial nuevamente en «Cancelar».
2. **Entrada 2 (sobre puntos c y d — selección con `1`/`'1'`, recuperación de `byId` y limpieza de `$translateChangeSuccess` al destruir):**
   - En `rw-data-table` con `[{ id: 1, name: 'Num1' }, { id: '1', name: 'Str1' }]` (`byId: false`), `vm.toggle(items[0])` añade `1` a `selection` y mantiene `isSelected({ id: 1 }) === true` frente a `isSelected({ id: '1' }) === false`; al reemplazar `items` por `[{ id: 1 }, { id: 2 }]`, `vm.byId` recupera `true`. En `rw-status-badge`, `<rw-status-badge domain="PackageStatus" key="emptyK">` (`''`) también actualiza de `"Sin estado"` (`es`) a `"Sem status"` (`pt_BR`), y tras `scope.$destroy()` los listeners activos de `$translateChangeSuccess` en `$rootScope` pasan de `2` a `0`. (**Resiste**.)

### Observaciones (no bloqueantes)
- **Concurrencia de llamadas distintas a `RwConfirm.ask()` (punto b, Baja):** según `[D8]`, cuando ya existe un diálogo abierto (`'Borrar A'`), otra llamada concurrente con otro mensaje/acción (`RwConfirm.ask({ message: 'Borrar B' }).then(fnB)`) devuelve la misma promesa `current` de `'A'` sin apilar modal; en la prueba en proceso se verificó que si el usuario confirma `'A'`, también se ejecuta `fnB` (`obsConcurrentConfirmBothRun: true`, equivalente al caso en que otro disparador `[rw-confirm]` se invocara mientras `'A'` está abierto, aunque el backdrop bloquea clics normales en UI). Se registra solo como observación al ser el diseño aprobado en `[D8]`.
- **Maquetas (Baja, fuera de alcance por `[D6]`/`[D8]`):** el rol `driver` en `#role` y los estados individuales `loading`/`empty` en `docs/ui/maquetas/index.html` permanecen fuera de alcance según `[D6]` y `[D8]`.

### Nota de modelo
Contendiente ejecutado en Gemini `pro` (misma familia Gemini que la sesión principal actual —limitación: no se simula independencia frente a la sesión principal—), distinto del autor de `a4ff0ed0` (Claude Opus 5.5).

Veredicto focalizado: APROBADO
