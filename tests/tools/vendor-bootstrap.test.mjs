/** FND-006: el JavaScript de Bootstrap fijado en bower coincide con el CSS (Bootstrap 3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8');

/** Una entrada de bower apunta a Bootstrap si su clave es «bootstrap» o su valor es el repositorio o un archivo de twbs/bootstrap. */
const esBootstrap = (clave, valor) => clave === 'bootstrap' || /twbs\/bootstrap|(^|\/)bootstrap(\.git)?(#|$)|bootstrap[-/]v?\d[^/]*\.(zip|tar\.gz|tgz)$/i.test(String(valor));

test('[FND-006 CA-1] bower fija Bootstrap 3.4.1 en dependencies y resolutions, y ninguna otra versión', () => {
  const bower = JSON.parse(read('master/bower.json'));
  const entradas = ['dependencies', 'devDependencies', 'resolutions']
    .flatMap((bloque) => Object.entries(bower[bloque] || {}).map(([clave, valor]) => [bloque, clave, valor]))
    .filter(([, clave, valor]) => esBootstrap(clave, valor))
    .map(([bloque, clave, valor]) => `${bloque}.${clave}=${valor}`)
    .sort();
  assert.deepEqual(entradas, ['dependencies.bootstrap=3.4.1', 'resolutions.bootstrap=3.4.1']);
});

test('[FND-006 CA-1] el detector de entradas de Bootstrap reconoce alias, repositorios y archivos', () => {
  for (const [clave, valor] of [['bootstrap', '5.3.7'], ['bs5', 'twbs/bootstrap#v5.3.7'], ['alt', 'https://github.com/twbs/bootstrap/archive/v5.3.7.zip'], ['x', 'bootstrap#5']]) {
    assert.ok(esBootstrap(clave, valor), `${clave}=${valor}`);
  }
  for (const [clave, valor] of [['bootstrap-filestyle', 'markusslima/bootstrap-filestyle#v1.1.2'], ['angular-bootstrap', 'angular-ui/bootstrap-bower#0.12.1']]) {
    assert.ok(!esBootstrap(clave, valor), `${clave}=${valor}`);
  }
});

test('[FND-006 CA-4] constants.js ya no registra el cargador de Google Maps sin uso', () => {
  const constants = read('master/js/modules/constants.js');
  assert.doesNotMatch(constants, /loadGoogleMapsJS|load-google-maps/);
});

test('[FND-006 CA-5] ningún botón button-loading tiene un loading-status fijo; «Rutear» usa Itinerary.routingLoading', () => {
  const dir = path.join(root, 'master', 'jade');
  const vistas = readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.jade'));
  const fijos = [];
  let botones = 0;
  for (const f of vistas) {
    for (const linea of readFileSync(path.join(dir, String(f)), 'utf8').split(/\r?\n/)) {
      if (!/\.button-loading\b/.test(linea)) continue;
      botones += 1;
      const m = /loading-status=(["'])([^"']*)\1/.exec(linea);
      if (!m || /^\s*(true|false|\d+|'[^']*')?\s*$/.test(m[2])) fijos.push(String(f));
    }
  }
  // ACC-001 quitó button-loading del login (enlaza textos que Bootstrap 3 reemplazaría); queda «Rutear».
  assert.ok(botones >= 1, 'itinerary_list usa button-loading');
  assert.deepEqual(fijos, []);
  assert.match(read('master/jade/views/pages/itinerary/itinerary_list.jade'), /loading-status="Itinerary\.routingLoading"/);
});
