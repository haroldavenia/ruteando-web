# ADR-0008: `main` es la línea AngularJS; la reescritura en Angular 21 se archiva

- Estado: **Aceptado** — 2026-12-04, Harold Avenia (HAR-004)
- Fecha: 2026-12-04
- Reemplaza a ADR-0001

## Contexto
ADR-0001 creó `angularjs-main` porque `main` contenía la reescritura en Angular 21 (`ng-ruteando`). Esa línea se descartó: la migración a `/api/v1` continúa sobre AngularJS 1.3.15. Mantener `angularjs-main` como rama no predeterminada tenía dos efectos: los workflows con `schedule` no se ejecutaban (GitHub solo los lanza desde la rama por defecto) y `Closes #<issue>` no cerraba los Issues al fusionar.

## Decisión
1. `main` es la línea AngularJS y la rama por defecto. Se hizo renombrando en GitHub `angularjs-main` → `main` (sin `push --force`), lo que conserva PR, protecciones y redirecciones.
2. La reescritura en Angular 21 queda en la rama `archive/angular21` (solo lectura) y en la etiqueta `angular21-final`.
3. Workflows, herramientas y guías usan `main` como base; los rulesets y el environment `test` apuntan a `main`.
4. Se mantienen GitHub Flow y las reglas de ADR-0001 (rama corta por historia, PR con CI, squash merge, aprobación humana).

## Consecuencias
- Los workflows con horario (`api-probes`) se ejecutan y los Issues se cierran al fusionar. Los Issues de historias ya *Hechas* que quedaron abiertos se cierran a mano una vez.
- Specs y evidencias cerradas siguen nombrando `angularjs-main` como hecho histórico; no se reescriben.
- Copias locales anteriores: `git branch -m main archive/angular21-local`, `git branch -m angularjs-main main`, `git branch -u origin/main main`, `git remote set-head origin -a`.
- Cualquier despliegue automático que apuntara a `main` (Angular 21) debe revisarse antes de reactivarse.
