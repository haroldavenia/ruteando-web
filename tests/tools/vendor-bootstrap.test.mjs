/** FND-006: el JavaScript de Bootstrap fijado en bower coincide con el CSS (Bootstrap 3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8');

test('[FND-006 CA-1] bower fija Bootstrap 3.4.1 en dependencies y resolutions, y ninguna otra versión', () => {
  const bower = JSON.parse(read('master/bower.json'));
  assert.equal(bower.dependencies.bootstrap, '3.4.1');
  assert.equal(bower.resolutions.bootstrap, '3.4.1');
  for (const bloque of ['dependencies', 'devDependencies', 'resolutions']) {
    for (const [clave, valor] of Object.entries(bower[bloque] || {})) {
      if (clave === 'bootstrap') continue;
      assert.doesNotMatch(String(valor), /(^|\/)bootstrap(\.git)?#/, `${bloque}.${clave} no debe fijar otro Bootstrap`);
    }
  }
});

test('[FND-006 CA-4] constants.js ya no registra el cargador de Google Maps sin uso', () => {
  const constants = read('master/js/modules/constants.js');
  assert.doesNotMatch(constants, /loadGoogleMapsJS|load-google-maps/);
});
