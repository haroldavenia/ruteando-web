# Karma fuera del sandbox (sesión de Claude)

Cuando hay que corregir varias veces (ciclos de revisión), esperar a que la persona ejecute Karma en Windows en cada intento es lento. Una sesión de Claude (Cowork) trae Chromium y Node, así que puede ejecutar Karma con el mismo `karma.conf.cjs` y devolver solo los archivos cambiados. Se usó en FND-005 (ciclos 2 y 3).

## Pasos
1. **Empaquetar** en la carpeta del repo (la persona o el agente con acceso a la carpeta), sin `node_modules` ni artefactos:
   `tar czf .tmp/kit.tgz karma.conf.cjs package.json package-lock.json eslint.config.mjs tests tools specs docs master/js/modules master/i18n master/less/custom`
2. **En la sesión de Claude**: descomprimir, `npm ci --ignore-scripts`, y ejecutar con el Chromium de la sesión:
   `CHROME_BIN=$(node -e "console.log(require('playwright').chromium.executablePath())") QUIET=1 npx karma start karma.conf.cjs --single-run`
   (añadir `SUITE=integration` o `COVERAGE=1` según el caso; si la sesión corre como root, Chromium necesita `--no-sandbox`, que `karma.conf.cjs` ya pasa en `ChromeHeadlessCI`).
3. **Rojo antes que verde**: ejecutar las pruebas nuevas contra el código anterior (copia del paquete original) y confirmar que fallan; después, contra el código corregido.
4. **Devolver solo los archivos cambiados** a la carpeta del repo (conservando CRLF si el archivo lo tenía) y dejar que la persona haga los commits (regla `github-flow`).
5. **La verificación que cuenta para la evidencia** sigue siendo la de la persona en Windows y la del CI del commit: la de la sesión se anota en el informe como apoyo («Chromium headless, Linux»).

## Límites
- Sin `master/bower_components` no hay E2E ni pruebas con ui-bootstrap real; si hace falta, incluir solo el archivo concreto (p. ej. `master/bower_components/angular-bootstrap/ui-bootstrap-tpls.js`) y una configuración de Karma aparte que no se versiona.
- Sin red al backend: nada de `test:api`.
